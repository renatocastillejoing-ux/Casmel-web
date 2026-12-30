"""CASMEL: arma la obra completa en Blender y la renderiza con Cycles.
Uso: blender -b --factory-startup -P obra.py -- armar                 (deja obra.blend)
     blender -b obra.blend -P obra.py -- render <ancho> <alto> <muestras> <carpeta> <cuadros...>
Un cuadro se nombra i<segundo> (el edificio se construye), v<0..1> (la cámara se aleja), c<0..8> (los siete oficios).
Medidas en metros. En Blender y = -z de la versión web."""
import bpy, json, math, os, sys, random, time
import numpy as np
from mathutils import Vector, Matrix
AQUI = os.path.dirname(os.path.abspath(__file__)); DATOS = os.path.join(AQUI, 'datos'); sys.path.insert(0, AQUI)
import maquinas
EDIF = (-3.0, 400.0)                      # dónde se planta el edificio
MOV = json.load(open(os.path.join(DATOS, 'movimientos.json')))
SOLO_DIA = True                           # la portada no anochece (False: termina de noche con las ventanas encendidas)
REFLEJO, BRILLO = float(os.environ.get('REFLEJO', 0.30)), float(os.environ.get('BRILLO', 0.75))   # vidrio de día: parte reflejada de frente y luz del cielo reflejado
acota = lambda x: max(0.0, min(1.0, x))
def paso(a, b, x): u = np.clip((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u)
def suave(t, a, b): u = acota((t - a) / (b - a)); return u ** 3 * (u * (u * 6 - 15) + 10)
mez = lambda a, b, t: a + (b - a) * t

# ---------- ruido
def _h(i, j, s): n = np.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return n - np.floor(n)
def ruido(x, y, s=0):
    i, j = np.floor(x), np.floor(y); f, g = x - i, y - j; a = f ** 3 * (f * (f * 6 - 15) + 10); b = g ** 3 * (g * (g * 6 - 15) + 10)
    return (_h(i, j, s) * (1 - a) + _h(i + 1, j, s) * a) * (1 - b) + (_h(i, j + 1, s) * (1 - a) + _h(i + 1, j + 1, s) * a) * b
def fbm(x, y, o=5, s=0):
    r, a = 0, 0.5
    for k in range(o): r = r + a * ruido(x, y, s + k); x, y, a = x * 2.03 + 7.1, y * 2.03 + 3.3, a * 0.5
    return r

# ---------- terreno (d = profundidad detrás del corte)
PIE, ALTURA, TALUD, BASE = 68.6, 9.2, 2.9, -70.0
def original(x, d):
    z = -d
    loma = 2.7 * np.exp(-((x + 4) ** 2 / 70 + (z + 9) ** 2 / 80)) + 1.5 * np.exp(-((x - 7) ** 2 / 26 + (z + 17) ** 2 / 60)) + 0.9 * np.exp(-((x + 12) ** 2 / 20 + (z + 1) ** 2 / 40))
    cerro = 9.4 * paso(61, 72.5, x + np.sin(z * 0.22) * 0.9) * (1 - paso(75.5, 86, x)) * (1 - paso(44, 88, d + 6 * ruido(x * 0.1, d * 0.1, 3)))
    calma = (1 - paso(84, 88, x)) * (1 - paso(30, 60, d))
    lejos = paso(60, 110, d) * (1 - paso(150, 190, d)) * (fbm(x * 0.02, d * 0.02, 3, 4) - 0.45) * 5
    return loma + cerro + 0.10 * np.sin(x * 0.7 + z * 0.3) * np.cos(z * 0.5) * calma + lejos
def altura(x, d, e3, e4, e7):
    z = -d; o = original(x, d); h = o.copy()
    b = np.minimum(np.minimum(x - 38.4, 58.6 - x), z + 21.5) + 0.35 * (fbm(x * 0.5, d * 0.5, 3, 9) - 0.45)
    f = np.interp(b, [0, 1.1, 2.9, 4.0], [0, 2.5, 2.5, 5.0]); m = (x > 37) & (x < 60) & (z > -23)
    h = np.where(m, np.maximum(o - f, o - 5 * e3 - 0.12 * np.sin(x * 2.1 + z * 1.3) * e3), h)
    c = np.minimum(o, np.where(x < PIE, 0, (x - PIE) / TALUD * ALTURA)); h = np.where((x > 59) & (x < 77) & (d < 44), h + (c - h) * e4, h)
    return np.where((x > 135.2) & (x < 152.8) & (d < 170), h + (-1.05 - h) * e7, h)
def rejilla(nombre, X, D, H, mat):
    ny, nx = X.shape; me = bpy.data.meshes.new(nombre); co = np.stack([X, D, H], -1).reshape(-1, 3)
    k = np.arange(nx * ny).reshape(ny, nx); q = np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 4)
    me.from_pydata(co.tolist(), [], q.tolist()); me.shade_smooth(); me.materials.append(mat); o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o); return o

# ---------- materiales
class N:
    """Atajo para escribir nodos."""
    def __init__(s, mat): mat.use_nodes = True; s.t = mat.node_tree; s.t.nodes.clear()
    def __call__(s, tipo, ent=None, **p):
        n = s.t.nodes.new('ShaderNode' + tipo)
        for k, v in p.items(): setattr(n, k, v)
        for k, v in (ent or {}).items():
            e = n.inputs[k]
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, e)
            elif isinstance(v, bpy.types.Node): s.t.links.new(v.outputs[0], e)
            else: e.default_value = v
        return n
    def m(s, op, a, b=0.0, c=0.0, clamp=False): return s('Math', {0: a, 1: b, 2: c}, operation=op, use_clamp=clamp).outputs[0]
    def rampa(s, f, *pts):
        n = s('ValToRGB', {0: f}); e = n.color_ramp.elements
        while len(e) < len(pts): e.new(0.5)
        for q, (p, c) in zip(e, pts): q.position = p; q.color = (*c, 1) if len(c) == 3 else c
        return n.outputs[0]
    def ru(s, v, esc, det=6, rug=0.55, dist=0): return s('TexNoise', {'Vector': v, 'Scale': esc, 'Detail': det, 'Roughness': rug, 'Distortion': dist}).outputs[0]
    def mix(s, f, a, b, modo='MIX'):
        n = s('Mix', data_type='RGBA', blend_type=modo); 
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v if i == 0 else (*v, 1) if len(v) == 3 else v
        return n.outputs[2]
