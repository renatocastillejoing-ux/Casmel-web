"""Maquinaria de CASMEL modelada por código. Coordenadas como en la web: x adelante, y arriba, z al costado."""
import bpy, bmesh, math
from mathutils import Vector, Matrix
B = lambda x, y, z: Vector((x, -z, y))
class Pieza:
    """Junta volúmenes por material y los convierte en una malla con cantos biselados."""
    def __init__(s): s.m = {}
    def bm(s, mat): return s.m.setdefault(mat, bmesh.new())
    def _suma(s, mat, V, F, bisel, seg=2):
        t = bmesh.new(); vs = [t.verts.new(p) for p in V]
        for f in F: t.faces.new([vs[i] for i in f])
        bmesh.ops.recalc_face_normals(t, faces=t.faces)
        if bisel: bmesh.ops.bevel(t, geom=[e for e in t.edges if e.calc_face_angle(0) > 0.5], offset=bisel, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
        me = bpy.data.meshes.new('t'); t.to_mesh(me); t.free(); s.bm(mat).from_mesh(me); bpy.data.meshes.remove(me)
    def perfil(s, mat, pts, ancho, z=0, bisel=0.03):
        n = len(pts); V = [B(x, y, z - ancho / 2) for x, y in pts] + [B(x, y, z + ancho / 2) for x, y in pts]
        s._suma(mat, V, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], bisel)
    def caja(s, mat, w, h, d, x, y, z, bisel=0.015, giro=0):
        c, q = math.cos(giro), math.sin(giro); s.perfil(mat, [(x + a * c - b * q, y + a * q + b * c) for a, b in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))], d, z, bisel)
    def tubo(s, mat, a, b, r, n=14, bisel=0):
        a, b = B(*a), B(*b); d = (b - a).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); V = [p + (u * math.cos(t) + w * math.sin(t)) * r for p in (a, b) for t in (2 * math.pi * i / n for i in range(n))]
        s._suma(mat, V, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], bisel, 1)
    def disco(s, mat, x, y, z, r, ancho, n=32, bisel=0.02): s.tubo(mat, (x, y, z - ancho / 2), (x, y, z + ancho / 2), r, n, bisel)
    def pone(s, nombre, padre, M):
        r = []
        for mat, bm in s.m.items():
            me = bpy.data.meshes.new(nombre); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38)); me.materials.append(mat if isinstance(mat, bpy.types.Material) else M(mat)); o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o); o.parent = padre; r.append(o)
        return r
AM, OS, GO, CR, NE = 'acero#d8920c', 'acero#2a2c2f', 'acero#1c1c1c', 'acero#d5d8da', 'acero#15181d'
def oruga(p, L, R, ancho, z):
    peri = 2 * L + 2 * math.pi * R; n = 44
    def en(s):
        s %= peri
        if s < L: return -L / 2 + s, 0, 0
        s -= L
        if s < math.pi * R: a = -math.pi / 2 + s / R; return L / 2 + math.cos(a) * R, R + math.sin(a) * R, a + math.pi / 2
        s -= math.pi * R
        if s < L: return L / 2 - s, 2 * R, math.pi
        s -= L; a = math.pi / 2 + s / R; return -L / 2 + math.cos(a) * R, R + math.sin(a) * R, a + math.pi / 2
    for i in range(n):
        x, y, g = en(i * peri / n); p.caja(OS, peri / n * 0.9, 0.05, ancho, x, y, z, 0.006, g); nx, ny = math.sin(g), -math.cos(g); p.caja(OS, 0.025, 0.05, ancho, x + nx * 0.045, y + ny * 0.045, z, 0, g); p.caja(NE, peri / n * 0.7, 0.07, 0.2, x - nx * 0.05, y - ny * 0.05, z, 0, g)
    p.perfil(OS, [(-L / 2, R - 0.16), (L / 2, R - 0.16), (L / 2 - 0.15, R + 0.17), (-L / 2 + 0.15, R + 0.17)], ancho * 0.62, z, 0.03)
    for x in (-L / 2, L / 2): p.disco(NE, x, R, z, R * 0.78, ancho * 0.4); p.disco(AM, x, R, z, R * 0.40, ancho * 0.7); p.disco(OS, x, R, z, R * 0.18, ancho * 0.8)
    for i in range(7): p.disco(OS, -L / 2 + 0.42 + i * (L - 0.84) / 6, 0.15, z, 0.12, ancho * 0.72, 18)
    for x in (-0.6, 0.6): p.disco(OS, x, 2 * R - 0.12, z, 0.08, ancho * 0.6, 14)
