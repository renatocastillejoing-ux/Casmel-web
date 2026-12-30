"""CASMEL: la obra se construye de verdad. Nada aparece de la nada: columnas y losas se vacían piso por piso, con fierros y puntales,
y los paneles, ventanas, triángulos y letras esperan apilados en el terreno y suben colgados hasta su sitio.
Al terminar (FIN) se muestran las piezas originales, así el bucle final no cambia."""
import bpy, bmesh, math, random, numpy as np
from mathutils import Matrix, Vector
import obra
from obra import M, familia
FIN = 12.0; X, Y = obra.EDIF
def s5(u): u = min(1.0, max(0.0, u)); return u ** 3 * (u * (u * 6 - 15) + 10)
def une(partes, nombre, ancla=None):
    """partes: [(bmesh en coordenadas del mundo, material, color)] -> objetos con el origen común en el ancla"""
    r = []
    for bm, mats, col in partes:
        me = bpy.data.meshes.new(nombre); bm.transform(Matrix.Translation(-Vector(ancla))); bm.to_mesh(me); bm.free()
        for m in mats: me.materials.append(m)
        o = bpy.data.objects.new(nombre, me); o.color = col; o.location = ancla; bpy.context.scene.collection.objects.link(o); r.append(o)
    return r
def mundo(o): bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world); return bm
def trocea(o, xs, zs, cara=None):
    """Corta la malla por los planos x y z (relativos al edificio) y devuelve {(columna, piso): bmesh}. cara: 'frente' o 'resto'."""
    bm = mundo(o)
    for v, no, base in [(x, (1, 0, 0), X) for x in xs] + [(z, (0, 0, 1), 0) for z in zs]: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=[(v + base) * k for k in no], plane_no=no, dist=1e-4)
    cel = {}
    for f in bm.faces:
        c = f.calc_center_median(); fr = f.normal.y < -0.5 and c.y < Y + 0.6
        if cara and (cara == 'frente') != fr: continue
        cel.setdefault((sum(c.x - X > x for x in xs), sum(c.z > z for z in zs)), []).append(f.index)
    r = {}
    for k, l in cel.items():
        b = bm.copy(); l = set(l); bmesh.ops.delete(b, geom=[f for f in b.faces if f.index not in l], context='FACES'); r[k] = b
    bm.free(); return r
def cajas(nombre, cs, mat, ancla):
    """cs en metros del edificio: (x0, x1, y0, y1, z0, z1)"""
    bm = bmesh.new()
    for a, b, c, d, e, f in cs: bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((X + (a + b) / 2, Y + (c + d) / 2, (e + f) / 2)) @ Matrix.Diagonal((b - a, d - c, f - e, 1)))
    return une([(bm, [mat], (1, 1, 1, 1))], nombre, (X + ancla[0], Y + ancla[1], ancla[2]))[0]
