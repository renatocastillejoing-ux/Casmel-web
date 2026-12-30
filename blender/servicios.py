"""Siete animaciones, una por servicio, con cámara propia. Parten de obra.blend y montan encima lo que falta.
Uso: blender -b obra.blend -P servicios.py -- <servicio 1..7> <ancho> <alto> <muestras> <carpeta> <cuadros: 0 24 48 | mitad | todo>
Cada una dura SEG segundos a FPS cuadros por segundo. Medidas en metros: x a lo largo, y hacia el fondo, z arriba."""
import bpy, math, os, sys, random, time
import numpy as np
from mathutils import Vector, Matrix
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import obra, maquinas
from obra import M, N, mez, paso, acota, original, altura, familia, PIE, ALTURA, TALUD
from maquinas import Pieza, OS, CR, NE, AM
SEG, FPS = 6.0, 24
sale = lambda t, a, d=0.6: 1 - (1 - acota((t - a) / d)) ** 4                     # llega rápido y se asienta
va = lambda t, a, b: obra.suave(t, a, b)
suelo_z = lambda x, y: float(original(np.array(float(x)), np.array(float(y))))
def pista(K, t):
    """Trayectoria suave por puntos: K = [(t, v1, v2...)]"""
    T = [k[0] for k in K]; t = max(T[0], min(T[-1], t)); i = max(0, min(len(K) - 2, next((j for j in range(len(K) - 1) if t <= T[j + 1]), len(K) - 2)))
    h = T[i + 1] - T[i]; u = (t - T[i]) / h; r = []
    def pend(j, c):
        if j in (0, len(K) - 1): return 0.0
        a, b = (K[j][c] - K[j - 1][c]) / (T[j] - T[j - 1]), (K[j + 1][c] - K[j][c]) / (T[j + 1] - T[j]); return 0.0 if a * b <= 0 else 2 * a * b / (a + b)
    for c in range(1, len(K[0])): p, q, m, n = K[i][c], K[i + 1][c], pend(i, c) * h, pend(i + 1, c) * h; r.append((2 * u ** 3 - 3 * u * u + 1) * p + (u ** 3 - 2 * u * u + u) * m + (3 * u * u - 2 * u ** 3) * q + (u ** 3 - u * u) * n)
    return r
def vacio(nombre, x=0, y=0, z=0, padre=None):
    o = bpy.data.objects.new(nombre, None); o.location = (x, y, z); o.parent = padre; bpy.context.scene.collection.objects.link(o); return o
def monta(p, nombre, x=0, y=0, z=0, padre=None): o = vacio(nombre, x, y, z, padre); p.pone(nombre, o, M); return o
def ve(o, si):
    for q in familia(o): q.hide_render = not si
def bloque(nombre, cs, mat):
    """Cajas con mapa por metros, para que el ladrillo quede a escala. cs = (x0, x1, y0, y1, z0, z1)"""
    V, F, U = [], [], []
    for a, b, c, d, e, f in cs:
        k = len(V); V += [(x, y, z) for x in (a, b) for y in (c, d) for z in (e, f)]
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            F.append([k + i for i in q]); P = [V[k + i] for i in q]; eje = next(i for i in range(3) if len({p[i] for p in P}) == 1); U += [(p[1], p[2]) if eje == 0 else (p[0], p[2]) if eje == 1 else (p[0], p[1]) for p in P]
    me = bpy.data.meshes.new(nombre); me.from_pydata(V, [], F); l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.array(U, np.float32).ravel()); me.materials.append(mat if not isinstance(mat, str) else M(mat)); o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o)
    b = o.modifiers.new('b', 'BEVEL'); b.width = 0.012; b.segments = 1; return o

# ---------- polvo: planos que miran a la cámara
class Polvo:
    def __init__(s, focos):
        """focos = (x, y, z, t0, vida, tamaño, vx, vy, vz, fuerza)"""
        mt = bpy.data.materials.new('Polvo'); n = N(mt); uv = n('TexCoord').outputs['Object']; d = n.m('SQRT', n('VectorMath', {0: uv, 1: uv}, operation='DOT_PRODUCT').outputs[1])
        al = n('ObjectInfo'); r = n('VectorMath', {0: uv, 1: n('CombineXYZ', {0: n.m('MULTIPLY', al.outputs['Random'], 40), 1: n.m('MULTIPLY', al.outputs['Random'], 17)})}, operation='ADD').outputs[0]; ru = n.ru(r, 3.2, 7, 0.62, 0.4)
        d = n.m('ADD', d, n.m('MULTIPLY', n.m('SUBTRACT', 0.62, ru, clamp=True), 0.55)); f = n.m('SUBTRACT', 1, n.m('MULTIPLY', d, 2.05), clamp=True); f = n.m('MULTIPLY', n.m('POWER', f, 1.6), n.m('MULTIPLY', n.m('SUBTRACT', ru, 0.33, clamp=True), 3.2, clamp=True), clamp=True); f = n.m('MULTIPLY', n.m('MULTIPLY', f, 3.2), al.outputs['Alpha'], clamp=True)
        em = n('Emission', {0: n.mix(ru, (0.40, 0.31, 0.22), (0.62, 0.52, 0.40)), 1: 0.95}); n('OutputMaterial', {'Surface': n('MixShader', {0: f, 1: n('BsdfTransparent'), 2: em})}); mt.surface_render_method = 'BLENDED'
        me = bpy.data.meshes.new('polvo'); me.from_pydata([(-.5, -.5, 0), (.5, -.5, 0), (.5, .5, 0), (-.5, .5, 0)], [], [(0, 1, 2, 3)]); me.materials.append(mt); s.L = []
        for f in focos: o = bpy.data.objects.new('polvo', me); o.visible_shadow = False; bpy.context.scene.collection.objects.link(o); s.L.append((o, f))
    def pon(s, t, q):
        for o, (x, y, z, t0, vida, tam, vx, vy, vz, fz) in s.L:
            u = (t - t0) / vida; o.hide_render = not 0 < u < 1
            if o.hide_render: continue
            k = 1 - (1 - u) ** 2; o.location = (x + vx * k * vida, y + vy * k * vida, z + vz * k * vida); e = tam * (0.35 + 0.95 * k); o.scale = (e, e, e); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = q; o.color = (1, 1, 1, fz * min(1, u * 7) * (1 - u) ** 1.4)

# ---------- excavadora: se le pide dónde va el pasador de la cuchara
A1, L1, A2, L2 = math.atan2(2.35, 4.1), math.hypot(4.1, 2.35), math.atan2(-2.4, 0.05), math.hypot(2.4, 0.05)
def excava(e, raiz, r, h, b, giro):
    """r, h: alcance y altura del pasador; b: ángulo de la cuchara (0 cuelga, -37 lleva carga, 110 vacía); giro de la torre"""
    x, y = r - 0.85, h - 1.55; D = max(3.0, min(L1 + L2 - 0.03, math.hypot(x, y))); f = D / math.hypot(x, y); x, y = x * f, y * f
    t1 = math.atan2(y, x) + math.acos((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)); t2 = math.atan2(y - L1 * math.sin(t1), x - L1 * math.cos(t1)); g1 = t1 - A1; g2 = t2 - A2 - g1; g3 = math.radians(b) - g1 - g2; o = raiz; ej = []
    for p, q in (((0, 0, 0), (0, giro, 0)), ((0.85, 1.55, -0.15), (0, 0, g1)), ((4.1, 2.35, 0), (0, 0, g2)), ((0.05, -2.4, 0), (0, 0, g3))): o = next(c for c in o.children if c.type == 'EMPTY'); e.rel(o, p, q); ej.append(o)
    return ej