def excavadora(ejes, M, vid):
    raiz, torre, pluma, brazo, cuchara = ejes
    p = Pieza(); oruga(p, 3.2, 0.44, 0.6, 1.15); oruga(p, 3.2, 0.44, 0.6, -1.15); p.perfil(OS, [(-1.0, 0.45), (1.0, 0.45), (0.7, 0.82), (-0.7, 0.82)], 1.9, 0, 0.05); p.tubo(OS, (0, 0.8, 0), (0, 1.08, 0), 0.72, 36, 0.02); p.pone('oruga', raiz, M)
    p = Pieza()
    p.perfil(OS, [(-2.1, 1.06), (1.42, 1.06), (1.5, 1.14), (1.5, 1.26), (-2.1, 1.26)], 2.44, 0, 0.03)                         # bastidor
    p.perfil(OS, [(-2.0, 1.12), (-2.0, 2.02), (-2.28, 2.02), (-2.52, 1.86), (-2.60, 1.5), (-2.50, 1.12)], 2.46, 0, 0.10)      # contrapeso
    p.perfil(AM, [(-1.98, 1.27), (0.0, 1.27), (0.0, 1.98), (-0.12, 2.12), (-1.98, 2.12)], 1.42, -0.51, 0.045)                  # casa de motor
    p.perfil(AM, [(-1.98, 1.27), (-0.02, 1.27), (-0.02, 1.86), (-1.98, 1.86)], 0.98, 0.73, 0.04)
    p.perfil(AM, [(0.02, 1.27), (1.42, 1.27), (1.42, 1.62), (1.2, 1.72), (0.02, 1.72)], 0.72, -0.86, 0.04)                      # tanque
    p.perfil(AM, [(-1.7, 2.12), (-0.4, 2.12), (-0.5, 2.26), (-1.62, 2.26)], 1.1, -0.45, 0.04)                                  # capó
    for i in range(9): p.caja(NE, 0.028, 0.34, 0.012, -1.72 + i * 0.085, 1.62, 1.222, 0); p.caja(NE, 0.028, 0.42, 0.012, -1.72 + i * 0.085, 1.68, -1.222, 0)
    for x in (-0.98, -0.5): p.caja(NE, 0.012, 0.52, 0.012, x, 1.56, 1.222, 0); p.caja(NE, 0.012, 0.7, 0.012, x, 1.64, -1.222, 0)
    for x in (-0.86, -0.36): p.caja(OS, 0.1, 0.03, 0.03, x, 1.6, 1.23, 0.005); p.caja(OS, 0.1, 0.03, 0.03, x, 1.6, -1.23, 0.005)
    p.tubo(NE, (-1.5, 2.2, -0.75), (-1.5, 2.72, -0.75), 0.055); p.tubo(NE, (-1.5, 2.70, -0.75), (-1.58, 2.82, -0.75), 0.055); p.tubo(OS, (-0.75, 2.24, -0.2), (-0.75, 2.4, -0.2), 0.12, 20, 0.02)
    # barandas y peldaños
    bar = [((-1.95, 2.1, -1.17), (-1.95, 2.62, -1.17)), ((-1.95, 2.62, -1.17), (-0.1, 2.62, -1.17)), ((-0.1, 2.62, -1.17), (0.12, 2.3, -1.17)), ((0.12, 2.3, -1.17), (1.3, 2.05, -1.17)), ((1.3, 2.05, -1.17), (1.38, 1.62, -1.17)), ((-1.0, 2.1, -1.17), (-1.0, 2.62, -1.17)), ((-1.95, 2.36, -1.17), (-0.05, 2.36, -1.17)), ((-0.08, 2.1, -1.17), (-0.08, 2.62, -1.17)), ((-1.95, 2.62, -1.17), (-1.95, 2.62, 0.05)), ((-1.95, 2.62, 0.05), (-1.95, 2.1, 0.05))]
    for a, b in bar: p.tubo(OS, a, b, 0.018, 8)
    # cabina
    z0, z1 = 0.27, 1.21; per = [(0.08, 1.27), (1.32, 1.27), (1.46, 1.95), (1.16, 3.02), (0.08, 3.02)]; pil = 0.045
    p.perfil(AM, [(0.04, 1.27), (1.36, 1.27), (1.42, 1.56), (0.04, 1.56)], 0.98, 0.74, 0.03)
    for z in (z0, z1):
        for a, b in zip(per, per[1:] + per[:1]): p.tubo(OS if z else AM, (*a, z), (*b, z), pil, 8)
        p.tubo(OS, (0.62, 1.4, z), (0.62, 3.0, z), pil * 0.9, 8)
    for x, y in per[2:]: p.tubo(OS, (x, y, z0), (x, y, z1), pil, 8)
    p.perfil(AM, [(0.0, 3.02), (1.2, 3.02), (1.14, 3.12), (0.06, 3.14)], 1.04, 0.74, 0.03)
    p.caja(NE, 0.5, 0.14, 0.5, 0.5, 1.72, 0.74, 0.04); p.caja(NE, 0.14, 0.75, 0.48, 0.28, 2.12, 0.74, 0.05, 0.12); p.caja(NE, 0.16, 0.24, 0.3, 0.2, 2.58, 0.74, 0.04); p.caja(NE, 0.1, 0.5, 0.12, 0.92, 1.85, 0.46, 0.02); p.caja(NE, 0.1, 0.5, 0.12, 0.92, 1.85, 1.02, 0.02)
    for z in (0.4, 1.08): p.caja(NE, 0.08, 0.1, 0.16, 1.2, 3.18, z, 0.015); p.caja(CR, 0.012, 0.08, 0.13, 1.245, 3.18, z, 0)
    p.tubo(OS, (1.40, 2.5, 1.24), (1.62, 2.55, 1.42), 0.014, 8); p.caja(NE, 0.03, 0.34, 0.2, 1.62, 2.42, 1.44, 0.01)
    vi = [(a[0], a[1]) for a in per]
    for z in (z0, z1): p.perfil(vid, [(0.1, 1.58), (1.36, 1.58), (1.43, 1.95), (1.14, 3.0), (0.1, 3.0)], 0.012, z, 0)
    p.perfil(vid, [(1.37, 1.58), (1.385, 1.58), (1.455, 1.95), (1.155, 3.0), (1.14, 3.0), (1.44, 1.95)], 0.9, 0.74, 0); p.perfil(vid, [(0.08, 1.95), (0.092, 1.95), (0.092, 3.0), (0.08, 3.0)], 0.9, 0.74, 0)
    for z in (-0.42, 0.12): p.perfil(OS, [(0.55, 1.2), (1.45, 1.2), (1.3, 1.62), (0.95, 1.82), (0.7, 1.72)], 0.08, z, 0.015)          # orejas de la pluma
    p.pone('torre', torre, M)
    p = Pieza(); p.perfil(AM, [(-0.18, -0.16), (0.12, -0.2), (0.9, 0.62), (1.75, 1.5), (2.55, 1.88), (4.16, 2.22), (4.24, 2.42), (4.1, 2.52), (2.9, 2.46), (1.75, 2.36), (1.1, 1.78), (0.35, 0.72), (-0.16, 0.16)], 0.42, 0, 0.022)
    p.disco(OS, 0, 0, 0, 0.13, 0.54); p.disco(OS, 4.1, 2.35, 0, 0.11, 0.5); p.disco(OS, 1.9, 1.75, 0, 0.09, 0.86); 
    for z in (-0.1, 0.1): p.perfil(AM, [(1.7, 2.3), (2.15, 2.36), (2.0, 2.74), (1.82, 2.72)], 0.05, z, 0.01)
    for k, z in enumerate((-0.15, -0.05, 0.05, 0.15)):
        ru = [(0.2, 0.62), (1.05, 1.86), (1.8, 2.44), (2.9, 2.54), (4.0, 2.60)]
        for a, b in zip(ru, ru[1:]): p.tubo(NE, (*a, z), (*b, z), 0.02, 8)
    p.caja(NE, 0.12, 0.12, 0.1, 1.85, 1.5, 0.27, 0.02); p.pone('pluma', pluma, M)
    p = Pieza(); p.perfil(AM, [(-0.42, 0.72), (-0.26, 0.86), (0.02, 0.8), (0.24, 0.1), (0.24, -0.5), (0.15, -2.46), (-0.05, -2.5), (-0.12, -2.4), (-0.24, -0.3), (-0.22, 0.12)], 0.30, 0, 0.02)
    p.disco(OS, 0, 0, 0, 0.10, 0.52); p.disco(OS, 0.05, -2.4, 0, 0.075, 0.46); p.disco(OS, -0.3, 0.74, 0, 0.07, 0.42)
    for z in (-0.12, 0.12): p.perfil(AM, [(0.18, 0.1), (0.42, -0.02), (0.42, -0.2), (0.2, -0.42)], 0.04, z, 0.008)
    p.pone('brazo', brazo, M)
    p = Pieza(); ex = [(0.16, 0.12), (0.30, -0.05), (0.27, -0.40), (0.10, -0.80), (-0.22, -1.08), (-0.58, -1.16), (-0.98, -0.86)]; ins = [(-0.95, -0.82), (-0.56, -1.09), (-0.22, -1.01), (0.05, -0.76), (0.20, -0.38), (0.22, -0.06), (0.10, 0.05)]
    p.perfil(OS, ex + ins, 1.10, 0, 0.006)
    for z in (-0.54, 0.54): p.perfil(OS, ex + [(-0.92, -0.72), (-0.35, -0.36), (-0.08, 0.10)], 0.045, z, 0.008)
    for z in (-0.17, 0.17): p.perfil(OS, [(-0.14, 0.14), (0.40, 0.10), (0.38, -0.2), (0.24, -0.4), (0.05, -0.2)], 0.05, z, 0.01)
    for z in (-0.46, -0.23, 0, 0.23, 0.46): p.perfil(CR, [(-0.90, -0.94), (-0.86, -0.84), (-1.02, -0.74), (-1.20, -0.63), (-1.06, -0.82)], 0.10, z, 0.012)
    for x, y in ((0.28, -0.3), (-0.05, -0.93), (-0.45, -1.13)): p.caja(OS, 0.12, 0.03, 1.12, x, y, 0, 0.005, 1.2 if x > 0.2 else 0.7 if x > -0.2 else 0.2)
    p.pone('cuchara', cuchara, M)
    # cilindros: (pieza A, punto, pieza B, punto, radio)
    for a, pa, b, pb, r in ((torre, (1.36, 1.36, 0.19), pluma, (1.9, 1.75, 0.37), 0.085), (torre, (1.36, 1.36, -0.49), pluma, (1.9, 1.75, -0.37), 0.085), (pluma, (1.92, 2.68, 0), brazo, (-0.3, 0.76, 0), 0.085), (brazo, (0.38, -0.12, 0), cuchara, (0.33, 0.03, 0), 0.07)):
        for t, (mat, rr) in enumerate(((AM, r), (CR, r * 0.58))):
            q = Pieza(); q.tubo(mat, (0, 0, 0), (0, 1, 0), rr, 22)
            if t == 0: q.tubo(OS, (0, 0.94, 0), (0, 1.0, 0), rr * 1.14, 22)
            for o in q.pone('piston', None, M): o['A'] = a.name; o['pa'] = pa; o['B'] = b.name; o['pb'] = pb; o['vastago'] = t
