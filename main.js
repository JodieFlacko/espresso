'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const providers = ['Antigravity', 'Claude', 'Codex'];
const models = ['Gemini', 'Claude and GPT'];
const panel = $('#panel');
const statusButton = $('#status');
const settings = $('#settings');
const context = $('#context');
const rows = $$('.row');
const thread = $('#thread');
const send = $('#send');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const demoSection = $('#demo');
const dial = $('.dial');
const canvas = dial.querySelector('canvas');
const needle = $('.needle');
const level = $('.level b');
const ctx = canvas.getContext('2d');

// Fictional, independent readings. No provider requests or local storage.
function sample(provider, alias, short, minutes, weekly, days, group = 0) {
  return { provider, alias, short, minutes, weekly, weekMinutes: days * 1440, group };
}

function samples() {
  return [
    sample(0, 'Studio', 100, 300, 54, 3),
    sample(0, 'School', 81, 180, 12, 4),
    sample(0, 'Personal', 43, 120, 88, 5),
    sample(0, 'Studio', 100, 300, 50, 1, 1),
    sample(0, 'School', 67, 54, 35, 4, 1),
    sample(0, 'Personal', 92, 240, 71, 5, 1),
    sample(1, 'Personal', 64, 26, 88, 1),
    sample(1, 'Work', 82, 192, 74, 3),
    sample(2, 'Work', 76, 115, 70, 4),
    sample(2, 'Personal', 52, 72, 69, 5)
  ];
}

const selected = [0, 6, 8];
let accounts = samples();
let target = selected[1];
let provider = null;
let group = 0;
let offset = 0;
let progress = 0;
let goal = 0;
let frame = 0;

// One accelerated session. Prompts run out before time does.
// A Mac reading expires at the reset, then a new sample arrives after a short gap.
const exhausted = 660;
const due = 850;
const refreshed = 883;
const end = 1000;

function elapsed() {
  return Math.floor(accounts[target].minutes * Math.min(progress / due, 1));
}

function spend(fraction) {
  // Earlier prompts cost a little more than later ones.
  return fraction * (1.32 - .32 * fraction);
}

function exactShort(index) {
  const base = accounts[index];
  const mins = base.minutes - elapsed();
  if (mins <= 0) {
    if (index !== target) return 100;
    if (progress < refreshed) return null;
    // The sample arrives as a single number. Only the artwork fills gradually.
    const fill = (progress - refreshed) / (end - refreshed);
    return 100 * fill * fill * (3 - 2 * fill);
  }
  if (index !== target) return base.short;
  const fraction = Math.min(progress / exhausted, 1);
  const spent = base.short ? spend(fraction) : 0;
  return Math.max(fraction < 1 && base.short ? 0.01 : 0, base.short * (1 - spent));
}

function reading(index) {
  const r = { ...accounts[index] };
  r.minutes -= elapsed();
  r.weekMinutes -= elapsed();
  if (index === target) {
    const fraction = Math.min(progress / exhausted, 1);
    const spent = r.short && spend(fraction);
    r.short = Math.max(fraction < 1 && r.short ? 1 : 0, Math.round(r.short * (1 - spent)));
    r.weekly = Math.max(0, r.weekly - Math.round(3 * spent));
  }
  if (r.minutes <= 0) {
    r.short = index === target && progress < refreshed ? null : 100;
    r.minutes += 300;
  }
  if (r.weekMinutes <= 0) {
    r.weekly = 100;
    r.weekMinutes += 10080;
  }
  return r;
}

// Keep the clock, balances and messages, then start another session from here.
function commit() {
  const snapshot = accounts.map((_, i) => reading(i));
  history = transcript();
  line += sent();
  offset += elapsed();
  accounts = snapshot;
  progress = 0;
}

function choose(index) {
  if (index === target) return;
  // Browsing never changes a pin. Another account continues the same chat;
  // another provider opens its own.
  commit();
  const next = accounts[index];
  if (accounts[target].provider === next.provider) history.push(['event', 'Switched to ' + accountName(next)]);
  else openChat(next.provider);
  target = index;
  selected[next.provider] = index;
}

