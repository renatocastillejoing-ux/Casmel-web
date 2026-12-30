"""CASMEL: la portada. Parte de obra.blend y le pone cerros erosionados, campo con plantas y piedras escaneadas, árboles y nubes.
Antes: node modelos.mjs  y  python cerros.py
Uso: MOTOR=eevee blender -b obra.blend -P realismo.py -- <ancho> <alto> <muestras> <carpeta> <cuadros...>
24 cuadros por segundo: 0..227 el edificio se construye; 228..419 queda vivo (grúas, viento, nubes) y vuelve al 228 sin corte."""
import bpy, os, sys, math, random
import numpy as np
from mathutils import Vector, noise
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import obra, estructura, construccion
from obra import N, EDIF, paso, original, fbm
FPS, T0, BUCLE = 24, 12.0, 8.0; OBRA = None
VIENTO = []                                # (objeto, amplitud, fase, giro)
def imagen(n, archivo, esc, pos, datos=False, giro=0.0):
    im = bpy.data.images.load(os.path.join(AQUI, 'texturas', archivo), check_existing=True)
    if datos: im.colorspace_settings.name = 'Non-Color'
    v = n('Mapping', {'Vector': pos, 'Scale': (1 / esc,) * 3, 'Rotation': (0, 0, giro)}); t = n('TexImage', {0: v}, projection='BOX', projection_blend=0.3); t.image = im; return t.outputs[0]
def acaba(n, color, rug, alto, dist, fuerza=0.9):
    sh = n('BsdfPrincipled', {'Base Color': color, 'Roughness': rug, 'Specular IOR Level': 0.25, 'Normal': n('Bump', {'Height': alto, 'Distance': dist, 'Strength': fuerza})})
    br = n('Group', node_tree=bpy.data.node_groups['Bruma']); n.t.links.new(sh.outputs[0], br.inputs[0]); n('OutputMaterial', {'Surface': br})
def mat_cerro():
    m = bpy.data.materials.new('Cerro'); n = N(m); g = n('NewGeometry'); pos = g.outputs['Position']; pen = n('SeparateXYZ', {0: g.outputs['Normal']}).outputs[2]; flu = n('Attribute', attribute_name='flujo').outputs['Fac']
    a, b, c = n.ru(pos, 0.012, 8, 0.6), n.ru(pos, 0.09, 9, 0.68), n.ru(pos, 0.6, 8, 0.7)
    # arena en lo tendido, roca oscura en lo empinado, vetas inclinadas y material lavado en las quebradas
    arena = n.rampa(a, (0.32, (0.225, 0.172, 0.120)), (0.52, (0.300, 0.236, 0.168)), (0.72, (0.375, 0.305, 0.225)))
    roca = n.rampa(b, (0.28, (0.075, 0.058, 0.045)), (0.5, (0.150, 0.118, 0.092)), (0.74, (0.255, 0.205, 0.160)))
    s = n('SeparateXYZ', {0: pos}); veta = n.m('SINE', n.m('MULTIPLY_ADD', a, 26, n.m('MULTIPLY_ADD', s.outputs[2], 0.55, n.m('MULTIPLY', s.outputs[0], 0.11)))); roca = n.mix(n.m('MULTIPLY_ADD', veta, 0.16, 0.16), roca, (0.235, 0.165, 0.120))
    k = n('MapRange', {0: n.m('ADD', pen, n.m('MULTIPLY', n.m('SUBTRACT', b, 0.5), 0.32)), 1: 0.93, 2: 0.74}, interpolation_type='SMOOTHSTEP').outputs[0]
    o = n.mix(k, arena, roca); o = n.mix(n.m('MULTIPLY', n('MapRange', {0: flu, 1: 0.45, 2: 0.85}).outputs[0], 0.55), o, (0.40, 0.335, 0.255)); o = n.mix(0.45, o, n.mix(1.0, o, n.rampa(c, (0.3, (0.6,) * 3), (0.7, (1.38,) * 3)), 'MULTIPLY'))
    # manchas de vegetación seca de loma
    lo = n.m('MULTIPLY', n('MapRange', {0: n.ru(pos, 0.02, 7, 0.62), 1: 0.56, 2: 0.70}).outputs[0], 0.35); o = n.mix(lo, o, (0.125, 0.125, 0.065))
    acaba(n, o, 0.96, n.m('ADD', b, n.m('MULTIPLY', c, 0.2)), 2.8, 0.9); return m