def acomoda_pistones():
    bpy.context.view_layer.update()
    for o in bpy.data.objects:
        if 'vastago' not in o: continue
        a, b = bpy.data.objects[o['A']].matrix_world @ B(*o['pa']), bpy.data.objects[o['B']].matrix_world @ B(*o['pb']); d = b - a; L = d.length; k = L * 0.58; o.rotation_mode = 'QUATERNION'
        if o['vastago']: o.location = b; o.rotation_quaternion = (-d).to_track_quat('Z', 'Y'); o.scale = (1, 1, L - k * 0.9)
        else: o.location = a; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); o.scale = (1, 1, k)
def rueda(p, x, z, s, R=0.55, a=0.34):
    p.disco(GO, x, R, z, R, a, 48, 0.05); n = 30
    for i in range(n): t = 2 * math.pi * i / n; p.caja(GO, 0.055, 0.03, a * 0.9, x + math.cos(t) * R, R + math.sin(t) * R, z, 0, t + math.pi / 2)
    p.disco(CR, x, R, z + s * a * 0.42, R * 0.56, 0.08, 32, 0.015); p.disco(OS, x, R, z + s * a * 0.50, R * 0.42, 0.06, 28, 0.01); p.disco(CR, x, R, z + s * a * 0.60, R * 0.20, 0.12, 20, 0.015)
    for i in range(10): t = 2 * math.pi * i / 10; p.disco(CR, x + math.cos(t) * R * 0.31, R + math.sin(t) * R * 0.31, z + s * a * 0.62, 0.022, 0.05, 6, 0)
