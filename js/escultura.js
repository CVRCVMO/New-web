// CVRCVMO Creative Studio · Escultura de metal líquido (WebGL puro, sin librerías).
// Un solo cuerpo que cambia de forma entre secciones: monolito, orbe, cristal, monolito torcido, cubo, sello y columna.
// Todas las formas comparten la misma malla (topología de esfera), así que cualquiera se convierte en cualquier otra.
// La superficie se mueve como líquido en el shader de vértices, sin recalcular la malla en cada cuadro.

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
export const ease = {
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
};

/* ---------------------------------------------------------------- formas
   Superelipsoides: el eje "c" lleva el exponente e1 y el plano de los otros dos el e2.
   e = 1 es redondo, e cercano a 0 es una caja con aristas suaves, e cercano a 2 es un diamante. */
export const FORMAS = {
  monolito: {A: [0.5, 1.2, 0.16], e1: 0.42, e2: 0.26, c: 1, twist: 0, amp: 0.014, freq: 1.1},
  orbe: {A: [0.9, 0.9, 0.9], e1: 1, e2: 1, c: 1, twist: 0, amp: 0.05, freq: 1.4},
  cristal: {A: [0.7, 1.22, 0.7], e1: 1.55, e2: 1.55, c: 1, twist: 0.35, amp: 0.016, freq: 1.2},
  torcido: {A: [0.38, 1.18, 0.38], e1: 0.4, e2: 0.26, c: 1, twist: 1.6, amp: 0.018, freq: 1.3},
  cubo: {A: [0.66, 0.66, 0.66], e1: 0.34, e2: 0.28, c: 1, twist: 0, amp: 0.014, freq: 1.2},
  sello: {A: [0.92, 0.92, 0.2], e1: 0.3, e2: 1, c: 2, twist: 0, amp: 0.016, freq: 1.3},
  columna: {A: [0.4, 1.18, 0.4], e1: 0.36, e2: 1, c: 1, twist: 0, amp: 0.022, freq: 1.2},
};

function buildShape(f, U, V) {
  const pos = new Float32Array((U * (V + 1)) * 3);
  const [ax, ay, az] = f.A, c = f.c;
  const A = [ax, ay, az];
  const ia = c === 0 ? 1 : 0, ib = c === 2 ? 1 : 2;
  for (let v = 0; v <= V; v++) {
    const ph = (v / V) * Math.PI;
    for (let u = 0; u < U; u++) {
      const th = (u / U) * TAU;
      const d = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
      const pa = Math.abs(d[ia]) / A[ia], pb = Math.abs(d[ib]) / A[ib], pc = Math.abs(d[c]) / A[c];
      const F = Math.pow(Math.pow(pa, 2 / f.e2) + Math.pow(pb, 2 / f.e2), f.e2 / f.e1) + Math.pow(pc, 2 / f.e1);
      const t = Math.pow(F, -f.e1 / 2);
      let x = d[0] * t, y = d[1] * t, z = d[2] * t;
      if (f.twist) { const a = y * f.twist, ca = Math.cos(a), sa = Math.sin(a); const nx = x * ca - z * sa; z = x * sa + z * ca; x = nx; }
      const i = (v * U + u) * 3;
      pos[i] = x; pos[i + 1] = y; pos[i + 2] = z;
    }
  }
  return pos;
}

