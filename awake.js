'use strict';

// One timer, shown on the page, in the window, or in the separate menu.
// Dates live entirely on the reversible session timeline.
function setupAwake() {
  const timer = $('#timer');
  const dialog = $('#awake-dialog');
  const mini = $('#mini');
  const arc = $('#arc');
  const knob = $('#knob');
  const fill = $('.fill');
  const readout = $('.readout b');
  const readoutCaption = $('.readout span');
  const infinitySvg = $('.infinity');
  const loopPath = $('#loop');
  const spark = $('.infinity .spark');
  const waveEl = $('#wave');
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
  let drag = null;
  let dragRaw = null;
  const left = () => Math.min(total, Math.max(0, until - now));

  for (let i = 0; i <= 16; i++) {
    const angle = Math.PI * i / 16;
    const point = r => [157 - r * Math.cos(angle), 146 - r * Math.sin(angle)];
    const mark = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    mark.setAttribute('d', 'M' + point(122) + 'L' + point(i % 4 ? 118 : 115));
    $('#ticks').append(mark);
    if (i && i % 4 === 0) {
      const [x, y] = point(104);
      const label = document.createElementNS(mark.namespaceURI, 'text');
      label.setAttribute('x', x);
      label.setAttribute('y', y + 4);
      label.textContent = i / 4 + 'h';
      $('#ticks').append(label);
    }
  }
  const marks = $$('#ticks path');
  const markLit = marks.map(() => false);

  // Pre-sample the infinity path once so the spark moves via pure transform (zero SVG dash repaint).
  const loopSamples = [];
  if (loopPath && typeof loopPath.getTotalLength === 'function') {
    const len = loopPath.getTotalLength();
    const count = 128;
    for (let i = 0; i < count; i++) {
      const d = (i / count) * len;
      const p = loopPath.getPointAtLength(d);
      const p2 = loopPath.getPointAtLength((d + 0.5) % len);
      const deg = Math.atan2(p2.y - p.y, p2.x - p.x) * 180 / Math.PI;
      loopSamples.push({ x: p.x, y: p.y, deg });
    }
  }

  function placeSpark(t) {
    if (!spark || !loopSamples.length) return;
    const n = loopSamples.length;
    const pos = (((t % 1) + 1) % 1) * n;
    const i0 = Math.floor(pos) % n;
    const i1 = (i0 + 1) % n;
    const f = pos - Math.floor(pos);
    const a = loopSamples[i0];
    const b = loopSamples[i1];
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f;
    const dDeg = ((b.deg - a.deg + 540) % 360) - 180;
    const deg = a.deg + dDeg * f;
    spark.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${deg.toFixed(2)}deg)`;
  }

  // Wave renderer: same colours and ribs as before, with smooth power/on interpolation and slow drift.
  const waveCtx = waveEl.getContext('2d');
  let wavePaintedKey = '';

  function paintWave(power, onness, phase, force = false) {
    if (!waveCtx) return;
    const w = waveEl.clientWidth;
    const h = waveEl.clientHeight;
    if (!w || !h) return;
    const dpi = Math.min(2, devicePixelRatio || 1);
    const bw = Math.round(w * dpi);
    const bh = Math.round(h * dpi);
    if (waveEl.width !== bw) waveEl.width = bw;
    if (waveEl.height !== bh) waveEl.height = bh;
    const key = `${bw}|${bh}|${power.toFixed(4)}|${onness.toFixed(4)}|${phase.toFixed(4)}`;
    if (!force && key === wavePaintedKey) return;
    wavePaintedKey = key;

    waveCtx.resetTransform();
    waveCtx.clearRect(0, 0, bw, bh);
    waveCtx.setTransform(dpi, 0, 0, dpi, bw / 2, bh / 2);
    waveCtx.lineWidth = 2;

    const halfW = w / 2;
    const ampScale = 0.05 + onness * (0.63 + 0.32 * power);
    const litCutoff = onness * (0.47 + power * 0.53);
    const baseT = power * 1.4 - phase;
    const yScale = h * 0.31;
    const aScale = h * 0.26;

    for (let x = 0; x < halfW; x += 5) {
      const f = x / halfW;
      const env = 1 - f * f;
      const t = f * 6 + baseT;
      const height = env * ampScale;
      const y = Math.cos(t) * yScale * height; // Crests stay behind the window.
      const a = Math.cos(t + 1.15) * aScale * height;
      const x2 = x + 38 * height;
      const lit = f < litCutoff && onness > 0.01;
      waveCtx.strokeStyle = lit ? '#b2ff37' : '#a6a8a9';
      waveCtx.globalAlpha = env * (lit ? 0.86 : 0.43);
      // Both sides share style and alpha, so draw them in one stroke call.
      waveCtx.beginPath();
      waveCtx.moveTo(-x, -y);
      waveCtx.lineTo(-x2, -a);
      waveCtx.moveTo(x, y);
      waveCtx.lineTo(x2, a);
      waveCtx.stroke();
    }
  }

  // Unified animated state driven by a single requestAnimationFrame loop.
  const initTime = left();
  const sValue = { x: initTime ? total : 0, v: 0 };
  const sStart = { x: initTime ? total - initTime : 0, v: 0 };
  const sOpacity = { x: initTime ? 1 : 0, v: 0 };
  const sPower = { x: initTime / 240, v: 0 };
  const sOn = { x: initTime ? 1 : 0, v: 0 };

  let targetValue = sValue.x;
  let targetStart = sStart.x;
  let targetOpacity = sOpacity.x;
  let targetPower = sPower.x;
  let targetOn = sOn.x;
  let targetInfinite = false;

  let wavePhase = 0;
  let loopPhase = 0.12;
  let lastReadoutKey = '';
  let rafId = 0;
  let lastTick = 0;
  let dialMoving = false;

  let pageVisible = !document.hidden;
  let waveInView = true;
  let arcInView = true;

  const waveVisible = () => waveInView && waveEl.clientWidth > 0 && waveEl.clientHeight > 0;
  const controlsVisible = () => arcInView || dialog.open || !mini.hidden;

  // Critically damped spring (zeta = 1): smooth, snappy, never overshoots.
  function spring(s, target, dt, w, epsX, epsV) {
    const dx = s.x - target;
    if (Math.abs(dx) <= epsX && Math.abs(s.v) <= epsV) {
      s.x = target;
      s.v = 0;
      return false;
    }
    const e = Math.exp(-w * dt);
    const nx = target + (dx + (s.v + w * dx) * dt) * e;
    const nv = (s.v - (s.v + w * dx) * w * dt) * e;
    s.x = nx;
    s.v = nv;
    if (Math.abs(nx - target) <= epsX && Math.abs(nv) <= epsV) {
      s.x = target;
      s.v = 0;
      return false;
    }
    return true;
  }

  function formatReadout(mins) {
    const hours = Math.floor(mins / 60);
    return hours
      ? hours + '<small>h</small> ' + String(mins % 60).padStart(2, '0') + '<small>m</small>'
      : mins + '<small> min</small>';
  }

  function renderDial() {
    const val = Math.max(0, Math.min(240, sValue.x));
    const st = Math.max(0, Math.min(val, sStart.x));
    const len = Math.max(0, val - st);
    const op = Math.max(0, Math.min(1, sOpacity.x));

    knob.style.transform = `rotate(${(val * 0.75).toFixed(3)}deg)`;
    fill.style.strokeDasharray = `${len.toFixed(3)} 241`;
    fill.style.strokeDashoffset = `${(-st).toFixed(3)}`;
    fill.style.opacity = op.toFixed(3);

    for (let i = 0; i < marks.length; i++) {
      const m = i * 15;
      const lit = len > 0.5 && m >= st - 0.5 && m <= val + 0.5;
      if (lit !== markLit[i]) {
        markLit[i] = lit;
        marks[i].classList.toggle('lit', lit);
      }
    }

    const showInfinity = targetInfinite && drag === null;
    infinitySvg.toggleAttribute('hidden', !showInfinity);
    readout.hidden = showInfinity;
    if (!showInfinity) {
      const active = drag !== null || targetOn > 0;
      const mins = Math.round(len);
      const isOff = !active && mins < 1;
      const html = isOff ? 'No Timer' : formatReadout(Math.max(1, mins));
      const rKey = (isOff ? '0:' : '1:') + html;
      if (rKey !== lastReadoutKey) {
        lastReadoutKey = rKey;
        readout.classList.toggle('off', isOff);
        readout.innerHTML = html;
      }
      text(readoutCaption, isOff ? 'Drag to set a timer' : 'Time remaining');
    } else {
      text(readoutCaption, 'Drag to set a timer');
    }
  }

  function snapToTargets() {
    sValue.x = targetValue; sValue.v = 0;
    sStart.x = targetStart; sStart.v = 0;
    sOpacity.x = targetOpacity; sOpacity.v = 0;
    sPower.x = targetPower; sPower.v = 0;
    sOn.x = targetOn; sOn.v = 0;
    dialMoving = false;
    renderDial();
    placeSpark(loopPhase);
    if (waveVisible()) paintWave(sPower.x, sOn.x, wavePhase);
  }

  function shouldRun() {
    if (!pageVisible || reduced.matches) return false;
    const wVis = waveVisible();
    const cVis = controlsVisible();
    if (!wVis && !cVis) return false;
    if (drag !== null) return true;
    if (dialMoving) return true;
    if (wVis && (targetOn > 0 || sOn.x > 0)) return true;
    if (cVis && targetInfinite) return true;
    return false;
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTick = 0;
  }

  function tick(ts) {
    rafId = 0;
    if (!shouldRun()) {
      lastTick = 0;
      return;
    }
    const dt = lastTick ? Math.min(0.05, Math.max(0.001, (ts - lastTick) / 1000)) : 1 / 60;
    lastTick = ts;

    let moving = false;
    if (drag !== null && dragRaw !== null) {
      // Follow pointer directly while dragging; smoothly raise wave if starting from off.
      sValue.x = dragRaw; sValue.v = 0;
      sStart.x = 0; sStart.v = 0;
      sOpacity.x = 1; sOpacity.v = 0;
      sPower.x = dragRaw / 240; sPower.v = 0;
      if (spring(sOn, 1, dt, 18, 0.002, 0.01)) moving = true;
    } else {
      if (spring(sValue, targetValue, dt, 18, 0.08, 0.4)) moving = true;
      if (spring(sStart, targetStart, dt, 18, 0.08, 0.4)) moving = true;
      if (spring(sOpacity, targetOpacity, dt, 18, 0.004, 0.02)) moving = true;
      if (spring(sPower, targetPower, dt, 18, 0.002, 0.01)) moving = true;
      if (spring(sOn, targetOn, dt, 18, 0.002, 0.01)) moving = true;
    }
    dialMoving = moving;

    const wVis = waveVisible();
    const cVis = controlsVisible();

    // Slow, calm outward drift while Keep Awake is on; slows to a halt as the wave flattens off.
    if (wVis && sOn.x > 0.001) {
      wavePhase = (wavePhase + dt * 0.42 * sOn.x) % (Math.PI * 200);
    }

    if (cVis && targetInfinite && drag === null) {
      loopPhase = (loopPhase + dt / 2.4) % 1;
      placeSpark(loopPhase);
    }

    renderDial();
    if (wVis) paintWave(sPower.x, sOn.x, wavePhase);

    if (shouldRun()) {
      rafId = requestAnimationFrame(tick);
    } else {
      lastTick = 0;
    }
  }

  function kick() {
    if (reduced.matches) {
      stopLoop();
      snapToTargets();
      return;
    }
    if (!shouldRun()) {
      stopLoop();
      return;
    }
    if (!rafId) {
      lastTick = 0;
      rafId = requestAnimationFrame(tick);
    }
  }

  // Visibility & resize observers so loops never run off-screen or in hidden tabs.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      waveInView = entry.isIntersecting && entry.intersectionRatio > 0;
      if (waveInView) {
        paintWave(sPower.x, sOn.x, wavePhase, true);
        kick();
      } else if (!shouldRun()) {
        stopLoop();
      }
    }, { threshold: [0, 0.01] }).observe(waveEl);

    new IntersectionObserver(([entry]) => {
      arcInView = entry.isIntersecting && entry.intersectionRatio > 0;
      if (arcInView) {
        renderDial();
        kick();
      } else if (!shouldRun()) {
        stopLoop();
      }
    }, { threshold: [0, 0.01] }).observe(arc);

    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !mini.hidden) closeMini();
    }).observe($('#timer-home'));
  }

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      if (waveVisible()) {
        paintWave(sPower.x, sOn.x, wavePhase, true);
        kick();
      } else if (!shouldRun()) {
        stopLoop();
      }
    }).observe(waveEl);
  } else {
    window.addEventListener('resize', () => {
      if (waveVisible()) paintWave(sPower.x, sOn.x, wavePhase, true);
    });
  }

  document.addEventListener('visibilitychange', () => {
    pageVisible = !document.hidden;
    if (!pageVisible) {
      stopLoop();
    } else {
      kick();
    }
  });

  if (typeof reduced.addEventListener === 'function') {
    reduced.addEventListener('change', () => {
      if (reduced.matches) {
        stopLoop();
        snapToTargets();
      } else {
        kick();
      }
    });
  }

  function sync(minutes = now) {
    now = minutes;
    const separate = $('#separate').checked;
    const large = $('#size').selectedIndex === 1;
    const key = [now, total, until, separate, large, lid.checked, gpu.checked].join('/');
    if (lastState === key) return;
    const firstSync = lastState === undefined;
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
    text($('#memory'), (gpu.checked ? 20 : 18) + ' GB for local models');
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

    targetValue = value;
    targetStart = start;
    targetOpacity = time ? 1 : 0;
    targetPower = on ? (infinite ? 1 : time / 240) : 0;
    targetOn = on ? 1 : 0;
    targetInfinite = infinite;

    if (firstSync || reduced.matches || (drag === null && !controlsVisible() && !waveVisible())) {
      snapToTargets();
      if (firstSync && !reduced.matches) kick();
    } else {
      dialMoving = true;
      kick();
    }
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
    if (!shouldRun()) stopLoop();
  }

  function show() {
    settle();
    openPanel(false);
    $('#timer-modal').append(timer);
    dialog.showModal();
    renderDial();
    kick();
  }
  dialog.onclose = () => {
    $('#timer-home').append(timer);
    statusButton.focus({ preventScroll: true });
    if (!shouldRun()) stopLoop();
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
    kick();
  };
  const expand = $('#expand');
  expand.onclick = () => {
    const open = $('#mini-dial').hidden;
    $('#mini-dial').hidden = !open;
    expand.setAttribute('aria-expanded', open);
    $(open ? '#mini-dial' : '#dial-home').append($('#timer-controls'));
    renderDial();
    kick();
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
    if (drag === null && Math.hypot(x, y) < rect.width * 0.30) return;
    drag = event.pointerId;
    try { arc.setPointerCapture(drag); } catch {}
    const angle = Math.max(0, Math.min(1, 0.5 + Math.atan2(x, Math.max(0, y)) / Math.PI));
    const raw = Math.max(15, Math.min(240, 240 * angle));
    const next = Math.max(1, Math.round(raw / 15)) * 15;
    if (reduced.matches) {
      dragRaw = null;
      if (left() !== next) set(next);
      return;
    }
    dragRaw = raw;
    if (left() !== next || until === Infinity) {
      set(next);
    }
    // Render immediately on the single rAF loop so drag tracks pointer at full refresh rate.
    dialMoving = true;
    kick();
  }

  function finishDrag() {
    if (drag === null) return;
    drag = null;
    dragRaw = null;
    dialMoving = true;
    kick();
  }

  arc.onpointerdown = event => { if (event.button === 0 && event.isPrimary) adjust(event); };
  arc.onpointermove = event => { if (event.pointerId === drag) adjust(event); };
  arc.onpointerup = event => { if (event.pointerId === drag) finishDrag(); };
  arc.onpointercancel = event => { if (event.pointerId === drag) finishDrag(); };
  arc.onlostpointercapture = finishDrag;

  function reset() {
    lid.checked = hotspot.checked = gpu.checked = false;
    set(0);
  }

  // Paint initial static spark position and wave before first sync.
  placeSpark(loopPhase);
  return { sync, closeMini, show, reset, combined: () => !$('#combined').hasAttribute('hidden') };
}