def volquete(raiz, M, vid):
    p = Pieza(); BL = 'acero#e9e7e2'
    for x in (-2.45, -1.15, 2.45):
        for s in (-1, 1): rueda(p, x, s * 1.02, s); (rueda(p, x, s * 0.68, s) if x < 0 else None)
        p.tubo(OS, (x, 0.55, -1), (x, 0.55, 1), 0.09)
    for z in (-0.42, 0.42): p.caja(OS, 6.7, 0.26, 0.09, -0.05, 0.92, z, 0.01)
    p.disco(OS, 0.75, 0.72, -0.95, 0.3, 0.9, 28); p.caja(OS, 0.9, 0.46, 0.5, 0.75, 0.72, 0.92, 0.04); p.tubo(OS, (-2.3, 0.62, 0), (0.6, 0.72, 0), 0.055)
    # cabina
    p.perfil(BL, [(1.42, 1.0), (1.78, 1.0), (1.92, 1.24), (2.95, 1.24), (3.10, 1.0), (3.46, 1.0), (3.52, 1.75), (3.50, 1.95), (1.42, 1.95)], 2.34, 0, 0.06)
    p.perfil(BL, [(1.42, 2.72), (3.18, 2.72), (3.05, 2.92), (1.55, 2.98), (1.42, 2.9)], 2.30, 0, 0.06); p.perfil(BL, [(1.42, 1.9), (1.95, 1.9), (1.95, 2.76), (1.42, 2.76)], 2.30, 0, 0.04)
    for z in (-1.1, 1.1): p.tubo(BL, (3.46, 1.92, z), (3.15, 2.76, z), 0.05, 8); p.perfil(vid, [(1.95, 1.93), (3.42, 1.93), (3.14, 2.74), (1.95, 2.74)], 0.015, z, 0)
    p.perfil(vid, [(3.45, 1.93), (3.47, 1.93), (3.17, 2.74), (3.15, 2.74)], 2.14, 0, 0)
    p.perfil(NE, [(3.22, 2.72), (3.42, 2.66), (3.44, 2.70), (3.2, 2.84)], 2.2, 0, 0.01)
    for i in range(5): p.caja(NE, 0.03, 0.05, 1.5, 3.53, 1.26 + i * 0.11, 0, 0.005)
    p.perfil(OS, [(3.1, 0.55), (3.62, 0.55), (3.66, 0.95), (3.1, 0.98)], 2.36, 0, 0.05)
    for s in (-1, 1): p.caja(CR, 0.03, 0.18, 0.36, 3.665, 0.78, s * 0.88, 0.01); p.tubo(OS, (3.3, 2.6, s * 1.15), (3.42, 2.6, s * 1.40), 0.018, 8); p.caja(NE, 0.09, 0.46, 0.22, 3.42, 2.32, s * 1.42, 0.03); p.caja(NE, 0.012, 0.7, 0.01, 1.98, 1.6, s * 1.172, 0); p.caja(NE, 0.14, 0.03, 0.03, 2.12, 1.72, s * 1.18, 0.005); p.caja(OS, 0.4, 0.05, 0.3, 1.6, 0.62, s * 1.05, 0.01); p.caja(OS, 1.0, 0.02, 0.4, 2.45, 1.18, s * 1.0, 0)
    p.caja(NE, 0.5, 0.12, 0.45, 2.4, 1.9, -0.55, 0.03); p.caja(NE, 0.13, 0.75, 0.45, 2.15, 2.2, -0.55, 0.04); p.caja(NE, 0.5, 0.12, 0.45, 2.4, 1.9, 0.55, 0.03); p.caja(NE, 0.13, 0.75, 0.45, 2.15, 2.2, 0.55, 0.04); p.tubo(CR, (1.3, 0.9, -0.95), (1.3, 2.95, -0.95), 0.07)
    # tolva
    p.caja(AM, 4.4, 0.1, 2.2, -1.2, 1.2, 0, 0.02)
    for s in (-1, 1):
        p.caja(AM, 4.4, 1.2, 0.05, -1.2, 1.8, s * 1.15, 0.008); p.caja(AM, 4.5, 0.12, 0.14, -1.2, 2.42, s * 1.18, 0.02); p.caja(AM, 4.4, 0.1, 0.12, -1.2, 1.28, s * 1.19, 0.015)
        for i in range(8): p.caja(AM, 0.09, 1.1, 0.1, -3.25 + i * 0.585, 1.84, s * 1.21, 0.012)
    p.caja(AM, 0.06, 1.5, 2.3, 1.02, 1.95, 0, 0.015); p.perfil(AM, [(0.98, 2.62), (1.7, 2.98), (1.74, 3.04), (0.98, 2.7)], 2.3, 0, 0.01); p.caja(AM, 0.06, 1.12, 2.24, -3.42, 1.78, 0, 0.012, 0.05)
    for z in (-0.8, 0, 0.8): p.caja(AM, 0.08, 1.0, 0.1, -3.48, 1.76, z, 0.01, 0.05)
    p.caja(OS, 0.06, 0.16, 2.2, -3.5, 0.86, 0, 0.01)
    for s in (-1, 1): p.caja('acero#a81a10', 0.03, 0.1, 0.26, -3.54, 0.86, s * 0.86, 0.005); p.caja(GO, 0.02, 0.5, 0.6, -3.12, 0.55, s * 0.85, 0)
    p.pone('volquete', raiz, M)
