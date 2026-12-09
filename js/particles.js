/* Подвал: слово собирается из частиц и разлетается от курсора */
(() => {
  const host = document.getElementById('f-word');
  if (!host || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  cv.className = 'f-pt';
  cv.setAttribute('aria-hidden', 'true');
  host.classList.add('pt');
  host.appendChild(cv);

  const PAD = 80;
  let N = 0, hx, hy, x, y, vx, vy, del, W = 0, H = 0, dpr = 1, size = 2, step = 4;
  let mx = -1e4, my = -1e4, pmx = -1e4, pmy = -1e4, born = 0, active = false, raf = 0, vis = false;

  function build() {
    const span = host.querySelector('.word-in');
    const word = (span ? span.textContent : host.textContent).trim();
    const cs = getComputedStyle(host);
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = w + PAD * 2; H = h + PAD * 2;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // рисуем слово во внеэкранный холст так, чтобы «чернила» заняли всю ширину
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const o = off.getContext('2d');
    let fs = 100;
    o.font = cs.fontWeight + ' ' + fs + 'px ' + cs.fontFamily;
    let m = o.measureText(word);
    fs = fs * w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
    o.font = cs.fontWeight + ' ' + fs + 'px ' + cs.fontFamily;
    m = o.measureText(word);
    const ink = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    o.fillStyle = '#fff';
    o.textBaseline = 'alphabetic';
    o.fillText(word, PAD + m.actualBoundingBoxLeft, PAD + (h - ink) / 2 + m.actualBoundingBoxAscent);
    const data = o.getImageData(0, 0, W, H).data;

    step = Math.max(3, Math.round(w / 300));
    size = step * .72;
    const pts = [];
    for (let yy = 0; yy < H; yy += step) for (let xx = 0; xx < W; xx += step) if (data[(yy * W + xx) * 4 + 3] > 128) pts.push(xx, yy);
    N = pts.length / 2;
    hx = new Float32Array(N); hy = new Float32Array(N); x = new Float32Array(N); y = new Float32Array(N);
    vx = new Float32Array(N); vy = new Float32Array(N); del = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      hx[i] = pts[i * 2]; hy[i] = pts[i * 2 + 1];
      x[i] = hx[i]; y[i] = hy[i];
      del[i] = (hx[i] / W) * .6 + Math.random() * .25;
    }
    if (!born) scatter(); else draw();
  }

  function scatter() {
    for (let i = 0; i < N; i++) {
      x[i] = hx[i] + (Math.random() - .5) * W * .5;
      y[i] = hy[i] + H * (.6 + Math.random() * 1.4);
      vx[i] = vy[i] = 0;
    }
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#f4f3ef';
    for (let i = 0; i < N; i++) ctx.fillRect(x[i], y[i], size, size);
  }

  function frame(now) {
    raf = 0;
    if (!vis) return;
    const t = born ? (now - born) / 1000 : 0;
    const R = Math.max(70, W * .07), R2 = R * R;
    const dvx = (mx - pmx) * .12, dvy = (my - pmy) * .12;
    pmx = mx; pmy = my;
    let energy = 0;
    for (let i = 0; i < N; i++) {
      const go = born ? Math.min(1, Math.max(0, (t - del[i] * 1.2) / .9)) : 0;
      if (go <= 0) continue;
      const k = .02 + .05 * go;
      let ax = (hx[i] - x[i]) * k, ay = (hy[i] - y[i]) * k;
      const dx = x[i] - mx, dy = y[i] - my, d2 = dx * dx + dy * dy;
      if (d2 < R2) {
        const d = Math.sqrt(d2) || 1, f = (1 - d / R);
        ax += dx / d * f * 7 + dvx * f; ay += dy / d * f * 7 + dvy * f;
      }
      vx[i] = (vx[i] + ax) * .8; vy[i] = (vy[i] + ay) * .8;
      x[i] += vx[i]; y[i] += vy[i];
      energy += Math.abs(vx[i]) + Math.abs(vy[i]) + Math.abs(hx[i] - x[i]) * .05;
    }
    draw();
    if (energy > N * .004 || (born && t < 3)) raf = requestAnimationFrame(frame);
    else active = false;
  }
  function kick() { if (!raf && vis) { active = true; raf = requestAnimationFrame(frame); } }

  addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    const nx = e.clientX - r.left, ny = e.clientY - r.top;
    if (nx > -40 && ny > -40 && nx < W + 40 && ny < H + 40) { mx = nx; my = ny; kick(); }
    else if (mx > -1e3) { mx = my = pmx = pmy = -1e4; kick(); }
  }, { passive: true });

  new IntersectionObserver(es => {
    vis = es[0].isIntersecting;
    if (vis && !born && es[0].intersectionRatio > .25) born = performance.now();
    if (vis) kick();
  }, { threshold: [0, .25, .5] }).observe(host);

  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  fontsReady.then(() => setTimeout(build, 50));
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { build(); kick(); }, 200); });
  window.__particlesRebuild = build;
})();
