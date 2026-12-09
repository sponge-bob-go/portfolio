/* Портрет: жидкая маска открывает «код» под лицом (WebGL1).
   Маска — маленькая жидкость: краска + поле скорости с самопереносом (semi-Lagrangian),
   курсор вталкивает и краску, и скорость, поэтому след тянется по направлению движения,
   по инерции доплывает и распадается на островки. Край — чёткий (порог + fwidth),
   с тонким контуром, лёгкой рефракцией фото и тенью от «вырезанного» фото на слой кода. */
(() => {
  const fig = document.getElementById('st-portrait');
  if (!fig || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const img = fig.querySelector('img');
  if (!img) return;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const cv = document.createElement('canvas');
  cv.className = 'st-gl';
  cv.setAttribute('aria-hidden', 'true');
  let gl = null;
  try { gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false }); } catch (e) { gl = null; }
  if (!gl) return;

  const DERIV = !!gl.getExtension('OES_standard_derivatives');
  // состояние жидкости: half float, если можно рисовать в него с линейной фильтрацией; иначе 8 бит
  let FT = gl.UNSIGNED_BYTE, CEN = 128 / 255, LOWP = true;
  (() => {
    const hf = gl.getExtension('OES_texture_half_float');
    if (!hf || !gl.getExtension('OES_texture_half_float_linear')) return;
    gl.getExtension('EXT_color_buffer_half_float');
    const t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4, 4, 0, gl.RGBA, hf.HALF_FLOAT_OES, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) { FT = hf.HALF_FLOAT_OES; CEN = .5; LOWP = false; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t);
  })();
  const VS = .05; // предел скорости, доля портрета за кадр (60 fps)

  const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}`;
  const VS_SRC = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';

  // r — краска (×0.5, чтобы влезало до 2 в 8 бит), gb — скорость, a — «свежесть» края
  const SIM = `precision highp float;
uniform sampler2D S;
uniform vec2 m,pm,mv,push;
uniform float r,amt,asp,t,k,dz,cen,vs,keep;
varying vec2 v;
${NOISE}
vec2 dec(vec2 e){return (e-cen)*2.*vs;}
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float q=clamp(dot(pa,ba)/max(dot(ba,ba),1e-8),0.,1.);return length(pa-ba*q);}
void main(){
  vec2 P=v*vec2(asp,1.);
  vec2 vel=dec(texture2D(S,v).gb);
  vec2 q=P*2.6+vec2(t*.05,-t*.12);
  const float e=.06;
  vec2 curl=vec2(n(q+vec2(0.,e))-n(q-vec2(0.,e)),n(q-vec2(e,0.))-n(q+vec2(e,0.)))/(2.*e);
  float nz=n(P*6.+vec2(0.,t*.3));
  // самоперенос + вихревой шум + «смазывание» прокруткой (неравномерно — как жидкость)
  vec4 a=texture2D(S,v-(vel+curl*vec2(1./asp,1.)*.0021+push*(.35+.9*nz))*k);
  float dye=a.r*2.;vec2 nv=dec(a.gb);float fr=a.a;
  nv*=pow(.93,k);
  nv=sign(nv)*max(abs(nv)-dz,0.);
  dye=max(dye*pow(keep,k)-(.0012+.0065*nz*nz)*k,0.);
  fr*=pow(.945,k);
  vec2 A=m*vec2(asp,1.),B=pm*vec2(asp,1.);
  float d=seg(P,B,A);
  float g=exp(-d*d/(r*r)),g2=exp(-d*d/(r*r*3.2));
  float lump=.45+1.1*n(P*9.+vec2(t*.7,0.));
  dye=min(dye+g*amt*lump*k,2.);
  float on=min(amt*4.,1.);
  // скорость курсора (частично) + лёгкое растекание от точки — капля растёт как чернила
  nv=mix(nv,mv*.32,min(g2*.4*on*k,1.));
  vec2 rd=P-A;rd/=max(length(rd),1e-4);
  nv+=rd*vec2(1./asp,1.)*exp(-d*d/(r*r*1.6))*.0011*on*k;
  fr=max(fr,g*min(amt*2.5,1.));
  nv=clamp(nv,-vs,vs);
  gl_FragColor=vec4(dye*.5,nv/(2.*vs)+cen,fr);
}`;

  const OUT = (DERIV ? '#extension GL_OES_standard_derivatives : enable\n' : '') + `precision highp float;
