'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

// The Mac link follows the newest GitHub release, so attach each DMG as Espresso.dmg.
const downloads = {
  mac: 'https://github.com/JodieFlacko/espresso/releases/latest/download/Espresso.dmg',
  iphone: 'https://testflight.apple.com/join/pEN3HvB5'
};
function configureDownload(link, url, label) {
  if (!url) return;
  link.href = url;
  link.removeAttribute('aria-disabled');
  link.querySelector('b').textContent = label;
}
configureDownload($('#mac-download'), downloads.mac, 'Download ↓');
configureDownload($('#phone-download'), downloads.iphone, 'Join TestFlight ↗');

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
const canvas = $('canvas');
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
const refreshed = 940;
const end = 1000;

function elapsed() {
  return Math.floor(accounts[target].minutes * Math.min(progress / due, 1));
}

function spend(fraction) {
  // Earlier prompts cost a little more than later ones.
  return fraction * (1.32 - .32 * fraction);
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
  const level = value ? 'max(3px, ' + value + '%)' : '0%';
  bar.style.setProperty('--level', level);
  const warning = parseInt($('#warning').value, 10);
  bar.className = value <= 10 ? 'critical' : value < warning ? 'low' : '';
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
  // The actual menu item uses the lowest chosen reading, falling back to weekly
  // when the chosen 5-hour reading is missing. The large dial follows the demo account.
  awake.sync(581 + offset + elapsed());
  const source = $('#source').selectedIndex;
  const active = source ? [selected[source - 1]] : selected;
  const current = active.map(index => {
    const r = reading(index);
    const week = periods[r.provider].selectedIndex || r.short === null;
    return { ...r, value: week ? r.weekly : r.short, period: week ? 'Weekly' : '5-Hour' };
  }).reduce((a,b) => a.value <= b.value ? a : b);
  const {value: lowest, period} = current;
  const label = [providers[current.provider], current.alias, period, lowest + '% left'].join(' · ');
  statusButton.title = label;
  const arc = $('#status circle:last-child');
  arc.style.visibility = lowest ? '' : 'hidden';
  arc.setAttribute('stroke-dasharray', lowest + ' 100');
  text($('#status span'), lowest + '%');
  statusButton.setAttribute('aria-label', 'Espresso menu bar panel, ' + label + (awake.combined() ? ', Keep Awake is on' : ''));
  text($('#clock'), timeOfDay());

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
// Scripts play in turn. A chat opens with two exchanges already on screen.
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
  line = 2;
  history = [0, 1].flatMap(exchange);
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
  if (!reading(target).short || progress >= refreshed) {
    messages.push(['event', 'You’ve hit your limit. It resets at ' + resetTime() + '.']);
  }
  if (progress >= refreshed) messages.push(['event', 'It’s ' + resetTime() + '. Your limit has reset.']);
  return messages;
}

function converse(r) {
  const name = providers[r.provider];
  const messages = transcript();
  const spent = !r.short;
  const prompt = spent ? 'Skip to reset' : script(line + sent())[0];
  const key = JSON.stringify([messages, prompt, !!frame, name, r.alias]);
  if (send.dataset.key === key) return;
  send.dataset.key = key;

  // Only touch messages that changed, so the rest of the thread can glide up.
  let same = 0;
  while (same < shown.length && String(shown[same]) === String(messages[same])) same++;
  const live = same && messages.length > same && !dragging;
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
    thread.scrollTo({ top: thread.scrollHeight, behavior: live && !reduced.matches ? 'smooth' : 'instant' });
  }
  shown = messages;

  const field = $('#send b');
  text($('#send small span'), name + ' · ' + r.alias);
  send.classList.toggle('busy', !!frame);
  send.classList.toggle('waiting', spent && !frame);
  if (frame) field.textContent = spent ? 'Waiting for the reset…' : 'Message ' + name + '…';
  else if (spent || !live) text(field, prompt);
  else if (field.textContent !== prompt) {
    // The next prompt types itself once the reply has landed.
    field.replaceChildren(...[...prompt].map((letter, i) => {
      const span = document.createElement('span');
      span.textContent = letter;
      span.style.animationDelay = 650 + i * 24 + 'ms';
      return span;
    }));
  }
  send.setAttribute('aria-label', frame ? 'Skip ahead' : spent ? prompt : 'Send: ' + prompt);
}

function update() {
  const r = reading(target);
  converse(r);
  updatePanel();
  setDial(r.short ?? 0);
  text($('.level span'), r.short === null ? 'Updating…' :
    r.short ? 'left · resets in ' + countdown(r.minutes) : 'Resets at ' + resetTime());
}

function announce() {
  const r = reading(target);
  text($('#chat .sr'), [providers[r.provider], r.alias, '5-Hour', r.short + '% left',
    progress >= refreshed ? 'limit reset' : 'resets in ' + countdown(r.minutes)].join(', '));
}

function seek(value) {
  cancelAnimationFrame(frame);
  frame = 0;
  progress = Math.max(0, Math.min(end, value));
  update();
}

// Finish whatever is in flight: a reply, or the wait for the reset.
function settle() {
  if (!frame) return;
  seek(goal);
  announce();
}