G3 = lambda c: (c, c, c)
def lineal(h): return tuple(((c / 255) / 12.92 if c / 255 <= 0.04045 else ((c / 255 + 0.055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) for i in (0, 2, 4)))
def grupo_bruma():
    g = bpy.data.node_groups.new('Bruma', 'ShaderNodeTree'); g.interface.new_socket('S', in_out='INPUT', socket_type='NodeSocketShader'); g.interface.new_socket('S', in_out='OUTPUT', socket_type='NodeSocketShader')
    n = N.__new__(N); n.t = g; i = g.nodes.new('NodeGroupInput'); o = g.nodes.new('NodeGroupOutput')
    d = n('CameraData').outputs['View Distance']; k = n('Value'); k.name = 'densidad'; k.outputs[0].default_value = 0.0007
    f = n.m('SUBTRACT', 1, n.m('EXPONENT', n.m('MULTIPLY', n.m('SUBTRACT', d, 40), n.m('MULTIPLY', k.outputs[0], -1)))); f = n.m('MULTIPLY', n.m('MAXIMUM', f, 0), n('LightPath').outputs['Is Camera Ray'])
    e = n('Emission'); e.name = 'color'; e.inputs[0].default_value = (0.5, 0.6, 0.7, 1)
    x = n('MixShader', {0: f, 1: i.outputs[0], 2: e}); g.links.new(x.outputs[0], o.inputs[0]); return g
def crea(nombre):
    """nombre = receta#color|corte. Devuelve el material de Cycles."""
    base, _, resto = nombre.partition('#'); col, _, corte = resto.partition('|'); base = base.split('|')[0]
    if '|' in nombre and not corte: corte = nombre.split('|')[1].split('#')[0]
    c = lineal(col[:6]) if len(col) >= 6 else (1, 1, 1)
    mat = bpy.data.materials.new('M ' + nombre); n = N(mat); geo = n('NewGeometry'); pos = geo.outputs['Position']; uv = n('UVMap').outputs[0]
    rug, metal, bump, alt, extra = 0.8, 0.0, None, 0.01, {}
    if base == 'concreto':
        a, b = n.ru(pos, 0.55, 8), n.ru(pos, 14, 6); v = n('TexVoronoi', {'Vector': pos, 'Scale': 16.0}).outputs[0]; poro = n.m('LESS_THAN', v, 0.10)
        o = n.rampa(a, (0.3, (0.23, 0.222, 0.208)), (0.55, (0.35, 0.34, 0.322)), (0.75, (0.45, 0.44, 0.42))); o = n.mix(0.35, o, n.rampa(b, (0.3, G3(0.2)), (0.7, G3(0.55)))); o = n.mix(n.m('MULTIPLY', poro, 0.45), o, G3(0.08)); o = n.mix(1.0, o, c, 'MULTIPLY')
        s = n('SeparateXYZ', {0: pos}).outputs[2]; veta = n.m('LESS_THAN', n.m('ABSOLUTE', n.m('SUBTRACT', n.m('FRACT', n.m('DIVIDE', s, 1.55)), 0.5)), 0.006); o = n.mix(n.m('MULTIPLY', veta, 0.5), o, G3(0.1))
        rug = n.m('MULTIPLY_ADD', a, 0.3, 0.6); bump = n.m('SUBTRACT', n.m('MULTIPLY_ADD', b, 0.5, n.m('MULTIPLY', a, 0.5)), n.m('ADD', poro, veta)); alt = 0.012
    elif base == 'panel':
        s = n('SeparateXYZ', {0: uv}); fx, fy = n.m('FRACT', n.m('DIVIDE', s.outputs[0], 1.5)), n.m('FRACT', n.m('DIVIDE', s.outputs[1], 3.1))
        bx, by = n.m('MULTIPLY', n.m('SUBTRACT', 0.5, n.m('ABSOLUTE', n.m('SUBTRACT', fx, 0.5))), 1.5), n.m('MULTIPLY', n.m('SUBTRACT', 0.5, n.m('ABSOLUTE', n.m('SUBTRACT', fy, 0.5))), 3.1)
        j = n.m('LESS_THAN', n.m('MINIMUM', bx, by), 0.011); idp = n('CombineXYZ', {0: n.m('FLOOR', n.m('DIVIDE', s.outputs[0], 1.5)), 1: n.m('FLOOR', n.m('DIVIDE', s.outputs[1], 3.1))}); w = n('TexWhiteNoise', {'Vector': idp}).outputs[0]
        a = n.ru(pos, 0.5, 8); ch = n.ru(n('VectorMath', {0: pos, 1: (3.0, 3.0, 0.12)}, operation='MULTIPLY').outputs[0], 1.2, 6)
        o = n.rampa(a, (0.3, (0.60, 0.585, 0.55)), (0.7, (0.70, 0.685, 0.65))); o = n.mix(n.m('MULTIPLY', w, 0.16), o, G3(0.42)); o = n.mix(n.m('MULTIPLY', n.m('SUBTRACT', ch, 0.42, clamp=True), 0.7), o, (0.33, 0.31, 0.28)); o = n.mix(j, o, G3(0.03))
        rug = 0.62; bump = n.m('SUBTRACT', n.m('MULTIPLY', n.ru(pos, 9, 5), 0.12), j); alt = 0.02
    elif base == 'ladrillo':
        t = n('TexBrick', {'Vector': uv, 'Color1': (0.36, 0.115, 0.058, 1), 'Color2': (0.22, 0.066, 0.036, 1), 'Mortar': (0.33, 0.31, 0.28, 1), 'Scale': 1.0, 'Mortar Size': 0.008, 'Mortar Smooth': 0.2, 'Brick Width': 0.24, 'Row Height': 0.105})
        o = n.mix(n.m('MULTIPLY', n.ru(pos, 2.2, 8), 0.5), t.outputs[0], (0.34, 0.23, 0.17)); bump = n.m('SUBTRACT', n.m('MULTIPLY', n.ru(pos, 30, 4), 0.3), t.outputs[1]); alt = 0.014; rug = 0.9
    elif base in ('tierra', 'suelo'):
        a, b, q = n.ru(pos, 0.09, 8), n.ru(pos, 1.6, 10, 0.68), n.ru(pos, 11, 8, 0.7)
        o = n.rampa(a, (0.32, (0.150, 0.100, 0.062)), (0.5, (0.235, 0.168, 0.110)), (0.68, (0.315, 0.240, 0.165))); o = n.mix(0.55, o, n.rampa(b, (0.3, (0.095, 0.062, 0.038)), (0.7, (0.37, 0.29, 0.205)))); v = n('TexVoronoi', {'Vector': pos, 'Scale': 5.5}); pie = n.m('MULTIPLY', n.m('LESS_THAN', v.outputs[0], 0.24), n.m('GREATER_THAN', n('SeparateColor', {0: v.outputs[1]}).outputs[0], 0.78)); o = n.mix(n.m('MULTIPLY', pie, 0.8), o, (0.36, 0.33, 0.29))
        if base == 'suelo':
            y = n('SeparateXYZ', {0: pos}).outputs[1]; ver = n.m('MULTIPLY', n.m('MULTIPLY', n.m('SUBTRACT', n.ru(pos, 0.05, 6), 0.44, clamp=True), 5, clamp=True), n.m('DIVIDE', n.m('SUBTRACT', y, 26), 40, clamp=True), clamp=True); o = n.mix(n.m('MULTIPLY', ver, 0.75), o, n.rampa(q, (0.3, (0.060, 0.070, 0.026)), (0.7, (0.19, 0.18, 0.080))))
        else: o = n.mix(0.5, o, n.mix(1.0, o, c, 'MULTIPLY'))
        bump = n.m('ADD', n.m('MULTIPLY_ADD', b, 0.7, n.m('MULTIPLY', q, 0.35)), n.m('MULTIPLY', pie, 0.3)); alt = 0.16; rug = 0.95
    elif base == 'cara':
        prof = n('Attribute', attribute_name='prof').outputs['Fac']; w = n.m('ADD', prof, n.m('MULTIPLY', n.m('SUBTRACT', n.ru(pos, 0.16, 6), 0.5), 1.5)); est = n.m('DIVIDE', w, 14.0)
        o = n.rampa(est, (0.0, (0.050, 0.034, 0.022)), (0.045, (0.065, 0.044, 0.028)), (0.062, (0.265, 0.140, 0.072)), (0.26, (0.225, 0.122, 0.066)), (0.285, (0.42, 0.315, 0.195)), (0.44, (0.36, 0.265, 0.165)), (0.47, (0.20, 0.168, 0.132)), (1.0, (0.12, 0.102, 0.085)))
        fr = n.m('SINE', n.m('MULTIPLY', w, 16)); are = n.m('MULTIPLY', n.m('GREATER_THAN', est, 0.27), n.m('LESS_THAN', est, 0.46)); o = n.mix(n.m('MULTIPLY', n.m('MULTIPLY_ADD', fr, 0.25, 0.25), are), o, (0.24, 0.155, 0.085))
        o = n.mix(0.5, o, n.mix(1.0, o, n.rampa(n.ru(pos, 2.4, 10, 0.7), (0.3, G3(0.45)), (0.72, G3(1.5))), 'MULTIPLY'))
        dis = n('VectorMath', {0: pos, 1: n('TexNoise', {'Vector': pos, 'Scale': 1.5}).outputs[1]}, operation='ADD').outputs[0]
        pie = 0.0
        for esc, umb, r in ((1.6, 0.86, 0.22), (4.5, 0.80, 0.27)):
            v = n('TexVoronoi', {'Vector': dis, 'Scale': esc, 'Randomness': 0.9}); az = n('SeparateColor', {0: v.outputs[1]}); hondo = n.m('MULTIPLY', n.m('SUBTRACT', est, 0.44, clamp=True), 5, clamp=True); p = n.m('MULTIPLY', n.m('LESS_THAN', v.outputs[0], n.m('MULTIPLY_ADD', az.outputs[1], 0.16, r)), n.m('GREATER_THAN', n.m('ADD', az.outputs[0], n.m('MULTIPLY', hondo, 0.45)), umb + 0.08)); o = n.mix(n.m('MULTIPLY', p, 0.9), o, n.rampa(az.outputs[2], (0, (0.16, 0.145, 0.13)), (1, (0.40, 0.37, 0.33)))); pie = n.m('MAXIMUM', pie, p)
        bump = n.m('ADD', n.m('MULTIPLY_ADD', n.ru(pos, 1.4, 10, 0.7), 0.9, n.m('MULTIPLY', n.ru(pos, 9, 6), 0.25)), n.m('MULTIPLY', pie, 0.45)); alt = 0.22; rug = 0.95
    elif base == 'grava':
        v = n('TexVoronoi', {'Vector': pos, 'Scale': 13.0}); w = n('SeparateColor', {0: v.outputs[1]}); o = n.rampa(w.outputs[0], (0, (0.16, 0.15, 0.135)), (0.5, (0.32, 0.305, 0.28)), (1, (0.50, 0.48, 0.45))); o = n.mix(n.m('MULTIPLY', v.outputs[0], 1.1, clamp=True), o, G3(0.05)); o = n.mix(1.0, o, c, 'MULTIPLY'); bump = n.m('SUBTRACT', 1, v.outputs[0]); alt = 0.07; rug = 0.9
    elif base == 'asfalto':
        v = n('TexVoronoi', {'Vector': pos, 'Scale': 60.0}); w = n('SeparateColor', {0: v.outputs[1]}); a = n.ru(pos, 0.7, 7); o = n.rampa(w.outputs[0], (0, G3(0.022)), (0.8, G3(0.045)), (1, G3(0.13))); o = n.mix(n.m('MULTIPLY', a, 0.45), o, G3(0.075)); bump = n.m('SUBTRACT', 1, v.outputs[0]); alt = 0.008; rug = 0.82
    elif base == 'proyectado':
        a, b = n.ru(pos, 0.7, 8), n.ru(pos, 5, 10, 0.72); o = n.rampa(a, (0.3, (0.27, 0.262, 0.245)), (0.7, (0.44, 0.43, 0.405))); bump = b; alt = 0.10; rug = 0.95
    elif base == 'barrio':
        s = n('SeparateXYZ', {0: uv}); x, y = n.m('DIVIDE', s.outputs[0], 3.2), n.m('DIVIDE', s.outputs[1], 3.0); idp = n('CombineXYZ', {0: n.m('FLOOR', x), 1: n.m('FLOOR', y)}); w = n('TexWhiteNoise', {'Vector': idp}).outputs[0]; cara = n.m('LESS_THAN', n.m('ABSOLUTE', n('SeparateXYZ', {0: geo.outputs['Normal']}).outputs[2]), 0.5)
        ve = n.m('MULTIPLY', n.m('MULTIPLY', n.m('LESS_THAN', n.m('ABSOLUTE', n.m('SUBTRACT', n.m('FRACT', x), 0.5)), 0.23), n.m('LESS_THAN', n.m('ABSOLUTE', n.m('SUBTRACT', n.m('FRACT', y), 0.52)), 0.23)), n.m('MULTIPLY', cara, n.m('GREATER_THAN', w, 0.14)))
        o = n.mix(1.0, n.rampa(n.ru(pos, 0.4, 8), (0.3, G3(0.42)), (0.7, G3(0.68))), n('VertexColor', layer_name='').outputs[0], 'MULTIPLY'); o = n.mix(ve, o, (0.018, 0.024, 0.030)); rug = n.m('MULTIPLY_ADD', ve, -0.75, 0.88); bump = n.m('SUBTRACT', 0, ve); alt = 0.12
        lu = n('Value'); lu.name = 'luzB'; extra = {'Emission Color': (1, 0.72, 0.42, 1), 'Emission Strength': n.m('MULTIPLY', n.m('MULTIPLY', ve, n.m('GREATER_THAN', w, 0.90)), lu.outputs[0])}
    elif base == 'losas':
        t = n('TexBrick', {'Vector': pos, 'Color1': (0.27, 0.262, 0.25, 1), 'Color2': (0.20, 0.195, 0.187, 1), 'Mortar': (0.055, 0.052, 0.048, 1), 'Scale': 1.0, 'Mortar Size': 0.008, 'Brick Width': 1.5, 'Row Height': 0.75}); a = n.ru(pos, 0.10, 6); hum = n.m('MULTIPLY', n.m('SUBTRACT', a, 0.47, clamp=True), 9, clamp=True); hu = n('Value'); hu.name = 'humedo'; hum = n.m('MULTIPLY', hum, hu.outputs[0])
        o = n.mix(n.m('MULTIPLY', n.ru(pos, 22, 6), 0.4), t.outputs[0], G3(0.12)); o = n.mix(n.m('MULTIPLY', hum, 0.6), o, G3(0.05)); rug = n.m('MULTIPLY_ADD', hum, -0.42, 0.52); bump = n.m('MULTIPLY', t.outputs[1], n.m('SUBTRACT', -1, 0)); alt = 0.006
    elif base == 'hoja':
        w = n('ObjectInfo').outputs['Random']; a = n('Attribute', attribute_name='tono').outputs['Fac']; o = n.rampa(a, (0, (0.045, 0.072, 0.022)), (0.6, (0.095, 0.135, 0.040)), (1, (0.19, 0.21, 0.070))); rug = 0.5; extra = {'Subsurface Weight': 0.0}
    elif base == 'pasto':
        a = n('Attribute', attribute_name='tono').outputs['Fac']; o = n.rampa(a, (0, (0.075, 0.078, 0.030)), (1, (0.33, 0.27, 0.13))); rug = 0.8
    elif base == 'corteza': o = n.rampa(n.ru(pos, 6, 8), (0.3, (0.05, 0.036, 0.026)), (0.7, (0.17, 0.13, 0.10))); bump = n.ru(pos, 14, 8); alt = 0.03
    elif base == 'roca': o = n.rampa(n.ru(pos, 3, 8), (0.3, (0.13, 0.105, 0.08)), (0.7, (0.34, 0.29, 0.23))); bump = n.ru(pos, 12, 8); alt = 0.03; rug = 0.95
    elif base == 'interior': o = n.mix(0.0, c, c); rug = 0.7
    elif base == 'lampara':
        lu = n('Value'); lu.name = 'luz'; o = n.mix(0.0, G3(0.8), G3(0.8)); extra = {'Emission Color': (1, 0.80, 0.58, 1), 'Emission Strength': n.m('MULTIPLY', lu.outputs[0], n('ObjectInfo').outputs['Color'])}
    elif base == 'curvas': o = n.mix(0.0, G3(0.9), G3(0.9)); extra = {'Emission Color': (1, 1, 1, 1), 'Emission Strength': 0.35}
    elif base == 'visual': o = n.mix(0.0, (0.9, 0.2, 0.02), (0.9, 0.2, 0.02)); extra = {'Emission Color': (1, 0.18, 0.01, 1), 'Emission Strength': 1.6}
    else:  # acero pintado, metal, goma, vidrio
        claro = sum(c) / 3; a = n.ru(pos, 1.3, 8); suc = n.ru(pos, 7, 8, 0.7); ao = n('AmbientOcclusion', {'Distance': 0.35}, samples=4).outputs[1]
        o = n.mix(0.0, c, c); o = n.mix(n.m('MULTIPLY', n.m('SUBTRACT', suc, 0.5, clamp=True), 1.1), o, (0.20, 0.155, 0.11)); o = n.mix(n.m('MULTIPLY', n.m('SUBTRACT', 1, ao), 0.55), o, (0.06, 0.047, 0.035)); rug = n.m('MULTIPLY_ADD', a, 0.4, 0.22); bump = suc; alt = 0.0015
        h = col[:6]
        if h in ('3b3e43', '34373c', '2e3135', 'b9bec2', 'd5d8da', '9a9892'): metal = 0.85; rug = n.m('MULTIPLY_ADD', a, 0.35, 0.18)
        if h == '1b2429': rug = 0.05; metal = 0.0; bump = None; o = n.mix(0.0, (0.012, 0.016, 0.018), G3(0)); extra = {'Specular IOR Level': 0.9}
        if h == '1c1c1c' or h == '2b2d30': rug = 0.7
        if h in ('f6f3ee',): o = n.mix(0.0, G3(0.82), G3(0.8)); rug = 0.38; lu = n('Value'); lu.name = 'luzN'; extra = {'Emission Color': (1, 0.93, 0.84, 1), 'Emission Strength': lu.outputs[0]}; 
        if h in ('8a5a34', 'a9793f'): o = n.mix(n.ru(n('VectorMath', {0: pos, 1: (6, 0.7, 6)}, operation='MULTIPLY').outputs[0], 2, 6), (0.34, 0.185, 0.085), (0.17, 0.085, 0.04)); rug = 0.5
    ent = {'Base Color': o, 'Roughness': rug, 'Metallic': metal, **extra}
    if bump is not None: ent['Normal'] = n('Bump', {'Height': bump, 'Distance': alt, 'Strength': 0.9})
    sh = n('BsdfPrincipled', ent).outputs[0]
    if base in ('hoja', 'pasto'): sh = n('MixShader', {0: 0.35, 1: sh, 2: n('BsdfTranslucent', {0: o})}).outputs[0]
    br = n('Group', node_tree=bpy.data.node_groups['Bruma']); n.t.links.new(sh, br.inputs[0]); sh = br.outputs[0]
    if corte:
        k = corte[0]; va = n('Value'); va.name = 'corte'; va.label = k; s = n('SeparateXYZ', {0: pos}); z = s.outputs[2]
        if k == 'V': f = n.m('LESS_THAN', s.outputs[1], n.m('MULTIPLY', va.outputs[0], -1))
        elif k == 'T': f = n.m('LESS_THAN', n.m('ADD', z, n.m('MULTIPLY', n.ru(pos, 0.9, 5), 1.2)), va.outputs[0])
        elif k == 'C': f = n.m('GREATER_THAN', s.outputs[0], va.outputs[0])
        else:
            lim = va.outputs[0]
            if corte.endswith('r'): lim = n.m('ADD', lim, n.m('MULTIPLY', n.m('SUBTRACT', n.ru(pos, 0.75, 5, 0.7), 0.5), 5.0))
            f = n.m('GREATER_THAN', z, lim)
        sh = n('MixShader', {0: f, 1: sh, 2: n('BsdfTransparent')}).outputs[0]
    n('OutputMaterial', {'Surface': sh}); return mat
_MAT = {}
def M(nombre):
    if nombre not in _MAT: _MAT[nombre] = crea(nombre)
    return _MAT[nombre]

# ---------- piezas auxiliares
def caja(nombre, cs, mat, padre=None, col=None):
    """cs: lista de (ancho x, alto z, fondo y, cx, cy(web y), cz(web z))"""
    V, F = [], []
    for w, h, d, x, y, z in cs:
        k = len(V); V += [(x + sx * w / 2, -z + sy * d / 2, y + sz * h / 2) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        F += [tuple(k + i for i in q) for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
    me = bpy.data.meshes.new(nombre); me.from_pydata(V, [], F); me.materials.append(mat); o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o)
    if padre: o.parent = padre
    if col is not None: o.color = (col, col, col, 1)
    return o
def dispersa(nombre, mallas, sitios):
    """Copias enlazadas: sitios = (x, y, z, escala, giro)"""
    c = bpy.data.collections.new(nombre); bpy.context.scene.collection.children.link(c)
    for i, (x, y, z, e, g) in enumerate(sitios):
        o = bpy.data.objects.new(nombre, mallas[i % len(mallas)]); o.location = (x, y, z); o.scale = (e, e, e) if np.isscalar(e) else e; o.rotation_euler = (0, 0, g) if np.isscalar(g) else g; c.objects.link(o)
    return c
def hace_arbol(sem, alto=8.0, hojas=30000):
    rg = random.Random(sem); V, F, P = [], [], []
    def tubo(a, b, r1, r2, n=7):
        d = (b - a).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); k = len(V)
        for c, r in ((a, r1), (b, r2)): V.extend([c + (u * math.cos(t) + w * math.sin(t)) * r for t in (2 * math.pi * i / n for i in range(n))])
        F.extend([(k + i, k + (i + 1) % n, k + n + (i + 1) % n, k + n + i) for i in range(n)])
    def crece(o, d, l, r, n):
        m = o + d * l * 0.5 + Vector((rg.uniform(-1, 1), rg.uniform(-1, 1), 0)) * l * 0.05; f = o + d * l; tubo(o, m, r, r * 0.84); tubo(m, f, r * 0.84, r * 0.68)
        if n < 3: P.append((f, l)); P.append((o.lerp(f, 0.6), l))
        if not n: return
        k = 4 if n > 3 else 3
        for i in range(k):
            a = i / k * 6.283 + rg.uniform(0, 1.5); b = rg.uniform(0.38, 0.85); e = (d * math.cos(b) + Vector((math.cos(a), math.sin(a), rg.uniform(0, 0.25))) * math.sin(b)).normalized(); crece(f, e, l * rg.uniform(0.6, 0.82), r * 0.6, n - 1)
    crece(Vector((0, 0, -0.2)), Vector((rg.uniform(-.05, .05), rg.uniform(-.05, .05), 1)).normalized(), alto * 0.30, alto * 0.021, 4)
    nt = len(F); tono = []
    for i in range(hojas):
        p, l = rg.choice(P); q = Vector((rg.gauss(0, 1), rg.gauss(0, 1), rg.gauss(0, 0.7))) * 0.40; c = p + q; t = rg.uniform(0.038, 0.072) * alto / 8; u = Vector((rg.uniform(-1, 1), rg.uniform(-1, 1), rg.uniform(-0.6, 0.6))).normalized(); w = u.cross(Vector((rg.uniform(-.6, .6), rg.uniform(-.6, .6), 1))).normalized(); k = len(V)
        V.extend([c - u * t, c + w * t * 0.42, c + u * t, c - w * t * 0.42]); F.append((k, k + 1, k + 2, k + 3)); tono.append(rg.random() * 0.7 + 0.3 * acota((c.z / alto - 0.4) * 2))
    me = bpy.data.meshes.new(f'arbol{sem}'); me.from_pydata([tuple(p) for p in V], [], F); me.materials.append(M('corteza#ffffff')); me.materials.append(M('hoja#ffffff')); me.polygons.foreach_set('material_index', [0] * nt + [1] * hojas); at = me.attributes.new('tono', 'FLOAT', 'FACE'); at.data.foreach_set('value', [0.0] * nt + tono); return me
def hace_mata(sem, n=46, alto=0.5, ancho=0.22):
    rg = random.Random(sem); V, F, T = [], [], []
    for i in range(n):
        a = rg.uniform(0, 6.283); r = rg.random() ** 0.5 * ancho; b = Vector((math.cos(a) * r, math.sin(a) * r, -0.02)); inc = Vector((math.cos(a), math.sin(a), 0)) * rg.uniform(0.05, 0.5) * alto; h = alto * rg.uniform(0.4, 1); w = Vector((-math.sin(a), math.cos(a), 0)) * 0.006; k = len(V)
        V.extend([b - w, b + w, b + inc * 0.35 + Vector((0, 0, h * 0.6)) + w * 0.8, b + inc * 0.35 + Vector((0, 0, h * 0.6)) - w * 0.8, b + inc + Vector((0, 0, h))]); F.extend([(k, k + 1, k + 2, k + 3), (k + 3, k + 2, k + 4)]); T.extend([rg.random()] * 2)
    me = bpy.data.meshes.new(f'mata{sem}'); me.from_pydata([tuple(p) for p in V], [], F); me.materials.append(M('pasto#ffffff')); at = me.attributes.new('tono', 'FLOAT', 'FACE'); at.data.foreach_set('value', T); return me
def hace_roca(sem):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.5)
    for q in bm.verts: c = q.co.normalized(); k = 0.65 + 0.6 * float(fbm(np.array(c.x * 1.6 + sem * 3 + 9), np.array(c.y * 1.6 + c.z * 1.1 + 9), 4, sem)); q.co = Vector((c.x * k * 0.62, c.y * k * 0.5, c.z * k * 0.36))
    me = bpy.data.meshes.new(f'roca{sem}'); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.materials.append(M('roca#ffffff')); return me

