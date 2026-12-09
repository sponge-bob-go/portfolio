/*
  Oryzo-слой (по мотивам oryzo.ai, Lusion):
  1) заставка — чертёж огромного слова: направляющие, контуры букв «о» с ручками Безье,
     кольца «о» заполняются вместе со счётчиком; потом настоящие буквы встают в чертёж;
  2) сноска-счётчик глав внизу справа («02 / 08 · Работы — Versana»);
  3) ползунок у правого края вместо полосы прокрутки; на работе раскрывается в «● Вживую: …»;
  4) стена экранов превращается в галерею с видоискателем (лента миниатюр проходит через рамку).
  Телефон (< 900 px): сноска — стеклянная плашка внизу слева, справа «пилюля» ↓ / «● Вживую»
  (уезжают, если под ними кнопки или раскрыта капсула сцены); галерея — видоискатель в форме
  экрана телефона с мобильными версиями работ; чертёж на мелком слове — без внутренних ручек.
  Подключение: <script src="js/fx-oryzo.js"></script> после js/site.js.
  Ничего не меняет в чужих элементах, кроме классов oz-* и transform у .wall-t.
*/
(() => {
  const doc = document, root = doc.documentElement;
  const $ = (s, el = doc) => el.querySelector(s);
  const $$ = (s, el = doc) => Array.from(el.querySelectorAll(s));
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const G = window.gsap;
  if (RM || !G) return;
  const ST = window.ScrollTrigger;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const NS = 'http://www.w3.org/2000/svg';
  const desk = () => innerWidth >= 900 && innerHeight >= 560;
  root.classList.add('oz-on');

  /* =====================================================================
     1. Заставка: чертёж слова (Oryzo: CAD-чертёж подставки → настоящая подставка)
     ===================================================================== */
  const el = (tag, attrs, parent) => {
    const n = doc.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    parent.appendChild(n);
    return n;
  };
  // геометрия «о»: внешний и внутренний овал по пикселям глифа
  function ringOf(font, fs, ch) {
    const c = doc.createElement('canvas');
    const W = Math.ceil(fs * 1.4), H = Math.ceil(fs * 1.6), P = Math.round(fs * .2);
    c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.font = font; x.fillStyle = '#000'; x.textBaseline = 'alphabetic';
    const base = Math.round(fs * 1.1);
    x.fillText(ch, P, base);
    const d = x.getImageData(0, 0, W, H).data;
    const a = (i, j) => d[(j * W + i) * 4 + 3] > 110;
    let L = W, R = -1, T = H, B = -1;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (a(i, j)) { if (i < L) L = i; if (i > R) R = i; if (j < T) T = j; if (j > B) B = j; }
    if (R < 0) return null;
    const cx = (L + R) / 2, cy = (T + B) / 2, row = Math.round(cy), col = Math.round(cx);
    let il = -1, ir = -1, it = -1, ib = -1;
    for (let i = Math.round(cx); i > L; i--) if (a(i, row)) { il = i + 1; break; }
    for (let i = Math.round(cx); i < R; i++) if (a(i, row)) { ir = i - 1; break; }
    for (let j = Math.round(cy); j > T; j--) if (a(col, j)) { it = j + 1; break; }
    for (let j = Math.round(cy); j < B; j++) if (a(col, j)) { ib = j - 1; break; }
    if (il < 0 || ir < 0 || it < 0 || ib < 0) return null;
    return { dx: cx - P, dy: cy - base, rx: (R - L + 1) / 2, ry: (B - T + 1) / 2, irx: (ir - il + 1) / 2, iry: (ib - it + 1) / 2 };
  }


  // геометрия слова по DOM (заставка). Если слово уже разбито SplitText на буквы — меряем невидимую копию
  function geoDOM(h1, wrap) {
    const span = $('.word-in', h1);
    if (!span) return null;
    let host = h1, tmp = null;
    if (!(span.childNodes.length === 1 && span.firstChild.nodeType === 3)) {
      tmp = doc.createElement('div');
      tmp.className = h1.className;
      tmp.style.cssText = h1.style.cssText + ';position:absolute;left:' + h1.offsetLeft + 'px;top:' + h1.offsetTop + 'px;width:' + h1.offsetWidth + 'px;margin:0;visibility:hidden;pointer-events:none;transform:none';
      tmp.innerHTML = '<span class="word-in"></span>';
      tmp.firstChild.textContent = span.textContent;
      h1.parentNode.insertBefore(tmp, h1.nextSibling);
      host = tmp;
    }
    try {
      const node = $('.word-in', host).firstChild;
      const cs = getComputedStyle(host), fs = parseFloat(cs.fontSize);
      const font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + fs + 'px ' + cs.fontFamily;
      const mc = doc.createElement('canvas').getContext('2d');
      mc.font = font;
      const text = node.textContent;
      const mAll = mc.measureText(text), mX = mc.measureText(/[а-яё]/i.test(text) ? 'о' : 'x');
      const A = mAll.fontBoundingBoxAscent || fs * .9, D = mAll.fontBoundingBoxDescent || fs * .25;
      const rg = doc.createRange();
      rg.selectNodeContents(node);
      const tr = rg.getBoundingClientRect();
      if (!tr.width) return null;
      const off = wrap.getBoundingClientRect(), ox = off.left, oy = off.top;
      const base = tr.top + tr.height * A / (A + D) - oy;
      const chars = [];
      for (let i = 0; i < text.length; i++) { rg.setStart(node, i); rg.setEnd(node, i + 1); const r = rg.getBoundingClientRect(); chars.push({ ch: text[i], l: r.left - ox, r: r.right - ox }); }
      const m0 = mc.measureText(text[0]), last = chars[chars.length - 1], mL = mc.measureText(last.ch);
      return { font, fs, text, base, chars, ox, oy, off,
        yAsc: base - mAll.actualBoundingBoxAscent, yDesc: base + mAll.actualBoundingBoxDescent, yX: base - mX.actualBoundingBoxAscent,
        inkL: chars[0].l - (m0.actualBoundingBoxLeft || 0), inkR: Math.min(innerWidth - ox, last.l + (mL.actualBoundingBoxRight || (last.r - last.l))) };
    } finally { if (tmp) tmp.remove(); }
  }
  // геометрия слова так, как его рисует js/particles.js (чернила на всю ширину, без межбуквенного)
  function geoParticles(host, wrap) {
    const span = $('.word-in', host);
    const text = (span ? span.textContent : host.textContent).trim();
    const cs = getComputedStyle(host), w = host.clientWidth, h = host.clientHeight;
    if (!text || !w || !h) return null;
    const o = doc.createElement('canvas').getContext('2d');
    let fs = 100;
    o.font = cs.fontWeight + ' ' + fs + 'px ' + cs.fontFamily;
    let m = o.measureText(text);
    fs = fs * w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
    const font = cs.fontWeight + ' ' + fs + 'px ' + cs.fontFamily;
    o.font = font;
    m = o.measureText(text);
    const ink = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const off = wrap.getBoundingClientRect(), hr = host.getBoundingClientRect();
    const hx = hr.left - off.left + host.clientLeft, hy = hr.top - off.top + host.clientTop;
    const x0 = hx + m.actualBoundingBoxLeft, base = hy + (h - ink) / 2 + m.actualBoundingBoxAscent;
    const chars = Array.from(text).map((ch, i) => { const l = x0 + o.measureText(text.slice(0, i)).width; return { ch, l, r: l + o.measureText(ch).width }; });
    return { font, fs, text, base, chars, ox: off.left, oy: off.top, off,
      yAsc: base - m.actualBoundingBoxAscent, yDesc: base + m.actualBoundingBoxDescent, yX: base - o.measureText(/[а-яё]/i.test(text) ? 'о' : 'x').actualBoundingBoxAscent,
      inkL: hx, inkR: hx + w };
  }

  // чертёж слова в слое wrap: направляющие, размер, контуры «о» с ручками Безье
  function drawBP(geo, wrap) {
    if (!geo) return null;
    const { font, fs, text, base, chars, ox, oy, off, yAsc, yDesc, yX, inkL, inkR } = geo;
    const x0 = -ox, x1 = innerWidth - ox;

    // масштаб узлов чертежа: на десктопе слово ~300 px (1), на телефоне ~85 px — узлы мельче, без внутренних ручек
    const hs = clamp(fs / 170, .6, 1), small = fs < 150;
    const svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('width', off.width); svg.setAttribute('height', off.height);
    if (small) svg.classList.add('oz-sm');
    wrap.appendChild(svg);
    const lines = [], marks = [], fills = [];
    // горизонтальные направляющие: асцендер, высота «о», базовая, десцендер
    [yAsc, yX, base, yDesc].forEach(y => lines.push(el('line', { class: 'g', x1: x0, x2: x1, y1: y.toFixed(1), y2: y.toFixed(1) }, svg)));
    // вертикальные: края слова
    [inkL, inkR].forEach(x => lines.push(el('line', { class: 'g', x1: x.toFixed(1), x2: x.toFixed(1), y1: (yAsc - 70).toFixed(1), y2: (yDesc + 70).toFixed(1) }, svg)));
    // размерная линия над словом
    const yd = Math.max(22 - oy, yAsc - 26);
    const dim = el('g', {}, svg);
    el('line', { class: 'dim', x1: inkL, x2: inkR, y1: yd, y2: yd }, dim);
    el('line', { class: 'dim', x1: inkL, x2: inkL, y1: yd - 5, y2: yd + 5 }, dim);
    el('line', { class: 'dim', x1: inkR, x2: inkR, y1: yd - 5, y2: yd + 5 }, dim);
    const lab = el('text', { x: ((inkL + inkR) / 2).toFixed(1), y: (yd - 8).toFixed(1), 'text-anchor': 'middle' }, dim);
    lab.textContent = Math.round(inkR - inkL) + ' px · ' + text.length + ' знаков';
    marks.push(dim);
    // кольца «о» с ручками Безье — как контур подставки на заставке Oryzo
    chars.forEach(c => {
      if (!/[оoО0O]/.test(c.ch)) return;
      const g = ringOf(font, fs, c.ch);
      if (!g) return;
      const cx = c.l + g.dx, cy = base + g.dy;
      const mid = (g.rx + g.irx) / 2, midy = (g.ry + g.iry) / 2, sw = g.rx - g.irx;
      fills.push(el('path', { class: 'f', d: 'M' + cx + ' ' + (cy - midy) + ' A' + mid + ' ' + midy + ' 0 1 1 ' + cx + ' ' + (cy + midy) + ' A' + mid + ' ' + midy + ' 0 1 1 ' + cx + ' ' + (cy - midy), 'stroke-width': sw.toFixed(1), pathLength: 1, 'stroke-dasharray': '0 1' }, svg));
      const g2 = el('g', {}, svg);
      el('ellipse', { class: 'o', cx, cy, rx: g.rx, ry: g.ry }, g2);
      el('ellipse', { class: 'o', cx, cy, rx: g.irx, ry: g.iry }, g2);
      const handle = (x, y, horiz, len, big) => {
        const h = el('g', {}, g2);
        if (horiz) el('line', { class: 'h', x1: x - len, x2: x + len, y1: y, y2: y }, h);
        else el('line', { class: 'h', x1: x, x2: x, y1: y - len, y2: y + len }, h);
        const sz = (big ? 5 : 3.6) * hs;
        el('rect', { class: 'hd', x: x - sz / 2, y: y - sz / 2, width: sz, height: sz }, h);
        [-1, 1].forEach(k => el('circle', { class: 'hd', cx: horiz ? x + k * len : x, cy: horiz ? y : y + k * len, r: (big ? 2.6 : 2) * hs }, h));
      };
      const k = .5523; // длина ручки Безье для окружности
      handle(cx, cy - g.ry, true, g.rx * k, true); handle(cx, cy + g.ry, true, g.rx * k, true);
      handle(cx - g.rx, cy, false, g.ry * k, true); handle(cx + g.rx, cy, false, g.ry * k, true);
      // на мелком слове (телефон) ручки внутреннего контура слипаются с внешними — рисуем только внешние
      if (!small) {
        handle(cx, cy - g.iry, true, g.irx * k, false); handle(cx, cy + g.iry, true, g.irx * k, false);
        handle(cx - g.irx, cy, false, g.iry * k, false); handle(cx + g.irx, cy, false, g.iry * k, false);
      }
      marks.push(g2);
    });
    return { lines, marks, fills };
  }
  const bpIn = bp => {
    G.set(bp.lines, { scaleX: 0, transformOrigin: '50% 50%' });
    G.set(bp.lines.slice(4), { scaleX: 1, scaleY: 0 });
    G.set(bp.marks, { opacity: 0, scale: .92, transformOrigin: '50% 50%' });
    G.to(bp.lines.slice(0, 4), { scaleX: 1, duration: 1.1, ease: 'expo.out', stagger: .07 });
    G.to(bp.lines.slice(4), { scaleY: 1, duration: 1.1, ease: 'expo.out', stagger: .07, delay: .15 });
    G.to(bp.marks, { opacity: 1, scale: 1, duration: .8, ease: 'power3.out', stagger: .08, delay: .25 });
  };
  const bpFill = (bp, p) => bp.fills.forEach((f, i) => f.setAttribute('stroke-dasharray', clamp(p * 1.25 - i * .12, 0, 1).toFixed(4) + ' 1'));
  const bpOut = (bp, delay, done) => {
    G.to(bp.fills, { opacity: 0, duration: .5, ease: 'power2.out' });
    return G.timeline({ delay, onComplete: done })
      .to(bp.marks, { opacity: 0, scale: 1.04, duration: .6, ease: 'power2.in', stagger: .05 })
      .to(bp.lines.slice(0, 4), { scaleX: 0, duration: .9, ease: 'expo.inOut', stagger: .05 }, 0)
      .to(bp.lines.slice(4), { scaleY: 0, duration: .8, ease: 'expo.inOut' }, 0);
  };

  /* заставка: чертёж поверх счётчика, настоящие буквы потом встают в него */
  (function intro() {
    const loader = $('#loader'), ldN = $('#ld-n'), h1 = $('#hero-word');
    if (!loader || !ldN || !h1 || getComputedStyle(loader).display === 'none') return;
    const wrap = doc.createElement('div');
    wrap.className = 'oz-bp';
    wrap.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(wrap);
    let bp = null, lifted = false, prog = 0;
    const t0 = performance.now();
    const build = () => {
      if (bp || lifted) return;
      // ждём, пока сайт перемерит слово без системной полосы прокрутки (resize ниже)
      if (performance.now() - t0 < 320) { setTimeout(build, 340 - (performance.now() - t0)); return; }
      const r0 = h1.getBoundingClientRect();
      if (r0.bottom < 0 || r0.top > innerHeight) return;
      bp = drawBP(geoDOM(h1, wrap), wrap);
      if (bp) { bpIn(bp); bpFill(bp, prog); }
    };
    const mo = new MutationObserver(() => { prog = (parseFloat(ldN.textContent) || 0) / 100; if (prog > .02) build(); if (bp) bpFill(bp, prog); });
    mo.observe(ldN, { childList: true, characterData: true, subtree: true });
    const watch = () => { if (!loader.isConnected || Math.abs(G.getProperty(loader, 'yPercent')) > .5) leave(); };
    function leave() {
      if (lifted) return;
      lifted = true;
      mo.disconnect();
      G.ticker.remove(watch);
      if (!bp) { wrap.remove(); return; }
      bpOut(bp, 1.15, () => wrap.remove());
      const onScroll = () => { if (scrollY > 8) { G.to(wrap, { opacity: 0, duration: .3 }); removeEventListener('scroll', onScroll); } };
      addEventListener('scroll', onScroll, { passive: true });
    }
    G.ticker.add(watch);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(build);
    setTimeout(build, 700);
  })();

  if (!ST) return;
  G.registerPlugin(ST);
  const lenis = () => window.__lenis || null;
  const scrollToY = (y, d) => { const l = lenis(); if (l) l.scrollTo(y, d === 0 ? { immediate: true, force: true } : { duration: d || 1.4, force: true }); else scrollTo({ top: y, behavior: d === 0 ? 'auto' : 'smooth' }); };

  /* подвал: тот же чертёж возвращается поверх слова из частиц (чертёж → материал → чертёж) */
  (function footBP() {
    const fw = $('#f-word');
    if (!fw) return;
    let done = false;
    ST.create({ trigger: fw, start: 'top 80%', onEnter: () => {
      if (done) return;
      done = true;
      const wrap = doc.createElement('div');
      wrap.className = 'oz-bp oz-bp-in';
      wrap.setAttribute('aria-hidden', 'true');
      fw.appendChild(wrap);
      const bp = drawBP(fw.classList.contains('pt') ? geoParticles(fw, wrap) : geoDOM(fw, wrap), wrap);
      if (!bp) { wrap.remove(); return; }
      bpIn(bp);
      const o = { p: 0 };
      G.to(o, { p: 1, duration: 1.4, delay: .35, ease: 'power2.inOut', onUpdate: () => bpFill(bp, o.p), onComplete: () => bpOut(bp, .6, () => wrap.remove()) });
    } });
  })();

  /* =====================================================================
     2–3. Главы: сноска внизу справа, ползунок справа, линия сверху на телефоне
     ===================================================================== */
  const CH = [
    { sel: '#top', t: 'Вступление' },
    { sel: '#works', t: 'Работы', stage: true },
    { sel: '#about', t: 'Коротко' },
    { sel: '#versana', t: 'Versana', live: 'versana' },
    { sel: '#winter', t: 'Зимний маршрут', live: 'winter' },
    { sel: '#morpho', t: 'Morpho', live: 'morpho' },
    { sel: '.wall', t: 'Живые сайты' },
    { sel: '#contact', t: 'Финал' }
  ].map(c => Object.assign(c, { el: $(c.sel) })).filter(c => c.el);
  const SUB = [['Портрет', null], ['Versana', 'versana'], ['Зимний маршрут', 'winter'], ['Morpho', 'morpho']];
  const pad2 = n => String(n).padStart(2, '0');

  const note = doc.createElement('div');
  note.className = 'oz-note';
  note.setAttribute('aria-hidden', 'true');
  note.innerHTML = '<p><span class="oz-n"></span></p><p><span class="oz-t"></span></p>';
  doc.body.appendChild(note);
  const nN = $('.oz-n', note), nT = $('.oz-t', note);

  const line = doc.createElement('div');
  line.className = 'oz-line';
  line.setAttribute('aria-hidden', 'true');
  doc.body.appendChild(line);

  // телефон: язычок-ползунок превращается в «пилюлю» под большим пальцем: ↓ (к следующей главе) или «● Вживую»
  const pill = doc.createElement('button');
  pill.type = 'button';
  pill.className = 'oz-pill';
  pill.tabIndex = -1;
  pill.innerHTML = '<span class="oz-pi" aria-hidden="true"></span><span class="oz-pl"><span>Вживую</span></span>';
  pill.setAttribute('aria-label', 'К следующему разделу');
  doc.body.appendChild(pill);
  const pl = $('.oz-pl', pill);
  const mob = () => innerWidth < 900;
  let galLive = null, galST = null, dodge = false, dodgeT = 0;

  let thumb = null, tl = null;
  if (FINE) {
    thumb = doc.createElement('button');
    thumb.type = 'button';
    thumb.className = 'oz-thumb';
    thumb.innerHTML = '<span class="oz-tl"><i></i><span class="oz-tt">Три работы</span></span>';
    thumb.setAttribute('aria-label', 'Прокрутка страницы');
    doc.body.appendChild(thumb);
    tl = $('.oz-tt', thumb);
    root.classList.add('oz-bar');
    // ширина без полосы прокрутки — пусть сайт пересчитает огромное слово
    setTimeout(() => dispatchEvent(new Event('resize')), 60);
  }

  let tops = [], stops = [], stageST = null, curKey = '', hover = false;
  // закреплённая сцена #works: на десктопе — из site.js, на телефоне — своя (ищем заново после каждого refresh)
  const findStage = () => {
    if (stageST && ST.getAll().includes(stageST)) return stageST;
    const w = $('#works'), sp = $('#st-pin');
    stageST = ST.getAll().find(s => s.pin === w || (sp && s.pin === sp) || (s.vars && s.vars.pin && s.trigger === w)) || null;
    return stageST;
  };
  const SUBK = ['versana', 'winter', 'morpho'];
  const docTop = e => e.getBoundingClientRect().top + scrollY;
  function measure() {
    const s = findStage();
    tops = CH.map(c => (c.stage && s) ? s.start : (c.sel === '.wall' && galST && ST.getAll().includes(galST)) ? galST.start : docTop(c.el));
    // остановки для «↓» на телефоне: главы + раскрытие каждой капсулы в сцене
    stops = tops.slice();
    const a = s && s.animation;
    if (a && a.labels) SUBK.forEach(k => { if (a.labels[k] !== undefined) stops.push(s.start + (s.end - s.start) * a.labels[k] / (a.duration() || 1)); });
    stops.sort((x, y) => x - y);
  }

  // «Листайте дальше» внизу закреплённой сцены — пока капсулы не начали раскрываться (Oryzo: SCROLL TO CONTINUE)
  let stHint = null;
  function stageHint(show) {
    const pin = $('#st-pin');
    if (!pin) return;
    if (!stHint) {
      stHint = doc.createElement('p');
      stHint.className = 'oz-go oz-go-st';
      stHint.setAttribute('aria-hidden', 'true');
      stHint.innerHTML = '<b>↓</b>Листайте дальше';
      pin.appendChild(stHint);
    }
    stHint.classList.toggle('on', show);
  }

  function stageSub() {
    const s = findStage();
    if (!s || !s.animation) {
      // телефон: по положению капсул
      const L = $$('#works .layer');
      let k = 0;
      L.forEach((l, i) => { if (l.getBoundingClientRect().top < innerHeight * .5) k = i + 1; });
      return SUB[k];
    }
    const a = s.animation, d = a.duration() || 1, lb = a.labels, t = s.progress * d;
    stageHint(s.isActive && t < 1.05);
    // порог главы — за 36 % промежутка между метками до метки (на десктопе это ровно .9 ед., как было);
    // так же работает и сцена телефона с другими длительностями
    const ks = SUBK.filter(k => lb[k] !== undefined);
    for (let i = ks.length - 1; i >= 0; i--) {
      const at = lb[ks[i]], gap = i ? at - lb[ks[i - 1]] : (ks[1] ? lb[ks[1]] - at : at);
      if (t > at - .36 * gap) return SUB[SUBK.indexOf(ks[i]) + 1];
    }
    return SUB[0];
  }

  function swap(n, t) {
    const k = n + '|' + t;
    if (k === curKey) return;
    const first = !curKey;
    curKey = k;
    if (first) { nN.textContent = n; nT.textContent = t; return; }
    G.to([nN, nT], { yPercent: -110, duration: .25, ease: 'power2.in', stagger: .04, overwrite: true, onComplete: () => {
      nN.textContent = n; nT.textContent = t;
      G.fromTo([nN, nT], { yPercent: 110 }, { yPercent: 0, duration: .5, ease: 'expo.out', stagger: .05 });
    } });
  }

  function update() {
    const y = scrollY, vh = innerHeight, max = Math.max(1, root.scrollHeight - vh);
    const p = clamp(y / max, 0, 1);
    let i = 0;
    for (let k = 0; k < tops.length; k++) if (y >= tops[k] - vh * .5) i = k;
    const c = CH[i];
    let label = c.t, live = c.live || null;
    if (c.stage) { const s = stageSub(); label = mob() ? (s[1] ? s[0] : c.t) : 'Работы — ' + s[0]; live = s[1]; }
    else if (stHint) stHint.classList.remove('on');
    swap(pad2(i + 1) + ' / ' + pad2(CH.length), label);
    // сноска: не в первом экране (там своя подпись) и не в подвале (там «Наверх»)
    const footTop = tops[CH.length - 1];
    const show = y > vh * .45 && !(CH[CH.length - 1].sel === '#contact' && y > footTop - vh * .35);
    // на телефоне класс ставится ниже один раз (после проверки кнопок) — иначе промежуточный .on перезапускает переход
    if (!mob()) note.classList.toggle('on', show);
    line.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    if (thumb) {
      const th = thumb.offsetHeight;
      thumb.style.transform = 'translate3d(0,' + (p * (vh - th)).toFixed(1) + 'px,0)';
      const S = window.PORTFOLIO && window.PORTFOLIO.sites || {};
      if (live && S[live]) { tl.textContent = 'Вживую: ' + S[live].title; thumb.setAttribute('data-live', live); thumb.setAttribute('aria-label', 'Открыть ' + S[live].title + ' вживую'); }
      else { thumb.removeAttribute('data-live'); tl.textContent = y < vh * .5 ? 'Три работы' : 'Дальше'; thumb.setAttribute('aria-label', 'К следующему разделу'); }
      thumb.classList.toggle('open', !drag && (hover || y < vh * .35 || !!live));
    }
    if (mob()) {
      // телефон: в галерее «Вживую» ведёт на кадр в видоискателе
      if (c.sel === '.wall' && galLive) live = galLive;
      const S = window.PORTFOLIO && window.PORTFOLIO.sites || {};
      const isLive = !!(live && S[live]);
      pill.classList.toggle('is-live', isLive);
      if (isLive) { pill.setAttribute('data-live', live); pill.setAttribute('aria-label', 'Открыть ' + S[live].title + ' вживую'); }
      else { pill.removeAttribute('data-live'); pill.setAttribute('aria-label', 'К следующему разделу'); }
      const on = show && !covered(vh);
      note.classList.toggle('on', on);
      pill.classList.toggle('on', on);
      pill.inert = !on;
    } else if (pill.classList.contains('on')) { pill.classList.remove('on'); pill.inert = true; }
  }

  // сноска и пилюля не закрывают кнопки: если под ними есть что нажать — уезжают вниз (как панель Safari)
  const TAP = 'a[href],button,[role="button"],input,select,textarea,summary,label';
  let bandB = 14, bandH = 40, covT = 0;
  function measureBand() {
    const cs = getComputedStyle(pill);
    bandB = parseFloat(cs.bottom) || 14;
    bandH = Math.max(pill.offsetHeight || 0, (note.offsetHeight || 0)) || 40;
    const ps = $('span', pl);
    if (ps && ps.offsetWidth) pill.style.setProperty('--plw', Math.ceil(ps.offsetWidth + 1) + 'px');
  }
  // кнопки, рядом с которыми полоса не нужна вовсе: раскрытая капсула сцены, низ кейса, низ первого экрана
  const KEYBTN = $$('.ly-b .btn, .ly-b a, .c-foot .btn, .c-foot a, .hero-foot a');
  const faded = el => { for (let n = el; n && n !== doc.body; n = n.parentElement) { const o = n.style.opacity; if (o !== '' && parseFloat(o) < .1) return true; if (n.style.visibility === 'hidden') return true; } return false; };
  let lastSc = 0, lastY = -1;
  function covered(vh) {
    const now = performance.now();
    if (scrollY !== lastY) { lastY = scrollY; lastSc = now; }
    // пока палец листает — проверяем не чаще 4 раз в секунду; дорогой «тычок в точку» — только когда прокрутка встала
    const moving = now - lastSc < 160;
    if (now - covT < (moving ? 250 : 120)) return dodge;
    covT = now;
    const vw = innerWidth, ys = [vh - bandB - 6, vh - bandB - bandH + 6], xs = [22, vw * .32, vw * .62, vw - 70, vw - 24];
    let hit = false;
    // 1) капсула сцены раскрыта на весь экран — у неё свои «Смотреть вживую / Подробнее» внизу
    const s = findStage();
    if (s && s.isActive && $('#works .layer.open')) hit = true;
    // 2) ключевые кнопки в нижних 120 px (по геометрии — не зависит от pointer-events и анимаций)
    if (!hit) for (const b of KEYBTN) {
      const r = b.getBoundingClientRect();
      if (r.width && r.bottom > vh - 120 && r.top < vh - bandB + 4 && r.right > 0 && r.left < vw && !faded(b)) { hit = true; break; }
    }
    // 3) любое другое нажимаемое под самой полосой (точечная проверка)
    if (!hit && !moving) for (const yy of ys) {
      for (const xx of xs) {
        const st = doc.elementsFromPoint(xx, yy);
        const e = st.find(n => n !== pill && !pill.contains(n) && n !== line && n !== note && !note.contains(n));
        const t = e && e !== root && e !== doc.body && e.closest(TAP);
        if (t) { const r = t.getBoundingClientRect(); if (r.height < vh * .35 && r.bottom > yy - 2) { hit = true; break; } }
      }
      if (hit) break;
    }
    // уезжаем сразу, возвращаемся с небольшой задержкой — без дрожания на границе
    if (hit) { dodge = true; dodgeT = now; }
    else if (dodge && now - dodgeT > 220) dodge = false;
    return dodge;
  }
  pill.addEventListener('click', e => {
    if (pill.hasAttribute('data-live')) return; // откроет site.js
    e.stopPropagation();
    const y = scrollY, next = stops.find(t => t > y + 12);
    scrollToY(next !== undefined ? Math.ceil(next) + 2 : 0, 1.4);
  });
  // скраб доигрывает уже после остановки прокрутки (кнопки капсулы ещё выезжают) — перепроверяем и без событий
  setInterval(() => { if (mob() && !doc.hidden) update(); }, 200);

  // ползунок: перетаскивание прокручивает страницу; клик — вживую или к следующей главе
  let drag = false, moved = false, y0 = 0, s0 = 0;
  if (thumb) {
    thumb.addEventListener('pointerenter', () => { hover = true; update(); });
    thumb.addEventListener('pointerleave', () => { hover = false; update(); });
    thumb.addEventListener('pointerdown', e => {
      if (e.button) return;
      drag = true; moved = false; y0 = e.clientY; s0 = scrollY;
      thumb.setPointerCapture(e.pointerId);
    });
    thumb.addEventListener('pointermove', e => {
      if (!drag) return;
      const dy = e.clientY - y0;
      if (!moved && Math.abs(dy) < 5) return;
      moved = true;
      thumb.classList.remove('open');
      const vh = innerHeight, max = root.scrollHeight - vh, track = vh - thumb.offsetHeight;
      scrollToY(clamp(s0 + dy * max / Math.max(1, track), 0, max), 0);
    });
    const end = e => { if (!drag) return; drag = false; try { thumb.releasePointerCapture(e.pointerId); } catch (_) {} update(); };
    thumb.addEventListener('pointerup', end);
    thumb.addEventListener('pointercancel', end);
    thumb.addEventListener('click', e => {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; return; }
      if (thumb.hasAttribute('data-live')) return; // откроет site.js
      e.stopPropagation();
      const y = scrollY, next = tops.find(t => t > y + 10);
      scrollToY(next !== undefined ? next : 0, 1.6);
    });
  }

  // после каждого refresh ищем сцену заново: на телефоне её закрепление может появиться/смениться (matchMedia)
  let lastStage = null;
  ST.addEventListener('refresh', () => {
    stageST = null; measureBand(); measure(); update();
    // закрепление сцены появилось/сменилось уже после галереи — переупорядочить, чтобы стена встала ниже сцены
    const s = findStage();
    if (s !== lastStage) { lastStage = s; if (s && galST) requestAnimationFrame(() => { ST.sort(); ST.refresh(); }); }
  });
  // не чаще одного раза за кадр: событие scroll и тикер Lenis сливаются в один вызов
  let upQ = 0;
  const upLater = () => { if (!upQ) upQ = requestAnimationFrame(() => { upQ = 0; update(); }); };
  addEventListener('scroll', upLater, { passive: true });
  G.ticker.add(() => { const l = lenis(); if (l && l.isScrolling) upLater(); });
  addEventListener('resize', () => { measureBand(); measure(); update(); });
  measureBand(); measure(); update();

  /* =====================================================================
     4. Стена экранов → галерея с видоискателем (Oryzo: «it's wearable»)
     ===================================================================== */
  const wall = $('.wall');
  // создаём закрепление стены только после закрепления сцены выше (порядок важен для ScrollTrigger)
  let waitN = 0;
  // сцены site.js уже построены (параллакс колонок стены создаётся после сцены) — дальше ждать закрепления незачем
  const built = () => ST.getAll().some(s => { const a = s.animation, t = a && a.targets ? a.targets() : []; return t.some(n => n && n.classList && n.classList.contains('wc')); });
  (function wait() { if (!wall) return; if (findStage() || built() || ++waitN > 50) { lastStage = findStage(); initGallery(); } else setTimeout(wait, 100); })();
  function initGallery() {
    const NAMES = { v: 'Versana', w: 'Зимний маршрут', m: 'Morpho' };
    const KEYS = { v: 'versana', w: 'winter', m: 'morpho' };
    const srcs = $$('.wall-in img', wall).map(i => i.getAttribute('src')).filter(Boolean);
    const pick = [];
    ['v', 'w', 'm'].forEach(k => srcs.filter(s => new RegExp('/' + k + '-').test(s)).slice(0, 3).forEach(s => pick.push({ src: s, k })));
    const items = pick.length >= 3 ? pick : srcs.map(s => ({ src: s, k: '' }));

    const mm = G.matchMedia();
    mm.add('(min-width: 900px) and (min-height: 560px)', () => {
      if (items.length < 3) return;
      const N = items.length;
      const gal = doc.createElement('div');
      gal.className = 'oz-gal';
      gal.innerHTML =
        '<div class="oz-strip" aria-hidden="true">' + items.map(it => '<figure class="oz-th"><img src="' + it.src + '" alt="" loading="lazy" decoding="async"></figure>').join('') + '</div>' +
        '<div class="oz-frame" role="button" tabindex="0" data-cursor="Вживую"><div class="oz-fv"><img class="oz-a" alt=""><img class="oz-b" alt=""></div><span class="oz-fb" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>' +
        '<p class="oz-cap" aria-hidden="true"><span class="oz-n"></span><span class="oz-ct"></span></p>' +
        '<p class="oz-go" aria-hidden="true"><b>↓</b>Листайте дальше</p>' +
        '<p class="oz-gh" aria-hidden="true"><span></span><b></b></p>';
      wall.classList.add('oz-gal-on');
      wall.appendChild(gal);
      const ths = $$('.oz-th', gal), frame = $('.oz-frame', gal), fb = $('.oz-fb', gal);
      const imA = $('.oz-a', gal), imB = $('.oz-b', gal), cap = $('.oz-cap', gal), capN = $('.oz-n', cap), capT = $('.oz-ct', cap), go = $('.oz-go', gal);
      const title = $('.wall-t', wall) || doc.createElement('p'), grid = $('.wall-in', wall);
      const gh = $('.oz-gh', gal);
      const tl0 = (title && title.innerText || '').split(/\n+/).map(t => t.trim()).filter(Boolean);
      $('span', gh).textContent = tl0[0] || 'Не макеты.';
      $('b', gh).textContent = tl0.slice(1).join(' ') || 'Живые сайты.';
      const S = { p: 0, intro: 0 };
      let L = {};

      function layout() {
        const vw = innerWidth, vh = innerHeight;
        const fw = Math.min(vw * .46, vh * .62 * 1.6), fh = fw / 1.6;
        const tw = Math.round(fw * .27), th = Math.round(tw / 1.6), gap = 14;
        L = { vw, vh, fw, fh, tw, th, gap, fx: (vw - fw) / 2, fy: vh * .5 - fh / 2 + 10 };
        gal.style.setProperty('--fw', fw + 'px'); gal.style.setProperty('--fh', fh + 'px');
        gal.style.setProperty('--tw', tw + 'px'); gal.style.setProperty('--th', th + 'px');
      }

      function setImg(img, i) { if (img._i !== i) { img._i = i; img.src = items[i].src; } }

      function render() {
        const { vw, vh, fw, fh, tw, th, gap, fx, fy } = L;
        const it = S.intro, p = S.p;
        // вступление: видоискатель сжимается от всего экрана до рамки, сетка уезжает
        const e = G.parseEase('expo.inOut')(it);
        const x = fx * e, y = fy * e, w = vw + (fw - vw) * e, h = vh + (fh - vh) * e;
        frame.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
        frame.style.width = w.toFixed(1) + 'px'; frame.style.height = h.toFixed(1) + 'px';
        frame.style.opacity = clamp(it * 4, 0, 1).toFixed(3);
        frame.style.pointerEvents = it > .8 ? '' : 'none';
        fb.style.opacity = clamp((it - .3) * 3, 0, 1).toFixed(3);
        if (grid) { grid.style.opacity = (1 - clamp(it * 1.6, 0, 1)).toFixed(3); grid.style.scale = (1 - .18 * e).toFixed(4); }
        wall.style.setProperty('--oz-vig', (1 - e).toFixed(3));
        // большой заголовок гаснет (его слова разлетаются в fx-lusion), маленький встаёт слева — как «it's wearable»
        title.style.opacity = (1 - clamp(it * 3, 0, 1)).toFixed(3);
        const hq = clamp((it - .55) / .45, 0, 1);
        gh.style.opacity = hq.toFixed(3);
        gh.style.transform = 'translate3d(0,' + (fy + (1 - hq) * 24).toFixed(1) + 'px,0)';
        // лента миниатюр проходит через рамку
        const a = Math.min(N - 1, Math.floor(p)), f = p - a, b = Math.min(N - 1, a + 1);
        setImg(imA, a); setImg(imB, b);
        imA.style.clipPath = 'inset(0 ' + (f * 100).toFixed(2) + '% 0 0)';
        imB.style.clipPath = 'inset(0 0 0 ' + ((1 - f) * 100).toFixed(2) + '%)';
        imB.style.visibility = b === a ? 'hidden' : 'visible';
        imA.style.transform = 'scale(' + (1 + .06 * f).toFixed(4) + ')';
        imB.style.transform = 'scale(' + (1.06 - .06 * f).toFixed(4) + ')';
        const cy = fy + fh / 2 - th / 2, R = fx + fw, step = tw + gap;
        ths.forEach((t, i) => {
          const d = i - p;
          let tx2;
          if (d > 0) tx2 = R + gap + (d - 1) * step; else tx2 = fx - gap - tw + (d + 1) * step;
          // миниатюры выезжают из-под рамки вместе со вступлением
          const off = (1 - e) * (d > 0 ? vw * .5 : -vw * .5);
          t.style.transform = 'translate3d(' + (tx2 + off).toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
          const vis = tx2 + tw > -20 && tx2 < vw + 20;
          t.style.opacity = vis ? (clamp((it - .35) * 3, 0, 1) * (Math.abs(d) < 1 ? .35 + .65 * Math.abs(d) : 1)).toFixed(3) : '0';
        });
        // подпись под рамкой
        const ci = Math.round(p), c = items[ci];
        capN.textContent = pad2(ci + 1) + ' / ' + pad2(N);
        capT.textContent = NAMES[c.k] || '';
        cap.style.transform = 'translate3d(' + fx.toFixed(1) + 'px,' + (fy + fh + 22).toFixed(1) + 'px,0)';
        cap.style.opacity = clamp((it - .6) * 3, 0, 1).toFixed(3);
        go.style.opacity = (clamp((it - .6) * 3, 0, 1) * (1 - clamp((p - (N - 1.6)) * 2, 0, 1))).toFixed(3);
        const key = KEYS[c.k];
        if (key) { frame.setAttribute('data-live', key); frame.setAttribute('aria-label', 'Открыть ' + (NAMES[c.k] || '') + ' вживую'); }
        else frame.removeAttribute('data-live');
      }

      layout();
      const tlG = G.timeline({
        defaults: { ease: 'none' },
        onUpdate: render,
        scrollTrigger: { trigger: wall, start: 'top top', end: () => '+=' + innerHeight * (1.5 + N * .32), pin: true, scrub: .8, invalidateOnRefresh: true }
      });
      tlG.to(S, { intro: 1, duration: 1.1 }).to(S, { p: N - 1, duration: N * .32 }).to({}, { duration: .4 });
      galST = tlG.scrollTrigger;
      const onKey = e => { if ((e.key === 'Enter' || e.key === ' ') && frame.dataset.live) { e.preventDefault(); frame.click(); } };
      frame.addEventListener('keydown', onKey);
      const onRs = () => { layout(); render(); };
      addEventListener('resize', onRs);
      ST.addEventListener('refreshInit', layout);
      render();
      ST.refresh(); ST.sort(); ST.refresh();

      return () => {
        removeEventListener('resize', onRs);
        ST.removeEventListener('refreshInit', layout);
        frame.removeEventListener('keydown', onKey);
        gal.remove();
        wall.classList.remove('oz-gal-on');
        wall.style.removeProperty('--oz-vig');
        if (grid) { grid.style.opacity = ''; grid.style.scale = ''; }
        title.style.opacity = '';
      };
    });

    /* ---------- телефон (портрет): видоискатель в форме экрана телефона ----------
       Кадры — мобильные версии работ (картинки из .phone в кейсах): ваш экран становится их экраном,
       сжимается в пунктирную рамку, лента миниатюр едет сквозь неё справа налево, кадр меняется шторкой.
       Размеры меряются один раз (высота стены = 100svh) и пересчитываются только при смене ширины. */
    mm.add('(max-width: 899px) and (orientation: portrait)', () => {
      const PH = [];
      $$('.case').forEach(sec => {
        const k = { versana: 'v', winter: 'w', morpho: 'm' }[sec.id];
        if (k) $$('.phone img', sec).forEach(i => { const src = i.getAttribute('src'); if (src) PH.push({ src, k }); });
      });
      const phone = PH.length >= 3;
      const its = phone ? PH : items;
      if (its.length < 3) return;
      const N = its.length, RATIO = phone ? 390 / 844 : 1.6;
      const gal = doc.createElement('div');
      gal.className = 'oz-gal oz-gal-m' + (phone ? ' oz-gal-ph' : '');
      gal.innerHTML =
        '<div class="oz-strip" aria-hidden="true">' + its.map(it => '<figure class="oz-th"><img src="' + it.src + '" alt="" decoding="async"></figure>').join('') + '</div>' +
        '<div class="oz-frame" role="button" tabindex="0"><div class="oz-fv"><img class="oz-a" alt=""><img class="oz-b" alt=""></div><span class="oz-fb" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>' +
        '<p class="oz-cap" aria-hidden="true"><span class="oz-n"></span><span class="oz-ct"></span></p>' +
        '<p class="oz-gh" aria-hidden="true"><span></span><b></b></p>';
      wall.classList.add('oz-gal-on', 'oz-gal-mob');
      wall.appendChild(gal);
      const ths = $$('.oz-th', gal), frame = $('.oz-frame', gal), fb = $('.oz-fb', gal), fv = $('.oz-fv', gal);
      const imA = $('.oz-a', gal), imB = $('.oz-b', gal), cap = $('.oz-cap', gal), capN = $('.oz-n', cap), capT = $('.oz-ct', cap);
      const title = $('.wall-t', wall) || doc.createElement('p'), grid = $('.wall-in', wall);
      const gh = $('.oz-gh', gal);
      const tl0 = (title && title.innerText || '').split(/\n+/).map(t => t.trim()).filter(Boolean);
      $('span', gh).textContent = tl0[0] || 'Не макеты.';
      // «Живые сайты.» — акцентное слово тем же курсивом, что в большом заголовке
      const ghB = $('b', gh), ghT = tl0.slice(1).join(' ') || 'Живые сайты.', emEl = $('em', title), emT = emEl ? emEl.textContent.trim() : '';
      const at = emT ? ghT.indexOf(emT) : -1;
      if (at >= 0) { const em = doc.createElement('em'); em.textContent = emT; ghB.append(ghT.slice(0, at), em, ghT.slice(at + emT.length)); }
      else ghB.textContent = ghT;
      const S = { p: 0, intro: 0 };
      let L = {}, lw = -1, tlG = null;

      function layout() {
        const vw = wall.clientWidth || innerWidth, vh = wall.clientHeight || innerHeight;
        if (vw === lw && L.vh) return; // только смена ширины: панель браузера не дёргает раскладку
        lw = vw;
        const top = 142, bot = 112;
        let fh = Math.min(vh - top - bot, vw * (phone ? .6 : .86) / RATIO);
        let fw = fh * RATIO;
        const tw = Math.round(fw * (phone ? .5 : .36)), th = Math.round(tw / RATIO), gap = phone ? 14 : 10;
        const fy = Math.round(top + (vh - top - bot - fh) / 2);
        L = { vw, vh, fw, fh, tw, th, gap, fx: (vw - fw) / 2, fy };
        gal.style.setProperty('--fw', fw + 'px'); gal.style.setProperty('--fh', fh + 'px');
        gal.style.setProperty('--tw', tw + 'px'); gal.style.setProperty('--th', th + 'px');
      }

      function setImg(img, i) { if (img._i !== i) { img._i = i; img.src = its[i].src; } }
      const eIO = G.parseEase('expo.inOut');

      function render() {
        const { vw, vh, fw, fh, tw, th, gap, fx, fy } = L;
        const it = S.intro, p = S.p;
        // вступление: экран телефона (весь экран) сжимается в рамку-видоискатель
        const e = eIO(it);
        const x = fx * e, y = fy * e, w = vw + (fw - vw) * e, h = vh + (fh - vh) * e;
        frame.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
        frame.style.width = w.toFixed(1) + 'px'; frame.style.height = h.toFixed(1) + 'px';
        frame.style.opacity = clamp(it * 4, 0, 1).toFixed(3);
        frame.style.pointerEvents = it > .8 ? '' : 'none';
        fv.style.borderRadius = (e * (phone ? 16 : 6)).toFixed(1) + 'px';
        fb.style.opacity = clamp((it - .3) * 3, 0, 1).toFixed(3);
        if (grid) { grid.style.opacity = (1 - clamp(it * 1.6, 0, 1)).toFixed(3); grid.style.scale = (1 - .18 * e).toFixed(4); }
        wall.style.setProperty('--oz-vig', (1 - e).toFixed(3));
        title.style.opacity = (1 - clamp(it * 3, 0, 1)).toFixed(3);
        // маленький заголовок встаёт над рамкой
        const hq = clamp((it - .55) / .45, 0, 1);
        gh.style.opacity = hq.toFixed(3);
        gh.style.transform = 'translate3d(0,' + (fy - 70 + (1 - hq) * 18).toFixed(1) + 'px,0)';
        // шторка: новый кадр входит справа — оттуда, откуда едет лента
        const a = Math.min(N - 1, Math.floor(p)), f = p - a, b = Math.min(N - 1, a + 1);
        setImg(imA, a); setImg(imB, b);
        imA.style.clipPath = 'inset(0 ' + (f * 100).toFixed(2) + '% 0 0)';
        imB.style.clipPath = 'inset(0 0 0 ' + ((1 - f) * 100).toFixed(2) + '%)';
        imB.style.visibility = b === a ? 'hidden' : 'visible';
        imA.style.transform = 'scale(' + (1 + .06 * f).toFixed(4) + ')';
        imB.style.transform = 'scale(' + (1.06 - .06 * f).toFixed(4) + ')';
        const cy = fy + fh / 2 - th / 2, R = fx + fw, step = tw + gap;
        ths.forEach((t, i) => {
          const d = i - p;
          const tx2 = d > 0 ? R + gap + (d - 1) * step : fx - gap - tw + (d + 1) * step;
          const off = (1 - e) * (d > 0 ? vw * .6 : -vw * .6);
          t.style.transform = 'translate3d(' + (tx2 + off).toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
          const vis = tx2 + tw > -20 && tx2 < vw + 20;
          t.style.opacity = vis ? (clamp((it - .35) * 3, 0, 1) * (Math.abs(d) < 1 ? .35 + .65 * Math.abs(d) : 1)).toFixed(3) : '0';
        });
        const ci = Math.round(p), c = its[ci];
        capN.textContent = pad2(ci + 1) + ' / ' + pad2(N);
        capT.textContent = NAMES[c.k] || '';
        cap.style.transform = 'translate3d(-50%,' + (fy + fh + 20).toFixed(1) + 'px,0)';
        cap.style.opacity = clamp((it - .6) * 3, 0, 1).toFixed(3);
        const key = KEYS[c.k] || null;
        if (key) { frame.setAttribute('data-live', key); frame.setAttribute('aria-label', 'Открыть ' + (NAMES[c.k] || '') + ' вживую'); }
        else frame.removeAttribute('data-live');
        // пилюля внизу («● Вживую») ведёт на тот же кадр, что в рамке — после вступления
        const gl = it > .8 && tlG && tlG.scrollTrigger && tlG.scrollTrigger.isActive ? key : null;
        if (gl !== galLive) { galLive = gl; update(); }
      }

      layout();
      tlG = G.timeline({
        defaults: { ease: 'none' },
        onUpdate: render,
        scrollTrigger: { trigger: wall, start: 'top top', end: () => '+=' + Math.round((L.vh || innerHeight) * (1.1 + N * .34)), pin: true, scrub: .6, invalidateOnRefresh: true,
          onToggle: () => render() }
      });
      tlG.to(S, { intro: 1, duration: 1 }).to(S, { p: N - 1, duration: N * .3 }).to({}, { duration: .3 });
      galST = tlG.scrollTrigger;
      const onKey = e => { if ((e.key === 'Enter' || e.key === ' ') && frame.dataset.live) { e.preventDefault(); frame.click(); } };
      frame.addEventListener('keydown', onKey);
      const onRs = () => { const w0 = lw; layout(); if (lw !== w0) render(); };
      addEventListener('resize', onRs);
      ST.addEventListener('refreshInit', layout);
      render();
      ST.refresh(); ST.sort(); ST.refresh();

      return () => {
        removeEventListener('resize', onRs);
        ST.removeEventListener('refreshInit', layout);
        frame.removeEventListener('keydown', onKey);
        gal.remove();
        wall.classList.remove('oz-gal-on', 'oz-gal-mob');
        wall.style.removeProperty('--oz-vig');
        if (grid) { grid.style.opacity = ''; grid.style.scale = ''; }
        title.style.opacity = '';
        galLive = null; galST = null;
      };
    });
  }
})();
