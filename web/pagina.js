const $ = (s, d = document) => d.querySelector(s)
const calma = matchMedia('(prefers-reduced-motion: reduce)').matches
const TEL = '51960642013'
const wa = (t) => `https://wa.me/${TEL}?text=${encodeURIComponent(t)}`
document.querySelectorAll('[data-wa]').forEach((a) => { a.href = wa(a.dataset.wa); a.target = '_blank'; a.rel = 'noopener' })

/* ---------- Portada: el edificio se construye una sola vez y luego la escena sigue viva (grúas, viento, nubes) en un bucle sin corte.
   Con movimiento reducido o ahorro de datos queda la imagen del edificio terminado */
const pausa = $('#pausa'), escena = $('#escena'), cierre = $('#cotizar'), flota = $('#flota')
const vertical = () => innerWidth / innerHeight < 1.05
let modo = vertical(), intro = null, bucle = null, terminada = false, quieta = false, aLaVistaPortada = true, pide = 0
const video = (tipo) => { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = `portada/${modo ? 'v' : 'h'}-${tipo}.mp4`; escena.append(v); return v }
const fija = () => { escena.style.backgroundImage = `url(img/portada-${vertical() ? 'v' : 'h'}.jpg)` }
const seguir = () => { const v = terminada ? bucle : intro; if (!v) return; if (quieta || !aLaVistaPortada) v.pause(); else v.play().catch(fija) }
function montarPortada() {
  escena.querySelectorAll('video').forEach((v) => { v.pause(); v.removeAttribute('src'); v.load(); v.remove() })
  intro = terminada ? null : video('intro'); bucle = video('bucle'); bucle.loop = true
  if (terminada) fija()
  // el último cuadro de la construcción queda debajo hasta que el bucle ya está corriendo
  bucle.addEventListener('playing', () => bucle.classList.add('si'))
  intro?.addEventListener('playing', () => { intro.classList.add('si'); pausa.hidden = false })
  intro?.addEventListener('ended', () => { terminada = true; seguir() })
  intro?.addEventListener('error', () => { fija(); terminada = true; seguir() })
  seguir()
}
if (calma || navigator.connection?.saveData) { fija(); addEventListener('resize', fija) }
else {
  montarPortada()
  addEventListener('resize', () => { if (vertical() !== modo) { modo = vertical(); montarPortada() } })
  new IntersectionObserver(([e]) => { aLaVistaPortada = e.isIntersecting; seguir() }).observe(escena)
  pausa.addEventListener('click', () => {
    quieta = !quieta; seguir()
    pausa.setAttribute('aria-pressed', quieta)
    $('span', pausa).textContent = quieta ? 'Seguir animación' : 'Pausar animación'
    $('use', pausa).setAttribute('href', quieta ? '#i-play' : '#i-pausa')
  })
}
function alBajar() {
  pide = 0
  flota.classList.toggle('si', scrollY > innerHeight * 0.8 && cierre.getBoundingClientRect().top > innerHeight * 0.75)
}
const mover = () => { pide ||= requestAnimationFrame(alBajar) }
addEventListener('scroll', mover, { passive: true })
addEventListener('resize', mover)

/* ---------- Pestañas accesibles, con flechas */
function pestanas(caja, nombres, alElegir) {
  const b = nombres.map((n, i) => {
    const x = document.createElement('button')
    x.type = 'button'; x.role = 'tab'; x.innerHTML = n
    x.addEventListener('click', () => elegir(i, true))
    caja.append(x)
    return x
  })
  caja.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!d) return
    e.preventDefault()
    const i = (b.indexOf(document.activeElement) + d + b.length) % b.length
    b[i].focus({ preventScroll: true }); elegir(i, true)
  })
  function elegir(i, usuario) {
    b.forEach((x, k) => { x.setAttribute('aria-selected', k === i); x.tabIndex = k === i ? 0 : -1 })
    if (caja.scrollWidth > caja.clientWidth) caja.scrollTo({ left: b[i].offsetLeft - caja.offsetLeft - 16, behavior: calma ? 'auto' : 'smooth' })
    alElegir(i, usuario)
  }
  return elegir
}

