// CVRCVMO · Cromo líquido en tiempo real (WebGL puro, sin librerías).
// Un solo cuerpo de metal que nunca se corta: se transforma.
//   estrella sólida → aro de estrella → C cursiva (logo) → ▶ video → espiral (diseño) → celular (web) → aro (garantía)
// La geometría es un tubo con sección variable; la estrella sólida es el mismo tubo "inflado" hacia el centro,
// así que cualquier forma puede convertirse en cualquier otra con el mismo número de vértices.

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = {
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  back: (t) => { const c = 1.45; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};

/* ------------------------------------------------------------------ curvas */

// Catmull-Rom centrípeta: pasa por todos los puntos y no hace bucles raros.
function catmull(P, closed, per = 28) {
  const n = P.length, out = [];
  const get = (i) => {
    if (closed) return P[(i + n) % n];
    if (i < 0) return P[0].map((v, k) => 2 * v - P[1][k]);
    if (i >= n) return P[n - 1].map((v, k) => 2 * v - P[n - 2][k]);
    return P[i];
  };
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const d = (a, b) => Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 0.5) + 1e-6;
    const t0 = 0, t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    for (let s = 0; s < per; s++) {
      const t = t1 + (t2 - t1) * (s / per);
      const L = (a, b, ta, tb) => a.map((v, k) => ((tb - t) * v + (t - ta) * b[k]) / (tb - ta));
      const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
      const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
      out.push(L(B1, B2, t1, t2));
    }
  }
  if (!closed) out.push(P[n - 1].slice());
  return out;
}

// Reparte M puntos a la misma distancia a lo largo de la curva.
function resample(poly, M, closed) {
  const pts = closed ? poly.concat([poly[0]]) : poly;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  const total = cum[cum.length - 1], out = new Float32Array(M * 3);
  let k = 0;
  for (let i = 0; i < M; i++) {
    const s = closed ? (i / M) * total : (i / (M - 1)) * total;
    while (k < cum.length - 2 && cum[k + 1] < s) k++;
    const t = (s - cum[k]) / Math.max(1e-9, cum[k + 1] - cum[k]);
    for (let c = 0; c < 3; c++) out[i * 3 + c] = lerp(pts[k][c], pts[k + 1][c], t);
  }
  return out;
}

function smoothPoly(P, iterations, closed, k = 0.5) {
  let a = P.map((p) => p.slice());
  for (let it = 0; it < iterations; it++) {
    const b = a.map((p) => p.slice());
    for (let i = 0; i < a.length; i++) {
      if (!closed && (i === 0 || i === a.length - 1)) continue;
      const p = a[(i - 1 + a.length) % a.length], q = a[(i + 1) % a.length];
      for (let c = 0; c < 3; c++) b[i][c] = a[i][c] + k * ((p[c] + q[c]) / 2 - a[i][c]);
    }
    a = b;
  }
  return a;
}

// Polígono con esquinas de radio fijo (arcos exactos), recorrido en el orden dado.
function roundedPolygon(V, rad) {
  const out = [], n = V.length;
  for (let i = 0; i < n; i++) {
    const p = V[(i - 1 + n) % n], c = V[i], q = V[(i + 1) % n];
    const d1 = [p[0] - c[0], p[1] - c[1]], d2 = [q[0] - c[0], q[1] - c[1]];
    const l1 = Math.hypot(...d1), l2 = Math.hypot(...d2);
    const u1 = [d1[0] / l1, d1[1] / l1], u2 = [d2[0] / l2, d2[1] / l2];
    const ang = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1])));
    const t = rad / Math.tan(ang / 2);
    const a = [c[0] + u1[0] * t, c[1] + u1[1] * t], b = [c[0] + u2[0] * t, c[1] + u2[1] * t];
    const bis = [u1[0] + u2[0], u1[1] + u2[1]], bl = Math.hypot(...bis);
    const h = rad / Math.sin(ang / 2), o = [c[0] + bis[0] / bl * h, c[1] + bis[1] / bl * h];
    let a0 = Math.atan2(a[1] - o[1], a[0] - o[0]), a1 = Math.atan2(b[1] - o[1], b[0] - o[0]);
    let da = a1 - a0; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
    for (let s = 0; s <= 16; s++) { const aa = a0 + da * (s / 16); out.push([o[0] + Math.cos(aa) * rad, o[1] + Math.sin(aa) * rad, 0]); }
  }
  return out;
}

// Todas las formas cerradas empiezan arriba y van en sentido contrario a las manecillas: así se corresponden al transformarse.
function startAtTop(poly) {
  let best = 0;
  poly.forEach((p, i) => { if (p[1] > poly[best][1] + 1e-9 || (Math.abs(p[1] - poly[best][1]) < 1e-9 && Math.abs(p[0]) < Math.abs(poly[best][0]))) best = i; });
  return poly.slice(best).concat(poly.slice(0, best));
}

