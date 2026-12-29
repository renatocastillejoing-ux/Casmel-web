// Portada CASMEL: un edificio que, al construirse, se convierte en el logo. Todo es código, en tiempo real.
// Lenguaje de modelo BIM: líneas de replanteo, estructura, piel y luz. Un plano de corte sube por niveles;
// ninguna pieza vuela ni rebota. Todo depende de t (segundos): 0 a 9,5 se construye, de la tarde al anochecer, y después queda en calma.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, LineSegments, BufferGeometry, Float32BufferAttribute,
  BoxGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry, ExtrudeGeometry, Shape, ShapePath, MeshStandardMaterial, MeshBasicMaterial,
  PMREMGenerator, ShaderMaterial, HemisphereLight, DirectionalLight, PointLight, FogExp2, Color, Vector2, Vector3, Matrix4, Quaternion, Plane, CanvasTexture,
  RepeatWrapping, SRGBColorSpace, ACESFilmicToneMapping, NormalBlending, BackSide, DoubleSide, HalfFloatType, WebGLRenderTarget, PCFShadowMap,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { MARCOS } from './simbolo.js'
import LETRAS from './letras.js'
import { fabrica, metros, arbol, matHoja, mata, matMata, dado } from './pbr.js'

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const acota = (x) => Math.min(1, Math.max(0, x))
const suave = (t, a, b) => { const u = acota((t - a) / (b - a)); return u * u * u * (u * (u * 6 - 15) + 10) }
let sem = 11
const azar = (a = 0, b = 1) => a + (b - a) * ((sem = (sem * 16807) % 2147483647) / 2147483647)

const RUIDO = /* glsl */ `
float azar2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(azar2(i),azar2(i+vec2(1,0)),f.x),mix(azar2(i+vec2(0,1)),azar2(i+1.),f.x),f.y);}
float nubes(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ruido(p);p=p*2.03+7.1;a*=.5;}return s;}`

// ---------- El símbolo, tomado del logo original. Medidas en metros: U por cada unidad del dibujo
const U = 0.45, B = 13.5, F = 16, NIVEL = 3.1
const X = (x) => (x - 163.8) * U, YY = (y) => (134.8 - y) * U + B
const VENTANAS = [[137.5, 66.2], [164.5, 66.2], [137.5, 93.6], [164.5, 93.6]], LADO = 21.6 * U
const AF = [[166.77, 39.16], [180.39, 42.6], [197.33, 53.87], [206.76, 69.9], [208.87, 82.53]], DE = [[166.12, 52.63], [182.2, 58.15], [192.97, 69.59], [196.6, 82.53]]
const CIMA = YY(39.16) + 1

// ---------- Mallas unidas, con el color en los vértices
const tinte = new Color()
function pinta(g, color) {
  const q = g.index ? g.toNonIndexed() : g
  q.deleteAttribute('uv')
  tinte.set(color)
  const n = q.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) tinte.toArray(a, i * 3)
  return q.setAttribute('color', new Float32BufferAttribute(a, 3))
}
const caja = (c, w, h, d, x = 0, y = 0, z = 0) => pinta(new BoxGeometry(w, h, d).translate(x, y, z), c)
const ARRIBA = v(0, 1, 0)
function barra(c, a, b, r = 0.08, n = 6) {
  const d = v().subVectors(b, a), g = new CylinderGeometry(r, r, d.length(), n, 1)
  g.applyQuaternion(new Quaternion().setFromUnitVectors(ARRIBA, d.normalize()))
  return pinta(g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), c)
}

const pinta2 = (g, color) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); tinte.set(color); for (let i = 0; i < n; i++) tinte.toArray(a, i * 3); return g.setAttribute('color', new Float32BufferAttribute(a, 3)) }