def mat_campo():
    m = bpy.data.materials.new('Campo'); n = N(m); pos = n('NewGeometry').outputs['Position']; mac, med = n.ru(pos, 0.06, 7), n.ru(pos, 0.5, 8, 0.6); f = n('MapRange', {0: med, 1: 0.42, 2: 0.58}, interpolation_type='SMOOTHSTEP').outputs[0]
    # dos copias giradas y a distinta escala para que no se note la repetición
    o = n.mix(f, imagen(n, 'dry_ground_rocks_color.jpg', 3.1, pos), imagen(n, 'dry_ground_rocks_color.jpg', 4.7, pos, giro=1.1)); h = n.mix(f, imagen(n, 'dry_ground_rocks_altura.jpg', 3.1, pos, True), imagen(n, 'dry_ground_rocks_altura.jpg', 4.7, pos, True, 1.1))
    o = n.mix(1.0, o, n.rampa(mac, (0.3, (0.78, 0.76, 0.74)), (0.7, (1.22, 1.16, 1.08))), 'MULTIPLY'); o = n.mix(0.30, o, (0.27, 0.235, 0.19)); o = n.mix(n.m('MULTIPLY', n('MapRange', {0: n.ru(pos, 0.11, 7), 1: 0.52, 2: 0.68}).outputs[0], 0.4), o, (0.20, 0.175, 0.095))
    o = n('HueSaturation', {'Saturation': 0.74, 'Value': 1.02, 'Color': o}).outputs[0]
    acaba(n, o, 0.95, n('SeparateColor', {0: h}).outputs[0], 0.12, 1.0); return m
def malla(nombre, X, D, H, mat, extra=None):
    ny, nx = X.shape; me = bpy.data.meshes.new(nombre); me.vertices.add(nx * ny); me.vertices.foreach_set('co', np.stack([X, D, H], -1).astype(np.float32).ravel()); k = np.arange(nx * ny).reshape(ny, nx); q = np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 4)
    me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel()); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4)); me.update(calc_edges=True); me.shade_smooth(); me.materials.append(mat)
    if extra: a = me.attributes.new(extra[0], 'FLOAT', 'POINT'); a.data.foreach_set('value', extra[1].astype(np.float32).ravel())
    o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o); return o
def suelo_z(x, d):
    # el campo delante de la vereda: lo que ya había, con pequeñas ondulaciones
    b = np.minimum(original(x, d) - 0.03, 0.02); return b + 0.05 + (0.34 * (fbm(x * 0.16, d * 0.16, 4, 61) - 0.42) + 0.07 * (fbm(x * 1.3, d * 1.3, 3, 62) - 0.45)) * (1 - paso(314, 320, d)) - 0.10 * paso(316, 320.5, d)
PLANTAS = os.environ.get('PLANTAS', '1') != '0'   # 0: sin vegetación; portada.sh la pone aparte, porque la cámara es fija
def modelo(id, elige):
    if not PLANTAS: return []
    f = os.path.join(AQUI, 'modelos', id, id + '.blend')
    if not os.path.exists(f): return []
    with bpy.data.libraries.load(f, link=False) as (a, b): b.objects = [x for x in a.objects if elige(x)]
    r = sorted((o for o in b.objects if o and o.type == 'MESH'), key=lambda o: o.name); return [o.data for o in r]
def aclara(prefijo, valor, satura=0.9, tinte=None):
    # los modelos vienen de otra luz: se ajusta su color al sol de esta escena
    for m in bpy.data.materials:
        if not m.name.startswith(prefijo) or not m.use_nodes: continue
        for p in [x for x in m.node_tree.nodes if x.type in ('BSDF_PRINCIPLED', 'GROUP')]:
            e = p.inputs.get('Base Color') or p.inputs.get('Diffuse')
            if not e or not e.links: continue
            h = m.node_tree.nodes.new('ShaderNodeHueSaturation'); h.inputs['Value'].default_value = valor; h.inputs['Saturation'].default_value = satura; m.node_tree.links.new(e.links[0].from_socket, h.inputs['Color']); m.node_tree.links.new(h.outputs[0], e)
def arbol_ligero():
    """El jacarandá trae 1,5 millones de caras; a más de 100 m sobra. Se reduce una vez y se guarda en modelos/."""
    f = os.path.join(AQUI, 'modelos', 'jacaranda_ligero.blend')
    if not os.path.exists(f):
        me = modelo('jacaranda_tree', lambda x: x == 'jacaranda_tree_LOD1')
        if not me: return []
        o = bpy.data.objects.new('ligero', me[0]); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = 0.16; x = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); x.name = 'jacaranda_ligero'; bpy.data.objects.remove(o); bpy.data.libraries.write(f, {x}, path_remap='ABSOLUTE'); print('LIGERO', len(x.polygons)); return [x]
    with bpy.data.libraries.load(f, link=False) as (a, b): b.meshes = a.meshes
    return list(b.meshes)
def camino():
    return [obra.cam_heroe(T0)[0][:2]]
