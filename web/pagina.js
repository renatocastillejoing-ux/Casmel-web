const $ = (s, d = document) => d.querySelector(s)
const calma = matchMedia('(prefers-reduced-motion: reduce)').matches
const TEL = '51960642013'
const wa = (t) => `https://wa.me/${TEL}?text=${encodeURIComponent(t)}`
document.querySelectorAll('[data-wa]').forEach((a) => { a.href = wa(a.dataset.wa); a.target = '_blank'; a.rel = 'noopener' })

/* ---------- Portada: el edificio se construye hasta ser el logo. Cuadros renderizados en Blender; con movimiento reducido queda la imagen final */
const pausa = $('#pausa'), escena = $('#escena'), portada = $('#inicio'), cierre = $('#cotizar'), flota = $('#flota')
const TRAMOS = { total: 144, intro: 143, fps: 15 }
let cinta = null, quieta = false, pide = 0
const vertical = () => innerWidth / innerHeight < 1.05
function alBajar() { pide = 0; flota.classList.toggle('si', scrollY > innerHeight * 0.8 && cierre.getBoundingClientRect().top > innerHeight * 0.75) }
const mover = () => { pide ||= requestAnimationFrame(alBajar) }
if (calma) escena.classList.add('final')
else import('./secuencia.js').then(({ crearSecuencia }) => {
  let modo = vertical()
  const crear = (desde) => crearSecuencia($('#cine'), { base: `cuadros/${modo ? 'v' : 'h'}`, tramos: TRAMOS, salto: modo || navigator.connection?.saveData ? 2 : 1, desde, alListo: () => { escena.classList.add('viva'); pausa.hidden = false } })
  cinta = window.casmel = crear(scrollY > innerHeight * 0.5)
  addEventListener('resize', () => { if (vertical() !== modo) { modo = vertical(); const ya = cinta.estado().lista; cinta.cerrar(); cinta = window.casmel = crear(ya); cinta.pausar(quieta) } })
  pausa.addEventListener('click', () => {
    quieta = !quieta; cinta.pausar(quieta)
    pausa.setAttribute('aria-pressed', quieta)
    $('span', pausa).textContent = quieta ? 'Seguir animación' : 'Pausar animación'
    $('use', pausa).setAttribute('href', quieta ? '#i-play' : '#i-pausa')
  })
}).catch((err) => console.warn('Sin secuencia: queda la imagen fija.', err))
addEventListener('scroll', mover, { passive: true })
addEventListener('resize', mover)
alBajar()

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
// Lista a la derecha, animación a la izquierda: cada servicio abre la suya
const lista = $('#lista'), visor = $('#visor'), faena = $('#faena'), cuadro = $('#cuadro'), botonVisor = $('#visor-pausa')
let actual = 0, detenida = calma, aLaVista = false, espera = 0
lista.innerHTML = SERVICIOS.map(([n, p], i) => `<div class="servicio"><h3><button type="button" id="s${i}" aria-expanded="false" aria-controls="d${i}"><span>${i + 1}</span>${n}</button></h3><div class="puntos" id="d${i}" role="region" aria-labelledby="s${i}"><ul>${p.map((t) => `<li>${t}</li>`).join('')}</ul></div></div>`).join('')
const filas = [...lista.children]
const tocar = () => { if (aLaVista && !detenida) faena.play().catch(() => {}) }
function elegirServicio(i, usuario) {
  actual = i; clearTimeout(espera)
  filas.forEach((f, k) => { f.classList.toggle('abierto', k === i); f.style.setProperty('--a', 0); $('button', f).setAttribute('aria-expanded', k === i); $('.puntos', f).inert = k !== i })
  // primero la imagen, después el video: el cambio nunca pasa por un cuadro en blanco
  visor.classList.remove('viva'); cuadro.src = `servicios/${i + 1}${calma ? '-fin' : ''}.jpg`; cuadro.alt = `Animación 3D: ${SERVICIOS[i][0].toLowerCase()}`
  faena.src = `servicios/${i + 1}.mp4`
  if (usuario && !calma) { detenida = false; pintarBoton() }
  if (aLaVista) tocar()
}
const pintarBoton = () => { botonVisor.setAttribute('aria-label', detenida ? 'Ver animación' : 'Pausar animación'); $('use', botonVisor).setAttribute('href', detenida ? '#i-play' : '#i-pausa') }
faena.addEventListener('playing', () => visor.classList.add('viva'))
faena.addEventListener('timeupdate', () => filas[actual].style.setProperty('--a', (faena.currentTime / (faena.duration || 6)).toFixed(3)))
// al terminar se queda en la obra acabada, funde a la imagen inicial y repite
faena.addEventListener('ended', () => { espera = setTimeout(() => { visor.classList.remove('viva'); espera = setTimeout(() => { faena.currentTime = 0; tocar() }, 600) }, 2200) })
botonVisor.addEventListener('click', () => { detenida = !detenida; pintarBoton(); if (detenida) { clearTimeout(espera); faena.pause() } else if (faena.ended) { faena.currentTime = 0; tocar() } else tocar() })
filas.forEach((f, i) => $('button', f).addEventListener('click', () => elegirServicio(i, true)))
new IntersectionObserver(([e]) => { aLaVista = e.isIntersecting; if (aLaVista) { if (faena.ended) faena.currentTime = 0; tocar() } else { clearTimeout(espera); faena.pause() } }, { threshold: 0.3 }).observe(visor)
elegirServicio(0); pintarBoton()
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