export function crearPortada(lienzo, { alListo = () => {} } = {}) {
  const chico = Math.min(innerWidth, innerHeight) < 600
  const r = new WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: /captura/.test(location.search) })
  r.toneMapping = ACESFilmicToneMapping
  r.toneMappingExposure = 0.95
  r.localClippingEnabled = true
  r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.shadowMap.autoUpdate = false
  const esc = new Scene()
  esc.fog = new FogExp2(0x2c2f3a, 0.0019)
  const cam = new PerspectiveCamera(45, 1, 1, 1500)
  const agrega = (g, m, sombra = true) => { const o = new Mesh(Array.isArray(g) ? mergeGeometries(g) : g, m); o.castShadow = o.receiveShadow = sombra; esc.add(o); return o }

  const pbr = fabrica(chico), G = metros
  let mBarrio = null

  // ---------- Luz: la obra empieza con sol de tarde y termina al anochecer. uDia: 1 tarde, 0 anochecer
  const uDia = { value: 1 }, uHor = { value: new Color() }, HOR_D = new Color(0.50, 0.50, 0.49), HOR_N = new Color(0.115, 0.130, 0.172)
  const cieloLuz = new HemisphereLight(0xa9bbd6, 0x4a443d, 1.2); esc.add(cieloLuz)
  const CIE_D = new Color(0xc3d2e6), CIE_N = new Color(0x93a8cc), SOL_D = new Color(0xffe3bf), SOL_N = new Color(0xb4c4e0)
  const clave = new DirectionalLight(0xffffff, 1)
  clave.target.position.set(0, 26, -8); clave.castShadow = true
  clave.shadow.mapSize.setScalar(chico ? 1024 : 2048); clave.shadow.normalBias = 0.12; clave.shadow.bias = -0.0004; clave.shadow.radius = 3
  Object.assign(clave.shadow.camera, { left: -52, right: 52, top: 46, bottom: -40, near: 10, far: 230 })
  esc.add(clave, clave.target)
  const poniente = new DirectionalLight(0xffb98a, 0.5); poniente.position.set(-90, 16, -40); esc.add(poniente)
  const bano = [-13, 13].map((x) => { const l = new PointLight(0xffe6c8, 0, 60, 1.6); l.position.set(x, 8, 12); esc.add(l); return l })

  // ---------- Cielo
  const cielo = new Mesh(new SphereGeometry(1200, 32, 24), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 }, dia: uDia, hor: uHor },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float t,dia;uniform vec3 hor;${RUIDO}
    void main(){vec3 n=normalize(d);float h=max(n.y,0.);
      float lado=.5+.5*dot(normalize(n.xz+1e-4),normalize(vec2(-.80,-.60)));
      vec3 medio=mix(vec3(.070,.100,.165),vec3(.225,.325,.455),dia),alto=mix(vec3(.013,.024,.052),vec3(.075,.150,.290),dia);
      vec3 col=mix(hor,medio,1.-exp(-h*6.5));
      col=mix(col,alto,1.-exp(-h*h*3.2-h*.7));
      col+=mix(vec3(.30,.135,.060),vec3(.34,.22,.11),dia)*pow(lado,5.)*exp(-h*7.5);
      // cirros muy tenues, estirados por el viento
      float c=nubes(n.xz/(h+.30)*vec2(.45,2.3)+vec2(t*.003,0.));
      col+=mix(vec3(.050,.044,.050),vec3(.17,.16,.15),dia)*smoothstep(.46,.86,c)*smoothstep(.02,.14,h)*(1.-smoothstep(.35,.75,h))*(.35+.9*lado);
      col+=(azar2(gl_FragCoord.xy)-.5)*.0045;
      gl_FragColor=vec4(max(col,0.),1.);}`,
  }))
  cielo.renderOrder = -2; esc.add(cielo)

  // El propio cielo ilumina y se refleja en los materiales. Se vuelve a calcular a medida que cae la tarde
  const pm = new PMREMGenerator(r), escCielo = new Scene(), domo = new Mesh(new SphereGeometry(50, 32, 24), cielo.material)
  escCielo.add(domo, new Mesh(new PlaneGeometry(90, 90).rotateX(-Math.PI / 2).translate(0, -3, 0), new MeshBasicMaterial({ color: 0x23211f })))
  let entorno = null, diaE = -1
  function ambiente(dia) {
    if (Math.abs(dia - diaE) < 0.12 && !(dia === 0 && diaE > 0)) return
    diaE = dia; const n = pm.fromScene(escCielo, 0, 1, 100, { size: 128 }); entorno?.dispose(); entorno = n; esc.environment = n.texture
  }

  // ---------- Cerros: terreno de verdad, con quebradas, laderas iluminadas y bruma según la distancia. Sin luces
  {
    const rnd = (x, y) => { const q = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return q - Math.floor(q) }
    const r2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * f * (f * (f * 6 - 15) + 10), b = g * g * g * (g * (g * 6 - 15) + 10); return (rnd(i, j) * (1 - a) + rnd(i + 1, j) * a) * (1 - b) + (rnd(i, j + 1) * (1 - a) + rnd(i + 1, j + 1) * a) * b }
    const monte = (x, z) => {
      let s = 0, a = 0.5, f = 0.0052, peso = 1
      const wx = x + 60 * r2(x * 0.006, z * 0.006 + 9)
      for (let i = 0; i < 6; i++) { const m = 2 * r2(wx * f + 13.7 * i, z * f + 5.1 * i) - 1, q = 1.05 - Math.sqrt(m * m + 0.012); s += a * q * peso; peso = Math.min(1, q * 1.1); a *= 0.46; f *= 2.07 }
      const d = -z - 250, sube = acota(d / 330)
      return (sube * (0.35 + 0.65 * r2(x * 0.0035 + 3, 1.5)) * s + 0.02 * sube) * 190 - 3
    }
    const g = new PlaneGeometry(2300, 640, chico ? 300 : 460, chico ? 70 : 110).rotateX(-Math.PI / 2).translate(0, 0, -560), q = g.attributes.position
    for (let i = 0; i < q.count; i++) q.setY(i, monte(q.getX(i), q.getZ(i)))
    g.computeVertexNormals()
    esc.add(new Mesh(g, new ShaderMaterial({
      uniforms: { dia: uDia, hor: uHor },
      vertexShader: 'varying vec3 n,w;void main(){n=normal;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 n,w;uniform float dia;uniform vec3 hor;${RUIDO}
      void main(){float g=nubes(w.xz*.09),e=nubes(vec2(w.x*.16+w.y*.05,w.z*.05+w.y*.03)),e2=nubes(vec2(w.x*.16+w.y*.05+.35,w.z*.05+w.y*.03));
        vec3 N=normalize(normalize(n)+vec3((e-e2)*2.6,0.,(g-.5)*.35));
        vec3 tierra=mix(vec3(.095,.080,.066),vec3(.165,.140,.114),g);
        float s=max(dot(N,normalize(vec3(-.72,.42,.45))),0.);
        vec3 luz=mix(vec3(.105,.130,.190),vec3(.34,.40,.50),dia)*(.55+.45*N.y)+mix(vec3(.115,.100,.110),vec3(1.55,1.22,.88),dia)*s;
        float d=length(cameraPosition-w),b=1.-exp(-d*.00085);b=clamp(b+.26*exp(-max(w.y,0.)*.05),0.,.95);
        gl_FragColor=vec4(mix(tierra*luz,hor*.92,b),1.);}`,
    })))
  }

  // ---------- Explanada de piedra pulida: refleja el edificio de verdad
  const suelo = new Reflector(new PlaneGeometry(1500, 900), {
    textureWidth: 512, textureHeight: 512, multisample: 0, clipBias: 0.002,
    shader: {
      name: 'Explanada',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, calor: { value: 0 }, plano: { value: 0 }, dia: uDia, hor: uHor },
      vertexShader: 'uniform mat4 textureMatrix;varying vec4 u;varying vec3 w;void main(){u=textureMatrix*vec4(position,1.);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D tDiffuse;uniform float calor,plano,dia;uniform vec3 hor;varying vec4 u;varying vec3 w;${RUIDO}
      float junta(float x,float paso,float a){float f=fwidth(x);float d=abs(fract(x/paso+.5)-.5)*paso;return 1.-smoothstep(a,a+f*1.5,d);}
      void main(){
        vec2 q=w.xz;float dist=length(cameraPosition-w);
        float n=nubes(q*.11+3.),g=nubes(q*1.4),losa=azar2(floor(q/vec2(1.5,.75)));
        float lejos=smoothstep(110.,45.,dist);
        float j=max(junta(q.x,1.5,.010),junta(q.y,.75,.010))*lejos;
        vec3 base=mix(vec3(.030,.033,.040),vec3(.190,.180,.166),dia)*(.72+.42*losa*lejos+.30*g)*(1.-.5*j);
        vec2 dn=max(abs(q-vec2(0.,-4.))-vec2(36.,11.),0.);float halo=exp(-length(dn)*.13);
        base+=base*vec3(6.,4.2,2.6)*calor*halo;
        vec3 V=normalize(cameraPosition-w);float Fr=.045+.955*pow(1.-max(V.y,0.),5.);
        float seco=smoothstep(.40,.60,n);float rug=.35+.95*seco;
        vec2 s=u.xy/u.w+(vec2(ruido(q*2.1),ruido(q*2.1+9.))-.5)*vec2(.003,.006)*rug;
        vec3 ref=vec3(0.);float W=0.;
        for(int i=0;i<11;i++){float k=(float(i)-5.)/5.;float a=1.-abs(k)*.8;ref+=min(texture2D(tDiffuse,s+vec2((azar2(q*17.+k)-.5)*.004,k*.032)*rug).rgb,vec3(3.))*a;W+=a;}
        vec3 col=base+ref/W*Fr*mix(.80,.34,seco);
        // retícula del modelo, solo mientras se replantea
        float ej=max(junta(q.x,6.,.03),junta(q.y+8.,6.,.03))*exp(-length(q-vec2(0.,-8.))*.026);
        col+=vec3(.55,.62,.74)*ej*plano*.55;
        col=mix(col,hor*.92,1.-exp(-pow(dist*.0030,2.)));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    },
  })
  Object.assign(suelo.material.uniforms, { dia: uDia, hor: uHor }) // Reflector copia los uniforms: se vuelven a compartir
  suelo.rotation.x = -Math.PI / 2; suelo.position.z = -150; esc.add(suelo)

  // ---------- Dos planos de corte que suben: primero la estructura, después la piel
  const corteE = new Plane(v(0, -1, 0), 0), corteP = new Plane(v(0, -1, 0), 0), uE = { value: 0 }, uP = { value: 0 }
  // Deja una línea fina de luz en el nivel que se está construyendo
  function cortado(m, plano, u, fuerza) {
    m.name += plano === corteE ? '|E' : plano === corteP ? '|P' : '|L'
    m.clippingPlanes = [plano]; m.clipShadows = true
    m.onBeforeCompile = (s) => {
      s.uniforms.uCorte = u
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAlt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wAlt=vec4(position,1.);\n#ifdef USE_INSTANCING\nwAlt=instanceMatrix*wAlt;\n#endif\nvAlt=(modelMatrix*wAlt).y;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlt;uniform float uCorte;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.93,.84)*${fuerza.toFixed(2)}*smoothstep(.34,0.,uCorte-vAlt)*step(uCorte,${CIMA.toFixed(1)});`)
    }
    return m
  }

  // Estructura: losas y columnas de concreto
  const mEst = cortado(pbr('concreto', { color: 0xe8e4dc }), corteE, uE, 1.1)
  const losas = []
  const vano = (y) => (y > YY(66.15) + 0.4 ? [118.7, 159.1] : y > YY(93.5) + 0.4 ? [118.7, 186.1] : [118.7, 204.7])
  for (let y = B; y < YY(46.7) - 0.5; y += NIVEL) { const [a, b] = vano(y), w = X(b) - X(a) - 0.9; losas.push(new BoxGeometry(w, 0.34, F - 4.4).translate((X(a) + X(b)) / 2, y + 0.17, -F / 2 - 1)) }
  agrega(losas.map(G), mEst)
  const cols = []
  for (let i = 0; i <= 7; i++) for (const z of [-3.7, -9, -14.3]) { const x = X(118.7) + 1.2 + i * 5.18, top = x < X(159) ? YY(46.7) : x < X(186) ? YY(66.15) : YY(93.5); cols.push([x, top - 0.4, z]) }
  const gCol = new BoxGeometry(0.56, 1, 0.56).translate(0, 0.5, 0), columnas = new InstancedMesh(gCol, mEst, cols.length), M4 = new Matrix4()
  cols.forEach(([x, h, z], i) => columnas.setMatrixAt(i, M4.makeScale(1, h, 1).setPosition(x, 0, z)))
  columnas.castShadow = columnas.receiveShadow = true; columnas.frustumCulled = false; esc.add(columnas)

  // Piel: paneles de concreto claro de 1,50 × 3,10 con junta fina
  const mPiel = cortado(pbr('panel', { color: 0xfffdf8, side: DoubleSide }), corteP, uP, 1.5)
  for (const p of MARCOS) {
    const ox = X(Math.min(...p.map((q) => q[0]))), oy = YY(Math.max(...p.map((q) => q[1])))
    const s = new Shape(p.map(([x, y]) => new Vector2(X(x) - ox, YY(y) - oy)))
    const m = agrega(new ExtrudeGeometry(s, { depth: F, bevelEnabled: false }).translate(0, 0, -F), mPiel); m.geometry = G(m.geometry); m.position.set(ox, oy, 0)
  }
  // Remate metálico de los bordes, barandas y equipos de azotea
  const mMetal = cortado(pbr('acero', { color: 0x3b3e43, metalness: 0.75 }), corteP, uP, 0.5), remate = [], tapas = [[118.7, 159.1, 46.7], [164.4, 185.6, 66.6], [191.3, 204.7, 93.5]]
  for (const [a, b, y] of [tapas[0], tapas[2]]) { const w = X(b) - X(a), cxm = (X(a) + X(b)) / 2; for (const z of [0.06, -F - 0.06]) remate.push(new BoxGeometry(w + 0.3, 0.16, 0.42).translate(cxm, YY(y) + 0.08, z - 0.06)); for (const x of [X(a), X(b)]) remate.push(new BoxGeometry(0.42, 0.16, F + 0.3).translate(x, YY(y) + 0.08, -F / 2)) }
  for (const [a, b, y] of tapas) {
    const x0 = X(a) + 0.9, x1 = X(b) - 0.9, h = YY(y), n = Math.round((x1 - x0) / 1.5)
    for (const z of [-1.4, -F + 1.4]) { for (let i = 0; i <= n; i++) remate.push(new BoxGeometry(0.05, 1.1, 0.05).translate(x0 + ((x1 - x0) * i) / n, h + 0.55, z)); for (const q of [0.55, 1.1]) remate.push(new BoxGeometry(x1 - x0, 0.045, 0.045).translate((x0 + x1) / 2, h + q, z)) }
  }
  for (const [x, z, w, h] of [[-15, -8, 3.4, 1.7], [-10.4, -9, 2.6, 1.4], [-6.6, -7, 2.2, 2]]) remate.push(new BoxGeometry(w, h, 2.4).translate(x, YY(46.7) + h / 2, z), new CylinderGeometry(0.6, 0.6, 0.3, 20).translate(x, YY(46.7) + h + 0.1, z))
  agrega(remate.map(G), mMetal)
  // Fondo oscuro de las juntas: vidrio ahumado retirado de la fachada
  const mHumo = cortado(pbr('acero', { color: 0x15181d, metalness: 0.55, roughness: 0.8 }), corteP, uP, 0.5)
  for (const [x0, y0, x1, y1] of [[119.6, 47.6, 158.7, 134.6], [158.7, 66.6, 185.6, 134.6], [185.6, 94.4, 203.8, 134.6]]) agrega(new BoxGeometry(X(x1) - X(x0), YY(y0) - YY(y1), F - 4).translate((X(x0) + X(x1)) / 2, (YY(y0) + YY(y1)) / 2, -F / 2 - 1), mHumo)
  agrega(new BoxGeometry(36.4, B - 6.2, F - 4.4).translate(0, (B + 6.2) / 2, -F / 2 - 1), mHumo)
  const aletas = []
  for (let i = 0; i <= 48; i++) aletas.push(caja(0x2a2c31, 0.07, B - 6.4, 0.32, -18 + i * 0.75, (B + 6.3) / 2, -2.6))
  agrega(aletas, cortado(new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.5 }), corteP, uP, 0.5), false)

  // Muro cortina: ambientes con profundidad real, calculada por píxel. Se encienden por pisos
  const uLuz = { value: 0 }
  const ventanal = (w, h, nx, ny, mont, dim) => new ShaderMaterial({
    uniforms: { luz: uLuz, corte: uP, dia: uDia, hor: uHor },
    vertexShader: 'varying vec3 p,d;varying float alt;varying vec2 id;void main(){vec4 q=modelMatrix*vec4(position,1.);p=position;alt=q.y;id=modelMatrix[3].xy+modelMatrix[3].zz;d=transpose(mat3(modelMatrix))*(q.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `varying vec3 p,d;varying float alt;varying vec2 id;uniform float luz,corte,dia;uniform vec3 hor;${RUIDO}
    void main(){
      if(alt>corte)discard;
      vec2 T=vec2(${w.toFixed(3)},${h.toFixed(3)}),n=vec2(${nx}.,${ny}.),q=(p.xy/T+.5)*n,c=floor(q),f=q-c,s=T/n;
      float h1=azar2(c+floor(id*3.)),h2=azar2(c*3.1+floor(id*5.));
      vec3 r=normalize(d),V=vec3(r.xy,max(-r.z,.02));float P=6.5;vec3 o=vec3(f*s,0.);
      vec2 a=vec2(abs(V.x)<1e-4?1e-4:V.x,abs(V.y)<1e-4?1e-4:V.y);
      vec3 t=vec3(((V.x>0.?s.x:0.)-o.x)/a.x,((V.y>0.?s.y:0.)-o.y)/a.y,P/V.z);
      float m=min(t.x,min(t.y,t.z));vec3 k=o+V*m;float z=clamp(k.z/P,0.,1.);
      vec3 col;
      if(m==t.z){float y=k.y/s.y;col=mix(vec3(.40,.33,.26),vec3(.62,.53,.43),y);
        float pan=step(.965,fract(k.x/1.2+h1));col*=1.-.35*pan;
        col*=1.-.45*step(y,.34)*step(.4,h2);}
      else if(m==t.y){
        if(V.y>0.){float l=abs(fract(k.x/2.4+.5)-.5)*2.4;col=vec3(.56,.50,.43)+vec3(.95,.86,.72)*(1.-smoothstep(.045,.085,l))*step(.1,z);}
        else col=vec3(.20,.155,.12)+vec3(.16,.13,.095)*(1.-smoothstep(.0,.6,abs(fract(k.x/2.4+.5)-.5)*2.));}
      else col=vec3(.50,.43,.35);
      // mobiliario bajo, a media profundidad
      float tm=P*.42/V.z;vec3 km=o+V*tm;
      if(tm<m&&km.x>0.&&km.x<s.x){float b=azar2(vec2(floor(km.x*1.1),c.y+h1*9.));if(km.y>0.&&km.y<.55+.75*b*step(.35,b))col=mix(col,vec3(.115,.085,.066),.88);}
      col*=mix(1.12,.72,z)*mix(.86,1.12,h2)*${dim.toFixed(2)}*mix(vec3(1.06,.92,.74),vec3(.92,.97,1.),step(.72,h2))*mix(.55,1.,azar2(c*7.7+floor(id*2.)));
      float on=smoothstep(0.,.16,luz-(c.y/n.y*.4+h1*.45))*step(h2*.6+h1*.4,.66);
      float fr=.04+.96*pow(1.-clamp(-r.z,0.,1.),4.);
      vec3 cie=mix(hor,mix(vec3(.04,.06,.10),vec3(.17,.25,.38),dia),clamp(r.y*1.6+.25,0.,1.));
      col=mix(vec3(.020,.024,.032),col,on)+cie*(fr*.9+.09);
      // montantes finos y canto de losa
      float mx=abs(fract(p.x/T.x*${mont}.+.5)-.5)*T.x/${mont}.,my=min(f.y,1.-f.y)*s.y,w1=fwidth(p.x),w2=fwidth(p.y);
      float met=max(1.-smoothstep(.035,.035+w1,mx),1.-smoothstep(.13,.13+w2,my));
      col=mix(col,vec3(.030,.031,.035)+vec3(.05,.042,.034)*on,met);
      col+=vec3(1.,.93,.84)*smoothstep(.3,0.,corte-alt)*step(corte,${CIMA.toFixed(1)});
      gl_FragColor=vec4(col,1.);
    }`,
  })
  const gV = new PlaneGeometry(LADO, LADO), mV = ventanal(LADO, LADO, 2, 3, 8, 0.78)
  for (const [x, y] of VENTANAS) {
    const px = X(x) + LADO / 2, py = YY(y) - LADO / 2
    const f = new Mesh(gV, mV); f.position.set(px, py, -0.3); esc.add(f)
    for (const l of [-1, 1]) { const m = new Mesh(gV, mV); m.rotation.y = (l * Math.PI) / 2; m.position.set(px + (l * LADO) / 2, py, -0.3 - LADO / 2); esc.add(m) }
    for (const s of [-1, 1]) agrega(new BoxGeometry(LADO + 0.1, 0.16, F - 3).translate(px, py + (s * LADO) / 2, -0.3 - (F - 3) / 2), mHumo)
  }

  const carp = []
  for (const [x, y] of VENTANAS) {
    const a = X(x), b = YY(y) - LADO
    for (let i = 0; i <= 8; i++) carp.push(new BoxGeometry(i % 4 ? 0.07 : 0.13, LADO, 0.34).translate(a + (LADO * i) / 8, b + LADO / 2, -0.14))
    for (let j = 0; j <= 3; j++) carp.push(new BoxGeometry(LADO + 0.12, 0.3, 0.42).translate(a + LADO / 2, b + (LADO * j) / 3, -0.12))
    for (let j = 0; j < 3; j++) carp.push(new BoxGeometry(LADO, 0.05, 0.12).translate(a + LADO / 2, b + (LADO * j) / 3 + 1.05, -0.1))
  }
  agrega(carp.map(G), mMetal)

  // ---------- Planta baja: galería vidriada bajo una cubierta delgada
  const AP = 72, mClaro = cortado(pbr('concreto', { color: 0xffffff }), corteE, uE, 0.8)
  agrega([new BoxGeometry(AP + 5, 0.42, 25).translate(0, 5.95, -4), new BoxGeometry(AP + 3, 0.16, 27).translate(0, 0.06, -4), new BoxGeometry(AP + 6, 0.1, 30).translate(0, 0.02, -4)].map(G), mClaro)
  const pilares = []
  for (let i = 0; i <= 8; i++) pilares.push(new CylinderGeometry(0.17, 0.17, 5.7, 14).translate(-AP / 2 + i * 9, 2.9, 7.2))
  agrega(pilares.map(G), mClaro)
  const local = new Mesh(new PlaneGeometry(AP, 5.6), ventanal(AP, 5.6, 9, 1, 36, 0.8)); local.position.set(0, 2.94, 3.2); esc.add(local)
  for (const l of [-1, 1]) { const o = new Mesh(new PlaneGeometry(18, 5.6), ventanal(18, 5.6, 2, 1, 9, 0.7)); o.rotation.y = (l * Math.PI) / 2; o.position.set((l * AP) / 2, 2.94, -5.8); esc.add(o) }
  const mad = [], cor = []
  for (let i = 0; i < 74; i++) mad.push(new BoxGeometry(0.86, 0.07, 5.6).translate(-36.5 + i, 5.68, 5.7)) // cielo raso de listones de madera
  agrega(mad.map(G), cortado(pbr('acero', { color: 0x8a5a34, metalness: 0, roughness: 1.4 }), corteE, uE, 0.5))
  for (let i = 0; i <= 36; i++) cor.push(new BoxGeometry(0.07, 5.5, 0.2).translate(-AP / 2 + (i * AP) / 36, 2.92, 3.3))
  for (const y of [0.25, 2.7, 5.6]) cor.push(new BoxGeometry(AP, y === 2.7 ? 0.08 : 0.2, 0.22).translate(0, y, 3.3))
  cor.push(new BoxGeometry(AP + 5.2, 0.5, 0.08).translate(0, 5.95, 8.56))
  agrega(cor.map(G), cortado(pbr('acero', { color: 0x34373c, metalness: 0.7 }), corteE, uE, 0.5))
  const mLed = new MeshBasicMaterial({ color: 0 })
  agrega([new BoxGeometry(AP + 4.6, 0.05, 0.05).translate(0, 5.72, 8.4)], mLed, false)

  // ---------- El arco: cuatro triángulos de acero naranja
  const mTri = pbr('acero', { color: 0xf0760f, metalness: 0.25, emissive: 0xff6a08, emissiveIntensity: 0, transparent: true })
  const mAcero = new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.5, transparent: true })
  const ZA = [-0.5, -5.5], P3 = ([x, y], z) => v(X(x), YY(y), z), GR = 0x54575e
  const tri = [0, 1, 2, 3].map((i) => {
    const q = i < 3 ? [AF[i], DE[i], AF[i + 1]] : [AF[3], DE[3], AF[4]], s = new Shape(q.map(([x, y]) => new Vector2(X(x), YY(y)))), g = new Group(), mt = mTri.clone(), ma = mAcero.clone()
    for (const z of ZA) { const o = new Mesh(new ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false }).translate(0, 0, z - 0.1), mt); o.geometry = G(o.geometry); o.castShadow = true; g.add(o) }
    const b = []
    for (let k = 0; k < 3; k++) { const p = q[k], u = q[(k + 1) % 3]; for (const z of ZA) b.push(barra(0xc9620f, P3(p, z), P3(u, z), 0.11, 10)); b.push(barra(GR, P3(p, ZA[0]), P3(p, ZA[1]), 0.08, 8)) }
    g.add(new Mesh(mergeGeometries(b), ma)); g.userData = { mt, ma }; esc.add(g); return g
  })
  const gc = []
  for (const z of ZA) {
    for (let i = 0; i < 3; i++) gc.push(barra(0xc9620f, P3(DE[i], z), P3(DE[i + 1], z), 0.11, 10))
    for (const [a, b] of [[DE[0], [166, 66.3]], [DE[1], [181, 66.3]], [DE[2], [186, 75]], [DE[3], [186, 85]], [AF[4], [203.5, 93.6]]]) gc.push(barra(GR, P3(a, z), P3(b, z), 0.07, 8))
  }
  const mCuerda = mAcero.clone(), cuerda = agrega(gc, mCuerda, false)

  // ---------- Grúa torre: esbelta y al fondo
  function grua(H, L, f, c) {
    const b = new Group(), t = new Group(), g = [], w = 0.75 * f, n = Math.round(H / (1.7 * f)), d = H / n, e = [[-w, -w], [w, -w], [w, w], [-w, w]]
    e.forEach(([x, z]) => g.push(barra(c, v(x, 0, z), v(x, H, z), 0.07 * f, 5)))
    for (let i = 0; i < n; i++) e.forEach((a, k) => { const q = e[(k + 1) % 4]; g.push(barra(c, v(a[0], i * d, a[1]), v(q[0], (i + 1) * d, q[1]), 0.032 * f, 4), barra(c, v(a[0], i * d, a[1]), v(q[0], i * d, q[1]), 0.032 * f, 4)) })
    const m0 = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4 }), j = [], q = 0.5 * f, m = Math.round(L / (1.5 * f)), k = L / m, P = 6.5 * f
    for (const z of [-q, q]) j.push(barra(c, v(-L * 0.3, 0, z), v(L, 0, z), 0.06 * f, 5), barra(c, v(0, 0, z), v(0, P, 0), 0.07 * f, 5))
    j.push(barra(c, v(0, 1.3 * f, 0), v(L, 1.1 * f, 0), 0.06 * f, 5))
    for (let i = 0; i < m; i++) for (const z of [-q, q]) j.push(barra(c, v(i * k, 0, z), v((i + 0.5) * k, 1.2 * f, 0), 0.028 * f, 4), barra(c, v((i + 0.5) * k, 1.2 * f, 0), v((i + 1) * k, 0, z), 0.028 * f, 4))
    j.push(barra(0x26282c, v(0, P, 0), v(L * 0.72, 1.2 * f, 0), 0.03 * f, 4), barra(0x26282c, v(0, P, 0), v(L * 0.36, 1.2 * f, 0), 0.03 * f, 4), barra(0x26282c, v(0, P, 0), v(-L * 0.28, 0, 0), 0.035 * f, 4), caja(0x6d6c69, L * 0.09, 1.8 * f, 1.2 * f, -L * 0.27, -0.8 * f, 0), caja(0x2c3036, 1.4 * f, 1.7 * f, 1.1 * f, 0.9 * f, -0.8 * f, 0.9 * f), barra(0x26282c, v(L * 0.58, 0, 0), v(L * 0.58, -13, 0), 0.03 * f, 4), caja(0x3a3c40, 0.5, 0.8, 0.5, L * 0.58, -13.3, 0))
    b.add(new Mesh(mergeGeometries(g), m0)); t.add(new Mesh(mergeGeometries(j), m0)); t.position.y = H; b.add(t); esc.add(b)
    return { b, t }
  }
  const g1 = grua(62, 40, 1.1, 0x8f8a80), g2 = grua(50, 42, 1.1, 0x5f5d5b)

  // ---------- Alrededores: jardineras, árboles, mobiliario y el barrio detrás
  {
    const az = dado(501), bordes = [], tierra = [], matas = [], J = [[-27, 15.5, 17, 2.6], [27, 15.5, 17, 2.6], [-50, 4, 14, 5], [52, 4, 16, 5], [-52, -14, 18, 6], [54, -14, 20, 6]]
    for (const [x, z, w, d] of J) {
      for (const k of [-1, 1]) bordes.push(new BoxGeometry(w, 0.62, 0.24).translate(x, 0.31, z + (k * d) / 2), new BoxGeometry(0.24, 0.62, d).translate(x + (k * w) / 2, 0.31, z))
      tierra.push(new BoxGeometry(w - 0.2, 0.5, d - 0.2).translate(x, 0.25, z))
      const n = Math.round(w * d * (chico ? 1.6 : 3.4)); for (let i = 0; i < n; i++) matas.push([x + az(-0.48, 0.48) * w, 0.45, z + az(-0.45, 0.45) * d, az(0.6, 1.25), az(0, 6)])
    }
    for (const x of [-27, 27]) bordes.push(new BoxGeometry(8, 0.14, 0.9).translate(x, 0.52, 18.2), new BoxGeometry(0.3, 0.46, 0.8).translate(x - 3, 0.23, 18.2), new BoxGeometry(0.3, 0.46, 0.8).translate(x + 3, 0.23, 18.2))
    agrega(bordes.map(G), pbr('concreto', { color: 0xd9d5cd })); agrega(tierra.map(G), pbr('tierra', { color: 0x8a7c6c }), false)
    const q = new Quaternion(), pon = (g, m, l, sombra) => { const o = new InstancedMesh(g, m, l.length); l.forEach(([x, y, z, e, a], i) => o.setMatrixAt(i, new Matrix4().compose(v(x, y, z), q.setFromAxisAngle(ARRIBA, a), v(e, e, e)))); o.castShadow = sombra; o.receiveShadow = true; o.frustumCulled = false; esc.add(o) }
    pon(mata(), matMata(), matas, false)
    const mH = matHoja(), mT = pbr('tierra', { color: 0x9a8a7a }), sitios = [[-50, 0.4, 4], [-46, 0.4, 4.6], [48, 0.4, 3.6], [56, 0.4, 4.6], [-57, 0.4, -14], [-49, 0.4, -13], [50, 0.4, -14], [60, 0.4, -13], [-78, 0, -34], [-66, 0, -38], [-92, 0, -30], [72, 0, -36], [86, 0, -32], [98, 0, -40], [-108, 0, -44], [116, 0, -42], [-40, 0, -42], [44, 0, -46]]
    for (let k = 0; k < 2; k++) { const { tronco, copa } = arbol(40 + k * 7, { alto: 9, hojas: chico ? 240 : 460, hoja: 1.35 }), l = sitios.filter((_, i) => i % 2 === k).map((s) => [...s, az(0.8, 1.25), az(0, 6)]); pon(tronco, mT, l, true); pon(copa, mH, l, true) }
    // Postes de alumbrado, delgados
    const po = []; for (const x of [-62, -40, 40, 62]) po.push(new CylinderGeometry(0.06, 0.1, 7, 10).translate(x, 3.5, 11), new BoxGeometry(1.5, 0.07, 0.22).translate(x + 0.6, 7, 11)); agrega(po.map(G), pbr('acero', { color: 0x2e3135, metalness: 0.7 }))
    // Barrio: volúmenes de 2 a 6 pisos con ventanas hundidas; pocas encendidas
    const fach = document.createElement('canvas'), luzC = document.createElement('canvas'); fach.width = fach.height = luzC.width = luzC.height = 512
    const a = fach.getContext('2d'), b = luzC.getContext('2d'); a.fillStyle = '#b9b2a7'; a.fillRect(0, 0, 512, 512); b.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 900; i++) { a.fillStyle = `rgba(${az() < 0.5 ? '70,62,54' : '230,226,218'},${az(0.02, 0.07)})`; a.fillRect(az(-40, 512), az(-40, 512), az(4, 80), az(10, 120)) }
    for (let j = 0; j < 4; j++) { a.fillStyle = 'rgba(60,55,50,.35)'; a.fillRect(0, j * 128, 512, 4); for (let i = 0; i < 4; i++) { if (az() < 0.14) continue; const x = i * 128 + 34 + az(-6, 6), w = az(42, 66), y = j * 128 + 34; a.fillStyle = '#6b655d'; a.fillRect(x - 4, y - 4, w + 8, 70); a.fillStyle = `rgb(${az(26, 46)},${az(32, 50)},${az(42, 60)})`; a.fillRect(x, y, w, 62); a.fillStyle = '#8d877e'; a.fillRect(x + w / 2 - 1.5, y, 3, 62); if (az() < 0.16) { b.fillStyle = '#b98a55'; b.fillRect(x, y, w / 2 - 2, 62) } } }
    const tx = (k) => { const t = new CanvasTexture(k); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1 / 13, 1 / 12); t.anisotropy = 4; return t }
    mBarrio = new MeshStandardMaterial({ map: tx(fach), emissiveMap: tx(luzC), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.9, vertexColors: true, name: 'barrio' })
    const cas = [], TONO = [0xffffff, 0xd8c6ae, 0xc49a7c, 0xe6ddcf, 0xb7bab8, 0xd9b08c]
    for (let f = 0; f < 5; f++) for (let x = -330 - f * 40; x < 330 + f * 40;) { const w = az(9, 19), h = Math.round(az(2, 6.4)) * 3 + 0.6, z = -74 - f * 26 + az(-4, 4), d = az(9, 16); if (az() > 0.1) { const g = G(new BoxGeometry(w, h, d).translate(x + w / 2, h / 2, z)); cas.push(pinta2(g, TONO[Math.floor(az(0, 6))])); if (az() < 0.5) cas.push(pinta2(G(new BoxGeometry(w * 0.4, 2.6, d * 0.4).translate(x + w * 0.35, h + 1.3, z - 1)), 0xcfc8bd)) } x += w + az(0.2, 3.5) }
    agrega(cas, mBarrio, false)
  }

  // ---------- El nombre, con las letras del logo, de pie sobre la cubierta
  const corteL = new Plane(v(0, -1, 0), 0), uL = { value: 0 }
  const mCara = cortado(pbr('acero', { color: 0xf6f3ee, metalness: 0.15, emissive: 0xfff3e2, emissiveIntensity: 0, side: DoubleSide }), corteL, uL, 0)
  const mCanto = cortado(pbr('acero', { color: 0x9a9892, metalness: 0.8, side: DoubleSide }), corteL, uL, 0)
  const KL = 58 / 269, YL = 6.18, xs = LETRAS.flat().filter((q) => q.length > 2).map((q) => q[q.length - 2]), MED = (Math.min(...xs) + Math.max(...xs)) / 2
  LETRAS.forEach((d) => {
    const p = new ShapePath()
    for (const [o, ...a] of d) { const q = a.map((n, i) => (i % 2 ? (176.24 - n) * KL + YL : (n - MED) * KL)); if (o === 'm') p.moveTo(...q); else if (o === 'l') p.lineTo(...q); else if (o === 'c') p.bezierCurveTo(...q) }
    let area = 0; const pts = p.subPaths[0].getPoints(); pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; area += a.x * b.y - b.x * a.y })
    const m = agrega(new ExtrudeGeometry(p.toShapes(area > 0), { depth: 0.5, bevelEnabled: false, curveSegments: 8 }), [mCara, mCanto]); m.position.z = 6.4
  })

  // ---------- Líneas del modelo: aristas, niveles y ejes, como en la vista de alambre
  const ln = [], ld = []
  const linea = (a, b, d) => { ln.push(a.x, a.y, a.z, b.x, b.y, b.z); ld.push(d, d + 0.12) }
  const contorno = (p, z) => p.forEach((a, i) => { const b = p[(i + 1) % p.length]; linea(P3(a, z), P3(b, z), (YY(Math.max(a[1], b[1])) / 57) * 0.8) })
  const cuadro = ([x, y]) => [[x, y], [x + 21.6, y], [x + 21.6, y + 21.6], [x, y + 21.6]]
  for (const p of [...MARCOS, ...VENTANAS.map(cuadro)]) { for (const z of [0.05, -F]) contorno(p, z); p.forEach((a) => linea(P3(a, 0.05), P3(a, -F), (YY(a[1]) / 57) * 0.8 + 0.04)) }
  for (const z of ZA) { for (let i = 0; i < 4; i++) linea(P3(AF[i], z), P3(AF[i + 1], z), 0.9); for (let i = 0; i < 3; i++) linea(P3(DE[i], z), P3(DE[i + 1], z), 0.88); [[0, 0], [1, 1], [2, 2], [3, 3], [1, 0], [2, 1], [3, 2], [4, 3]].forEach(([a, b]) => linea(P3(AF[a], z), P3(DE[b], z), 0.93)) }
  for (let y = B, i = 0; y < YY(46.7) + 1; y += NIVEL, i++) {
    // cada nivel se prolonga hacia la izquierda y remata en su marca circular
    const d = (y / 57) * 0.8, x0 = X(118.7) - 9
    linea(v(x0, y, 0.05), v(X(118.7) - 0.8, y, 0.05), d); linea(v(X(118.7), y, 0.05), v(X(vano(y)[1]), y, 0.05), d + 0.04); linea(v(X(118.7), y, 0.05), v(X(118.7), y, -F), d + 0.06)
    for (let k = 0; k < 20; k++) { const a = (k / 20) * 6.2832, b = ((k + 1) / 20) * 6.2832; linea(v(x0 - 0.7 + Math.cos(a) * 0.7, y + Math.sin(a) * 0.7, 0.05), v(x0 - 0.7 + Math.cos(b) * 0.7, y + Math.sin(b) * 0.7, 0.05), d + 0.02) }
  }
  for (const y of [0.1, 6.16]) for (const [a, b] of [[[-38.5, 8.5], [38.5, 8.5]], [[38.5, 8.5], [38.5, -16.5]], [[38.5, -16.5], [-38.5, -16.5]], [[-38.5, -16.5], [-38.5, 8.5]]]) linea(v(a[0], y, a[1]), v(b[0], y, b[1]), (y / 57) * 0.8)
  const uN = { u: { value: 0 }, a: { value: 0 }, corte: uP }
  const gl = new BufferGeometry(); gl.setAttribute('position', new Float32BufferAttribute(ln, 3)); gl.setAttribute('d', new Float32BufferAttribute(ld, 1))
  const lineas = new LineSegments(gl, new ShaderMaterial({
    uniforms: uN, transparent: true, depthWrite: false, blending: NormalBlending,
    vertexShader: 'attribute float d;varying float e,y;void main(){e=d;vec4 w=modelMatrix*vec4(position,1.);y=w.y;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform float u,a,corte;varying float e,y;void main(){if(e>u)discard;float punta=smoothstep(.10,0.,u-e)*step(u,1.05);gl_FragColor=vec4(mix(vec3(.72,.79,.90),vec3(1.6,1.5,1.35),punta),a*(.62+.38*punta)*mix(.10,1.,step(corte,y)));}',
  }))
  lineas.frustumCulled = false; esc.add(lineas)

  // ---------- Encuadre. El horizonte y el eje se fijan con desplazamiento de lente: las verticales quedan rectas
  let ancho = 0, alto = 0, V = null, dprMax = Math.min(devicePixelRatio || 1, 1.75), escala = 1
  const ANCHO = { r0: 96, r1: 130, g0: -0.8, tan0: 0.5, tan1: 0.366, h0: 0.72, h1: 0.665, c0: 0.62 }
  const ALTOV = { r0: 104, r1: 130, g0: -0.7, tan0: 0.66, tan1: 0.52, h0: 0.6, h1: 0.575, c0: 0.52 }
  const comp = new EffectComposer(r, new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 }))
  const brillo = new UnrealBloomPass(new Vector2(4, 4), 0.035, 0.35, 1.2)
  comp.addPass(new RenderPass(esc, cam)); comp.addPass(brillo); comp.addPass(new OutputPass())
  function medir(fuerza) {
    const b = lienzo.parentElement, w = b.clientWidth, h = b.clientHeight
    if (!w || !h || (w === ancho && h === alto && !fuerza)) return
    ancho = w; alto = h
    const a = w / h, vert = a < 1.05, dpr = dprMax * escala
    V = vert ? ALTOV : ANCHO
    r.setPixelRatio(dpr); r.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); brillo.setSize((w * dpr) / 2, (h * dpr) / 2)
    suelo.getRenderTarget().setSize(Math.round(w * dpr * 0.6), Math.round(h * dpr * 0.6))
    cam.aspect = a
    V.c1 = vert ? 0.5 : 0.5 + 0.18 * acota((a - 1.05) / 0.5)
    V.esc = vert ? Math.max(1, 0.262 / a / V.tan1) : 1
    g1.b.position.set(vert ? 27 : 36, 0, -44); g2.b.position.set(vert ? -44 : -74, 0, -90)
  }

  // ---------- Todo depende del tiempo
  const FIN = 9.5
  let px = 0, py = 0, ax = 0, ay = 0, baja = 0, bajaS = 0, armado = false
  function poner(t) {
    const k = suave(t, 0, 8), libre = suave(t, 7.6, 11), z = baja * baja * (3 - 2 * baja), mez = (a, b) => a + (b - a) * k
    const g = V.g0 * (1 - k) + (Math.sin((t - 7.6) * 0.16) * 0.035 + ax * 0.075) * libre, rad = mez(V.r0, V.r1) * (1 + 1.05 * z)
    const y = mez(1.7, 2.2) + (0.5 - ay * 0.5) * 1.1 * libre + 7 * z
    cam.position.set(Math.sin(g) * rad, y, Math.cos(g) * rad); cam.lookAt(0, y, 0)
    cam.fov = (2 * Math.atan(mez(V.tan0, V.tan1 * V.esc)) * 180) / Math.PI
    cam.updateProjectionMatrix()
    cam.projectionMatrix.elements[8] = 1 - 2 * (mez(V.c0, V.c1) * (1 - z) + 0.5 * z)
    cam.projectionMatrix.elements[9] = 2 * (mez(V.h0, V.h1) * (1 - z) + 0.5 * z) - 1
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()

    uE.value = corteE.constant = suave(t, 0.7, 4.7) * (CIMA + 2)
    uP.value = corteP.constant = suave(t, 2.5, 6.5) * (CIMA + 2)
    uL.value = corteL.constant = YL + suave(t, 5.9, 7.3) * 7
    if (t < FIN || !armado || Math.abs(baja - bajaS) > 0.02) { armado = t >= FIN; bajaS = baja; r.shadowMap.needsUpdate = true }
    uN.u.value = acota(t / 2.3) * 1.12; uN.a.value = suave(t, 0, 0.5) * (1 - suave(t, 5.2, 7)); lineas.visible = t < 7

    uLuz.value = suave(t, 5.6, 9.4) * 1.05 * (1 - suave(baja, 0.5, 1))
    tri.forEach((o, i) => { const u = suave(t, 5 + i * 0.42, 6.5 + i * 0.42); o.visible = u > 0; o.position.y = -1.6 * (1 - u); o.userData.mt.opacity = o.userData.ma.opacity = u; o.userData.mt.transparent = o.userData.ma.transparent = u < 1; o.userData.mt.emissiveIntensity = 0.13 * suave(t, 6.8, 8.4) })
    mCuerda.opacity = suave(t, 4.6, 5.8); mCuerda.transparent = t < 5.8; cuerda.visible = t > 4.6
    const abajo = suave(t, 4.2, 5.8), fin = suave(t, 6.2, 8.2)
    const noche = suave(t, 1.6, 9.4) * (1 - suave(baja, 0.2, 0.95)), dia = 1 - noche; uDia.value = dia
    uHor.value.copy(HOR_N).lerp(HOR_D, dia); esc.fog.color.copy(uHor.value)
    cieloLuz.color.copy(CIE_N).lerp(CIE_D, dia); cieloLuz.intensity = 0.42 + 0.1 * dia; ambiente(dia); esc.environmentIntensity = 2.3 - 1.2 * dia; mBarrio.emissiveIntensity = 0.55 * (1 - dia)
    clave.color.copy(SOL_N).lerp(SOL_D, dia); clave.intensity = 0.85 + 2.0 * dia
    clave.position.set(-86 + 34 * dia, 58 + 30 * dia, 70); poniente.intensity = 0.28 + 0.5 * dia
    bano.forEach((l) => (l.intensity = fin * 20)); suelo.material.uniforms.calor.value = abajo * 0.12; suelo.material.uniforms.plano.value = suave(t, 0, 0.9) * (1 - suave(t, 3.4, 5.6))
    mLed.color.setRGB(0.75 * abajo, 0.64 * abajo, 0.5 * abajo)
    mCara.emissiveIntensity = 0.6 * suave(t, 7.4, 9.4)
    g1.t.rotation.y = 0.34 + 0.16 * Math.sin(t * 0.07); g2.t.rotation.y = 2.7 + 0.14 * Math.sin(t * 0.06 + 1)
    cielo.material.uniforms.t.value = t
  }

  // ---------- Reloj, con calidad que se ajusta sola al equipo
  let t = 0, antes = 0, pedido = 0, visible = true, quieta = false, primero = true, cuenta = 0, acum = 0
  const pedir = () => { if (!pedido && visible && !quieta && !document.hidden) { antes = 0; pedido = requestAnimationFrame(cuadroT) } }
  function cuadroT(ahora) {
    const dt = antes ? (ahora - antes) / 1000 : 0; antes = ahora
    t += Math.min(dt, 0.05) * (t < FIN ? 1 + 7 * baja : 1); // si bajan antes de tiempo, la obra se apura ax += (px - ax) * 0.035; ay += (py - ay) * 0.035
    medir(); poner(t); comp.render()
    if (primero) { primero = false; alListo() }
    if (dt && dt < 0.5) { acum += dt; if (++cuenta === 40) { const m = acum / 40; cuenta = acum = 0; if (m > 0.026 && escala > 0.5) { escala = Math.max(0.5, escala * (m > 0.045 ? 0.7 : 0.84)); medir(true) } } }
    pedido = visible && !quieta && !document.hidden ? requestAnimationFrame(cuadroT) : 0
  }
  document.addEventListener('visibilitychange', pedir)
  new ResizeObserver(() => { if (quieta) { medir(); poner(t); comp.render() } }).observe(lienzo.parentElement)
  medir()
  return {
    interno: { esc, cam, poner, tri, cuerda, uE, uP, uL, uLuz, uDia, g1, g2, r, medir },
    empezar: pedir,
    pausar(q) { quieta = q; pedir() },
    cursor(x, y) { px = x; py = y },
    // Al bajar, la cámara se aleja y vuelve la luz del día
    bajar(s) { baja = acota(s) },
    activa(q) { if (visible !== q) { visible = q; pedir() } },
    // Muestra un instante exacto y se queda ahí (para revisar o sacar la imagen fija)
    fijar(s, b = 0) { quieta = true; armado = false; t = s; baja = b; ax = ay = 0; medir(); poner(t); comp.render() },
    // Milisegundos por cuadro, medidos de verdad (espera a la tarjeta gráfica)
    rendimiento(n = 30) { const c = r.getContext(), px4 = new Uint8Array(4), t0 = performance.now(); for (let i = 0; i < n; i++) { poner(14 + i / 60); comp.render(); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, px4) } return { ms: (performance.now() - t0) / n, dpr: r.getPixelRatio() } },
  }
}
