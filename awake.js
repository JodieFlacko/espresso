'use strict';

// One timer, shown on the page, in the window, or in the separate menu.
// Dates live entirely on the reversible session timeline.
function setupAwake() {
  const timer = $('#timer');
  const dialog = $('#awake-dialog');
  const mini = $('#mini');
  const arc = $('#arc');
  const cube = $('#cube-button');
  const quick = $('#awake-quick');
  const lid = $('#lid');
  const hotspot = $('#hotspot');
  const gpu = $('#gpu');
  const add = $$('[data-add]');
  const endless = $('#endless');
  const switches = $$('.power input');
  let now = 581;
  let total = 90;
  let until = now + total;
  let lastState;
  let drag;
  const left = () => Math.min(total, Math.max(0, until - now));

  for (let i = 0; i <= 16; i++) {
    const angle = Math.PI * i / 16;
    const point = r => [157 - r * Math.cos(angle), 146 - r * Math.sin(angle)];
    const mark = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    mark.setAttribute('d', 'M' + point(122) + 'L' + point(i % 4 ? 118 : 115));
    $('#ticks').append(mark);
    if (i && i % 4 === 0) {
      const [x,y] = point(104);
      const label = document.createElementNS(mark.namespaceURI, 'text');
      label.setAttribute('x', x);
      label.setAttribute('y', y + 4);
      label.textContent = i / 4 + 'h';
      $('#ticks').append(label);
    }
  }
  const marks = $$('#ticks path');
  const wave = timerWave($('#wave'));

  function sync(minutes = now) {
    now = minutes;
    const separate = $('#separate').checked;
    const large = $('#size').selectedIndex === 1;
    const key = [now, total, until, separate, large, lid.checked, gpu.checked].join('/');
    if (lastState === key) return;
    lastState = key;
    const time = left();
    const infinite = until === Infinity;
    const on = infinite || time > 0;
    const status = infinite ? 'On until you turn it off' : on ?
      'On until ' + timeOfDay(until).split(' ')[1] : 'Your Mac can sleep';
    timer.classList.toggle('large', large);
    timer.classList.toggle('on', on);
    quick.checked = on;
    if (!on) lid.checked = false;
    text($('#lid-row small'), !lid.checked ? 'Sleeps when you close it' : infinite ?
      'Keeps going when you close it' : 'Keeps going until ' + timeOfDay(until).split(' ')[1]);
    // The sample Mac uses a 24 GB unified memory configuration.
    text($('#memory'), (gpu.checked ? 20 : 16) + ' GB for local models');
    switches.forEach(input => {
      input.checked = on;
      text(input.closest('label').querySelector('small'), status);
    });
    cube.hidden = !separate;
    cube.classList.toggle('on', on);
    cube.setAttribute('aria-label', 'Keep Awake menu, ' + status);
    $('#combined').toggleAttribute('hidden', separate || !on);
    text($('#expand small'), time ? countdown(time) + ' left' : on ? 'No time limit' : 'Not set');
    add.forEach(button => {
      button.disabled = time === 240;
      text(button, time ? '+ 30 min' : '30 min');
      button.setAttribute('aria-label', time ? 'Add 30 minutes' : 'Set a 30-minute timer');
    });
    add[0].hidden = !time;
    $('#mini-dial').classList.toggle('timed', !!time);
    endless.setAttribute('aria-pressed', infinite);
    const value = time ? total : 0;
    const start = value - time;
    arc.setAttribute('aria-valuenow', time);
    arc.setAttribute('aria-valuetext', time ? countdown(time) + ' remaining' : status);
    $('#knob').style.transform = 'rotate(' + value * .75 + 'deg)';
    $('.fill').style.strokeDasharray = time + ' 241';
    $('.fill').style.strokeDashoffset = -start;
    $('.fill').style.opacity = time ? 1 : 0;
    marks.forEach((mark,i) => mark.classList.toggle('lit', time > 0 && i * 15 >= start && i * 15 <= value));
    $('.infinity').toggleAttribute('hidden', !infinite);
    const readout = $('.readout b');
    readout.hidden = infinite;
    readout.classList.toggle('off', !on);
    const hours = Math.floor(time / 60);
    readout.innerHTML = !time ? 'No Timer' : hours ?
      hours + '<small>h</small> ' + String(time % 60).padStart(2, '0') + '<small>m</small>' :
      time + '<small> min</small>';
    text($('.readout span'), time ? 'Time remaining' : 'Drag to set a timer');
    wave(on ? infinite ? 1 : time / 240 : 0);
  }

  function set(minutes, extra = false) {
    settle();
    if (minutes === Infinity || minutes === 0) {
      total = 0;
      until = minutes;
    } else {
      total = Math.min(240, minutes + (extra && left() ? total : 0));
      until = now + Math.min(240, minutes + (extra ? left() : 0));
    }
    sync();
    updatePanel();
  }

  function closeMini() {
    mini.hidden = true;
    $('#mini-dial').hidden = true;
    $('#expand').setAttribute('aria-expanded', false);
    cube.setAttribute('aria-expanded', false);
    if (!$('#dial-home').contains(arc)) $('#dial-home').append($('#timer-controls'));
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !mini.hidden) closeMini();
    }).observe($('#timer-home'));
  }

  function show() {
    settle();
    openPanel(false);
    $('#timer-modal').append(timer);
    dialog.showModal();
  }
  dialog.onclose = () => {
    $('#timer-home').append(timer);
    statusButton.focus({ preventScroll: true });
  };
  dialog.onclick = event => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    }
  };
  $$('[data-awake]').forEach(button => button.onclick = show);
  cube.onclick = event => {
    if (event.altKey) return set(until > now ? 0 : Infinity);
    if (!mini.hidden) return closeMini();
    settle();
    openPanel(false);
    mini.hidden = false;
    cube.setAttribute('aria-expanded', true);
  };
  const expand = $('#expand');
  expand.onclick = () => {
    const open = $('#mini-dial').hidden;
    $('#mini-dial').hidden = !open;
    expand.setAttribute('aria-expanded', open);
    $(open ? '#mini-dial' : '#dial-home').append($('#timer-controls'));
  };
  [...switches, quick].forEach(input => {
    input.disabled = false;
    input.onchange = () => set(input.checked ? Infinity : 0);
  });
  lid.onchange = () => {
    if (lid.checked && until <= now) set(Infinity);
    else sync();
  };
  gpu.onchange = () => sync();
  add.forEach(button => button.onclick = () => set(30, true));
  endless.disabled = false;
  endless.onclick = () => set(Infinity);

  arc.removeAttribute('aria-disabled');
  arc.tabIndex = 0;
  arc.onkeydown = event => {
    const time = left();
    const up = Math.floor(time / 15) * 15 + 15;
    const down = Math.max(time ? 15 : 0, Math.ceil(time / 15) * 15 - 15);
    const value = { ArrowRight: up, ArrowUp: up, ArrowLeft: down, ArrowDown: down, Home: 15, End: 240 }[event.key];
    if (value === undefined) return;
    event.preventDefault();
    if (value) set(value);
  };
  function adjust(event) {
    const rect = arc.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = rect.top + rect.width * 146 / 314 - event.clientY;
    if (drag == null && Math.hypot(x,y) < rect.width * .30) return;
    drag = event.pointerId;
    arc.setPointerCapture(drag);
    const angle = .5 + Math.atan2(x, Math.max(0,y)) / Math.PI;
    const next = Math.max(1, Math.round(16 * angle)) * 15;
    if (left() !== next) set(next);
  }
  arc.onpointerdown = event => { if (event.button === 0 && event.isPrimary) adjust(event); };
  arc.onpointermove = event => { if (event.pointerId === drag) adjust(event); };
  arc.onlostpointercapture = () => { drag = null; };
  function reset() {
    lid.checked = hotspot.checked = gpu.checked = false;
    set(0);
  }
  return { sync, closeMini, show, reset, combined: () => !$('#combined').hasAttribute('hidden') };
}