function accountName(r) {
  return r.alias + (r.provider === 0 ? ' · ' + models[r.group] : '');
}

function countdown(minutes) {
  const hours = Math.floor(minutes / 60);
  if (hours >= 24) return Math.floor(hours / 24) + 'd' + (hours % 24 ? ' ' + hours % 24 + 'h' : '');
  if (!hours) return minutes + 'm';
  return hours + 'h' + (minutes % 60 ? ' ' + minutes % 60 + 'm' : '');
}

function resetTime() {
  return timeOfDay(581 + offset + accounts[target].minutes).split(' ')[1];
}

function timeOfDay(now = 581 + offset + elapsed()) {
  const day = ['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'][Math.floor(now / 1440) % 7];
  return day + ' ' + Math.floor(now / 60) % 24 + ':' + String(now % 60).padStart(2, '0');
}

function text(el, value) {
  if (el.textContent !== value) el.textContent = value;
}

function limit(column, value, minutes) {
  const bar = column.querySelector('i');
  const label = value === null ? '—' : value + '%';
  text(column.querySelector('b'), label);
  text(column.querySelector('small'), value === null ? '' : countdown(minutes));
  bar.style.visibility = value === null ? 'hidden' : '';
  const level = value ? Math.max(.05, value / 100) : 0;
  if (bar.style.getPropertyValue('--level') !== String(level)) bar.style.setProperty('--level', level);
  const warning = parseInt($('#warning').value, 10);
  const state = value <= 10 ? 'critical' : value < warning ? 'low' : '';
  if (bar.className !== state) bar.className = state;
  return value === null ? 'waiting for update' : label + ' left, resets in ' + countdown(minutes);
}

function showRows(focus) {
  const browsing = provider !== null;
  const visible = browsing
    ? accounts.flatMap((r, i) => r.provider === provider && r.group === group ? [i] : [])
    : selected;
  $('.mac').classList.toggle('browsing', browsing);
  $('.heading').hidden = !browsing;
  $('.models').hidden = provider !== 0;
  if (browsing) text($('#back b'), providers[provider]);
  $$('.models button').forEach((button, i) => button.setAttribute('aria-pressed', i === group));

  rows.forEach((row, i) => {
    row.hidden = i >= visible.length;
    if (row.hidden) return;
    const index = visible[i];
    const account = accounts[index];
    row.dataset.index = index;
    row.title = providers[account.provider];
    if (browsing) row.setAttribute('aria-pressed', selected[provider] === index);
    else row.removeAttribute('aria-pressed');
    const alias = row.querySelector('.alias');
    alias.textContent = account.alias;
    if (!browsing && account.provider === 0) {
      alias.appendChild(document.createElement('small')).textContent = models[account.group];
    }
  });
  update();
  if (focus) focus.focus({ preventScroll: true });
}

const periods = providers.map(name => {
  const label = document.createElement('label');
  label.textContent = name;
  const select = document.createElement('select');
  select.append(new Option('5-Hour'), new Option('Weekly'));
  label.append(select);
  $('#windows').append(label);
  return select;
});

function updatePanel() {
  // A spent week blocks the account without replacing its real 5-Hour balance.
  // Ignore a missing reading until that limit returns, as AccountStore.menuReading does.
  awake.sync(581 + offset + elapsed());
  const source = $('#source').selectedIndex;
  const active = source ? [selected[source - 1]] : selected;
  const current = active.map(index => {
    const r = reading(index);
    const week = periods[r.provider].selectedIndex || r.weekly === 0;
    return { ...r, value: week ? r.weekly : r.short, period: week ? 'Weekly' : '5-Hour' };
  }).filter(r => r.value !== null).sort((a, b) => a.value - b.value)[0];
  const lowest = current?.value;
  const label = current ? [providers[current.provider], current.alias, current.period, lowest + '% left'].join(' · ') : 'Updating…';
  statusButton.title = label;
  const arc = $('#status circle:last-child');
  arc.style.visibility = lowest ? '' : 'hidden';
  arc.setAttribute('stroke-dasharray', (lowest || 0) + ' 100');
  text($('#status span'), current ? lowest + '%' : '—');
  statusButton.setAttribute('aria-label', 'Espresso menu bar panel, ' + label + (awake.combined() ? ', Keep Awake is on' : ''));
  text($('#clock'), timeOfDay());
  document.dispatchEvent(new Event('usage'));

  for (const row of rows) {
    if (row.hidden) continue;
    const index = Number(row.dataset.index);
    const r = reading(index);
    row.classList.toggle('target', index === target && progress > 0);
    const [short, week] = row.querySelectorAll('.limit');
    const description = [
      providers[r.provider], r.alias, r.provider === 0 ? models[r.group] : '',
      '5-Hour ' + limit(short, r.short, r.minutes),
      'Weekly ' + limit(week, r.weekly, r.weekMinutes)
    ];
    row.setAttribute('aria-label', description.filter(Boolean).join(', '));
  }
}