function glide(to, length) {
  const from = progress;
  const start = performance.now();
  goal = to;
  function tick(now) {
    const t = Math.max(0, (now - start) / length);
    if (t >= 1) return settle();
    progress = from + (to - from) * t * t * (3 - 2 * t);
    frame = requestAnimationFrame(tick);
    update();
  }
  frame = requestAnimationFrame(tick);
  if (reduced.matches) settle();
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
  if (!reading(target).short) return glide(end, 1500);
  if (progress >= refreshed) commit();
  glide((sent() + 1) / turns() * exhausted, 1200);
};

// The pointer can also scrub the illuminated arc, and the chat follows.
let dragging = false;
function scrubArc(event) {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left - rect.width / 2;
  const y = rect.top + rect.height / 2 - event.clientY;
  const radius = Math.hypot(x, y) / rect.width;
  if (!dragging && (radius < .31 || radius > .49)) return;
  dragging = true;
  if (event.type !== 'pointerup') canvas.setPointerCapture(event.pointerId);
  const fraction = (Math.atan2(x, y) / (Math.PI * 2) + 1) % 1;
  const spent = Math.max(0, 1 - fraction * 100 / Math.max(1, accounts[target].short));
  followTarget();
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
  if (touchStart !== undefined && !dragging) {
    scrubArc(event);
    dragging = false;
  }
  touchStart = undefined;
};
canvas.onpointercancel = () => { touchStart = undefined; };
canvas.onpointermove = event => {
  if (!event.isPrimary) return;
  if (dragging || (touchStart !== undefined && Math.abs(event.clientX - touchStart) > 10)) scrubArc(event);
};
canvas.onlostpointercapture = () => { dragging = false; announce(); };

let lastValue;
let destination;
let motion;
// The ring fills once on arrival, then follows the session.
let intro = !reduced.matches;
function setDial(value) {
  if (value === destination) return;
  destination = value;
  cancelAnimationFrame(motion);
  const from = intro ? 0 : lastValue;
  const length = intro ? 1500 : Math.abs(value - from) > 40 ? 360 : 180;
  if (from === undefined || !ctx || dragging || reduced.matches || Math.abs(value - from) <= 2) {
    draw(value);
    return;
  }
  draw(from);
  const start = performance.now() + (intro ? 150 : 0);
  intro = false;
  function advance(now) {
    const t = Math.max(0, Math.min(1, (now - start) / length));
    draw(Math.round(value + (from - value) * (1 - t) ** 3));
    if (t < 1) motion = requestAnimationFrame(advance);
  }
  motion = requestAnimationFrame(advance);
}
const wide = matchMedia('(min-width: 1150px) and (min-height: 870px)');
wide.onchange = () => { lastValue = destination = undefined; update(); };

function draw(n) {
  if (lastValue === n) return;
  lastValue = n;
  text(level, String(n));
  if (!ctx) {
    $('.dial').style.setProperty('--capacity', n + '%');
    return;
  }
  const turn = Math.PI * 2;
  ctx.setTransform(2, 0, 0, 2, 800, 800);
  ctx.clearRect(-400, -400, 800, 800);
  // Two vanes per percentage point. The three lobes echo the prism faces.
  for (let i = 0; i < 200; i++) {
    const a = turn * i / 200;
    const on = i < n * 2;
    const twist = Math.sin(3 * a + .4);
    const x = 34 * twist;
    const y = -361 + 11 * twist;
    ctx.save();
    ctx.rotate(a);
    const g = ctx.createLinearGradient(0, -267, x, y);
    g.addColorStop(0, on ? '#457203' : '#1f2224');
    g.addColorStop(.52, on ? '#9ae521' : '#484c50');
    g.addColorStop(1, on ? '#d4ff79' : '#85898e');
    ctx.globalAlpha = on ? 1 : .8 + .2 * Math.cos(a * 2 + .5);
    ctx.beginPath();
    ctx.moveTo(-2, -268);
    ctx.lineTo(x - 3.6, y);
    ctx.lineTo(x + 3.6, y);
    ctx.lineTo(2, -268);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = on ? '#eeffad' : '#a3a9ac';
    ctx.lineWidth = .85;
    ctx.beginPath();
    ctx.moveTo(-2, -268);
    ctx.lineTo(x - 3.6, y);
    ctx.lineTo(x + 3.6, y);
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 100; i++) {
    const a = turn * i / 100;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = i % 5 ? '#5c5f60' : '#ddd';
    ctx.fillRect(-.65, -253, 1.3, i % 5 ? 4 : 9);
    if (i % 25 === 0 && wide.matches) {
      ctx.translate(0, -223);
      ctx.rotate(-a);
      ctx.font = '15px Menlo, monospace';
      ctx.fillStyle = '#babdbd';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(i || '100', 0, 0);
    }
    ctx.restore();
  }
  ctx.rotate(n * turn / 100);
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.moveTo(-6, -263);
  ctx.lineTo(6, -263);
  ctx.lineTo(0, -254);
  ctx.fill();
  canvas.classList.add('ready');
  $('.dial').classList.add('drawn');
}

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

// Later sections rise into place the first time they scroll into view.
if ('IntersectionObserver' in window && !reduced.matches) {
  const reveal = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('shown');
    reveal.unobserve(entry.target);
  }), { rootMargin: '0px 0px -10% 0px' });
  $$('.awake-copy, .stage, #awake .note, #iphone > div, #privacy, #get').forEach(el => {
    el.classList.add('reveal');
    reveal.observe(el);
  });
}