# ---------- importar
def importa(pref):
    antes = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(DATOS, pref + '.glb')); return [o for o in bpy.data.objects if o not in antes]
def familia(o): return [o] + list(o.children_recursive)
def armar():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; grupo_bruma(); random.seed(5); rg = random.Random(7)
    pe = bpy.data.objects.new('EDIFICIO', None); pe.location = (EDIF[0], EDIF[1], 0); sc.collection.objects.link(pe)
    I = MOV['indices']; tops = {}
    for pref, letra in (('portada', 'P'), ('corte', 'C')):
        nuevos = importa(pref); raiz = next(o for o in nuevos if o.parent is None)
        hijos = {}
        for o in list(raiz.children):
            nm = o.name.split('.')[0].split('_')[0]
            if nm[0] == letra and nm[1:].isdigit(): hijos[int(nm[1:])] = o
        if letra == 'P': guarda = set(I['tri'] + [I['cuerda'], I['g1'], I['g2']]); raiz.parent = pe
        else: guarda = {I['curvas']} | set(v for k in ('anclas', 'por', 'cor', 'tec', 'cap', 'cas') for v in I[k]) | {I[k] for k in ('exD', 'ex', 'vo', 'rod', 'pl')}
        fuera = []
        for i, o in hijos.items():
            ms = [m.name for q in familia(o) if q.type == 'MESH' for m in q.data.materials if m]
            if i in guarda: tops[letra + str(i)] = o; continue
            if abs(o.scale.x - 0.5) < 1e-4 or i in (I['suelo'], I['cara']) and letra == 'C': fuera.append(o)
            elif any(m.startswith('sin#ffffff') or m.startswith(('tierra#9a8a7a', 'tierra#a39282', 'tierra#c9c2b2', 'tierra#8a7c6c')) for m in ms): fuera.append(o)
            else: tops[letra + str(i)] = o
        borrar = {q for o in fuera for q in familia(o)}; bpy.data.batch_remove(list(borrar))
        for o in nuevos:
            try: o.name
            except ReferenceError: continue
            if o.type == 'MESH':
                for s in o.material_slots:
                    if s.material and not s.material.name.startswith('M '): s.material = M(s.material.name.split('.')[0])
    for k, o in tops.items(): o['id'] = k
    vm = bpy.data.materials.new('Vidrio maquina'); n = N(vm); sh = n('MixShader', {0: n.m('MULTIPLY_ADD', n('Fresnel', {'IOR': 1.5}), 1.0, 0.05), 1: n('BsdfTransparent', {0: (0.42, 0.50, 0.50, 1)}), 2: n('BsdfGlossy', {'Roughness': 0.02})}); n('OutputMaterial', {'Surface': sh})
    def vacia(o, salvo=()): bpy.data.batch_remove([q for q in o.children_recursive if q.type == 'MESH' and q not in salvo])
    for k in ('exD', 'ex'):
        ej = [tops['C' + str(I[k])]]
        for _ in range(4): ej.append(next(q for q in ej[-1].children if q.type == 'EMPTY'))
        vacia(ej[0]); maquinas.excavadora(ej, M, vm)
    v = tops['C' + str(I['vo'])]; vacia(v, [q for q in v.children if q.type == 'MESH' and any(m and 'tierra' in m.name for m in q.data.materials)]); maquinas.volquete(v, M, vm)
    v = tops['C' + str(I['rod'])]; vacia(v); maquinas.rodillo(v, M)
    # curvas de nivel: de aristas a hilo
    cu = tops['C' + str(I['curvas'])]; cu = next(q for q in familia(cu) if q.type == 'MESH'); bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = cu; cu.select_set(True); bpy.ops.object.convert(target='CURVE'); cu.data.bevel_depth = 0.028; cu.data.bevel_resolution = 1; cu.data.materials.clear(); cu.data.materials.append(M('curvas#ffffff|C')); cu.name = 'curvas'
    # ---- terreno
    xs = np.unique(np.concatenate([np.arange(-60, 36, 0.4), np.arange(36, 78, 0.16), np.arange(78, 215, 0.45), [135.19, 135.21, 152.79, 152.81]])); ds = np.unique(np.concatenate([np.arange(0, 26, 0.2), np.arange(26, 62.1, 0.8)])); X, D = np.meshgrid(xs, ds); rejilla('suelo', X, D, altura(X, D, 0, 0, 0), M('suelo#ffffff'))
    X, D = np.meshgrid(np.arange(-700, 900, 4.0), np.arange(61.2, 560, 3.0)); H = original(X, D) - 0.03; H = np.where((np.abs(X - EDIF[0]) < 175) & (D > 295), np.minimum(H, -0.06), H); H = np.where((X > 135) & (X < 153) & (D < 170), H - 1.2, H); rejilla('lejos', X, D, H, M('suelo#ffffff'))
    for a, b in ((-700, -59.5), (214, 900)): X, D = np.meshgrid(np.arange(a, b, 4.0), np.arange(0, 62, 3.0)); rejilla('lado', X, D, original(X, D) - 0.05, M('suelo#ffffff'))
    XF = np.unique(np.concatenate([np.arange(-300, -60, 3), xs, np.arange(215, 420, 3)])); Y = np.linspace(0, 1, 60) ** 1.4; X, D = np.meshgrid(XF, Y); cara = rejilla('cara', X, D * 0, D, M('cara#ffffff')); cara.data.attributes.new('prof', 'FLOAT', 'POINT')
    # cerros
    X, D = np.meshgrid(np.arange(-1500, 1700, 7.0), np.arange(530, 1350, 7.0)); wx = X + 60 * ruido(X * 0.006, D * 0.006, 9); s, a, f, pz = 0, 0.5, 0.0040, 1.0
    for i in range(8): m = 2 * ruido(wx * f + 13.7 * i, D * f + 5.1 * i, i) - 1; q = 1.05 - np.sqrt(m * m + 0.006); s = s + a * q * pz; pz = np.minimum(1, q * 1.1); a *= 0.48; f *= 2.07
    rejilla('cerros', X, D, np.clip((D - 540) / 420, 0, 1) ** 1.15 * (0.3 + 0.7 * ruido(X * 0.0028 + 3, X * 0 + 1.5, 2)) * s * 330 - 2, M('suelo#ffffff'))
    # ---- plaza, vereda y calle frente al edificio
    ex, ey = EDIF; caja('plaza', [(330, 0.3, 124, ex, -0.13, -ey - 2)], M('losas#ffffff')); caja('calle', [(700, 0.2, 11, ex, -0.10, -(ey - 71)), ], M('asfalto#ffffff')); caja('sardinel', [(700, 0.34, 0.3, ex, -0.04, -(ey - 65)), (700, 0.34, 0.3, ex, -0.04, -(ey - 77)), (700, 0.26, 2.2, ex, -0.05, -(ey - 78.3))], M('concreto#ffffff')); caja('eje', [(3, 0.02, 0.14, ex - 340 + i * 8, 0.012, -(ey - 71)) for i in range(86)], M('acero#f2f1ec'))
    # tierra de jardineras
    J = [(-27, 15.5, 17, 2.6), (27, 15.5, 17, 2.6), (-50, 4, 14, 5), (52, 4, 16, 5), (-52, -14, 18, 6), (54, -14, 20, 6)]; caja('jardin', [(w - 0.2, 0.5, d - 0.2, x, 0.25, z) for x, z, w, d in J], M('tierra#8a7c6c'), pe)
    # ---- interiores: ambientes de verdad detrás del vidrio
    def ambiente(p, w):
        l = bpy.data.lights.new('ambiente', 'POINT'); l.color = (1, 0.76, 0.50); l.shadow_soft_size = 0.8; l.use_shadow = False; l.use_custom_distance = True; l.cutoff_distance = 9; o = bpy.data.objects.new('ambiente', l); o.location = (p[0], -p[2], p[1]); o.parent = pe; o['w'] = w; sc.collection.objects.link(o)
    U = 0.45; PX = lambda x: (x - 163.8) * U; PY = lambda y: (134.8 - y) * U + 13.5; L = 21.6 * U; vid = bpy.data.materials.new('Vidrio'); n = N(vid); fr = n('Fresnel', {'IOR': 1.75}); sh = n('MixShader', {0: fr, 1: n('BsdfTransparent', {0: (0.80, 0.86, 0.87, 1)}), 2: n('BsdfGlossy', {'Roughness': 0.012, 'Color': (0.95, 0.97, 1, 1)})}); va = n('Value'); va.name = 'corte'; va.label = 'P'; z = n('SeparateXYZ', {0: n('NewGeometry').outputs['Position']}).outputs[2]; n('OutputMaterial', {'Surface': n('MixShader', {0: n.m('GREATER_THAN', z, va.outputs[0]), 1: sh, 2: n('BsdfTransparent')})})
    par, pis, mue = M('interior#cfc6b8|P'), M('interior#6f5a45|P'), M('interior#4a3b30|P'); k = 0
    for wx0, wy in ((137.5, 66.2), (164.5, 66.2), (137.5, 93.6), (164.5, 93.6)):
        x0, y0 = PX(wx0), PY(wy) - L; caja('vidrio', [(L, L, 0.03, x0 + L / 2, y0 + L / 2, -0.32), (0.03, L, 2.5, x0 + 0.01, y0 + L / 2, -1.6), (0.03, L, 2.5, x0 + L - 0.01, y0 + L / 2, -1.6)], vid, pe); pa, pi, mu = [(L, L, 0.08, x0 + L / 2, y0 + L / 2, -2.95), (0.1, L, 2.5, x0 + L / 2, y0 + L / 2, -1.65)], [], []
        for j in range(3):
            y = y0 + j * L / 3; pi.append((L, 0.12, 2.6, x0 + L / 2, y + 0.06, -1.65)); pa.append((L, 0.10, 2.6, x0 + L / 2, y + L / 3 - 0.12, -1.65))
            for r in range(2):
                k += 1; on = 0.0 if k in (3, 6, 10, 13, 18, 21) else rg.uniform(0.75, 1.15); xx = x0 + L / 4 + r * L / 2; caja(f'lamp{k}', [(L / 2 - 1.2, 0.03, 0.12, xx, y + L / 3 - 0.19, -1.2), (L / 2 - 1.2, 0.03, 0.12, xx, y + L / 3 - 0.19, -2.2)], M('lampara#ffffff|P'), pe, on)
                if on: ambiente((xx, y + L / 3 - 0.35, -1.7), 46 * on)
                for q in range(3): w = rg.uniform(0.7, 1.4); mu.append((w, rg.uniform(0.6, 1.7), 0.5, xx + (q - 1) * 1.45, y + 0.55, -2.6))
        caja('pared', pa, par, pe); caja('piso', pi, pis, pe); caja('mueble', mu, mue, pe)
    AP = 72; caja('vidrioPB', [(AP, 5.5, 0.04, 0, 2.9, 3.2), (0.04, 5.5, 9, -AP / 2, 2.9, -1.3), (0.04, 5.5, 9, AP / 2, 2.9, -1.3)], vid, pe); caja('paredPB', [(AP, 5.6, 0.1, 0, 2.9, -5.6)] + [(0.14, 5.6, 5, -AP / 2 + i * 8, 2.9, -3) for i in range(1, 9)], par, pe); caja('pisoPB', [(AP, 0.1, 9, 0, 0.18, -1.3)], pis, pe); caja('mueblePB', [(rg.uniform(1, 2.6), rg.uniform(0.9, 2.2), 0.7, -AP / 2 + 1.5 + i * 2.15, 0.9, rg.uniform(-5, -1)) for i in range(33)], mue, pe)
    for i in range(9): caja(f'lampPB{i}', [(6.4, 0.04, 0.14, -AP / 2 + 4 + i * 8, 5.55, q) for q in (1.4, -1.2, -3.8)], M('lampara#ffffff|E'), pe, 0.0 if i in (1, 5) else 1.0); (None if i in (1, 5) else ambiente((-AP / 2 + 4 + i * 8, 4.6, -1.5), 150))
    # ---- vegetación
    ar = [hace_arbol(s, 8, 30000) for s in (3, 11, 23)]; st = []
    for x, z in ((-50, 4), (-45.5, 4.6), (48, 3.6), (56, 4.6), (-57, -14), (-48, -13), (50, -14), (60, -13), (-78, -34), (-66, -38), (-92, -30), (72, -36), (86, -32), (98, -40), (-108, -44), (116, -42), (-40, -42), (44, -46)): st.append((ex + x, ey - z, 0.35, rg.uniform(0.95, 1.4), rg.uniform(0, 6)))
    for i in range(26): st.append((ex - 200 + i * 16 + rg.uniform(-2, 2), ey - 81.5, 0, rg.uniform(0.8, 1.05), rg.uniform(0, 6))) if not -100 < -200 + i * 16 < 45 else None
    while len(st) < 230:
        x, d = rg.uniform(-330, 420), rg.uniform(64, 300)
        if (130 < x < 158) or abs(x + 1) < 21 + d * 0.05 or float(fbm(np.array(x * 0.02), np.array(d * 0.02), 3, 41)) < 0.42: continue
        st.append((x, d, float(original(np.array(float(x)), np.array(float(d)))) - 0.1, rg.uniform(0.7, 1.25), rg.uniform(0, 6)))
    for s in (-1, 1): st += [(144 + s * 11.6, d, 0, rg.uniform(0.62, 0.8), rg.uniform(0, 6)) for d in range(26, 165, 13)]
    dispersa('arboles', ar, st); mt = [hace_mata(s) for s in range(5)]; ma = []
    for x, z, w, d in J: ma += [(ex + x + rg.uniform(-.48, .48) * w, ey - z + rg.uniform(-.45, .45) * d, 0.46, rg.uniform(1.1, 2.0), rg.uniform(0, 6)) for _ in range(int(w * d * 5))]
    obra = lambda x, d: (14 < x < 60.5 and d < 25) or (60 < x < 74 and d < 44) or (86 < x < 153)
    def campo(n, lim):
        r = []
        while len(r) < n:
            x, d = rg.uniform(-58, 212), rg.random() ** 1.7 * lim + 0.15
            if not obra(x, d): r.append((x, d, float(original(np.array(x), np.array(d)))))
        return r
    ma += [(x, d, h, rg.uniform(0.45, 1.1), rg.uniform(0, 6)) for x, d, h in campo(5200, 62)]; ma += [(x, d, float(original(np.array(x), np.array(d))) - 0.02, rg.uniform(0.6, 1.5), rg.uniform(0, 6)) for x, d in ((ex + rg.uniform(-75, 75), ey - 80 - rg.random() ** 1.5 * 46) for _ in range(5000)) if float(fbm(np.array(x * 0.09), np.array(d * 0.09), 3, 77)) > 0.42]; dispersa('matas', mt, ma)
    ro = [hace_roca(s) for s in range(5)]; dispersa('rocas', ro, [(x, d, h, rg.random() ** 3 * 0.62 + 0.07, (rg.uniform(0, 1), rg.uniform(0, 1), rg.uniform(0, 6))) for x, d, h in campo(3800, 40)])
    # ---- visual de la estación total
    c = bpy.data.curves.new('visual', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 0.014; sp = c.splines.new('POLY'); sp.points.add(1); c.materials.append(M('visual#ffffff')); o = bpy.data.objects.new('visual', c); sc.collection.objects.link(o)
    # ---- cámara y cielo
    cam = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); cam.data.clip_end = 6000; cam.data.clip_start = 0.5; sc.collection.objects.link(cam); sc.camera = cam
    w = bpy.data.worlds.new('Cielo'); sc.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear(); sk = t.nodes.new('ShaderNodeTexSky'); sk.name = 'cielo'; sk.sky_type = 'NISHITA'; sk.sun_disc = False; sk.sun_size = math.radians(1.1); sk.altitude = 200; sk.air_density = 1.2; sk.dust_density = 1.6; sk.ozone_density = 2.0; b = t.nodes.new('ShaderNodeBackground'); b.name = 'fondo'; out = t.nodes.new('ShaderNodeOutputWorld'); n = N.__new__(N); n.t = t; tc = n('SeparateXYZ', {0: n('TexCoord').outputs['Generated']}); va = n('Value'); va.name = 'calor'; f = n.m('EXPONENT', n.m('MULTIPLY', n.m('ABSOLUTE', tc.outputs[2]), -6.5)); f = n.m('MULTIPLY', n.m('MULTIPLY', f, n.m('MULTIPLY_ADD', tc.outputs[0], -0.45, 0.55)), va.outputs[0]); cm = n('Mix', data_type='RGBA', blend_type='ADD'); cm.inputs[0].default_value = 1; t.links.new(sk.outputs[0], cm.inputs[6]); t.links.new(n('VectorMath', {0: (1.0, 0.40, 0.15), 3: f}, operation='SCALE').outputs[0], cm.inputs[7]); t.links.new(cm.outputs[2], b.inputs[0]); t.links.new(b.outputs[0], out.inputs[0])
    su = bpy.data.lights.new('SOL', 'SUN'); su.angle = math.radians(0.9); so = bpy.data.objects.new('SOL', su); sc.collection.objects.link(so)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'obra.blend'), compress=True); print('ARMADO', len(bpy.data.objects), 'objetos')