function buildShapes(M) {
  const S = {};

  // Estrella de 4 puntas (más alta que ancha, lados cóncavos, puntas apenas redondeadas)
  const tips = [[0, 1.1, 0], [-0.86, 0, 0], [0, -1.1, 0], [0.86, 0, 0]];
  let star = [];
  for (let k = 0; k < 4; k++) {
    const A = tips[k], B = tips[(k + 1) % 4], C = [(A[0] + B[0]) * 0.27, (A[1] + B[1]) * 0.27, 0];
    for (let s = 0; s < 90; s++) {
      const u = s / 90;
      star.push([0, 1, 2].map((c) => (1 - u) * (1 - u) * A[c] + 2 * (1 - u) * u * C[c] + u * u * B[c]));
    }
  }
  star = smoothPoly(star, 70, true);
  const O = resample(star, M, true);
  const ringP = O.map((v) => v * 0.87);
  S.star = {P: ringP, O, a: 0.09, b: 0.09, H: 0.4, s: 1, open: 0};
  S.ring = {P: ringP, O, a: 0.088, b: 0.088, H: 0.32, s: 0, open: 0};

  // C cursiva de un solo trazo: espiral arriba, panza grande y cola con lazo. z separa los cruces.
  const C = [
    [0.26, 0.40, 0], [0.52, 0.58, 0], [0.68, 0.84, 0], [0.58, 1.05, -0.02], [0.32, 1.08, -0.07], [0.10, 0.94, -0.05],
    [0.10, 0.70, 0], [0.30, 0.62, 0.04], [0.46, 0.76, 0.08], [0.36, 0.98, 0.1], [0.04, 1.06, 0.06], [-0.38, 0.94, 0],
    [-0.68, 0.56, 0], [-0.76, 0.0, 0], [-0.62, -0.58, 0], [-0.24, -0.97, 0], [0.20, -1.03, -0.05], [0.58, -0.86, -0.08],
    [0.72, -0.56, -0.02], [0.54, -0.40, 0.03], [0.36, -0.54, 0.07], [0.46, -0.82, 0.1], [0.70, -1.0, 0.06], [0.92, -0.96, 0.02],
  ].map(([x, y, z]) => [x - 0.08 + y * 0.1, y * 0.98, z]); // ligera inclinación itálica
  S.c = {P: resample(catmull(C, false), M, false), a: 0.066, b: 0.066, H: 0.32, s: 0, open: 1};

  // ▶ Video: triángulo redondeado
  const tri = roundedPolygon([[-0.62, 0.92], [-0.62, -0.92], [0.94, 0]], 0.2).map(([x, y, z]) => [x - 0.06, y, z]);
  S.play = {P: resample(startAtTop(tri), M, true), a: 0.085, b: 0.085, H: 0.32, s: 0, open: 0};

  // Espiral áurea (diseño): abierta, sube un poco en z para no tocarse
  const sp = [];
  const turns = 2.35 * TAU;
  for (let i = 0; i <= 240; i++) {
    const t = i / 240, th = t * turns, r = 0.07 * Math.exp(0.3063 * th);
    sp.push([Math.cos(th + 2.4) * r, Math.sin(th + 2.4) * r, (t - 0.5) * 0.2]);
  }
  const spMax = Math.max(...sp.map((p) => Math.hypot(p[0], p[1])));
  const spP = sp.map(([x, y, z]) => [x / spMax * 1.06 + 0.1, y / spMax * 1.06 - 0.08, z]);
  S.spiral = {P: resample(spP, M, false), a: 0.07, b: 0.07, H: 0.32, s: 0, open: 1};

  // Celular (web adaptada a celular): rectángulo vertical con esquinas muy redondeadas
  const ph = [];
  const w = 0.56, h = 1.0, r = 0.26;
  const corners = [[w - r, h - r, 0], [-(w - r), h - r, Math.PI / 2], [-(w - r), -(h - r), Math.PI], [w - r, -(h - r), 1.5 * Math.PI]];
  corners.forEach(([cx, cy, a0]) => { for (let s = 0; s <= 24; s++) { const a = a0 + (s / 24) * (Math.PI / 2); ph.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0]); } });
  S.phone = {P: resample(startAtTop(ph), M, true), a: 0.08, b: 0.08, H: 0.32, s: 0, open: 0};

  // Aro (sello de garantía)
  const ci = [];
  for (let i = 0; i < 256; i++) { const a = Math.PI / 2 + (i / 256) * TAU; ci.push([Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0]); }
  S.torus = {P: resample(ci, M, true), a: 0.13, b: 0.13, H: 0.32, s: 0, open: 0};

  return S;
}

/* ------------------------------------------------------------- geometría */

