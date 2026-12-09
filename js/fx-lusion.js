/* Lusion-эффекты:
   1) «жидкие» изображения кейсов: WebGL-слой с текучим следом курсора (преломление + RGB-дисперсия),
      изгибом от скорости прокрутки и волновым проявлением при появлении;
   2) строки заголовков встают в 3D (rotateX) из-под маски;
   3) «перебор символов» в подписях и ссылках (при появлении и при наведении). */
(() => {
  if (window.__lusion) return;
  const root = document.documentElement;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (RM) return;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const G = () => !!(window.gsap && window.ScrollTrigger);
  const api = { gl: false, items: 0, text: 0, scr: 0 };
  // debug: для проверки можно зафиксировать прогресс проявления и скорость — __lusion.debug = { rev: .4, vel: .8, hold: true }
  window.__lusion = { state: () => ({ ...api }), debug: null };

  /* ===================== 1. Жидкие изображения (WebGL) ===================== */
  const GL_TARGETS = '.c-shot:not(.morpho-screen) > img, .c-wide:not(.morpho-screen) > img';

  function initGL() {
    if (!FINE || innerWidth < 900) return;
    const imgs = $$(GL_TARGETS);
    if (!imgs.length) return;
    const cv = document.createElement('canvas');
    cv.className = 'lx-gl';
    cv.setAttribute('aria-hidden', 'true');
    let gl = null;
    try { gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch (e) { gl = null; }
    if (!gl) return;

    const VS_Q = 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
    // сетка по прямоугольнику DOM-элемента (px, начало сверху слева); от скорости прокрутки
    // полотно гнётся: середина отстаёт, ведущий край сужается — как у Lusion на карточке шоурила
    const VS_R = `attribute vec2 p;uniform vec4 rect;uniform vec2 res;uniform float vel;varying vec2 v,sp;
void main(){v=p;vec2 c=rect.xy+rect.zw*.5;vec2 px=rect.xy+p*rect.zw;
  px.y+=vel*sin(p.x*3.14159)*min(rect.w,res.y)*.065;
  px.x=c.x+(px.x-c.x)*(1.-vel*(p.y-.5)*.075);
  sp=px;vec2 q=px/res*2.-1.;gl_Position=vec4(q.x,-q.y,0.,1.);}`;
    // след курсора: RG — скорость (0.5 = 0), B — сила. Адвекция + затухание + мазок по отрезку движения.
    const FS_SIM = `precision highp float;
uniform sampler2D prev;uniform vec2 m,pm,vel;uniform float asp,r,on,dv,dk;varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.);return length(pa-ba*h);}
void main(){
  vec4 s=texture2D(prev,v);
  vec2 f=s.rg*2.-1.;
  vec4 a=texture2D(prev,v-f*.006);
  vec2 fv=(a.rg*2.-1.)*dv;float k=a.b*dk-.003;
  vec2 q=v,A=m,B=pm;q.x*=asp;A.x*=asp;B.x*=asp;
  float d=smoothstep(r,0.,seg(q,B,A))*on;
  fv=mix(fv,clamp(vel,-1.,1.),d*.85);
  k=max(k,d*clamp(length(vel)*2.2,0.,1.));
  gl_FragColor=vec4(fv*.5+.5,clamp(k,0.,1.),1.);
}`;
    const FS_IMG = `precision highp float;
uniform sampler2D tex,flow;uniform vec2 res,tsz,mouse;uniform vec4 rect,box;uniform float vel,rev,time,hov,seed;varying vec2 v,sp;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec2 cover(vec2 px){vec2 q=(px-box.xy)/box.zw;float ba=box.z/box.w,ta=tsz.x/tsz.y;
  if(ta>ba)q.x=(q.x-.5)*ba/ta+.5;else q.y=(q.y-.5)*ta/ba+.5;return q;}
void main(){
  vec2 px=rect.xy+v*rect.zw;
  vec2 s=sp/res;s.y=1.-s.y;
  vec4 fl=texture2D(flow,s);
  vec2 f=(fl.rg*2.-1.)*fl.b;f.y=-f.y;
  float fs=length(f);
  /* проявление: волнистая кромка снизу вверх */
  float ir=1.-rev;
  float e=(n(vec2(v.x*3.+seed,time*.35))*.22+sin(v.x*7.+time*1.6+seed)*.035)*ir;
  float t=rev*1.35-.12,y=1.-v.y;
  float m=1.-smoothstep(t-.006,t+.006,y+e);
  float edge=exp(-pow((y+e-t)*8.,2.))*ir;
  vec2 c=rect.xy+rect.zw*.5;
  vec2 q=px;
  /* лупа под курсором */
  vec2 dm=(sp-mouse)/max(rect.z,rect.w);
  float lens=exp(-dot(dm,dm)*12.)*hov;
  q-=(sp-mouse)*lens*.14;
  q=c+(q-c)*(1.-hov*.035);
  /* масштаб при проявлении + рябь у кромки */
  q=c+(q-c)*(1.-ir*ir*.25);
  q.x+=edge*sin(v.y*38.+time*4.)*16.;
  q.y-=edge*30.;
  /* жидкий след курсора: преломление */
  q-=f*res*.038;
  vec2 dir=normalize(f+vec2(0.,vel*.6)+1e-5);
  float spl=(fs*30.+abs(vel)*5.+edge*10.)/max(box.z,1.);
  vec2 uv=cover(q);
  vec2 o=dir*spl*vec2(1.,box.z/box.w);
  float r=texture2D(tex,uv+o).r;
  vec4 g=texture2D(tex,uv);
  float b=texture2D(tex,uv-o).b;
  vec3 col=vec3(r,g.g,b);
  /* радужный отблеск в следе */
  col+=fs*.5*vec3(.4+.4*sin(time*1.1+fl.r*7.),.22+.2*sin(time*.7+fl.b*5.),.55+.4*cos(time*1.3+fl.g*7.))*smoothstep(.04,.5,fs);
  col+=edge*.06;
  /* сглаживание края, когда полотно изогнуто */
  float dE=min(min(v.x,1.-v.x)*rect.z,min(v.y,1.-v.y)*rect.w);
  m*=mix(1.,smoothstep(0.,1.2,dE),clamp(abs(vel)*30.,0.,1.));
  gl_FragColor=vec4(col*m,m);
}`;

    function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    function prog(vs, fs) {
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }
    let SIM, IMG;
    try { SIM = prog(VS_Q, FS_SIM); IMG = prog(VS_R, FS_IMG); } catch (e) { return; }

    // полноэкранный квад для симуляции и сетка 32×32 для изображений
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const GN = 32, gv = [], gi = [];
    for (let y = 0; y <= GN; y++) for (let x = 0; x <= GN; x++) gv.push(x / GN, y / GN);
    for (let y = 0; y < GN; y++) for (let x = 0; x < GN; x++) { const a = y * (GN + 1) + x, b = a + 1, c = a + GN + 1, d = c + 1; gi.push(a, b, c, b, d, c); }
    const grid = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, grid);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(gv), gl.STATIC_DRAW);
    const gidx = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gidx);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(gi), gl.STATIC_DRAW);
    const GCOUNT = gi.length;
    gl.enableVertexAttribArray(0);
    const useBuf = b => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };

    function mkTex() {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    // поле следа низкого разрешения (пинг-понг)
    const FW = 192, FH = 120;
    const fb = [0, 1].map(() => {
      const t = mkTex();
      const init = new Uint8Array(FW * FH * 4);
      for (let i = 0; i < init.length; i += 4) { init[i] = 128; init[i + 1] = 128; init[i + 2] = 0; init[i + 3] = 255; }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, FW, FH, 0, gl.RGBA, gl.UNSIGNED_BYTE, init);
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f };
    });
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    let cur = 0;

    document.body.appendChild(cv);
    root.classList.add('lx-has-gl');
    api.gl = true;

    // уменьшаем картинку до нужного размера: чище, чем минификация без мип-карт
    function upload(it) {
      const img = it.img, cw = it.box.clientWidth || 800;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      // ширина, в которой картинка реально показана (object-fit: cover + запас на параллакс-масштаб)
      const bw = img.offsetWidth || cw, bh = img.offsetHeight || cw;
      const shown = Math.max(bw, bh * img.naturalWidth / img.naturalHeight) * 1.1;
      const tw = Math.min(img.naturalWidth, Math.round(shown * dpr), gl.getParameter(gl.MAX_TEXTURE_SIZE));
      const th = Math.round(tw * img.naturalHeight / img.naturalWidth);
      let src = img;
      if (tw < img.naturalWidth) {
        const c = document.createElement('canvas'); c.width = tw; c.height = th;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
        x.drawImage(img, 0, 0, tw, th); src = c;
      }
      it.tex = mkTex();
      try {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
      } catch (e) { gl.deleteTexture(it.tex); it.tex = null; it.bad = true; return; }
      it.tw = tw; it.th = th; it.uw = cw;
      it.box.classList.add('lx-on');
    }

    const items = imgs.map((img, i) => ({ img, box: img.parentElement, tex: null, rev: 0, rs: 0, hov: 0, hin: false, seed: i * 3.7 + 1.3, bad: false }));
    api.items = items.length;
    items.forEach(it => {
      it.box.addEventListener('pointerenter', () => { it.hin = true; });
      it.box.addEventListener('pointerleave', () => { it.hin = false; });
    });

    let W = 0, H = 0, dpr = 1;
    function resize() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = root.clientWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    resize();
    addEventListener('resize', resize);

    let mx = -1e4, my = -1e4, lmx = -1e4, lmy = -1e4, moved = false;
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; moved = true; }, { passive: true });
    let svel = 0, lost = false, t0 = performance.now(), idle = 0, last = 0, drawn = true;
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; items.forEach(it => it.box.classList.remove('lx-on')); cv.style.display = 'none'; });

    function frame() {
      if (lost || document.hidden) return;
      const now = performance.now(), time = (now - t0) / 1000;
      const dt = clamp((now - (last || now - 16.7)) / 16.67, .25, 4); last = now;
      const L = window.__lenis;
      const lv = L && typeof L.velocity === 'number' ? L.velocity : 0;
      svel += (clamp(lv / 45, -1, 1) - svel) * (1 - Math.pow(.9, dt));
      if (Math.abs(svel) < 1e-4) svel = 0;
      const dbg = window.__lusion.debug;
      const vel = dbg && dbg.vel != null ? dbg.vel : svel;
      if (root.clientWidth !== W || innerHeight !== H) resize();

      // что видно
      const vis = [];
      for (const it of items) {
        if (it.bad) continue;
        const r = it.box.getBoundingClientRect();
        if (r.bottom < -120 || r.top > H + 120 || r.width < 2) continue;
        if (!it.tex) { if (it.img.complete && it.img.naturalWidth) upload(it); if (!it.tex) continue; }
        if (!it.rs && r.top < H * .9) it.rs = now;
        it.r = r;
        vis.push(it);
      }

      if (!vis.length) {
        // ничего не видно — не тратим кадр; один раз очищаем холст
        if (drawn) { gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); drawn = false; }
        lmx = mx; lmy = my; moved = false;
        return;
      }
      drawn = true;
      // след курсора
      let dx = 0, dy = 0, on = 0;
      if (moved && lmx > -1e3) { dx = mx - lmx; dy = my - lmy; on = 1; }
      const plx = lmx, ply = lmy;
      lmx = mx; lmy = my; moved = false;
      if (on || idle < 160) {
        idle = on ? 0 : idle + 1;
        const nx = mx / W, ny = 1 - my / H, px = plx > -1e3 ? plx / W : nx, py = ply > -1e3 ? 1 - ply / H : ny;
        gl.useProgram(SIM.p);
        useBuf(quad);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb[1 - cur].f);
        gl.viewport(0, 0, FW, FH);
        gl.disable(gl.BLEND);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fb[cur].t);
        gl.uniform1i(SIM.u.prev, 0);
        gl.uniform2f(SIM.u.m, nx, ny); gl.uniform2f(SIM.u.pm, px, py);
        gl.uniform2f(SIM.u.vel, clamp(dx / 38, -1, 1), clamp(-dy / 38, -1, 1));
        gl.uniform1f(SIM.u.asp, W / H); gl.uniform1f(SIM.u.r, .085); gl.uniform1f(SIM.u.on, on);
        const hold = dbg && dbg.hold ? 0 : dt;
        gl.uniform1f(SIM.u.dv, Math.pow(.965, hold)); gl.uniform1f(SIM.u.dk, Math.pow(.962, hold));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        cur = 1 - cur;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }

      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(IMG.p);
      useBuf(grid);
      gl.uniform2f(IMG.u.res, W, H);
      gl.uniform1f(IMG.u.time, time);
      gl.uniform1f(IMG.u.vel, vel);
      gl.uniform2f(IMG.u.mouse, mx, my);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fb[cur].t);
      gl.uniform1i(IMG.u.flow, 1);
      gl.uniform1i(IMG.u.tex, 0);
      gl.activeTexture(gl.TEXTURE0);
      for (const it of vis) {
        const r = it.r, b = it.img.getBoundingClientRect();
        const p = it.rs ? clamp((now - it.rs) / 1700, 0, 1) : 0;
        it.rev = dbg && dbg.rev != null ? dbg.rev : 1 - Math.pow(1 - p, 3.2);
        it.hov += ((it.hin ? 1 : 0) - it.hov) * (1 - Math.pow(.92, dt));
        gl.bindTexture(gl.TEXTURE_2D, it.tex);
        gl.uniform4f(IMG.u.rect, r.left, r.top, r.width, r.height);
        gl.uniform4f(IMG.u.box, b.left, b.top, b.width, b.height);
        gl.uniform2f(IMG.u.tsz, it.tw, it.th);
        gl.uniform1f(IMG.u.rev, it.rev);
        gl.uniform1f(IMG.u.hov, it.hov);
        gl.uniform1f(IMG.u.seed, it.seed);
        gl.drawElements(gl.TRIANGLES, GCOUNT, gl.UNSIGNED_SHORT, 0);
      }
    }
    // после Lenis и ScrollTrigger (их тикер добавлен раньше) — позиции DOM уже свежие
    if (window.gsap) gsap.ticker.add(frame);
    else (function loop() { frame(); requestAnimationFrame(loop); })();
  }

  /* ===================== 2. Заголовки встают в 3D ===================== */
  const TEXT_TARGETS = ['.st-head p', '.f-say', '.wall-t', '.ix-t', '.c-k'];
  // Lusion «STEP INTO A NEW WORLD»: при уходе секции слова разлетаются от центра и растут
  function spread(el, host, words) {
    const k = innerWidth < 900 ? .9 : 1.25;
    const sec = el.closest('section') || el;
    const pinned = () => sec.classList.contains('oz-gal-on');
    const off = w => {
      const cx = host.offsetWidth / 2, cy = host.offsetHeight / 2;
      return { x: (w.offsetLeft + w.offsetWidth / 2 - cx), y: (w.offsetTop + w.offsetHeight / 2 - cy) };
    };
    gsap.fromTo(words, { x: 0, y: 0, scale: 1 }, {
      x: (i, w) => off(w).x * k, y: (i, w) => off(w).y * k * .55, scale: 1.55, ease: 'none',
      // если стену закрепил fx-oryzo (галерея), разлёт идёт в первые полэкрана закрепления, пока заголовок гаснет
      scrollTrigger: { trigger: sec, start: () => pinned() ? 'top top' : 'center center', end: () => pinned() ? '+=' + Math.round(innerHeight * .55) : 'bottom top', scrub: true, invalidateOnRefresh: true }
    });
  }
  function initText() {
    if (!G() || !window.SplitText) return;
    gsap.registerPlugin(ScrollTrigger, SplitText);
    TEXT_TARGETS.forEach(sel => $$(sel).forEach(el => {
      if (el.dataset.lx) return;
      el.dataset.lx = '1';
      const wall = el.matches('.wall-t');
      let host = el;
      if (wall) {
        // .wall-t — grid-контейнер: оборачиваем, иначе каждое слово станет отдельной ячейкой
        host = document.createElement('span');
        host.className = 'lx-wt';
        while (el.firstChild) host.appendChild(el.firstChild);
        el.appendChild(host);
      }
      const sp = new SplitText(host, { type: 'words', wordsClass: 'lxw', mask: wall ? undefined : 'words' });
      el.classList.add('lx-split');
      const big = wall || el.matches('.f-say');
      gsap.fromTo(sp.words, { yPercent: 105, rotationX: -88, opacity: wall ? 0 : 1, transformPerspective: 700, transformOrigin: '50% 100% -.35em' },
        { yPercent: 0, rotationX: 0, opacity: 1, duration: big ? 1.35 : 1.1, ease: 'expo.out', stagger: big ? .06 : .035,
          scrollTrigger: { trigger: el, start: wall ? 'top 70%' : 'top 88%', toggleActions: 'play none none reverse' } });
      if (wall) spread(el, host, sp.words);
      api.text++;
    }));
    // строки списка: линия-разделитель прорисовывается слева направо
    $$('.index li').forEach((li, i) => {
      li.classList.add('lx-row');
      gsap.fromTo(li, { '--lx-line': 0 }, { '--lx-line': 1, duration: 1.4, ease: 'expo.inOut', delay: i * .08,
        scrollTrigger: { trigger: li, start: 'top 92%', toggleActions: 'play none none reverse' } });
    });
    ScrollTrigger.refresh();
  }

  /* ===================== 3. Перебор символов ===================== */
  const POOLS = {
    cu: 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ', cl: 'абвгдежзиклмнопрстуфхцчшэюя',
    lu: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ll: 'abcdefghijklmnopqrstuvwxyz', d: '0123456789'
  };
  function textNodes(el) {
    const out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: n => (n.parentElement && n.parentElement.closest('[aria-hidden="true"]') && n.parentElement !== el) ? NodeFilter.FILTER_REJECT : (n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT)
    });
    while (w.nextNode()) out.push(w.currentNode);
    return out;
  }
  const rnd = ch => {
    let p;
    if (/\d/.test(ch)) p = POOLS.d;
    else if (/[a-z]/i.test(ch)) p = ch === ch.toUpperCase() ? POOLS.lu : POOLS.ll;
    else if (/[а-яё]/i.test(ch)) p = ch === ch.toUpperCase() ? POOLS.cu : POOLS.cl;
    else return ch;
    return p[(Math.random() * p.length) | 0];
  };
  function scramble(el, dur = 620, fromBlank = false) {
    if (!el.__lxNodes) { el.__lxNodes = textNodes(el); el.__lxOrig = el.__lxNodes.map(n => n.nodeValue); }
    const nodes = el.__lxNodes, orig = el.__lxOrig;
    const total = orig.reduce((a, s) => a + s.length, 0) || 1;
    cancelAnimationFrame(el.__lxRaf);
    const t0 = performance.now();
    let lastSwap = 0;
    const step = now => {
      const p = clamp((now - t0) / dur, 0, 1);
      if (now - lastSwap > 45 || p >= 1) {
        lastSwap = now;
        let k = 0;
        nodes.forEach((n, j) => {
          const s = orig[j];
          let o = '';
          for (let i = 0; i < s.length; i++, k++) {
            const a = k / total;
            const done = p >= 1 || p > a * .7 + .3;
            const started = p > a * .6;
            o += done ? s[i] : (started || !fromBlank ? rnd(s[i]) : (/\s/.test(s[i]) ? s[i] : '\u2007'));
          }
          if (n.nodeValue !== o) n.nodeValue = o;
        });
      }
      if (p < 1) el.__lxRaf = requestAnimationFrame(step);
      else nodes.forEach((n, j) => { n.nodeValue = orig[j]; });
    };
    el.__lxRaf = requestAnimationFrame(step);
  }
  function initScramble() {
    // при наведении: ссылки навигации и подвала
    if (FINE) {
      $$('.nav-l, .nav-c a, .nav-r, .c-ext, .f-col a, .f-bot a').forEach(a => {
        a.addEventListener('pointerenter', () => scramble(a, 520));
        api.scr++;
      });
    }
    // при появлении: маленькие подписи
    const labels = $$('.c-label, .f-h');
    if (!labels.length || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      e.target.classList.add('lx-in');
      scramble(e.target, 900, true);
    }), { rootMargin: '0px 0px -12% 0px' });
    labels.forEach(l => { l.classList.add('lx-lbl'); io.observe(l); api.scr++; });
  }

  function start() {
    try { initGL(); } catch (e) { /* без WebGL — страница как есть */ }
    initScramble();
    const fr = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.race([fr, new Promise(r => setTimeout(r, 1500))]).then(() => setTimeout(initText, 60));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
