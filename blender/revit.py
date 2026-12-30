"""CASMEL: las siete animaciones de «Servicios ofrecidos», con aspecto de maqueta técnica (vista sombreada con aristas).
Usa la misma obra.blend y los mismos movimientos que la portada; solo cambia materiales, cámara y luz.
Uso: blender -b obra.blend -P revit.py -- <ancho> <alto> <carpeta> <cuadros por oficio> <oficios 0..6> [cuadros...]
Cada cuadro sale dos veces: NNNN_c.png (color) y NNNN_l.png (normales, de donde montar_revit.sh saca las aristas)."""
import bpy, os, sys, math, time
import numpy as np
from mathutils import Vector
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import obra
from obra import N, Estado, lineal
# Caja de sección de cada oficio: x desde, x hasta, fondo, z abajo, z arriba, giro y altura de la cámara en grados
CAJAS = [(-21, 13.4, 24, -7, 4.5, 28, 26), (13.4, 37.4, 21, -7, 10, 28, 24), (34.5, 60.5, 27, -10, 3, 28, 30), (58.6, 81, 30, -8, 14, -34, 22), (84, 108.6, 21, -7, 19, 28, 20), (108.6, 134.6, 34, -6, 11, 28, 22), (133.6, 154.4, 40, -5, 4, 28, 28)]
# Paleta de maqueta: tonos claros por receta; las máquinas conservan su color
TONO = {'concreto': 'd9d8d4', 'panel': 'e6e4df', 'ladrillo': 'd9a88d', 'tierra': 'd8c6a8', 'suelo': 'ece5d6', 'cara': 'c9b08b', 'grava': 'bdb9b0', 'asfalto': '8d9094', 'proyectado': 'cfcfcb', 'losas': 'dddbd5', 'hoja': 'a9bd92', 'pasto': 'c3c79f', 'corteza': 'a08a72', 'roca': 'c4bcae', 'interior': 'e8e2d6', 'lampara': 'f3f1ec', 'curvas': '4b6f8f', 'visual': 'e8431f'}
def plano():
    """Cambia cada material por un color liso y agrega el segundo juego de colores (normales) para las aristas."""
    pases, lim = [], []
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        t = m.node_tree; s = next((n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'), None)
        if not s or not s.inputs[0].links: continue
        base, _, r = m.name.removeprefix('M ').partition('#'); base = base.split('|')[0]; col = TONO.get(base) or (r[:6] if len(r) >= 6 else 'b9c4cc')
        if base == 'acero' and col in ('15181d', '1c1c1c', '2a2c2f', '2b2d30', '2e3135', '34373c'): col = '55585d'
        if m.name.startswith('Vidrio'): col = 'a9c6d6'
        n = N.__new__(N); n.t = t; c = lineal(col)
        if base == 'cara':   # el corte del terreno se dibuja por capas, como en una sección
            pr = n('Attribute', attribute_name='prof').outputs['Fac']; c = n.rampa(n.m('DIVIDE', pr, 14.0), (0.0, lineal('9c8362')), (0.05, lineal('cfa783')), (0.27, lineal('e0cba2')), (0.46, lineal('c3baa9')))
            t.nodes[c.node.name].color_ramp.interpolation = 'CONSTANT'
        geo = n('NewGeometry'); ob = n('ObjectInfo')
        nor = n('VectorMath', {0: n('VectorMath', {0: geo.outputs['Normal'], 1: (0.36, 0.36, 0.36)}, operation='MULTIPLY').outputs[0], 1: (0.42, 0.42, 0.42)}, operation='ADD').outputs[0]
        nor = n('VectorMath', {0: nor, 1: n('VectorMath', {0: (0.2, 0.1, 0.15), 3: ob.outputs['Random']}, operation='SCALE').outputs[0]}, operation='ADD').outputs[0]
        dif = n('BsdfDiffuse', {0: c if not isinstance(c, tuple) else (*c, 1)}); sm = {0: dif}
        cual = n('Value'); cual.name = 'pase'; pases.append(cual)
        lineas = (n('Emission', {0: nor}) if base not in ('curvas', 'visual') else n('Emission', {0: (0.42, 0.42, 0.42, 1)}))
        if base in ('curvas', 'visual'): dif = n('Emission', {0: (*c, 1)})
        x = n('MixShader', {0: cual.outputs[0], 1: dif, 2: lineas})
        o = s.inputs[0].links[0].from_node; cor = t.nodes.get('corte')
        if cor and o.type == 'MIX_SHADER': t.links.new(x.outputs[0], o.inputs[1]); x = o
        # caja de sección: fuera de ella nada se dibuja
        p = n('SeparateXYZ', {0: geo.outputs['Position']}); den = 1.0
        for eje, i, op in ((0, 0, 'GREATER_THAN'), (0, 1, 'LESS_THAN'), (1, 2, 'LESS_THAN'), (2, 3, 'GREATER_THAN')):
            v = n('Value'); v.name = f'caja{i}'; lim.append((v, i)); den = n.m('MULTIPLY', den, n.m(op, p.outputs[eje], v.outputs[0]))
        t.links.new(n('MixShader', {0: den, 1: n('BsdfTransparent'), 2: x}).outputs[0], s.inputs[0])
    return pases, lim
def costado(xb, izq, av, fondo, bajo, mat):
    """Cara lateral del bloque: el terreno cortado, con las mismas capas que el frente."""
    d = np.arange(0, fondo + 0.01, 0.25); X = np.full_like(d, xb); h = obra.altura(X, d, *av); o0 = obra.original(X, d); u = np.linspace(0, 1, 60) ** 1.4; ny, nx = len(u), len(d)
    D, U = np.meshgrid(d, u); Z = h + (bajo - 0.5 - h) * U; prof = (o0 - Z) * np.where(o0 > 1, 14 / (14 + o0 * 0.55), 1); co = np.stack([np.full_like(D, xb), D, Z], -1).reshape(-1, 3)
    ob = bpy.data.objects.get('costado')
    if ob: v = ob.data; bpy.data.objects.remove(ob); bpy.data.meshes.remove(v)
    k = np.arange(nx * ny).reshape(ny, nx); q = np.stack([k[:-1, :-1], k[1:, :-1], k[1:, 1:], k[:-1, 1:]], -1).reshape(-1, 4); me = bpy.data.meshes.new('costado'); me.from_pydata(co.tolist(), [], q.tolist()); me.materials.append(mat); me.attributes.new('prof', 'FLOAT', 'POINT').data.foreach_set('value', prof.ravel().astype(np.float32)); ob = bpy.data.objects.new('costado', me); bpy.context.scene.collection.objects.link(ob)
def main(a):
    W, H, carpeta, por = int(a[0]), int(a[1]), a[2], int(a[3]); oficios = [int(i) for i in a[4].split(',')]; solo = [int(i) for i in a[5:]]
    sc = bpy.context.scene; r = sc.render; r.engine = 'BLENDER_EEVEE' if bpy.app.version[0] >= 5 else 'BLENDER_EEVEE_NEXT'; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100; ev = sc.eevee; ev.use_raytracing = False; ev.use_shadows = True; ev.shadow_ray_count = 2; ev.shadow_step_count = 6
    e = Estado()
    for m in bpy.data.materials:
        if m.use_nodes and m.node_tree.nodes.get('corte'): m['obra'] = 'C'
    pases, lim = plano(); sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
    # fuera lo que no es la obra: ciudad, cerros, edificio, campo y piedras
    fuera = ('cerros', 'lejos', 'lado', 'plaza', 'calle', 'sardinel', 'eje', 'matas', 'rocas', 'arboles'); bpy.data.batch_remove([o for o in bpy.data.objects if o.name.split('.')[0] in fuera]); quita = obra.familia(bpy.data.objects['EDIFICIO'])
    for o in quita: o.hide_render = True
    # la grúa no entra en la caja del edificio: se quita entera en vez de dejarla cortada
    grua = [o for o in bpy.data.objects if o.type == 'MESH' and o not in quita and max((o.matrix_world @ Vector(c)).z for c in o.bound_box) > 21]
    print('GRUA', len(grua), sorted({o.name.split('.')[0] for o in grua})[:12])
    w = bpy.data.worlds.new('Papel'); w.use_nodes = True; sc.world = w; fo = w.node_tree.nodes['Background']
    so = bpy.data.objects['SOL']; cam = bpy.data.objects['CAM']; cam.data.type = 'ORTHO'; cam.data.clip_start = 1; cam.data.clip_end = 900
    papel = (*lineal('f8f7f4'), 1); cielo_ok = bpy.data.worlds['Cielo']
    for of in oficios:
        d = os.path.join(AQUI, carpeta, str(of + 1)); os.makedirs(d, exist_ok=True); x0, x1, fon, z0, z1, giro, sube = CAJAS[of]; bordes = (x0, x1, fon, z0)
        for v, i in lim: v.outputs[0].default_value = bordes[i]
        for k in (solo or range(por)):
            f = os.path.join(d, f'{k:04d}')
            if os.path.exists(f + '_c.png') and os.path.exists(f + '_l.png'): continue
            q = of + min(0.999, (k + 0.5) / por); t0 = time.time()
            sc.world = cielo_ok; e.pon(9.6, q, 1.0, ((0, -50, 10), (0, 0, 0), 0.3, 0.5, 0.5)); sc.world = w
            for o in quita: o.hide_render = True
            for o in grua: o.hide_render = True
            for o in obra.familia(e.de('C', 'exD')): o.hide_render = of != 1   # la excavadora de demolición solo sale en la suya
            av = obra.entre(obra.MOV['corte'], q / 0.02)['av']; tr = lambda x, a, b: float(obra.paso(a, b, x)); costado(x1 - 0.02 if giro > 0 else x0 + 0.02, giro < 0, (tr(av[2], .02, .95), tr(av[3], 0, .3), tr(av[6], 0, .15)), fon, z0, bpy.data.materials['M cara#ffffff'])
            g, s = math.radians(giro), math.radians(sube); dr = Vector((math.sin(g) * math.cos(s), -math.cos(g) * math.cos(s), math.sin(s)))
            # encuadre: la caja completa, centrada y con aire
            de = Vector((math.cos(g), math.sin(g), 0)); ar = dr.cross(de); esq = [Vector((x, y, z)) for x in (x0, x1) for y in (0, fon) for z in (z0, z1)]; U = [p.dot(de) for p in esq]; V = [p.dot(ar) for p in esq]; ancho = max(max(U) - min(U), (max(V) - min(V)) * W / H) * 1.05; m = de * (max(U) + min(U)) / 2 + ar * (max(V) + min(V)) / 2
            cam.location = m + dr * 300; cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = dr.to_track_quat('Z', 'Y'); cam.data.sensor_fit = 'HORIZONTAL'; cam.data.ortho_scale = ancho; cam.data.shift_x = cam.data.shift_y = 0
            sd = Vector((-0.45, -0.65, 1.0)).normalized(); so.rotation_mode = 'QUATERNION'; so.rotation_quaternion = sd.to_track_quat('Z', 'Y'); so.data.energy = 2.15; so.data.color = (1, 1, 1); sc.view_settings.exposure = 0
            for p in (0, 1):
                for v in pases: v.outputs[0].default_value = p
                fo.inputs[0].default_value = (0.42, 0.42, 0.42, 1) if p else papel; fo.inputs[1].default_value = 1.0 if p else 0.5
                ev.taa_render_samples = 8 if p else 16; r.film_transparent = not p
                r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGB' if p else 'RGBA'; r.filepath = f + ('_l.png' if p else '_c.png'); bpy.ops.render.render(write_still=True)
            print('CUADRO', of + 1, k, round(time.time() - t0, 1), 's', flush=True)
if __name__ == '__main__': main(sys.argv[sys.argv.index('--') + 1:])
