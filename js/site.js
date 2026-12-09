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
      const t = split($('.c-title', sec), 'chars');
      if (t) gsap.from(t.chars, { yPercent: 115, duration: 1, ease: 'expo.out', stagger: .03, scrollTrigger: { trigger: sec, start: 'top 80%', toggleActions: 'play none none reverse' } });
      const p = split($('.c-p p', sec), 'lines');
      if (p) gsap.from(p.lines, { yPercent: 105, duration: 1, ease: 'expo.out', stagger: .08, scrollTrigger: { trigger: $('.c-text', sec), start: 'top 85%', toggleActions: 'play none none reverse' } });
    });

    buildScenes();
    ScrollTrigger.refresh();
  });

  addEventListener('load', () => ScrollTrigger.refresh());
  let rT = 0;
  addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { words.forEach(fit); if (window.__particlesRebuild) window.__particlesRebuild(); ScrollTrigger.refresh(); }, 150); });

  function buildScenes() {
    const mm = gsap.matchMedia();

    /* ---------- сцена: капсулы вокруг портрета раскрываются в работы (десктоп) ---------- */
    mm.add('(min-width: 900px) and (min-height: 560px)', () => {
      root.classList.add('fx');
      const stage = $('#works'), portrait = $('#st-portrait'), dim = $('#st-dim');
      const tags = $$('.tag', stage);
      const L = $$('.layer', stage).map(el => {
        const cs = getComputedStyle(el);
        return { el, img: $('.ly-img', el), ui: $('.ly-ui', el), shade: $('.ly-shade', el), cap: $('.cap[data-for="' + el.dataset.key + '"]', stage),
          cx: parseFloat(cs.getPropertyValue('--cx')), cy: parseFloat(cs.getPropertyValue('--cy')), cw: parseFloat(cs.getPropertyValue('--cw')) };
      });
      const S = { drift: 0, e0: 0, e1: 0, e2: 0 };
      const DEPTH = [26, -20, 32], DRIFT = [-.14, -.05, -.22];
      let mx = 0, my = 0, sx = 0, sy = 0;

      function render() {
        const vw = innerWidth, vh = innerHeight;
        const E = [S.e0, S.e1, S.e2], anyE = Math.max(S.e0, S.e1, S.e2);
        portrait.style.transform = 'translate(-50%,-50%) translate(' + (-sx * 8).toFixed(1) + 'px,' + (-sy * 8 - S.drift * vh * .03).toFixed(1) + 'px) scale(' + (1 - .07 * S.drift).toFixed(4) + ')';
        dim.style.opacity = (.12 * S.drift + .6 * anyE).toFixed(3);
        tags.forEach((t, k) => {
          t.style.transform = 'translate(' + (sx * (14 + k * 8)).toFixed(1) + 'px,' + (sy * (14 + k * 8) - S.drift * vh * (.1 + .06 * k)).toFixed(1) + 'px)';
          t.style.opacity = clamp(1 - anyE * 3, 0, 1).toFixed(3);
        });
        L.forEach((l, i) => {
          const ee = E[i];
          const w = l.cw * vw, h = w * .52;
          const r = { x: l.cx * vw - w / 2 + sx * DEPTH[i], y: l.cy * vh - h / 2 + DRIFT[i] * S.drift * vh + sy * DEPTH[i], w, h };
          const R = { x: lerp(r.x, 0, ee), y: lerp(r.y, 0, ee), w: lerp(r.w, vw, ee), h: lerp(r.h, vh, ee) };
          const rad = lerp(r.h / 2, 0, ee);
          l.el.style.clipPath = 'inset(' + R.y.toFixed(1) + 'px ' + (vw - R.x - R.w).toFixed(1) + 'px ' + (vh - R.y - R.h).toFixed(1) + 'px ' + R.x.toFixed(1) + 'px round ' + rad.toFixed(1) + 'px)';
          const s = lerp(Math.max(r.w / vw, r.h / vh) * 1.1, 1, ee);
          l.img.style.transform = 'translate(' + (R.x + R.w / 2 - vw / 2).toFixed(1) + 'px,' + (R.y + R.h / 2 - vh / 2).toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
          const prev = i ? Math.max.apply(null, E.slice(0, i)) : 0;
          const op = Math.max(clamp(1 - prev * 3, 0, 1), clamp(ee * 6, 0, 1));
          l.el.style.opacity = op.toFixed(3);
          l.el.style.visibility = op < .01 ? 'hidden' : 'visible';
          const u = clamp((ee - .72) / .28, 0, 1);
          l.ui.style.opacity = u.toFixed(3);
          l.ui.style.transform = 'translateY(' + ((1 - u) * 50).toFixed(1) + 'px)';
          l.shade.style.opacity = clamp(ee * 1.3, 0, 1).toFixed(3);
          const open = ee > .95;
          l.el.classList.toggle('open', open);
          if (open) l.el.removeAttribute('data-cursor'); else l.el.setAttribute('data-cursor', 'Открыть');
          if (l.cap) {
            l.cap.style.opacity = (clamp(1 - anyE * 4, 0, 1) * op).toFixed(3);
            l.cap.style.transform = 'translate(' + (r.x + 18).toFixed(1) + 'px,' + (r.y + r.h + 14).toFixed(1) + 'px)';
          }
        });
      }

      const tl = gsap.timeline({
        defaults: { ease: 'none', lazy: false },
        onUpdate: render,
        scrollTrigger: { trigger: stage, start: 'top top', end: () => '+=' + innerHeight * 5.2, pin: true, scrub: 1, invalidateOnRefresh: true, onRefresh: () => requestAnimationFrame(render) }
      });
      tl.to(S, { drift: 1, duration: 1 })
        .to(S, { e0: 1, duration: 1.7, ease: 'power2.inOut' }).addLabel('versana').to({}, { duration: .8 })
        .to(S, { e1: 1, duration: 1.7, ease: 'power2.inOut' }).addLabel('winter').to({}, { duration: .8 })
        .to(S, { e2: 1, duration: 1.7, ease: 'power2.inOut' }).addLabel('morpho').to({}, { duration: .7 });

      // клик по капсуле — прокрутить к её раскрытию
      const onClick = e => {
        const el = e.currentTarget;
        if (el.classList.contains('open') || e.target.closest('button, a')) return;
        const st = tl.scrollTrigger;
        const y = st.start + (st.end - st.start) * (tl.labels[el.dataset.key] / tl.duration());
        if (lenis) lenis.scrollTo(y, { duration: 1.8 }); else scrollTo({ top: y, behavior: 'smooth' });
      };
      L.forEach(l => l.el.addEventListener('click', onClick));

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
      render();

      return () => {
        root.classList.remove('fx');
        removeEventListener('pointermove', onMove);
        removeEventListener('resize', render);
        gsap.ticker.remove(tick);
        L.forEach(l => {
          l.el.removeEventListener('click', onClick);
          ['clipPath', 'opacity', 'visibility'].forEach(p => { l.el.style[p] = ''; });
          l.img.style.transform = ''; l.ui.style.opacity = ''; l.ui.style.transform = ''; l.shade.style.opacity = '';
          l.el.classList.remove('open'); l.el.removeAttribute('data-cursor');
          if (l.cap) { l.cap.style.opacity = ''; l.cap.style.transform = ''; }
        });
        portrait.style.transform = ''; dim.style.opacity = '';
        tags.forEach(t => { t.style.transform = ''; t.style.opacity = ''; });
      };
    });

    /* ---------- телефон: капсула раскрывается в карточку при прокрутке ---------- */
    mm.add('(max-width: 899px), (max-height: 559px)', () => {
      $$('.layer').forEach(el => {
        gsap.fromTo(el, { clipPath: 'inset(14% 12% 14% 12% round 999px)' }, { clipPath: 'inset(0% 0% 0% 0% round 22px)', ease: 'none', scrollTrigger: { trigger: el, start: 'top 98%', end: 'top 30%', scrub: true } });
        gsap.fromTo($('.ly-img', el), { scale: 1.35 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 20%', scrub: true } });
      });
      gsap.from('#st-portrait img', { scale: 1.25, ease: 'none', scrollTrigger: { trigger: '#st-portrait', start: 'top bottom', end: 'bottom 40%', scrub: true } });
    });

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