function makeTube(M, K) {
  const n = M * K;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const idx = new Uint16Array(M * K * 6);
  let c = 0;
  for (let i = 0; i < M; i++) {
    for (let j = 0; j < K; j++) {
      const a = i * K + j, b = ((i + 1) % M) * K + j, d = i * K + ((j + 1) % K), e = ((i + 1) % M) * K + ((j + 1) % K);
      idx[c++] = a; idx[c++] = b; idx[c++] = e; idx[c++] = a; idx[c++] = e; idx[c++] = d;
    }
  }
  const T = new Float32Array(M * 3), Nn = new Float32Array(M * 3), Bn = new Float32Array(M * 3), CEN = new Float32Array(M * 3);
  const cosA = new Float32Array(K), sinA = new Float32Array(K), cosT = new Float32Array(K), thetaArr = new Float32Array(K);
  for (let j = 0; j < K; j++) { const th = (j / K) * TAU, al = Math.PI / 2 - th; thetaArr[j] = th; cosA[j] = Math.cos(al); sinA[j] = Math.sin(al); cosT[j] = Math.cos(th); }

  // st: {A, B, t} formas y mezcla
  function update(A, B, t) {
    const a = lerp(A.a, B.a, t), b = lerp(A.b, B.b, t), H = lerp(A.H, B.H, t), s = lerp(A.s, B.s, t);
    const open = lerp(A.open, B.open, t), capW = smooth(0, 0.22, open);
    const O = A.O || B.O;
    const PA = A.P, PB = B.P;
    for (let i = 0; i < M; i++) for (let c = 0; c < 3; c++) CEN[i * 3 + c] = lerp(PA[i * 3 + c], PB[i * 3 + c], t);
    // marcos de cada anillo
    for (let i = 0; i < M; i++) {
      const ip = (i + 1) % M, im = (i - 1 + M) % M;
      let tx = CEN[ip * 3] - CEN[im * 3], ty = CEN[ip * 3 + 1] - CEN[im * 3 + 1], tz = CEN[ip * 3 + 2] - CEN[im * 3 + 2];
      if (open > 0 && (i === 0 || i === M - 1)) {
        const i0 = i === 0 ? 0 : M - 2, i1 = i0 + 1;
        const ox = CEN[i1 * 3] - CEN[i0 * 3], oy = CEN[i1 * 3 + 1] - CEN[i0 * 3 + 1], oz = CEN[i1 * 3 + 2] - CEN[i0 * 3 + 2];
        tx = lerp(tx, ox, open); ty = lerp(ty, oy, open); tz = lerp(tz, oz, open);
      }
      let l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      // B = Z sin la componente tangente; N = T × B (hacia afuera en curvas antihorarias)
      let bx = -tz * tx, by = -tz * ty, bz = 1 - tz * tz;
      l = Math.hypot(bx, by, bz) || 1; bx /= l; by /= l; bz /= l;
      const nx = ty * bz - tz * by, ny = tz * bx - tx * bz, nz = tx * by - ty * bx;
      T[i * 3] = tx; T[i * 3 + 1] = ty; T[i * 3 + 2] = tz;
      Nn[i * 3] = nx; Nn[i * 3 + 1] = ny; Nn[i * 3 + 2] = nz;
      Bn[i * 3] = bx; Bn[i * 3 + 1] = by; Bn[i * 3 + 2] = bz;
    }
    // vértices
    const cap = 7;
    for (let i = 0; i < M; i++) {
      let taper = 1;
      if (capW > 0) {
        const e = Math.min(i, M - 1 - i);
        if (e < cap) { const u = e / cap; taper = lerp(1, Math.sqrt(Math.max(0, 1 - (1 - u) * (1 - u))), capW); }
      }
      const ai = a * taper, bi = b * taper;
      const cx = CEN[i * 3], cy = CEN[i * 3 + 1], cz = CEN[i * 3 + 2];
      let dx = 0, dy = 0, R = 0;
      if (s > 0 && O) { const ox = O[i * 3], oy = O[i * 3 + 1]; R = Math.hypot(ox, oy); dx = ox / (R || 1); dy = oy / (R || 1); }
      for (let j = 0; j < K; j++) {
        const v = (i * K + j) * 3;
        let x = cx + Nn[i * 3] * ai * cosA[j] + Bn[i * 3] * bi * sinA[j];
        let y = cy + Nn[i * 3 + 1] * ai * cosA[j] + Bn[i * 3 + 1] * bi * sinA[j];
        let z = cz + Nn[i * 3 + 2] * ai * cosA[j] + Bn[i * 3 + 2] * bi * sinA[j];
        if (s > 0) {
          // estrella inflada: en cada plano radial, perfil de domo; la otra mitad del anillo se esconde en el eje
          const th = thetaArr[j];
          const rho = th <= Math.PI ? R * Math.pow(Math.sin(th), 0.8) : 0;
          const zc = cosT[j];
          const zs = H * Math.sign(zc) * Math.pow(Math.abs(zc), 0.75);
          x = lerp(x, dx * rho, s); y = lerp(y, dy * rho, s); z = lerp(z, zs, s);
        }
        pos[v] = x; pos[v + 1] = y; pos[v + 2] = z;
      }
    }
    // normales por diferencias en la malla
    for (let i = 0; i < M; i++) {
      let ip = (i + 1) % M, im = (i - 1 + M) % M;
      if (open > 0.5) { if (i === 0) im = 0; if (i === M - 1) ip = M - 1; }
      for (let j = 0; j < K; j++) {
        const jp = (j + 1) % K, jm = (j - 1 + K) % K, v = (i * K + j) * 3;
        const u0 = (ip * K + j) * 3, u1 = (im * K + j) * 3, w0 = (i * K + jp) * 3, w1 = (i * K + jm) * 3;
        const ux = pos[u0] - pos[u1], uy = pos[u0 + 1] - pos[u1 + 1], uz = pos[u0 + 2] - pos[u1 + 2];
        const wx = pos[w0] - pos[w1], wy = pos[w0 + 1] - pos[w1 + 1], wz = pos[w0 + 2] - pos[w1 + 2];
        let nx = wy * uz - wz * uy, ny = wz * ux - wx * uz, nz = wx * uy - wy * ux;
        let l = Math.hypot(nx, ny, nz);
        if (l < 1e-10) {
          nx = pos[v] - CEN[i * 3]; ny = pos[v + 1] - CEN[i * 3 + 1]; nz = pos[v + 2] - CEN[i * 3 + 2];
          l = Math.hypot(nx, ny, nz);
          if (l < 1e-10) { const sg = i < M / 2 ? -1 : 1; nx = T[i * 3] * sg; ny = T[i * 3 + 1] * sg; nz = T[i * 3 + 2] * sg; l = 1; }
        }
        nx /= l; ny /= l; nz /= l;
        if (s > 0 && (j === 0 || j === K / 2)) {
          const sg = j === 0 ? 1 : -1;
          nx = lerp(nx, 0, s); ny = lerp(ny, 0, s); nz = lerp(nz, sg, s);
          const q = Math.hypot(nx, ny, nz) || 1; nx /= q; ny /= q; nz /= q;
        }
        nor[v] = nx; nor[v + 1] = ny; nor[v + 2] = nz;
      }
    }
  }
  return {pos, nor, idx, update, count: idx.length};
}