class Toma:
    """Base: escena de día, cámara propia y piezas que se asientan."""
    q = 0; ocultar = (); edificio = True; tanv = 0.30; sol = (-128, 34); corte_v = -400
    def __init__(s):
        s.e = obra.Estado(); s.rg = random.Random(4); s.piezas = []; s.e.pon(9.6, s.q, 1.0, ((0, -30, 5), (0, 0, 0), 0.3, 0.5, 0.5)); s.tops = s.e.tops
        for k in s.ocultar: ve(s.tops[f'C{k}'], False)
        ve(bpy.data.objects['visual'], False); ve(bpy.data.objects['EDIFICIO'], s.edificio)
        for m in bpy.data.materials:
            if m.name.startswith('Vidrio'): m.surface_render_method = 'BLENDED'
        so, sk = bpy.data.objects['SOL'], bpy.context.scene.world.node_tree.nodes; az, el = math.radians(s.sol[0]), math.radians(s.sol[1]); d = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el))); so.rotation_quaternion = d.to_track_quat('Z', 'Y'); so.data.energy = 5.2; so.data.color = (1, 0.90, 0.77); so.data.angle = math.radians(0.6)
        sk['cielo'].sun_elevation, sk['cielo'].sun_rotation = el, az; sk['fondo'].inputs[1].default_value = 0.11; bpy.data.node_groups['Bruma'].nodes['densidad'].outputs[0].default_value = 0.00032
        v = bpy.context.scene.view_settings; v.exposure = 0.12; v.look = 'AgX - High Contrast'; s.prepara()
    def corte(s, letra, v):
        for n, k in s.e.cortes:
            if k == letra: n.outputs[0].default_value = v
    def pon_pieza(s, o, t0, dz=1.2, dur=0.6, dx=0, dy=0): s.piezas.append((o, t0, dur, Vector(o.location), Vector((dx, dy, dz)))); return o
    def camara(s, t):
        a, b = s.cam; u = va(t, -0.6, SEG + 0.6); p, m = (Vector(x).lerp(Vector(y), u) for x, y in zip(a, b)); c = bpy.data.objects['CAM']; c.location = p; c.rotation_mode = 'QUATERNION'; q = (m - p).to_track_quat('-Z', 'Y'); c.rotation_quaternion = q; c.data.sensor_fit = 'VERTICAL'; c.data.sensor_height = 24; c.data.lens = 12 / s.tanv; c.data.shift_x = c.data.shift_y = 0; c.data.clip_start = 0.2; return q
    def pon(s, t):
        q = s.camara(t)
        for o, t0, dur, p, d in s.piezas: k = sale(t, t0, dur); ve(o, k > 0.001); o.location = p + d * (1 - k)
        s.mueve(t); maquinas.acomoda_pistones()
        if hasattr(s, 'polvo'): s.polvo.pon(t, q)
    def mueve(s, t): pass
    def terreno(s, *a): s.e.clave = None; s.e.terreno(*a)