// Fixed dialogue and illustrative costs. The simulated agent never receives user input.
const chats = [
  [
    ['Why is my plant dying?', 'How often do you water it?'],
    ['Every morning at seven.', 'What kind of plant is it?'],
    ['Hang on, it has a label.', 'What does it say?'],
    ['Wipe with a damp cloth.', 'It’s plastic.'],
    ['So why is it turning brown?', 'What are you watering it with?'],
    ['Espresso.', 'We’ve found the problem.']
  ],
  [
    ['How long do I cook a chicken?', 'How much does it weigh?'],
    ['He won’t stand on the scale.', 'Is the chicken alive?'],
    ['His name is Kevin.', 'Kevin is off the menu.'],
    ['What can I do with a potato?', 'Bake it.'],
    ['His name is Steve.', 'Do you have any pasta?'],
    ['Can I name the pasta?', 'Order a pizza.']
  ],
  [
    ['Can you fix my website?', 'What’s broken?'],
    ['The button does nothing.', 'What does it say?'],
    ['“Do nothing.”', 'It’s working.'],
    ['Can you make it do less?', 'I removed it.'],
    ['My boss wants it back.', 'What should it do?'],
    ['Nothing.', 'I’ve restored the backup.']
  ]
];
// Scripts play in turn. A chat opens with one exchange already on screen.
let chatIndex;
let line;
let history;
let shown = [];
const script = i => chats[(chatIndex + Math.floor(i / 6)) % chats.length][i % 6];
function exchange(i) {
  const [prompt, reply] = script(i);
  return [['user', prompt], ['reply', reply]];
}
function openChat(index) {
  chatIndex = index;
  line = 1;
  history = exchange(0);
}

// The limit always arrives after a punchline, with at least three prompts to get there.
function turns() {
  const left = 6 - line % 6;
  return left < 3 ? left + 6 : left;
}
function sent() {
  if (!accounts[target].short) return 0;
  return Math.floor(Math.min(progress / exhausted, 1) * turns() + 1e-9);
}

function transcript() {
  const messages = [...history];
  const count = sent();
  for (let i = 0; i < count; i++) messages.push(...exchange(line + i));
  if (frame && goal <= exhausted) messages.push(['user', script(line + count)[0]], ['typing', '']);
  if (progress >= exhausted || !accounts[target].short) {
    messages.push(['event', 'You’ve hit your limit. It resets at ' + resetTime() + '.']);
  }
  if (progress >= refreshed) messages.push(['event', 'It’s ' + resetTime() + '. Your limit has reset.']);
  return messages;
}