function makeSphere(seg = 24) {
  const pos = [], nor = [], idx = [];
  for (let y = 0; y <= seg; y++) for (let x = 0; x <= seg * 2; x++) {
    const u = x / (seg * 2), v = y / seg, th = u * TAU, ph = v * Math.PI;
    const p = [Math.cos(th) * Math.sin(ph), Math.cos(ph), Math.sin(th) * Math.sin(ph)];
    pos.push(...p); nor.push(...p);
  }
  const row = seg * 2 + 1;
  for (let y = 0; y < seg; y++) for (let x = 0; x < seg * 2; x++) { const a = y * row + x; idx.push(a, a + row, a + row + 1, a, a + row + 1, a + 1); }
  return {pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint16Array(idx), count: idx.length};
}

/* ------------------------------------------------------------------- GL */

const VS = `
attribute vec3 aPos; attribute vec3 aNor;
uniform mat4 uModel; uniform mat4 uVP; uniform mat3 uNM;
varying vec3 vPos; varying vec3 vNor;
void main(){ vec4 w = uModel * vec4(aPos, 1.0); vPos = w.xyz; vNor = uNM * aNor; gl_Position = uVP * w; }`;

// Estudio procedural: el cromo no tiene color propio, todo lo que se ve es el reflejo de este entorno.
const FS = `
precision highp float;
varying vec3 vPos; varying vec3 vNor;
uniform vec3 uCam; uniform float uDark; uniform float uTime; uniform float uMode; uniform float uAlpha; uniform vec2 uTilt;
const vec3 ORANGE = vec3(1.0, 0.36, 0.12);
float box(float x, float c, float w, float f){ return 1.0 - smoothstep(w, w + f, abs(x - c)); }
vec3 env(vec3 r){
  float az = atan(r.x, r.z) + uTime * 0.07 + uTilt.x * 0.6;
  float el = asin(clamp(r.y, -1.0, 1.0)) + uTilt.y * 0.25;
  az = mod(az + 3.14159265, 6.2831853) - 3.14159265;
  // --- estudio claro (como la referencia: cromo sobre blanco, con negros que dibujan el volumen) ---
  vec3 L = mix(vec3(0.74, 0.74, 0.76), vec3(1.04), smoothstep(-0.02, 0.8, el));
  L = mix(L, vec3(0.07, 0.07, 0.08), smoothstep(-0.02, -0.38, el));       // piso oscuro: la mitad baja del tubo
  L += vec3(0.22) * box(el, -0.55, 0.08, 0.12);                           // reflejo suave del piso
  L *= 1.0 - 0.9 * box(el, 0.42, 0.025, 0.05) * box(az, 0.0, 2.2, 0.5);    // franja negra alta
  L *= 1.0 - 0.95 * box(az, 1.85, 0.34, 0.2) * box(el, 0.2, 0.7, 0.2);     // banderas negras a los lados
  L *= 1.0 - 0.95 * box(az, -2.0, 0.3, 0.2) * box(el, 0.1, 0.75, 0.2);
  L *= 1.0 - 0.8 * box(az, 3.14, 0.4, 0.3);
  L += vec3(1.8) * box(el, 0.95, 0.3, 0.12) * box(az, 0.0, 1.0, 0.3);     // softbox cenital
  L += vec3(2.2) * box(az, 0.95, 0.06, 0.04) * box(el, 0.22, 0.5, 0.12);  // tira derecha
  L += vec3(1.7) * box(az, -1.05, 0.08, 0.05) * box(el, 0.2, 0.55, 0.12); // tira izquierda
  L += ORANGE * 1.3 * box(az, 2.45, 0.12, 0.10) * box(el, 0.2, 0.55, 0.2); // acento naranja
  // --- estudio oscuro (luces bajas, acento naranja) ---
  vec3 D = vec3(0.016, 0.016, 0.018) + vec3(0.09, 0.09, 0.1) * smoothstep(0.0, 0.9, el);
  D += vec3(0.06) * smoothstep(-0.7, 0.0, el) * smoothstep(0.25, 0.0, el);
  D += vec3(2.8) * box(el, 0.98, 0.2, 0.1) * box(az, 0.1, 0.9, 0.25);       // tira cenital blanca
  D += vec3(2.0) * box(az, -1.15, 0.07, 0.05) * box(el, 0.2, 0.55, 0.15);   // filo blanco izquierdo
  D += vec3(0.9) * box(az, -0.35, 0.25, 0.3) * box(el, 0.35, 0.25, 0.25);   // panel tenue al frente
  D += ORANGE * 3.4 * box(az, 1.2, 0.1, 0.07) * box(el, 0.15, 0.6, 0.2);    // tira naranja
  D += ORANGE * 1.6 * box(az, 2.9, 0.45, 0.3) * box(el, 0.0, 0.4, 0.3);     // contraluz naranja
  D += vec3(0.4) * box(el, -0.03, 0.012, 0.03);
  return mix(L, D, uDark);
}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec3 N = normalize(vNor);
  vec3 V = normalize(uCam - vPos);
  if (dot(N, V) < 0.0) N = -N;
  vec3 R = reflect(-V, N);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  vec3 e = env(R);
  if (uMode < 0.5) {
    float fr = pow(1.0 - ndv, 5.0);
    vec3 F = mix(vec3(0.90, 0.91, 0.93), vec3(1.0), fr);
    vec3 col = aces(e * F * 1.05);
    gl_FragColor = vec4(pow(col, vec3(1.0 / 2.2)) * uAlpha, uAlpha);
  } else {
    float fr = 0.06 + 0.94 * pow(1.0 - ndv, 3.0);
    vec3 col = aces(e * 1.1);
    col = pow(col, vec3(1.0 / 2.2));
    float a = clamp(fr * 0.95 + 0.04, 0.0, 1.0) * uAlpha;
    gl_FragColor = vec4(col * a, a);
  }
}`;

