"""CASMEL: el edificio de la portada, solo la torre cuadrada con sus triángulos. Quita el pabellón, monta el letrero en la fachada y afina materiales.
La llama realismo.py antes de renderizar; todo cuelga de EDIFICIO y aparece con la altura de la obra (corte P)."""
import bpy, random, numpy as np
from mathutils import Matrix
import obra
from obra import N, M, caja, familia
G = lambda v: (v, v, v)
def cierra(n, sh, corte=True):
    br = n('Group', node_tree=bpy.data.node_groups['Bruma']); n.t.links.new(sh, br.inputs[0]); sh = br.outputs[0]
    if corte:
        va = n('Value'); va.name = 'corte'; va.label = 'P'; z = n('SeparateXYZ', {0: n('NewGeometry').outputs['Position']}).outputs[2]; sh = n('MixShader', {0: n.m('GREATER_THAN', z, va.outputs[0]), 1: sh, 2: n('BsdfTransparent')}).outputs[0]
    n('OutputMaterial', {'Surface': sh})
def mat_placa():
    """Placas de concreto arquitectónico de 1,5 x 3,1 m: junta abierta, cuatro tensores por placa, tono propio y chorreo bajo las juntas."""
    m = bpy.data.materials.new('Placa'); n = N(m); pos = n('NewGeometry').outputs['Position']; s = n('SeparateXYZ', {0: n('UVMap').outputs[0]}); A, B = 1.5, 3.1
    u, v = n.m('DIVIDE', s.outputs[0], A), n.m('DIVIDE', s.outputs[1], B); fx, fy = n.m('FRACT', u), n.m('FRACT', v); borde = lambda f, k: n.m('MULTIPLY', n.m('SUBTRACT', 0.5, n.m('ABSOLUTE', n.m('SUBTRACT', f, 0.5))), k)
    d = n.m('MINIMUM', borde(fx, A), borde(fy, B)); junta = n('MapRange', {0: d, 1: 0.012, 2: 0.030}, interpolation_type='SMOOTHSTEP').outputs[0]
    w = n('TexWhiteNoise', {'Vector': n('CombineXYZ', {0: n.m('FLOOR', u), 1: n.m('FLOOR', v)})}).outputs[0]
    ten = n('VectorMath', {0: n('CombineXYZ', {0: n.m('SUBTRACT', borde(fx, A), 0.30), 1: n.m('SUBTRACT', borde(fy, B), 0.55)})}, operation='LENGTH').outputs[1]; hoyo = n('MapRange', {0: ten, 1: 0.022, 2: 0.034}).outputs[0]
    a, b, c = n.ru(pos, 0.35, 8), n.ru(pos, 2.6, 9, 0.65), n.ru(pos, 38, 4)
    cho = n.ru(n('VectorMath', {0: pos, 1: (2.4, 2.4, 0.10)}, operation='MULTIPLY').outputs[0], 1.5, 7, 0.6); cae = n.m('MULTIPLY', n('MapRange', {0: cho, 1: 0.50, 2: 0.74}, interpolation_type='SMOOTHSTEP').outputs[0], n.m('POWER', fy, 1.6))
    o = n.rampa(a, (0.28, (0.47, 0.455, 0.425)), (0.72, (0.62, 0.605, 0.57))); o = n.mix(1.0, o, n.rampa(w, (0.0, G(0.80)), (1.0, G(1.10))), 'MULTIPLY'); o = n.mix(0.55, o, n.mix(1.0, o, n.rampa(b, (0.3, G(0.80)), (0.7, G(1.16))), 'MULTIPLY')); o = n.mix(0.22, o, n.mix(1.0, o, n.rampa(c, (0.3, G(0.6)), (0.7, G(1.3))), 'MULTIPLY'))
    o = n.mix(n.m('MULTIPLY', cae, 0.42), o, (0.27, 0.245, 0.215)); o = n.mix(hoyo, (0.10, 0.095, 0.09), o); o = n.mix(junta, (0.035, 0.033, 0.03), o)
    h = n.m('ADD', n.m('MULTIPLY', n.m('MINIMUM', junta, hoyo), 1.0), n.m('MULTIPLY', b, 0.10))
    cierra(n, n('BsdfPrincipled', {'Base Color': o, 'Roughness': n.m('MULTIPLY_ADD', b, 0.25, 0.62), 'Specular IOR Level': 0.35, 'Normal': n('Bump', {'Height': h, 'Distance': 0.035, 'Strength': 1.0})}).outputs[0]); return m