function converse(r) {
  const name = providers[r.provider];
  const messages = transcript();
  const spent = !r.short || (frame && goal === end);
  const prompt = spent ? 'Skip to reset' : script(line + sent())[0];
  // Only touch messages that changed, so the rest of the thread can glide up.
  let same = 0;
  while (same < shown.length && String(shown[same]) === String(messages[same])) same++;
  const live = same > 0 && messages.length > same && !dragging && !reduced.matches && demoInView;
  const previousTop = live ? thread.scrollTop : 0;
  while (thread.children.length > same) thread.lastChild.remove();
  for (const [kind, value] of messages.slice(same)) {
    const message = document.createElement('div');
    message.className = kind + (live ? ' new' : '');
    message.textContent = value;
    if (kind === 'typing') {
      message.setAttribute('aria-hidden', true);
      message.append(...[0, 1, 2].map(() => document.createElement('i')));
    }
    thread.append(message);
  }
  if (same < messages.length || same < shown.length) {
    // Set the final scroll position once. Translate existing bubbles from where
    // they were so rapid clicks never queue competing smooth scrolls.
    thread.scrollTop = thread.scrollHeight;
    const shift = thread.scrollTop - previousTop;
    if (live && shift > 0) {
      for (let i = Math.max(0, same - 3); i < same; i++) {
        const el = thread.children[i];
        el.animate([{ transform: 'translateY(' + shift + 'px)' }, { transform: 'none' }],
          { duration: 380, easing: 'cubic-bezier(.22,.72,.15,1)' });
      }
    }
  }
  shown = messages;

  const field = $('#send b');
  text($('#speaker'), name + ' · ' + r.alias);
  $('.chat-heading use').setAttribute('href', '#' + name.toLowerCase());
  send.classList.toggle('busy', !!frame);
  send.classList.toggle('waiting', spent && !frame);
  field.classList.toggle('next', live && !frame);
  text(field, frame ? (spent ? 'Waiting for the reset…' : 'Message ' + name + '…') : prompt);
  send.setAttribute('aria-label', frame ? 'Skip ahead' : spent ? prompt : 'Send: ' + prompt);
}

let lastConverseKey = '';
let lastPanelKey = '';

function update(animating = false, carry = 0) {
  const r = reading(target);
  const raw = (exactShort(target) ?? 0) + carry;

  const cKey = [target, line, sent(), !r.short, progress >= refreshed, !!frame].join('/');
  if (!animating || cKey !== lastConverseKey) {
    lastConverseKey = cKey;
    converse(r);
  }

  const pKey = [target, offset, elapsed(), r.short, r.weekly, progress > 0, progress >= refreshed].join('/');
  if (!animating || pKey !== lastPanelKey) {
    lastPanelKey = pKey;
    updatePanel();
    text($('.level span'), r.short === null ? 'Updating…' :
      r.short ? 'left · resets in ' + countdown(r.minutes) : 'Resets at ' + resetTime());
  }

  if (animating || dragging) {
    cancelAnimationFrame(motion);
    motion = 0;
    destination = raw;
    if (demoInView) draw(raw);
  } else setDial(raw);
}

function announce() {
  const r = reading(target);
  text($('#chat .sr'), [providers[r.provider], r.alias, '5-Hour', r.short + '% left',
    progress >= refreshed ? 'limit reset' : 'resets in ' + countdown(r.minutes)].join(', '));
}

function seek(value) {
  cancelAnimationFrame(frame);
  frame = 0;
  demoSection.classList.remove('draining');
  progress = Math.max(0, Math.min(end, value));
  update();
}

// Finish whatever is in flight: a reply, or the wait for the reset.
function settle() {
  if (!frame) return;
  seek(goal);
  announce();
  if (goal === end) document.dispatchEvent(new Event('limit-reset'));
}

function glide(to, length) {
  const from = progress;
  const start = performance.now();
  // Sending during the arrival or a switch should pick up the moving ring.
  const carry = motion ? lastValue - destination : 0;
  goal = to;
  demoSection.classList.add('draining');
  function tick(now) {
    if (reduced.matches) return settle();
    const t = Math.max(0, (now - start) / length);
    if (t >= 1) return settle();
    // Keep enough of the reset animation for the refill itself.
    progress = from + (to - from) * (to === end ? t : t * t * (3 - 2 * t));
    frame = requestAnimationFrame(tick);
    update(true, carry * Math.max(0, 1 - t * 3) ** 3);
  }
  frame = requestAnimationFrame(tick);
  if (reduced.matches || document.hidden) settle();
  else update();
}

function followTarget() {
  if (provider !== null && (provider !== accounts[target].provider || group !== accounts[target].group)) {
    provider = null;
    showRows();
  }
  openPanel(true);
}

