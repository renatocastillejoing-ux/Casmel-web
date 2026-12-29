// Materiales PBR y vegetación, hechos por código: cada material trae color, relieve (normales) y rugosidad
// calculados desde una misma altura. Las medidas van en metros. Lo usan la portada y el corte de los 7 oficios.
import {
  DataTexture, RGBAFormat, UnsignedByteType, RepeatWrapping, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, NoColorSpace,
  MeshStandardMaterial, CanvasTexture, BufferGeometry, Float32BufferAttribute, CylinderGeometry, Vector2, Vector3, Quaternion, DoubleSide,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const acota = (x) => Math.min(1, Math.max(0, x))
export const paso = (a, b, x) => { const u = acota((x - a) / (b - a)); return u * u * (3 - 2 * u) }
export function dado(s) { return (a = 0, b = 1) => a + (b - a) * ((s = (s * 16807) % 2147483647) / 2147483647) }

// Ruido que se repite sin costura cada P celdas
const rnd = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
export function ruido(x, y, P, s = 0, Q = P) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), m = (n, p) => ((n % p) + p) % p
  const i0 = m(i, P), i1 = m(i + 1, P), j0 = m(j, Q), j1 = m(j + 1, Q)
  return (rnd(i0, j0, s) * (1 - a) + rnd(i1, j0, s) * a) * (1 - b) + (rnd(i0, j1, s) * (1 - a) + rnd(i1, j1, s) * a) * b
}
export function fbm(u, v, P, oct = 5, s = 0, Q = P) { let r = 0, a = 0.5; for (let i = 0; i < oct; i++) { r += a * ruido(u * P, v * Q, P, s + i, Q); P *= 2; Q *= 2; a *= 0.5 } return r / (1 - 2 * a + a) }
// Piedras: distancia al centro más cercano [distancia, azar de la piedra]
function piedra(u, v, P, s, Q = P) {
  const x = u * P, y = v * Q, i = Math.floor(x), j = Math.floor(y); let d = 9, q = 0
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const m = ((i + a) % P + P) % P, n = ((j + b) % Q + Q) % Q, e = Math.hypot(i + a + 0.15 + 0.7 * rnd(m, n, s) - x, j + b + 0.15 + 0.7 * rnd(m, n, s + 1) - y); if (e < d) { d = e; q = rnd(m, n, s + 2) } }
  return [d, q]
}

/* fn(u, v, o) llena o = [r, g, b (0 a 255), altura (0 a 1), rugosidad (0 a 1)]. ancho y alto: metros que cubre la imagen */
function mapas(n, ancho, alto, relieve, fn, sinRepetirV = false, m = n) {
  const col = new Uint8Array(n * m * 4), nor = new Uint8Array(n * m * 4), rug = new Uint8Array(n * m * 4), H = new Float32Array(n * m), o = [0, 0, 0, 0, 0]
  for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < n; i++, k++) { fn((i + 0.5) / n, (j + 0.5) / m, o); for (let c = 0; c < 3; c++) col[k * 4 + c] = Math.max(0, Math.min(255, o[c])); col[k * 4 + 3] = rug[k * 4 + 3] = nor[k * 4 + 3] = 255; rug[k * 4 + 1] = acota(o[4]) * 255; H[k] = o[3] * relieve }
  const dx = (2 * ancho) / n, dy = (2 * alto) / m
  for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < n; i++, k++) {
    const a = (H[j * n + ((i + n - 1) % n)] - H[j * n + ((i + 1) % n)]) / dx, b = (H[((j + m - 1) % m) * n + i] - H[((j + 1) % m) * n + i]) / dy, l = 1 / Math.hypot(a, b, 1)
    nor[k * 4] = 127.5 + 127.5 * a * l; nor[k * 4 + 1] = 127.5 + 127.5 * b * l; nor[k * 4 + 2] = 127.5 + 127.5 * l
  }
  const t = (d, srgb) => { const q = new DataTexture(d, n, m, RGBAFormat, UnsignedByteType); q.wrapS = RepeatWrapping; q.wrapT = sinRepetirV ? ClampToEdgeWrapping : RepeatWrapping; q.magFilter = LinearFilter; q.minFilter = LinearMipmapLinearFilter; q.generateMipmaps = true; q.anisotropy = 8; q.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; q.repeat.set(1 / ancho, 1 / alto); q.needsUpdate = true; return q }
  return { map: t(col, true), normalMap: t(nor), roughnessMap: t(rug) }
}