def entre(L, x):
    # valor intermedio entre dos instantes guardados, para que nada avance a tirones
    x = max(0, min(len(L) - 1, x)); i = min(len(L) - 2, int(x)); f = x - i
    def m(a, b):
        if isinstance(a, bool): return a if f < 0.5 else b
        if isinstance(a, (int, float)): return a + (b - a) * f
        if isinstance(a, list): return [m(p, q) for p, q in zip(a, b)]
        return {k: m(a[k], b[k]) for k in a}
    return m(L[i], L[i + 1])
# ---------- estado de la escena en un instante
VISTAS = [(-3, 14.3, 84, -1.8, 0), (-3, 5.3, 40, 2.0, 5), (25, 2.4, 40, 4.4, 6), (49, 0.4, 42, 8.2, -6), (69, 3.4, 52, 5.4, -23), (97.5, 5.6, 72, 6, -16), (121, 3.6, 54, 5, -13), (143.5, 1.6, 40, 7.2, -8), (84, 4, 150, 34, -40)]
class Estado:
    def __init__(s):
        s.tops = {o['id']: o for o in bpy.data.objects if 'id' in o}; s.I = MOV['indices']; s.amb = [o for o in bpy.data.objects if 'w' in o]; s.cortes = [(n, n.label) for m in bpy.data.materials if m.use_nodes for n in m.node_tree.nodes if n.type == 'VALUE' and n.name == 'corte']; s.luces = [(n, n.name) for m in bpy.data.materials if m.use_nodes for n in m.node_tree.nodes if n.type == 'VALUE' and n.name in ('luz', 'luzB', 'luzN', 'humedo')]
        su = bpy.data.objects['suelo'].data; c = np.empty(len(su.vertices) * 3, np.float32); su.vertices.foreach_get('co', c); s.su = c.reshape(-1, 3); ca = bpy.data.objects['cara'].data; c = np.empty(len(ca.vertices) * 3, np.float32); ca.vertices.foreach_get('co', c); s.ca = c.reshape(-1, 3); s.frac = s.ca[:, 2].copy(); s.clave = None; s.base = {}
    def de(s, letra, k, i=None): return s.tops[letra + str(s.I[k] if i is None else s.I[k][i])]
    def rel(s, o, p, r=None, e=None):
        # valores de la web (eje y arriba) a Blender (eje z arriba)
        o.location = (p[0], -p[2], p[1])
        if r is not None: m = Matrix.Rotation(r[0], 3, 'X') @ Matrix.Rotation(r[1], 3, 'Y') @ Matrix.Rotation(r[2], 3, 'Z'); K = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (K @ m @ K.transposed()).to_quaternion()
        if e is not None: o.scale = (e[0], e[2], e[1])
    def ve(s, o, si):
        for q in familia(o): q.hide_render = not si
    def nodo(s, raiz, nivel):
        o = raiz
        for _ in range(nivel): o = next(q for q in o.children if any(True for _ in q.children) and q.type == 'EMPTY')
        return o
    def terreno(s, e3, e4, e7):
        k = (round(e3, 3), round(e4, 3), round(e7, 3))
        if k == s.clave: return
        s.clave = k; c = s.su.copy(); x, d = c[:, 0].astype(float), c[:, 1].astype(float); c[:, 2] = altura(x, d, e3, e4, e7); m = bpy.data.objects['suelo'].data; m.vertices.foreach_set('co', c.ravel()); m.update()
        c = s.ca.copy(); x = c[:, 0].astype(float); h = altura(x, x * 0, e3, e4, e7); o = original(x, x * 0); c[:, 2] = h + (BASE - h) * s.frac; m = bpy.data.objects['cara'].data; m.vertices.foreach_set('co', c.ravel()); m.attributes['prof'].data.foreach_set('value', ((o - c[:, 2]) * np.where(o > 1, 14 / (14 + o * 0.55), 1)).astype(np.float32)); m.update()
    def pon(s, t, q, dia, cam):
        if SOLO_DIA: dia = 1.0
        P = entre(MOV['portada'], t / 0.05); C = entre(MOV['corte'], q / 0.02); av = C['av']; tr = lambda x, a, b: float(paso(a, b, x))
        val = {'E': None, 'P': P['P'], 'L': P['L'], 'D': C['D'], 'B': C['D'] + 0.9, 'T': C['T'], 'M': C['E'] - 3.5, 'V': C['V'], 'C': -21 + 36 * tr(av[0], 0.05, 0.85)}
        for n, k in s.cortes: n.outputs[0].default_value = val[k] if k != 'E' else 0
        for m in bpy.data.materials:   # E existe en las dos obras: se distingue por el material
            if not m.use_nodes: continue
            n = m.node_tree.nodes.get('corte')
            if n and n.label == 'E': n.outputs[0].default_value = C['E'] if m.get('obra') == 'C' else P['E']
        noche = 1 - dia; luz = max(0.0, P['luz']) * noche
        for n, k in s.luces: n.outputs[0].default_value = {'luz': 4.5 * luz, 'luzB': 1.1 * luz, 'luzN': 0.16 * luz, 'humedo': 0.35 + 0.65 * noche}[k]
        for o in s.amb: o.data.energy = o['w'] * luz * 3; o.hide_render = luz < 0.01
        for i in range(4): o = s.de('P', 'tri', i); y, a = P['tri'][i]; s.ve(o, a > 0.02); s.rel(o, (0, y, 0))
        s.ve(s.de('P', 'cuerda'), P['cuerda'][0] > 0.5)
        for k in ('g1', 'g2'): g = s.de('P', k); j = [x for x in g.children if x.type == 'EMPTY' or x.children]; j = j or list(g.children)[1:]; j[0].rotation_mode = 'XYZ'; j[0].rotation_euler = (0, 0, P[k])
        g = s.de('P', 'g1'); g.location = (36, 44, 0); s.de('P', 'g2').location = (-74, 90, 0)
        s.terreno(tr(av[2], .02, .95), tr(av[3], 0, .3), tr(av[6], 0, .15))
        for k in ('exD', 'ex'):
            r = s.de('C', k); e = C[k]; o = r; s.rel(o, e['raiz']['p'], e['raiz']['r'])
            for i, nm in enumerate(('torre', 'pluma', 'brazo', 'cuchara')):
                hs = [x for x in o.children if x.type == 'EMPTY']; o = hs[0] if hs else next(x for x in o.children if x.name.split('.')[0].endswith('malla') is False); s.rel(o, e[nm]['p'], e[nm]['r'])
        r = s.de('C', 'vo'); s.rel(r, C['vo']['p'], C['vo']['r']); ca = next((x for x in r.children if any(m and 'tierra' in m.name for q in familia(x) if q.type == 'MESH' for m in q.data.materials)), None)
        if ca: s.rel(ca, C['carga']['p'], None, C['carga']['s']); s.ve(ca, C['carga']['s'][0] > 0.03)
        for i in range(4):
            o = s.de('C', 'anclas', i); va = next(x for x in o.children if x.type == 'EMPTY'); e, cab = C['anclas'][i]; va.scale = (max(0.01, e), 1, 1); s.ve(va, e > 0.01); s.ve(next(x for x in o.children if x != va), cab)
        for k in ('por', 'cor', 'tec', 'cap'):
            for i, e in enumerate(C[k]): o = s.de('C', k, i); s.rel(o, e['p'], e['r'], e['s']); s.ve(o, e['v'])
        o = s.de('C', 'rod'); s.rel(o, C['rod']['p']); s.ve(o, C['rod']['v']); o = s.de('C', 'pl'); o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, C['pl'])
        for i, e in enumerate(C['cas']): o = s.de('C', 'cas', i); s.ve(o, e['v']); o.location.z = e['p'][1]
        maquinas.acomoda_pistones()
        # visual de la estación a los prismas
        ms = [(2, 4), (-3, 13), (6, 15), (9, 5)]; m = ms[int(q * 5.5) % 4]; H = lambda x, d: float(original(np.array(float(x)), np.array(float(d)))); vi = bpy.data.objects['visual']; sp = vi.data.splines[0]; sp.points[0].co = (-9.3, 3, H(-9.5, 3) + 1.8, 1); sp.points[1].co = (m[0], m[1], H(*m) + 1.8, 1); s.ve(vi, 0.03 < q < 1.2)
        # cielo: sol de mañana a la izquierda; al anochecer, detrás de los cerros
        sk = bpy.context.scene.world.node_tree.nodes; el = mez(-1.6, 30, dia ** 1.35); sk['cielo'].sun_elevation = math.radians(el); az = math.radians(mez(-48, -128, paso(0, 0.75, dia))); sk['cielo'].sun_rotation = az; sk['calor'].outputs[0].default_value = 0.46 * noche ** 2; sk['fondo'].inputs[1].default_value = math.exp(mez(math.log(2.2), math.log(0.13), float(paso(0, 0.62, dia))))
        # sol: cálido y rasante al caer la tarde, neutro de día; se apaga al tocar los cerros
        so = bpy.data.objects['SOL']; e = math.radians(max(el, 2)); dr = Vector((math.sin(az) * math.cos(e), math.cos(az) * math.cos(e), math.sin(e))); so.rotation_mode = 'QUATERNION'; so.rotation_quaternion = dr.to_track_quat('Z', 'Y'); k = float(paso(1.5, 15, el)); so.data.energy = 4.4 * k; so.data.color = tuple(mez(a, b, float(paso(2, 26, el))) for a, b in zip((1, .50, .22), (1, .90, .76)))
        g = bpy.data.node_groups['Bruma'].nodes; g['color'].inputs[0].default_value = (*[mez(a, b, float(paso(0, .55, dia))) for a, b in zip((0.20, 0.165, 0.18), (0.32, 0.41, 0.53))], 1); g['densidad'].outputs[0].default_value = mez(0.0008, 0.00042, dia)
        bpy.context.scene.view_settings.exposure = mez(0.42, 0.18, float(paso(0, .5, dia)))
        pos, mira, tanv, cx, cy = cam; c = bpy.data.objects['CAM']; c.location = pos; c.rotation_mode = 'QUATERNION'; c.rotation_quaternion = (Vector(mira) - Vector(pos)).to_track_quat('-Z', 'Y'); r = bpy.context.scene.render; asp = r.resolution_y / r.resolution_x; c.data.sensor_fit = 'VERTICAL'; c.data.sensor_height = 24; c.data.lens = 12 / tanv; c.data.shift_x = (0.5 - cx) / asp; c.data.shift_y = cy - 0.5