// Stretch the same fine ribs as the usage ring into a pulse behind the window.
// Only draw on resize or a change in the selected duration.
function timerWave(canvas) {
  const c = canvas.getContext('2d');
  if (!c) return () => {};
  let power;
  let visible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) paint();
    }, { rootMargin: '100px' }).observe(canvas);
  }
  function paint() {
    if (!visible) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || power === undefined) return;
    const dpi = Math.min(2, devicePixelRatio);
    if (canvas.width !== Math.round(w * dpi)) canvas.width = Math.round(w * dpi);
    if (canvas.height !== Math.round(h * dpi)) canvas.height = Math.round(h * dpi);
    c.resetTransform();
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(dpi,0,0,dpi,canvas.width/2,canvas.height/2);
    for (let side of [-1,1]) {
      for (let x = 0; x < w/2; x += 5) {
        const f = x / (w/2);
        const t = f * 6 + power * 1.4;
        const height = (1 - f * f) * (power ? .68 + .32 * power : .05);
        const y = Math.cos(t) * h * .31 * height; // Crests stay behind the window.
        const a = Math.cos(t + 1.15) * h * .26 * height;
        const lit = f < .47 + power * .53 && power > 0;
        c.strokeStyle = lit ? '#b2ff37' : '#a6a8a9';
        c.globalAlpha = (1-f*f) * (lit ? .86 : .43);
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(side*x,side*y);
        c.lineTo(side*(x + 38 * height),side*a);
        c.stroke();
      }
    }
  }
  if ('ResizeObserver' in window) new ResizeObserver(paint).observe(canvas);
  else window.addEventListener('resize',paint);
  return value => {
    if (power === value) return;
    power = value;
    paint();
  };
}