function makeMesh(U, V) {
  const n = U * (V + 1);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const idx = new Uint16Array(U * V * 6);
  let k = 0;
  for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) {
    const a = v * U + u, b = v * U + ((u + 1) % U), c = (v + 1) * U + u, d = (v + 1) * U + ((u + 1) % U);
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  function normals() {
    for (let v = 0; v <= V; v++) for (let u = 0; u < U; u++) {
      const i = (v * U + u) * 3;
      if (v === 0 || v === V) { nor[i] = 0; nor[i + 1] = v === 0 ? 1 : -1; nor[i + 2] = 0; continue; }
      const up = ((v - 1) * U + u) * 3, dn = ((v + 1) * U + u) * 3, l = (v * U + ((u - 1 + U) % U)) * 3, r = (v * U + ((u + 1) % U)) * 3;
      const ax = pos[dn] - pos[up], ay = pos[dn + 1] - pos[up + 1], az = pos[dn + 2] - pos[up + 2];
      const bx = pos[r] - pos[l], by = pos[r + 1] - pos[l + 1], bz = pos[r + 2] - pos[l + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      if (nx * pos[i] + ny * pos[i + 1] + nz * pos[i + 2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const q = Math.hypot(nx, ny, nz) || 1;
      nor[i] = nx / q; nor[i + 1] = ny / q; nor[i + 2] = nz / q;
    }
  }
  return {pos, nor, idx, count: idx.length, normals};
}

/* ---------------------------------------------------------------- shaders */
const VS = `
attribute vec3 aPos; attribute vec3 aNor;
uniform mat4 uModel; uniform mat4 uVP; uniform mat3 uNM;
uniform float uTime; uniform float uAmp; uniform float uFreq;
varying vec3 vPos; varying vec3 vNor;
void main(){
  vec3 p = aPos * uFreq;
  vec3 k1 = vec3(0.0, 1.0, 0.35) * 3.1; float a1 = dot(p, k1) + uTime * 1.25;
  vec3 k2 = vec3(0.8, -0.45, 0.6) * 4.2; float a2 = dot(p, k2) - uTime * 0.85;
  vec3 k3 = vec3(-0.5, 0.7, -0.9) * 6.6; float a3 = dot(p, k3) + uTime * 1.6;
  float D = (sin(a1) * 0.55 + sin(a2) * 0.3 + sin(a3) * 0.15) * uAmp;
  vec3 g = (cos(a1) * 0.55 * k1 + cos(a2) * 0.3 * k2 + cos(a3) * 0.15 * k3) * uAmp * uFreq;
  vec3 n = normalize(aNor);
  vec3 nn = normalize(n - (g - dot(g, n) * n));
  vec4 w = uModel * vec4(aPos + n * D, 1.0);
  vPos = w.xyz; vNor = uNM * nn;
  gl_Position = uVP * w;
}`;

// Galería a oscuras: luces marfil y plata que el metal refleja. uLight sube la luz desde la oscuridad total.
const FS = `
precision highp float;
varying vec3 vPos; varying vec3 vNor;
uniform vec3 uCam; uniform float uTime; uniform float uLight; uniform vec2 uTilt; uniform float uAlpha;
const vec3 IVORY = vec3(0.94, 0.93, 0.91);
const vec3 SILVER = vec3(0.65, 0.65, 0.67);
float box(float x, float c, float w, float f){ return 1.0 - smoothstep(w, w + f, abs(x - c)); }
vec3 env(vec3 r){
  float az = atan(r.x, r.z) + uTime * 0.05 + uTilt.x * 0.55;
  float el = asin(clamp(r.y, -1.0, 1.0)) + uTilt.y * 0.22;
  az = mod(az + 3.14159265, 6.2831853) - 3.14159265;
  float L = uLight;
  float rise = mix(-1.1, 0.22, smoothstep(0.0, 0.85, L));          // la tira de luz sube desde abajo
  vec3 c = vec3(0.012) + vec3(0.05) * smoothstep(-0.2, 0.9, el) * L;
  c += IVORY * 2.4 * box(az, 0.95, 0.07, 0.05) * box(el, rise, 0.55, 0.18);             // tira principal
  c += SILVER * 1.4 * box(az, -1.2, 0.05, 0.05) * box(el, rise * 0.8, 0.5, 0.2) * smoothstep(0.35, 1.0, L);
  c += IVORY * 2.0 * box(el, 1.05, 0.22, 0.12) * box(az, 0.0, 1.1, 0.4) * smoothstep(0.45, 1.0, L);   // cenital
  c += IVORY * 0.32 * smoothstep(1.3, 0.0, abs(az + 0.2)) * smoothstep(-0.35, 0.45, el) * smoothstep(1.0, 0.5, el) * smoothstep(0.55, 1.0, L); // pared de galería tenue al frente
  c += IVORY * 0.9 * box(az, -0.45, 0.16, 0.2) * box(el, 0.35, 0.2, 0.2) * smoothstep(0.55, 1.0, L);   // panel suave
  c += SILVER * 0.9 * box(az, 3.0, 0.5, 0.3) * box(el, 0.05, 0.3, 0.25) * smoothstep(0.6, 1.0, L);    // contraluz
  c += vec3(0.32) * box(el, -0.03, 0.01, 0.03) * L;                                     // horizonte
  return c * smoothstep(0.0, 0.25, L + 0.02);
}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec3 N = normalize(vNor);
  vec3 V = normalize(uCam - vPos);
  if (dot(N, V) < 0.0) N = -N;
  vec3 R = reflect(-V, N);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fr = pow(1.0 - ndv, 5.0);
  vec3 F = mix(vec3(0.82, 0.82, 0.81), vec3(1.0), fr);
  vec3 col = aces(env(R) * F);
  gl_FragColor = vec4(pow(col, vec3(1.0 / 2.2)) * uAlpha, uAlpha);
}`;

function compile(gl, vs, fs) {
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}
function persp(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function rot3(rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  return [
    [cy * cz, -cy * sz, sy],
    [cx * sz + sx * sy * cz, cx * cz - sx * sy * sz, -sx * cy],
    [sx * sz - cx * sy * cz, sx * cz + cx * sy * sz, cx * cy],
  ];
}
const modelM = (px, py, pz, r, s) => new Float32Array([r[0][0] * s, r[1][0] * s, r[2][0] * s, 0, r[0][1] * s, r[1][1] * s, r[2][1] * s, 0, r[0][2] * s, r[1][2] * s, r[2][2] * s, 0, px, py, pz, 1]);
const nmat = (r) => new Float32Array([r[0][0], r[1][0], r[2][0], r[0][1], r[1][1], r[2][1], r[0][2], r[1][2], r[2][2]]);

/* ---------------------------------------------------------------- motor */
export function crearEscultura(canvas, {quality = 'high', preserve = false} = {}) {
  const gl = canvas.getContext('webgl', {antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: preserve, powerPreference: 'high-performance'});
  if (!gl) return null;
  const U = quality === 'low' ? 112 : 160, V = quality === 'low' ? 84 : 120;
  const prog = compile(gl, VS, FS);
  const loc = {};
  ['uModel', 'uVP', 'uNM', 'uCam', 'uTime', 'uLight', 'uTilt', 'uAmp', 'uFreq', 'uAlpha'].forEach((n) => (loc[n] = gl.getUniformLocation(prog, n)));
  const aPos = gl.getAttribLocation(prog, 'aPos'), aNor = gl.getAttribLocation(prog, 'aNor');

  const shapes = {};
  for (const k of Object.keys(FORMAS)) shapes[k] = {...FORMAS[k], id: k, pos: buildShape(FORMAS[k], U, V)};
  const mesh = makeMesh(U, V);
  const bPos = gl.createBuffer(), bNor = gl.createBuffer(), bIdx = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, bPos); gl.bufferData(gl.ARRAY_BUFFER, mesh.pos.byteLength, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, bNor); gl.bufferData(gl.ARRAY_BUFFER, mesh.nor.byteLength, gl.DYNAMIC_DRAW);

  let lastKey = null;
  // Mezcla dos formas; durante el cambio la superficie se hincha un poco, como metal que se funde
  function setShape(A, B, t) {
    const key = t <= 0 ? A.id : t >= 1 ? B.id : null;
    if (key && key === lastKey) return;
    lastKey = key;
    const pa = A.pos, pb = B.pos, p = mesh.pos, swell = Math.sin(Math.PI * clamp01(t)) * 0.07;
    for (let i = 0; i < p.length; i += 3) {
      let x = lerp(pa[i], pb[i], t), y = lerp(pa[i + 1], pb[i + 1], t), z = lerp(pa[i + 2], pb[i + 2], t);
      if (swell) { const q = Math.hypot(x, y, z) || 1, s = 1 + swell * (0.6 + 0.4 * Math.sin(y * 5 + x * 3)) / q * 0.6; x *= s; y *= s; z *= s; }
      p[i] = x; p[i + 1] = y; p[i + 2] = z;
    }
    mesh.normals();
    gl.bindBuffer(gl.ARRAY_BUFFER, bPos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.pos);
    gl.bindBuffer(gl.ARRAY_BUFFER, bNor); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.nor);
  }

  let W = 1, H = 1;
  const fov = (28 * Math.PI) / 180, camZ = 9;
  const halfH = Math.tan(fov / 2) * camZ;
  let VP = persp(fov, 1, 0.1, 60);
  function resize(w, h, ratio) {
    W = w; H = h;
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    const P = persp(fov, w / h, 0.1, 60);
    // V = traslación de la cámara
    VP = new Float32Array(P); VP[12] = P[12]; VP[14] = P[10] * -camZ + P[14]; VP[15] = P[11] * -camZ + P[15];
  }
  const toWorld = (x, y) => [((x / W) * 2 - 1) * halfH * (W / H), (1 - (y / H) * 2) * halfH];
  const pxToWorld = (px) => (px / H) * 2 * halfH;

  function frame({x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, light = 1, time = 0, tilt = [0, 0], amp = 0.02, freq = 1.2, alpha = 1, draw = true}) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!draw || s <= 0 || alpha <= 0) return;
    gl.useProgram(prog);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    if (alpha < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
    const r = rot3(rx, ry, rz);
    gl.uniformMatrix4fv(loc.uVP, false, VP);
    gl.uniformMatrix4fv(loc.uModel, false, modelM(x, y, z, r, s));
    gl.uniformMatrix3fv(loc.uNM, false, nmat(r));
    gl.uniform3f(loc.uCam, 0, 0, camZ);
    gl.uniform1f(loc.uTime, time);
    gl.uniform1f(loc.uLight, light);
    gl.uniform2f(loc.uTilt, tilt[0], tilt[1]);
    gl.uniform1f(loc.uAmp, amp);
    gl.uniform1f(loc.uFreq, freq);
    gl.uniform1f(loc.uAlpha, alpha);
    gl.bindBuffer(gl.ARRAY_BUFFER, bPos); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bNor); gl.enableVertexAttribArray(aNor); gl.vertexAttribPointer(aNor, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  setShape(shapes.monolito, shapes.monolito, 0);
  return {gl, shapes, setShape, resize, frame, toWorld, pxToWorld, camZ};
}

/* ---------------------------------------------------------------- director
   Lee los anclajes del DOM ([data-escultura="forma"]). La escultura vuela de uno a otro, se transforma
   y en la portada se revela desde la oscuridad y avanza hacia la cámara con el scroll. */
export function dirigirEscultura(canvas, {reduce = false, onMorph} = {}) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const lowEnd = coarse && (cores <= 4 || mem <= 3);
  let eng;
  try { eng = crearEscultura(canvas, {quality: coarse ? 'low' : 'high'}); } catch (e) { console.warn('escultura:', e); eng = null; }
  if (!eng) { document.documentElement.classList.add('no-webgl'); return null; }
  document.documentElement.classList.add('webgl');

  let ratio = Math.min(devicePixelRatio || 1, lowEnd ? 1.25 : coarse ? 1.75 : 1.75);
  let vw = 0, vh = 0;
  function onResize(force) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!force && w === vw && Math.abs(h - vh) < 120) return;
    vw = w; vh = h; eng.resize(w, h, ratio);
  }

  const anchors = [...document.querySelectorAll('[data-escultura]')].map((el) => ({el, shape: el.dataset.escultura, hero: el.hasAttribute('data-escultura-hero'), rect: null, vis: false}));
  if (!anchors.length) return null;
  const S = eng.shapes;
  const heroA = anchors.find((a) => a.hero) || anchors[0];
  const st = {
    active: heroA, A: S[heroA.shape], B: S[heroA.shape], t: 1, morph: null, queue: [],
    spin: 0, ox: 0, oy: 0, oz: 0, os: 1, light: reduce ? 1 : 0, revealT: 0,
    pointer: [0, 0], tilt: [0, 0], scrollV: 0, lastScroll: scrollY, time: 0, pulse: 0, hero: 0, drawn: false,
  };
  let running = false, last = performance.now();
  // Bajo rendimiento: si el promedio de cuadros es lento, se baja la resolución una vez
  let fSum = 0, fN = 0, degraded = false;

  function next() {
    const m = st.queue.shift();
    if (!m) { st.morph = null; return; }
    const cur = st.t >= 1 ? st.B : st.A;
    if (m.to === cur) { next(); return; }
    st.A = cur; st.B = m.to; st.t = 0;
    st.morph = {dur: m.dur, el: 0, spin0: st.spin};
    onMorph && onMorph(m.to.id);
  }
  function morphTo(key, dur = 1.4) {
    const to = S[key] || S.monolito;
    if (reduce) { st.A = st.B = to; st.t = 1; st.morph = null; st.queue = []; return; }
    st.queue = [{to, dur}];
    if (!st.morph) next();
  }
  function sequence(list) { st.queue = list.map(([k, d]) => ({to: S[k], dur: d})); if (!st.morph) next(); }

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const nx = (e.clientX / innerWidth) * 2 - 1, ny = (e.clientY / innerHeight) * 2 - 1;
    st.pulse = Math.min(1, st.pulse + Math.hypot(nx - st.pointer[0], ny - st.pointer[1]) * 0.6);
    st.pointer = [nx, ny];
  }, {passive: true});
  let gyro = false;
  const onOrient = (e) => { if (e.gamma == null) return; gyro = true; st.pointer = [Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 45) / 30))]; };
  const needPerm = typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';
  if (!reduce && typeof DeviceOrientationEvent !== 'undefined' && !needPerm) addEventListener('deviceorientation', onOrient, {passive: true});
  const askGyro = () => { if (reduce || gyro || !needPerm) return; DeviceOrientationEvent.requestPermission().then((s) => { if (s === 'granted') addEventListener('deviceorientation', onOrient, {passive: true}); }).catch(() => {}); };
  // tocar la escultura: una onda recorre el metal y cambia de forma un instante
  anchors.forEach((a) => a.el.addEventListener('click', () => {
    askGyro();
    if (reduce) return;
    st.pulse = 1;
    const home = a.shape, alt = home === 'orbe' ? 'cristal' : 'orbe';
    sequence([[alt, 1.1], [home, 1.3]]);
    kick();
  }));
  addEventListener('resize', () => { onResize(); kick(); });
  addEventListener('scroll', () => kick(), {passive: true});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  function measure() {
    for (const a of anchors) { const r = a.el.getBoundingClientRect(); a.rect = r; a.vis = r.bottom > -40 && r.top < vh + 40 && r.width > 0; }
  }
  function pick() {
    const mid = vh * 0.5; let best = null, bd = Infinity;
    for (const a of anchors) {
      if (!a.vis) continue;
      const d = Math.abs(a.rect.top + a.rect.height / 2 - mid) - (a === st.active ? 90 : 0);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  function step(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!degraded && !reduce) { fSum += dt; fN++; if (fN === 90) { if (fSum / fN > 0.03 && ratio > 1) { ratio = 1; degraded = true; onResize(true); } fSum = 0; fN = 0; } }
    st.time += dt;
    measure();

    // revelación: oscuridad total → la luz sube sobre el metal
    if (st.light < 1) { st.revealT += dt; st.light = reduce ? 1 : ease.inOut(clamp01((st.revealT - 0.25) / 2.6)); }

    const cand = pick();
    if (cand && cand !== st.active) {
      const pr = st.active.rect, cr = cand.rect;
      const bx = pr.left + pr.width / 2 + st.ox, by = pr.top + pr.height / 2 + st.oy, bs = pr.height * st.os;
      st.ox = bx - (cr.left + cr.width / 2); st.oy = by - (cr.top + cr.height / 2); st.os = bs / Math.max(1, cr.height);
      st.oz += st.active === heroA ? st.hero * st.hero * 5.2 : 0;
      if (reduce) { st.ox = st.oy = st.oz = 0; st.os = 1; }
      st.active = cand;
      morphTo(cand.shape, 1.3);
    }
    const A = st.active, r = A.rect;

    const k = reduce ? 1 : 1 - Math.exp(-dt * 3.0);
    st.ox -= st.ox * k; st.oy -= st.oy * k; st.oz -= st.oz * k; st.os += (1 - st.os) * k;

    let spin = st.spin;
    if (st.morph) {
      const m = st.morph; m.el += dt;
      const p = clamp01(m.el / m.dur);
      st.t = ease.inOut(p);
      spin = m.spin0 + ease.inOut(p) * Math.PI;
      if (p >= 1) { st.spin = (m.spin0 + Math.PI) % TAU; spin = st.spin; st.t = 1; st.morph = null; next(); }
    }
    eng.setShape(st.A, st.B, st.t);

    const sv = scrollY - st.lastScroll; st.lastScroll = scrollY;
    st.scrollV += (Math.max(-80, Math.min(80, sv)) - st.scrollV) * 0.12;
    const kp = 1 - Math.exp(-dt * 3.5);
    st.tilt[0] += (st.pointer[0] - st.tilt[0]) * kp; st.tilt[1] += (st.pointer[1] - st.tilt[1]) * kp;
    st.pulse *= Math.exp(-dt * 1.6);

    const T = st.time, calm = reduce ? 0 : 1;
    const heroP = A === heroA ? st.hero : 0;              // 0..1 avance del scroll dentro de la portada
    const cx = r.left + r.width / 2 + st.ox, cy = r.top + r.height / 2 + st.oy;
    const hpx = r.height * st.os;
    const [wx, wy] = eng.toWorld(cx, cy + Math.sin(T * 0.8) * hpx * 0.01 * calm);
    const z = heroP * heroP * 5.2 * calm + st.oz;
    const scale = eng.pxToWorld(hpx) / 2.5;
    const sh = st.t >= 1 ? st.B : st.A;
    const amp = (lerp(st.A.amp, st.B.amp, st.t) + st.pulse * 0.05 + Math.min(0.04, Math.abs(st.scrollV) * 0.0012) + Math.sin(Math.PI * st.t) * 0.04 * (st.morph ? 1 : 0)) * calm + (reduce ? sh.amp * 0.4 : 0);
    const rotY = spin + calm * (Math.sin(T * 0.35) * 0.45 + st.tilt[0] * 0.5 + heroP * 1.4 + st.scrollV * 0.004);
    const rotX = calm * (Math.sin(T * 0.3) * 0.08 + st.tilt[1] * 0.25 - heroP * 0.25);
    const rotZ = calm * Math.sin(T * 0.4 + 1) * 0.04;
    const onScreen = z > 0.5 || (cy + hpx > -60 && cy - hpx < vh + 60);
    // cerca de la cámara: se desvanece antes de atravesarla
    const alpha = 1 - smoothClamp(z, 4.6, 5.6);

    if (onScreen) {
      eng.frame({x: wx, y: wy, z, rx: rotX, ry: rotY, rz: rotZ, s: scale, light: st.light, time: T * calm + (reduce ? 1.3 : 0), tilt: st.tilt, amp, freq: lerp(st.A.freq, st.B.freq, st.t), alpha});
      st.drawn = true;
    } else if (st.drawn) { eng.frame({draw: false}); st.drawn = false; }

    const moving = st.morph || st.light < 1 || Math.abs(st.ox) + Math.abs(st.oy) > 0.5 || Math.abs(st.oz) > 0.01 || Math.abs(st.os - 1) > 0.002 || Math.abs(st.scrollV) > 0.05;
    const alive = !reduce && onScreen;
    if (!document.hidden && (moving || alive)) requestAnimationFrame(step);
    else running = false;
  }
  function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); } }

  onResize(true);
  kick();
  return {
    morphTo, sequence, kick,
    setHero(p) { st.hero = clamp01(p); kick(); },
    get light() { return st.light; },
    remove(el) { const i = anchors.findIndex((a) => a.el === el); if (i < 0) return; const [g] = anchors.splice(i, 1); if (st.active === g) st.active = heroA; kick(); },
  };
}
function smoothClamp(x, a, b) { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