const SHADOW_VS = `attribute vec2 aQ; uniform vec4 uRect; varying vec2 vQ; void main(){ vQ = aQ; gl_Position = vec4(uRect.xy + aQ * uRect.zw, 0.0, 1.0); }`;
const SHADOW_FS = `precision mediump float; varying vec2 vQ; uniform float uA; void main(){ float d = length(vQ); float a = uA * smoothstep(1.0, 0.0, d); a *= a; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }`;

function compile(gl, vs, fs) {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}

// matrices (column-major)
function persp(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function rot3(rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  // R = Rx · Ry · Rz (filas)
  const r = [
    [cy * cz, -cy * sz, sy],
    [cx * sz + sx * sy * cz, cx * cz - sx * sy * sz, -sx * cy],
    [sx * sz - cx * sy * cz, sx * cz + cx * sy * sz, cx * cy],
  ];
  return r;
}
function model(px, py, pz, r, s) {
  return new Float32Array([
    r[0][0] * s, r[1][0] * s, r[2][0] * s, 0,
    r[0][1] * s, r[1][1] * s, r[2][1] * s, 0,
    r[0][2] * s, r[1][2] * s, r[2][2] * s, 0,
    px, py, pz, 1,
  ]);
}
const nmat = (r) => new Float32Array([r[0][0], r[1][0], r[2][0], r[0][1], r[1][1], r[2][1], r[0][2], r[1][2], r[2][2]]);

/* -------------------------------------------------------------- motor */

export function crearCromo(canvas, opts = {}) {
  const gl = canvas.getContext('webgl', {antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: !!opts.preserve, powerPreference: 'high-performance'});
  if (!gl) return null;
  const small = opts.quality === 'low';
  const M = small ? 200 : 300, K = small ? 26 : 36;
  const prog = compile(gl, VS, FS), sprog = compile(gl, SHADOW_VS, SHADOW_FS);
  const loc = {};
  ['uModel', 'uVP', 'uNM', 'uCam', 'uDark', 'uTime', 'uMode', 'uAlpha', 'uTilt'].forEach((n) => (loc[n] = gl.getUniformLocation(prog, n)));
  const aPos = gl.getAttribLocation(prog, 'aPos'), aNor = gl.getAttribLocation(prog, 'aNor');
  const sLoc = {uRect: gl.getUniformLocation(sprog, 'uRect'), uA: gl.getUniformLocation(sprog, 'uA'), aQ: gl.getAttribLocation(sprog, 'aQ')};
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const upload = (geo, dynamic) => {
    const b = {pos: gl.createBuffer(), nor: gl.createBuffer(), idx: gl.createBuffer(), count: geo.count, geo};
    gl.bindBuffer(gl.ARRAY_BUFFER, b.pos); gl.bufferData(gl.ARRAY_BUFFER, geo.pos, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.nor); gl.bufferData(gl.ARRAY_BUFFER, geo.nor, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);
    return b;
  };
  const refresh = (b) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, b.pos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.geo.pos);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.nor); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.geo.nor);
  };

  const shapes = buildShapes(M);
  const bodyGeo = makeTube(M, K);
  bodyGeo.update(shapes.c, shapes.c, 0);
  const body = upload(bodyGeo, true);

  // satélites: piezas pequeñas del mismo estudio
  const SM = 120, SK = 18, smallShapes = buildShapes(SM);
  const starGeo = makeTube(SM, SK); starGeo.update(smallShapes.star, smallShapes.star, 0);
  const torusGeo = makeTube(SM, SK); torusGeo.update(smallShapes.torus, smallShapes.torus, 0);
  const sat = {star: upload(starGeo), torus: upload(torusGeo), sphere: upload(makeSphere(18))};

  let W = 1, H = 1, dpr = 1;
  const fov = (30 * Math.PI) / 180, camZ = 8;
  const halfH = Math.tan(fov / 2) * camZ;
  let VP = persp(fov, 1, 0.1, 50);
  function resize(w, h, ratio) {
    W = w; H = h; dpr = ratio;
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    VP = persp(fov, w / h, 0.1, 50);
    const view = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -camZ, 1]);
    // VP = P · V
    const P = VP, out = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + r] * view[c * 4 + k]; out[c * 4 + r] = s; }
    VP = out;
  }
  // px de pantalla → mundo en el plano z=0
  const toWorld = (x, y) => [((x / W) * 2 - 1) * halfH * (W / H), (1 - (y / H) * 2) * halfH];
  const pxToWorld = (px) => (px / H) * 2 * halfH;

  let lastShape = null;
  function setBody(A, B, t) {
    const key = A === B || t <= 0 ? 'a:' + A.id : t >= 1 ? 'a:' + B.id : null;
    if (key && key === lastShape) return;
    lastShape = key;
    bodyGeo.update(A, B, t);
    refresh(body);
  }
  Object.keys(shapes).forEach((k) => (shapes[k].id = k));

  function bind(b) {
    gl.bindBuffer(gl.ARRAY_BUFFER, b.pos); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.nor); gl.enableVertexAttribArray(aNor); gl.vertexAttribPointer(aNor, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.idx);
  }

  // Dibuja un cuadro. items: [{mesh, x,y,z, rx,ry,rz, s, glass, alpha}] en mundo
  function frame({items, dark = 0, time = 0, tilt = [0, 0], shadow = null}) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    if (shadow && shadow.a > 0.002) {
      gl.useProgram(sprog);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(sLoc.aQ); gl.vertexAttribPointer(sLoc.aQ, 2, gl.FLOAT, false, 0, 0);
      gl.uniform4f(sLoc.uRect, (shadow.x / W) * 2 - 1, 1 - (shadow.y / H) * 2, shadow.w / W, shadow.h / H);
      gl.uniform1f(sLoc.uA, shadow.a);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(sLoc.aQ);
    }
    gl.useProgram(prog);
    gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(loc.uVP, false, VP);
    gl.uniform3f(loc.uCam, 0, 0, camZ);
    gl.uniform1f(loc.uDark, dark);
    gl.uniform1f(loc.uTime, time);
    gl.uniform2f(loc.uTilt, tilt[0], tilt[1]);
    const ordered = items.filter((it) => it.alpha > 0.003 && it.s > 0.0001).sort((a, b) => (a.glass ? 1 : 0) - (b.glass ? 1 : 0));
    for (const it of ordered) {
      const r = rot3(it.rx || 0, it.ry || 0, it.rz || 0);
      gl.uniformMatrix4fv(loc.uModel, false, model(it.x, it.y, it.z || 0, r, it.s));
      gl.uniformMatrix3fv(loc.uNM, false, nmat(r));
      gl.uniform1f(loc.uMode, it.glass ? 1 : 0);
      gl.uniform1f(loc.uAlpha, it.alpha);
      if (it.glass || it.alpha < 0.999) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(!it.glass); }
      else { gl.disable(gl.BLEND); gl.depthMask(true); }
      bind(it.mesh);
      gl.drawElements(gl.TRIANGLES, it.mesh.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.depthMask(true);
  }

  return {gl, shapes, body, sat, resize, frame, setBody, toWorld, pxToWorld, get size() { return {W, H, dpr}; }};
}