/* ---------- Servicios: textos del brochure, ordenados como avanza una obra */
const SERVICIOS = [
  ['Estudios topográficos', ['Puntos de control con GPS diferencial', 'Curvas de nivel, perfiles y secciones', 'Trazo, replanteo y verticalidad en obra', 'Áreas, volúmenes y planos as built']],
  ['Demoliciones', ['Estudio y plan de demolición', 'Mediciones y presupuesto', 'Documentación gráfica y técnica', 'Seguridad y salud en el trabajo']],
  ['Movimiento de tierras', ['Movimiento masivo de tierras', 'Excavación para cimientos y naves', 'Escolleras y obras subterráneas', 'Saneamiento y abastecimiento']],
  ['Sostenimiento de taludes', ['Anclajes, mallas y concreto proyectado', 'Barreras dinámicas contra huaicos', 'Mallas colgadas tipo cortina']],
  ['Edificaciones', ['Expedientes técnicos completos', 'Mercados y construcciones industriales', 'Conjuntos habitacionales', 'Estructuras aporticadas y de ductilidad limitada']],
  ['Estructuras metálicas', ['Naves industriales y puentes grúa', 'Tolvas, silos y tanques', 'Tuberías de acero al carbono e inoxidable', 'Ingeniería básica y de detalle']],
  ['Obras viales', ['Rehabilitación de carreteras', 'Pavimentos rígidos y flexibles', 'Pistas, veredas y habilitación urbana', 'Pruebas de densidad de campo']],
]
/* Cada servicio abre sus actividades y reproduce su maqueta una vez; al terminar queda la obra hecha */
const lamina = $('#lamina'), oficios = $('#oficios'), maquetas = []
let actual = -1, aLaVista = false
oficios.innerHTML = SERVICIOS.map(([n, l], i) => `<li><h3><button type="button" aria-expanded="false" aria-controls="of${i}"><span>${i + 1}</span>${n}</button></h3><div class="hace" id="of${i}"><ul>${l.map((t) => `<li>${t}</li>`).join('')}</ul></div></li>`).join('')
const filas = [...oficios.children], botones = filas.map((f) => $('button', f))
function maqueta(i) {
  if (maquetas[i]) return maquetas[i]
  const v = document.createElement('video')
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = `servicios/${i + 1}.mp4`; v.setAttribute('aria-hidden', 'true')
  if (calma) v.poster = `servicios/${i + 1}.jpg`
  lamina.append(v)
  return (maquetas[i] = v)
}
function correr() { const v = maqueta(actual); v.currentTime = 0; v.play().catch(() => {}) }
function elegirServicio(i) {
  filas.forEach((f, k) => { f.classList.toggle('abierta', k === i); botones[k].setAttribute('aria-expanded', k === i); $('.hace', f).inert = k !== i })
  lamina.setAttribute('aria-label', `Animación: ${SERVICIOS[i][0].toLowerCase()}`)
  actual = i
  maqueta(i)
  maquetas.forEach((v, k) => { v.classList.toggle('si', k === i); if (k !== i) v.pause() })
  if (aLaVista && !calma) correr()
}
botones.forEach((b, i) => b.addEventListener('click', () => elegirServicio(i)))
$('#repetir').addEventListener('click', correr)
// los videos se piden al acercarse a la sección; la primera maqueta arranca cuando se ve
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); elegirServicio(0) } }, { rootMargin: '600px' }).observe(lamina)
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); aLaVista = true; if (actual < 0) elegirServicio(0); else if (!calma) correr(); SERVICIOS.forEach((_, i) => maqueta(i)) } }, { threshold: 0.45 }).observe(lamina)
alBajar()
$('#que').innerHTML = SERVICIOS.map(([n]) => `<option>${n}</option>`).join('') + '<option>Un mercado o galería completa</option>'
$('#que').value = 'Un mercado o galería completa'

