// Corte longitudinal de una obra: siete frentes, uno por oficio, sobre un mismo terreno cortado.
// La cámara recorre el corte y cada frente se ejecuta al pasar. avance[i] va de 0 (sin empezar) a 1 (terminado).
// El scroll de la página manda: recorrer(q) lleva la cámara y el trabajo a ese punto.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, LineSegments, Line, BufferGeometry, BufferAttribute, Float32BufferAttribute,
  BoxGeometry, PlaneGeometry, CylinderGeometry, SphereGeometry, IcosahedronGeometry, ExtrudeGeometry, Shape, ShapePath, MeshStandardMaterial, LineBasicMaterial, ShaderMaterial,
  HemisphereLight, DirectionalLight, Vector2, Vector3, Matrix4, Quaternion, Color, Fog, PCFShadowMap, DoubleSide, BackSide, PMREMGenerator, ACESFilmicToneMapping,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { fabrica, metros as G, arbol, matHoja, mata, matMata, tubo, dado, acota, paso, fbm } from './pbr.js'

import LETRAS from './letras.js'
import { MARCOS } from './simbolo.js'

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const caja = (w, h, d, x = 0, y = 0, z = 0) => new BoxGeometry(w, h, d).translate(x, y, z)
const W = 24, BASE = -11, EJE = v(0, 1, 0)
const mezcla = (a, b, t) => a + (b - a) * t

// ---------- Terreno: antes y después de cada trabajo
function original(x, z) {
  const loma = 2.7 * Math.exp(-((x + 4) ** 2 / 70 + (z + 9) ** 2 / 80)) + 1.5 * Math.exp(-((x - 7) ** 2 / 26 + (z + 17) ** 2 / 60)) + 0.9 * Math.exp(-((x + 12) ** 2 / 20 + (z + 1) ** 2 / 40))
  const cerro = 9.4 * paso(61, 72.5, x + Math.sin(z * 0.22) * 0.9) * (1 - paso(75.5, 86, x))
  return loma + cerro + 0.10 * Math.sin(x * 0.7 + z * 0.3) * Math.cos(z * 0.5) * (1 - paso(84, 88, x))
}
const PIE = 68.6, ALTURA = 9.2, TALUD = 2.9
function altura(x, z, e3, e4, e7) {
  const o = original(x, z)
  let h = o
  if (x > 37 && x < 60 && z > -23) {
    const d = Math.min(x - 38.4, 58.6 - x, z + 21.5), f = d < 0 ? 0 : d < 1.1 ? (d / 1.1) * 2.5 : d < 2.9 ? 2.5 : d < 4 ? 2.5 + ((d - 2.9) / 1.1) * 2.5 : 5
    h = Math.max(o - f, o - 5 * e3 - 0.12 * Math.sin(x * 2.1 + z * 1.3) * e3)
  }
  if (x > 59 && x < 77) h = mezcla(h, Math.min(o, x < PIE ? 0 : ((x - PIE) / TALUD) * ALTURA), e4)
  if (x > 135.2 && x < 152.8) h = mezcla(h, -1.05, e7)
  return h
}