class Topografia(Toma):
    q = 0; ocultar = (11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31); tanv = 0.29
    cam = (((-14.6, -5.6, 5.6), (-3.0, 9, 2.35)), ((-12.6, -6.6, 6.2), (-2.2, 9, 2.0)))
    MIRAS = [(2, 4), (-3, 13), (6, 15), (9, 5)]
    def prepara(s):
        for o in bpy.data.objects:
            if o.name.startswith('piston'): o.hide_render = True
        cu = bpy.data.objects['curvas']; cu.data.bevel_depth = 0.0055
        x, y = -9.5, 3.0; z = suelo_z(x, y); s.est = Vector((x, y, z + 1.62)); GR = 'acero#e9e7e2'
        p = Pieza()
        for k in range(3):
            a = k * 2.094 + 0.5; f = (math.cos(a) * 0.66, suelo_z(x + math.cos(a) * 0.66, y - math.sin(a) * 0.66) - z - 0.05, math.sin(a) * 0.66); m = (f[0] * 0.42, 0.85, f[2] * 0.42)
            for u in (-0.028, 0.028): p.tubo('acero#e0a020', (m[0] - math.sin(a) * u, m[1], m[2] + math.cos(a) * u), (math.cos(a) * 0.09 - math.sin(a) * u, 1.34, math.sin(a) * 0.09 + math.cos(a) * u), 0.014, 10)
            p.tubo('acero#e0a020', f, (f[0] * 0.36, 0.95, f[2] * 0.36), 0.019, 12); p.tubo(OS, f, tuple(f[i] + (m[i] - f[i]) * 0.10 for i in range(3)), 0.024, 12); p.tubo(OS, (m[0] - math.sin(a) * 0.05, m[1], m[2] + math.cos(a) * 0.05), (m[0] + math.sin(a) * 0.05, m[1], m[2] - math.cos(a) * 0.05), 0.026, 14, 0.004)
        p.tubo(OS, (0, 1.33, 0), (0, 1.38, 0), 0.115, 40, 0.008); p.tubo(NE, (0, 1.38, 0), (0, 1.41, 0), 0.075, 40, 0.004)
        for k in range(3): a = k * 2.094; p.tubo(CR, (math.cos(a) * 0.062, 1.40, math.sin(a) * 0.062), (math.cos(a) * 0.062, 1.435, math.sin(a) * 0.062), 0.014, 16, 0.002)
        p.tubo(NE, (0, 1.43, 0), (0, 1.455, 0), 0.078, 40, 0.004); monta(p, 'tripode', x, y, z)
        p = Pieza(); p.tubo(GR, (0, -0.165, 0), (0, -0.12, 0), 0.082, 40, 0.008); p.perfil(GR, [(-0.08, -0.13), (0.08, -0.13), (0.08, -0.06), (-0.08, -0.06)], 0.24, 0, 0.012)
        for u in (-0.098, 0.098): p.perfil(GR, [(-0.07, -0.08), (0.07, -0.08), (0.055, 0.07), (0.03, 0.10), (-0.03, 0.10), (-0.055, 0.07)], 0.045, u, 0.012); p.tubo(OS, (0, 0, u - 0.027), (0, 0, u + 0.027), 0.026, 24, 0.003)
        p.perfil(NE, [(-0.088, -0.125), (-0.078, -0.125), (-0.078, -0.065), (-0.088, -0.065)], 0.15, 0, 0.003); p.tubo(OS, (-0.05, 0.11, 0), (0.05, 0.11, 0), 0.010, 12); [p.tubo(OS, (u, 0.09, u2), (u, 0.11, u2), 0.008, 10) for u in (-0.03, 0.03) for u2 in (-0.09, 0.09)]
        s.cab = monta(p, 'alidada', *s.est); p = Pieza(); p.perfil('acero#e06a12', [(-0.065, -0.048), (0.05, -0.048), (0.07, -0.035), (0.07, 0.035), (0.05, 0.055), (-0.065, 0.055)], 0.13, 0, 0.012); p.tubo(NE, (0.06, 0, 0), (0.115, 0, 0), 0.034, 32, 0.004); p.tubo('acero#1b2429', (0.110, 0, 0), (0.117, 0, 0), 0.028, 32); p.tubo(NE, (-0.11, 0, 0), (-0.06, 0, 0), 0.018, 24, 0.003); s.ant = monta(p, 'anteojo', 0, 0, 0, s.cab)
        s.prismas = []
        for x, y in s.MIRAS:
            z = suelo_z(x, y); p = Pieza()
            for k in range(8): p.tubo('acero#c8281a' if k % 2 else GR, (0, k * 0.2, 0), (0, k * 0.2 + 0.2, 0), 0.016, 14)
            p.tubo(NE, (0, 1.6, 0), (0, 1.72, 0), 0.02, 14); 
            for k in range(3): a = k * 2.094 + 0.3; p.tubo(OS, (0, 1.05, 0), (math.cos(a) * 0.42, 0.0, math.sin(a) * 0.42), 0.009, 8)
            o = monta(p, 'baston', x, y, z); d = s.est - Vector((x, y, z + 1.80)); p = Pieza(); p.caja('acero#e06a12', 0.012, 0.24, 0.30, -0.03, 0, 0, 0.004); p.caja(GR, 0.014, 0.07, 0.29, -0.028, 0.06, 0, 0); p.caja(GR, 0.014, 0.07, 0.29, -0.028, -0.06, 0, 0); p.tubo(NE, (-0.03, 0, 0), (0.03, 0, 0), 0.052, 28, 0.004); p.tubo(CR, (0.028, 0, 0), (0.034, 0, 0), 0.042, 28); q = monta(p, 'prisma', 0, 0, 1.80, o); q.rotation_euler = (0, 0, math.atan2(d.y, d.x)); s.prismas.append(o); s.pon_pieza(o, 0.25 + 0.18 * len(s.prismas), 0.8, 0.55)
        for i, (x, y) in enumerate([(-13, 11), (-6, 19), (3, 22), (11, 19), (12, 9), (11, 1.5), (-1.5, 1.4), (-5.2, 7.5), (1.2, 9.5)]):
            p = Pieza(); p.caja('acero#a9793f', 0.035, 0.62, 0.035, 0, 0.24, 0, 0.004); p.caja('acero#e06a12', 0.04, 0.09, 0.04, 0, 0.50, 0, 0.003); p.perfil('acero#e06a12', [(0, 0.40), (0.24, 0.42), (0.17, 0.48), (0.24, 0.54), (0, 0.55)], 0.004, 0, 0); s.pon_pieza(monta(p, 'estaca', x, y, suelo_z(x, y)), 1.6 + i * 0.32, 0.6, 0.45)
        c = bpy.data.curves.new('rayo', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 0.006; sp = c.splines.new('POLY'); sp.points.add(1); c.materials.append(M('visual#ffffff')); s.rayo = bpy.data.objects.new('rayo', c); bpy.context.scene.collection.objects.link(s.rayo)
    def mueve(s, t):
        s.corte('C', mez(-21, 15, va(t, 0.5, 5.4)))
        K = [(0.0, *s._ang(0))]; I = [(1.0, 0), (2.2, 1), (3.4, 2), (4.6, 3)]
        for i, (a, k) in enumerate(I): K += [(a, *s._ang(k)), (a + 0.72, *s._ang(k))]
        g, inc = pista(K, t); s.cab.rotation_euler = (0, 0, g); s.ant.rotation_mode = 'XYZ'; s.ant.rotation_euler = (0, -inc, 0); on = next((k for a, k in I if a <= t < a + 0.72 or (k == 3 and t >= a)), None); s.rayo.hide_render = on is None
        if on is not None: x, y = s.MIRAS[on]; a = next(a for a, k in I if k == on); f = Vector((x, y, suelo_z(x, y) + 1.8)); f = s.est.lerp(f, acota((t - a + 0.03) / 0.14)); sp = s.rayo.data.splines[0]; sp.points[0].co = (*s.est, 1); sp.points[1].co = (*f, 1)
    def _ang(s, k): x, y = s.MIRAS[k]; d = Vector((x, y, suelo_z(x, y) + 1.8)) - s.est; return math.atan2(d.y, d.x), math.atan2(d.z, math.hypot(d.x, d.y))

class Demolicion(Toma):
    q = 0; ocultar = (10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 30, 31); tanv = 0.32
    cam = (((40.5, -15.5, 7.6), (25.3, 9, 3.7)), ((38.0, -17.5, 6.6), (25.0, 9, 3.3)))
    def prepara(s):
        for o in bpy.data.objects:
            if o.name.startswith('piston') and s.tops['C29'] not in _padres(o['A']): o.hide_render = True
        s.r = s.tops['C29']; s.e.rel(s.r, (33.9, 0.0, -9.2), (0, math.pi, 0)); rg = s.rg; T = []; X0, X1, Y0, Y1 = 16.0, 28.0, 7.0, 16.0
        # muros partidos en trozos irregulares; comparten vértices, así que enteros no muestran juntas
        def muro(a, b, z0, eje, fijo, hueco):
            U = [0, .5, 1.0, 1.82, 2.64, 3.14, 3.64] if hueco else list(np.linspace(0, b - a, max(2, round((b - a) / .62)) + 1)); Z = [0, .47, .95, 1.6, 2.3, 2.85]; m, n = len(Z) - 1, len(U) - 1
            marco = lambda i, j: hueco and 2 <= i <= 4 and 2 <= j <= 4
            g = [[(a + U[i] + (rg.uniform(-.17, .17) if 0 < i < n and not marco(i, j) else 0), z0 + Z[j] + (rg.uniform(-.15, .15) if 0 < j < m and not marco(i, j) else 0)) for i in range(n + 1)] for j in range(m + 1)]
            for j in range(m):
                for i in range(n):
                    if hueco and 2 <= i < 4 and 2 <= j < 4: continue
                    q = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]]; T.append(('ladrillo#ffffff', [(u, fijo + w, z) if eje == 'x' else (fijo + w, u, z) for w in (-.09, .09) for u, z in q]))
        for f in range(3):
            z = f * 3.0
            for y in (Y0, Y1): [muro(x + .18, x + 3.82, z, 'x', y, True) for x in (16, 20, 24)]
            for x in (X0, X1): [muro(y + .18, y + 4.32, z, 'y', x, False) for y in (7, 11.5)]
            muro(Y0 + .12, Y1 - .12, z, 'y', 22.0, False)
            for x in (16, 20, 24, 28):
                for y in (7, 11.5, 16):
                    for k in range(3): T.append(('concreto#faf6ee', [(x + a * .17, y + b * .17, z + k * 0.95 + c * 0.95) for c in (0, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))
            nx, ny = 10, 7; g = [[(X0 - .2 + 12.4 * i / nx + (rg.uniform(-.3, .3) if 0 < i < nx else 0), Y0 - .2 + 9.4 * j / ny + (rg.uniform(-.3, .3) if 0 < j < ny else 0)) for i in range(nx + 1)] for j in range(ny + 1)]
            for j in range(ny):
                for i in range(nx): q = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]]; T.append(('concreto#faf6ee', [(x, y, z + w) for w in (2.85, 3.0) for x, y in q]))
        s.obj = []; s.suelta = []
        for mat, P in T:
            c = sum((Vector(p) for p in P), Vector()) / 8; me = bpy.data.meshes.new('trozo'); F = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]; me.from_pydata([tuple(Vector(p) - c) for p in P], [], F)
            me.validate(); l = me.uv_layers.new(name='UVMap'); me.calc_loop_triangles()
            for pl in me.polygons:
                nr = pl.normal; e = max(range(3), key=lambda i: abs(nr[i]))
                for li in pl.loop_indices: p = me.vertices[me.loops[li].vertex_index].co + c; l.data[li].uv = (p.y, p.z) if e == 0 else (p.x, p.z) if e == 1 else (p.x, p.y)
            me.materials.append(M(mat)); o = bpy.data.objects.new('trozo', me); o.location = c; bpy.context.scene.collection.objects.link(o); s.obj.append(o)
            d = math.hypot(c.x - 28.2, (c.z - 6.6) * 0.9, (c.y - 9) * 0.35); s.suelta.append(1.05 + d / 2.7 + rg.uniform(0, .25) if c.x > 20.6 + rg.uniform(-.8, .8) + (0.9 if c.z < 3 else 0) else 99)
        s.fisica(); f = []
        for i in range(70):
            t0 = rg.uniform(1.5, 4.6); x = mez(28, 22, acota((t0 - 1.4) / 2.6)) + rg.uniform(-2, 2); f.append((x, rg.uniform(5, 15), rg.uniform(0.3, 2.2), t0, rg.uniform(1.8, 3.4), rg.uniform(3.2, 6.5), rg.uniform(-.5, .9), rg.uniform(-1.0, .2), rg.uniform(.15, .7), rg.uniform(.22, .48)))
        s.polvo = Polvo(f)
    def fisica(s):
        ruta = os.path.join(AQUI, 'salida', 'demolicion.npy'); n = int(SEG * FPS) + 1
        if os.path.exists(ruta): s.cache = np.load(ruta)
        if hasattr(s, 'cache') and s.cache.shape[1] == len(s.obj): return
        sc = bpy.context.scene; sc.render.fps = FPS; sc.frame_start = 1; sc.frame_end = n; bpy.ops.rigidbody.world_add(); w = sc.rigidbody_world; w.collection = bpy.data.collections.new('rb'); w.substeps_per_frame = 12; w.solver_iterations = 20; w.point_cache.frame_end = n
        X, Y = np.meshgrid(np.arange(0, 48, .8), np.arange(0, 30, .8)); base = [obra.rejilla('piso', X, Y, original(X, Y), M('concreto#faf6ee')), bloque('tope', [(31.6, 37, 7.4, 11, -.4, 2.6)], 'concreto#faf6ee')]
        # para el choque cada trozo es 3 cm más chico: así ninguno empieza tocando a otro
        entero = [o.data for o in s.obj]
        for o in s.obj:
            o.data = o.data.copy()
            for v in o.data.vertices: v.co = [c - math.copysign(min(.03, abs(c) * .4), c) for c in v.co]
        for o in base + s.obj: w.collection.objects.link(o)
        bpy.context.view_layer.update()
        for o, sh in zip(base, ('MESH', 'BOX')): o.rigid_body.type = 'PASSIVE'; o.rigid_body.collision_shape = sh; o.rigid_body.friction = 0.95
        for o, t in zip(s.obj, s.suelta):
            r = o.rigid_body; r.type = 'ACTIVE'; r.collision_shape = 'CONVEX_HULL'; r.use_margin = True; r.collision_margin = 0.004; r.friction = 0.85; r.restitution = 0.0; r.mass = 120; r.linear_damping = 0.05; r.angular_damping = 0.2; r.kinematic = True
            if t < 90: k = max(2, int(t * FPS)); r.keyframe_insert('kinematic', frame=1); r.kinematic = False; r.keyframe_insert('kinematic', frame=k)
        s.cache = np.zeros((n, len(s.obj), 7), np.float32); t0 = time.time()
        for f in range(n):
            sc.frame_set(f + 1)
            for i, o in enumerate(s.obj): m = o.matrix_world; s.cache[f, i, :3] = m.translation; s.cache[f, i, 3:] = m.to_quaternion()
        os.makedirs(os.path.dirname(ruta), exist_ok=True); np.save(ruta, s.cache); print('CUADRO fisica', round(time.time() - t0), 's', flush=True); bpy.ops.rigidbody.world_remove()
        for o in base: o.hide_render = True
        for o, me in zip(s.obj, entero): o.animation_data_clear(); o.data = me
    def mueve(s, t):
        c = s.cache[min(len(s.cache) - 1, round(t * FPS))]
        for o, m in zip(s.obj, c): o.location = m[:3]; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = m[3:]
        excava(s.e, s.r, *pista([(0, 4.6, 6.6, 20, 0.0), (0.95, 5.5, 6.7, 45, 0.0), (1.8, 5.1, 5.5, -5, 0.02), (2.8, 5.2, 5.6, 35, 0.12), (3.7, 5.4, 4.6, 0, 0.05), (4.8, 5.3, 5.0, 30, -0.1), (6, 5.2, 4.4, 10, -0.05)], t))