def mat_plancha():
    """Plancha de aluminio compuesto naranja, con juntas cada 1,2 m y un leve abollado que quiebra el reflejo."""
    m = bpy.data.materials.new('Plancha'); n = N(m); pos = n('NewGeometry').outputs['Position']; s = n('SeparateXYZ', {0: pos}); f = lambda e, k: n.m('MULTIPLY', n.m('SUBTRACT', 0.5, n.m('ABSOLUTE', n.m('SUBTRACT', n.m('FRACT', n.m('DIVIDE', e, k)), 0.5))), k)
    j = n('MapRange', {0: n.m('MINIMUM', f(s.outputs[0], 1.2), f(s.outputs[2], 2.4)), 1: 0.010, 2: 0.022}).outputs[0]; a, b = n.ru(pos, 0.5, 6), n.ru(pos, 5, 8, 0.65)
    o = n.rampa(a, (0.3, (0.60, 0.150, 0.022)), (0.7, (0.72, 0.200, 0.036))); o = n.mix(n.m('MULTIPLY', n('MapRange', {0: b, 1: 0.52, 2: 0.75}).outputs[0], 0.28), o, (0.36, 0.17, 0.09)); o = n.mix(j, (0.10, 0.03, 0.012), o)
    cierra(n, n('BsdfPrincipled', {'Base Color': o, 'Roughness': n.m('MULTIPLY_ADD', b, 0.35, 0.24), 'Specular IOR Level': 0.5, 'Coat Weight': 0.25, 'Coat Roughness': 0.2, 'Normal': n('Bump', {'Height': n.m('ADD', j, n.m('MULTIPLY', a, 0.6)), 'Distance': 0.03, 'Strength': 0.7})}).outputs[0], False); return m
def mat_claro():
    """Vidrio del primer nivel: transparente, con un reflejo suave del cielo."""
    m = bpy.data.materials.new('Vidrio claro'); n = N(m); fr = n.m('MULTIPLY_ADD', n('Fresnel', {'IOR': 1.45}), 0.8, 0.05, clamp=True); cierra(n, n('MixShader', {0: fr, 1: n('BsdfTransparent', {0: (0.80, 0.87, 0.88, 1)}), 2: n('Emission', {0: (0.42, 0.50, 0.58, 1), 1: 0.7})}).outputs[0]); m.surface_render_method = 'BLENDED'; return m
