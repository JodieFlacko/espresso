'use strict';

// The iPhone shows the readings of the demo Mac above: `selected`, `reading` and friends come from main.js.
(() => {
  const screen = $('.screen');
  const views = $$('.phone-views button');
  const marks = providers.map(name => name.toLowerCase());
  const icon = provider => `<svg class="icon" aria-hidden="true"><use href="#${marks[provider]}"/></svg>`;
  const col = title => `<span class="col">${title ? `<em>${title}</em>` : ''}<b></b><i class="bar-line"></i><u></u></span>`;
  const step = (label, path) => `<button data-step="${label}" aria-label="${label} account"><i><svg viewBox="0 0 8 12" aria-hidden="true"><path d="${path}"/></svg></i></button>`;
  const each = make => [0, 1, 2].map(make).join('');
  const gauge = '<span class="balance"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28"/><circle cx="32" cy="32" r="28" pathLength="100"/></svg><b></b></span>';

  screen.innerHTML = `
    <canvas class="wallpaper" width="804" height="1748" aria-hidden="true"></canvas>
    <div class="pane home" data-pane="home">
      <div class="widget overview"><div class="heads" aria-hidden="true"><span>5-Hour</span><span>Weekly</span></div>
        ${each(p => `<button data-open="${p}">${icon(p)}<span class="name"></span>${col()}${col()}</button>`)}</div>
      <div class="widget small"><button class="body"><span class="who"><svg class="icon" aria-hidden="true"><use/></svg><span class="name"></span></span><span class="cols">${col('5-Hour')}${col('Weekly')}</span></button>
        <div class="steps">${step('Previous', 'M6.5 1 1.5 6l5 5')}<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>${step('Next', 'M1.5 1l5 5-5 5')}</div></div>
      <button class="launch"><img src="icon.png" alt="" width="64" height="64" draggable="false">Espresso</button>
    </div>
    <div class="pane app" data-pane="app">
      <svg class="spinner" viewBox="0 0 28 28" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => `<path d="M14 3v6" transform="rotate(${i * 45} 14 14)" opacity="${(i + 1) / 8}"/>`).join('')}</svg>
      <div class="list">
        <h3>Espresso</h3>
        <div class="phone-mac">
          <img width="340" height="164" alt="" src="mac-lit.webp" loading="lazy" draggable="false">
          <div class="machine">MacBook Air<span>82% <i></i></span></div>
          <div class="machine-status"></div>
          <button class="phone-power" aria-pressed="true"><svg class="icon" aria-hidden="true"><use href="#cube"/></svg>Keep Awake<span>On</span></button>
        </div>
        <div class="summary"><b>You can keep working</b><span></span></div>
        <div class="cards">${each(p => `<button class="card" data-account="${p}">
          <span class="who">${icon(p)}<span class="alias"></span></span>
          ${gauge}<span class="period">5-Hour<small></small></span>
          <span class="week">Weekly<b></b><i class="bar-line"></i></span>
        </button>`)}</div>
      </div>
      <div class="account-page" hidden>
        <button class="account-back" aria-label="Back to summary">‹</button>
        <strong></strong>${gauge}
        <div class="cols">${col('5-Hour')}${col('Weekly')}</div>
        <button class="remind" role="switch" aria-checked="false">Notify Me When It Resets<i></i></button>
        <p>5-Hour · Demo only</p>
      </div>
      <button class="more-dots" aria-label="More" aria-expanded="false"><i></i><i></i><i></i></button>
      <a class="menu" href="#mac-download"><svg viewBox="0 0 18 22" aria-hidden="true"><path d="M9 14V2M5 5.500 9 1.500l4 4M5.500 9H3.500A1.500 1.500 0 0 0 2 10.500v8A1.500 1.500 0 0 0 3.500 20h11a1.500 1.500 0 0 0 1.500-1.500v-8A1.500 1.500 0 0 0 14.500 9h-2"/></svg>Send the Mac App</a>
      <div class="ghost" aria-hidden="true"></div>
    </div>
    <div class="pane lock" data-pane="lock">
      <canvas class="wallpaper" width="804" height="1748" aria-hidden="true"></canvas>
      <button class="unlock" aria-label="Unlock"></button>
      <div class="lock-date"><span></span><i></i></div>
      <div class="lock-time"></div>
      <div class="accessories">
        <button class="rect" data-open="1"><span class="who">${icon(1)}<span class="alias"></span></span>
          <span><span class="when"></span><b></b></span><i class="bar-line"></i>
          <span><span class="when"></span><b></b></span><i class="bar-line"></i></button>
        ${[0, 2].map(p => `<button class="circle" data-open="${p}"><svg class="gauge" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28"/><circle cx="32" cy="32" r="28" pathLength="100"/></svg>${icon(p)}<b></b></button>`).join('')}
      </div>
      <p class="hint" aria-hidden="true">Swipe up to open</p>
    </div>
    <div class="status" aria-hidden="true"><span></span>
      <svg viewBox="0 0 19 12"><rect y="7.5" width="3.2" height="4.5" rx="1"/><rect x="5.2" y="5" width="3.2" height="7" rx="1"/><rect x="10.4" y="2.5" width="3.2" height="9.5" rx="1"/><rect x="15.6" width="3.2" height="12" rx="1"/></svg>
      <svg class="icon" style="width:17px"><use href="#wifi"/></svg>
      <svg viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="#fff" opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2.5"/><path d="M25 4.5v4c1-.3 1.5-1 1.5-2s-.5-1.7-1.5-2Z" opacity=".5"/></svg></div>
    <span class="island" aria-hidden="true"><svg viewBox="0 0 14 18"><path class="shackle" d="M3.500 9V5.500a3.500 3.500 0 0 1 7 0V9"/><rect x="1" y="8" width="12" height="9" rx="2.200"/></svg></span>
    <span class="edge top"></span>
    <button class="edge home-bar" aria-label="Go to the Home Screen"></button>`;

  const find = selector => screen.querySelector(selector);
  const panes = [...screen.querySelectorAll('.pane')];
  let browsed = 1;
  const cards = [...screen.querySelectorAll('.card')];
  const accountPage = find('.account-page');
  const reminders = new Set();
  let detail = null;
  let phoneVisible = true;

  const level = value => !value ? '0%' : `max(4px, ${value}%)`;
  const percent = value => value === null ? '—' : value + '%';
  function resets(minutes) {
    if (minutes < 60) return `Resets in ${minutes} minute${minutes === 1 ? '' : 's'}`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `Resets in ${hours} hour${hours === 1 ? '' : 's'}`;
    const days = Math.round(minutes / 1440);
    return days === 1 ? 'Resets tomorrow' : `Resets in ${days} days`;
  }
  function bar(el, value) {
    el.style.setProperty('--level', level(value));
    el.className = 'bar-line' + (value === null ? '' : value <= 10 ? ' critical' : value < 30 ? ' low' : '');
  }
  function columns(root, r, label) {
    const [short, week] = root.querySelectorAll('.col');
    for (const [el, value, minutes] of [[short, r.short, r.minutes], [week, r.weekly, r.weekMinutes]]) {
      text(el.querySelector('b'), percent(value));
      text(el.querySelector('u'), value === null ? ' ' : label(minutes));
      bar(el.querySelector('i'), value);
    }
  }
  const spoken = r => `${providers[r.provider]}, ${accountName(r)}. 5-Hour ${r.short === null ? 'updating' : r.short + '% left'}. Weekly ${r.weekly}% left.`;
  function name(el, r) {
    const model = r.provider === 0 ? models[r.group] : '';
    if (el.dataset.name === r.alias + model) return;
    el.dataset.name = r.alias + model;
    el.textContent = r.alias;
    if (model) el.appendChild(document.createElement('small')).textContent = model;
  }

  function setGauge(el, r) {
    const ring = el.querySelector('circle:last-child');
    ring.setAttribute('stroke-dasharray', (r.short || 0) + ' 100');
    ring.style.visibility = r.short ? '' : 'hidden';
    el.dataset.state = r.short === null || !r.weekly ? 'waiting' : r.short <= 10 ? 'critical' : r.short < 30 ? 'low' : 'ok';
    text(el.querySelector('b'), percent(r.short));
  }

  function showAccount(index) {
    detail = index;
    accountPage.hidden = detail === null;
    list.inert = more.inert = detail !== null;
    if (detail !== null) {
      sync();
      find('.account-back').focus({ preventScroll: true });
    }
  }

  function sync() {
    const all = selected.map(reading);
    const clock = timeOfDay().split(' ');
    text(find('.status span'), clock[1]);
    text(find('.lock-time'), clock[1]);
    text(find('.lock-date span'), clock[0]);
    const claude = all[1];
    text(find('.lock-date i'), `Claude ${percent(claude.short)}` + (claude.short === null ? '' : ` · ${countdown(claude.minutes)}`));

    const rect = find('.rect');
    name(rect.querySelector('.alias'), claude);
    [['5-Hour', claude.short, claude.minutes], ['Weekly', claude.weekly, claude.weekMinutes]].forEach(([title, value, minutes], i) => {
      text(rect.querySelectorAll('.when')[i], title + (value === null ? '' : ' · ' + countdown(minutes)));
      text(rect.querySelectorAll('b')[i], percent(value));
      bar(rect.querySelectorAll('.bar-line')[i], value);
    });
    screen.querySelectorAll('.circle').forEach(el => {
      const r = all[el.dataset.open];
      const ring = el.querySelector('.gauge circle:last-child');
      ring.setAttribute('stroke-dasharray', `${r.short || 0} 100`);
      ring.style.visibility = r.short ? '' : 'hidden';
      text(el.querySelector('b'), percent(r.short));
    });
    screen.querySelectorAll('[data-open]').forEach(el => el.setAttribute('aria-label', spoken(all[el.dataset.open])));
    screen.querySelectorAll('.home .overview button').forEach((el, i) => {
      name(el.querySelector('.name'), all[i]);
      columns(el, all[i], countdown);
    });
    const power = find('.phone-power');
    const on = $('#awake-quick').checked;
    power.setAttribute('aria-pressed', on);
    text(power.querySelector('span'), on ? 'On' : 'Off');
    text(find('.machine-status'), on ? $('#timer .power small').textContent : 'Your Mac can sleep');

    const spent = all.filter(r => r.short === 0 || !r.weekly).length;
    const low = all.filter(r => r.short && r.weekly && Math.min(r.short, r.weekly) < 30).length;
    const ready = all.length - spent - low;
    text(find('.summary b'), spent === all.length ? 'Everything is used up' : 'You can keep working');
    text(find('.summary span'), all.some(r => r.short === null) ? 'Updating…' :
      ready === all.length ? 'All 3 accounts are ready.' :
      [ready && ready + ' ready', low && low + ' running low', spent && spent + ' used up'].filter(Boolean).join(', ') + '.');
    cards.forEach((card, i) => {
      const r = all[i];
      card.setAttribute('aria-label', spoken(r));
      card.style.order = r.short === 0 || !r.weekly ? -2 : Math.min(r.short, r.weekly) < 30 ? -1 : 0;
      text(card.querySelector('.alias'), r.alias);
      setGauge(card.querySelector('.balance'), r);
      text(card.querySelector('.period small'), r.short === null ? 'Updating…' : '↻ ' + countdown(r.minutes));
      text(card.querySelector('.week b'), percent(r.weekly));
      bar(card.querySelector('.week i'), r.weekly);
    });
    if (detail !== null) {
      const r = all[detail];
      text(accountPage.querySelector('strong'), providers[detail] + ' · ' + r.alias);
      setGauge(accountPage.querySelector('.balance'), r);
      columns(accountPage, r, resets);
      find('.remind').setAttribute('aria-checked', reminders.has(selected[detail]));
    }

    const small = find('.small .body');
    small.setAttribute('aria-label', spoken(all[browsed]));
    small.querySelector('use').setAttribute('href', '#' + marks[browsed]);
    name(small.querySelector('.name'), all[browsed]);
    columns(small, all[browsed], countdown);
    screen.querySelectorAll('.home .dots i').forEach((dot, i) => dot.classList.toggle('on', i === browsed));

    const r = reading(target);
    text($('#phone-state'), r.short ? 'Same limits as the demo Mac.' :
      progress >= refreshed || r.short === null ? 'Updating…' : `${r.alias} is out until ${resetTime()}.`);
    text($('#phone-send'), r.short ? 'Send another message' : 'Skip to the reset');
    text($('#phone-tail'), r.short ? ' and watch them drop.' : '');
  }

  // Motion. Everything on screen is a spring, so a finger can catch it halfway and a flick keeps its speed.
  const W = 402, H = 874;
  const app = find('.app'), home = find('.home'), lock = find('.lock'), ghost = find('.ghost'), menu = find('.menu');
  const list = find('.list'), spinner = find('.spinner'), more = find('.more-dots');
  const side = $('.side');
  const springs = {};
  function spring(name, value, response, damping) {
    springs[name] = { value, target: value, speed: 0, response, damping };
  }
  spring('curtain', 0, .42, .9);  // Lock Screen: 0 covers, -H is off the top
  for (const edge of ['x', 'y', 'w', 'h']) spring(edge, 0, .4, .84); // the app's frame
  spring('fade', 0, .24, 1);      // from the tapped widget to the app
  spring('scroll', 0, .45, 1);
  spring('page', 0, .4, .8);
  spring('menu', 0, .3, .78);

  let tick = 0;
  let last = 0;
  function animate(targets, speeds = {}) {
    for (const [name, target] of Object.entries(targets)) {
      const s = springs[name];
      s.target = target;
      if (speeds[name] !== undefined) s.speed = speeds[name];
      if (reduced.matches) { s.value = target; s.speed = 0; }
    }
    render();
    if (!tick) { last = 0; tick = requestAnimationFrame(advance); }
  }
  function hold(values) {
    for (const [name, value] of Object.entries(values)) Object.assign(springs[name], { value, target: value, speed: 0 });
    render();
  }
  function advance(now) {
    const time = last ? Math.min(.04, (now - last) / 1000) : 1 / 60;
    last = now;
    let moving = false;
    for (const s of Object.values(springs)) {
      const rate = 2 * Math.PI / s.response;
      const steps = Math.ceil(time * 480);
      for (let i = 0; i < steps; i++) {
        s.speed += (rate * rate * (s.target - s.value) - 2 * s.damping * rate * s.speed) * time / steps;
        s.value += s.speed * time / steps;
      }
      const fine = Math.abs(s.target) <= 1 && Math.abs(s.value) <= 1.5 ? .002 : .1;
      if (Math.abs(s.target - s.value) < fine && Math.abs(s.speed) < fine * 20) { s.value = s.target; s.speed = 0; }
      else moving = true;
    }
    tick = moving ? requestAnimationFrame(advance) : 0;
    render();
  }

  // Where the app comes from, and where it goes back to.
  const places = {
    overview: { x: 19, y: 76, w: 364, h: 170, r: 25, el: find('.overview') },
    small: { x: 19, y: 270, w: 170, h: 170, r: 25, el: find('.small') },
    icon: { x: 259, y: 283, w: 64, h: 64, r: 15, el: find('.launch img') }
  };
  let place = places.icon;
  let locked = false;
  let open = true;
  const frameOf = p => ({ x: p.x, y: p.y, w: p.w, h: p.h });
  const full = { x: 0, y: 0, w: W, h: H };
  const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));

  function render() {
    const v = name => springs[name].value;
    const up = Math.min(1, -v('curtain') / H);
    lock.style.transform = `translateY(${Math.min(0, v('curtain'))}px)`;
    lock.style.visibility = up > .998 ? 'hidden' : 'visible';
    find('.hint').style.opacity = Math.max(0, 1 - up * 6);

    const out = open || springs.w.speed !== 0 || Math.abs(v('w') - place.w) > .5 || Math.abs(v('h') - place.h) > .5;
    const size = v('w') / W;
    const height = Math.max(1, Math.min(H, v('h') / size));
    const spread = Math.max(0, Math.min(1, (v('h') - place.h) / (H - place.h)));
    app.style.visibility = out ? 'visible' : 'hidden';
    place.el.style.opacity = out ? 0 : 1;
    if (out) {
      app.style.transform = `translate(${v('x') + v('page') * (1 - spread)}px, ${v('y')}px) scale(${size})`;
      app.style.clipPath = `inset(0 0 ${H - height}px 0 round ${mix(place.r, 62, spread) / Math.max(size, .45)}px)`;
      ghost.style.opacity = 1 - Math.max(0, Math.min(1, v('fade')));
    }
    // The Home Screen sits back while an app or the Lock Screen is in front.
    const depth = out ? spread : 0;
    home.style.transform = `translateX(${v('page')}px) scale(${mix(.88, 1, up) - .1 * depth})`;
    home.style.opacity = Math.min(mix(.3, 1, up * 1.4), 1 - .75 * depth);
    find('.wallpaper').style.transform = `scale(${1 + .08 * depth})`;
    // Fully covered: hide it, or rounding leaves a sliver at the edge of the glass.
    find('.wallpaper').style.visibility = depth > .995 ? 'hidden' : 'visible';

    find('.status span').style.opacity = up;
    list.style.transform = `translateY(${v('scroll')}px)`;
    find('h3').style.transform = `scale(${1 + Math.max(0, v('scroll')) / 1400})`;
    spinner.style.opacity = Math.max(0, Math.min(1, (v('scroll') - 18) / 50));
    menu.style.transform = `scale(${Math.max(0, .25 + .75 * v('menu'))})`;
    menu.style.opacity = Math.min(1, v('menu') * 1.5);
    menu.style.visibility = v('menu') > .01 ? 'visible' : 'hidden';
  }

  let view;
  function settled() {
    const next = locked ? 'lock' : open ? 'app' : 'home';
    if (next === view) return;
    view = screen.dataset.view = next;
    panes.forEach(pane => {
      pane.classList.toggle('now', pane.dataset.pane === next);
      pane.inert = pane.dataset.pane !== next;
    });
    find('.home-bar').hidden = next === 'home';
    find('.home-bar').setAttribute('aria-label', locked ? 'Unlock' : 'Go to the Home Screen');
    views.forEach(button => button.setAttribute('aria-pressed', button.dataset.view === next));
  }

  function unlock(speed) {
    wake();
    locked = false;
    animate({ curtain: -H }, { curtain: speed });
    settled();
  }
  function cover(speed) {
    locked = true;
    toggleMenu(false);
    animate({ curtain: 0 }, { curtain: speed });
    settled();
    faceID();
  }
  function launch(from, account) {
    if (!open && springs.w.speed === 0) {
      place = from;
      ghost.replaceChildren(from.el.cloneNode(true));
      ghost.firstChild.removeAttribute('style');
      ghost.querySelectorAll('button').forEach(button => { button.tabIndex = -1; });
      ghost.firstChild.className += ' copy';
      ghost.style.transform = `scale(${W / from.w})`;
      hold({ ...frameOf(from), fade: 0, scroll: 0 });
    }
    open = true;
    // From the Lock Screen the app is already there when the cover lifts.
    if (locked) hold({ ...full, fade: 1 });
    else animate({ ...full, fade: 1 });
    if (locked) unlock();
    settled();
    showAccount(account ?? null);
  }
  function close(speeds) {
    open = false;
    showAccount(null);
    toggleMenu(false);
    animate({ ...frameOf(place), fade: 0, scroll: 0 }, speeds);
    settled();
  }
  function toggleMenu(shown) {
    more.setAttribute('aria-expanded', shown);
    menu.tabIndex = shown ? 0 : -1;
    animate({ menu: shown ? 1 : 0 });
  }

  let scanning;
  function faceID() {
    clearTimeout(scanning);
    const island = find('.island');
    island.classList.remove('scan');
    void island.offsetWidth;
    island.classList.add('scan');
    scanning = setTimeout(() => island.classList.remove('scan'), 1900);
  }
  function wake() {
    if (!screen.classList.contains('asleep')) return false;
    screen.classList.remove('asleep');
    faceID();
    return true;
  }
  side.onclick = () => {
    if (wake()) return;
    // The side button turns the screen off at once; the cover doesn't slide.
    locked = true;
    hold({ curtain: 0, menu: 0 });
    if (springs.w.speed) hold(open ? { ...full, fade: 1 } : { ...frameOf(place), fade: 0 });
    settled();
    screen.classList.add('asleep');
  };

  // One finger. What it moves depends on where it starts, as on iOS.
  const resist = distance => Math.sign(distance) * (1 - 1 / (Math.abs(distance) * .55 / H + 1)) * H;
  let finger;
  let swallow = false;
  const point = event => {
    const box = screen.getBoundingClientRect();
    return { x: (event.clientX - box.left) * W / box.width, y: (event.clientY - box.top) * W / box.width, t: event.timeStamp };
  };
  screen.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    swallow = false;
    finger = { id: event.pointerId, touch: event.pointerType === 'touch', start: point(event), trail: [point(event)], edge: event.target.closest('.edge') };
  });
  screen.addEventListener('pointermove', event => {
    if (!finger || event.pointerId !== finger.id) return;
    const p = point(event);
    const dx = p.x - finger.start.x, dy = p.y - finger.start.y;
    finger.trail = [...finger.trail.filter(q => p.t - q.t < 90), p];
    if (!finger.kind) {
      if (Math.hypot(dx, dy) < 7) return;
      const vertical = Math.abs(dy) > Math.abs(dx);
      finger.kind = screen.classList.contains('asleep') ? 'none' :
        locked ? (vertical ? 'cover' : 'none') :
        finger.start.y < 56 && vertical && dy > 0 ? 'cover' :
        open && finger.start.y > H - 70 && dy < 0 ? 'app' :
        open && vertical && !finger.touch ? 'scroll' :
        !open && !vertical ? 'page' : 'none';
      if (finger.kind === 'none') return;
      finger.from = { ...Object.fromEntries(Object.entries(springs).map(([name, s]) => [name, s.value])) };
      // Coming down from the top, the cover's edge sits under the finger.
      if (finger.kind === 'cover' && !locked) finger.from.curtain = finger.start.y - H;
      swallow = true;
      screen.setPointerCapture(event.pointerId);
      screen.classList.add('dragging');
      if (finger.kind === 'scroll') toggleMenu(false);
    }
    if (finger.kind === 'cover') {
      const y = finger.from.curtain + dy;
      hold({ curtain: y > 0 ? 0 : Math.max(-H, y) });
    } else if (finger.kind === 'app') {
      // The app shrinks into a card that hangs from the finger.
      const lift = Math.max(0, -dy);
      const size = Math.max(.3, 1 - 1.17 * lift / H);
      hold({ w: W * size, h: H * size, x: (W - W * size) / 2 + dx * Math.min(1, lift / 120), y: dy < 0 ? H - lift - H * size : 0, fade: 1 });
    } else if (finger.kind === 'scroll') hold({ scroll: resist(dy + finger.from.scroll) });
    else if (finger.kind === 'page') hold({ page: resist(dx) * .6 });
  });
  function lift(event) {
    if (!finger || event.pointerId !== finger.id) return;
    const { kind, trail } = finger;
    const p = trail.at(-1), q = trail[0];
    const span = Math.max(.012, (event.timeStamp - q.t) / 1000);
    const cancelled = event.type === 'pointercancel';
    const vx = cancelled ? 0 : (p.x - q.x) / span, vy = cancelled ? 0 : (p.y - q.y) / span;
    finger = undefined;
    screen.classList.remove('dragging');
    if (!kind || kind === 'none') return;
    if (kind === 'cover') {
      // Where the flick would land decides, not where the finger left.
      const lands = springs.curtain.value + vy * .2;
      if (lands < -H * (view === 'lock' ? .28 : .6)) unlock(vy);
      else cover(vy);
    } else if (kind === 'app') {
      const raised = H - springs.h.value;
      if (raised - vy * .25 > 190) close({ x: vx, y: vy * .5, w: 0, h: 0 });
      else animate({ ...full, fade: 1 });
    } else if (kind === 'scroll') {
      if (springs.scroll.value > 78) refresh();
      else animate({ scroll: 0 });
    } else animate({ page: 0 });
  }
  screen.addEventListener('pointerup', lift);
  screen.addEventListener('pointercancel', lift);

  // Pull to refresh asks iCloud again, as in the app.
  function refresh() {
    spinner.classList.add('busy');
    animate({ scroll: 62 });
    setTimeout(() => {
      spinner.classList.remove('busy');
      animate({ scroll: 0 });
    }, 1100);
  }

  screen.addEventListener('click', event => {
    if (swallow) { swallow = false; event.preventDefault(); return; }
    if (wake()) return;
    const button = event.target.closest('button, a');
    if (menu.style.visibility === 'visible' && !event.target.closest('.menu, .more-dots')) return toggleMenu(false);
    if (!button) return;
    if (button.matches('.phone-power')) $('#awake-quick').click();
    else if (button.matches('.card')) showAccount(Number(button.dataset.account));
    else if (button.matches('.account-back')) {
      const previous = detail;
      showAccount(null);
      cards[previous].focus({ preventScroll: true });
    } else if (button.matches('.remind')) {
      const index = selected[detail];
      if (reminders.has(index)) reminders.delete(index);
      else reminders.add(index);
      sync();
    } else if (button === more) toggleMenu(more.getAttribute('aria-expanded') !== 'true');
    else if (button === menu) toggleMenu(false);
    else if (button.dataset.step) {
      browsed = (browsed + (button.dataset.step === 'Next' ? 1 : 2)) % 3;
      sync();
    } else if (button.matches('.unlock, .home-bar')) {
      // A tap only nudges it, like the real thing. The keyboard and VoiceOver can't swipe, so they go straight through.
      if (event.detail) nudge();
      else if (locked) unlock();
      else close();
    } else if (button.matches('.launch')) launch(places.icon);
    else if (button.matches('.body')) launch(places.small, browsed);
    else launch(locked ? places.icon : places.overview, Number(button.dataset.open));
  });
  function nudge() {
    if (locked) animate({ curtain: 0 }, { curtain: -900 });
    else if (open) animate({ ...full }, { y: -260 });
  }
  function show(next) {
    wake();
    if (next === 'lock') return cover();
    if (next === 'app') {
      if (!open) launch(places.icon);
      else showAccount(null);
    } else if (next === 'home' && open) {
      if (locked) { open = false; hold({ ...frameOf(place), fade: 0 }); } else close();
    }
    if (locked) unlock();
  }
  views.forEach(button => {
    button.disabled = false;
    button.onclick = () => show(button.dataset.view);
  });
  $('#phone-send').onclick = () => send.click();
  $('.phone-after .note').hidden = false;

  // The wallpaper is the ring from the top of the page, seen from up close.
  function paint() {
    if (!ctx) return;
    buildVanes();
    screen.querySelectorAll('.wallpaper').forEach(paper => {
      const c = paper.getContext('2d');
      c.setTransform(3.9, 0, 0, 3.9, 402, 2330);
      ringVanes.forEach((vane, i) => { if (i < 36 || i > 164) paintVane(c, vane, i < 100, i < 100 ? .9 : .7); });
    });
  }
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      paint();
    }, { rootMargin: '600px' });
    near.observe(screen);
  } else paint();

  side.disabled = false;
  hold({ ...full, fade: 1, curtain: -H });
  settled();
  sync();
  // Catch up when the phone is nearby, without laying it out for every tick of the hero.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      phoneVisible = entry.isIntersecting;
      if (phoneVisible) sync();
    }, { rootMargin: '240px' }).observe(screen);
  }
  document.addEventListener('usage', () => {
    if (phoneVisible) sync();
  });
  document.addEventListener('demo-reset', () => {
    reminders.clear();
    showAccount(null);
  });
  document.addEventListener('limit-reset', () => {
    if (reminders.delete(target) && phoneVisible) {
      sync();
      text($('#phone-state'), providers[accounts[target].provider] + ' has reset.');
    }
  });
})();