// The reply is what costs capacity, so the ring drains while the chatbot types.
send.onclick = () => {
  if (frame) return settle();
  followTarget();
  if (!reading(target).short) return glide(end, 1250);
  if (progress >= refreshed) commit();
  glide((sent() + 1) / turns() * exhausted, 1050);
};

// The pointer can also scrub the illuminated arc, and the chat follows.
let dragging = false;
let scrubFrame = 0;
function scrubArc(event) {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left - rect.width / 2;
  const y = rect.top + rect.height / 2 - event.clientY;
  const radius = Math.hypot(x, y) / rect.width;
  if (!dragging && (radius < .31 || radius > .49)) return;
  if (!dragging) {
    dragging = true;
    followTarget();
    if (event.type !== 'pointerup') canvas.setPointerCapture(event.pointerId);
  }
  const fraction = (Math.atan2(x, y) / (Math.PI * 2) + 1) % 1;
  const spent = Math.max(0, 1 - fraction * 100 / Math.max(1, accounts[target].short));
  // Invert spend() so the end of the lit arc stays under the pointer.
  seek(exhausted * (1.32 - Math.sqrt(1.32 ** 2 - 1.28 * spent)) / .64);
}
// Touch scrolling can start anywhere on the dial. Commit a tap on release,
// or take over a horizontal gesture after the browser has ruled out a pan.
let touchStart;
canvas.onpointerdown = event => {
  if (!ctx || event.button !== 0 || !event.isPrimary) return;
  if (event.pointerType === 'touch') touchStart = event.clientX;
  else scrubArc(event);
};
canvas.onpointerup = event => {
  cancelAnimationFrame(scrubFrame);
  if (dragging || touchStart !== undefined) {
    scrubArc(event);
    dragging = false;
  }
  touchStart = undefined;
};
canvas.onpointercancel = () => {
  cancelAnimationFrame(scrubFrame);
  dragging = false;
  touchStart = undefined;
};
canvas.onpointermove = event => {
  if (!event.isPrimary) return;
  if (dragging || (touchStart !== undefined && Math.abs(event.clientX - touchStart) > 10)) {
    cancelAnimationFrame(scrubFrame);
    scrubFrame = requestAnimationFrame(() => scrubArc(event));
  }
};
canvas.onlostpointercapture = () => {
  cancelAnimationFrame(scrubFrame);
  dragging = false;
  announce();
};

let lastValue;
let destination;
let motion = 0;
let demoInView = true;
// The ring fills once on arrival, then follows the session.
let intro = !reduced.matches;
function setDial(value) {
  if (destination !== undefined && Math.abs(value - destination) < 0.0005) return;
  destination = value;
  cancelAnimationFrame(motion);
  motion = 0;
  const from = intro ? 0 : lastValue;
  const length = intro ? 1250 : Math.abs(value - from) > 40 ? 530 : 260;
  if (from === undefined || !ctx || dragging || reduced.matches || !demoInView || Math.abs(value - from) <= 0.5) {
    intro = false;
    draw(value);
    return;
  }
  draw(from);
  const start = performance.now() + (intro ? 65 : 0);
  intro = false;
  function advance(now) {
    if (document.hidden || !demoInView || reduced.matches) {
      motion = 0;
      draw(value);
      return;
    }
    const t = Math.max(0, Math.min(1, (now - start) / length));
    draw(from + (value - from) * (1 - (1 - t) ** 3 * (1 + 3 * t)));
    if (t < 1) motion = requestAnimationFrame(advance);
    else motion = 0;
  }
  motion = requestAnimationFrame(advance);
}