def siembra(col, mallas, n, esc, sem, ruta, zona=(-105, 100, 273, 319.5), libre=0.6, grumo=None, viento=0.0, hunde=0.02, cerca=0.0):
    if not mallas: print('FALTA modelo'); return
    rg = random.Random(sem); k = i = 0
    while k < n and i < n * 60:
        i += 1; x = rg.uniform(zona[0], zona[1]); d = zona[2] + (zona[3] - zona[2]) * rg.random() ** (1 + cerca)
        if grumo and float(fbm(np.array(x * grumo[0]), np.array(d * grumo[0]), 3, sem)) < grumo[1] + rg.uniform(-.05, .05): continue
        if min((x - p) ** 2 + (d - q) ** 2 for p, q in ruta) < libre ** 2: continue
        e = rg.uniform(*esc) if rg.random() > 0.12 else esc[1] * 1.25; o = bpy.data.objects.new(col.name, mallas[rg.randrange(len(mallas))]); g = rg.uniform(0, 6.283); o.location = (x, d, float(suelo_z(np.array(x), np.array(d))) - hunde * e); o.scale = (e, e, e * rg.uniform(.85, 1.15)); o.rotation_euler = (0, 0, g); col.objects.link(o); k += 1
        if viento: VIENTO.append((o, viento * rg.uniform(.6, 1.3), x * 0.35 + rg.uniform(0, 1.2), g))
def nubes():
    w = bpy.context.scene.world; t = w.node_tree; n = N.__new__(N); n.t = t; ci = t.nodes['cielo']; des = [l.to_socket for l in ci.outputs[0].links]; v = n('SeparateXYZ', {0: n('TexCoord').outputs['Generated']}); z = n.m('ADD', n.m('MAXIMUM', v.outputs[2], 0), 0.10)
    mov = n('CombineXYZ'); mov.name = 'nubes'; p = n('CombineXYZ', {0: n.m('DIVIDE', v.outputs[0], z), 1: n.m('DIVIDE', v.outputs[1], z)}); p = n('VectorMath', {0: n('VectorMath', {0: p, 1: (0.55, 1.0, 1.0)}, operation='MULTIPLY').outputs[0], 1: mov}, operation='ADD').outputs[0]
    a = n.ru(p, 0.42, 9, 0.60, 0.5); m = n('MapRange', {0: a, 1: 0.50, 2: 0.74}, interpolation_type='SMOOTHSTEP').outputs[0]; m = n.m('MULTIPLY', m, n('MapRange', {0: v.outputs[2], 1: 0.02, 2: 0.16}).outputs[0]); x = n.mix(n.m('MULTIPLY', m, 0.72), ci.outputs[0], (6.6, 6.8, 7.1))
    for d in des: t.links.new(x, d)