def _padres(nombre):
    o = bpy.data.objects[nombre]; r = []
    while o: r.append(o); o = o.parent
    return r

class Tierras(Toma):
    q = 2; ocultar = (24, 25, 26, 27, 28, 29, 32, 34, 35, 36, 37); tanv = 0.29; edificio = True
    cam = (((57.6, -11.6, 4.6), (47.7, 8.8, -2.0)), ((55.4, -13.4, 5.2), (47.4, 9.0, -1.9)))
    def prepara(s):
        for o in bpy.data.objects:
            if o.name.startswith('piston') and s.tops['C30'] not in _padres(o['A']): o.hide_render = True
        s.terreno(0.97, 0, 0); s.z = float(altura(np.array([48.5]), np.array([10.0]), 0.97, 0, 0)[0]) - 0.02; s.r = s.tops['C30']; s.v = s.tops['C31']; s.e.rel(s.r, (49.6, s.z, -7.6), (0, math.pi, 0)); s.e.rel(s.v, (51.2, s.z + 0.02, -13.9), (0, 0, 0)); su = bpy.data.objects['suelo'].data; c = np.empty(len(su.vertices) * 3, np.float32); su.vertices.foreach_get('co', c); s.s0 = c.reshape(-1, 3); ca = next(x for x in s.v.children if any(m and 'tierra' in m.name for q in familia(x) if q.type == 'MESH' for m in q.data.materials)); s.carga = ca; ve(ca, True)
        me = bpy.data.meshes['roca0'].copy(); me.materials.clear(); me.materials.append(M('tierra#9a8468')); rg = s.rg; s.monton = []
        cu = s.r
        for _ in range(4): cu = next(c for c in cu.children if c.type == 'EMPTY')
        s.cu = cu
        for i in range(46): o = bpy.data.objects.new('terron', me); o.parent = cu; bpy.context.scene.collection.objects.link(o); u = rg.random(); o.location = maquinas.B(mez(-0.72, -0.02, u) + rg.uniform(-.08, .08), mez(-0.72, -0.18, u) + rg.uniform(-.16, .12), rg.uniform(-.42, .42)); k = rg.uniform(.28, .62); o.scale = (k, k, k * 1.4); o.rotation_euler = [rg.uniform(0, 6) for _ in range(3)]; s.monton.append(o)
        s.cae = [(bpy.data.objects.new('cae', me), rg.uniform(3.22, 3.95), Vector((rg.uniform(-.5, .5), rg.uniform(-.45, .45), rg.uniform(-.2, .1))), rg.uniform(.10, .34), Vector((rg.uniform(-.4, .4), rg.uniform(-.4, .4), 0))) for _ in range(170)]; [bpy.context.scene.collection.objects.link(c[0]) for c in s.cae]; s.nace = {}
        # huella del pasador durante el vaciado, para saber de dónde cae cada terrón
        for k in range(0, 12):
            t = 3.15 + k * 0.08; excava(s.e, s.r, *pista(s.K, t)); bpy.context.view_layer.update(); s.nace[k] = s.cu.matrix_world @ maquinas.B(-0.5, -0.75, 0)
        f = [(49.8 + rg.uniform(-1.2, 1.2), 13.9 + rg.uniform(-1, .8), s.z + rg.uniform(1.8, 2.6), rg.uniform(3.4, 4.4), rg.uniform(1.4, 2.4), rg.uniform(1.6, 3.0), rg.uniform(-.2, .7), rg.uniform(-.5, .1), rg.uniform(.05, .4), rg.uniform(.14, .30)) for _ in range(22)]; f += [(43.7 + rg.uniform(-.8, .8), 7.6 + rg.uniform(-1.2, .8), s.z + rg.uniform(.2, 1), rg.uniform(.7, 1.9), rg.uniform(1.4, 2.2), rg.uniform(1.4, 2.6), rg.uniform(-.1, .5), rg.uniform(-.4, 0), rg.uniform(.05, .3), rg.uniform(.10, .22)) for _ in range(12)]; s.polvo = Polvo(f)
    # tiempo, alcance, altura, cuchara, giro: ataca, llena, levanta, gira, vacía y vuelve
    K = [(0, 6.6, 2.9, 62, 0), (0.7, 6.7, 1.75, 58, 0), (1.55, 5.0, 1.15, 5, 0), (2.05, 4.5, 2.2, -38, 0), (2.7, 4.9, 4.6, -40, -0.75), (3.2, 5.9, 4.9, -30, -1.52), (3.85, 6.1, 5.0, 100, -1.60), (4.25, 5.9, 5.1, 108, -1.55), (5.2, 6.0, 4.2, 70, -0.45), (6, 6.6, 2.9, 62, 0)]
    def mueve(s, t):
        excava(s.e, s.r, *pista(s.K, t)); bpy.context.view_layer.update(); lleno = va(t, 0.95, 1.6) * (1 - va(t, 3.3, 3.95))
        for i, o in enumerate(s.monton): o.hide_render = lleno * len(s.monton) < i + 0.5
        k = mez(0.62, 0.86, va(t, 3.6, 4.6)); s.e.rel(s.carga, (-1.15, 1.2 + 0.62 * k, 0), None, (1.0, k, 0.98))
        for o, t0, d, e, v in s.cae:
            u = t - t0; j = (t0 - 3.15) / 0.08; j0 = max(0, min(10, int(j))); p0 = s.nace[j0].lerp(s.nace[j0 + 1], acota(j - j0)) + d; z = p0.z - 0.4 * u - 4.9 * u * u; o.hide_render = not (u > 0 and z > s.z + 1.95)
            if not o.hide_render: o.location = (p0.x + v.x * u, p0.y + v.y * u, z); o.scale = (e, e, e); o.rotation_euler = (u * 5 * v.x * 4, u * 7, d.x * 9)
        c = s.s0.copy(); x, y = c[:, 0].astype(float), c[:, 1].astype(float); r = np.hypot((x - 42.9) / 2.5, (y - 7.9) / 3.0); lom = 2.6 * np.clip(1 - r * r, 0, 1) ** 1.3 * (0.86 + 0.28 * obra.fbm(x * 1.6, y * 1.6, 4, 3)); b = np.hypot((x - mez(44.6, 45.2, 0.4)) / 1.9, (y - 7.6) / 0.85); bo = va(t, 0.7, 1.6); c[:, 2] += (lom * (1 - bo * 0.8 * np.clip(1.25 - b, 0, 1))).astype(np.float32); m = bpy.data.objects['suelo'].data; m.vertices.foreach_set('co', c.ravel()); m.update()