export function crearCorte(lienzo, { calma = false } = {}) {
  const chico = innerWidth < 860, pbr = fabrica(chico), az = dado(321)
  const r = new WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: /captura/.test(location.search) })
  r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap
  const esc = new Scene(), cam = new PerspectiveCamera(27, 1, 1, 700), BRUMA = new Color(0xc9d0d4)
  esc.fog = new Fog(BRUMA, 60, 330)

  // ---------- Luz de media mañana, con el cielo como entorno
  const cielo = new Mesh(new SphereGeometry(500, 32, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: { b: { value: BRUMA } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 d;uniform vec3 b;void main(){float h=max(normalize(d).y,0.);vec3 c=mix(b,vec3(.34,.50,.70),1.-exp(-h*3.4));c+=vec3(.9,.75,.5)*pow(max(dot(normalize(d),normalize(vec3(-.55,.62,.56))),0.),40.);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }))
  const pm = new PMREMGenerator(r), eCielo = new Scene(), domo = cielo.clone(); domo.scale.setScalar(0.1); eCielo.add(domo)
  esc.environment = pm.fromScene(eCielo, 0, 1, 100, { size: 128 }).texture; esc.environmentIntensity = 0.75; pm.dispose()
  esc.add(cielo, new HemisphereLight(0xdfe8f2, 0x8c7458, 0.55))
  const sol = new DirectionalLight(0xffecd0, 3.3); sol.castShadow = true
  sol.shadow.mapSize.setScalar(chico ? 1024 : 2048); sol.shadow.radius = 2.5; sol.shadow.normalBias = 0.05; sol.shadow.bias = -0.0003
  Object.assign(sol.shadow.camera, { left: -34, right: 34, top: 30, bottom: -30, near: 5, far: 130 }); esc.add(sol, sol.target)

  // ---------- Materiales
  const M = {
    concreto: pbr('concreto', { color: 0xfaf6ee }), ladrillo: pbr('ladrillo'), proyectado: pbr('proyectado', { side: DoubleSide }), grava: pbr('grava'), asfalto: pbr('asfalto'), tierra: pbr('tierra'),
    amarillo: pbr('acero', { color: 0xd8930f, metalness: 0.1 }), oscuro: pbr('acero', { color: 0x2b2d30, metalness: 0.4, roughness: 1.3 }), cromo: pbr('acero', { color: 0xd5d8da, metalness: 1, roughness: 0.5 }),
    naranja: pbr('acero', { color: 0xe06a12, metalness: 0.25 }), galva: pbr('acero', { color: 0xb9bec2, metalness: 0.8, side: DoubleSide }), oxido: pbr('acero', { color: 0x7a4a30, metalness: 0.4, roughness: 1.6 }), blanco: pbr('acero', { color: 0xf2f1ec, metalness: 0, roughness: 1.2 }), madera: pbr('acero', { color: 0xa9793f, metalness: 0, roughness: 1.6 }),
    vidrio: new MeshStandardMaterial({ color: 0x1b2429, roughness: 0.08, metalness: 0.6 }), goma: new MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.9 }),
  }
  const pieza = (g, m, padre = esc, sombra = true) => { const o = new Mesh(Array.isArray(g) ? mergeGeometries(g.map(G)) : G(g), m); o.castShadow = sombra; o.receiveShadow = true; padre.add(o); return o }
  const varios = (g, m, l, sombra = true) => { const o = new InstancedMesh(g, m, l.length), q = new Quaternion(); l.forEach(([p, e, a, ej = EJE], i) => o.setMatrixAt(i, new Matrix4().compose(p, q.setFromAxisAngle(ej, a), typeof e === 'number' ? v(e, e, e) : e))); o.castShadow = sombra; o.receiveShadow = true; o.frustumCulled = false; esc.add(o); return o }
  // Se construye por niveles: un corte horizontal que sube (o baja). ruidoso: borde irregular, para la demolición
  function nivel(m, u, ruidoso = 0, abajo = false) {
    m = m.clone(); m.name += '|' + u.k + (ruidoso ? 'r' : '')
    m.onBeforeCompile = (s) => {
      s.uniforms.uNivel = u
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wM=vec4(position,1.);\n#ifdef USE_INSTANCING\nwM=instanceMatrix*wM;\n#endif\nvMun=(modelMatrix*wM).xyz;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMun;uniform float uNivel;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nfloat bq=${ruidoso.toFixed(2)}*(sin(vMun.x*1.3+vMun.z*.8)+.6*sin(vMun.x*3.1-vMun.z*2.3)+.35*sin(vMun.x*7.7+vMun.z*5.1));if(${abajo ? 'vMun.y<uNivel' : 'vMun.y>uNivel+bq'})discard;`)
    }
    m.customProgramCacheKey = () => `n${ruidoso}${abajo}`
    m.side = DoubleSide
    return m
  }

  // ---------- Superficie y cara cortada
  const xs = [], zs = []
  for (let x = -230; x <= 400; x += x > 36 && x < 78 ? 0.3 : x > -48 && x < 200 ? 0.75 : 6) xs.push(x)
  xs.push(135.19, 135.21, 152.79, 152.81); xs.sort((a, b) => a - b)
  for (let z = 0; z > -170; z -= z > -24 ? 0.6 : z > -50 ? 2 : 8) zs.push(z)
  const nx = xs.length, nz = zs.length, gT = new BufferGeometry(), pT = new Float32Array(nx * nz * 3), uvT = new Float32Array(nx * nz * 2), cT = new Float32Array(nx * nz * 3), iT = []
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
    pT[k * 3] = xs[i]; pT[k * 3 + 2] = zs[j]; { const X = xs[i] + 3 * fbm(xs[i] / 90 + 9, zs[j] / 90 + 9, 9, 2, 5), Z = zs[j]; uvT[k * 2] = X * 0.61 + Z * 0.38; uvT[k * 2 + 1] = Z * 0.61 - X * 0.38 }
    const verde = acota((fbm(xs[i] / 60 + 9, zs[j] / 60 + 9, 6, 4, 3) - 0.42) * 4) * (0.25 + 0.75 * paso(-16, -34, zs[j])), c = 0.86 + 0.28 * fbm(xs[i] / 40 + 9, zs[j] / 40 + 9, 8, 3, 7)
    cT.set([c * mezcla(1, 0.62, verde), c * mezcla(1, 0.78, verde), c * mezcla(1, 0.55, verde)], k * 3)
    if (i < nx - 1 && j < nz - 1) iT.push(k, k + 1, k + nx, k + 1, k + nx + 1, k + nx)
  }
  gT.setAttribute('position', new BufferAttribute(pT, 3)); gT.setAttribute('uv', new BufferAttribute(uvT, 2)); gT.setAttribute('color', new BufferAttribute(cT, 3)); gT.setIndex(iT)
  const suelo = new Mesh(gT, pbr('tierra', { vertexColors: true })); suelo.castShadow = suelo.receiveShadow = true; suelo.frustumCulled = false; esc.add(suelo)
  const FILAS = 12, gC = new BufferGeometry(), pC = new Float32Array(nx * FILAS * 3), uC = new Float32Array(nx * FILAS * 2), nC = new Float32Array(nx * FILAS * 3), iC = []
  for (let k = 0; k < nx * FILAS; k++) nC[k * 3 + 2] = 1
  for (let j = 0; j < FILAS - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; iC.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1) }
  gC.setAttribute('position', new BufferAttribute(pC, 3)); gC.setAttribute('uv', new BufferAttribute(uC, 2)); gC.setAttribute('normal', new BufferAttribute(nC, 3)); gC.setIndex(iC)
  const cara = new Mesh(gC, pbr('estratos')); cara.receiveShadow = true; cara.frustumCulled = false; esc.add(cara)
  { const o = new Mesh(new PlaneGeometry(700, 90).translate(80, BASE - 45, -0.02), pbr('grava', { color: 0x6f6252 })); esc.add(o) }
  let claveT = ''
  function terreno(e3, e4, e7) {
    const c = `${e3.toFixed(3)} ${e4.toFixed(3)} ${e7.toFixed(3)}`
    if (c === claveT) return
    claveT = c
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) pT[k * 3 + 1] = altura(xs[i], zs[j], e3, e4, e7)
    for (let i = 0; i < nx; i++) { const o = original(xs[i], 0), h = pT[i * 3 + 1]; for (let j = 0; j < FILAS; j++) { const k = j * nx + i, y = mezcla(h, BASE, j / (FILAS - 1)); pC[k * 3] = xs[i]; pC[k * 3 + 1] = y; uC[k * 2] = xs[i]; uC[k * 2 + 1] = 12 * (1 + (y - o) / (o - BASE)) } }
    gT.attributes.position.needsUpdate = gC.attributes.position.needsUpdate = gC.attributes.uv.needsUpdate = true
    gT.computeVertexNormals()
  }

  // ---------- Fondo: cerros con bruma, árboles y matas
  {
    const g = new PlaneGeometry(1100, 110, 300, 26).rotateX(-Math.PI / 2).translate(80, 0, -205), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 46 * paso(-150, -205, z) * (0.35 + fbm(x / 400 + 5, z / 400 + 5, 9, 5, 17)) * fbm(x / 300 + 5, 0.4, 6, 3, 19) * 1.7 - 1) }
    g.computeVertexNormals(); pieza(g, pbr('tierra', { color: 0xc9c2b2 }), esc, false)
    const mH = matHoja(), mT = pbr('tierra', { color: 0xa39282 }), sit = []
    for (let i = 0; i < 64; i++) { const x = az(-46, 200), z = -62 - az() ** 0.7 * 70; if ((x > 130 && x < 158) || fbm(x / 60 + 9, z / 60 + 9, 5, 2, 41) < 0.47) continue; sit.push([v(x, original(x, z) - 0.1, z), az(0.7, 1.25), az(0, 6)]) }
    for (const s of [-1, 1]) for (let z = -26; z > -110; z -= 13) sit.push([v(144 + s * 10.6, 0, z), az(0.62, 0.78), az(0, 6)])
    for (let k = 0; k < 2; k++) { const { tronco, copa } = arbol(60 + k * 9, { alto: 8, hojas: chico ? 200 : 380, hoja: 1.25 }), l = sit.filter((_, i) => i % 2 === k); varios(tronco, mT, l); varios(copa, mH, l) }
    const ma = []
    for (let i = 0; i < (chico ? 500 : 1100); i++) { const x = az(-44, 195), z = -(az() ** 1.6) * 60 - 0.4; if ((x > 14 && x < 60 && z > -24) || (x > 60 && x < 74) || (x > 84 && x < 154)) continue; ma.push([v(x, original(x, z) - 0.05, z), az(0.22, 0.55), az(0, 6)]) }
    varios(mata(), matMata(), ma, false)
  }

  // ---------- Máquinas: perfiles con canto redondeado, cilindros hidráulicos, vidrios
  const perfil = (pts, ancho, b = 0.05) => { const s = new Shape(pts.map(([x, y]) => new Vector2(x, y))); return new ExtrudeGeometry(s, { depth: ancho - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 3, steps: 1 }).translate(0, 0, -ancho / 2 + b) }
  const mueve = (g, x, y, z) => g.translate(x, y, z)
  function oruga(L, R, ancho, z, oscuro, goma) {
    const pts = []; for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 + (i / 12) * Math.PI; pts.push([-L / 2 + Math.cos(a) * R, R + Math.sin(a) * R]) } for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; pts.push([L / 2 + Math.cos(a) * R, R + Math.sin(a) * R]) }
    goma.push(mueve(perfil(pts, ancho, 0.03), 0, 0, z))
    for (let i = 0; i < 17; i++) for (const y of [0, 2 * R]) oscuro.push(caja(0.13, 0.07, ancho + 0.06, -L / 2 + (L * i) / 16, y, z))
    for (let i = 0; i < 6; i++) oscuro.push(new CylinderGeometry(R * 0.42, R * 0.42, ancho + 0.1, 14).rotateX(Math.PI / 2).translate(-L / 2 + (L * i) / 5, R * 0.75, z))
  }
  function excavadora() {
    const raiz = new Group(), torre = new Group(), pluma = new Group(), brazo = new Group(), cuchara = new Group(), os = [], go = []
    oruga(3.2, 0.44, 0.6, 1.15, os, go); oruga(3.2, 0.44, 0.6, -1.15, os, go); os.push(caja(1.8, 0.4, 1.8, 0, 0.62, 0), new CylinderGeometry(0.75, 0.75, 0.3, 24).translate(0, 0.95, 0))
    pieza(os, M.oscuro, raiz); pieza(go, M.goma, raiz)
    pieza([mueve(perfil([[-2.35, 1.1], [1.35, 1.1], [1.35, 1.45], [0.2, 1.5], [0.1, 2.15], [-2.0, 2.15], [-2.45, 1.85]], 2.5, 0.09), 0, 0, 0)], M.amarillo, torre)
    pieza([caja(0.5, 0.5, 2.3, -2.3, 1.5, 0), caja(1.2, 0.05, 1.6, -1.1, 2.2, -0.2), new CylinderGeometry(0.06, 0.06, 0.6, 10).translate(-1.6, 2.5, -0.7)], M.oscuro, torre)
    pieza([mueve(perfil([[0.1, 1.5], [1.3, 1.5], [1.42, 2.2], [1.05, 3.05], [0.1, 3.05]], 0.96, 0.05), 0, 0, 0.74)], M.vidrio, torre)
    pieza([mueve(perfil([[0.02, 3.03], [1.12, 3.03], [1.02, 3.14], [0.02, 3.14]], 1.04, 0.03), 0, 0, 0.74), ...[[0.08, 1.24], [0.08, 0.24], [1.14, 1.24], [1.14, 0.24]].map(([x, z]) => caja(0.07, 1.6, 0.07, x, 2.3, z))], M.amarillo, torre)
    pieza([perfil([[-0.2, -0.2], [0.25, -0.25], [1.9, 1.75], [4.1, 2.25], [4.2, 2.5], [1.7, 2.35], [-0.1, 0.35]], 0.44, 0.05)], M.amarillo, pluma)
    pieza([tubo(v(0.75, -0.35, 0.34), v(1.6, 1.3, 0.34), 0.1, 0.1, 12), tubo(v(0.75, -0.35, -0.34), v(1.6, 1.3, -0.34), 0.1, 0.1, 12), tubo(v(1.9, 2.55, 0), v(3.1, 2.95, 0), 0.1, 0.1, 12)], M.oscuro, pluma)
    pieza([tubo(v(3.1, 2.95, 0), v(3.95, 3.1, 0), 0.055, 0.055, 12), tubo(v(1.4, 1, 0.34), v(1.8, 1.75, 0.34), 0.06, 0.06, 12)], M.cromo, pluma)
    pluma.position.set(0.85, 1.55, -0.15)
    pieza([perfil([[-0.35, 0.75], [0.05, 0.85], [0.28, 0], [0.16, -2.4], [-0.06, -2.4], [-0.25, 0]], 0.32, 0.04)], M.amarillo, brazo); brazo.position.set(4.1, 2.35, 0)
    pieza([perfil([[0.2, 0.1], [0.25, -0.35], [0, -0.95], [-0.55, -1.15], [-0.95, -0.8], [-0.88, -0.72], [-0.52, -0.98], [-0.1, -0.8], [0.05, -0.3], [-0.2, 0.1]], 1.15, 0.02), ...[-0.5, 0.5].map((z) => mueve(perfil([[0.2, 0.1], [0.25, -0.35], [0, -0.95], [-0.55, -1.15], [-0.95, -0.8], [-0.2, 0.1]], 0.07, 0.01), 0, 0, z)), ...[-0.45, -0.15, 0.15, 0.45].map((z) => caja(0.3, 0.07, 0.1, -1.0, -0.72, z).rotateZ(0.05))], M.oscuro, cuchara)
    cuchara.position.set(0.05, -2.4, 0); brazo.add(cuchara); pluma.add(brazo); torre.add(pluma); raiz.add(torre); esc.add(raiz)
    // f: fase de la excavación (radianes)
    const mover = (f, giro) => { const c = Math.sin(f); torre.rotation.y = giro + 0.5 * Math.sin(f * 0.5); pluma.rotation.z = -0.32 + 0.14 * c; brazo.rotation.z = 0.05 - 0.42 * Math.cos(f); cuchara.rotation.z = 0.1 + 0.55 * Math.cos(f + 0.6) }
    return { raiz, mover, pluma, brazo, cuchara, torre }
  }
  const rueda = (x, y, z, R, a) => new CylinderGeometry(R, R, a, 26).rotateX(Math.PI / 2).translate(x, y, z)
  function volquete() {
    const g = new Group(), ru = [], ll = []
    for (const x of [-2.4, -1.1, 2.3]) for (const s of [-1, 1]) { ru.push(rueda(x, 0.55, s * 1.02, 0.55, 0.42)); ll.push(rueda(x, 0.55, s * 1.22, 0.26, 0.06)) }
    pieza(ru, M.goma, g); pieza([...ll, caja(6.6, 0.28, 0.9, -0.1, 0.92, 0), caja(0.3, 0.45, 2.3, 3.45, 0.75, 0), caja(1.1, 0.5, 0.5, 0.7, 0.75, 1)], M.oscuro, g)
    pieza([perfil([[1.35, 1], [3.5, 1], [3.55, 1.9], [3.2, 2.85], [1.4, 2.9]], 2.3, 0.09)], M.blanco, g)
    pieza([caja(0.05, 0.75, 1.9, 3.42, 2.3, 0).rotateZ(0), ...[-1.16, 1.16].map((z) => caja(0.95, 0.65, 0.03, 2.6, 2.3, z))], M.vidrio, g)
    pieza([caja(4.3, 0.1, 2.3, -1.15, 1.2, 0), ...[-1.15, 1.15].map((z) => caja(4.3, 1.25, 0.09, -1.15, 1.8, z)), caja(0.09, 1.25, 2.3, 1, 1.8, 0), caja(0.09, 1.1, 2.3, -3.3, 1.75, 0), ...[-3, -2.1, -1.2, -0.3, 0.6].flatMap((x) => [-1.22, 1.22].map((z) => caja(0.1, 1.25, 0.08, x, 1.8, z)))], M.amarillo, g)
    const c = new SphereGeometry(1, 28, 14, 0, 6.2832, 0, Math.PI / 2), p = c.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (0.8 + 0.4 * fbm(p.getX(i) / 4 + 5, p.getZ(i) / 4 + 5, 9, 3, 2))); c.scale(2, 1.05, 1.08).computeVertexNormals()
    const carga = pieza(c, M.tierra, g); carga.position.set(-1.15, 1.75, 0); esc.add(g)
    return { g, carga }
  }

  // ========== 1 · Topografía
  const nivelesH = [], P1 = 0.4
  for (let n = 0.3; n < 3.2; n += 0.24) for (let x = -20; x < 14; x += P1) for (let z = -0.02; z > -30; z -= P1) {
    const e = [[x, z], [x + P1, z], [x + P1, z - P1], [x, z - P1]], h = e.map(([a, b]) => original(a, b)), c = []
    for (let k = 0; k < 4; k++) { const q = (k + 1) % 4; if (h[k] < n !== h[q] < n) { const t = (n - h[k]) / (h[q] - h[k]); c.push(e[k][0] + (e[q][0] - e[k][0]) * t, n + 0.09, e[k][1] + (e[q][1] - e[k][1]) * t) } }
    if (c.length === 6) nivelesH.push(c)
  }
  nivelesH.sort((a, b) => a[0] - b[0])
  const gN = new BufferGeometry(); gN.setAttribute('position', new Float32BufferAttribute(nivelesH.flat(), 3))
  const curvas = new LineSegments(gN, new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })); curvas.frustumCulled = false; esc.add(curvas)
  const enSuelo = (x, z) => v(x, original(x, z), z), ESTACION = enSuelo(-9.5, -3), miras = [[2, -4], [-3, -13], [6, -15], [9, -5]].map(([x, z]) => enSuelo(x, z))
  {
    const p = ESTACION, t = p.clone().add(v(0, 1.45, 0))
    pieza([0, 1, 2].map((k) => { const a = k * 2.094 + 0.4, q = v(p.x + Math.cos(a) * 0.62, 0, p.z + Math.sin(a) * 0.62); q.y = original(q.x, q.z); return tubo(q, t, 0.03, 0.045, 8) }), M.madera)
    pieza([mueve(new CylinderGeometry(0.17, 0.17, 0.08, 20), t.x, t.y + 0.05, t.z), mueve(perfil([[-0.16, 0], [0.16, 0], [0.16, 0.42], [-0.16, 0.42]], 0.24, 0.04), t.x, t.y + 0.12, t.z)], M.naranja)
    pieza([new CylinderGeometry(0.075, 0.075, 0.42, 18).rotateZ(Math.PI / 2).translate(t.x + 0.02, t.y + 0.35, t.z)], M.oscuro)
    for (const q of miras) { pieza([tubo(q, q.clone().add(v(0, 1.75, 0)), 0.022, 0.022, 8)], M.blanco); pieza([mueve(new CylinderGeometry(0.11, 0.11, 0.09, 20).rotateX(Math.PI / 2), q.x, q.y + 1.8, q.z)], M.naranja) }
    const es = []; for (const [x, z] of [[-16, -2], [-13, -11], [-6, -19], [3, -22], [11, -19], [12, -9], [11, -1.5], [-2, -1.2]]) { const q = enSuelo(x, z); es.push(caja(0.06, 0.8, 0.06, q.x, q.y + 0.35, q.z), caja(0.3, 0.18, 0.02, q.x + 0.16, q.y + 0.66, q.z)) } pieza(es, M.naranja)
  }
  const gL = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(6), 3)), visual = new Line(gL, new LineBasicMaterial({ color: 0xff5a10, transparent: true })); visual.frustumCulled = false; esc.add(visual)

  // ========== 2 · Demolición: edificio de tres pisos que baja con borde quebrado
  const uD = { k: 'D', value: 20 }, X2 = 24
  {
    const la = [], co = [], z0 = -7, z1 = -16, x0 = X2 - 8, x1 = X2 + 4
    for (let f = 0; f < 3; f++) {
      const y = f * 3; co.push(caja(12.4, 0.25, 9.4, X2 - 2, y + 3, -11.5))
      for (const x of [x0, x0 + 4, x0 + 8, x1]) for (const z of [z0, z1]) co.push(caja(0.36, 3, 0.36, x, y + 1.5, z))
      for (let k = 0; k < 3; k++) { const x = x0 + 2 + k * 4; la.push(caja(3.64, 0.95, 0.2, x, y + 0.48, z0), caja(3.64, 0.5, 0.2, x, y + 2.62, z0), caja(0.95, 1.45, 0.2, x - 1.35, y + 1.66, z0), caja(0.95, 1.45, 0.2, x + 1.35, y + 1.66, z0), caja(3.64, 2.88, 0.2, x, y + 1.44, z1)) }
      for (const x of [x0, x1]) la.push(caja(0.2, 2.88, 8.6, x, y + 1.44, -11.5)); la.push(caja(0.15, 2.88, 8.6, x0 + 4, y + 1.44, -11.5))
    }
    pieza(la, nivel(M.ladrillo, uD, 0.75)); pieza(co, nivel(M.concreto, uD, 0.5))
    const ba = []; for (const x of [x0, x0 + 4, x0 + 8, x1]) for (const z of [z0, z1]) for (const [a, b] of [[-0.1, -0.1], [0.1, 0.1], [0.1, -0.1]]) ba.push(tubo(v(x + a, 0, z + b), v(x + a, 9.6, z + b), 0.016, 0.016, 5)); pieza(ba, nivel(M.oxido, { k: 'B', get value() { return uD.value + 0.9 } }, 0.5))
  }
  const roca = new IcosahedronGeometry(0.5, 1), pr = roca.attributes.position; for (let i = 0; i < pr.count; i++) { const k = 0.72 + 0.5 * fbm(pr.getX(i) + 3, pr.getY(i) * 0.9 + pr.getZ(i) + 3, 7, 2, 5); pr.setXYZ(i, pr.getX(i) * k * 1.3, pr.getY(i) * k * 0.8, pr.getZ(i) * k) } roca.computeVertexNormals(); const gRoca = G(roca)
  const cascote = [M.ladrillo, M.concreto].map((m) => { const l = []; for (let i = 0; i < 230; i++) { const a = az(0, 6.283), d = az() ** 0.7, x = X2 - 1 + Math.cos(a) * d * 7.6, z = -7.5 + Math.sin(a) * d * 4.4; l.push([v(x, (1 - d) * 1.7 * az(0.3, 1), z), v(az(0.25, 1.1), az(0.25, 0.8), az(0.25, 0.9)), az(0, 6), v(az(-1, 1), az(-1, 1), az(-1, 1)).normalize()]) } return varios(gRoca, m, l) })
  const exD = excavadora(); exD.raiz.position.set(X2 + 10.6, 0, -8.6); exD.raiz.rotation.y = Math.PI

  // ========== 3 · Movimiento de tierras
  const ex = excavadora(), vo = volquete()
  ex.raiz.position.set(46.2, 0, -7.4); vo.g.position.set(52.4, 0, -10.4); vo.g.rotation.y = -0.12

  // ========== 4 · Talud: concreto proyectado que baja, anclajes que entran al cerro
  const uT = { k: 'T', value: 20 }, dT = v(TALUD, ALTURA, 0).normalize(), nT = v(-dT.y, dT.x, 0)
  {
    const L = Math.hypot(TALUD, ALTURA), g = new PlaneGeometry(42, L, 90, 24), p = g.attributes.position, q = []
    for (let i = 0; i < p.count; i++) { const z = p.getX(i) - 21, s = p.getY(i) + L / 2, b = 0.14 + 0.09 * fbm(z / 12 + 9, s / 12 + 9, 14, 3, 6); q.push(PIE + dT.x * s + nT.x * b, dT.y * s + nT.y * b, z) }
    g.setAttribute('position', new Float32BufferAttribute(q, 3)); g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 42, uv.getY(i) * L)
    const m = new Mesh(g, nivel(M.proyectado, uT, 0, true)); m.castShadow = m.receiveShadow = true; esc.add(m)
    pieza(caja(0.5, 0.4, 42, PIE - 0.35, 0.05, -21), M.concreto)
  }
  const anclas = [], AN = v(0.966, -0.259, 0)
  for (let f = 0; f < 4; f++) {
    const s = 2 + f * 2.15, o = v(PIE + dT.x * s, dT.y * s, 0), g = new Group(), ca = []
    for (let z = -0.3; z > -40; z -= 2.6) { const c = v(0, 0, z).addScaledVector(nT, 0.27); ca.push(caja(0.1, 0.62, 0.62).applyMatrix4(new Matrix4().makeRotationZ(-Math.atan2(TALUD, ALTURA))).translate(c.x, c.y, c.z), new CylinderGeometry(0.09, 0.09, 0.2, 12).rotateZ(Math.PI / 2).translate(c.x - 0.12, c.y, c.z)) }
    const cab = pieza(ca, M.naranja, g), va = new Group(); va.rotation.z = Math.atan2(AN.y, AN.x)
    pieza([caja(3.1, 0.34, 0.1, 5.3, 0, 0.05)], M.concreto, va); pieza([new CylinderGeometry(0.075, 0.075, 7, 12).rotateZ(Math.PI / 2).translate(3.4, 0, 0.12)], M.naranja, va)
    g.add(va); g.position.copy(o); esc.add(g); anclas.push({ cab, va })
  }

  // ========== 5 · Edificación: zapatas a la vista en el corte, pórticos, losas y muros
  const uE = { k: 'E', value: 0 }, X5 = 97, PISO = 3.1
  {
    const co = [], la = [], ac = [], pu = [], mE = nivel(M.concreto, uE), xsC = [-7.5, -2.5, 2.5, 7.5], zsC = [-0.18, -6, -11.5]
    for (const x of xsC) for (const z of zsC) {
      const f = z < -1; co.push(caja(1.9, 0.6, f ? 1.9 : 1.25, X5 + x, -2.1, f ? z : -0.58), caja(0.42, 1.9, 0.42, X5 + x, -0.95, z))
      for (let n = 0; n < 5; n++) co.push(caja(0.42, PISO, 0.42, X5 + x, n * PISO + PISO / 2, z))
      for (const [a, b] of [[-0.14, -0.14], [0.14, 0.14], [-0.14, 0.14], [0.14, -0.14]]) ac.push(tubo(v(X5 + x + a, 5 * PISO - 0.2, z + b), v(X5 + x + a, 5 * PISO + 1.1, z + b), 0.018, 0.018, 5))
    }
    co.push(caja(16.4, 0.4, 0.3, X5, -0.2, -0.1))
    for (let n = 1; n <= 5; n++) { co.push(caja(16.8, 0.2, 12.6, X5, n * PISO - 0.1, -6)); for (const z of zsC) co.push(caja(16, 0.5, 0.34, X5, n * PISO - 0.35, z)); for (const x of xsC) co.push(caja(0.34, 0.5, 11.4, X5 + x, n * PISO - 0.35, -6)) }
    for (let n = 0; n < 3; n++) for (let k = 0; k < 3; k++) { const x = X5 - 5 + k * 5, y = n * PISO; if (n === 0 && k === 1) continue; if (n === 2 && k === 2) continue; la.push(caja(4.56, 0.95, 0.16, x, y + 0.48, -0.55), caja(1.1, 1.65, 0.16, x - 1.73, y + 1.77, -0.55), caja(1.1, 1.65, 0.16, x + 1.73, y + 1.77, -0.55), caja(4.56, 2.55, 0.16, x, y + 1.28, -11.5)) }
    for (let n = 0; n < 3; n++) for (const x of [-7.5, 7.5]) la.push(caja(0.16, 2.55, 10.4, X5 + x, n * PISO + 1.28, -6))
    for (let x = -7; x <= 7; x += 1.4) for (let z = -1.6; z > -11; z -= 1.8) pu.push(tubo(v(X5 + x, 4 * PISO, z), v(X5 + x, 5 * PISO - 0.2, z), 0.035, 0.035, 6))
    for (let x = -8.2; x <= 8.3; x += 1.65) ac.push(tubo(v(X5 + x, 5 * PISO, 0.2), v(X5 + x, 5 * PISO + 1.05, 0.2), 0.025, 0.025, 6)); for (const y of [0.5, 1.02]) ac.push(tubo(v(X5 - 8.2, 5 * PISO + y, 0.2), v(X5 + 8.3, 5 * PISO + y, 0.2), 0.022, 0.022, 6))
    pieza(co, mE); pieza(la, nivel(M.ladrillo, { k: 'M', get value() { return uE.value - 3.5 } })); pieza(ac, nivel(M.oxido, uE)); pieza(pu, nivel(M.naranja, uE))
    pieza([caja(15, 0.12, 11.4, X5, 0.03, -5.85)], M.concreto)
  }
  const pluma5 = new Group()
  {
    const g = [], j = [], H = 25, w = 0.7, e = [[-w, -w], [w, -w], [w, w], [-w, w]]
    e.forEach(([x, z]) => g.push(caja(0.13, H, 0.13, x, H / 2, z))); for (let y = 0; y < H - 1; y += 1.4) e.forEach((a, k) => { const q = e[(k + 1) % 4]; g.push(tubo(v(a[0], y, a[1]), v(q[0], y + 1.4, q[1]), 0.035, 0.035, 5), tubo(v(a[0], y, a[1]), v(q[0], y, q[1]), 0.035, 0.035, 5)) })
    const t = pieza(g, M.amarillo); t.position.set(X5 + 3, 0, -17)
    for (const z of [-0.55, 0.55]) j.push(tubo(v(-9, 0, z), v(28, 0, z), 0.07), tubo(v(0, 0, z), v(0, 5, 0), 0.07)); j.push(tubo(v(0, 1.3, 0), v(28, 1.1, 0), 0.06), tubo(v(0, 5, 0), v(19, 1.2, 0), 0.03), tubo(v(0, 5, 0), v(-8.5, 0, 0), 0.03))
    for (let x = 0; x < 28; x += 1.4) for (const z of [-0.55, 0.55]) j.push(tubo(v(x, 0, z), v(x + 0.7, 1.2, 0), 0.03, 0.03, 5), tubo(v(x + 0.7, 1.2, 0), v(x + 1.4, 0, z), 0.03, 0.03, 5))
    pieza(j, M.amarillo, pluma5); pieza([caja(2.2, 1.6, 1.1, -8, -0.7, 0)], M.concreto, pluma5); pieza([caja(1.3, 1.6, 1.1, 1, -0.7, 1.1)], M.vidrio, pluma5); pieza([tubo(v(15, 0, 0), v(15, -6, 0), 0.03), caja(0.4, 0.6, 0.3, 15, -6.2, 0)], M.oscuro, pluma5)
    pluma5.position.set(X5 + 3, H, -17); esc.add(pluma5)
  }

  // ========== 6 · Nave de acero: pórticos que se izan uno a uno, correas y cubierta
  const X6 = 121, LUZ = 9.2, ALC = 6.6, FL = 2.9, porticos = [], correas = [], techo = []
  const arco = (t, k = 0) => v(-LUZ + 2 * LUZ * t, ALC + Math.sin(Math.PI * t) * FL + k, 0)
  {
    const N = 16, g = []
    for (const s of [-1, 1]) g.push(caja(0.34, ALC + 0.5, 0.03, s * LUZ, (ALC + 0.5) / 2, 0.14), caja(0.34, ALC + 0.5, 0.03, s * LUZ, (ALC + 0.5) / 2, -0.14), caja(0.03, ALC + 0.5, 0.28, s * LUZ, (ALC + 0.5) / 2, 0), caja(0.6, 0.05, 0.6, s * LUZ, 0.05, 0))
    for (let i = 0; i < N; i++) { const a = arco(i / N), b = arco((i + 1) / N), c = arco(i / N, 0.8), d = arco((i + 1) / N, 0.8); g.push(tubo(a, b, 0.07, 0.07, 8), tubo(c, d, 0.07, 0.07, 8), tubo(a, c, 0.04, 0.04, 6), i % 2 ? tubo(a, d, 0.04, 0.04, 6) : tubo(c, b, 0.04, 0.04, 6)) } g.push(tubo(arco(1), arco(1, 0.8), 0.04, 0.04, 6))
    for (let k = 0; k < 6; k++) { const o = pieza(g.map((q) => q.clone()), M.naranja); o.position.set(X6, 0, -1 - k * 5); porticos.push(o) }
    for (let k = 0; k < 5; k++) {
      const c = []; for (let i = 0; i <= N; i += 2) { const a = arco(i / N, 0.88); c.push(caja(0.1, 0.16, 5, a.x, a.y, -2.5)) }
      const o = pieza(c, M.galva); o.position.set(X6, 0, -1 - k * 5); correas.push(o)
      if (k > 1) { const n = 150, P = [], U = [], I = []; for (let i = 0; i <= n; i++) { const a = arco(i / n, 1.0); for (const z of [0, -5]) { P.push(a.x, a.y + (i % 2 ? 0.045 : -0.045), z); U.push(a.x, z) } if (i < n) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3) } const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(P, 3)); q.setAttribute('uv', new Float32BufferAttribute(U, 2)); q.setIndex(I); const fl = q.toNonIndexed(); fl.computeVertexNormals(); const m = new Mesh(fl, M.galva); m.castShadow = m.receiveShadow = true; m.position.set(X6, 0, -1 - k * 5); esc.add(m); techo.push(m) }
    }
    const za = []; for (const s of [-1, 1]) { za.push(caja(1.8, 0.6, 1.1, X6 + s * LUZ, -1.9, -0.5), caja(0.7, 1.7, 0.7, X6 + s * LUZ, -0.82, -0.3)); for (let k = 0; k < 6; k++) za.push(caja(0.8, 0.12, 0.8, X6 + s * LUZ, 0.1, -1 - k * 5)) } za.push(caja(19.6, 0.2, 27.6, X6, 0, -13.78)); pieza(za, M.concreto)
  }

  // ========== 7 · Vía: cada capa queda escalonada para verse en el corte
  const X7 = 144, capas = [['tierra', -1.05, 0.12, 0, 17.4], ['grava', -0.93, 0.42, -0.02, 15.6], ['grava', -0.51, 0.3, -3, 14.6], ['asfalto', -0.21, 0.16, -6, 13.8], ['asfalto', -0.05, 0.1, -8.6, 13.2]].map(([m, y, h, z, w], i) => {
    const L = 150 + z, mm = pbr(m, i === 2 ? { color: 0xd8c8a8 } : i === 3 ? { color: 0xbdbdbd } : i === 0 ? { color: 0xb09478 } : {}), o = pieza(caja(w, h, L, 0, y + h / 2, L / 2), mm); o.position.set(X7, 0, -150); return o
  })
  const pintura = [], bordillo = []
  for (let z = -11; z > -148; z -= 5) pintura.push(caja(0.16, 0.015, 2.6, X7, 0.056, z)); for (const s of [-1, 1]) pintura.push(caja(0.13, 0.015, 139, X7 + s * 5.9, 0.056, -79.5))
  for (let i = 0; i < 10; i++) pintura.push(caja(0.55, 0.015, 3, X7 - 5.4 + i * 1.2, 0.057, -13.8))
  for (const s of [-1, 1]) { bordillo.push(caja(0.24, 0.62, 149, X7 + s * 6.85, -0.08, -75), caja(1.9, 0.18, 149, X7 + s * 7.85, 0.13, -75)) }
  pieza([-1, 1].map((s) => caja(1.95, 1.04, 149.6, X7 + s * 7.85, -0.5, -74.85)), pbr('tierra', { color: 0xc9b49a }))
  const uV = { k: 'V', value: -150 }, porZ = (m) => { m = nivel(m, uV); const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('vMun.y>uNivel+bq', 'vMun.z>uNivel') }; m.customProgramCacheKey = () => 'z'; return m }
  pieza(pintura, porZ(M.blanco), esc, false); pieza(bordillo, porZ(M.concreto))
  const rodillo = new Group()
  pieza([new CylinderGeometry(0.72, 0.72, 2, 36).rotateZ(Math.PI / 2).translate(0, 0.72, 1.6), new CylinderGeometry(0.72, 0.72, 2, 36).rotateZ(Math.PI / 2).translate(0, 0.72, -1.6)], M.cromo, rodillo)
  pieza([perfil([[-2.3, 1.1], [2.3, 1.1], [2.35, 1.75], [0.9, 1.8], [0.8, 1.35], [-0.6, 1.35], [-0.75, 1.9], [-2.3, 1.85]], 1.5, 0.08).rotateY(-Math.PI / 2), ...[-1, 1].flatMap((s) => [caja(0.08, 0.9, 0.3, s * 1.06, 1.1, 1.6), caja(0.08, 0.9, 0.3, s * 1.06, 1.1, -1.6)])], M.amarillo, rodillo)
  pieza([caja(0.6, 0.5, 0.6, 0, 1.65, -0.1), ...[[-0.7, 0.8], [0.7, 0.8], [-0.7, -0.7], [0.7, -0.7]].map(([x, z]) => caja(0.06, 1.5, 0.06, x, 2.4, z)), caja(1.7, 0.08, 1.9, 0, 3.15, 0.05)], M.oscuro, rodillo); esc.add(rodillo)

  // ---------- Cada frente según su avance
  const FRENTES = 7, avance = new Array(FRENTES).fill(0)
  function poner(seg) {
    const [a, b, c, d, e, f, g] = avance, tr = (t, x, y) => paso(x, y, t)
    terreno(tr(c, 0.02, 0.95), tr(d, 0, 0.3), tr(g, 0, 0.15))
    gN.setDrawRange(0, Math.floor(nivelesH.length * tr(a, 0.05, 0.85)) * 2)
    const k = Math.min(3, Math.floor(calma ? 0 : (seg * 0.45) % 4)), m = miras[k], u = calma ? 1 : acota(((seg * 0.45) % 1) * 5)
    gL.attributes.position.setXYZ(0, ESTACION.x + 0.2, ESTACION.y + 1.8, ESTACION.z); gL.attributes.position.setXYZ(1, mezcla(ESTACION.x, m.x, u), mezcla(ESTACION.y, m.y, u) + 1.8, mezcla(ESTACION.z, m.z, u)); gL.attributes.position.needsUpdate = true; visual.material.opacity = tr(a, 0.05, 0.2)
    const baja = tr(b, 0.12, 0.95)
    uD.value = mezcla(11.5, 2.3, baja); cascote.forEach((o) => { o.visible = baja > 0.02; o.position.y = -1.9 * (1 - baja) - 0.15 })
    const s2 = b > 0.03 && b < 1 ? seg : 2.2
    exD.torre.rotation.y = 0.12 * Math.sin(s2 * 0.7); exD.pluma.rotation.z = mezcla(0.42, -0.06, baja) + 0.05 * Math.sin(s2 * 1.3); exD.brazo.rotation.z = 0.75 + 0.16 * Math.sin(s2 * 1.1); exD.cuchara.rotation.z = 0.35 * Math.sin(s2 * 1.1 + 1)
    const yF = (x, z) => altura(x, z, tr(c, 0.02, 0.95), 0, 0)
    ex.raiz.position.y = yF(46.2, -7.4) - 0.03; ex.mover((c > 0.02 && c < 1 ? seg : 2) * 1.15, -0.25)
    vo.g.position.y = yF(52.4, -10.4) - 0.03; vo.carga.scale.setScalar(Math.max(0.01, tr(c, 0.25, 0.95)))
    uT.value = mezcla(ALTURA + 0.6, -0.4, tr(d, 0.28, 0.72))
    anclas.forEach((o, i) => { const j = 3 - i, t = tr(d, 0.4 + j * 0.1, 0.62 + j * 0.1); o.va.visible = t > 0.01; o.va.scale.x = Math.max(0.01, t); o.cab.visible = t > 0.6 })
    uE.value = mezcla(-3, 17, tr(e, 0, 0.98)); pluma5.rotation.y = 0.9 + 0.5 * Math.sin(seg * 0.13)
    porticos.forEach((o, i) => { const t = tr(f, i * 0.09, 0.2 + i * 0.09); o.visible = f > i * 0.09 + 0.001; o.rotation.x = (-Math.PI / 2) * 0.97 * (1 - t); o.position.y = 0.16 * (1 - t) })
    correas.forEach((o, i) => { const t = tr(f, 0.3 + i * 0.09, 0.42 + i * 0.09); o.visible = t > 0.01; o.scale.z = Math.max(0.01, t) })
    techo.forEach((o, i) => { const t = tr(f, 0.68 + i * 0.09, 0.82 + i * 0.09); o.visible = t > 0.01; o.position.z = -1 - (i + 2) * 5 - (1 - t) * 5 })
    capas.forEach((o, i) => { const t = tr(g, 0.08 + i * 0.13, 0.36 + i * 0.13); o.visible = t > 0.005; o.scale.z = Math.max(0.01, 0.55 + 0.45 * t) * (t > 0 ? 1 : 0.01) })
    const vz = mezcla(-70, 0.5, tr(g, 0.7, 1)); uV.value = g < 0.68 ? -400 : vz
    rodillo.visible = g > 0.45; rodillo.position.set(X7 + 3.2, 0.05, mezcla(-62, -17, tr(g, 0.5, 0.95)) + (g >= 1 ? 1.6 * Math.sin(seg * 0.35) : 0))
  }

  // ---------- El edificio CASMEL, a lo lejos: une este terreno con la portada
  {
    const U = 0.45, X = (x) => (x - 163.8) * U, Y = (y) => (134.8 - y) * U + 13.5, g = new Group(), pz = (m, geo) => { const o = pieza(geo, m, g, false); o.receiveShadow = false }
    const fig = (p, d, z) => new ExtrudeGeometry(new Shape(p.map(([x, y]) => new Vector2(X(x), Y(y)))), { depth: d, bevelEnabled: false }).translate(0, 0, z)
    pz(M.blanco, MARCOS.map((p) => fig(p, 16, -16)))
    pz(M.oscuro, [[119.6, 47.6, 158.7, 134.6], [158.7, 66.6, 185.6, 134.6], [185.6, 94.4, 203.8, 134.6]].map(([a, b, c, d]) => caja(X(c) - X(a), Y(b) - Y(d), 12, (X(a) + X(c)) / 2, (Y(b) + Y(d)) / 2, -9)).concat([caja(36, 13, 12, 0, 7, -9)]))
    pz(M.vidrio, [...[[137.5, 66.2], [164.5, 66.2], [137.5, 93.6], [164.5, 93.6]].map(([x, y]) => caja(9.7, 9.7, 1, X(x) + 4.86, Y(y) - 4.86, -0.6)), caja(72, 5.6, 14, 0, 2.9, -4)])
    pz(M.concreto, [caja(77, 0.5, 25, 0, 5.95, -4)])
    const A = [[166.77, 39.16], [180.39, 42.6], [197.33, 53.87], [206.76, 69.9], [208.87, 82.53]], D = [[166.12, 52.63], [182.2, 58.15], [192.97, 69.59], [196.6, 82.53]]
    pz(M.naranja, [0, 1, 2, 3].map((i) => fig(i < 3 ? [A[i], D[i], A[i + 1]] : [A[3], D[3], A[4]], 0.6, -0.6)))
    const xs = LETRAS.flat().filter((q) => q.length > 2).map((q) => q[q.length - 2]), md = (Math.min(...xs) + Math.max(...xs)) / 2, k = 58 / 269
    pz(M.blanco, LETRAS.map((d) => { const p = new ShapePath(); for (const [o, ...a] of d) { const q = a.map((n, i) => (i % 2 ? (176.24 - n) * k + 6.2 : (n - md) * k)); if (o === 'm') p.moveTo(...q); else if (o === 'l') p.lineTo(...q); else if (o === 'c') p.bezierCurveTo(...q) } let ar = 0; const pt = p.subPaths[0].getPoints(); pt.forEach((a, i) => { const b = pt[(i + 1) % pt.length]; ar += a.x * b.y - b.x * a.y }); return new ExtrudeGeometry(p.toShapes(ar > 0), { depth: 0.6, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, 6.4) }))
    g.scale.setScalar(0.5); g.position.set(-3, 0, -128); esc.add(g)
  }

  // ---------- Cámara: [x, y de la mira, distancia, altura, desvío lateral]. La primera llega desde la portada; la última mira toda la obra
  const VISTAS = [[-3, 14.3, 84, -1.8, 0], [-3, 2.0, 38, 5.2, 5], [25, 2.4, 40, 4.4, 6], [49, 0.4, 42, 8.2, -6], [69, 3.4, 52, 5.4, -23], [97.5, 5.6, 72, 6, -16], [121, 3.6, 54, 5, -13], [143.5, 1.6, 40, 7.2, -8], [84, 4, 150, 34, -40]]
  let ancho = 0, alto = 0, vista = [...VISTAS[0]], lejos = 1, angosto = false
  function medir() {
    const w = lienzo.clientWidth, h = lienzo.clientHeight
    if (!w || !h || (w === ancho && h === alto)) return
    ancho = w; alto = h; r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75) * calidad); r.setSize(w, h, false)
    const a = w / h; cam.aspect = a; angosto = a < 1.2; lejos = a < 1.5 ? Math.min(2.05, (1.5 / a) * 0.72) : 1
    // el texto ocupa la parte baja: la escena se sube con desplazamiento de lente
    cam.setViewOffset(w, h, 0, h * (angosto ? 0.13 : 0.07), w, h); cam.updateProjectionMatrix()
  }
  function mirar(seg) {
    const [x, y, d, h, l] = vista, o = calma ? 0 : Math.sin(seg * 0.17) * 0.9
    cam.position.set(x + l + o, y + h, d * lejos); cam.lookAt(x, y, -5)
    const n = Math.min(144, x); sol.target.position.set(n, 0, -8); sol.position.set(n - 34, 46, 27)
  }

  // ---------- Reloj. q: posición en el recorrido (-1 llega de la portada, 0 a 7 los oficios, 8 vista de toda la obra)
  let meta = -1, q = -1, t0 = 0, seg = 2, visible = false, quieta = false, pedido = 0, calidad = 1, cuenta = 0, acum = 0
  const OBRA = 0.7 // parte de cada tramo en que trabaja el frente; el resto es el viaje al siguiente
  const pedir = () => { if (!pedido && visible && !document.hidden) { t0 = 0; pedido = requestAnimationFrame(cuadro) } }
  function situar() {
    const i = Math.max(0, Math.min(6, Math.floor(q))), f = q - i
    avance.forEach((_, n) => (avance[n] = acota((q - n + 0.08) / (OBRA + 0.02))))
    let a = i + 1, b = i + 2, u = paso(OBRA, 1.0, f)
    if (q < 0) { a = 0; b = 1; u = paso(-1, 0, q) } else if (i === 6) { a = 7; b = 8; u = paso(7.5, 8.4, q) }
    vista = VISTAS[a].map((x, n) => mezcla(x, VISTAS[b][n], u))
  }
  function dibujar() { situar(); medir(); poner(seg); mirar(seg); r.render(esc, cam) }
  function cuadro(t) {
    pedido = 0
    const real = t0 ? (t - t0) / 1000 : 0, dt = Math.min(0.05, real); t0 = t; if (!quieta) seg += dt
    q = calma || Math.abs(meta - q) < 0.0004 ? meta : q + (meta - q) * (1 - Math.exp(-dt * 5.5))
    dibujar()
    if (real && real < 0.5) { acum += real; if (++cuenta === 45) { if (acum / 45 > 0.03 && calidad > 0.5) { calidad *= 0.82; ancho = 0 } cuenta = acum = 0 } }
    if (visible && !document.hidden && !calma) pedido = requestAnimationFrame(cuadro)
  }
  document.addEventListener('visibilitychange', pedir)
  new ResizeObserver(pedir).observe(lienzo)
  dibujar()
  curvas.name = 'curvas'; visual.name = 'visual'; suelo.name = 'suelo'; cara.name = 'cara'; exD.raiz.name = 'exD'; ex.raiz.name = 'ex'; vo.g.name = 'vo'; rodillo.name = 'rodillo'; pluma5.name = 'pluma5'
  return {
    interno: { esc, cam, avance, poner, mirar, uD, uT, uE, uV, VISTAS, ver: (n) => { q = n; situar() }, vista: () => vista, moviles: { exD, ex, vo, anclas, porticos, correas, techo, capas, rodillo, pluma5, cascote } },
    recorrer(n) { meta = calma && n >= 0 && n < 7 ? Math.floor(n) + 0.7 : n; if (calma) pedir() },
    activa(v) { if (visible !== v) { visible = v; if (v) q = Math.abs(meta - q) > 1.5 ? meta : q; pedir() } },
    pausar(v) { quieta = v },
    fijar(n, s = 3) { q = meta = n; seg = s; visible = false; dibujar() },
    rendimiento(n = 20) { const c = r.getContext(), b = new Uint8Array(4), a = performance.now(); for (let i = 0; i < n; i++) { seg += 0.016; dibujar(); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, b) } return { ms: (performance.now() - a) / n } },
  }
}
