/* Reproduce los cuadros renderizados en Blender. Un solo riel para toda la página:
   0..I  el edificio se construye (corre solo). Con un total mayor, `ir` avanza por los cuadros siguientes según el scroll.
   Carga primero cuadros salteados para que siempre haya algo que mostrar y luego completa los intermedios. */
export function crearSecuencia(lienzo, { base, tramos, alListo, salto = 1, desde = false }) {
  const g = lienzo.getContext('2d', { alpha: false }), n = tramos.total, img = new Array(n).fill(null), pedidos = new Set()
  const mando = new AbortController(), op = { signal: mando.signal }
  // en celular o con ahorro de datos se descarga un cuadro de cada dos
  if (salto > 1) for (let i = 0; i < n; i++) if (i % salto && i !== tramos.intro && i !== n - 1) pedidos.add(i)
  let pos = desde ? tramos.intro : 0, meta = tramos.intro, viva = false, parada = false, ultimo = -1, pide = 0, antes = 0, foco = 0, enVuelo = 0, visible = true, intro = !desde, lista = desde
  const url = (i) => `${base}/${String(i).padStart(4, '0')}.webp`
  // Prioridad: lo cercano a donde está la persona, y dentro de eso los cuadros salteados
  const costo = (i) => Math.abs(i - foco) * (i < foco ? 1.6 : 1) + (i % 8 ? (i % 4 ? (i % 2 ? 90 : 60) : 30) : 0)
  function surtir() {
    while (enVuelo < 6) {
      let m = -1, mc = 1e9
      for (let i = 0; i < n; i++) if (!pedidos.has(i)) { const c = costo(i); if (c < mc) { mc = c; m = i } }
      if (m < 0) return
      pedidos.add(m); enVuelo++
      const x = new Image(); x.src = url(m)
      x.decode().then(() => { img[m] = x }, () => {}).finally(() => { enVuelo--; surtir(); ultimo = -1; if (!viva && (img[0] || desde && img[m])) { viva = true; alListo?.() } andar() })
    }
  }
  const cerca = (i, d) => { for (; i >= 0 && i < n; i += d) if (img[i]) return i; return -1 }
  function pintar(p) {
    const a = cerca(Math.floor(p), -1), b = cerca(Math.min(n - 1, Math.floor(p) + 1), 1)
    const dib = (i, f) => { const m = img[i], e = Math.max(lienzo.width / m.width, lienzo.height / m.height), w = m.width * e, h = m.height * e; g.globalAlpha = f; g.drawImage(m, (lienzo.width - w) / 2, (lienzo.height - h) / 2, w, h) }
    if (a < 0 && b < 0) return
    if (a < 0) return dib(b, 1)
    dib(a, 1)
    // mezcla con el siguiente solo si es contiguo: así el paso se ve continuo y no aparece doble imagen
    if (b > a && b - a > 2) { if (p - a > (b - a) / 2) dib(b, 1) } else if (b > a) { const f = (p - a) / (b - a); if (f > 0.02) dib(b, Math.min(1, f)) }
    g.globalAlpha = 1
  }
  function cuadro(t) {
    pide = 0
    const dt = Math.min(0.05, (t - antes) / 1000 || 0.016); antes = t
    if (intro && !parada && viva) {
      // la obra avanza sola al ritmo de lo ya descargado; si alguien baja, se apura y no espera a la red
      const baja = meta > tramos.intro, sig = Math.min(tramos.intro, pos + dt * tramos.fps * (baja ? 5 : 1)), c = cerca(Math.ceil(sig), 1)
      if (baja || (c >= 0 && c - sig <= 8)) pos = sig
      if (meta > tramos.intro + 24) pos = tramos.intro
      if (pos >= tramos.intro) { intro = false; lista = true }
    } else if (!intro) { const d = meta - pos; pos += d * (1 - Math.exp(-dt * 9)); if (Math.abs(d) < 0.01) pos = meta }
    if (Math.abs(pos - foco) > 3) { foco = pos; surtir() }
    if (Math.abs(pos - ultimo) > 0.004) { pintar(pos); ultimo = pos }
    if ((intro && !parada) || (!intro && pos !== meta)) andar()
  }
  const andar = () => { if (visible) pide ||= requestAnimationFrame(cuadro) }
  function medir() { const d = Math.min(devicePixelRatio || 1, 2); lienzo.width = Math.round(lienzo.clientWidth * d); lienzo.height = Math.round(lienzo.clientHeight * d); g.imageSmoothingQuality = 'high'; ultimo = -1; andar() }
  addEventListener('resize', medir, op); medir(); surtir()
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; antes = performance.now(); andar() }, op)
  return {
    ir(p) { meta = Math.max(tramos.intro, Math.min(n - 1, Math.round(p / salto) * salto)); // al detenerse queda un cuadro entero y nítido
      if (intro && parada && meta > tramos.intro) { intro = false } andar() },
    saltar(p) { meta = pos = Math.max(0, Math.min(n - 1, Math.round(p / salto) * salto)); intro = false; foco = pos; surtir(); andar() },
    cerrar() { mando.abort(); cancelAnimationFrame(pide); visible = false; for (let i = 0; i < n; i++) pedidos.add(i) },
    pausar(v) { parada = v; antes = performance.now(); andar() },
    estado: () => ({ pos, meta, intro, lista, cargados: img.filter(Boolean).length, n }),
  }
}