class Taludes(Toma):
    q = 3; ocultar = (24, 25, 26, 27, 28, 29, 31); tanv = 0.29; edificio = False; sol = (-122, 36)
    cam = (((50.5, -12.5, 6.4), (68.4, 9.5, 3.9)), ((52.6, -14.0, 7.2), (69.0, 9.0, 3.8)))
    def prepara(s):
        for o in bpy.data.objects:
            if o.name.startswith('piston') and s.tops['C30'] not in _padres(o['A']): o.hide_render = True
        s.terreno(0, 1, 0); inc = math.atan2(ALTURA, TALUD); s.inc = inc; L = math.hypot(TALUD, ALTURA); dT = (math.cos(inc), math.sin(inc)); nT = (-dT[1], dT[0]); s.dir = math.atan2(-0.259, 0.966)
        # malla electrosoldada: cuelga desde la corona y se despliega hacia abajo
        p = Pieza(); w = 0.07
        for i in range(58): p.tubo('acero#8d9094', (0, 0, -i * 0.6 - 0.2), (-dT[0] * L, -dT[1] * L, -i * 0.6 - 0.2), 0.016, 5)
        for j in range(17): u = j / 16 * L; p.tubo('acero#8d9094', (-dT[0] * u, -dT[1] * u, 0), (-dT[0] * u, -dT[1] * u, -34.6), 0.016, 5)
        s.malla = monta(p, 'malla', PIE + TALUD + nT[0] * w, 0, ALTURA + nT[1] * w)
        s.cab = []
        for f in range(4):
            u = 2 + f * 2.15
            for k in range(14):
                y = 0.3 + k * 2.6; p = Pieza(); p.caja('acero#d4611c', 0.05, 0.52, 0.52, 0.0, 0, 0, 0.012, 0.0); p.tubo(CR, (-0.10, 0, 0), (-0.02, 0, 0), 0.085, 6, 0.006); p.tubo(CR, (-0.34, 0, 0), (0, 0, 0), 0.032, 14); o = monta(p, 'cabeza', PIE + dT[0] * u + nT[0] * 0.24, y, dT[1] * u + nT[1] * 0.24); o.rotation_mode = 'XYZ'; o.rotation_euler = (0, -s.dir, 0); t0 = 3.05 + (3 - f) * 0.42 + k * 0.055; s.cab.append((o, t0, Vector(o.location)))
        for i in range(4):
            o = s.tops[f'C{34 + i}']; v = next(x for x in o.children if x.type == 'EMPTY'); [setattr(q, 'hide_render', True) for x in o.children if x != v for q in familia(x)]
        s.r = s.tops['C30']; s.e.rel(s.r, (62.0, 0.0, -10.9), (0, 0, 0)); cu = s.r
        for _ in range(4): cu = next(c for c in cu.children if c.type == 'EMPTY')
        [setattr(q, 'hide_render', True) for q in cu.children if q.type == 'MESH']; s.oculta = {q.name for q in cu.children}
        for o in bpy.data.objects:
            if o.name.startswith('piston') and o['B'] == cu.name: o.hide_render = True
        # guía de perforación en lugar de la cuchara
        p = Pieza()
        for z in (-0.13, 0.13): p.caja(AM, 4.3, 0.16, 0.05, 0.1, -0.28, z, 0.01)
        for i in range(9): p.caja(AM, 0.06, 0.12, 0.26, -1.9 + i * 0.5, -0.28, 0, 0.005)
        p.perfil(OS, [(-0.25, 0.12), (0.25, 0.12), (0.42, -0.24), (-0.42, -0.24)], 0.34, 0, 0.02); p.caja(OS, 0.12, 0.34, 0.36, 2.2, -0.40, 0, 0.02); p.caja(NE, 0.1, 0.1, 0.3, -2.0, -0.28, 0, 0.02); s.guia = monta(p, 'guia', 0, 0, 0, cu)
        p = Pieza(); p.caja(OS, 0.62, 0.34, 0.34, 0, -0.52, 0, 0.03); p.tubo(NE, (-0.31, -0.52, 0), (-0.44, -0.52, 0), 0.10, 20, 0.01); p.tubo(CR, (0.31, -0.52, 0), (3.1, -0.52, 0), 0.045, 16); s.mart = monta(p, 'martillo', 0, 0, 0, s.guia)
        rg = s.rg; f = [(69.3 + rg.uniform(-.3, .2), 10.9 + rg.uniform(-.3, .3), 4.0 + rg.uniform(-.2, .3), rg.uniform(.4, 5.0), rg.uniform(1.0, 1.7), rg.uniform(.9, 1.8), rg.uniform(-1.1, -.4), rg.uniform(-.5, .2), rg.uniform(-.1, .3), rg.uniform(.14, .32)) for _ in range(34)]; s.polvo = Polvo(f)
    def mueve(s, t):
        k = va(t, 0.0, 1.3); s.malla.scale = (max(k, .01), 1, max(k, .01)); s.corte('T', mez(ALTURA + 1.0, -0.8, va(t, 0.9, 3.5)))
        for o, t0, p in s.cab:
            u = sale(t, t0, 0.5); ve(o, u > 0.001); d = Vector((math.cos(s.dir), 0, math.sin(s.dir))); o.location = p - d * 0.7 * (1 - u)
        for i in range(4): v = next(x for x in s.tops[f'C{34 + i}'].children if x.type == 'EMPTY'); w = va(t, 2.7 + (3 - i) * 0.42, 3.7 + (3 - i) * 0.42); ve(v, w > 0.01); v.scale = (max(.01, w), 1, 1)
        h = pista([(0, 4.2), (2.7, 4.2), (3.6, 6.2), (6, 6.2)], t)[0]; xw = PIE + TALUD * h / ALTURA; excava(s.e, s.r, xw - 2.35 - 62.0, h + 0.95, math.degrees(s.dir), 0); s.mart.location = maquinas.B(pista([(0, -1.5), (0.3, -1.5), (2.2, 0.55), (2.7, -1.6), (3.6, -1.6), (5.5, 0.55), (6, 0.2)], t)[0], 0, 0)