const RECETA = {
  // Concreto expuesto: manchas suaves, poros y juntas de encofrado
  concreto: [3, 3, 0.012, (u, v, o) => {
    const a = fbm(u, v, 4, 5, 3), b = fbm(u, v, 24, 3, 9), [d, q] = piedra(u, v, 46, 5), poro = q > 0.8 ? 1 - paso(0.1, 0.24, d) : 0, j = Math.min(Math.abs(v - 0.5), v, 1 - v), jt = 1 - paso(0.001, 0.0035, j), c = 128 + (a - 0.5) * 74 + (b - 0.5) * 26 - poro * 46 - jt * 34
    o[0] = c + 3; o[1] = c; o[2] = c - 6; o[3] = 0.6 + (b - 0.5) * 0.3 - poro * 0.6 - jt * 0.5; o[4] = 0.8 + (a - 0.5) * 0.3
  }],
  // Panel prefabricado de 1,50 × 3,10 con junta hundida, cuatro anclajes y chorreado leve
  panel: [3, 3.1, 0.016, (u, v, o) => {
    const x = (u * 2) % 1, id = Math.floor(u * 2), bx = Math.min(x, 1 - x) * 1.5, by = Math.min(v, 1 - v) * 3.1, e = Math.min(bx, by), jt = 1 - paso(0.007, 0.016, e), a = fbm(u, v, 5, 5, 21), b = fbm(u, v, 40, 3, 4), ch = fbm(u, v, 26, 3, 12, 2)
    const ax = Math.abs(Math.abs(x - 0.5) - 0.3) * 1.5, ay = Math.abs(Math.abs(v - 0.5) - 0.3) * 3.1, an = 1 - paso(0.022, 0.034, Math.hypot(ax, ay)), c = 199 + (id ? 4 : -3) + (a - 0.5) * 34 + (b - 0.5) * 16 - (ch - 0.4) * 20 * paso(0.2, 1, v) - jt * 128 - an * 66
    o[0] = c + 3; o[1] = c; o[2] = c - 7; o[3] = 0.8 + (b - 0.5) * 0.1 - jt * 0.8 - an * 0.5; o[4] = 0.66 + (a - 0.5) * 0.35 + jt * 0.2
  }],
  // Tierra compactada con grumos y piedra chica
  tierra: [6, 6, 0.09, (u, v, o) => {
    const a = fbm(u, v, 4, 6, 31), b = fbm(u, v, 22, 4, 37), [d, q] = piedra(u, v, 38, 41), p = q > 0.72 ? 1 - paso(0.12, 0.3, d) : 0, c = 0.62 + (a - 0.5) * 0.7 + (b - 0.5) * 0.5
    o[0] = 164 * c + p * 40 * q; o[1] = 131 * c + p * 42 * q; o[2] = 98 * c + p * 46 * q; o[3] = a * 0.5 + b * 0.4 + p * 0.25; o[4] = 0.95 - p * 0.15
  }],
  pasto: [5, 5, 0.06, (u, v, o) => {
    const a = fbm(u, v, 5, 5, 51), b = fbm(u, v, 60, 3, 55, 60), c = 0.45 + (a - 0.5) * 0.7 + (b - 0.5) * 1.1
    o[0] = 118 * c + 18; o[1] = 128 * c + 18; o[2] = 62 * c + 12; o[3] = b; o[4] = 0.95
  }],
  asfalto: [3, 3, 0.012, (u, v, o) => {
    const a = fbm(u, v, 4, 4, 61), [d, q] = piedra(u, v, 96, 63), p = 1 - paso(0.2, 0.5, d), c = 50 + (a - 0.5) * 26 + p * (q - 0.35) * 52
    o[0] = c + 1; o[1] = c; o[2] = c; o[3] = p * 0.7; o[4] = 0.9 - p * 0.12
  }],
  // Grava y base granular
  grava: [2.4, 2.4, 0.08, (u, v, o) => {
    const [d, q] = piedra(u, v, 26, 71), [d2, q2] = piedra(u, v, 58, 75), p = 1 - paso(0.25, 0.56, d), p2 = 1 - paso(0.2, 0.5, d2), c = 62 + p * (70 + 60 * q) + (1 - p) * p2 * (30 + 40 * q2)
    o[0] = c; o[1] = c * 0.95; o[2] = c * 0.87; o[3] = p * 0.8 + p2 * 0.2; o[4] = 0.9
  }],
  ladrillo: [2, 1.6, 0.02, (u, v, o) => {
    const f = v * 16, j = Math.floor(f), x = u * 8 + (j % 2) * 0.5, i = Math.floor(x) % 8, fx = Math.min(x % 1, 1 - (x % 1)) * 0.25, fy = Math.min(f % 1, 1 - (f % 1)) * 0.1, m = paso(0.005, 0.011, Math.min(fx, fy)), a = fbm(u, v, 30, 4, 81), t = 0.78 + rnd(i, j, 83) * 0.36 + (a - 0.5) * 0.5, g = 150 + (a - 0.5) * 70
    o[0] = g + (166 * t - g) * m; o[1] = g * 0.97 + (88 * t - g * 0.97) * m; o[2] = g * 0.9 + (60 * t - g * 0.9) * m; o[3] = m * 0.8 + a * 0.2; o[4] = 0.88
  }],
  // Adoquín de granito de 60 × 30
  adoquin: [3, 3, 0.008, (u, v, o) => {
    const f = v * 10, j = Math.floor(f), x = u * 5 + (j % 2) * 0.5, i = Math.floor(x) % 5, e = Math.min(Math.min(x % 1, 1 - (x % 1)) * 0.6, Math.min(f % 1, 1 - (f % 1)) * 0.3), m = paso(0.003, 0.009, e), a = fbm(u, v, 5, 4, 91), b = fbm(u, v, 90, 2, 95), c = (118 + rnd(i, j, 97) * 26 + (a - 0.5) * 30 + (b - 0.5) * 44) * (0.45 + 0.55 * m)
    o[0] = c + 2; o[1] = c; o[2] = c - 4; o[3] = m; o[4] = 0.72 + (a - 0.5) * 0.4
  }],
  // Acero pintado: casi liso, con desgaste apenas visible
  acero: [2, 2, 0.002, (u, v, o) => { const a = fbm(u, v, 6, 5, 101), b = fbm(u, v, 70, 2, 103), c = 232 + (a - 0.5) * 40; o[0] = o[1] = o[2] = c; o[3] = b; o[4] = 0.42 + (a - 0.5) * 0.5 }],
  // Shotcrete: concreto proyectado, rugoso
  proyectado: [4, 4, 0.10, (u, v, o) => { const a = fbm(u, v, 5, 5, 111), b = fbm(u, v, 34, 4, 113), c = 138 + (a - 0.5) * 60 + (b - 0.5) * 50; o[0] = c; o[1] = c - 2; o[2] = c - 8; o[3] = b * 0.7 + a * 0.3; o[4] = 0.95 }],
  // Perfil del suelo: relleno, arcilla, arena y conglomerado. No se repite en altura (v = 1 es la superficie)
  estratos: [24, 12, 0.10, (u, v, o) => {
    const w = (fbm(u, v, 5, 4, 121) - 0.5) * 0.09 + (fbm(u, 0.3, 3, 3, 123) - 0.5) * 0.12, y = 1 - v + w * paso(0, 0.12, 1 - v), a = fbm(u, v, 40, 4, 127, 20), [d, q] = piedra(u, v, 72, 131, 36), [d2, q2] = piedra(u, v, 150, 133, 75)
    const C = [[70, 56, 43], [138, 102, 72], [168, 142, 107], [122, 109, 94]], f = y < 0.055 ? 0 : y < 0.34 ? 1 : y < 0.56 ? 2 : 3, k = C[f], den = [0.975, 0.972, 0.985, 0.3][f], p = q > den ? 1 - paso(0.22, 0.42, d) : 0, p2 = q2 > den + 0.03 ? 1 - paso(0.2, 0.42, d2) : 0
    const banda = f === 2 ? (fbm(u, y, 3, 3, 137, 60) - 0.5) * 0.4 : 0, c = 0.86 + (a - 0.5) * 0.6 + banda, s = Math.max(p, p2 * 0.8), g = 74 + 62 * (p ? q * q : q2 * q2)
    o[0] = k[0] * c * (1 - s) + g * s; o[1] = k[1] * c * (1 - s) + g * 0.95 * s; o[2] = k[2] * c * (1 - s) + g * 0.87 * s; o[3] = a * 0.45 + s * 0.55; o[4] = 0.96 - s * 0.12
  }, true, 2],
}
const hechos = {} // las dos escenas comparten los mapas ya calculados
export function fabrica(chico) {
  const n = chico ? 256 : 512
  return (nombre, extra = {}) => {
    const [a, b, h, fn, clamp, x] = RECETA[nombre], k = x || 1
    const m = (hechos[nombre] ??= mapas(n * k, a, b, h, fn, clamp, n))
    return new MeshStandardMaterial({ name: nombre, ...m, roughness: 1, normalScale: new Vector2(1, 1), ...extra })
  }
}

