// Saca a archivos la geometría de las dos escenas para llevarla a Blender. Se usa con herramientas de escritorio, no en la web.
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { Group, Mesh, InstancedMesh, MeshStandardMaterial } from 'three'
import { crearPortada } from './portada.js'
import { crearCorte } from './corte.js'
const b64 = (b) => new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(new Blob([b])) })
const liso = new Map()
function limpia(o, i, pref) {
  // cada malla lleva su nombre y su material sin texturas: los materiales de verdad se hacen en Blender
  o.traverse((m) => {
    if (!m.isMesh && !m.isLineSegments) return
    m.visible = true; m.userData = {}
    const f = (q) => { const k = (q.name || 'sin') + '#' + (q.color ? q.color.getHexString() : 'x'); if (!liso.has(k)) { const n = new MeshStandardMaterial({ color: q.color || 0xffffff, vertexColors: !!q.vertexColors }); n.name = k; liso.set(k, n) } return liso.get(k) }
    m.material = Array.isArray(m.material) ? m.material.map(f) : f(m.material); m.name = `${pref}${i}_${m.name || 'malla'}`
  })
}
async function saca(esc, pref, salta) {
  const g = new Group(), hijos = [...esc.children].filter((o) => !o.isLight && !salta(o))
  hijos.forEach((o, i) => { const base = o.name; limpia(o, i, pref); o.visible = true; o.name = `${pref}${i}` + (base ? '_' + base : ''); g.add(o) })
  return b64(await new GLTFExporter().parseAsync(g, { binary: true, onlyVisible: false }))
}
window.exportar = async () => {
  const a = document.createElement('div'); a.style.cssText = 'width:1600px;height:900px;position:relative'; document.body.append(a)
  const lz = () => { const c = document.createElement('canvas'); c.style.cssText = 'width:1600px;height:900px;position:absolute'; a.append(c); return c }
  const p = crearPortada(lz()), c = crearCorte(lz()), P = p.interno, C = c.interno, F = { portada: [], corte: [] }
  p.fijar(14); c.fijar(7)
  const esSh = (o) => { let s = false; o.traverse((m) => { if (m.material && [].concat(m.material).some((x) => x.isShaderMaterial || x.type === 'MeshBasicMaterial')) s = true }); return s }
  // movimientos: portada por segundos, corte por posición del recorrido
  const T = (o) => { o.updateMatrixWorld(true); return { p: o.position.toArray(), r: [o.rotation.x, o.rotation.y, o.rotation.z], s: o.scale.toArray(), v: o.visible } }
  for (let t = 0; t <= 9.6; t += 0.05) { P.poner(t); F.portada.push({ t, E: P.uE.value, P: P.uP.value, L: P.uL.value, luz: P.uLuz.value, dia: P.uDia.value, tri: P.tri.map((o) => [o.position.y, o.userData.mt.opacity]), cuerda: [P.cuerda.material.opacity], g1: P.g1.t.rotation.y, g2: P.g2.t.rotation.y }) }
  const M = C.moviles
  for (let n = 0; n <= 7.0001; n += 0.02) {
    C.ver(n); C.poner(2 + n * 6)
    const e = (x) => ({ raiz: T(x.raiz), torre: T(x.torre), pluma: T(x.pluma), brazo: T(x.brazo), cuchara: T(x.cuchara) })
    F.corte.push({ q: n, av: [...C.avance], D: C.uD.value, T: C.uT.value, E: C.uE.value, V: C.uV.value, exD: e(M.exD), ex: e(M.ex), vo: T(M.vo.g), carga: T(M.vo.carga), anclas: M.anclas.map((o) => [o.va.visible ? o.va.scale.x : 0, o.cab.visible]), por: M.porticos.map(T), cor: M.correas.map(T), tec: M.techo.map(T), cap: M.capas.map(T), rod: T(M.rodillo), pl: M.pluma5.rotation.y, cas: M.cascote.map(T) })
  }
  // índices de los objetos dentro de cada escena, para encontrarlos en Blender
  const idx = (esc, o) => [...esc.children].filter((x) => !x.isLight && !esSh(x)).indexOf(o)
  F.indices = { tri: P.tri.map((o) => idx(P.esc, o)), cuerda: idx(P.esc, P.cuerda), g1: idx(P.esc, P.g1.b), g2: idx(P.esc, P.g2.b), exD: idx(C.esc, M.exD.raiz), ex: idx(C.esc, M.ex.raiz), vo: idx(C.esc, M.vo.g), anclas: M.anclas.map((o) => idx(C.esc, o.va.parent)), por: M.porticos.map((o) => idx(C.esc, o)), cor: M.correas.map((o) => idx(C.esc, o)), tec: M.techo.map((o) => idx(C.esc, o)), cap: M.capas.map((o) => idx(C.esc, o)), rod: idx(C.esc, M.rodillo), pl: idx(C.esc, M.pluma5), cas: M.cascote.map((o) => idx(C.esc, o)), suelo: C.esc.children.filter((x) => !x.isLight && !esSh(x)).findIndex((x) => x.name === 'suelo'), cara: C.esc.children.filter((x) => !x.isLight && !esSh(x)).findIndex((x) => x.name === 'cara'), curvas: C.esc.children.filter((x) => !x.isLight && !esSh(x)).findIndex((x) => x.name === 'curvas') }
  P.poner(14); C.ver(7); C.poner(20); p.pausar(true); c.activa(false)
  const e1 = [...P.esc.children], e2 = [...C.esc.children]
  return { mov: JSON.stringify(F), portada: await saca(P.esc, 'P', esSh), corte: await saca(C.esc, 'C', esSh) }
}
