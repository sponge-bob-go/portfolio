(() => {
  const C = window.PORTFOLIO || {};
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const G = !!(window.gsap && window.ScrollTrigger);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const SITES = C.sites || {};

  /* ---------- настройки: имя и контакт ---------- */
  const name = String(C.name || '').trim();
  if (name) {
    $$('[data-name]').forEach(e => { e.textContent = name; });
    document.title = name + ' — портфолио';
  }
  const ct = C.contact || {};
  const href = String(ct.href || '').trim();
  if (/^(mailto:|tel:|https?:)/i.test(href)) {
    $$('[data-contact-link]').forEach(e => { e.hidden = false; e.href = href; if (/^https?:/i.test(href)) { e.target = '_blank'; e.rel = 'noopener'; } });
    $$('[data-contact]').forEach(e => { e.hidden = false; });
    $$('[data-contact-a]').forEach(a => {
      a.href = href; a.textContent = String(ct.label || '').trim() || href.replace(/^(mailto:|tel:)/i, '');
      if (/^https?:/i.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
    });
  }

  /* ---------- огромное слово на всю ширину ---------- */
  const words = [$('#hero-word'), $('#f-word')].filter(Boolean);
  function fit(el) {
    const inn = $('.word-in', el);
    inn.style.display = 'inline-block';
    el.style.fontSize = '100px';
    const w = inn.getBoundingClientRect().width;
    inn.style.display = '';
    if (w) el.style.fontSize = (100 * el.clientWidth / w * 0.995).toFixed(2) + 'px';
  }
  words.forEach(fit);

  /* ---------- живой сайт в окне ---------- */
  const dlg = $('#live'), frame = $('#live-frame');
  let lenis = null;
  function openLive(key) {
    const s = SITES[key];
    if (!s) return;
    if (typeof dlg.showModal !== 'function') { window.open(s.url, '_blank', 'noopener'); return; }
    $('#live-t').textContent = s.title;
    $('#live-open').href = s.url;
    frame.title = 'Живой сайт: ' + s.title;
    frame.src = s.url;
    dlg.showModal();
    if (lenis) lenis.stop();
    if (G && !RM) gsap.fromTo(dlg, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: .85, ease: 'expo.inOut' });
  }
  function closeLive() {
    const done = () => { dlg.close(); frame.src = 'about:blank'; dlg.style.clipPath = ''; if (lenis) lenis.start(); };
    if (G && !RM) gsap.to(dlg, { clipPath: 'inset(0% 0% 100% 0%)', duration: .6, ease: 'expo.inOut', onComplete: done });
    else done();
  }
  dlg.addEventListener('cancel', e => { e.preventDefault(); closeLive(); });
  $('#live-x').addEventListener('click', closeLive);
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-live]');
    if (t) { e.preventDefault(); openLive(t.dataset.live); }
  });
  $$('.c-media[data-live]').forEach(m => m.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLive(m.dataset.live); }
  }));

  /* ---------- без анимаций: только якоря ---------- */
  const loader = $('#loader');
  if (!G || RM) {
    if (loader) loader.remove();
    if (!RM) root.style.scrollBehavior = 'smooth';
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  // телефон: панель адреса появляется/прячется — это не повод пересчитывать сцены
  ScrollTrigger.config({ ignoreMobileResize: true });
  if (window.SplitText) gsap.registerPlugin(SplitText);

  /* ---------- плавная прокрутка ---------- */
  if (window.Lenis) {
    lenis = new Lenis({ lerp: .09, smoothWheel: true });
    window.__lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  } else root.style.scrollBehavior = 'smooth';

  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    const id = a.getAttribute('href').slice(1);
    const t = id ? document.getElementById(id) : null;
    if (!t) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(t, { duration: 1.6 });
    else t.scrollIntoView({ behavior: 'smooth' });
    history.replaceState(null, '', '#' + id);
  });

  /* ---------- курсор и магнитные кнопки ---------- */
  if (FINE) {
    const cur = $('#cursor'), curL = $('#cur-l');
    const cx = gsap.quickTo(cur, 'x', { duration: .45, ease: 'power3' });
    const cy = gsap.quickTo(cur, 'y', { duration: .45, ease: 'power3' });
    addEventListener('pointermove', e => { cx(e.clientX); cy(e.clientY); });
    document.addEventListener('pointerover', e => {
      const t = e.target.closest('[data-cursor]');
      if (t && !e.target.closest('button, a')) { curL.textContent = t.dataset.cursor; cur.classList.add('on'); }
      else cur.classList.remove('on');
    });
    document.addEventListener('pointerleave', () => cur.classList.remove('on'));

    $$('.mag').forEach(el => {
      const xTo = gsap.quickTo(el, 'x', { duration: .6, ease: 'power3' });
      const yTo = gsap.quickTo(el, 'y', { duration: .6, ease: 'power3' });
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * .32); yTo((e.clientY - r.top - r.height / 2) * .4);
      });
      el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });

    // превью работы при наведении на строку списка
    const peek = $('#peek'), peekImg = $('#peek-img');
    const px = gsap.quickTo(peek, 'x', { duration: .6, ease: 'power3' });
    const py = gsap.quickTo(peek, 'y', { duration: .6, ease: 'power3' });
    $$('[data-peek]').forEach(a => {
      a.addEventListener('pointerenter', () => { peekImg.src = a.dataset.peek; peek.classList.add('on'); });
      a.addEventListener('pointerleave', () => peek.classList.remove('on'));
      a.addEventListener('pointermove', e => { px(e.clientX); py(e.clientY); });
    });
  }

  /* ---------- навигация: текущий раздел ---------- */
  const navMap = { works: '#works', versana: '#versana', winter: '#winter', morpho: '#morpho' };
  Object.keys(navMap).forEach(id => {
    const sec = document.getElementById(id);
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 55%', end: 'bottom 55%',
      onToggle: s => { if (s.isActive) $$('.nav-c a').forEach(a => a.classList.toggle('is-cur', a.getAttribute('href') === navMap[id])); }
    });
  });

  const fontsReady = Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 1500))]);

  /* ---------- заставка: счётчик и шторка ---------- */
  if (lenis) lenis.stop();
  const count = { v: 0 }, ldN = $('#ld-n');
  const intro = gsap.timeline();
  intro.to(count, { v: 100, duration: 1.4, ease: 'power2.inOut', onUpdate: () => { ldN.textContent = Math.round(count.v); } });
  setTimeout(() => { if (loader && loader.isConnected && getComputedStyle(loader).display !== 'none' && intro.progress() < 1) { loader.remove(); if (lenis) lenis.start(); } }, 6000);

  fontsReady.then(() => {
    words.forEach(fit);
    const split = (el, type) => window.SplitText ? new SplitText(el, { type, mask: type, linesClass: 'ln', wordsClass: 'w' }) : null;

    const heroSplit = split($('#hero-word .word-in'), 'chars');
    const footSplit = $('#f-word').classList.contains('pt') ? null : split($('#f-word .word-in'), 'chars');
    words.forEach(fit);
    if (window.__particlesRebuild) window.__particlesRebuild();

    intro.to(loader, { yPercent: -100, duration: 1, ease: 'expo.inOut' }, '+=.05')
      .add(() => { loader.remove(); if (lenis) lenis.start(); })
      .from(heroSplit ? heroSplit.chars : '#hero-word', { yPercent: 115, duration: 1.2, ease: 'expo.out', stagger: .045 }, '-=.55')
      .from('.hero-foot > *', { y: 30, opacity: 0, duration: .9, stagger: .08, ease: 'power3.out' }, '-=.9')
      .from('.nav', { y: -20, opacity: 0, duration: .8, ease: 'power3.out' }, '<');

    // слово уходит при прокрутке медленнее страницы
    gsap.to('#hero-word', { y: () => innerHeight * .28, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero-foot', { y: () => innerHeight * .12, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: '30% top', end: 'bottom top', scrub: true } });

    // подвал: буквы поднимаются
    if (footSplit) gsap.from(footSplit.chars, { yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: .04, scrollTrigger: { trigger: '#f-word', start: 'top 92%', toggleActions: 'play none none reverse' } });

    // высказывание проявляется по словам
    const bigSplit = window.SplitText ? new SplitText('#big', { type: 'words', wordsClass: 'w' }) : null;
    if (bigSplit) gsap.to(bigSplit.words, { opacity: 1, ease: 'none', stagger: .1, scrollTrigger: { trigger: '#big', start: 'top 82%', end: 'bottom 40%', scrub: true } });
    else $('#big').classList.add('done');

    // заголовки кейсов и тексты
    $$('.case').forEach(sec => {
      // на узком экране заголовок переносится — режем ещё и на слова, чтобы перенос был между словами, а не внутри
      const t = innerWidth < 900 && window.SplitText ? new SplitText($('.c-title', sec), { type: 'words,chars', mask: 'chars', wordsClass: 'cw' }) : split($('.c-title', sec), 'chars');
      if (t) gsap.from(t.chars, { yPercent: 115, duration: 1, ease: 'expo.out', stagger: .03, scrollTrigger: { trigger: sec, start: 'top 80%', toggleActions: 'play none none reverse' } });
      const p = split($('.c-p p', sec), 'lines');
      if (p) gsap.from(p.lines, { yPercent: 105, duration: 1, ease: 'expo.out', stagger: .08, scrollTrigger: { trigger: $('.c-text', sec), start: 'top 85%', toggleActions: 'play none none reverse' } });
    });

    buildScenes();
    ScrollTrigger.refresh();
  });

  addEventListener('load', () => ScrollTrigger.refresh());
  let rT = 0, rW = innerWidth;
  addEventListener('resize', () => {
    // на сенсорных экранах меняется только высота, когда браузер прячет панель, — пропускаем, иначе сцена прыгает
    if (!FINE && innerWidth === rW) return;
    rW = innerWidth;
    clearTimeout(rT); rT = setTimeout(() => { words.forEach(fit); if (window.__particlesRebuild) window.__particlesRebuild(); ScrollTrigger.refresh(); }, 150);
  });

  function buildScenes() {
    const mm = gsap.matchMedia();

    /* ---------- сцена: капсулы вокруг портрета раскрываются в работы ----------
       Один рендер на две раскладки. Десктоп: капсулы по --cx/--cy/--cw от окна и следуют за мышью.
       Телефон (портретная ориентация): композиция строится от портрета, кадр замерен один раз
       (100lvh / 100svh в px) — панель Safari, появляясь и прячась, не двигает сцену. */
    mm.add('(min-width: 900px) and (min-height: 560px)', () => stageScene(false));
    mm.add('(max-width: 899px) and (orientation: portrait)', () => stageScene(true));

    /* ---------- телефон лёжа и низкие окна: капсула раскрывается в карточку при прокрутке ---------- */
    mm.add('(max-width: 899px) and (orientation: landscape), (min-width: 900px) and (max-height: 559px)', () => {
      $$('.layer').forEach(el => {
        gsap.fromTo(el, { clipPath: 'inset(14% 12% 14% 12% round 999px)' }, { clipPath: 'inset(0% 0% 0% 0% round 22px)', ease: 'none', scrollTrigger: { trigger: el, start: 'top 98%', end: 'top 30%', scrub: true } });
        gsap.fromTo($('.ly-img', el), { scale: 1.35 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 20%', scrub: true } });
      });
      gsap.from('#st-portrait img', { scale: 1.25, ease: 'none', scrollTrigger: { trigger: '#st-portrait', start: 'top bottom', end: 'bottom 40%', scrub: true } });
    });

    function stageScene(MOB) {
      root.classList.add(MOB ? 'fxm' : 'fx');
      const stage = $('#works'), portrait = $('#st-portrait'), pimg = $('img', portrait), dim = $('#st-dim');
      const tags = $$('.tag', stage);
      const L = $$('.layer', stage).map(el => {
        const cs = getComputedStyle(el);
        return { el, img: $('.ly-img', el), ui: $('.ly-ui', el), shade: $('.ly-shade', el), cap: $('.cap[data-for="' + el.dataset.key + '"]', stage),
          cx: parseFloat(cs.getPropertyValue('--cx')), cy: parseFloat(cs.getPropertyValue('--cy')), cw: parseFloat(cs.getPropertyValue('--cw')) };
      });
      const S = { drift: 0, e0: 0, e1: 0, e2: 0, enter: 1 };
      const lay = MOB ? phoneLayout() : deskLayout();

      function render() {
        const vw = lay.W(), vh = lay.H();
        const E = [S.e0, S.e1, S.e2], anyE = Math.max(S.e0, S.e1, S.e2);
        lay.portrait(vh, anyE);
        dim.style.opacity = (.12 * S.drift + .6 * anyE).toFixed(3);
        tags.forEach((t, k) => {
          t.style.transform = lay.tag(k, vh);
          t.style.opacity = clamp(1 - anyE * 3, 0, 1).toFixed(3);
        });
        L.forEach((l, i) => {
          const ee = E[i];
          const r = lay.pill(l, i, vw, vh);
          const R = { x: lerp(r.x, 0, ee), y: lerp(r.y, 0, ee), w: lerp(r.w, vw, ee), h: lerp(r.h, vh, ee) };
          const rad = lerp(r.h / 2, 0, ee) + (lay.back ? lay.back(l, i, E) : 0);
          const cp = 'inset(' + R.y.toFixed(1) + 'px ' + (vw - R.x - R.w).toFixed(1) + 'px ' + (vh - R.y - R.h).toFixed(1) + 'px ' + R.x.toFixed(1) + 'px round ' + rad.toFixed(1) + 'px)';
          if (cp !== l.cp) { l.cp = cp; l.el.style.clipPath = cp; } // маску перерисовываем, только если она изменилась
          lay.image(l, i, r, R, ee, vw, vh);
          const prev = i ? Math.max.apply(null, E.slice(0, i)) : 0;
          const op = Math.max(clamp(1 - prev * 3, 0, 1), clamp(ee * 6, 0, 1)) * lay.alpha(i);
          l.el.style.opacity = op.toFixed(3);
          l.el.style.visibility = op < .01 ? 'hidden' : 'visible';
          const u = clamp((ee - .72) / .28, 0, 1) * (lay.back ? clamp(1 - l.nx * 5, 0, 1) : 1);
          l.ui.style.opacity = u.toFixed(3);
          l.ui.style.transform = 'translateY(' + ((1 - u) * lay.uiY).toFixed(1) + 'px)';
          l.shade.style.opacity = clamp(ee * 1.3, 0, 1).toFixed(3);
          const open = ee > .95;
          if (open !== l.isOpen) { // только при смене — без лишней перестройки стилей каждый кадр
            l.isOpen = open;
            l.el.classList.toggle('open', open);
            if (open) l.el.removeAttribute('data-cursor'); else l.el.setAttribute('data-cursor', 'Открыть');
          }
          if (l.cap) {
            l.cap.style.opacity = (clamp(1 - anyE * 4, 0, 1) * op).toFixed(3);
            l.cap.style.transform = lay.cap(l, i, r);
          }
          if (lay.layer) lay.layer(l, i, r, ee);
        });
      }

      const tl = gsap.timeline({
        defaults: { ease: 'none', lazy: false },
        onUpdate: render,
        scrollTrigger: Object.assign({ trigger: stage, start: 'top top', end: () => '+=' + lay.len(), pin: true, scrub: 1, invalidateOnRefresh: true, onRefresh: () => requestAnimationFrame(render) }, lay.st || {})
      });
      const T = lay.T;
      tl.to(S, { drift: 1, duration: T[0] })
        .to(S, { e0: 1, duration: T[1], ease: 'power2.inOut' }).addLabel('versana').to({}, { duration: T[2] })
        .to(S, { e1: 1, duration: T[1], ease: 'power2.inOut' }).addLabel('winter').to({}, { duration: T[2] })
        .to(S, { e2: 1, duration: T[1], ease: 'power2.inOut' }).addLabel('morpho').to({}, { duration: T[3] });

      // клик по капсуле — прокрутить к её раскрытию
      const onClick = e => {
        const el = e.currentTarget;
        if (el.classList.contains('open') || e.target.closest('button, a')) return;
        const st = tl.scrollTrigger;
        const y = st.start + (st.end - st.start) * (tl.labels[el.dataset.key] / tl.duration());
        if (lenis) lenis.scrollTo(y, { duration: 1.8 }); else scrollTo({ top: y, behavior: 'smooth' });
      };
      L.forEach(l => l.el.addEventListener('click', onClick));
      const off = lay.init ? lay.init(render, tl) : null;
      render();

      return () => {
        root.classList.remove(MOB ? 'fxm' : 'fx');
        if (off) off();
        L.forEach(l => {
          l.el.removeEventListener('click', onClick);
          ['clipPath', 'opacity', 'visibility', 'transform', 'transformOrigin'].forEach(p => { l.el.style[p] = ''; });
          l.img.style.transform = ''; l.ui.style.opacity = ''; l.ui.style.transform = ''; l.shade.style.opacity = '';
          l.el.classList.remove('open'); l.el.removeAttribute('data-cursor'); l.isOpen = undefined; l.cp = '';
          if (l.cap) { l.cap.style.opacity = ''; l.cap.style.transform = ''; }
        });
        portrait.style.transform = ''; dim.style.opacity = '';
        tags.forEach(t => { t.style.transform = ''; t.style.opacity = ''; });
      };

      /* --- десктоп: как было — от размеров окна, с параллаксом мыши --- */
      function deskLayout() {
        const DEPTH = [26, -20, 32], DRIFT = [-.14, -.05, -.22];
        let mx = 0, my = 0, sx = 0, sy = 0;
        return {
          W: () => innerWidth, H: () => innerHeight, len: () => innerHeight * 5.2, T: [1, 1.7, .8, .7], uiY: 50, alpha: () => 1,
          portrait(vh) { portrait.style.transform = 'translate(-50%,-50%) translate(' + (-sx * 8).toFixed(1) + 'px,' + (-sy * 8 - S.drift * vh * .03).toFixed(1) + 'px) scale(' + (1 - .07 * S.drift).toFixed(4) + ')'; },
          tag: (k, vh) => 'translate(' + (sx * (14 + k * 8)).toFixed(1) + 'px,' + (sy * (14 + k * 8) - S.drift * vh * (.1 + .06 * k)).toFixed(1) + 'px)',
          pill(l, i, vw, vh) { const w = l.cw * vw, h = w * .52; return { x: l.cx * vw - w / 2 + sx * DEPTH[i], y: l.cy * vh - h / 2 + DRIFT[i] * S.drift * vh + sy * DEPTH[i], w, h }; },
          image(l, i, r, R, ee, vw, vh) {
            const s = lerp(Math.max(r.w / vw, r.h / vh) * 1.1, 1, ee);
            l.img.style.transform = 'translate(' + (R.x + R.w / 2 - vw / 2).toFixed(1) + 'px,' + (R.y + R.h / 2 - vh / 2).toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
          },
          cap: (l, i, r) => 'translate(' + (r.x + 18).toFixed(1) + 'px,' + (r.y + r.h + 14).toFixed(1) + 'px)',
          init(render) {
            // капсулы и теги слегка следуют за мышью
            const onMove = e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; };
            addEventListener('pointermove', onMove);
            const tick = () => {
              const nx = sx + (mx - sx) * .06, ny = sy + (my - sy) * .06;
              if (Math.abs(nx - sx) > .0005 || Math.abs(ny - sy) > .0005) { sx = nx; sy = ny; if (Math.max(S.e0, S.e1, S.e2) < 1) render(); }
            };
            gsap.ticker.add(tick);
            addEventListener('resize', render);
            // капсулы влетают при первом появлении сцены
            gsap.from(L.map(l => l.img), { opacity: 0, duration: 1.2, ease: 'power2.out', stagger: .12, scrollTrigger: { trigger: stage, start: 'top 75%' } });
            return () => { removeEventListener('pointermove', onMove); removeEventListener('resize', render); gsap.ticker.remove(tick); };
          }
        };
      }

      /* --- телефон: портрет в центре кадра, капсулы-«стикеры» на его краях --- */
      function phoneLayout() {
        // центр капсулы: x — доля ширины кадра, y — доля высоты портрета от его верха;
        // rot — наклон стикера, dep — насколько ниже капсула на входе (параллакс), dr — дрейф вверх в начале сцены
        // ct — сколько срезать сверху мобильного скриншота (доля высоты): его собственная шапка уходит из кадра,
        // крупное слово сайта встаёт сразу под нашей навигацией, остальной запас уходит вниз — под тень с текстом
        const MP = [
          { x: .27, y: .1, rot: -6, dep: .1, dr: 0, ct: .07 },
          { x: .73, y: .54, rot: 5, dep: .22, dr: -.03, ct: .082 },
          { x: .31, y: .9, rot: -4, dep: .34, dr: -.07 }];
        const MT = [{ x: .63, y: -.085, dep: -.075 }, { x: .7, y: .79, dep: .14 }, { x: .035, y: .66, dep: .06 }];
        const PA = 1200 / 1607;
        const G = { W: 0, H: 0, Hs: 0 };
        const P = L.map(() => ({ v: 1 }));
        const head = $('.st-head', stage);
        const pz = gsap.quickSetter(pimg, 'scale');
        let vis = true, anyE = 0;

        const probe = v => {
          const d = document.createElement('div');
          d.style.cssText = 'position:absolute;left:0;top:0;width:1px;visibility:hidden;pointer-events:none;height:' + v;
          document.body.appendChild(d);
          const h = d.offsetHeight; d.remove(); return h;
        };
        const nat = (img, w, h) => (img && img.naturalWidth ? [img.naturalWidth, img.naturalHeight] : [w, h]);
        function size(img, nw, nh) { // базовый размер = «cover» всего кадра; дальше только уменьшаем — картинка остаётся чёткой
          const s = Math.max(G.W / nw, G.H / nh), bw = Math.round(nw * s), bh = Math.round(nh * s);
          img.style.width = bw + 'px'; img.style.height = bh + 'px';
          return [bw, bh];
        }
        function measure() {
          const sup = !!(window.CSS && CSS.supports && CSS.supports('height', '100svh'));
          const W = document.documentElement.clientWidth || innerWidth;
          const H = (sup && probe('100lvh')) || innerHeight;
          const Hs = Math.min(H, (sup && probe('100svh')) || innerHeight);
          const ph = Math.round(Math.min(Hs * .6, W * .8 / PA)), pw = Math.round(ph * PA);
          const pcy = Math.round(Math.min(Math.max(Hs * .52, 150 + ph / 2), Hs - 70 - ph / 2));
          const wc = Math.round(Math.min(W * .5, pw * .74)), hc = Math.round(wc * .5);
          Object.assign(G, { W, H, Hs, ph, pw, px: Math.round((W - pw) / 2), py: pcy - ph / 2, wc, hc });
          stage.style.setProperty('--m-h', H + 'px');
          stage.style.setProperty('--m-gap', Math.max(0, H - Hs) + 'px');
          portrait.style.width = pw + 'px'; portrait.style.height = ph + 'px';
          L.forEach(l => {
            const dimensions = l.img instanceof HTMLImageElement
              ? nat(l.img, +l.img.getAttribute('width') || 16, +l.img.getAttribute('height') || 9)
              : [G.W, G.H];
            [l.bw, l.bh] = size(l.img, ...dimensions);
            if (l.m) [l.mbw, l.mbh] = size(l.m, ...nat(l.m, 540, 1169));
            if (l.cap) { l.capW = l.cap.offsetWidth || 120; l.capH = l.cap.offsetHeight || 34; }
          });
          // высота блока с текстом и кнопками — под ним почти непрозрачная тень, текст скриншота не просвечивает
          stage.style.setProperty('--m-ui', Math.max.apply(null, L.map(l => l.ui.offsetHeight || 0).concat(200)) + 'px');
        }
        function cover(img, bw, bh, R, z, fy) {
          const s = Math.max(R.w / bw, R.h / bh) * z;
          const oy = (bh * s - R.h) / 2 * fy;
          img.style.transform = 'translate3d(' + (R.x + R.w / 2 - bw / 2).toFixed(1) + 'px,' + (R.y + R.h / 2 - bh / 2 - oy).toFixed(1) + 'px,0) scale(' + s.toFixed(4) + ')';
        }
        // лёгкое «дыхание» капсул: только transform слоя, clip-path не трогаем — дёшево для телефона
        const fl = (i, t) => Math.sin(t * (1.1 + i * .23) + i * 2.1) * 4.5 + Math.sin(t * .57 + i * 1.3) * 2.5;
        function layerTf(l, i) {
          const k = 1 - l.ee;
          if (k < .002) {
            // раскрытая работа отступает назад, когда поверх раскрывается следующая — как стопка карточек
            if (l.nx > .001) { l.el.style.transformOrigin = '50% 30%'; l.el.style.transform = 'translate3d(0,' + (-l.nx * 18).toFixed(1) + 'px,0) scale(' + (1 - .075 * l.nx).toFixed(4) + ')'; l.tf = 1; }
            else if (l.tf) { l.el.style.transform = ''; l.el.style.transformOrigin = ''; l.tf = 0; }
            return 0;
          }
          const t = gsap.ticker.time, f = fl(i, t) * k * (1 - anyE);
          const rot = (MP[i].rot * (1 + .8 * (1 - S.enter)) + Math.sin(t * .8 + i * 1.7) * .6) * k;
          l.el.style.transformOrigin = l.ox.toFixed(1) + 'px ' + l.oy.toFixed(1) + 'px';
          l.el.style.transform = 'translate3d(0,' + f.toFixed(2) + 'px,0) rotate(' + rot.toFixed(3) + 'deg)';
          l.tf = 1;
          return f;
        }
        L.forEach(l => {
          if (!l.el.dataset.m) return;
          const m = document.createElement('img');
          m.className = 'ly-m'; m.alt = ''; m.decoding = 'async'; m.setAttribute('aria-hidden', 'true');
          m.src = l.el.dataset.m;
          l.img.after(m); l.m = m;
        });
        measure();

        return {
          W: () => G.W, H: () => G.H, len: () => G.H * 3.6, T: [.8, 1.4, .6, .5], uiY: 34,
          st: { anticipatePin: 1 },
          alpha: i => clamp(P[i].v * 2.5, 0, 1),
          back(l, i, E) { l.nx = i < E.length - 1 ? Math.max.apply(null, E.slice(i + 1)) : 0; return l.nx * 30; },
          portrait(vh, a) {
            anyE = a;
            if (head) head.style.transform = 'translate3d(0,' + (-(1 - S.enter) * 46).toFixed(1) + 'px,0)';
            const sc = (.9 + .1 * S.enter) * (1 - .05 * S.drift);
            // на первом экране портрет стоит выше и «оседает» медленнее страницы — под словом нет пустой полосы
            portrait.style.transform = 'translate3d(' + G.px + 'px,' + (G.py - S.drift * G.Hs * .025 - (1 - S.enter) * G.Hs * .1).toFixed(1) + 'px,0) scale(' + sc.toFixed(4) + ')';
            pz(1 + .18 * (1 - S.enter)); // reveal.js читает этот масштаб и повторяет его в шейдере
          },
          tag(k) {
            const m = MT[k];
            return 'translate3d(' + (m.x * G.W).toFixed(1) + 'px,' + (G.py + m.y * G.ph - S.drift * G.Hs * (.03 + .03 * k) + (1 - S.enter) * G.Hs * m.dep).toFixed(1) + 'px,0)';
          },
          pill(l, i) {
            const m = MP[i], p = P[i].v, s = .5 + .5 * p;
            const w0 = G.wc, h0 = G.hc, w = w0 * s, h = h0 * s;
            const x0 = clamp(m.x * G.W - w0 / 2, 12, G.W - 12 - w0);
            const y0 = G.py + m.y * G.ph - h0 / 2 + m.dr * S.drift * G.Hs + (1 - S.enter) * m.dep * G.Hs + (1 - p) * 40;
            return { x: x0 + (w0 - w) / 2, y: y0 + (h0 - h) / 2, w, h };
          },
          image(l, i, r, R, ee) {
            const z = 1 + .08 * (1 - ee);
            cover(l.img, l.bw, l.bh, R, z, 0);
            if (!l.m) return;
            // в капсуле — десктопный первый экран, на весь экран телефона — мобильная версия сайта
            const mo = clamp((ee - .06) / .24, 0, 1), me = mo * mo * (3 - 2 * mo);
            l.m.style.opacity = me.toFixed(3);
            l.m.style.visibility = me > .001 ? 'visible' : 'hidden';
            if (me > .001) {
              const sm = Math.max(R.w / l.mbw, R.h / l.mbh) * z, over = l.mbh * sm - R.h;
              cover(l.m, l.mbw, l.mbh, R, z, over > .5 ? (2 * Math.min(over, MP[i].ct * l.mbh * sm) - over) / over : 0);
            }
            l.img.style.visibility = me > .999 ? 'hidden' : 'visible';
          },
          cap(l, i, r) {
            l.capx = r.x + (i === 1 ? r.w - l.capW - 14 : 16);
            l.capy = i === 0 ? r.y - l.capH - 8 : r.y + r.h + 9;
            return 'translate3d(' + l.capx.toFixed(1) + 'px,' + l.capy.toFixed(1) + 'px,0)';
          },
          layer(l, i, r, ee) {
            l.ee = ee; l.ox = r.x + r.w / 2; l.oy = r.y + r.h / 2;
            const f = layerTf(l, i);
            if (l.cap && f) l.cap.style.transform = 'translate3d(' + l.capx.toFixed(1) + 'px,' + (l.capy + f).toFixed(1) + 'px,0)';
          },
          init(render, tl) {
            // вход: пока сцена поднимается из-под первого экрана, капсулы и теги догоняют портрет
            S.enter = 0;
            const enter = gsap.to(S, { enter: 1, ease: 'none', onUpdate: render, scrollTrigger: { trigger: stage, start: 0, end: 'top top', scrub: .5, invalidateOnRefresh: true } });
            // после заставки капсулы «выстреливают» по очереди
            if (loader && loader.isConnected) {
              P.forEach(p => { p.v = 0; });
              const go = () => { if (loader.isConnected) { gsap.delayedCall(.1, go); return; } gsap.to(P, { v: 1, duration: 1.1, ease: 'back.out(1.7)', stagger: .13, delay: .45, onUpdate: render }); };
              go();
            }
            const io = new IntersectionObserver(es => { vis = es[es.length - 1].isIntersecting; }, { rootMargin: '80px' });
            io.observe(stage);
            const tick = () => {
              if (!vis || anyE > .999) return;
              L.forEach((l, i) => { if (l.ee === undefined) return; const f = layerTf(l, i); if (l.cap && l.capx !== undefined) l.cap.style.transform = 'translate3d(' + l.capx.toFixed(1) + 'px,' + (l.capy + f).toFixed(1) + 'px,0)'; });
            };
            gsap.ticker.add(tick);
            // ширина поменялась (не панель браузера) — перемерить кадр
            const onRI = () => { if ((document.documentElement.clientWidth || innerWidth) !== G.W) measure(); };
            ScrollTrigger.addEventListener('refreshInit', onRI);
            const onLoad = () => { measure(); render(); };
            L.forEach(l => { [l.img, l.m].forEach(im => { if (im && !im.complete) im.addEventListener('load', onLoad, { once: true }); }); });
            return () => {
              gsap.ticker.remove(tick); io.disconnect(); enter.scrollTrigger && enter.scrollTrigger.kill(); enter.kill();
              ScrollTrigger.removeEventListener('refreshInit', onRI);
              L.forEach(l => { if (l.m) l.m.remove(); l.m = null; l.img.style.width = ''; l.img.style.height = ''; l.img.style.visibility = ''; l.ee = undefined; l.capx = undefined; });
              ['--m-h', '--m-gap', '--m-ui'].forEach(v => stage.style.removeProperty(v));
              portrait.style.width = ''; portrait.style.height = '';
              if (head) head.style.transform = '';
              gsap.set(pimg, { clearProps: 'transform' });
            };
          }
        };
      }
    }

    /* ---------- кейсы: параллакс и сайт, который листается сам ---------- */
    $$('.case').forEach(sec => {
      const media = $('.c-media', sec), bg = $('.c-bg', sec), win = $('.win', sec), strip = $('.win-strip', sec), view = $('.win-view', sec);
      gsap.fromTo(bg, { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: media, start: 'top bottom', end: 'bottom top', scrub: true } });
      // 3D → 2D: кейс начинается как полноэкранный кадр (продолжение капсулы) и сжимается в окно браузера
      const cover = () => Math.max(media.clientWidth / win.offsetWidth, media.clientHeight / win.offsetHeight) * 1.08;
      gsap.timeline({ scrollTrigger: { trigger: media, start: 'top 85%', end: 'center 55%', scrub: 1, invalidateOnRefresh: true } })
        .fromTo(win, { scale: cover, borderRadius: 0 }, { scale: 1, borderRadius: 12, ease: 'power2.inOut' }, 0)
        .fromTo($('.win-bar', sec), { yPercent: -100, opacity: 0 }, { yPercent: 0, opacity: 1, ease: 'power2.out' }, .45)
        .fromTo($('.c-label', sec), { opacity: 0, y: 24 }, { opacity: 1, y: 0, ease: 'power2.out' }, .55);
      // 2D → 3D на выходе: окно ложится «на стол»
      gsap.to(win, { rotationX: 16, y: -40, transformPerspective: 1400, transformOrigin: '50% 100%', ease: 'none', scrollTrigger: { trigger: media, start: 'bottom 75%', end: 'bottom top', scrub: true } });
      gsap.to(strip, { y: () => -Math.max(0, strip.offsetHeight - view.clientHeight), ease: 'none', scrollTrigger: { trigger: media, start: 'top 65%', end: 'bottom 5%', scrub: 1, invalidateOnRefresh: true } });
      if (!strip.complete) strip.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
      gsap.fromTo($('.ph1', sec), { y: 90 }, { y: -60, ease: 'none', scrollTrigger: { trigger: $('.c-phones', sec), start: 'top bottom', end: 'bottom top', scrub: true } });
      gsap.fromTo($('.ph2', sec), { y: 200 }, { y: -140, ease: 'none', scrollTrigger: { trigger: $('.c-phones', sec), start: 'top bottom', end: 'bottom top', scrub: true } });
      $$('.c-shot:not(.morpho-screen) img, .c-wide:not(.morpho-screen) img', sec).forEach(img => {
        gsap.fromTo(img, { yPercent: -7, scale: 1.08 }, { yPercent: 7, scale: 1, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
    });

    /* ---------- кейсы на телефоне: телефоны выезжают с боков, блоки раскрываются из капсулы ---------- */
    mm.add('(max-width: 899px)', () => {
      const boxes = [];
      $$('.case').forEach(sec => {
        const ph = $('.c-phones', sec);
        if (ph) gsap.timeline({ scrollTrigger: { trigger: ph, start: 'top 95%', end: 'center 52%', scrub: .8 } })
          .fromTo($('.ph1', sec), { xPercent: -75, rotation: -16 }, { xPercent: 0, rotation: -4, ease: 'power2.out' }, 0)
          .fromTo($('.ph2', sec), { xPercent: 75, rotation: 16 }, { xPercent: 0, rotation: 5, ease: 'power2.out' }, .08);
        [ph, $('.c-shot', sec), $('.c-wide', sec)].forEach(box => {
          if (!box) return;
          boxes.push(box);
          // раскрытие из капсулы — один раз, CSS-переходом (без покадровой перерисовки маски во время прокрутки)
          box.style.setProperty('--rr0', (Math.min(box.clientWidth, box.clientHeight) * .5).toFixed(0) + 'px');
          box.classList.add('m-rv');
          ScrollTrigger.create({ trigger: box, start: 'top 90%', once: true, onEnter: () => {
            box.classList.add('in');
            setTimeout(() => box.classList.add('done'), 1300);
          } });
        });
      });
      return () => boxes.forEach(b => { b.classList.remove('m-rv', 'in', 'done'); b.style.removeProperty('--rr0'); });
    });

    /* ---------- стена экранов ---------- */
    $$('.wc').forEach(col => {
      const sp = parseFloat(col.dataset.speed) || 1;
      gsap.fromTo(col, { yPercent: -10 * sp }, { yPercent: 10 * sp, ease: 'none', scrollTrigger: { trigger: '.wall', start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* ---------- бегущая строка: быстрее от скорости прокрутки ---------- */
    const mq = $('#marq');
    let pos = 0, dir = -1, skew = 0;
    const skewTo = gsap.quickSetter(mq, 'skewX', 'deg');
    gsap.ticker.add(() => {
      const v = lenis ? lenis.velocity : 0;
      if (v) dir = v > 0 ? -1 : 1;
      pos += dir * (.035 + Math.min(Math.abs(v), 60) * .012);
      if (pos <= -50) pos += 50; if (pos > 0) pos -= 50;
      mq.style.transform = 'translate3d(' + pos.toFixed(3) + '%,0,0)';
      skew += (clamp(-v * .25, -10, 10) - skew) * .1;
      skewTo(skew);
    });
  }
})();
