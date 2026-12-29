const $ = (s, d = document) => d.querySelector(s)
const calma = matchMedia('(prefers-reduced-motion: reduce)').matches
const TEL = '51960642013'
const wa = (t) => `https://wa.me/${TEL}?text=${encodeURIComponent(t)}`
document.querySelectorAll('[data-wa]').forEach((a) => { a.href = wa(a.dataset.wa); a.target = '_blank'; a.rel = 'noopener' })

/* ---------- Un solo recorrido renderizado en Blender: el edificio se construye, la cámara se aleja y recorre los siete oficios.
   El scroll elige el cuadro. Con movimiento reducido quedan imágenes fijas */
const pausa = $('#pausa'), escena = $('#escena'), portada = $('#inicio'), servicios = $('#servicios'), cierre = $('#cotizar'), flota = $('#flota')
const TRAMOS = { total: 401, intro: 143, oficio: 192, porOficio: 26, fps: 15 }
let cinta = null, quieta = false, pide = 0, enCierre = false
const vertical = () => innerWidth / innerHeight < 1.05
const rampa = (x, a, b) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u) }
const PASO = () => (servicios.offsetHeight - innerHeight) / 7
function alBajar() {
  pide = 0
  const y = scrollY, h = innerHeight, q = (y - servicios.offsetTop) / PASO(), fin = 1 - cierre.getBoundingClientRect().top / h
  const alFinal = q > 7.9, c = alFinal ? 0 : rampa(y / h, 0.55, 0.95)
  escena.style.setProperty('--c', c.toFixed(3))
  portada.style.setProperty('--s', Math.min(1, y / h).toFixed(3))
  servicios.style.setProperty('--f', (1 - rampa(q, 7.02, 7.4)).toFixed(3))
  if (cinta) {
    // detrás de la sección de obras, que tapa la pantalla, la cámara vuelve al edificio para el cierre
    const p = alFinal ? TRAMOS.intro + 30 * (1 - rampa(fin, -0.7, 0.3)) : q < 0 ? TRAMOS.intro + (y / servicios.offsetTop) * (TRAMOS.oficio - TRAMOS.intro) : TRAMOS.oficio + q * TRAMOS.porOficio
    if (alFinal !== enCierre) { enCierre = alFinal; cinta.saltar(p) } else cinta.ir(p)
  } else if (calma) {
    // un cuadro fijo por oficio, ya terminado
    const i = y > h * 0.7 && !alFinal ? Math.round((TRAMOS.oficio + (Math.min(6, Math.max(0, Math.floor(q))) + 0.65) * TRAMOS.porOficio) / 8) * 8 : TRAMOS.intro
    if (escena.dataset.cuadro !== i + '' + vertical()) { escena.dataset.cuadro = i + '' + vertical(); escena.style.backgroundImage = `url(cuadros/${vertical() ? 'v' : 'h'}/${String(i).padStart(4, '0')}.webp)` }
  }
  alAvanzar(Math.min(6.999, Math.max(0, q)))
  flota.classList.toggle('si', y > h * 0.8 && fin < 0.25)
}
const mover = () => { pide ||= requestAnimationFrame(alBajar) }

if (!calma) import('./secuencia.js').then(({ crearSecuencia }) => {
  let modo = vertical()
  const crear = () => crearSecuencia($('#cine'), { base: `cuadros/${modo ? 'v' : 'h'}`, tramos: TRAMOS, salto: modo || navigator.connection?.saveData ? 2 : 1, desde: scrollY > innerHeight * 0.5, alListo: () => { escena.classList.add('viva'); pausa.hidden = false } })
  cinta = window.casmel = crear(); mover()
  addEventListener('resize', () => { if (vertical() !== modo) { modo = vertical(); cinta.cerrar(); cinta = window.casmel = crear(); cinta.pausar(quieta); mover() } })
  pausa.addEventListener('click', () => {
    quieta = !quieta; cinta.pausar(quieta)
    pausa.setAttribute('aria-pressed', quieta)
    $('span', pausa).textContent = quieta ? 'Seguir animación' : 'Pausar animación'
    $('use', pausa).setAttribute('href', quieta ? '#i-play' : '#i-pausa')
  })
}).catch((err) => console.warn('Sin secuencia: quedan las imágenes fijas.', err))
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