def rodillo(raiz, M):
    """Rodillo tándem: avanza a lo largo de z."""
    p = Pieza()
    for z in (-1.6, 1.6):
        p.tubo(CR, (-1, 0.72, z), (1, 0.72, z), 0.72, 56, 0.025)
        for s in (-1, 1): p.tubo(OS, (s * 0.98, 0.72, z), (s * 1.02, 0.72, z), 0.52, 40); p.tubo(AM, (s * 1.0, 0.72, z), (s * 1.1, 0.72, z), 0.2, 24); p.caja(AM, 0.09, 0.86, 0.42, s * 1.12, 1.08, z, 0.02)
        p.caja(AM, 2.33, 0.16, 0.5, 0, 1.52, z, 0.03); p.caja(OS, 2.0, 0.05, 0.06, 0, 1.42, z + math.copysign(0.72, z), 0.008)
    for z, l, h in ((1.45, 1.75, 0.62), (-1.35, 1.6, 0.5)): p.caja(AM, 1.6, h, l, 0, 1.62 + h / 2 - 0.1, z, 0.07)
    for i in range(8): p.caja(NE, 0.012, 0.3, 0.04, 0.806, 1.85, 1.0 + i * 0.1, 0); p.caja(NE, 0.012, 0.3, 0.04, -0.806, 1.85, 1.0 + i * 0.1, 0)
    p.caja(OS, 1.5, 0.12, 1.5, 0, 1.18, 0.05, 0.02); p.caja(AM, 1.5, 0.5, 0.5, 0, 0.95, 0.05, 0.04)
    p.caja(NE, 0.5, 0.14, 0.48, 0, 1.72, 0.1, 0.04); p.caja(NE, 0.48, 0.6, 0.12, 0, 2.02, 0.36, 0.05); p.caja(OS, 0.4, 0.55, 0.4, 0, 1.45, 0.1, 0.02); p.caja(AM, 0.9, 0.55, 0.22, 0, 1.75, -0.55, 0.05); p.tubo(NE, (0, 2.0, -0.45), (0, 2.12, -0.3), 0.19, 24)
    for x in (-0.72, 0.72):
        for z in (-0.65, 0.75): p.tubo(OS, (x, 1.2, z), (x, 3.12, z), 0.03, 10)
        p.tubo(OS, (x, 1.9, -0.65), (x, 1.9, 0.75), 0.02, 8)
    p.caja(AM, 1.75, 0.09, 2.0, 0, 3.17, 0.05, 0.04)
    for x in (-0.6, 0.6): p.caja(CR, 0.2, 0.12, 0.05, x, 1.95, 2.34, 0.01); p.caja(CR, 0.2, 0.12, 0.05, x, 1.85, -2.17, 0.01)
    p.pone('rodillo', raiz, M)