const wide = matchMedia('(min-width: 1150px) and (min-height: 870px)');
const turn = Math.PI * 2;
let ringVanes = null;
function buildVanes() {
  if (ringVanes) return;
  ringVanes = [];
  for (let i = 0; i < 200; i++) {
    const a = turn * i / 200;
    const twist = Math.sin(3 * a + .4);
    const x = 41 * twist;
    const y = -361 + 11 * twist;
    const fillPath = new Path2D();
    fillPath.moveTo(-2, -268);
    fillPath.lineTo(x - 3.6, y);
    fillPath.lineTo(x + 3.6, y);
    fillPath.lineTo(2, -268);
    fillPath.closePath();
    const strokePath = new Path2D();
    strokePath.moveTo(-2, -268);
    strokePath.lineTo(x - 3.6, y);
    strokePath.lineTo(x + 3.6, y);
    // A ridge of light moves along the fins instead of a flat neon arc.
    const ridge = .56 + .23 * Math.cos(a * 2 - .8);
    const onGrad = ctx.createLinearGradient(0, -267, x, y);
    onGrad.addColorStop(0, '#314700');
    onGrad.addColorStop(.21, '#78b708');
    onGrad.addColorStop(ridge, '#cbff50');
    onGrad.addColorStop(.92, '#aaff17');
    onGrad.addColorStop(1, '#f1ffb0');
    const offGrad = ctx.createLinearGradient(0, -267, x, y);
    offGrad.addColorStop(0, '#1a1d21');
    offGrad.addColorStop(ridge, '#595d65');
    offGrad.addColorStop(.94, '#35393f');
    offGrad.addColorStop(1, '#969ba6');
    ringVanes.push({
      a,
      fillPath,
      strokePath,
      onGrad,
      offGrad,
      offAlpha: .72 + .26 * Math.cos(a * 2 + .5)
    });
  }
}

function paintVane(c, v, on, alpha = 1) {
  c.save();
  c.rotate(v.a);
  c.globalAlpha = on ? alpha : v.offAlpha * alpha;
  c.fillStyle = on ? v.onGrad : v.offGrad;
  c.fill(v.fillPath);
  c.strokeStyle = on ? '#eeffad' : '#a3a9ac';
  c.lineWidth = .85;
  c.stroke(v.strokePath);
  c.restore();
}

function drawScale() {
  ctx.clearRect(-400, -400, 800, 800);
  for (let i = 0; i < 100; i++) {
    const a = turn * i / 100;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = i % 5 ? '#5c6060' : '#cdd2ce';
    ctx.fillRect(-.65, -253, 1.3, i % 5 ? 4 : 9);
    if (i % 25 === 0 && wide.matches) {
      ctx.translate(0, -225);
      ctx.rotate(-a);
      ctx.font = '14px Menlo, monospace';
      ctx.fillStyle = '#babdbd';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(i || '100', 0, 0);
    }
    ctx.restore();
  }
}

// Midline ray passing cleanly through the gap between vane (idx - 1) and vane (idx).
function gapRay(idx) {
  const a = turn * (idx - .5) / 200;
  const twist = Math.sin(3 * a + .4);
  const tx = 41 * twist;
  const ty = -361 + 11 * twist;
  const bx = 0;
  const by = -264;
  const dx = tx - bx;
  const dy = ty - by;
  // Intersect ray (bx, by) + s*(dx, dy) with outer circle R = 420.
  const A = dx * dx + dy * dy;
  const B = 2 * (bx * dx + by * dy);
  const C = bx * bx + by * by - 420 * 420;
  const s = (-B + Math.sqrt(B * B - 4 * A * C)) / (2 * A);
  const ox = bx + s * dx;
  const oy = by + s * dy;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return {
    bx: bx * cos - by * sin,
    by: bx * sin + by * cos,
    ox: ox * cos - oy * sin,
    oy: ox * sin + oy * cos
  };
}

// Clip to the changed part of the dial. Most frames update just one or two
// fins and the pointer, without copying two full 1600 × 1600 canvases.
function clearVanes(start, end) {
  const a = gapRay(start), b = gapRay(end);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a.bx, a.by);
  ctx.lineTo(a.ox, a.oy);
  ctx.arc(0, 0, 420, Math.atan2(a.oy, a.ox), Math.atan2(b.oy, b.ox));
  ctx.lineTo(b.bx, b.by);
  ctx.arc(0, 0, 264, Math.atan2(b.by, b.bx), Math.atan2(a.by, a.bx), true);
  ctx.closePath();
  ctx.clip();
  ctx.clearRect(-400, -400, 800, 800);
  ctx.restore();
}