class Edificaciones(Toma):
    q = 4; ocultar = (24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41); tanv = 0.31; edificio = False
    cam = (((79.0, -31.0, 10.5), (97.6, 5, 5.6)), ((82.5, -34.0, 13.0), (97.6, 5, 7.0)))
    def prepara(s):
        for o in bpy.data.objects:
            if o.name.startswith('piston'): o.hide_render = True
        X, PI = 97.0, 3.1; xs, ys = [-7.5, -2.5, 2.5, 7.5], [0.3, 6, 11.5]; CO, LA, OX, NA = 'concreto#faf6ee', 'ladrillo#ffffff', 'acero#7a4a30', 'acero#d4611c'
        bloque('zapatas', [(X + x - .95, X + x + .95, (y - .95 if y > 1 else -.02), y + .95, -2.4, -1.8) for x in xs for y in ys] + [(X + x - .21, X + x + .21, (y - .21 if y > 1 else -.02), y + .21, -1.8, 0.1) for x in xs for y in ys], CO); s.col = []; s.losas = []
        for f in range(5):
            z, t0 = f * PI + 0.09, 0.15 + f * 0.92; ac = Pieza()
            for x in xs:
                for y in ys:
                    for a in (-.14, 0, .14):
                        for b in (-.14, 0, .14): (ac.tubo(OX, (x + a, 0, -y - b), (x + a, PI + 0.75, -y - b), 0.013, 6) if a or b else None)
                    for k in range(12): (ac.caja(OX, 0.32, 0.012, 0.32, x, 0.15 + k * 0.26, -y, 0))
            s.pon_pieza(monta(ac, f'fierro{f}', X, 0, z), t0, 1.6, 0.45)
            for i, x in enumerate(xs): o = bloque('col', [(-.21, .21, y - .21, y + .21, 0, PI - 0.2) for y in ys], CO); o.location = (X + x, 0, z); s.col.append((o, t0 + 0.32 + i * 0.05))
            pu = Pieza(); [pu.tubo(NA, (x, 0, -y), (x, PI - 0.74, -y), 0.03, 8) for x in np.arange(-6.7, 7, 1.34) for y in np.arange(1.5, 11, 1.9)]; [pu.caja('acero#a9793f', 0.09, 0.14, 10.8, x, PI - 0.62, -5.9, 0.005) for x in np.arange(-6.7, 7, 1.34)]; o = s.pon_pieza(monta(pu, f'puntal{f}', X, 0, z), t0 + 0.45, -0.0, 0.3, dy=1.5); s.fuera = getattr(s, 'fuera', []) + [(o, t0 + 2.3)]
            v = [(X - 8.2, X + 8.2, y - .16, y + .16, PI - .60, PI - .2) for y in ys] + [(X + x - .16, X + x + .16, 0.2, 11.6, PI - .60, PI - .2) for x in xs]; o = bloque('vigas', v, CO); o.location.z = z; s.pon_pieza(o, t0 + 0.62, 1.3, 0.55); o = bloque('losa', [(X - 8.5, X + 8.5, -0.1, 11.9, PI - .2, PI)], CO); o.location.z = z; s.losas.append((o, X - 8.5, t0 + 0.80))
            ba = Pieza(); [ba.tubo(NA, (x, 0, 0), (x, 1.05, 0), 0.02, 8) for x in np.arange(-8.4, 8.5, 1.68)]; [ba.tubo(NA, (-8.4, h, 0), (8.4, h, 0), 0.016, 8) for h in (0.5, 1.03)]; [ba.tubo(NA, (-8.4, 0, -y), (-8.4, 1.05, -y), 0.02, 8) for y in np.arange(1.7, 12, 1.7)]; [ba.tubo(NA, (-8.4, h, 0), (-8.4, h, -11.8), 0.016, 8) for h in (0.5, 1.03)]; o = s.pon_pieza(monta(ba, f'baranda{f}', X, 0, z + PI), t0 + 1.2, 0.7, 0.35); s.fuera.append((o, t0 + 0.92 + 1.7))
        # muros por hiladas y ventanas en los tres primeros pisos
        vm = bpy.data.materials['Vidrio maquina']
        for f in range(3):
            z, t0 = f * PI + 0.09, 2.15 + f * 0.95
            for k in range(3):
                x0, x1 = X + xs[k] + .22, X + xs[k + 1] - .22; w0, w1 = x0 + 1.0, x1 - 1.0; puerta = f == 0 and k == 1
                for h in range(6):
                    a, b = h * 0.415, (h + 1) * 0.415; hue = (0.83 <= a + .01 < 2.2) or puerta; cs = [(x0, w0, .38, .56, a, b), (w1, x1, .38, .56, a, b)] if hue else [(x0, x1, .38, .56, a, b)]; o = bloque('muro', cs, LA); o.location.z = z; s.pon_pieza(o, t0 + k * 0.10 + h * 0.085, 0.35, 0.3)
                vz = Pieza(); a, b = (0.02 if puerta else 0.83), 2.07; an = w1 - w0
                for u in (0, an / 2, an): vz.caja(NE, 0.06, b - a, 0.07, u, (a + b) / 2, 0, 0.004)
                for u in (a, b): vz.caja(NE, an, 0.06, 0.07, an / 2, u, 0, 0.004)
                vz.perfil(vm, [(0, a), (an, a), (an, b), (0, b)], 0.012, 0, 0); s.pon_pieza(monta(vz, 'ventana', w0, 0.46, z), t0 + 0.85 + k * 0.10, 0, 0.4, dy=-0.7)
            for h in range(6): o = bloque('lateral', [(X - 7.6, X - 7.42, y0, y1, h * .415, (h + 1) * .415) for y0, y1 in ((.52, 5.78), (6.22, 11.28))], LA); o.location.z = z; s.pon_pieza(o, t0 + 0.05 + h * 0.085, 0.35, 0.3)
    def mueve(s, t):
        for o, t0 in s.col: k = va(t, t0, t0 + 0.45); ve(o, k > 0.01); o.scale = (1, 1, max(k, .01))
        for o, x0, t0 in s.losas: k = va(t, t0, t0 + 0.5); ve(o, k > 0.01); o.scale.x = max(k, .01); o.location.x = x0 * (1 - o.scale.x)  # el concreto se vacía de un extremo al otro
        for o, t1 in s.fuera:
            if t > t1: ve(o, False)
        g = s.tops['C44']; g.rotation_mode = 'XYZ'; g.rotation_euler = (0, 0, pista([(0, 2.3), (6, 3.35)], t)[0])