uniform sampler2D A,B,M;
uniform vec2 sc,off,tilt,px,lt;
uniform float t,zoom,th;
varying vec2 v;
const vec3 LIME=vec3(.776,1.,.239);
${NOISE}
float D(vec2 u){return texture2D(M,u).r*2.;}
vec2 cover(vec2 u){return clamp(u,0.,1.)*sc+off;}
void main(){
  vec4 s=texture2D(M,v);
  float dye=s.r*2.;
  float w=(n(v*vec2(3.,3.8)+vec2(t*.05,-t*.16))-.5)*.42+(n(v*vec2(8.,10.)+vec2(-t*.1,t*.22))-.5)*.2;
  float ramp=smoothstep(.05,.8,dye);
  float f=dye+w*ramp;
  vec2 g=vec2(D(v+vec2(px.x,0.))-D(v-vec2(px.x,0.)),D(v+vec2(0.,px.y))-D(v-vec2(0.,px.y)));
#ifdef GL_OES_standard_derivatives
  float aa=clamp(fwidth(f)*.8,.002,.12);
#else
  float aa=.03;
#endif
  float e=smoothstep(th-aa,th+aa,f);
  float line=1.-smoothstep(aa*.4,aa*1.7,abs(f-th));
  float gz=smoothstep(th-.32,th,f)*(1.-e);
  float iz=e*(1.-smoothstep(th,th+.5,f));
  float depth=1.-smoothstep(0.,.6,distance(v,vec2(.5,.6)));
  vec2 c=(v-.5)/zoom+.5;
  // фото: лёгкий наклон и линза у самого края (с хроматикой)
  vec2 uA=(c-.5)*.95+.5+tilt*(.004+.018*depth);
  vec2 gg=g/(1.+length(g)*2.5);
  vec2 dA=-gg*.03*gz;
  vec3 a=vec3(texture2D(A,cover(uA+dA*1.5)).r,texture2D(A,cover(uA+dA)).g,texture2D(A,cover(uA+dA*.5)).b);
  // код: глубже — сильнее параллакс, крупнее, край его чуть «втягивает»
  vec2 uB=(c-.5)*.91+.5+tilt*(.022+.03*depth)+gg*.03*iz;
  vec3 b=texture2D(B,cover(uB)).rgb*1.2;
  float lum=dot(b,vec3(.3,.59,.11));
  // тень от края фото, лежащего над кодом
  float o=D(v+lt);o+=w*smoothstep(.05,.8,o);
  b*=mix(.32,1.,smoothstep(th-.2,th+.25,o));
  float scan=smoothstep(.85,1.,sin(v.y*24.-t*2.6)*.5+.5);
  b+=LIME*lum*(1.5*s.a*iz+.35*iz+.5*scan*e);
  vec3 col=mix(a,b,e);
  col+=LIME*gz*gz*(.05+.16*s.a);
  col=mix(col,mix(vec3(.93,.96,.88),LIME,.5+.5*s.a),line*(.45+.5*s.a));
  gl_FragColor=vec4(col,1.);
}`;

  function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  function prog(fs) {
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS_SRC)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const cnt = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < cnt; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  let sim, out;
  try { sim = prog(SIM); out = prog(OUT); } catch (e) { return; }
  img.after(cv);

  const tip = document.createElement('span');
  tip.className = 'st-tip';
  tip.textContent = FINE ? 'Наведите курсор на фото' : 'Проведите пальцем по фото';
  fig.appendChild(tip);
  const fail = () => { cv.remove(); tip.remove(); };

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  function tex(w, h, data, type) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (data) { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, data); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, type, null);
    return t;
  }
  let fbs = [], W = 0, H = 0, MW = 0, MH = 0, FW = 0, FH = 0;
  function fb(t) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; }
  function resize() {
    const cw = fig.clientWidth, ch = fig.clientHeight;
    if (!cw || !ch) return;
    let dpr = Math.min(devicePixelRatio || 1, FINE ? 2 : 1.6);
    const cap = FINE ? 2.4e6 : 7e5; // телефон: меньше пикселей — тот же вид, вдвое легче для видеочипа
    if (cw * ch * dpr * dpr > cap) dpr = Math.sqrt(cap / (cw * ch));
    W = Math.max(2, Math.round(cw * dpr)); H = Math.max(2, Math.round(ch * dpr));
    cv.width = W; cv.height = H;
    if (cw === FW && ch === FH && fbs.length) return; // маску не пересоздаём — след не теряется
    FW = cw; FH = ch;
    const ms = Math.min(1 / 3, 240 / Math.max(cw, ch));
    MW = Math.max(8, Math.round(cw * ms)); MH = Math.max(8, Math.round(ch * ms));
    fbs.forEach(o => { gl.deleteFramebuffer(o.f); gl.deleteTexture(o.t); });
    fbs = [0, 1].map(() => { const t = tex(MW, MH, null, FT); return { t, f: fb(t) }; });
    gl.clearColor(0, CEN, CEN, 0);
    fbs.forEach(o => { gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.viewport(0, 0, MW, MH); gl.clear(gl.COLOR_BUFFER_BIT); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  let tA = null, tB = null, iw = 1, ih = 1;
  function load(src) { return new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
  Promise.all([load(img.currentSrc || img.src), load('img/portrait-code.webp')]).then(([a, b]) => {
    iw = a.naturalWidth; ih = a.naturalHeight;
    tA = tex(0, 0, a); tB = tex(0, 0, b);
    resize(); new ResizeObserver(resize).observe(fig);
    cv.classList.add('on');
    start();
  }).catch(fail);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; fail(); });

  /* ---------- ввод: мышь, перо, палец ---------- */
  const ptr = { x: -1e4, y: -1e4, on: false, touch: false, down: false, t: -1e9 };
  const setP = (x, y, touch) => { ptr.x = x; ptr.y = y; ptr.on = true; ptr.touch = touch; ptr.t = performance.now(); };
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') setP(e.clientX, e.clientY, false); }, { passive: true });
  addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') setP(e.clientX, e.clientY, false); }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { ptr.on = false; });
  addEventListener('blur', () => { ptr.on = false; });
  const onTouch = e => { const p = e.touches[0]; if (!p) return; ptr.down = true; setP(p.clientX, p.clientY, true); };
  addEventListener('touchstart', onTouch, { passive: true });
  addEventListener('touchmove', onTouch, { passive: true });
  const onTouchEnd = e => { if (!e.touches.length) ptr.down = false; };
  addEventListener('touchend', onTouchEnd, { passive: true });
  addEventListener('touchcancel', onTouchEnd, { passive: true });

  /* ---------- видимость и первое появление ---------- */
  let vis = false, raf = 0, ping = 0, t0 = performance.now(), prev = 0, intro = 0;
  new IntersectionObserver(es => {
    const en = es[es.length - 1];
    vis = en.isIntersecting;
    if (vis && !intro && en.intersectionRatio > .5) intro = performance.now() + 250;
    if (vis) start();
  }, { rootMargin: '120px', threshold: [0, .5, .7] }).observe(fig);
  function start() { if (!raf && vis && tA && !document.hidden) { prev = 0; raf = requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', start);

  let mx = .5, my = .6, pmx = .5, pmy = .6, tx = .5, ty = .6, lastIn = -1e9, wasIn = false;
  let tiltX = 0, tiltY = 0, lastSY = null, sv = 0;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const scrollY0 = () => (window.__lenis && typeof window.__lenis.scroll === 'number') ? window.__lenis.scroll : scrollY;
  const gs = window.gsap;
  const root = document.documentElement, layers = document.getElementsByClassName('layer');
  // закреплённая сцена (десктоп .fx, телефон .fxm): раскрытая работа целиком закрывает портрет
  const covered = () => { if (!root.classList.contains('fx') && !root.classList.contains('fxm')) return false; for (let i = 0; i < layers.length; i++) if (layers[i].classList.contains('open')) return true; return false; };

  function frame(now) {
    raf = 0;
    if (!vis || document.hidden || !W) return;
    // раскрытая работа целиком закрывает портрет — не рисуем зря
    if (covered()) { prev = 0; raf = requestAnimationFrame(frame); return; }
    // телефон, портрет никто не трогает: «автопилот» хватает и 30 кадров/с — половина работы видеочипа
    if (!FINE && prev && now - ptr.t > 1000 && !(intro > 0) && Math.abs(sv) < 1 && now - prev < 30) { raf = requestAnimationFrame(frame); return; }
    const k = prev ? clamp((now - prev) / 16.667, .25, 3) : 1; prev = now;
    const t = (now - t0) / 1000;
    const R = fig.getBoundingClientRect();
    if (R.width < 2) { raf = requestAnimationFrame(frame); return; }
    const asp = R.width / R.height;

    // курсор в координатах портрета (0..1, y вверх); считаем каждый кадр — портрет двигается при прокрутке
    let inside = false;
    if (ptr.on && (!ptr.touch || ptr.down || now - ptr.t < 120)) {
      const u = (ptr.x - R.left) / R.width, w = 1 - (ptr.y - R.top) / R.height;
      inside = u > -.04 && u < 1.04 && w > -.04 && w < 1.04;
      if (inside) { tx = u; ty = w; lastIn = now; fig.classList.add('touched'); }
    }
    if (inside && !wasIn) { mx = pmx = tx; my = pmy = ty; } // вход в портрет — без шлейфа через всё лицо
    wasIn = inside;

    // прокрутка: скорость (px/кадр), сглаженная
    const sy = scrollY0();
    if (lastSY === null) lastSY = sy;
    const dsy = sy - lastSY; lastSY = sy;
    sv += ((Math.abs(dsy) > innerHeight * .6 ? 0 : dsy / k) - sv) * .25; // прыжок (якорь, refresh) — не прокрутка
    const sN = clamp(Math.abs(sv) / 40, 0, 1);

    const idle = !inside && now - lastIn > (ptr.touch || !FINE ? 900 : 1800);
    if (idle) { // автопилот: медленная петля по лицу
      tx = .5 + Math.sin(t * .53) * .22 + Math.sin(t * 1.31) * .06;
      ty = .6 + Math.sin(t * 1.06 + .7) * .14 + Math.cos(t * .41) * .05;
    }
    pmx = mx; pmy = my;
    const ease = 1 - Math.pow(1 - (idle ? .045 : ptr.touch ? .45 : .3), k);
    mx += (tx - mx) * ease; my += (ty - my) * ease;
    // первое появление: краска «вдыхается» из центра лица и потом распадается
    let ir = 0, ia0 = 0;
    if (intro && now > intro) {
      const p = (now - intro) / 1300;
      if (p < 1) {
        const ez = 1 - Math.pow(1 - p, 3);
        mx = pmx = .5 + Math.sin(p * 5) * .04; my = pmy = .6 + Math.cos(p * 5) * .03;
        ir = .05 + .2 * ez; ia0 = .12 * (1 - p * .6);
        lastIn = Math.max(lastIn, now - 1200);
      } else intro = -1;
    }
    const vx = (mx - pmx) / k, vy = (my - pmy) / k;
    const sp = Math.hypot(vx * asp, vy);

    const r = Math.max(ir, .074 + Math.min(sp * .5, .018) + .05 * sN);
    let amt = ia0;
    if (inside) amt = Math.max(amt, Math.min(.03 + sp * 12, .95));
    else if (idle) amt = Math.max(amt, .05 + .16 * sN);

    // наклон: мышь (десктоп) или положение портрета в окне (телефон)
    let gx = 0, gy = 0;
    if (FINE && ptr.on && !ptr.touch) { gx = ptr.x / innerWidth - .5; gy = .5 - ptr.y / innerHeight; }
    else { gy = clamp((R.top + R.height / 2 - innerHeight / 2) / innerHeight, -.8, .8) * .7; if (inside) gx = (tx - .5) * .6; }
    const te = 1 - Math.pow(.93, k);
    tiltX += (gx - tiltX) * te; tiltY += (gy - tiltY) * te;

    /* шаг жидкости */
    const src = fbs[ping], dst = fbs[1 - ping];
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, MW, MH);
    gl.useProgram(sim.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(sim.u.S, 0);
    gl.uniform2f(sim.u.m, mx, my); gl.uniform2f(sim.u.pm, pmx, pmy);
    gl.uniform2f(sim.u.mv, vx, vy);
    gl.uniform2f(sim.u.push, 0, -clamp(sv / R.height, -.04, .04) * .25);
    gl.uniform1f(sim.u.r, r); gl.uniform1f(sim.u.amt, amt); gl.uniform1f(sim.u.asp, asp);
    gl.uniform1f(sim.u.t, t); gl.uniform1f(sim.u.k, k);
    gl.uniform1f(sim.u.keep, .991);
    gl.uniform1f(sim.u.cen, CEN); gl.uniform1f(sim.u.vs, VS); gl.uniform1f(sim.u.dz, LOWP ? 2 * VS / 255 * .6 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    ping = 1 - ping;

    /* кадр */
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    gl.useProgram(out.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tA); gl.uniform1i(out.u.A, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tB); gl.uniform1i(out.u.B, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, dst.t); gl.uniform1i(out.u.M, 2);
    // object-fit: cover; object-position: 50% 30%
    const ca = W / H, ia = iw / ih;
    if (ca > ia) { const s = ia / ca; gl.uniform2f(out.u.sc, 1, s); gl.uniform2f(out.u.off, 0, (1 - s) * .7); }
    else { const s = ca / ia; gl.uniform2f(out.u.sc, s, 1); gl.uniform2f(out.u.off, (1 - s) * .5, 0); }
    gl.uniform2f(out.u.tilt, -tiltX, -tiltY);
    gl.uniform2f(out.u.px, 1.5 / MW, 1.5 / MH);
    gl.uniform2f(out.u.lt, (-.016 - tiltX * .03) / asp, .02 - tiltY * .03);
    // site.js на телефоне масштабирует img при прокрутке (вход сцены; лёжа — карточка) — повторяем это в шейдере
    let z = 1;
    if (gs && gs.getProperty) { z = parseFloat(gs.getProperty(img, 'scaleX')) || 1; }
    gl.uniform1f(out.u.zoom, z);
    gl.uniform1f(out.u.t, t); gl.uniform1f(out.u.th, .5);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    raf = requestAnimationFrame(frame);
  }
})();