/* ---------- Obras: nombre, lugar y cliente tal como figuran en el brochure */
const OBRAS = {
  'Mercados y galerías': [
    ['chancay', 'Mercado de abastos Santa Rosa', 'Chancay, Huaral', 'ACOMESAR', '20 121 m²'],
    ['exmadereros', 'Mercado Ex Madereros', 'Piura', 'ACOCEM', '23 373 m²', 1],
    ['telas', 'Centro comercial Mercado de Telas', 'Piura', 'APROCOMET', '24 741 m²', 1],
    ['velasco', 'Centro comercial Juan Velasco Alvarado', 'Piura', 'ACOMAJVA', '22 870 m²', 1],
  ],
  'Tierras y taludes': [
    ['yambrasbamba', 'Taludes, canaletas y reforestación', 'Yambrasbamba, Amazonas', 'Geosym Consultores y Cementos Pacasmayo', '8,13 ha'],
    ['quimpac', 'Plataforma de la nueva planta Quimpac', 'Callao', 'Química Pacífico y Constructora Eital', '24 000 m²'],
    ['breapampa', 'Plataformas de campamento, Breapampa', 'Ayacucho', 'Compañía Minera Buenaventura'],
    ['olmos', 'Reservorio Olmos y pozo de lodos', 'Lambayeque', 'SR Ingeniería y Construcción'],
  ],
  'Obra pública': [
    ['ayacucho-sei', 'Cuartel SEI y vía de acceso del aeropuerto', 'Ayacucho, 2010', 'CORPAC'],
    ['huanuco', 'Cerco perimétrico del aeropuerto', 'Huánuco, 2014', 'CORPAC'],
    ['picsi', 'Agua potable y alcantarillado de Picsi', 'Chiclayo, 2014', 'Municipalidad Distrital de Picsi'],
    ['ayacucho-pista', 'Asfalto y señalización del aeropuerto', 'Ayacucho, 2008', 'CORPAC'],
  ],
  'Estructuras metálicas': [
    ['comas', 'Tijerales, estructuras y cerramientos', 'Mall de Comas, Lima', 'JE'],
    ['sanmiguel', 'Plataforma para techo, Centro Médico San Miguel', 'Lima', 'Prosemedic'],
    ['mallay', 'Premontaje de espesador de 15,2 m', 'Unidad Mallay', 'Compañía Minera Buenaventura'],
    ['supe', 'Plataforma de acceso e interconexión de equipos', 'Planta Supe', 'Pesquera Diamante'],
  ],
}
const claves = Object.keys(OBRAS), muro = $('#muro')
pestanas($('#filtros'), claves, (i) => {
  muro.innerHTML = OBRAS[claves[i]].map(([f, n, l, c, a, r], k) => `<article class="obra${k ? '' : ' gran'}"><figure><img src="img/${f}.webp" alt="${n}, ${l}"${i ? '' : ' loading="lazy"'}>${r ? '<figcaption>Imagen 3D</figcaption>' : ''}</figure><div><h3>${n}</h3><p>${l}${a ? ` · <b>${a}</b>` : ''}</p><p>Cliente: ${c}</p></div></article>`).join('')
})(0)

/* ---------- Video de obra: solo corre cuando se ve */
const obra = $('#obra')
if (calma) obra.controls = true
else new IntersectionObserver(([e]) => (e.isIntersecting ? obra.play().catch(() => {}) : obra.pause()), { threshold: 0.25 }).observe(obra)

/* ---------- Cotizar: arma el mensaje; no se guarda nada */
$('#forma').addEventListener('submit', (e) => {
  e.preventDefault()
  const d = new FormData(e.target), donde = d.get('donde').trim(), area = d.get('area').trim().replace(/\s*m[²2]$/i, '')
  open(wa(`Hola, CASMEL. Quiero cotizar: ${d.get('que')}.${donde ? `\nLugar: ${donde}.` : ''}${area ? `\nÁrea aproximada: ${area} m².` : ''}`), '_blank', 'noopener')
})
