"""CASMEL: la construcción de la portada con aspecto de maqueta técnica. Solo el edificio, sobre fondo blanco.
Uso: blender -b obra.blend -P revit_portada.py -- <ancho> <alto> <carpeta> <cuadros en total> [cuadros...]
Salen NNNN_c.png (color) y NNNN_l.png (normales), que une montar_revit_portada.sh."""
import bpy, os, sys, math, time
from mathutils import Vector
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import obra, revit
from obra import Estado, lineal, EDIF, suave, caja, M
FIN = 9.6
def main(a):
    W, H, carpeta, por = int(a[0]), int(a[1]), a[2], int(a[3]); solo = [int(i) for i in a[4:]]; d = os.path.join(AQUI, carpeta); os.makedirs(d, exist_ok=True)
    sc = bpy.context.scene; r = sc.render; r.engine = 'BLENDER_EEVEE' if bpy.app.version[0] >= 5 else 'BLENDER_EEVEE_NEXT'; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100; ev = sc.eevee; ev.use_raytracing = False; ev.use_shadows = True; ev.shadow_ray_count = 2; ev.shadow_step_count = 6
    e = Estado(); ex, ey = EDIF
    # fuera todo lo que no es el edificio: ciudad, cerros, campo, jardineras (P32), postes (P39) y barrio (P40)
    otros = ('cerros', 'lejos', 'lado', 'plaza', 'calle', 'sardinel', 'eje', 'matas', 'rocas', 'arboles', 'jardin'); sobra = [o for o in bpy.data.objects if o.name.split('.')[0] in otros] + [q for k in ('P32', 'P39', 'P40') for q in obra.familia(e.tops[k])]; bpy.data.batch_remove(list(set(sobra)))
    caja('base', [(84, 0.7, 36, 0, -0.36, -4)], M('losas#ffffff'), bpy.data.objects['EDIFICIO'])
    pases, lim = revit.plano(); sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
    for v, i in lim: v.outputs[0].default_value = (-1e5, 1e5, 1e5, -1e5)[i]     # sin caja de sección
    queda = set(obra.familia(bpy.data.objects['EDIFICIO'])); quita = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE') and o not in queda] + obra.familia(e.de('P', 'g1')) + obra.familia(e.de('P', 'g2'))
    w = bpy.data.worlds.new('Papel'); w.use_nodes = True; fo = w.node_tree.nodes['Background']; cielo = bpy.data.worlds['Cielo']
    so = bpy.data.objects['SOL']; cam = bpy.data.objects['CAM']; cam.data.type = 'ORTHO'; cam.data.clip_start = 1; cam.data.clip_end = 900
    for k in (solo or range(por)):
        f = os.path.join(d, f'{k:04d}')
        if os.path.exists(f + '_c.png') and os.path.exists(f + '_l.png'): continue
        t = FIN * k / (por - 1); t0 = time.time(); sc.world = cielo; e.pon(t, 0, 1.0, ((0, -50, 10), (0, 0, 0), 0.3, 0.5, 0.5)); sc.world = w
        for o in quita: o.hide_render = True
        for o in bpy.data.objects:
            if o.type == 'LIGHT' and o != so: o.hide_render = True
        # la cámara gira despacio mientras sube la obra y termina casi de frente, para que se lea el logo
        u = suave(t, 0, FIN); g, s = math.radians(-44 + 20 * u), math.radians(24 - 9 * u); dr = Vector((math.sin(g) * math.cos(s), -math.cos(g) * math.cos(s), math.sin(s))); de = Vector((math.cos(g), math.sin(g), 0)); ar = dr.cross(de)
        m = Vector((ex, ey + 4, 27)); cam.location = m + dr * 300; cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = dr.to_track_quat('Z', 'Y'); cam.data.sensor_fit = 'HORIZONTAL'; cam.data.ortho_scale = 92; cam.data.shift_x = cam.data.shift_y = 0
        sd = Vector((-0.75, -0.65, 1.0)).normalized(); so.rotation_mode = 'QUATERNION'; so.rotation_quaternion = sd.to_track_quat('Z', 'Y'); so.data.energy = 2.15; so.data.color = (1, 1, 1); sc.view_settings.exposure = 0
        for p in (0, 1):
            for v in pases: v.outputs[0].default_value = p
            fo.inputs[0].default_value = (0.42, 0.42, 0.42, 1) if p else (*lineal('f8f7f4'), 1); fo.inputs[1].default_value = 1.0 if p else 0.5
            ev.taa_render_samples = 8 if p else 16; r.film_transparent = not p; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGB' if p else 'RGBA'; r.filepath = f + ('_l.png' if p else '_c.png'); bpy.ops.render.render(write_still=True)
        print('CUADRO', k, round(time.time() - t0, 1), 's', flush=True)
if __name__ == '__main__': main(sys.argv[sys.argv.index('--') + 1:])