def mejorar():
    B = bpy.data; fuera = ('cerros', 'matas', 'rocas'); hay = os.path.exists(os.path.join(AQUI, 'modelos', 'jacaranda_tree', 'jacaranda_tree.blend')) or not PLANTAS
    sitios = [(o.location.copy(), o.scale.x) for o in B.objects if o.name.split('.')[0] == 'arboles' and o.location.y > 270]
    B.batch_remove([o for o in B.objects if o.name.split('.')[0] in fuera + (('arboles',) if hay else ())])
    z = np.load(os.path.join(AQUI, 'datos', 'cerros.npz')); H = z['H'] / 50.0 * 0.64; X, D = np.meshgrid(z['x0'] + np.arange(H.shape[1]) * float(z['paso']), z['d0'] + np.arange(H.shape[0]) * float(z['paso'])); malla('cerros', X, D, H - 2, mat_cerro(), ('flujo', z['F'] / 255.0))
    ca = mat_campo(); B.objects['lejos'].data.materials[0] = ca; X, D = np.meshgrid(np.arange(-125, 120, 0.3), np.arange(262, 320.6, 0.2)); malla('campo', X, D, suelo_z(X, D), ca)
    ru = camino(); sc = bpy.context.scene; C = {}
    for k in ('arbustos', 'pastos', 'piedras', 'copas'): C[k] = B.collections.new(k); sc.collection.children.link(C[k])
    siembra(C['arbustos'], modelo('wild_rooibos_bush', lambda x: x[-1] in 'abcdefg' and 'LOD' not in x), 1500, (0.9, 1.9), 5, ru, grumo=(0.10, 0.44), viento=0.035, cerca=.3)
    siembra(C['arbustos'], modelo('searsia_lucida', lambda x: x.endswith('LOD1')), 130, (0.5, 0.95), 8, ru, zona=(-105, 100, 293, 319.5), libre=5, grumo=(0.07, 0.46), viento=0.022)
    pasto = lambda x: 'LOD1' in x and ('large' in x or 'medium' in x or 'big' in x) or ('bermuda' in x and ('large' in x or 'seedling' in x or 'medium' in x))
    siembra(C['pastos'], modelo('grass_medium_01', pasto), 5200, (1.0, 2.0), 11, ru, libre=0.2, grumo=(0.13, 0.46), viento=0.06, cerca=.8); siembra(C['pastos'], modelo('grass_bermuda_01', pasto), 3500, (1.2, 2.4), 12, ru, libre=0.2, grumo=(0.2, 0.44), viento=0.06, cerca=1.2)
    siembra(C['piedras'], modelo('namaqualand_stones_01', lambda x: x.endswith('LOD2')), 3000, (0.5, 2.6), 14, ru, libre=0.2, hunde=0.015, cerca=.9); siembra(C['piedras'], modelo('namaqualand_boulder_03', lambda x: x.endswith('LOD2')), 26, (0.12, 0.42), 15, ru, libre=4, hunde=0.35)
    ja = arbol_ligero() if PLANTAS else []
    if ja:
        alto = 19.5; rg = random.Random(3)
        for p, e in sitios:
            k = e * rg.uniform(7.5, 9.5) / alto; o = B.objects.new('copa', ja[rg.randrange(len(ja))]); o.location = p; o.scale = (k,) * 3; g = rg.uniform(0, 6.28); o.rotation_euler = (0, 0, g); C['copas'].objects.link(o); VIENTO.append((o, 0.006, p.x * 0.05, g))
    # jardineras de la plaza
    ex, ey = EDIF; rg = random.Random(21); ar = modelo('searsia_lucida', lambda x: x.endswith('LOD1')); pa = modelo('grass_medium_01', pasto)
    for x, z, w, d in ((-27, 15.5, 17, 2.6), (27, 15.5, 17, 2.6), (-50, 4, 14, 5), (52, 4, 16, 5), (-52, -14, 18, 6), (54, -14, 20, 6)):
        for ml, n, esc in ((ar, int(w * d * .35), (.4, .75)), (pa, int(w * d * 3), (1.2, 2.2))):
            for _ in range(n if ml else 0): k = rg.uniform(*esc); o = B.objects.new('jardin', ml[rg.randrange(len(ml))]); o.location = (ex + x + rg.uniform(-.47, .47) * w, ey - z + rg.uniform(-.44, .44) * d, 0.48); o.scale = (k,) * 3; o.rotation_euler = (0, 0, rg.uniform(0, 6.28)); C['copas'].objects.link(o)
    aclara('wild_rooibos', 2.6, 0.85); aclara('searsia', 1.15, 0.8); aclara('grass_', 1.5, 0.75); aclara('jacaranda_tree_leaves', 3.2, 0.85); aclara('jacaranda_tree_branches', 1.5, 0.8)
    nubes(); print('MEJORADO', {k: len(c.objects) for k, c in C.items()})
def cuadro(e, nombre):
    t = int(nombre) / FPS; vivo = t > T0; f = 2 * math.pi * (t - T0) / BUCLE if vivo else 0.0; r = bpy.context.scene.render; c = obra.cam_heroe(T0); vaiven = (1 - math.cos(f)) / 2 if vivo else 0.0
    # la cámara no se mueve: de frente, en el encuadre del edificio terminado; lo que se mueve es la obra
    e.pon(9.5, 0, 1.0, obra.celular(c, 0) if r.resolution_y > r.resolution_x else c)
    P = obra.entre(obra.MOV['portada'], 9.5 / 0.05); global OBRA
    if OBRA is None: OBRA = construccion.Obra()
    OBRA.pon(t); P['g1'] += OBRA.grua(t)
    for k, a in (('g1', 0.30), ('g2', -0.24)): g = e.de('P', k); j = [x for x in g.children if x.type == 'EMPTY' or x.children] or list(g.children)[1:]; j[0].rotation_euler = (0, 0, P[k] + a * vaiven)
    f = 2 * math.pi * (t - T0) / BUCLE   # el viento y las nubes siguen de largo entre la construcción y el bucle
    for o, a, fa, g in VIENTO: s = a * (0.7 * math.sin(4 * f + fa) + 0.3 * math.sin(9 * f + fa * 2.3) + 0.35); o.rotation_euler = (s * math.sin(g) * 0.3, s, g)
    n = bpy.context.scene.world.node_tree.nodes['nubes']; n.inputs[0].default_value = 0.10 * math.cos(f); n.inputs[1].default_value = 0.10 * math.sin(f)
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; vd = obra.vidrio_de_dia; obra.vidrio_de_dia = lambda: (vd(), mejorar(), estructura.afina()); obra.cuadro = cuadro; obra.nombre_de = str
    obra.render(int(a[0]), int(a[1]), int(a[2]), a[3] if os.path.isabs(a[3]) else os.path.join(AQUI, a[3]), a[4:])