def cam_heroe(t):
    k = suave(t, 0, 8); g = -0.8 * (1 - k); r = mez(96, 130, k); y = mez(1.7, 2.2, k) + 0.6; p = (EDIF[0] + math.sin(g) * r, EDIF[1] - math.cos(g) * r, y); return p, (EDIF[0], EDIF[1], y), mez(0.5, 0.366, k), mez(0.62, 0.68, k), mez(0.72, 0.665, k)
def cam_vista(v): x, y, d, h, l = v; return (x + l, -d, y + h), (x, 5, y), math.tan(math.radians(13.5)), 0.5, 0.43
def mezcla_cam(a, b, u): return tuple(tuple(mez(p, q, u) for p, q in zip(x, y)) if isinstance(x, tuple) else mez(x, y, u) for x, y in zip(a, b))
def celular(c, u):
    # en vertical se abre el ángulo y el motivo sube, porque el texto va abajo. u: 0 portada, 1 terreno
    p, m, t, cx, cy = c; return p, m, t * mez(1.72, 1.95, u), 0.5, mez(0.52, 0.36, u)
def cuadro(e, nombre):
    k, n = nombre[0], float(nombre[1:]); alto = bpy.context.scene.render.resolution_y > bpy.context.scene.render.resolution_x
    if k == 'i': c = cam_heroe(n); e.pon(n, 0, 1 - suave(n, 1.6, 9.4), celular(c, 0) if alto else c)
    elif k == 'v':
        u = suave(n, 0, 1); c = mezcla_cam(cam_heroe(9.6), cam_vista(VISTAS[1]), u); p, m, *r = c; alza = 17 * math.sin(math.pi * u) ** 1.3; c = ((p[0], p[1], p[2] + alza), (m[0], p[1] + 40, p[2] + alza * 0.95 - mez(0, 2.0 * 40 / 45, u)), *r); e.pon(9.6, 0, float(paso(0.05, 0.85, n)), celular(c, u) if alto else c)
    else:
        i = min(6, int(n)); f = n - i
        if n >= 7: v = tuple(mez(a, b, float(paso(7, 8, n))) for a, b in zip(VISTAS[7], VISTAS[8]))
        else: v = VISTAS[7] if i == 6 else tuple(mez(a, b, float(paso(0.7, 1, f))) for a, b in zip(VISTAS[i + 1], VISTAS[i + 2]))
        c = cam_vista(v); e.pon(9.6, min(7, n), 1.0, celular(c, 1) if alto else c)