/* ---------------------------------------------------------- director
   Lee los anclajes del DOM ([data-cromo="forma"]) y lleva al cuerpo de cromo de uno a otro:
   vuela con resorte, se transforma girando (el canto esconde el cambio, como en la referencia) y
   refleja un estudio claro u oscuro según la sección. */

export function dirigirCromo(canvas, {reduce = false, onReady} = {}) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const lowEnd = coarse && (navigator.hardwareConcurrency || 4) <= 4;
  let eng;
  try { eng = crearCromo(canvas, {quality: coarse ? 'low' : 'high'}); } catch (e) { console.warn('cromo:', e); eng = null; }
  if (!eng) { document.documentElement.classList.add('no-webgl'); return null; }
  document.documentElement.classList.add('webgl');

  let ratio = Math.min(devicePixelRatio || 1, lowEnd ? 1.25 : coarse ? 1.6 : 1.75);
  let vw = 0, vh = 0;
  function onResize(force) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!force && w === vw && Math.abs(h - vh) < 120) return;
    vw = w; vh = h; eng.resize(w, h, ratio); dirty = true;
  }

  const anchors = [...document.querySelectorAll('[data-cromo]')].map((el) => ({
    el, shape: el.dataset.cromo, dark: !!el.closest('[data-theme="dark"]'), hero: el.hasAttribute('data-cromo-hero'), rect: null, vis: false,
  }));
  if (!anchors.length) return null;

  const S = eng.shapes;
  const st = {
    active: anchors[0], A: S.star, B: S.star, t: 1, morph: null, queue: [],
    spin: 0, ox: 0, oy: 0, os: 1, dark: anchors[0].dark ? 1 : 0,
    pointer: [0, 0], tilt: [0, 0], scrollV: 0, lastScroll: scrollY, appear: reduce ? 1 : 0, intro: !reduce, introT: 0,
    sat: 0, time: 0, idle: 0,
  };
  let dirty = true, running = false, last = performance.now();

  function morphTo(key, dur = 1.5, turns = 1) {
    const to = S[key] || S.c;
    if (reduce) { st.A = st.B = to; st.t = 1; st.morph = null; st.queue = []; dirty = true; return; }
    // solo importa la forma de la sección actual: si ya va en camino a otra, se descartan las intermedias
    st.queue = [{to, dur, turns}];
    if (!st.morph) next();
  }
  function next() {
    const m = st.queue.shift();
    if (!m) { st.morph = null; return; }
    const cur = st.t >= 1 ? st.B : st.A;
    if (m.to === cur && !m.force) { next(); return; }
    st.A = cur; st.B = m.to; st.t = 0;
    st.morph = {dur: m.dur, el: 0, spin0: st.spin, turns: m.turns};
  }
  function sequence(list) { st.queue = []; list.forEach(([k, d, t]) => st.queue.push({to: S[k], dur: d, turns: t})); if (!st.morph) next(); }

  // intro del logo (portada): estrella sólida → se vacía en aro → se desenrolla en la C
  const heroA = anchors.find((a) => a.hero) || anchors[0];
  st.active = heroA;
  if (reduce) { st.A = st.B = S[heroA.shape]; }
  else { st.A = st.B = S.star; }

  // reacciones: cursor, giroscopio, scroll
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') st.pointer = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]; }, {passive: true});
  let gyro = false;
  const onOrient = (e) => {
    if (e.gamma == null) return;
    gyro = true;
    st.pointer = [Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 45) / 30))];
  };
  if (!reduce && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission !== 'function') addEventListener('deviceorientation', onOrient, {passive: true});
  const askGyro = () => {
    if (reduce || gyro || typeof DeviceOrientationEvent === 'undefined' || typeof DeviceOrientationEvent.requestPermission !== 'function') return;
    DeviceOrientationEvent.requestPermission().then((s) => { if (s === 'granted') addEventListener('deviceorientation', onOrient, {passive: true}); }).catch(() => {});
  };
  // tocar el logo: vuelve a ser estrella y regresa (y en iPhone pide permiso para moverse con el celular)
  anchors.forEach((a) => {
    a.el.addEventListener('click', () => {
      askGyro();
      if (reduce || st.intro) return;
      const home = a.shape;
      if (a.shape === 'star') sequence([['ring', 1.2, 1], ['c', 1.5, 1], ['ring', 1.4, 1], ['star', 1.2, 1]]);
      else sequence([['star', 1.4, 1], ['ring', 1.1, 1], [home, 1.5, 1]]);
      kick();
    });
  });
  addEventListener('resize', () => { onResize(); kick(); });
  addEventListener('scroll', () => kick(), {passive: true});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  function measure() {
    for (const a of anchors) {
      const r = a.el.getBoundingClientRect();
      a.rect = r; a.vis = r.bottom > -40 && r.top < vh + 40 && r.width > 0;
    }
  }
  function pick() {
    const mid = vh * 0.5;
    let best = null, bd = Infinity;
    for (const a of anchors) {
      if (!a.vis) continue;
      const d = Math.abs(a.rect.top + a.rect.height / 2 - mid) - (a === st.active ? 80 : 0);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  const ease3 = ease.inOut;
  function step(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    st.time += dt;
    measure();

    // anclaje activo
    const cand = pick();
    if (cand && cand !== st.active && !st.intro) {
      const prev = st.active, pr = prev.rect, cr = cand.rect;
      // el cuerpo sale de donde estaba: guardamos la diferencia y se disuelve con un resorte
      const bx = pr.left + pr.width / 2 + st.ox, by = pr.top + pr.height / 2 + st.oy, bs = pr.height * st.os;
      st.ox = bx - (cr.left + cr.width / 2); st.oy = by - (cr.top + cr.height / 2); st.os = bs / Math.max(1, cr.height);
      if (reduce) { st.ox = st.oy = 0; st.os = 1; }
      st.active = cand;
      morphTo(cand.shape, 1.35, 1);
    }
    const A = st.active, r = A.rect;

    // intro
    if (st.intro) {
      st.introT += dt;
      st.appear = ease.back(clamp01(st.introT / 1.0));
      if (st.introT > 0.7 && !st.introQueued) { st.introQueued = true; sequence([['ring', 1.25, 1], [A.shape, 1.7, 1]]); }
      if (st.introQueued && !st.morph && !st.queue.length) { st.intro = false; }
    }

    // resorte de vuelo
    const k = reduce ? 1 : 1 - Math.exp(-dt * 3.2);
    st.ox -= st.ox * k; st.oy -= st.oy * k; st.os += (1 - st.os) * k;

    // morph
    let spinAdd = 0;
    if (st.morph) {
      const m = st.morph;
      m.el += dt;
      const p = clamp01(m.el / m.dur);
      st.t = ease3(clamp01((p - 0.08) / 0.84));
      spinAdd = ease3(p) * TAU * m.turns;
      st.spinNow = m.spin0 + spinAdd;
      if (p >= 1) { st.spin = (m.spin0 + TAU * m.turns) % TAU; st.t = 1; st.morph = null; next(); }
    }
    eng.setBody(st.A, st.B, st.t);

    // tema del estudio
    st.dark += ((A.dark ? 1 : 0) - st.dark) * (reduce ? 1 : 1 - Math.exp(-dt * 2.5));

    // entrada: velocidad de scroll y cursor
    const sv = scrollY - st.lastScroll; st.lastScroll = scrollY;
    st.scrollV += (Math.max(-60, Math.min(60, sv)) - st.scrollV) * 0.12;
    const kp = 1 - Math.exp(-dt * 4);
    st.tilt[0] += (st.pointer[0] - st.tilt[0]) * kp;
    st.tilt[1] += (st.pointer[1] - st.tilt[1]) * kp;

    const T = st.time, calm = reduce ? 0 : 1;
    const cx = r.left + r.width / 2 + st.ox, cy = r.top + r.height / 2 + st.oy;
    const hpx = r.height * st.os;
    const [wx, wy] = eng.toWorld(cx, cy + Math.sin(T * 0.9) * hpx * 0.012 * calm);
    const scale = (eng.pxToWorld(hpx) / 2.25) * st.appear;
    const rotY = (st.morph ? st.spinNow : st.spin) + calm * (Math.sin(T * 0.55) * 0.32 + st.tilt[0] * 0.55 + st.scrollV * 0.012);
    const rotX = calm * (Math.sin(T * 0.43) * 0.1 + st.tilt[1] * 0.3 - st.scrollV * 0.004);
    const rotZ = calm * Math.sin(T * 0.5 + 1) * 0.05;

    const items = [{mesh: eng.body, x: wx, y: wy, z: 0, rx: rotX, ry: rotY, rz: rotZ, s: scale, alpha: 1}];

    // satélites de la portada
    const heroVis = heroA.vis;
    const satTarget = st.active === heroA && heroVis && !st.intro ? 1 : 0;
    st.sat += (satTarget - st.sat) * (reduce ? 1 : 1 - Math.exp(-dt * 2.2));
    if (st.sat > 0.01 && heroA.rect) {
      const hr = heroA.rect, unit = eng.pxToWorld(hr.height) / 2;
      const [hx, hy] = eng.toWorld(hr.left + hr.width / 2, hr.top + hr.height / 2);
      const mobile = vw < 760;
      const list = mobile ? SAT_MOBILE : SAT;
      list.forEach((p, i) => {
        const e = ease.back(clamp01(st.sat * 1.4 - i * 0.12));
        const par = p.z * 0.5 + 0.6;
        items.push({
          mesh: eng.sat[p.m], glass: p.glass,
          x: hx + p.x * unit + st.tilt[0] * par * 0.25 * calm,
          y: hy + p.y * unit + Math.sin(T * p.f + i) * 0.05 * unit * calm - st.tilt[1] * par * 0.15 * calm,
          z: p.z,
          rx: p.rx + T * 0.3 * calm * p.sp, ry: T * 0.5 * calm * p.sp + i, rz: p.rz,
          s: p.s * unit * e, alpha: clamp01(st.sat * 1.5),
        });
      });
    }

    // sombra de contacto (solo con luz clara)
    const shadow = {x: cx, y: cy + hpx * 0.6, w: hpx * 0.42 * st.appear, h: hpx * 0.05 * st.appear, a: 0.16 * (1 - st.dark) * st.appear};

    const onScreen = cy + hpx > -50 && cy - hpx < vh + 50;
    if (onScreen || st.sat > 0.01) {
      eng.frame({items: onScreen ? items : items.slice(1), dark: st.dark, time: T, tilt: st.tilt, shadow: onScreen ? shadow : null});
      st.drawn = true;
    } else if (st.drawn || dirty) {
      // fuera de cuadro: se limpia el lienzo una vez para no dejar el último cuadro encima del texto
      eng.frame({items: [], dark: st.dark, time: T});
      st.drawn = false;
    }
    dirty = false;

    // ¿seguir animando?
    const moving = st.morph || st.intro || Math.abs(st.ox) + Math.abs(st.oy) > 0.5 || Math.abs(st.os - 1) > 0.002 || Math.abs(st.scrollV) > 0.05;
    const alive = !reduce && (onScreen || st.sat > 0.01);
    if (!document.hidden && (moving || alive)) requestAnimationFrame(step);
    else running = false;
  }
  function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); } }

  onResize(true);
  kick();
  onReady && onReady();
  function remove(el) {
    const i = anchors.findIndex((a) => a.el === el);
    if (i < 0) return;
    const [gone] = anchors.splice(i, 1);
    if (st.active === gone) st.active = heroA;
    kick();
  }
  return {morphTo, kick, sequence, remove};
}