function draw(n) {
  const clamped = Math.max(0, Math.min(100, n));
  const previous = lastValue;
  if (previous !== undefined && Math.abs(previous - clamped) < .0005) return;
  lastValue = clamped;
  text(level, String(Math.round(clamped)));
  if (!ctx) {
    dial.style.setProperty('--capacity', clamped + '%');
    return;
  }
  needle.style.transform = 'rotate(' + clamped / 100 + 'turn)';
  if (clamped < 5 || previous === undefined || previous < 5) {
    needle.style.setProperty('--power', Math.min(1, clamped / 5));
  }
  const count = 2 * clamped;
  const first = Math.floor(Math.min(count, 2 * previous));
  const last = Math.ceil(Math.max(count, 2 * previous));
  const redraw = previous === undefined || last - first >= 200;
  if (redraw) {
    buildVanes();
    ctx.setTransform(2, 0, 0, 2, 800, 800);
    drawScale();
    canvas.classList.add('ready');
    dial.classList.add('drawn');
  } else clearVanes(first, last);
  for (let i = redraw ? 0 : first; i < (redraw ? 200 : last); i++) {
    if (i + 1 > count) paintVane(ctx, ringVanes[i], false);
    if (i < count) paintVane(ctx, ringVanes[i], true, Math.min(1, count - i));
  }
}

wide.onchange = () => {
  const value = lastValue;
  lastValue = undefined;
  draw(value);
};

function openPanel(open) {
  awake.closeMini();
  context.hidden = true;
  statusButton.setAttribute('aria-expanded', open);
  if (open && panel.hidden) panel.classList.add('opening');
  panel.hidden = !open;
  if (!open && provider !== null) {
    provider = null;
    showRows();
  }
}

function back() {
  const previous = provider;
  provider = null;
  showRows(rows[previous]);
}

statusButton.onclick = () => openPanel(panel.hidden);
function options() {
  settle();
  openPanel(false);
  context.hidden = false;
  $('#awake-quick').focus({ preventScroll: true });
}
statusButton.oncontextmenu = event => {
  event.preventDefault();
  options();
};
statusButton.onkeydown = event => {
  if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
    event.preventDefault();
    options();
  }
};
document.addEventListener('pointerdown', event => {
  if (!$('#mini').hidden && !event.target.closest('#mini, #cube-button')) awake.closeMini();
  if (!context.hidden && !context.contains(event.target) && !statusButton.contains(event.target)) context.hidden = true;
});
$('#back').onclick = back;
rows.forEach(row => {
  row.onclick = () => {
    settle();
    const index = Number(row.dataset.index);
    if (provider === null) {
      provider = accounts[index].provider;
      group = accounts[index].group;
      showRows($('#back'));
    } else {
      choose(index);
      showRows(row);
      announce();
    }
  };
});
$$('.models button').forEach((button, index) => {
  button.onclick = () => {
    group = index;
    showRows(button);
  };
});

function quit() {
  settle();
  openPanel(false);
  statusButton.focus({ preventScroll: true });
}
$$('[data-quit]').forEach(button => button.onclick = quit);
document.addEventListener('keydown', event => {
  if (settings.open || $('#awake-dialog').open || !event.target.closest('.mac')) return;
  if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    awake.show();
    return;
  }
  if (event.key === ',' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    $('#panel [data-settings]').click();
  }
  if (event.key === 'Escape') {
    if (provider !== null) back();
    else quit();
  }
});

// All Settings controls are isolated to the sample. No credentials or OS settings.
$('#shows').innerHTML = $('#source').innerHTML;
function applySettings(event) {
  if (event?.target.id === 'shows') $('#source').selectedIndex = $('#shows').selectedIndex;
  if (event?.target.id === 'show') $('#percent').checked = $('#show').checked;
  $('#show').checked = $('#percent').checked;
  $('#shows').selectedIndex = $('#source').selectedIndex;
  $('#status span').hidden = !$('#percent').checked;
  $('.mac').classList.toggle('large', $('#size').selectedIndex === 1);
  updatePanel();
}

function tab(index) {
  $$('.tabs button').forEach((b, i) => b.setAttribute('aria-pressed', i === index));
  $('#general').hidden = index !== 0;
  $('#accounts').hidden = index !== 1;
  $('#confirm').hidden = true;
}