def nombre_de(i):
    # riel de la web: 0..143 construcción (15 por segundo), 144..191 alejamiento, 192..400 oficios (26 por oficio)
    return f'i{i / 15:.4f}' if i <= 143 else f'v{(i - 143) / 49:.5f}' if i < 192 else f'c{(i - 192) / 26:.5f}'
def tanda(salto):
    # de grueso a fino: cada pasada completa la anterior
    r = []
    for p in (8, 4, 2, 1):
        if p >= salto: r += [i for i in list(range(0, 401, p)) + [143, 400] if i not in r]
    return [str(i) for i in r]
def vidrio_de_dia():
    # Vidrio de fachada con capa reflectante: devuelve el cielo que queda detrás de la cámara (degradado, nubes y cerros).
    # Se calcula por dirección reflejada, así no tiene ruido y se mueve con la cámara. Cada paño va apenas girado, como en obra.
    n = N(bpy.data.materials['Vidrio']); geo = n('NewGeometry'); P = geo.outputs['Position']; p = n('SeparateXYZ', {0: P})
    pano = n('CombineXYZ', {0: n.m('FLOOR', n.m('DIVIDE', p.outputs[0], 1.62)), 1: n.m('FLOOR', n.m('DIVIDE', p.outputs[1], 1.62)), 2: n.m('FLOOR', n.m('DIVIDE', n.m('SUBTRACT', p.outputs[2], 0.3), 3.24))})
    az = n('TexWhiteNoise', {0: pano}, noise_dimensions='3D').outputs['Color']
    giro = n('VectorMath', {0: n('VectorMath', {0: az, 1: (0.5, 0.5, 0.5)}, operation='SUBTRACT').outputs[0], 3: 0.035}, operation='SCALE').outputs[0]
    nor = n('VectorMath', {0: n('VectorMath', {0: geo.outputs['Normal'], 1: giro}, operation='ADD').outputs[0]}, operation='NORMALIZE').outputs[0]
    ref = n('VectorMath', {0: n('VectorMath', {0: geo.outputs['Incoming'], 3: -1.0}, operation='SCALE').outputs[0], 1: nor}, operation='REFLECT').outputs[0]
    r = n('SeparateXYZ', {0: ref}); alt = r.outputs[2]
    cielo = n.rampa(n.m('MULTIPLY', alt, 2.0, clamp=True), (0.0, (0.60, 0.68, 0.74)), (0.22, (0.36, 0.53, 0.72)), (0.55, (0.17, 0.35, 0.60)), (1.0, (0.08, 0.20, 0.44)))
    nube = n.ru(n('VectorMath', {0: ref, 1: (5.0, 5.0, 15.0)}, operation='MULTIPLY').outputs[0], 1.5, 6, 0.55, 0.3)
    cielo = n.mix(n.m('MULTIPLY', n('MapRange', {0: nube, 1: 0.48, 2: 0.68}, interpolation_type='SMOOTHSTEP').outputs[0], 0.75), cielo, (0.80, 0.83, 0.86))
    cerro = n.m('MULTIPLY_ADD', n.ru(n('CombineXYZ', {0: r.outputs[0]}), 9.0, 4, 0.5), 0.16, -0.035)
    cielo = n.mix(n('MapRange', {0: n.m('SUBTRACT', cerro, alt), 1: -0.002, 2: 0.004}).outputs[0], cielo, (0.23, 0.215, 0.195))
    fr = n.m('MULTIPLY_ADD', n('Fresnel', {'IOR': 1.5}), 0.65, REFLEJO, clamp=True)
    sh = n('MixShader', {0: fr, 1: n('BsdfTransparent', {0: (0.50, 0.62, 0.68, 1)}), 2: n('Emission', {0: cielo, 1: BRILLO})})
    va = n('Value'); va.name = 'corte'; va.label = 'P'
    n('OutputMaterial', {'Surface': n('MixShader', {0: n.m('GREATER_THAN', p.outputs[2], va.outputs[0]), 1: sh, 2: n('BsdfTransparent')})})