class Metalicas(Toma):
    q = 5; ocultar = (24, 25, 26, 27, 28, 29, 30, 31, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58); tanv = 0.30; edificio = False
    cam = (((101.5, -20.5, 6.8), (121.4, 10.5, 4.3)), ((104.5, -23.0, 8.6), (121.4, 10.5, 4.4)))
    def prepara(s):
        for o in bpy.data.objects:
            if o.name.startswith('piston'): o.hide_render = True
        X, LZ, AL, FL, NP = 121.0, 9.2, 6.6, 2.7, 6; NA, GA = 'acero#cf5a1a', 'acero#b9bec2'; Y = [1 + 5 * k for k in range(NP)]; ar = lambda u, k=0: (-LZ + 2 * LZ * u, AL + 0.35 + math.sin(math.pi * u) * FL + k); s.cables = []
        for i, y in enumerate(Y):
            for sg in (-1, 1):
                p = Pieza(); [p.caja(NA, 0.022, AL + .1, 0.30, u, (AL + .1) / 2 + .14, 0, 0.003) for u in (-.17, .17)]; p.caja(NA, 0.34, AL + .1, 0.014, 0, (AL + .1) / 2 + .14, 0, 0); p.caja(NA, 0.62, 0.035, 0.56, 0, 0.13, 0, 0.004); p.caja(NA, 0.44, 0.03, 0.4, 0, AL + .2, 0, 0.003)
                for a in (-.23, .23):
                    for b in (-.2, .2): p.tubo(CR, (a, 0.1, b), (a, 0.24, b), 0.018, 8); p.tubo(CR, (a, 0.15, b), (a, 0.185, b), 0.034, 6)
                for u in (-1, 1): p.perfil(NA, [(u * .18, .15), (u * .30, .15), (u * .18, .42)], 0.016, 0, 0)
                s.pon_pieza(monta(p, 'columna', X + sg * LZ, y, 0), 0.05 + i * 0.13 + (0.06 if sg > 0 else 0), 3.2, 0.6)
            p = Pieza(); n = 18
            for j in range(n):
                a, b, c, d = ar(j / n), ar((j + 1) / n), ar(j / n, .85), ar((j + 1) / n, .85); q = lambda v: (v[0], v[1], 0)
                for w in (-.06, .06): p.tubo(NA, (*a, w), (*b, w), 0.04, 8); p.tubo(NA, (*c, w), (*d, w), 0.04, 8)
                p.tubo(NA, q(a), q(c), 0.03, 8); p.tubo(NA, q(a), q(d), 0.03, 8) if j >= n / 2 else p.tubo(NA, q(c), q(b), 0.03, 8)
            p.tubo(NA, (*ar(1), 0), (*ar(1, .85), 0), 0.04, 8); [p.caja(NA, 0.5, 0.05, 0.4, u * LZ, AL + .26, 0, 0.004) for u in (-1, 1)]; t0 = 0.75 + i * 0.36; o = monta(p, 'armadura', X, y, 0); s.pon_pieza(o, t0, 7.5, 1.0); c = Pieza(); [c.tubo(NE, (u * 4.6, ar(0.5 + u * .25, .85)[1], 0), (0, 14.5, 0), 0.018, 6) for u in (-1, 1)]; c.tubo(NE, (0, 14.5, 0), (0, 30, 0), 0.022, 6); c.caja(AM, 0.3, 0.5, 0.2, 0, 14.6, 0, 0.03); k = monta(c, 'cable', 0, 0, 0, o); s.cables.append((k, t0))
        for i in range(NP - 1):
            for j in range(0, 11): a = ar(j / 10, .94); p = Pieza(); p.caja(GA, 0.07, 0.17, 5, a[0], a[1], -2.5, 0.004); s.pon_pieza(monta(p, 'correa', X, Y[i], 0), 2.35 + i * 0.20 + abs(j - 5) * -0.03 + 0.15, 1.1, 0.4)
            if i in (0, 3): 
                p = Pieza(); [p.tubo(GA, (sg * LZ, a, -b), (sg * LZ, c, -d), 0.022, 8) for sg in (-1, 1) for a, b, c, d in ((.4, 0, AL, 5), (AL, 0, .4, 5))]; s.pon_pieza(monta(p, 'arriostre', X, Y[i], 0), 2.1 + i * .1, 0, 0.4, dx=0, dy=0)
        # cobertura: planchas onduladas que se posan de atrás hacia adelante
        mt = M('acero#d5d8da')
        for i in range(NP - 1):
            for m in range(5):
                n = 26; V, F, y0 = [], [], Y[i] + m * 1.0 - (0.5 if i == 0 and m == 0 else 0)
                for h, (u0, u1) in enumerate(((0.0, .5), (.5, 1.0))):
                    k0 = len(V); nh = 21
                    for a in range(n + 1):
                        u = u0 + (u1 - u0) * a / n; x, z = ar(u, 1.05); g = math.pi * FL * math.cos(math.pi * u) / (2 * LZ); L = math.hypot(1, g)
                        if a == 0 and h == 0: x -= .45; z -= .3
                        if a == n and h == 1: x += .45; z -= .3
                        for b in range(nh): w = 0.035 * (1 if (b // 2) % 2 else -1); V.append((x - g / L * w, y0 + 1.04 * b / (nh - 1), z + w / L))
                    F += [(k0 + a * nh + b, k0 + (a + 1) * nh + b, k0 + (a + 1) * nh + b + 1, k0 + a * nh + b + 1) for a in range(n) for b in range(nh - 1)]
                me = bpy.data.meshes.new('plancha'); me.from_pydata(V, [], F); me.shade_smooth(); me.set_sharp_from_angle(angle=.6); me.materials.append(mt); o = bpy.data.objects.new('plancha', me); o.location = (X, 0, 0); bpy.context.scene.collection.objects.link(o); q = (NP - 2 - i) * 5 + 4 - m; (s.pon_pieza(o, 3.35 + q * 0.082, 0.7, 0.4) if q < 21 else o.__setattr__('hide_render', True))
    def mueve(s, t):
        for k, t0 in s.cables: ve(k, t0 < t < t0 + 1.0)

class Viales(Toma):
    q = 6.99; ocultar = tuple(range(24, 32)) + tuple(range(45, 59)) + (63, 64, 66, 67); tanv = 0.30; edificio = False
    cam = (((130.5, -11.0, 7.6), (145.6, 13.5, -0.2)), ((132.8, -12.8, 8.6), (145.4, 15.0, -0.2)))
    def prepara(s):
        for o in bpy.data.objects:
            if o.name.startswith('piston'): o.hide_render = True
        X = 144.0; CO = 'concreto#faf6ee'; BL = 'acero#f2f1ec'
        bloque('sardineles', [(X + sg * 6.85 - .12, X + sg * 6.85 + .12, y, y + 0.99, -.4, .24) for sg in (-1, 1) for y in np.arange(0.5, 149, 1.0)], CO); bloque('veredas', [(X + sg * 7.85 - .87, X + sg * 7.85 + .87, y, y + 1.98, .02, .2) for sg in (-1, 1) for y in np.arange(0.5, 148, 2.0)], CO)
        AS = 'asfalto#ffffff'; bloque('base', [(X - 6.9, X + 6.9, 4.5, 150, -.21, -.06)], 'grava#c9b492'); bloque('carril', [(X - 6.7, X - .02, 7.0, 150, -.06, .05)], AS); s.nuevo = bloque('tendido', [(X + .02, X + 6.7, 0, 1, -.06, .05)], 'asfalto#7c7c80'); s.nuevo.location.y = 7.0
        s.pintura = []; izq = [(X - 6.45, X - 6.32, y, y + 1.99, .05, .056) for y in np.arange(7.5, 149, 2)]; bloque('linea', izq, BL).modifiers.clear()
        for i, y in enumerate(np.arange(8.0, 60, 4.2)): o = bloque('eje', [(X - .08, X + .08, y, y + 2.2, .05, .057)], 'acero#e8b21c'); o.modifiers.clear(); s.pintura.append((o, y + 2.2))
        for y in np.arange(7.5, 60, 1): o = bloque('borde', [(X + 6.32, X + 6.45, y, y + 1.0, .05, .057)], BL); o.modifiers.clear(); s.pintura.append((o, y + 1))
        # pavimentadora: tolva adelante, regla atrás. Avanza hacia el fondo
        p = Pieza(); AZ = AM
        for x in (-1.05, 1.05): 
            maq = [( -1.7, 0), (1.7, 0), (1.95, .3), (1.7, .66), (-1.7, .66), (-1.95, .3)]; V = [(x - .2, 0), (x + .2, 0)]; p.caja(GOMA, .42, .62, 3.6, x, .34, -.2, .12)
            for k in range(6): p.tubo(CR, (x - .23, .32, -1.6 + k * .56), (x + .23, .32, -1.6 + k * .56), .2, 20, .01)
        p.caja(AZ, 2.5, .95, 2.9, 0, 1.18, .35, .06); p.caja(OS, 2.1, .1, 2.3, 0, 1.70, .5, .02); p.caja(AZ, 2.3, .55, .5, 0, 1.95, -.55, .05); p.caja(NE, 1.7, .1, .34, 0, 2.28, -.45, .02)
        for x in (-.62, .62): p.caja(NE, .48, .12, .48, x, 1.98, .55, .04); p.caja(NE, .48, .55, .1, x, 2.28, .82, .04); p.caja(OS, .1, .3, .1, x, 1.85, .55, .01)
        for x in (-1.12, 1.12):
            for z in (-.35, 1.35): p.tubo(OS, (x, 1.7, z), (x, 3.55, z), .035, 12)
        p.caja(AZ, 2.75, .10, 2.3, 0, 3.6, .5, .05); p.tubo(NE, (.8, 1.7, -.9), (.8, 3.0, -.9), .055, 16)
        p.caja(OS, 2.6, .12, 1.7, 0, .62, -2.35, .02); [p.perfil(AZ, [(x * 1.25, .62), (x * 1.62, 1.35), (x * 1.56, 1.38), (x * 1.18, .66)], 1.75, -2.35, .01) for x in (-1, 1)]; p.caja(AZ, 2.6, .7, .07, 0, .98, -1.45, .01); [p.tubo(OS, (x, .42, -3.3), (x, .42, -3.2), .1, 16) for x in (-.7, .7)]
        for x in (-1.3, 1.3): p.caja(AZ, .13, .22, 3.3, x, .62, .95, .02)
        p.caja(OS, 6.5, .30, .75, 0, .26, 2.55, .03); p.caja(AZ, 6.5, .30, .5, 0, .52, 2.42, .04); p.caja(NE, 6.5, .04, .42, 0, .62, 2.98, .01); [p.tubo(OS, (x, .6, 2.95), (x, 1.5, 2.95), .018, 8) for x in np.arange(-3, 3.1, 1)]; p.tubo(OS, (-3, 1.5, 2.95), (3, 1.5, 2.95), .018, 8); p.tubo(OS, (-3.0, .42, 2.0), (3.0, .42, 2.0), .17, 20)
        s.pav = monta(p, 'pavimentadora', X + 3.36, 10, -.05); me = bpy.data.meshes['roca1'].copy(); me.materials.clear(); me.materials.append(M('asfalto#55555a')); rg = s.rg
        for i in range(120): o = bpy.data.objects.new('mezcla', me); o.parent = s.pav; k = rg.uniform(.25, .7); o.scale = (k, k, k); o.location = (rg.uniform(-1.1, 1.1), 2.35 + rg.uniform(-.75, .75), .85 + rg.uniform(-.1, .35) * (1 - abs(o.location.x))); o.rotation_euler = (rg.uniform(0, 6), rg.uniform(0, 6), 0); bpy.context.scene.collection.objects.link(o)
        s.rod = s.tops['C68']; ve(s.rod, True); s.ta = []
        s.polvo = Polvo([(X + 3.4 + rg.uniform(-3, 3), 0, 0, rg.uniform(-.5, 5.6), rg.uniform(1.2, 2.2), rg.uniform(1.2, 2.4), rg.uniform(-.2, .5), rg.uniform(-.2, .2), rg.uniform(.35, .8), rg.uniform(.04, .10)) for _ in range(34)])
        # el vapor nace donde está la regla en ese momento
        s.polvo.L = [(o, (f[0], s.av(f[3]) + rg.uniform(-.8, .1), .3, *f[3:])) for o, f in s.polvo.L]
    av = staticmethod(lambda t: 14.6 + 13.5 * obra.suave(t, -1.6, 7.6) - 13.5 * obra.suave(0, -1.6, 7.6))
    def mueve(s, t):
        y = s.av(t); s.pav.location.y = y + 2.9; s.nuevo.scale.y = y - 7.0 + .1; r = pista([(0, 9.8), (1.3, 9.3), (3.0, 12.4), (4.3, 10.2), (6, 14.2)], t)[0]; s.rod.location = (144 + 1.7, r + 0.2, .05)
        for o, f in s.pintura: k = acota((mez(6, 21, va(t, 1.2, 6.6)) - f + 2.2) / 2.2); ve(o, k > .02); 
GOMA = 'acero#1c1c1c'
TOMAS = [Topografia, Demolicion, Tierras, Taludes, Edificaciones, Metalicas, Viales]
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; i, w, h, mu = (int(x) for x in a[:4]); car = a[4] if os.path.isabs(a[4]) else os.path.join(AQUI, a[4]); os.makedirs(car, exist_ok=True); n = int(SEG * FPS); L = [int(x) for x in a[5:]] if a[5] not in ('todo', 'mitad') else list(range(0, n, 2)) + [n - 1] if a[5] == 'mitad' else [k for p in (8, 4, 2, 1) for k in range(0, n, p) if p == 8 or k % (p * 2)]
    sc = bpy.context.scene; r = sc.render; r.engine = 'BLENDER_EEVEE_NEXT'; ev = sc.eevee; ev.taa_render_samples = mu; ev.use_raytracing = True; ev.use_shadows = True; ev.shadow_ray_count = 1; ev.shadow_step_count = 6; ev.ray_tracing_options.resolution_scale = '4'; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.use_persistent_data = True; sc.view_settings.view_transform = 'AgX'; r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 95
    for m in bpy.data.materials:
        if m.use_nodes and m.node_tree.nodes.get('corte'): m['obra'] = 'C'
    s = None
    for k in L:
        f = os.path.join(car, f'{i}-{k:04d}.jpg')
        if os.path.exists(f): continue
        s = s or TOMAS[i - 1](); t = time.time(); s.pon(k / FPS); r.filepath = f; bpy.ops.render.render(write_still=True); print('CUADRO', i, k, round(time.time() - t, 1), 's', flush=True)
