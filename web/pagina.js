const $ = (s, d = document) => d.querySelector(s)
const calma = matchMedia('(prefers-reduced-motion: reduce)').matches
const TEL = '51960642013'
const wa = (t) => `https://wa.me/${TEL}?text=${encodeURIComponent(t)}`
document.querySelectorAll('[data-wa]').forEach((a) => { a.href = wa(a.dataset.wa); a.target = '_blank'; a.rel = 'noopener' })

/* ---------- Una sola escena en tiempo real: portada, terreno y regreso. El scroll mueve la cámara.
   Sin WebGL o con movimiento reducido quedan imágenes fijas o cuadros quietos */
const pausa = $('#pausa'), escena = $('#escena'), portada = $('#inicio'), servicios = $('#servicios'), cierre = $('#cotizar'), flota = $('#flota')
let cine = null, corte = null, quieta = false, pide = 0
const foto = (n, c = '') => { const i = new Image(); i.alt = ''; i.className = c; i.src = `img/${n}-${innerWidth / innerHeight < 1.05 ? 'v' : 'h'}.jpg`; escena.prepend(i) }
const rampa = (x, a, b) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u) }
const PASO = () => (servicios.offsetHeight - innerHeight) / 7
function alBajar() {
  pide = 0
  const y = scrollY, h = innerHeight, q = (y - servicios.offsetTop) / PASO(), fin = 1 - cierre.getBoundingClientRect().top / h
  // c: cuánto se ve el terreno. Entra al dejar la portada y sale al llegar al cierre
  const sale = rampa(fin, -0.62, -0.3), c = y < h * 1.2 ? rampa(y / h, 0.62, 0.95) : 1 - sale
  escena.style.setProperty('--c', (corte || calma ? c : 0).toFixed(3))
  portada.style.setProperty('--s', Math.min(1, y / h).toFixed(3))
  servicios.style.setProperty('--f', (1 - rampa(q, 7.02, 7.4)).toFixed(3))
  cine?.bajar(y < h * 1.2 ? y / (h * 0.95) : 1 - rampa(fin, -0.55, 0.35))
  cine?.activa(!corte || c < 1)
  if (corte) {
    corte.activa(c > 0)
    corte.recorrer(q < 0 ? Math.max(-1, (y / h - 1) / 0.38) : Math.min(8.5, q))
  }
  alAvanzar(Math.min(6.999, Math.max(0, q)))
  flota.classList.toggle('si', y > h * 0.8 && fin < 0.25)
}
const mover = () => { pide ||= requestAnimationFrame(alBajar) }

async function escenas() {
  if (calma) foto('portada')
  else {
    const { crearPortada } = await import('./js/portada.js')
    cine = window.casmelPortada = crearPortada($('#cine'), { alListo: () => { escena.classList.add('viva'); pausa.hidden = false } })
    cine.empezar()
    pausa.addEventListener('click', () => {
      quieta = !quieta
      cine.pausar(quieta); corte?.pausar(quieta)
      pausa.setAttribute('aria-pressed', quieta)
      $('span', pausa).textContent = quieta ? 'Seguir animación' : 'Pausar animación'
      $('use', pausa).setAttribute('href', quieta ? '#i-play' : '#i-pausa')
    })
    if (matchMedia('(hover: hover)').matches) portada.addEventListener('pointermove', (e) => cine.cursor((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1))
    // el terreno se prepara cuando el edificio ya está armado, o apenas alguien empieza a bajar
    await new Promise((ok) => { setTimeout(ok, 10500); if (scrollY > 40) ok(); addEventListener('scroll', ok, { once: true, passive: true }) })
  }
  const { crearCorte } = await import('./js/corte.js')
  corte = window.casmel = crearCorte($('#lienzo'), { calma })
  mover()
}
escenas().catch((err) => { console.warn('Sin escena 3D: quedan las imágenes fijas.', err); if (!cine) foto('portada'); if (!corte) { foto('corte', 'foto-corte'); escena.append($('.foto-corte')); corte = { activa() {}, recorrer() {}, pausar() {} } } mover() })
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
const detalle = $('#detalle')
let actual = -1
const elegirServicio = pestanas($('#lista'), SERVICIOS.map(([n], i) => `<span>${i + 1}</span>${n}`), (i, usuario) => {
  if (usuario) return scrollTo({ top: servicios.offsetTop + PASO() * (i + 0.62), behavior: calma ? 'instant' : 'smooth' })
  detalle.innerHTML = `<h3>${SERVICIOS[i][0]}</h3><ul>${SERVICIOS[i][1].map((t) => `<li>${t}</li>`).join('')}</ul>`
})
const botones = [...document.querySelectorAll('#lista button')]
// Cada tramo de scroll es un oficio; sus puntos se encienden conforme avanza el trabajo
function alAvanzar(q) {
  const i = Math.floor(q), f = q - i
  if (i !== actual) { actual = i; elegirServicio(i) }
  const li = detalle.querySelectorAll('li'); li.forEach((x, k) => x.classList.toggle('hecho', calma || f >= (k / li.length) * 0.6))
  botones.forEach((b, k) => b.style.setProperty('--a', k < i ? 1 : k > i ? 0 : Math.min(1, f / 0.7).toFixed(3)))
}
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