// Coordenadas de textura en metros, según hacia dónde mira cada cara
export function metros(g) {
  const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal, uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    if (b >= a && b >= c) { uv[i * 2] = x; uv[i * 2 + 1] = z } else if (a > c) { uv[i * 2] = z; uv[i * 2 + 1] = y } else { uv[i * 2] = x; uv[i * 2 + 1] = y }
  }
  q.setAttribute('uv', new Float32BufferAttribute(uv, 2)); q.deleteAttribute('color')
  return q
}

const EJE = new Vector3(0, 1, 0)
export function tubo(a, b, r1, r2 = r1, n = 7) {
  const d = new Vector3().subVectors(b, a), g = new CylinderGeometry(r2, r1, d.length(), n, 1)
  g.applyQuaternion(new Quaternion().setFromUnitVectors(EJE, d.normalize()))
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
}

// Árbol: tronco que se ramifica y follaje de ramilletes; las normales salen del centro de la copa para que la luz la envuelva
export function arbol(semilla, { alto = 8, hojas = 300, hoja = 1.1 } = {}) {
  const az = dado(semilla), ramas = [], puntas = [], v = (x, y, z) => new Vector3(x, y, z)
  const crece = (o, d, l, r, n) => {
    const f = o.clone().addScaledVector(d, l); ramas.push(tubo(o, f, r, r * 0.66, n > 2 ? 8 : 5)); if (n < 3) puntas.push(f, o.clone().lerp(f, 0.55))
    if (!n) return
    const k = n > 2 ? 4 : 3; for (let i = 0; i < k; i++) { const a = (i / k) * 6.283 + az(0, 1.4), ab = az(0.45, 0.85); crece(f, d.clone().multiplyScalar(Math.cos(ab)).add(v(Math.cos(a) * Math.sin(ab), az(0, 0.18), Math.sin(a) * Math.sin(ab))).normalize(), l * az(0.62, 0.82), r * 0.6, n - 1) }
  }
  crece(v(0, 0, 0), v(az(-0.05, 0.05), 1, az(-0.05, 0.05)).normalize(), alto * 0.34, alto * 0.021, 3)
  const c = v(0, alto * 0.66, 0), P = [], N = [], U = [], q = new Quaternion(), e = v(), s = v()
  for (let i = 0; i < hojas; i++) {
    const p = puntas[Math.floor(az(0, puntas.length))], o = v(p.x + az(-0.5, 0.5), p.y + az(-0.35, 0.5), p.z + az(-0.5, 0.5)), t = hoja * az(0.7, 1.25)
    q.set(az(-1, 1), az(-1, 1), az(-1, 1), az(-1, 1)).normalize(); const nn = o.clone().sub(c).normalize(); nn.y += 0.25; nn.normalize()
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { e.set((a - 0.5) * t, (b - 0.5) * t, 0).applyQuaternion(q); s.copy(o).add(e); P.push(s.x, s.y, s.z); N.push(nn.x, nn.y, nn.z); U.push(a, b) }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(N, 3)); g.setAttribute('uv', new Float32BufferAttribute(U, 2))
  return { tronco: metros(mergeGeometries(ramas)), copa: g }
}
const lienzo = (a, b, f) => { const c = document.createElement('canvas'); c.width = a; c.height = b; f(c.getContext('2d')); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t }
export function matHoja() {
  const az = dado(77)
  return new MeshStandardMaterial({ alphaTest: 0.42, side: DoubleSide, roughness: 0.72, map: lienzo(256, 256, (x) => {
    for (let i = 0; i < 74; i++) { const a = az(0, 6.283), d = az(4, 98), g = az(0.65, 1.15); x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(a + az(-0.7, 0.7)); x.fillStyle = `rgb(${84 * g},${106 * g},${50 * g})`; x.beginPath(); x.ellipse(0, 0, 21, 7.5, 0, 0, 7); x.fill(); x.strokeStyle = `rgba(150,165,100,.35)`; x.beginPath(); x.moveTo(-20, 0); x.lineTo(20, 0); x.stroke(); x.restore() }
  }) })
}
// Mata de gramínea: dos planos cruzados
export function mata() {
  const P = [], N = [], U = []
  for (const r of [0.3, 1.35, 2.4]) { const a = Math.cos(r) * 0.55, b = Math.sin(r) * 0.55; for (const [s, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { P.push(a * s, y, b * s); N.push(0, 1, 0); U.push((s + 1) / 2, y) } }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(N, 3)); g.setAttribute('uv', new Float32BufferAttribute(U, 2)); return g
}
export function matMata() {
  const az = dado(99)
  return new MeshStandardMaterial({ alphaTest: 0.4, side: DoubleSide, roughness: 0.85, map: lienzo(256, 256, (x) => {
    for (let i = 0; i < 95; i++) { const a = 128 + az(-52, 52), b = a + az(-72, 72), h = az(20, 170), g = az(0.7, 1.25); x.strokeStyle = `rgb(${112 * g},${103 * g},${66 * g})`; x.lineWidth = az(2.4, 4.6); x.beginPath(); x.moveTo(a, 256); x.quadraticCurveTo((a + b) / 2 - 5, h + 70, b, h); x.stroke() }
  }) })
}
