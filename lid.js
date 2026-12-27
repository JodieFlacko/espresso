(() => {
  'use strict';

  const section = document.getElementById('closed');
  if (!section) return;
  const canvas = section.querySelector('.closed-canvas');
  const toggle = section.querySelector('#closed-toggle');
  const subEl = section.querySelector('.closed-sub');
  const stateEl = section.querySelector('.closed-state');
  const progressEl = section.querySelector('.closed-progress');
  const ctx = canvas && canvas.getContext('2d');
  if (!ctx || !toggle) return;

  section.classList.add('closed-js');

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const TOTAL = 60, OPEN_DEG = 100, SHUT_DEG = 10;
  const BASE_W = 340, BASE_D = 232, BASE_T = 13.5, LID_H = 224, LID_T = 5.6;
  const TESTS = [
    ['parser/tokens.test', '142 ms'], ['layout/grid.test', '218 ms'],
    ['sync/queue.test', '164 ms'], ['cache/store.test', '195 ms'],
    ['render/frame.test', '128 ms'], ['worker/pool.test', '173 ms'],
    ['index/query.test', '151 ms'], ['stream/chunk.test', '119 ms']
  ];
  const KEY_ROWS = [[14, 10], [14, 13], [14, 13], [13, 13], [12, 13], [9, 14]];
  const MOD_WTS = [1, 1, 1, 1.35, 4.3, 1.35, 1, 1, 1];

  let step = 41, stepAccum = 0;
  let targetClose = reduced.matches ? 1 : 0, close = targetClose;
  let energy = 1, wavePhase = 0;
  let inView = true, pageVisible = !document.hidden;
  let rafId = 0, lastTs = 0, lastStateKey = '', lastStepDrawn = -1;
  let cssW = 0, cssH = 0, dpr = 1;

  const termCanvas = document.createElement('canvas');
  termCanvas.width = 640;
  termCanvas.height = 400;
  const tctx = termCanvas.getContext('2d');

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const ease = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  function roundedLoop(hw, d, r) {
    const pts = [];
    const corners = [
      [hw - r, d - r, 0, Math.PI * 0.5], [-hw + r, d - r, Math.PI * 0.5, Math.PI],
      [-hw + r, r, Math.PI, Math.PI * 1.5], [hw - r, r, Math.PI * 1.5, Math.PI * 2]
    ];
    for (const [cx, cy, a0, a1] of corners) {
      for (let i = 0; i <= 5; i++) {
        const a = a0 + (a1 - a0) * (i / 5);
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
    }
    return pts;
  }

  const baseLoop = roundedLoop(BASE_W / 2, BASE_D, 15);
  const baseBotLoop = roundedLoop(BASE_W / 2 - 2.4, BASE_D - 2.4, 14);
  const lidLoop = roundedLoop(BASE_W / 2, LID_H, 14);

  function scrollToClose() {
    if (reduced.matches) return 1;
    const travel = section.offsetHeight - window.innerHeight;
    if (travel <= 2) return 1;
    return ease(clamp((clamp(-section.getBoundingClientRect().top / travel, 0, 1) - 0.08) / 0.68, 0, 1));
  }

  function renderTerminal() {
    if (!tctx || lastStepDrawn === step) return;
    lastStepDrawn = step;
    const w = termCanvas.width, h = termCanvas.height, mono = 'ui-monospace, "SF Mono", Menlo, monospace';
    tctx.fillStyle = '#0d0f12'; tctx.fillRect(0, 0, w, h);
    tctx.fillStyle = '#16191e'; tctx.fillRect(0, 0, w, 34);
    tctx.fillStyle = '#ffffff14'; tctx.fillRect(0, 34, w, 1);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
      tctx.fillStyle = c; tctx.beginPath(); tctx.arc(22 + i * 18, 17, 5, 0, Math.PI * 2); tctx.fill();
    });
    tctx.fillStyle = '#8d929a'; tctx.font = `500 13px ${mono}`; tctx.textAlign = 'center';
    tctx.fillText('build — agent', w / 2, 21);

    tctx.textAlign = 'left'; tctx.font = `500 16px ${mono}`;
    tctx.fillStyle = '#8b9199'; tctx.fillText('$ agent run --suite core', 28, 72);
    for (let i = 0; i < 5; i++) {
      const [name, ms] = TESTS[(step + i) % TESTS.length], y = 118 + i * 36;
      tctx.fillStyle = '#b2ff37'; tctx.fillText('✓', 28, y);
      tctx.fillStyle = '#dfe3e8'; tctx.fillText(name, 54, y);
      tctx.fillStyle = '#737982'; tctx.textAlign = 'right'; tctx.fillText(ms, w - 28, y);
      tctx.textAlign = 'left';
    }
    const frac = step / TOTAL;
    tctx.font = `600 19px ${mono}`;
    tctx.fillStyle = '#f5f5f1'; tctx.fillText(`Building… ${step} of ${TOTAL}`, 28, 326);
    tctx.fillStyle = '#9aa0a8'; tctx.textAlign = 'right'; tctx.fillText(`${Math.round(frac * 100)}%`, w - 28, 326);
    tctx.fillStyle = '#252930'; tctx.beginPath(); tctx.roundRect(28, 346, w - 56, 8, 4); tctx.fill();
    tctx.fillStyle = '#b2ff37'; tctx.beginPath(); tctx.roundRect(28, 346, Math.max(10, (w - 56) * frac), 8, 4); tctx.fill();
  }

  function syncText() {
    const shut = OPEN_DEG * (1 - close) <= SHUT_DEG, allow = toggle.checked;
    const running = !shut || allow;
    const state = !shut ? 'open' : running ? 'running' : 'asleep';
    const label = !shut ? 'Running' : running ? 'Still running' : 'Asleep';
    if (state !== lastStateKey) {
      lastStateKey = state;
      section.dataset.state = state;
      if (stateEl && stateEl.textContent !== label) stateEl.textContent = label;
    }
    const sub = allow ? 'Keeps going when you close it' : 'Sleeps when you close it';
    if (subEl && subEl.textContent !== sub) subEl.textContent = sub;
    const txt = `Building… ${step} of ${TOTAL}`;
    if (progressEl && progressEl.textContent !== txt) progressEl.textContent = txt;
    return running;
  }

  // Symmetric outward-flowing ribbed wave matching site/awake.js.
  function paintWave(cy, laptopHalfPx, ampEnergy, phase) {
    const halfW = cssW / 2, narrow = cssW < 640;
    const ampScale = 0.07 + ampEnergy * 0.84, litCutoff = ampEnergy * 0.96;
    const yScale = Math.min(cssH * 0.27, Math.max(58, halfW * (narrow ? 0.48 : 0.34)), 114);
    const aScale = yScale * 0.84, ribDx = Math.min(34, halfW * (narrow ? 0.1 : 0.085));
    const freq = clamp(halfW / (narrow ? 62 : 112), 3.1, 6.2);

    ctx.save();
    ctx.translate(halfW, cy);
    ctx.lineWidth = 2;
    for (let x = 2; x < halfW + 10; x += 5) {
      const f = x / halfW;
      const edge = Math.pow(Math.max(0, 1 - f * f), narrow ? 0.45 : 1);
      const sideSwell = clamp((x - laptopHalfPx * 0.38) / Math.max(18, laptopHalfPx * 0.56), 0.1, 1);
      const t = f * freq - phase, h = edge * sideSwell * ampScale;
      const y = Math.cos(t) * yScale * h, a = Math.cos(t + 1.12) * aScale * h, x2 = x + ribDx * h;
      const lit = f < litCutoff && ampEnergy > 0.02;
      ctx.strokeStyle = lit ? '#b2ff37' : '#a6a8a9';
      ctx.globalAlpha = edge * (lit ? 0.86 : 0.42);
      ctx.beginPath();
      ctx.moveTo(-x, y); ctx.lineTo(-x2, a);
      ctx.moveTo(x, y); ctx.lineTo(x2, a);
      ctx.stroke();
    }
    ctx.restore();
  }

  function makeCamera(c) {
    const camY = 348 - c * 16, camZ = 960, tgtY = 82 - c * 82, tgtZ = 94;
    const dy = camY - tgtY, dz = camZ - tgtZ, dist = Math.hypot(dy, dz);
    const sinP = dy / dist, cosP = dz / dist;
    const focal = 920 * (Math.min(cssW * 0.7, cssH * 1.06, 640) / 360) * (1 + c * clamp((cssW - 640) / 640 * 0.46 - 0.24, -0.24, 0.22));
    const cx = cssW / 2, cy = cssH * (0.52 - c * 0.02);
    const project = (x, y, z) => {
      const ry = y - camY, rz = z - camZ;
      const vz = -ry * sinP - rz * cosP, vy = ry * cosP - rz * sinP;
      const s = focal / Math.max(40, vz);
      return [cx + x * s, cy - vy * s, s];
    };
    return { project, camY, camZ };
  }

  function poly(pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }

  function fillPoly(pts, fill, stroke, lw = 1) {
    poly(pts); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  function linGrad(x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  }

  function wall(topPts, botPts, shade) {
    for (let i = 0, n = topPts.length; i < n; i++) {
      const a = topPts[i], b = topPts[(i + 1) % n], c = botPts[(i + 1) % n], d = botPts[i];
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) >= 0) continue;
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
      fillPoly([a, b, c, d], shade(dy / len, -dx / len, (a[0] + b[0]) * 0.5));
    }
  }

  function paintLaptop(cam, theta) {
    const { project } = cam, sinT = Math.sin(theta), cosT = Math.cos(theta);
    const lidPt = (u, v, w) => project(u, v * sinT + w * cosT, v * cosT - w * sinT);
    const quad = (u0, v0, u1, v1, y = 0.15) => [
      project(u0, y, v0), project(u1, y, v0), project(u1, y, v1), project(u0, y, v1)
    ];

    // 1. Layered contact shadow + subtle rubber feet.
    for (const [exp, sy, a] of [[18, -16, 0.2], [8, -15, 0.36], [1, -14.2, 0.68]]) {
      const s = 1 + exp / 155;
      fillPoly(baseLoop.map(([u, v]) => project(u * s, sy, v * s - exp * 0.2)), `rgba(0,0,0,${a})`);
    }
    for (const sx of [-128, 128]) {
      const f = project(sx, -BASE_T - 1.2, BASE_D - 18);
      ctx.fillStyle = '#090a0b';
      ctx.beginPath(); ctx.ellipse(f[0], f[1], 14 * f[2], 2.8 * f[2], 0, 0, Math.PI * 2); ctx.fill();
    }

    // 2. Machined dark aluminum base, sculpted thumb notch & deck.
    const baseTop = baseLoop.map(([u, v]) => project(u, 0, v));
    const baseMid = baseLoop.map(([u, v]) => project(u, -BASE_T * 0.72, v));
    const baseBot = baseBotLoop.map(([u, v]) => project(u, -BASE_T, v));
    wall(baseMid, baseBot, () => '#111316');
    wall(baseTop, baseMid, (nx, _ny, mx) => {
      const l = 38 + (1 - Math.abs(clamp((mx - cssW * 0.5) / (cssW * 0.22), -1, 1))) * 22 - nx * 8;
      return `rgb(${l | 0},${(l + 3) | 0},${(l + 7) | 0})`;
    });

    const nL = project(-25, -0.4, BASE_D), nR = project(25, -0.4, BASE_D);
    const nBL = project(-18, -5.8, BASE_D), nBR = project(18, -5.8, BASE_D);
    ctx.fillStyle = '#0b0c0e';
    ctx.beginPath();
    ctx.moveTo(nL[0], nL[1]); ctx.lineTo(nR[0], nR[1]);
    ctx.quadraticCurveTo(nR[0] - 2, nBR[1], nBR[0], nBR[1]); ctx.lineTo(nBL[0], nBL[1]);
    ctx.quadraticCurveTo(nL[0] + 2, nBL[1], nL[0], nL[1]); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(nBL[0], nBL[1]); ctx.lineTo(nBR[0], nBR[1]); ctx.stroke();

    const backP = project(0, 0, 0), frontP = project(0, 0, BASE_D);
    fillPoly(baseTop, linGrad(0, backP[1], 0, frontP[1], [
      [0, '#1a1c20'], [0.55, '#262a31'], [1, '#2d323a']
    ]), 'rgba(255,255,255,0.22)');

    if (theta > 0.02) {
      fillPoly(quad(-134, 22, 134, 128), '#111316', 'rgba(255,255,255,0.06)');
      for (const sx of [-152, 141]) fillPoly(quad(sx, 26, sx + 11, 122), '#16181c');
      let vz = 27;
      for (let r = 0; r < KEY_ROWS.length; r++) {
        const [cols, h] = KEY_ROWS[r], gap = 3.2, wellW = 258;
        let ux = -wellW / 2;
        for (let k = 0; k < cols; k++) {
          const kw = r === 5 ? (wellW - gap * (cols - 1)) * (MOD_WTS[k] / 13) : (wellW - gap * (cols - 1)) / cols;
          fillPoly(quad(ux, vz, ux + kw, vz + h, 0.5), '#1b1e23', 'rgba(255,255,255,0.055)', 0.7);
          ux += kw + gap;
        }
        vz += h + 3.4;
      }
      fillPoly(quad(-58, 140, 58, 218), '#202329', 'rgba(255,255,255,0.1)');

      const shAmt = clamp(1 - theta / (Math.PI * 0.56), 0, 1);
      if (shAmt > 0.02) {
        ctx.save(); poly(baseTop); ctx.clip();
        const sEnd = project(0, 0, BASE_D * (0.28 + 0.76 * shAmt));
        ctx.fillStyle = linGrad(0, backP[1], 0, sEnd[1], [
          [0, `rgba(0,0,0,${0.82 * shAmt})`], [0.75, `rgba(0,0,0,${0.36 * shAmt})`], [1, 'rgba(0,0,0,0)']
        ]);
        ctx.fillRect(0, 0, cssW, cssH);
        ctx.restore();
      }
    }

    // 3. Recessed anodized hinge clutch bar.
    const hTL = project(-104, 2.2, 2), hBL = project(-104, -1.2, 13);
    fillPoly([hTL, project(104, 2.2, 2), project(104, -1.2, 13), hBL],
      linGrad(0, hTL[1], 0, hBL[1], [[0, '#0a0b0d'], [0.45, '#22252b'], [1, '#0d0f11']]));

    // 4. 3D Lid rotating around hinge (metallic rim + outer shell OR terminal display).
    const lidInner = lidLoop.map(([u, v]) => lidPt(u, v, 0));
    const lidOuter = lidLoop.map(([u, v]) => lidPt(u, v, LID_T));
    const showOuter = cosT * (cam.camY - LID_H * 0.5 * sinT) - sinT * (cam.camZ - LID_H * 0.5 * cosT) >= 0;

    wall(lidOuter, lidInner, (nx, ny, mx) => {
      const f = clamp((mx - cssW * 0.5) / (cssW * 0.22), -1, 1);
      const l = (showOuter ? 54 : 68) + (1 - Math.abs(f)) * 30 - (showOuter ? nx * 8 : ny * 10);
      return `rgb(${l | 0},${(l + 3) | 0},${(l + 8) | 0})`;
    });

    if (showOuter) {
      const p0 = lidPt(0, 0, LID_T), p1 = lidPt(0, LID_H, LID_T);
      const sheen = clamp(0.28 + 0.5 * clamp(theta / 0.45, 0, 1), 0.18, 0.82);
      fillPoly(lidOuter, linGrad(p0[0] - 90, p0[1], p1[0] + 90, p1[1], [
        [0, '#1f2228'], [sheen, '#393e47'], [1, '#24282f']
      ]), 'rgba(255,255,255,0.28)', 1.1);
      const fL = lidPt(-BASE_W / 2 + 16, LID_H, LID_T), fR = lidPt(BASE_W / 2 - 16, LID_H, LID_T);
      ctx.strokeStyle = linGrad(fL[0], 0, fR[0], 0, [
        [0, 'rgba(255,255,255,0.05)'], [0.5, 'rgba(255,255,255,0.34)'], [1, 'rgba(255,255,255,0.05)']
      ]);
      ctx.beginPath(); ctx.moveTo(fL[0], fL[1]); ctx.lineTo(fR[0], fR[1]); ctx.stroke();
    } else {
      const tL = lidPt(-BASE_W / 2 + 16, LID_H, LID_T), tR = lidPt(BASE_W / 2 - 16, LID_H, LID_T);
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(tL[0], tL[1]); ctx.lineTo(tR[0], tR[1]); ctx.stroke();

      fillPoly(lidInner, '#090a0c', 'rgba(255,255,255,0.24)', 1.15);
      const camDot = lidPt(0, LID_H - 6.5, 0);
      ctx.fillStyle = '#22262d';
      ctx.beginPath(); ctx.arc(camDot[0], camDot[1], Math.max(1.4, camDot[2] * 2.1), 0, Math.PI * 2); ctx.fill();

      const scrU = BASE_W / 2 - 11, scrV0 = 14, scrV1 = LID_H - 13;
      const g0 = lidPt(-scrU, scrV1, 0), g1 = lidPt(scrU, scrV1, 0);
      const g2 = lidPt(scrU, scrV0, 0), g3 = lidPt(-scrU, scrV0, 0);
      const brightness = clamp((theta * (180 / Math.PI) - 16) / 56, 0, 1);
      if (brightness > 0.01) {
        renderTerminal();
        const strips = clamp(Math.round((g3[1] - g0[1]) / 3), 24, 48), sh = termCanvas.height / strips;
        ctx.save(); poly([g0, g1, g2, g3]); ctx.clip(); ctx.globalAlpha = brightness;
        for (let i = 0; i < strips; i++) {
          const vTop = scrV1 - (i / strips) * (scrV1 - scrV0);
          const vBot = scrV1 - ((i + 1) / strips) * (scrV1 - scrV0);
          const l0 = lidPt(-scrU, vTop, 0), r0 = lidPt(scrU, vTop, 0), l1 = lidPt(-scrU, vBot, 0);
          const dy = l1[1] - l0[1];
          if (dy > 0.1) ctx.drawImage(termCanvas, 0, i * sh, termCanvas.width, sh + 0.4, l0[0], l0[1], r0[0] - l0[0], dy + 0.45);
        }
        ctx.restore();
      }
      fillPoly([g0, g1, g2, g3], linGrad(g0[0], g0[1], g2[0], g2[1], [
        [0, 'rgba(255,255,255,0.065)'], [0.45, 'rgba(255,255,255,0.015)'], [1, 'rgba(255,255,255,0)']
      ]));
    }
  }

  function resize() {
    cssW = canvas.clientWidth; cssH = canvas.clientHeight;
    if (!cssW || !cssH) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.round(cssW * dpr), bh = Math.round(cssH * dpr);
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
  }

  function draw() {
    if (!cssW || !cssH) resize();
    if (!cssW || !cssH) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    const theta = OPEN_DEG * (1 - close) * (Math.PI / 180), cam = makeCamera(close);
    const edge = cam.project(BASE_W / 2, -1, BASE_D * 0.5);
    paintWave(edge[1], Math.abs(edge[0] - cssW / 2), energy, wavePhase);
    paintLaptop(cam, theta);
  }

  function stopLoop() { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } lastTs = 0; }

  function stepFrame(ts) {
    rafId = 0;
    if (!inView || !pageVisible || reduced.matches) return stopLoop();
    const dt = lastTs ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)) : 1 / 60;
    lastTs = ts;

    targetClose = scrollToClose();
    close += (targetClose - close) * (1 - Math.exp(-12 * dt));
    if (Math.abs(targetClose - close) < 0.0005) close = targetClose;

    const running = syncText(), targetE = running ? 1 : 0;
    energy += (targetE - energy) * (1 - Math.exp(-7 * dt));
    if (Math.abs(targetE - energy) < 0.001) energy = targetE;

    if (energy > 0.002) wavePhase = (wavePhase + dt * 0.58 * energy) % (Math.PI * 200);
    if (running) {
      stepAccum += dt;
      const interval = step === TOTAL ? 1.8 : 1.15;
      if (stepAccum >= interval) { stepAccum -= interval; step = step >= TOTAL ? 1 : step + 1; syncText(); }
    }
    draw();
    rafId = requestAnimationFrame(stepFrame);
  }

  function paintStatic() {
    close = targetClose = reduced.matches ? 1 : scrollToClose();
    energy = syncText() ? 1 : 0;
    resize(); draw();
  }

  function kick() {
    if (reduced.matches) { stopLoop(); return paintStatic(); }
    if (inView && pageVisible && !rafId) { lastTs = 0; rafId = requestAnimationFrame(stepFrame); }
  }

  toggle.addEventListener('change', () => { syncText(); if (reduced.matches) paintStatic(); else kick(); });
  window.addEventListener('scroll', () => { if (!reduced.matches && inView && pageVisible && !rafId) kick(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { pageVisible = !document.hidden; if (!pageVisible) stopLoop(); else kick(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (!inView) stopLoop(); else kick(); }, { threshold: 0 }).observe(section);
  }
  if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); draw(); }).observe(canvas);
  else window.addEventListener('resize', () => { resize(); draw(); });
  if (typeof reduced.addEventListener === 'function') reduced.addEventListener('change', kick);

  paintStatic();
  kick();
})();