def afina():
    B = bpy.data; pe = B.objects['EDIFICIO']; ids = {o['id']: o for o in B.objects if 'id' in o}; rg = random.Random(12)
    fuera = [q for k in ('P21', 'P22', 'P23', 'P24') for q in familia(ids[k])] + [o for o in B.objects if o.name.split('.')[0] in ('vidrioPB', 'paredPB', 'pisoPB', 'mueblePB') or o.name.startswith('lampPB') or o.type == 'LIGHT' and o.name.startswith('ambiente') and o.get('w') == 150]
    B.batch_remove(list(set(fuera))); pl, na = mat_placa(), mat_plancha()
    for k in ('P3', 'P4', 'P5'):
        for q in familia(ids[k]):
            for s in q.material_slots: s.material = pl
    for k in ('P25', 'P26', 'P27', 'P28'):
        for q in familia(ids[k]):
            for s in q.material_slots:
                if 'f0760f' in s.material.name: s.material = na
    OS, ME, PA, PI, LA, vid = M('acero|P#15181d'), M('acero|P#3b3e43'), M('interior#cfc6b8|P'), M('interior#6f5a45|P'), M('lampara#ffffff|P'), mat_claro()
    # letrero: las mismas letras, más chicas, paradas sobre el dintel del ingreso; detrás, aletas oscuras para que se lea
    bpy.context.view_layer.update(); ex, ey = obra.EDIF; T = Matrix.Translation((ex - 1, ey + 2.02, 6.52)) @ Matrix.Scale(0.62, 4) @ Matrix.Translation((-ex, -ey + 6.65, -6.02))
    for i in range(41, 50): o = ids[f'P{i}']; o.matrix_world = T @ o.matrix_world
    for q in familia(ids['P11']):
        for s in q.material_slots: s.material = ME
    # fondo oscuro: listones metálicos verticales, para que tenga profundidad y no sea un plano negro
    li = []
    for x0, x1, z1 in ((-19.8, -2.3, 52.6), (-2.3, 9.8, 44.1), (9.8, 17.9, 31.6)): li += [(0.07, z1 - 13.7, 0.16, x, (z1 + 13.7) / 2, -2.94) for x in np.arange(x0 + .2, x1 - .05, 0.42)]
    caja('listones', li, ME, pe)
    # persianas y cortinas detrás del vidrio, cada paño a su altura
    pe_ = []
    for bx in (-11.835, 0.315):
        for bz in (22.32, 34.65):
            for f in range(3):
                for c in range(9):
                    if rg.random() < 0.46: h = rg.choice((0.5, 0.9, 1.4, 2.0, 2.7)) * rg.uniform(.9, 1.05); pe_.append((1.0, h, 0.03, bx + 0.54 + c * 1.08, bz + f * 3.24 + 3.0 - h / 2, -0.62))
    caja('persianas', pe_, PA, pe)
    # primer nivel: vestíbulo de vidrio retirado, dintel, zócalo, gradas y marquesina
    X0, X1 = -19.4, 17.4; an, cx = X1 - X0, (X0 + X1) / 2
    caja('zocalo', [(an + 5, 0.30, 21, cx, 0.10, -7.0), (an + 6.4, 0.16, 22.4, cx, 0.04, -6.8)], M('concreto#e8e4dc'), pe)
    caja('dintel', [(an + 1.2, 0.55, 13.4, cx, 6.15, -8.6), (an + 1.3, 0.10, 13.6, cx, 6.47, -8.6)], ME, pe)
    caja('vestibulo', [(an - .4, 5.6, 0.04, cx, 3.05, -2.95), (0.04, 5.6, 11.6, X0 + .2, 3.05, -8.8), (0.04, 5.6, 11.6, X1 - .2, 3.05, -8.8)], vid, pe)
    mo = [(0.07, 5.65, 0.16, x, 3.07, -2.90) for x in np.arange(X0 + .2, X1, 1.72)] + [(an - .4, 0.09, 0.14, cx, z, -2.90) for z in (0.30, 2.95, 5.80)] + [(0.16, 5.65, 0.07, x, 3.07, -y) for x in (X0 + .2, X1 - .2) for y in np.arange(3, 14.6, 1.9)] + [(0.14, 0.09, 11.6, x, z, -8.8) for x in (X0 + .2, X1 - .2) for z in (0.30, 2.95, 5.80)]
    caja('carpinteria', mo, OS, pe)
    caja('fondo', [(an - 1, 5.7, 0.2, cx, 3.05, -12.5), (6, 5.7, 4, cx - 9, 3.05, -9.5), (5, 5.7, 4, cx + 10, 3.05, -9.5)], PA, pe); caja('piso1', [(an - .6, 0.04, 11.4, cx, 0.27, -8.8)], PI, pe)
    caja('mostrador', [(5, 1.15, 0.8, cx, 0.85, -8), (2.2, 0.8, 0.9, cx - 5, 0.65, -5.4), (2.2, 0.8, 0.9, cx + 5, 0.65, -5.4)], M('interior#4a3b30|P'), pe); caja('lamp1', [(an - 3, 0.05, 0.14, cx, 5.75, -y) for y in (5, 7.5, 10)], LA, pe, 1.0)
    for x in np.arange(X0 + 4, X1, 7):   # luz cálida del vestíbulo, encendida también de día
        l = B.lights.new('vestibulo', 'POINT'); l.color = (1, 0.80, 0.58); l.energy = 420; l.shadow_soft_size = 1.0; l.use_shadow = False; l.use_custom_distance = True; l.cutoff_distance = 12; o = B.objects.new('luz vestibulo', l); o.location = (x, 6.5, 5.0); o.parent = pe; bpy.context.scene.collection.objects.link(o)
    caja('marquesina', [(8.6, 0.16, 4.6, cx, 3.55, -1.0), (8.7, 0.26, 0.10, cx, 3.55, 1.3)], ME, pe); caja('tirantes', [(0.06, 2.5, 0.06, cx + q, 4.85, 0.9) for q in (-3.9, 3.9)], ME, pe)
    caja('puertas', [(0.09, 2.6, 0.2, cx + q, 1.6, -2.86) for q in (-2.4, -1.2, 0, 1.2, 2.4)] + [(4.9, 0.12, 0.2, cx, 2.95, -2.86)] + [(0.04, 0.9, 0.05, cx + q, 1.35, -2.7) for q in (-.14, .14, -1.34, 1.34)], OS, pe)
    print('ESTRUCTURA', len(li), 'listones', len(pe_), 'persianas')