def render(a, b, muestras, carpeta, lista):
    sc = bpy.context.scene; r = sc.render; r.engine = ('BLENDER_EEVEE' if bpy.app.version[0] >= 5 else 'BLENDER_EEVEE_NEXT') if os.environ.get('MOTOR') == 'eevee' else 'CYCLES'; ev = sc.eevee; ev.taa_render_samples = muestras; ev.use_raytracing = True; ev.use_shadows = True; ev.shadow_ray_count = 1; ev.shadow_step_count = 6; ev.ray_tracing_options.resolution_scale = '4'; r.resolution_x, r.resolution_y, r.resolution_percentage = a, b, 100; cy = sc.cycles; cy.device = 'CPU'; cy.samples = muestras; cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.03; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 6; cy.diffuse_bounces = 3; cy.glossy_bounces = 3; cy.transmission_bounces = 3; cy.transparent_max_bounces = 14; cy.sample_clamp_indirect = 4; cy.caustics_reflective = cy.caustics_refractive = False; r.use_persistent_data = True
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 95; os.makedirs(carpeta, exist_ok=True)
    if SOLO_DIA: vidrio_de_dia()
    e = Estado()
    for m in bpy.data.materials:
        if m.use_nodes and m.node_tree.nodes.get('corte'): m['obra'] = 'C'
    for o in bpy.data.objects['EDIFICIO'].children_recursive:
        if o.type == 'MESH':
            for sl in o.material_slots:
                if sl.material and sl.material.use_nodes and sl.material.node_tree.nodes.get('corte'):
                    if sl.material['obra'] == 'C': sl.material['obra'] = 'P'
    if lista[0] == 'cinta': lista = tanda(int(lista[1]))
    for n in lista:
        f = os.path.join(carpeta, (n.zfill(4) if n.isdigit() else n) + '.jpg')
        if n.isdigit(): n = nombre_de(int(n))
        if os.path.exists(f): continue
        t = time.time(); cuadro(e, n); r.filepath = f; bpy.ops.render.render(write_still=True); print('CUADRO', n, round(time.time() - t, 1), 's', flush=True)
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    if a[0] == 'armar': armar()
    else: render(int(a[1]), int(a[2]), int(a[3]), a[4] if os.path.isabs(a[4]) else os.path.join(AQUI, a[4]), a[5:])