for (const [i, name] of providers.entries()) {
  const entries = accounts.filter(r => r.provider === i && r.group === 0);
  const details = document.createElement('details');
  // Only fixed sample data is used here.
  details.innerHTML = '<summary><svg class="icon" aria-hidden="true"><use href="#' +
    name.toLowerCase() + '"/></svg>' + name + '<span>' + entries.length + ' accounts</span></summary>';
  for (const { alias } of entries) {
    const line = document.createElement('div');
    line.textContent = alias;
    line.appendChild(document.createElement('small')).textContent =
      alias.toLowerCase() + '@' + name.toLowerCase() + '.example.com';
    details.append(line);
  }
  $('#accounts').insertBefore(details, $('#accounts button'));
}
$$('.tabs button').forEach((button, i) => button.onclick = () => tab(i));
$$('[data-settings]').forEach(button => {
  button.onclick = () => {
    settle();
    openPanel(true);
    settings.showModal();
  };
});
settings.onclose = () => {
  $('#confirm').hidden = true;
  $('#panel [data-settings]').focus({ preventScroll: true });
};
settings.onchange = context.onchange = applySettings;
$('#clear').onclick = () => {
  $('#confirm').hidden = false;
  $('#cancel').focus();
};
$('#cancel').onclick = () => {
  $('#confirm').hidden = true;
  $('#clear').focus();
};
$('#confirm button[type=reset]').onclick = event => {
  event.preventDefault();
  $('#general').reset();
  periods.forEach(select => select.selectedIndex = 0);
  awake.reset();
  document.dispatchEvent(new Event('demo-reset'));
  accounts = samples();
  selected.splice(0, 3, 0, 6, 8);
  target = selected[1];
  openChat(1);
  provider = null;
  group = offset = progress = 0;
  settings.close();
  showRows();
  applySettings();
};

const navToggle = $('#nav-toggle');
navToggle.hidden = false;
navToggle.onclick = () => navToggle.setAttribute('aria-expanded', navToggle.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', event => {
  if (!navToggle.contains(event.target)) navToggle.setAttribute('aria-expanded', false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
    navToggle.setAttribute('aria-expanded', false);
    navToggle.focus();
  }
});

const metrics = $$('.metrics button');
metrics.forEach(button => {
  button.disabled = false;
  button.onclick = () => {
    metrics.forEach(option => option.setAttribute('aria-pressed', option === button));
    $('.board').dataset.part = button.dataset.part;
  };
});

const awake = setupAwake();
openChat(1);
showRows();
applySettings();
$$('.mac button[disabled]').forEach(button => button.disabled = false);
send.hidden = false;
// Stay on the newest message when the thread changes height.
if ('ResizeObserver' in window) {
  new ResizeObserver(() => { thread.scrollTop = thread.scrollHeight; }).observe(thread);
}

// Pause hero animations when the section is off screen or the tab is hidden.
function syncDemoVisibility() {
  const paused = !demoInView || document.hidden;
  demoSection.classList.toggle('paused', paused);
  if (!paused && destination !== undefined && !motion) draw(destination);
  if (paused && motion) {
    cancelAnimationFrame(motion);
    motion = 0;
    if (destination !== undefined) draw(destination);
  }
  if (paused && frame) settle();
}
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    demoInView = entry.isIntersecting;
    syncDemoVisibility();
  }).observe(demoSection);
}
document.addEventListener('visibilitychange', syncDemoVisibility);
if (typeof reduced.addEventListener === 'function') {
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      if (motion) { cancelAnimationFrame(motion); motion = 0; }
      if (frame) settle();
      if (destination !== undefined) draw(destination);
    }
  });
}

// Later sections rise into place the first time they scroll into view.
if ('IntersectionObserver' in window && !reduced.matches) {
  const reveal = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('shown');
    reveal.unobserve(entry.target);
  }), { rootMargin: '0px 0px -10% 0px' });
  $$('.awake-copy, .stage, #awake .note, .performance-copy, .board, .iphone-copy, .phone-demo').forEach(el => {
    el.classList.add('reveal');
    reveal.observe(el);
  });
}