// posiciones de los satélites alrededor del logo, en unidades de media altura del anclaje
const SAT = [
  {m: 'star', x: -0.8, y: 0.9, z: -0.6, s: 0.14, rx: 0.2, rz: 0.3, f: 0.7, sp: 1},
  {m: 'torus', x: 0.8, y: 0.66, z: -1.2, s: 0.3, rx: 1.0, rz: 0.4, f: 0.5, sp: 0.6, glass: true},
  {m: 'sphere', x: -0.86, y: -0.74, z: 0.4, s: 0.07, rx: 0, rz: 0, f: 0.9, sp: 0},
  {m: 'star', x: 0.92, y: -0.92, z: 0.2, s: 0.09, rx: -0.3, rz: -0.2, f: 0.8, sp: 1.3},
  {m: 'sphere', x: 0.3, y: -1.05, z: -2.0, s: 0.045, rx: 0, rz: 0, f: 0.6, sp: 0},
];
const SAT_MOBILE = [
  {m: 'star', x: -0.95, y: 0.55, z: -0.4, s: 0.14, rx: 0.2, rz: 0.3, f: 0.7, sp: 1},
  {m: 'torus', x: 0.9, y: 0.66, z: -1.0, s: 0.24, rx: 1.0, rz: 0.4, f: 0.5, sp: 0.6, glass: true},
  {m: 'sphere', x: 0.86, y: -0.7, z: 0.3, s: 0.07, rx: 0, rz: 0, f: 0.9, sp: 0},
];