class Obra:
    def __init__(s):
        s.vacia, s.iza, s.quita = [], [], []; B = bpy.data; pe = B.objects['EDIFICIO']; bpy.context.view_layer.update(); ids = {o['id']: o for o in B.objects if 'id' in o}; rg = random.Random(4)
        libre = {q for k in ('P30', 'P31', 'P32', 'P39', 'P40') for q in familia(ids[k])}; s.orig = [o for o in pe.children_recursive if o.type == 'MESH' and o not in libre and o.name.split('.')[0] not in ('jardin', 'zocalo')]; s.luz = [(o, o.data.energy) for o in B.objects if o.type == 'LIGHT' and o.name.startswith('luz vestibulo')]
        por = lambda n: [o for o in s.orig if o.name.split('.')[0] == n]; mall = lambda k: [q for q in familia(ids[k]) if q.type == 'MESH']; con, fie, pun = M('concreto#e8e4dc'), M('acero#6b3f2a'), M('acero#c9762c'); s.cab = M('acero#2e3135')
        # ---- esqueleto: losas existentes más dos bajas
        bm = mundo(mall('P1')[0]); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-3); vis, lo = set(), []
        for v in bm.verts:
            if v in vis: continue
            pila, g = [v], []
            while pila:
                w = pila.pop()
                if w in vis: continue
                vis.add(w); g.append(w.co.copy()); pila += [e.other_vert(w) for e in w.link_edges]
            lo.append((min(p.x for p in g) - X, max(p.x for p in g) - X, min(p.z for p in g), max(p.z for p in g)))
        bm.free(); lo += [(-19.8, 18.0, 6.2, 6.45), (-19.8, 18.0, 9.85, 10.1)]; lo.sort(key=lambda l: l[2]); s.nl = len(lo); cx = sorted({round(min((o.matrix_world @ Vector(c)).x for c in o.bound_box) - X, 1) for o in mall('P2')}); paso = 4.3 / len(lo); z0 = 0.2
        print('LOSAS', [tuple(round(v, 1) for v in l) for l in lo], 'EJES', cx)
        for i, (a, b, z, z1) in enumerate(lo):
            t = 0.35 + i * paso; ej = [c for c in cx if a - .5 < c < b]
            for j, c in enumerate(ej):
                tj = t + j * 0.035; o = cajas('columna', [(c, c + .56, y, y + .56, 0, z - z0) for y in (3.4, 8.7, 14.0)], con, (c + .28, 9, 0)); o.location.z = z0; s.vacia.append((o, tj, 0.34, 2))
                f = cajas('fierro', [(c + q, c + q + .07, y + r, y + r + .07, 0, 1.5) for y in (3.4, 8.7) for q in (.06, .43) for r in (.06, .43)], fie, (c + .28, 9, 0)); f.location.z = z1; sig = i + 1 < len(lo) and c < lo[i + 1][1]; s.vacia.append((f, tj + .30, 0.15, 2)); s.quita.append((f, t + paso + .30 if sig else 6.9))
            s.vacia.append((cajas('losa', [(a, b, 3.2, 14.8, z, z1)], con, (a, 9, z)), t + 0.22, 0.42, 0)); p = cajas('puntal', [(x, x + .1, y, y + .1, z0, z) for x in np.arange(a + 1.2, b, 1.3) for y in (3.5, 6.5)] + [(a, b, 3.3, 3.5, z - .16, z)], pun, (a, 9, z0)); s.vacia.append((p, t + .12, .22, 2)); s.quita.append((p, t + 1.05)); z0 = z1
        # ---- cerramiento oscuro y listones: suben por piso detrás de la obra gruesa
        zs = [l[2] for l in lo]
        def sube(obs, t0, t1, xs=(), cortes=zs, d=0.45):
            for o in obs:
                for (c, k), b in trocea(o, xs, cortes).items():
                    zz = [v.co.z for v in b.verts]; q = une([(b, [m.material for m in o.material_slots], o.color)], 'cierre', (X, Y, min(zz)))[0]; s.vacia.append((q, t0 + (t1 - t0) * min(zz) / 53 + c * .05, d, 2))
        for k in ('P7', 'P8', 'P9', 'P10'): sube(mall(k), 3.3, 6.7)
        sube(por('listones'), 3.6, 7.0); sube([o for n in ('piso1', 'fondo', 'mostrador', 'lamp1') for o in por(n) if o.data.vertices[0].co.z < 20], 3.6, 9.0, (), ()); sube(mall('P6'), 7.0, 8.2, (-10, 0, 10), (40, 46)); sube(por('dintel'), 3.4, 3.6, (), ())
        # ---- piezas que esperan en el terreno y suben colgadas
        def iza(partes, t, d, lugar, tumba=0.0, cable=2):
            pts = [v.co.copy() for b, _, _ in partes for v in b.verts]; lo_, hi = [Vector([f(p[i] for p in pts) for i in range(3)]) for f in (min, max)]; an = (lo_ + hi) / 2; obs = une(partes, 'pieza', an); alto = hi.z - lo_.z; ca = []
            for q in [0]: ca.append(cajas('cable', [(-.022, .022, -.022, .022, 0, 1)], s.cab, (0, 0, 0))); ca[-1]['dx'] = q * (hi.x - lo_.x)
            s.iza.append((obs, ca, t, d, Vector((X + lugar[0], Y + lugar[1], (lugar[2] if len(lugar) > 2 else 0.25) + (alto / 2 if not tumba else (hi.y - lo_.y) / 2))), an, alto, tumba))
        ps = []
        for k, zc in (('P4', (19.7, 25.9)), ('P5', (19.7, 25.9)), ('P3', (40.8, 47.0))):
            for o in mall(k):
                mt = [m.material for m in o.material_slots]; x0, x1 = (0.3, 18.4) if k == 'P5' else (-20.3, -2.1); xs = [x0 + (x1 - x0) * i / 4 for i in (1, 2, 3)]; fr, re = trocea(o, xs, zc, 'frente'), trocea(o, xs, zc, 'resto')
                for c, b in fr.items(): ps.append((min(v.co.z for v in b.verts), b, mt, re.pop(c, None), k))
                for b in re.values(): q = une([(b, mt, o.color)], 'costado', (X, Y, 0))[0]; s.vacia.append((q, 6.2 if k == 'P3' else 5.0, 0.01, 2))
        ps.sort(key=lambda p: (round(p[0]), rg.random())); s.np = len(ps)
        for i, (z, b, mt, re, k) in enumerate(ps):
            t = 2.9 + 3.3 * i / len(ps); lado = -1 if k != 'P5' and i % 3 else 1; ra = (i // 2) % 2; iza([(b, mt, (1, 1, 1, 1))], t, 1.35, ((-29 - ra * 5.4) if lado < 0 else (25.5 + ra * 5.4), -8 - (i % 9) * .55))
            if re: q = une([(re, mt, (1, 1, 1, 1))], 'costado', (X, Y, 0))[0]; s.vacia.append((q, t + 1.33, 0.01, 2))
        # ventanas: doce módulos completos, con su vidrio, piso, muebles y persianas
        mod = {}
        for o in [q for k in range(12, 21) for q in mall(f'P{k}')] + [o for o in s.orig if o.name.split('.')[0] in ('vidrio', 'pared', 'piso', 'mueble', 'persianas') or o.name.startswith('lamp') and o.name.split('.')[0] != 'lamp1' or o.name == 'lamp1' and o.data.polygons[0].center.z > 20]:
            for (c, k), b in trocea(o, (-1,), (25.54, 28.78, 33.4, 37.9, 41.1)).items(): mod.setdefault((k, c), []).append((b, [m.material for m in o.material_slots], o.color))
        for i, k in enumerate(sorted(mod)): iza(mod[k], 5.0 + i * .23, 1.45, (-33 if i % 2 else 31, 6 - (i // 6) * 5, 0.25 + 3.4 * (2 - (i // 2) % 3)))
        def tramos(obs, xs, t0, dt, d, lugar):
            mo = {}
            for o in obs:
                for (c, _), b in trocea(o, xs, ()).items(): mo.setdefault(c, []).append((b, [m.material for m in o.material_slots], o.color))
            for n, c in enumerate(sorted(mo)): iza(mo[c], t0 + n * dt, d, lugar(n))
        cor = (-13.2, -7.1, -1, 5.1, 11.2); tramos(mall('P11'), cor, 5.9, .13, 1.1, lambda n: ((-24 - n) if n < 3 else 22 + n, -5 - n * .5)); tramos([o for n in ('vestibulo', 'carpinteria', 'puertas', 'marquesina', 'tirantes') for o in por(n)], cor, 6.5, .14, 1.0, lambda n: ((-26 - n * 2) if n < 3 else 20 + n * 2, -12 - n * .4))
        tramos(mall('P29'), (7.5, 14), 7.3, .25, 1.3, lambda n: (24 + n * 6, 2))
        for i in range(4): iza([(mundo(o), [m.material for m in o.material_slots], o.color) for o in mall(f'P{25 + i}')], 8.0 + i * .42, 1.6, (-26 - i * 5.5 if i % 2 else 25 + i * 4, -3))
        for i in range(9): iza([(mundo(o), [m.material for m in o.material_slots], o.color) for o in mall(f'P{41 + i}')], 9.3 + i * .13, 1.15, (-16 + i * 3.9, -14.5), math.pi / 2, 1)
        print('OBRA', len(s.vacia), 'vaciados', len(s.iza), 'izajes', s.np, 'paneles', 'fin', round(max(t + d for _, _, t, d, *_ in s.iza), 2))
    def pon(s, t):
        hecho = t >= FIN - 1e-6
        for o in s.orig: o.hide_render = not hecho
        for o, e in s.luz: k = s5((t - 6.6) / 1.0); o.data.energy = e * k; o.hide_render = k <= 0
        for o, t0, d, eje in s.vacia: u = s5((t - t0) / d); o.hide_render = hecho or u <= 0.002; sc = [1, 1, 1]; sc[eje] = max(u, .002); o.scale = sc
        for o, t1 in s.quita:
            if t >= t1: o.hide_render = True
        for obs, ca, t0, d, a, b, alto, tumba in s.iza:
            u = (t - t0) / d; h, v, y = s5(u / .85), s5(u / .88), s5((u - .30) / .70); p = Vector((a.x + (b.x - a.x) * h, a.y + (b.y - 1.6 - a.y) * s5(u / .75) + 1.6 * s5((u - .78) / .22), a.z + (b.z - a.z) * v)); g = tumba * (1 - s5(u / .4)); bal = 0.03 * math.sin(u * 9) * max(0, 1 - u) * (u > 0)
            for o in obs: o.hide_render = hecho; o.location = p; o.rotation_euler = (-g, bal, 0)
            for c in ca: c.hide_render = hecho or not 0 < u < 1; c.location = (p.x + c['dx'], p.y, p.z + alto / 2 * math.cos(g)); c.scale = (1, 1, 95 - p.z)
    def grua(s, t): return 0.0 if t >= FIN else 2.35 * (1 - s5((t - 8.6) / 3.4)) + 0.35 * math.sin(t * .9) * (1 - s5((t - 7) / 3))   # el brazo trabaja sobre la obra y vuelve a su sitio
