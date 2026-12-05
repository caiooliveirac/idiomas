# D-105 · Kit de fachadas pintadas da Altstadt de Freiburg (Art Bible §3, §5 e §6). Nada de foto: cor da paleta em
# cor de vértice, gradiente vertical (mais escuro embaixo), ruído de pincel e oclusão de ambiente assada (Cycles,
# direto nos vértices). Quinas chanfradas, molduras e peitoris grossos, térreo de arenito com arcos, reboco colorido,
# enxaimel em parte das casas, telhado de 52° com telhas em fileiras, trapeiras ou empena escalonada, venezianas
# verdes, floreiras com gerânios e letreiro de ferro com o emblema do lugar.
# Uso: blender -b --python scripts/world/kit_pintado.py -- <spec.json> <pasta de saída>
#   spec: lista de {id, w, d, floors, plaster, timber, roof: 'cumeeira'|'empena'|'escalonada', arches, emblem, seed}
# Saída: <pasta>/<id>.glb (frente em +Z, base em y=0, largura = w, profundidade = d) e <id>.json com triângulos.
import bpy, bmesh, sys, os, json, math, random
from mathutils import Vector, Matrix

a = sys.argv[sys.argv.index('--') + 1:]
SPEC, OUT = json.load(open(a[0])), a[1]
os.makedirs(OUT, exist_ok=True)

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

PAL = {k: lin(v) for k, v in {
    'arenito': '#A8564A', 'arenito_claro': '#BE6E5E', 'arenito_sombra': '#7A3A35', 'ocre': '#E2B36B', 'creme': '#F1E3C6',
    'rosa': '#D99A8B', 'salvia': '#8FA77A', 'veneziana': '#4E6B4F', 'telha': '#B5523B', 'madeira': '#5A3B2B',
    'moldura': '#F3E8D2', 'vidro': '#2B4652', 'ferro': '#34302F', 'gerânio': '#E04B3A', 'folha': '#5E8A3E', 'dourado': '#F2C94C',
    'porta': '#6B4130', 'chamine': '#9C5446',
}.items()}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48
    return sc

MATS = {}
def mat(name, rough=0.9, metal=0.0, emit=None):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']
    ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'
    nt.links.new(ca.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rough; bsdf.inputs['Metallic'].default_value = metal
    if emit:
        bsdf.inputs['Emission Color'].default_value = (*lin(emit[0]), 1); bsdf.inputs['Emission Strength'].default_value = emit[1]
    m['k_rough'], m['k_metal'] = rough, metal
    if emit: m['k_emit'], m['k_emit_s'] = emit[0], emit[1]
    MATS[name] = m
    return m

OBJS = []
def put(ob, color, m, jitter=0.03, grad=0.16, faces_jitter=0.0, rng=None):
    """Pinta por canto: cor da paleta × gradiente vertical do próprio objeto × ruído de pincel (por face, se pedido)."""
    me = ob.data
    if 'Col' not in me.color_attributes: me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    col = me.color_attributes['Col']
    zs = [v.co.z for v in me.vertices]; z0, z1 = min(zs), max(zs); hz = max(z1 - z0, 1e-3)
    r = rng or random.Random(len(OBJS))
    for poly in me.polygons:
        f = 1 + (r.uniform(-faces_jitter, faces_jitter) if faces_jitter else 0)
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index]
            g = 1 - grad + grad * ((v.co.z - z0) / hz)
            n = 1 + r.uniform(-jitter, jitter)
            col.data[li].color = (*[min(1, c * g * n * f) for c in color], 1)
    me.materials.append(m)
    OBJS.append(ob)
    return ob

def box(sx, sy, sz, loc, color, m, bevel=0.03, rot=None, sub=0, **kw):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.object; ob.scale = (sx, sy, sz)
    if rot: ob.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel:
        md = ob.modifiers.new('chanfro', 'BEVEL'); md.width = min(bevel, sx / 2.5, sy / 2.5, sz / 2.5); md.segments = 2; md.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier='chanfro')
    if sub:   # parede grande: mais vértices para o gradiente e a oclusão assada
        bm = bmesh.new(); bm.from_mesh(ob.data)
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > sub], cuts=1, use_grid_fill=True)
        for _ in range(3):
            long = [e for e in bm.edges if e.calc_length() > sub]
            if not long: break
            bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
        bm.to_mesh(ob.data); bm.free()
    return put(ob, color, m, **kw)

def sphere(r_, loc, color, m, sub=1, **kw):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r_, location=loc)
    return put(bpy.context.object, color, m, **kw)

def torus(R, r_, loc, color, m, rot=(math.pi / 2, 0, 0), half=False, **kw):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r_, major_segments=20, minor_segments=8, location=(0, 0, 0))
    ob = bpy.context.object
    if half:   # só a metade de cima (arco)
        bm = bmesh.new(); bm.from_mesh(ob.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -0.02], context='VERTS'); bm.to_mesh(ob.data); bm.free()
    ob.rotation_euler = rot; ob.location = loc
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return put(ob, color, m, **kw)

# ------------------------------------------------------------------ peças do kit
def window(x, z, fy, w_, h_, P, rng, shutters=True, flowers=True, lit=0.0):
    """Janela recuada: moldura grossa creme, vidro escuro, cruz, peitoril largo, venezianas verdes, floreira com gerânios."""
    t, out = 0.13, 0.09
    M = mat('moldura'); G = mat('vidro_lit' if lit else 'vidro', rough=0.18, emit=('#FFB866', lit * 0.5) if lit else None)
    box(w_, 0.04, h_, (x, fy - 0.01, z), PAL['vidro'], G, bevel=0, jitter=0.0, grad=0.25)
    box(w_ + 2 * t, t, t, (x, fy - out, z + h_ / 2 + t / 2), PAL['moldura'], M)
    box(t, t, h_, (x - w_ / 2 - t / 2, fy - out, z), PAL['moldura'], M)
    box(t, t, h_, (x + w_ / 2 + t / 2, fy - out, z), PAL['moldura'], M)
    box(0.05, 0.05, h_, (x, fy - 0.04, z), PAL['moldura'], M, bevel=0.01)
    box(w_, 0.05, 0.05, (x, fy - 0.04, z + h_ * 0.12), PAL['moldura'], M, bevel=0.01)
    box(w_ + 2 * t + 0.2, 0.34, 0.15, (x, fy - 0.16, z - h_ / 2 - 0.07), PAL['moldura'], M)   # peitoril grosso (§6)
    if shutters:
        V = mat('veneziana')
        for s in (-1, 1):
            sh = box(w_ * 0.52, 0.06, h_ * 1.02, (x + s * (w_ / 2 + t + w_ * 0.28), fy - 0.07, z), PAL['veneziana'], V, bevel=0.015, faces_jitter=0.04, rng=rng)
            for k in range(5):   # ripas
                box(w_ * 0.46, 0.035, 0.035, (x + s * (w_ / 2 + t + w_ * 0.28), fy - 0.11, z - h_ / 2 + h_ * (k + 0.7) / 5.5), [c * 0.85 for c in PAL['veneziana']], V, bevel=0.0)
    if flowers:
        W = mat('madeira'); F = mat('gerânio', rough=0.7); L = mat('folha', rough=0.8); Iv = mat('hera', rough=0.8)
        full = flowers == 'cheia'
        box(w_ + 0.1, 0.28, 0.24, (x, fy - 0.30, z - h_ / 2 - 0.22), PAL['madeira'], W)
        for k in range(9 if full else 7):
            px = x - w_ / 2 + (k + 0.5) * (w_ / (9 if full else 7))
            sphere(0.15 if full else 0.13, (px, fy - 0.33 + rng.uniform(-0.05, 0.05), z - h_ / 2 - 0.02), PAL['folha'], L, jitter=0.12)
            for j in range(2 if full else 1):   # transbordando: duas camadas de gerânio, a de cima mais alta
                c = PAL['gerânio'] if rng.random() < 0.8 else lin('#E8879B')
                sphere(0.09 if full else 0.08, (px + rng.uniform(-0.06, 0.06), fy - 0.36 - j * 0.1, z - h_ / 2 + 0.1 + j * 0.1 + rng.uniform(0, 0.05)), c, F, jitter=0.1)
        if full:   # hera caindo da floreira
            ivy = lin('#4E7A35')
            for k in range(6):
                px = x - w_ / 2 - 0.05 + (k + 0.5) * ((w_ + 0.1) / 6); n = rng.randint(4, 8); dx = 0
                for j in range(n):
                    dx += rng.uniform(-0.03, 0.03)
                    sphere(0.06 - j * 0.003, (px + dx, fy - 0.45 + rng.uniform(-0.02, 0.02), z - h_ / 2 - 0.36 - j * 0.11), ivy, Iv, sub=1, jitter=0.12)

def goods(kind, x, fy, w_, z0, z1, rng):
    """Mercadoria à vista na vitrine (dois degraus de prateleira na frente do vidro aceso)."""
    Wd = mat('madeira'); P = mat('produto', rough=0.6)
    for k, zz in enumerate((z0, (z0 + z1) / 2)):
        box(w_ * 0.86, 0.34, 0.05, (x, fy - 0.2, zz), lin('#7A5036'), Wd, bevel=0.01)
        n = max(4, int(w_ * 0.86 / 0.22))
        for i in range(n):
            px = x - w_ * 0.43 + (i + 0.5) * (w_ * 0.86 / n)
            if kind == 'pao':
                if (i + k) % 3 == 0: torus(0.08, 0.03, (px, fy - 0.2, zz + 0.09), lin('#B8733A'), P, rot=(math.pi / 2, 0, 0))   # pretzel
                else:
                    ob = sphere(0.1, (px, fy - 0.2, zz + 0.09), [c * rng.uniform(0.9, 1.08) for c in lin('#C98A4B')], P, sub=2, jitter=0.06)
                    ob.scale = (1.0, 0.7, 0.62); bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.transform_apply(scale=True); ob.select_set(False)
            elif kind == 'livro':
                cs = ['#5B2333', '#2F4A6B', '#4E6B4F', '#8A5A2B', '#7A3A35', '#E2B36B']
                hh = rng.uniform(0.22, 0.32)
                box(0.07, 0.2, hh, (px, fy - 0.2, zz + hh / 2 + 0.03), lin(cs[(i * 7 + k) % len(cs)]), mat('livro', rough=0.7), bevel=0.01)
            elif kind == 'frasco':
                cs = ['#4FA3A5', '#8DBA4A', '#C8452F', '#E2B36B', '#6B3A6E']
                hh = rng.uniform(0.14, 0.24)
                cyl(0.05, hh, (px, fy - 0.2, zz + hh / 2 + 0.03), lin(cs[(i + 2 * k) % len(cs)]), mat('frasco', rough=0.25, emit=('#FFD9A0', 0.15)), verts=10, bevel=0)
                cyl(0.035, 0.04, (px, fy - 0.2, zz + hh + 0.05), PAL['creme'], mat('moldura'), verts=8, bevel=0)
            elif kind == 'copo':
                cyl(0.04, 0.16, (px, fy - 0.2, zz + 0.11), lin('#F2C94C'), mat('frasco', rough=0.25, emit=('#FFD9A0', 0.15)), verts=8, bevel=0)

def arch_bay(x, fy, w_, h_, kind, P, ware=None, rng=None):
    """Vão do térreo em arenito: pilares, arco semicircular saliente e o fundo (vitrine iluminada ou porta)."""
    S = mat('arenito'); r = w_ / 2
    spring = h_ - r
    if kind == 'porta' and ware:   # loja: porta de vidro aceso com batente de madeira
        G = mat('vitrine', rough=0.15, emit=('#FFB060', 0.7))
        box(w_, 0.05, spring + r * 0.9, (x, fy - 0.01, (spring + r * 0.9) / 2), lin('#3D4A4E'), G, bevel=0, jitter=0.0, grad=0.3)
        Wd = mat('porta')
        box(0.12, 0.1, spring + r * 0.6, (x, fy - 0.06, (spring + r * 0.6) / 2), PAL['porta'], Wd, bevel=0.02)
        box(w_, 0.1, 0.12, (x, fy - 0.06, spring * 0.92), PAL['porta'], Wd, bevel=0.02)
    elif kind == 'porta':
        box(w_, 0.05, spring + r * 0.9, (x, fy - 0.01, (spring + r * 0.9) / 2), PAL['porta'], mat('porta'), bevel=0.01, faces_jitter=0.05)
        for k in range(3): box(0.04, 0.03, spring * 0.9, (x - w_ / 4 + k * w_ / 4, fy - 0.04, spring * 0.5), [c * 0.8 for c in PAL['porta']], mat('porta'), bevel=0)
        box(0.08, 0.08, 0.08, (x + w_ * 0.3, fy - 0.08, spring * 0.5), PAL['dourado'], mat('ferro', rough=0.4, metal=0.7))
    else:
        G = mat('vitrine', rough=0.15, emit=('#FFB060', 0.7))   # vitrine acesa: o interior quente aparece
        box(w_, 0.05, spring + r * 0.9, (x, fy - 0.01, (spring + r * 0.9) / 2), lin('#3D4A4E'), G, bevel=0, jitter=0.0, grad=0.3)
        box(w_, 0.12, 0.55, (x, fy - 0.06, 0.27), PAL['arenito_sombra'], S)   # mureta da vitrine
        for k in (1, 2): box(0.05, 0.05, spring - 0.3, (x - w_ / 2 + k * w_ / 3, fy - 0.03, (spring - 0.3) / 2 + 0.55), PAL['madeira'], mat('madeira'), bevel=0.01)
        if ware: goods(ware, x, fy, w_, 0.62, min(spring, 1.9), rng or random.Random(3))
    torus(r + 0.11, 0.17, (x, fy - 0.12, spring), PAL['arenito_claro'], S, half=True, jitter=0.05)
    box(0.2, 0.2, 0.22, (x, fy - 0.2, spring + r + 0.18), PAL['arenito_claro'], S)   # fecho do arco

def painted_sign(text, x, z, fy, width):
    """Placa pintada sobre o arco: tábua creme com moldura de arenito e letras em relevo escuras."""
    box(width, 0.08, 0.8, (x, fy - 0.06, z), PAL['creme'], mat('moldura'), bevel=0.03)
    box(width + 0.16, 0.06, 0.09, (x, fy - 0.08, z + 0.42), PAL['arenito_sombra'], mat('arenito'), bevel=0.02)
    box(width + 0.16, 0.06, 0.09, (x, fy - 0.08, z - 0.42), PAL['arenito_sombra'], mat('arenito'), bevel=0.02)
    bpy.ops.object.text_add(location=(0, 0, 0))
    t = bpy.context.object; t.data.body = text; t.data.align_x = 'CENTER'; t.data.align_y = 'CENTER'; t.data.extrude = 0.02; t.data.size = 0.62
    bpy.ops.object.convert(target='MESH')
    t = bpy.context.object
    dims = t.dimensions.x or 1
    k = min(1.0, (width - 0.35) / dims)
    t.scale = (k, k, k); t.rotation_euler = (math.pi / 2, 0, 0); t.location = (x, fy - 0.11, z)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    put(t, lin('#3B2F22'), mat('letra', rough=0.6), jitter=0.0, grad=0.0)

def emblem(kind, x, z, fy):
    """Letreiro de ferro (§6): braço de ferro e o emblema do lugar pendurado."""
    Fe = mat('ferro', rough=0.4, metal=0.7)
    box(1.2, 0.07, 0.07, (x, fy - 0.6, z), PAL['ferro'], Fe, bevel=0.01, rot=(0, 0, math.pi / 2))
    box(0.05, 0.05, 0.6, (x, fy - 0.9, z - 0.3), PAL['ferro'], Fe, bevel=0)
    box(0.04, 0.04, 0.8, (x, fy - 0.35, z - 0.3), PAL['ferro'], Fe, bevel=0, rot=(math.radians(-55), 0, 0))
    cz = z - 0.75; D = mat('dourado', rough=0.35, metal=0.8)
    if kind == 'pretzel':
        torus(0.24, 0.06, (x - 0.13, fy - 1.1, cz), PAL['dourado'], D, rot=(0, 0, 0))
        torus(0.24, 0.06, (x + 0.13, fy - 1.1, cz), PAL['dourado'], D, rot=(0, 0, 0))
    elif kind == 'cruz':
        V = mat('veneziana')
        box(0.55, 0.1, 0.18, (x, fy - 1.1, cz), PAL['veneziana'], V); box(0.18, 0.1, 0.55, (x, fy - 1.1, cz), PAL['veneziana'], V)
    elif kind == 'uva':
        U = mat('uva', rough=0.5)
        for i, (dx, dz) in enumerate([(0, 0), (-0.1, 0.1), (0.1, 0.1), (0, 0.2), (-0.15, 0.22), (0.15, 0.22), (-0.05, -0.1), (0.05, -0.1), (0, -0.2)]):
            sphere(0.08, (x + dx, fy - 1.1, cz + dz), lin('#6B3A6E'), U, sub=2, jitter=0.08)
    elif kind == 'livro':
        box(0.5, 0.12, 0.38, (x, fy - 1.1, cz), lin('#5B2333'), mat('livro', rough=0.7)); box(0.44, 0.13, 0.32, (x + 0.03, fy - 1.1, cz), PAL['creme'], mat('moldura'), bevel=0.01)
    elif kind == 'antena':
        box(0.06, 0.06, 0.7, (x, fy - 1.1, cz), PAL['ferro'], Fe, bevel=0)
        for k in range(3): torus(0.1 + k * 0.09, 0.02, (x, fy - 1.1, cz + 0.35), PAL['dourado'], D, rot=(0, 0, 0))
    else:   # chave (arquivo)
        box(0.08, 0.06, 0.5, (x, fy - 1.1, cz), PAL['dourado'], D); torus(0.12, 0.04, (x, fy - 1.1, cz + 0.3), PAL['dourado'], D, rot=(math.pi / 2, 0, 0))

def roof_slope(e0, e1, r0, r1, rng, up=True):
    """Água do telhado entre a beira (e0→e1) e a cumeeira (r0→r1), em fileiras de telhas sobrepostas e desencontradas:
    cada fileira começa um pouco acima da anterior, e a borda de baixo dela faz a linha de sombra."""
    T = mat('telha', rough=0.85)
    e0, e1, r0, r1 = map(Vector, (e0, e1, r0, r1))
    L = (r0 - e0).length; W = (e1 - e0).length
    rows = max(6, int(L / 0.34)); cols = max(4, int(W / 0.32))
    along = (e1 - e0).normalized(); upv = (r0 - e0).normalized()
    nrm = along.cross(upv)
    if nrm.z < 0: nrm = -nrm
    bm = bmesh.new(); meta = []
    for r_ in range(rows):
        t0, t1 = r_ / rows, min(1.0, (r_ + 1.2) / rows)
        for c in range(cols):
            sh = (0.5 / cols) if r_ % 2 else 0
            u0, u1 = max(0, c / cols + sh - (0.5 / cols if sh and c == 0 else 0)), min(1, (c + 1) / cols + sh)
            if u1 <= u0: continue
            p = lambda u, t, off: e0 + (e1 - e0) * u + (r0 - e0) * t + nrm * off
            vs = [bm.verts.new(p(u0, t0, 0.07)), bm.verts.new(p(u1, t0, 0.07)), bm.verts.new(p(u1, t1, 0.0)), bm.verts.new(p(u0, t1, 0.0))]
            f = bm.faces.new(vs)
            if f.normal.dot(nrm) < 0: f.normal_flip()
            meta.append(r_)
    me = bpy.data.meshes.new('telhado'); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('telhado', me); bpy.context.collection.objects.link(ob)
    me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); colr = me.color_attributes['Col']
    for r_, poly in zip(meta, me.polygons):
        k = 1 + rng.uniform(-0.08, 0.08)
        for li in poly.loop_indices:
            colr.data[li].color = (*[min(1, c * k * (0.82 if r_ == 0 else 1)) for c in PAL['telha']], 1)
    me.materials.append(T); OBJS.append(ob)
    sol = ob.modifiers.new('esp', 'SOLIDIFY'); sol.thickness = 0.05; sol.offset = -1
    return ob

def house(s):
    rng = random.Random(s.get('seed', 1))
    w, d, floors = s['w'], s['d'], s['floors']
    gh, fh = 3.5, 3.0                       # térreo de 3,5 m na largura toda (§6: vitrines generosas), andares de 3 m
    H = gh + fh * (floors - 1)
    fy = -d / 2                               # frente (Blender −Y = +Z no glTF)
    plaster = PAL[s.get('plaster', 'ocre')]
    Pm = mat('reboco'); S = mat('arenito')
    # corpo: térreo de arenito, andares de reboco, cimalha entre eles, soco escuro
    box(w, d, gh, (0, 0, gh / 2), PAL['arenito'], S, bevel=0.05, sub=0.6, faces_jitter=0.06, rng=rng, grad=0.22)
    box(w + 0.02, d + 0.02, 0.35, (0, 0, 0.17), PAL['arenito_sombra'], S, bevel=0.04)
    box(w, d - 0.1, H - gh, (0, 0.05, gh + (H - gh) / 2), plaster, Pm, bevel=0.06, sub=0.6, grad=0.14)
    box(w + 0.3, d + 0.3, 0.28, (0, 0, gh + 0.06), PAL['arenito_claro'], S, bevel=0.05)
    for k in range(int(w / 0.9)):   # cantaria nas quinas do térreo
        for side in (-1, 1):
            if k % 2 == 0: box(0.5, 0.36, 0.42, (side * (w / 2 - 0.22), fy + 0.15, 0.6 + k * 0.45), PAL['arenito_claro'], S, bevel=0.05)
    # térreo: arcos (vitrines e a porta)
    n = s.get('arches', 2 if w < 7.5 else 3)
    bay = w / n
    door = s.get('door', n // 2)
    ware = s.get('goods')
    for i in range(n):
        x = -w / 2 + bay * (i + 0.5)
        arch_bay(x, fy, min(bay * 0.8, 2.7), gh - 1.05, 'porta' if i == door else 'vitrine', None, ware, rng)
        if 0 < i: box(0.34, 0.24, gh - 0.75, (-w / 2 + bay * i, fy - 0.08, (gh - 0.75) / 2 + 0.3), PAL['arenito_claro'], S, bevel=0.05)
    # andares: janelas (com venezianas e floreiras) e enxaimel em parte das casas
    nw = max(2, round(w / 2.2))
    for f in range(1, floors):
        z = gh + fh * (f - 1) + fh * 0.52
        for i in range(nw):
            x = -w / 2 + w / nw * (i + 0.5)
            window(x, z, fy, min(0.95, w / nw * 0.42), 1.45, None, rng, shutters=not s.get('timber'), flowers=('cheia' if f == 1 else (rng.random() < 0.5)), lit=(0.35 if rng.random() < 0.3 else 0.0))
        if s.get('timber'):
            Wd = mat('madeira')
            zb = gh + fh * (f - 1)
            box(w + 0.04, 0.16, 0.22, (0, fy - 0.07, zb + 0.11), PAL['madeira'], Wd, bevel=0.02)          # soleira
            box(w + 0.04, 0.16, 0.2, (0, fy - 0.07, zb + fh - 0.1), PAL['madeira'], Wd, bevel=0.02)       # frechal
            for i in range(nw + 1):
                x = -w / 2 + w / nw * i
                box(0.2, 0.16, fh, (x if 0 < i < nw else x + (0.1 if i == 0 else -0.1), fy - 0.07, zb + fh / 2), PAL['madeira'], Wd, bevel=0.02)
                if 0 < i < nw or True:   # mão-francesa em X sob o peitoril (padrão "homem" de Freiburg, simplificado)
                    if i < nw:
                        cx = x + w / nw / 2; L = w / nw * 0.42
                        for sgn in (-1, 1):
                            box(0.13, 0.12, L, (cx + sgn * w / nw * 0.36, fy - 0.07, zb + 0.55), PAL['madeira'], Wd, bevel=0.015, rot=(0, sgn * math.radians(38), 0))
    # cornija sob o telhado
    box(w + 0.5, d + 0.5, 0.42, (0, 0, H + 0.12), PAL['moldura'], mat('moldura'), bevel=0.08)   # beiral grosso
    if s.get('calha'):   # cano de descida na quina da frente, com braçadeiras, e o funil sob o beiral
        Fe = mat('ferro', rough=0.4, metal=0.7); cx = w / 2 + 0.1
        cyl(0.07, H + 0.3, (cx, fy + 0.12, (H + 0.3) / 2), lin('#6F6A66'), Fe, verts=10, bevel=0)
        cyl(0.16, 0.22, (cx, fy + 0.12, H + 0.25), lin('#6F6A66'), Fe, verts=10, r2=0.08, bevel=0)
        cyl(0.11, 0.1, (cx, fy + 0.12, 0.08), lin('#6F6A66'), Fe, verts=10, bevel=0)
        for z_ in (1.0, 3.6, 6.4): box(0.2, 0.2, 0.05, (cx, fy + 0.18, z_), PAL['ferro'], Fe, bevel=0)
    # telhado
    roof = s.get('roof', 'cumeeira'); ang = math.radians(52); ov = 0.55
    if roof == 'cumeeira':      # cumeeira paralela à praça; trapeiras na água da frente
        rh = (d / 2 + ov) * math.tan(ang)
        X0, X1, zt = -w / 2 - 0.3, w / 2 + 0.3, H + 0.2
        roof_slope((X0, fy - ov, zt), (X1, fy - ov, zt), (X0, 0, zt + rh), (X1, 0, zt + rh), rng)
        roof_slope((X0, d / 2 + ov, zt), (X1, d / 2 + ov, zt), (X0, 0, zt + rh), (X1, 0, zt + rh), rng)
        for side in (-1, 1):   # oitões
            bm = bmesh.new()
            vs = [bm.verts.new((side * w / 2, y, z)) for y, z in ((-d / 2, H + 0.2), (d / 2, H + 0.2), (0, H + 0.2 + rh * (d / 2) / (d / 2 + ov)))]
            bm.faces.new(vs if side > 0 else vs[::-1]); me = bpy.data.meshes.new('oitao'); bm.to_mesh(me); bm.free()
            ob = bpy.data.objects.new('oitao', me); bpy.context.collection.objects.link(ob); put(ob, plaster, Pm)
        nd = s.get('dormers', 1 if w < 8 else 2)
        for i in range(nd):
            x = -w / 2 + w / nd * (i + 0.5); zd = H + 0.2 + rh * 0.36; yd = fy - ov + (rh * 0.36) / math.tan(ang)
            box(1.5, 1.4, 1.5, (x, yd + 0.4, zd + 0.55), plaster, Pm, bevel=0.05)
            window(x, zd + 0.62, yd - 0.3, 0.6, 0.85, None, rng, shutters=False, flowers=False, lit=0.3 if rng.random() < 0.4 else 0)
            for sgn in (-1, 1):
                box(1.0, 1.7, 0.08, (x + sgn * 0.42, yd + 0.4, zd + 1.55), PAL['telha'], mat('telha', rough=0.85), bevel=0.02, rot=(0, sgn * math.radians(40), 0))
        box(0.6, 0.6, 1.8, (w * 0.25, d * 0.15, H + 0.2 + rh * 0.8), lin('#9C5446'), S, bevel=0.04)   # chaminé
        box(w + 0.7, 0.34, 0.26, (0, 0, H + 0.2 + rh + 0.02), [c * 0.85 for c in PAL['telha']], mat('telha', rough=0.85), bevel=0.08, rot=(math.pi / 4, 0, 0))   # cumeeira
    else:                       # empena de frente para a praça (simples ou escalonada)
        rh = (w / 2 + ov) * math.tan(ang) * 0.85; zt = H + 0.2; Y0, Y1 = fy - 0.3, d / 2 + 0.3
        roof_slope((-w / 2 - ov, Y0, zt), (-w / 2 - ov, Y1, zt), (0, Y0, zt + rh), (0, Y1, zt + rh), rng)
        roof_slope((w / 2 + ov, Y0, zt), (w / 2 + ov, Y1, zt), (0, Y0, zt + rh), (0, Y1, zt + rh), rng)
        # parede da empena na frente
        bm = bmesh.new()
        if roof == 'escalonada':
            steps = 5; pts = []
            for k in range(steps + 1):
                xk = -w / 2 + (w / 2) * k / steps; zk = H + 0.2 + rh * k / steps
                pts += [(xk, zk), (xk, zk + rh / steps)] if k < steps else [(0, H + 0.2 + rh + 0.4)]
            right = [(-x_, z_) for x_, z_ in reversed(pts[:-1])]
            outline = [(-w / 2, H + 0.2)] + pts + right + [(w / 2, H + 0.2)]
        else:
            outline = [(-w / 2, H + 0.2), (0, H + 0.2 + rh), (w / 2, H + 0.2)]
        vs = [bm.verts.new((x_, fy - 0.02, z_)) for x_, z_ in outline]
        bm.faces.new(vs[::-1]); bmesh.ops.triangulate(bm, faces=bm.faces[:])
        me = bpy.data.meshes.new('empena'); bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new('empena', me); bpy.context.collection.objects.link(ob)
        sol = ob.modifiers.new('esp', 'SOLIDIFY'); sol.thickness = 0.35
        put(ob, plaster, Pm, grad=0.1)
        if roof == 'escalonada':
            for k in range(5):
                for sgn in (-1, 1):
                    xk = sgn * (w / 2 - (w / 2) * (k + 0.5) / 5); zk = H + 0.2 + rh * (k + 1) / 5
                    box(w / 10 + 0.25, 0.5, 0.18, (xk, fy - 0.05, zk + 0.05), PAL['arenito_claro'], S, bevel=0.04)
        window(0, H + 0.2 + rh * 0.38, fy - 0.2, 0.8, 1.1, None, rng, shutters=True, flowers=True, lit=0.3)
    # letreiro de ferro
    ex = s.get('emblem')
    if s.get('sign'): painted_sign(s['sign'], 0, gh - 0.3, fy, min(w * 0.7, 4.8))
    if ex:   # letreiro de ferro maior que o real (proporção de diorama), entre o térreo e o 1º andar
        n0 = len(OBJS); emblem(ex, 0, 0, 0)
        for ob in OBJS[n0:]:
            # escala 2,2: o braço não passa da frente que a casa atual já ocupa (troca sem mexer no worlds.ts)
            ob.scale = (2.2, 2.2, 2.2); ob.location = (w / 2 - 0.9, fy, gh + 1.1)
            bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        bpy.ops.object.select_all(action='DESELECT')
        for ob in OBJS[n0:]:
            ob.select_set(True); bpy.context.view_layer.objects.active = ob
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); ob.select_set(False)

def cyl(r_, h_, loc, color, m, verts=8, r2=None, bevel=0.03, **kw):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r_, radius2=r2 if r2 is not None else r_, depth=h_, location=loc)
    ob = bpy.context.object
    if bevel:
        md = ob.modifiers.new('chanfro', 'BEVEL'); md.width = min(bevel, h_ / 3); md.segments = 2; md.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier='chanfro')
    return put(ob, color, m, **kw)

def fountain(s):
    """Fonte de arenito (Art Bible §6/§13): bacia octogonal com borda grossa, coluna com bacia de cima e estátua,
    quatro bicas, água turquesa e vasos de gerânio em volta. Base em y=0, centro na origem."""
    rng = random.Random(s.get('seed', 7))
    S = mat('arenito'); A = mat('agua', rough=0.1)
    # menos saturada (revisão da arte): arenito da paleta puxado 18% para o cinza quente, água #4FA3A5 sem brilho próprio
    grey = lin('#9C8A86'); ar = [a * 0.82 + g * 0.18 for a, g in zip(PAL['arenito'], grey)]; arc = [a * 0.82 + g * 0.18 for a, g in zip(PAL['arenito_claro'], grey)]
    R = 2.3
    cyl(R + 0.2, 0.16, (0, 0, 0.08), PAL['arenito_sombra'], S)                       # degrau
    cyl(R, 0.7, (0, 0, 0.5), ar, S, grad=0.25, faces_jitter=0.05, rng=rng)   # parede da bacia
    side = 2 * (R + 0.02) * math.tan(math.pi / 8)
    for k in range(8):   # borda grossa em anel (oito pedras), a água aparece no meio
        ang = k * math.pi / 4
        box(side + 0.36, 0.42, 0.2, (math.cos(ang) * (R - 0.06), math.sin(ang) * (R - 0.06), 0.95), arc, S, bevel=0.06, rot=(0, 0, ang + math.pi / 2))
    cyl(R - 0.2, 0.04, (0, 0, 0.9), lin('#4FA3A5'), A, bevel=0, jitter=0.02, grad=0.0)   # água
    for k in range(8):   # almofadas de pedra nas faces do octógono
        ang = math.pi / 8 + k * math.pi / 4
        box(0.9, 0.12, 0.42, (math.cos(ang) * (R - 0.02), math.sin(ang) * (R - 0.02), 0.5), arc, S, bevel=0.04, rot=(0, 0, ang + math.pi / 2))
    box(1.1, 1.1, 0.7, (0, 0, 1.0), ar, S, bevel=0.06)                   # pedestal
    cyl(0.32, 2.2, (0, 0, 2.45), arc, S, verts=12)                     # coluna
    for z in (1.5, 2.6, 3.5): cyl(0.4, 0.14, (0, 0, z), ar, S, verts=12)
    cyl(0.85, 0.22, (0, 0, 3.0), ar, S, verts=12, r2=0.95)                 # bacia de cima
    cyl(0.75, 0.04, (0, 0, 3.12), lin('#4FA3A5'), A, verts=12, bevel=0, grad=0)
    cyl(0.45, 0.28, (0, 0, 3.72), arc, S, verts=8)                                     # capitel (sem pináculo)
    # estatuazinha no topo: figura de cabeça grande com manto, braço erguido segurando um estandarte
    St = mat('estatua', rough=0.85); sc_ = [a * 0.9 + g * 0.1 for a, g in zip(lin('#C9907F'), grey)]
    cyl(0.3, 0.78, (0, 0, 4.25), sc_, St, verts=12, r2=0.18)                            # manto
    cyl(0.17, 0.2, (0, 0, 4.72), sc_, St, verts=10, r2=0.15)                             # ombros
    sphere(0.19, (0, 0, 4.98), sc_, St, sub=2)                                           # cabeça
    for sgn in (-1, 1): sphere(0.07, (sgn * 0.17, -0.05, 4.62), sc_, St, sub=1)          # mãos
    box(0.05, 0.05, 1.1, (0.2, -0.02, 4.95), sc_, St, bevel=0.01)                       # haste do estandarte
    box(0.36, 0.03, 0.26, (0.4, -0.02, 5.3), sc_, St, bevel=0.02)                       # estandarte
    for k in range(4):   # bicas e jatos
        ang = k * math.pi / 2
        cyl(0.07, 0.5, (math.cos(ang) * 0.55, math.sin(ang) * 0.55, 2.1), PAL['ferro'], mat('ferro', rough=0.4, metal=0.7), verts=8, bevel=0)
        ob = OBJS[-1]; ob.rotation_euler = (0, math.pi / 2, ang); bpy.context.view_layer.objects.active = ob
        for j in range(14):   # jato em arco: gotas grossas e próximas, lidas como um fio d'água
            t = (j + 1) / 14; d_ = 0.8 + t * 0.95; zz = 2.1 + 0.25 * t - t * t * 1.3
            sphere(0.085 - j * 0.003, (math.cos(ang) * d_, math.sin(ang) * d_, zz), lin('#8CC9C9'), A, sub=1, jitter=0.0, grad=0)
    F = mat('gerânio', rough=0.7); L = mat('folha', rough=0.8); Tc = mat('vaso', rough=0.9)
    for k in range(8):   # vasos de flores em volta da bacia
        ang = k * math.pi / 4 + math.pi / 8
        x, y = math.cos(ang) * (R + 0.75), math.sin(ang) * (R + 0.75)
        cyl(0.32, 0.45, (x, y, 0.22), lin('#B8643F'), Tc, verts=10, r2=0.38)
        for f in range(6):
            dx, dy = rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2)
            sphere(0.13, (x + dx, y + dy, 0.55), PAL['folha'], L, jitter=0.12)
            c = PAL['gerânio'] if (k + f) % 3 else PAL['creme']
            sphere(0.08, (x + dx * 1.1, y + dy * 1.1, 0.68 + rng.uniform(0, 0.06)), c, F, jitter=0.1)

def stall(s):
    """Banca de feira (§8/§13): balcão de madeira, toldo listrado verde e creme em água, caixotes com frutas e verduras,
    balde de girassóis. Frente em −Y (vira +Z no glTF), largura 3,2 m."""
    rng = random.Random(s.get('seed', 5))
    Wd = mat('madeira'); V = mat('veneziana'); C = mat('moldura'); P = mat('produto', rough=0.6)
    W, D = 3.2, 1.5
    box(W, D, 0.9, (0, 0, 0.45), PAL['madeira'], Wd, faces_jitter=0.06, rng=rng)
    for k in range(6): box(W + 0.02, 0.04, 0.04, (0, -D / 2 - 0.01, 0.12 + k * 0.14), [c * 0.8 for c in PAL['madeira']], Wd, bevel=0)   # tábuas
    box(W + 0.2, D + 0.2, 0.08, (0, 0, 0.94), lin('#7A5036'), Wd)                       # tampo
    for sx in (-1, 1):
        for sy in (-1, 1): box(0.1, 0.1, 2.5, (sx * (W / 2 + 0.05), sy * (D / 2 + 0.05), 1.25), PAL['madeira'], Wd, bevel=0.02)
    # toldo: faixas alternadas verde e creme, inclinado para a frente, com franja recortada
    n = 9; tw = (W + 0.6) / n; ang = math.radians(16)
    for i in range(n):
        x = -(W + 0.6) / 2 + tw * (i + 0.5); c = PAL['veneziana'] if i % 2 == 0 else PAL['creme']
        box(tw, D + 0.9, 0.06, (x, -0.15, 2.45), c, V if i % 2 == 0 else C, bevel=0.01, rot=(ang, 0, 0))
        for j in (0, 1):   # franja: dois dentes por faixa
            box(tw / 2 - 0.02, 0.04, 0.22, (x - tw / 4 + j * tw / 2, -(D + 0.9) / 2 * math.cos(ang) - 0.15, 2.45 - (D + 0.9) / 2 * math.sin(ang) - 0.1), c, V if i % 2 == 0 else C, bevel=0.01)
    # caixotes no balcão e no chão, cheios de produto
    cols = [lin('#E04B3A'), lin('#F2A23A'), lin('#8DBA4A'), lin('#F2C94C'), lin('#7B3F8C'), lin('#C8452F')]
    def crate(x, y, z, sx=0.62, sy=0.45, color=None):
        box(sx, sy, 0.26, (x, y, z + 0.13), lin('#B98A5A'), Wd, faces_jitter=0.06, rng=rng)
        for k in range(3): box(sx + 0.01, sy + 0.01, 0.03, (x, y, z + 0.05 + k * 0.08), lin('#8F6440'), Wd, bevel=0)
        c = color or cols[rng.randrange(len(cols))]
        for a_ in range(4):
            for b_ in range(3):
                sphere(0.075, (x - sx / 2 + 0.1 + a_ * (sx - 0.2) / 3, y - sy / 2 + 0.1 + b_ * (sy - 0.2) / 2, z + 0.28 + rng.uniform(0, 0.03)), [k_ * rng.uniform(0.9, 1.08) for k_ in c], P, sub=1, jitter=0.05)
    for i in range(4): crate(-W / 2 + 0.45 + i * 0.75, -0.3, 0.98)
    for i in range(3): crate(-W / 2 + 0.5 + i * 0.8, 0.3, 0.98)
    crate(-1.3, -1.25, 0.0); crate(-1.3, -1.25, 0.28, color=lin('#8DBA4A')); crate(-0.55, -1.3, 0.0, color=lin('#E04B3A'))
    crate(1.25, -1.2, 0.0, color=lin('#F2A23A'))
    # balde de girassóis
    cyl(0.22, 0.45, (0.55, -1.25, 0.23), lin('#8C9BA3'), mat('ferro', rough=0.4, metal=0.7), verts=12)
    for k in range(5):
        a_ = k * 1.25; x, y = 0.55 + math.cos(a_) * 0.12, -1.25 + math.sin(a_) * 0.12
        box(0.03, 0.03, 0.6, (x, y, 0.75), PAL['folha'], mat('folha', rough=0.8), bevel=0)
        cyl(0.13, 0.04, (x, y - 0.03, 1.08), lin('#F2C94C'), P, verts=12, bevel=0)
        cyl(0.06, 0.05, (x, y - 0.05, 1.09), lin('#5A3B2B'), P, verts=10, bevel=0)

def terrace(s):
    """Mesas do Gasthaus (conceito A): duas mesas redondas de madeira com cadeiras e guarda-sol creme e verde,
    canecas e vaso de flor. Centro na origem, largura ~6 m."""
    rng = random.Random(s.get('seed', 9))
    Wd = mat('madeira'); C = mat('moldura'); V = mat('veneziana'); Fe = mat('ferro', rough=0.4, metal=0.7)
    for tx in (-1.6, 1.6):
        cyl(0.55, 0.06, (tx, 0, 0.78), lin('#7A5036'), Wd, verts=16)
        cyl(0.05, 0.75, (tx, 0, 0.39), PAL['ferro'], Fe, verts=8, bevel=0)
        cyl(0.3, 0.04, (tx, 0, 0.02), PAL['ferro'], Fe, verts=10, bevel=0)
        for k in range(4):   # cadeiras viradas para a mesa
            a_ = k * math.pi / 2 + math.pi / 4; cx, cy = tx + math.cos(a_) * 0.9, math.sin(a_) * 0.9
            box(0.42, 0.42, 0.05, (cx, cy, 0.46), PAL['madeira'], Wd, bevel=0.015)
            bx, by = tx + math.cos(a_) * 1.1, math.sin(a_) * 1.1
            box(0.42, 0.05, 0.5, (bx, by, 0.72), PAL['madeira'], Wd, bevel=0.015, rot=(0, 0, a_ + math.pi / 2))
            for lx in (-1, 1):
                for ly in (-1, 1): box(0.04, 0.04, 0.45, (cx + lx * 0.17, cy + ly * 0.17, 0.22), PAL['madeira'], Wd, bevel=0)
        for k in range(3):   # canecas de cerveja
            a_ = k * 2.1; cyl(0.06, 0.16, (tx + math.cos(a_) * 0.3, math.sin(a_) * 0.3, 0.89), lin('#F2C94C'), mat('frasco', rough=0.25, emit=('#FFD9A0', 0.1)), verts=10, bevel=0)
        # guarda-sol: haste e oito gomos alternando creme e verde
        cyl(0.035, 2.3, (tx, 0, 1.15 + 0.8), PAL['madeira'], Wd, verts=8, bevel=0)
        for k in range(8):
            a0 = k * math.pi / 4
            bm = bmesh.new()
            pts = [(tx, 0, 3.05), (tx + math.cos(a0) * 1.4, math.sin(a0) * 1.4, 2.55), (tx + math.cos(a0 + math.pi / 4) * 1.4, math.sin(a0 + math.pi / 4) * 1.4, 2.55)]
            f = bm.faces.new([bm.verts.new(p) for p in pts])
            if f.normal.z < 0: f.normal_flip()
            me = bpy.data.meshes.new('gomo'); bm.to_mesh(me); bm.free()
            ob = bpy.data.objects.new('gomo', me); bpy.context.collection.objects.link(ob)
            sol = ob.modifiers.new('esp', 'SOLIDIFY'); sol.thickness = 0.03
            put(ob, PAL['creme'] if k % 2 else PAL['veneziana'], C if k % 2 else V, grad=0.0)
    # vaso de flores entre as mesas
    cyl(0.3, 0.5, (0, 0.2, 0.25), lin('#B8643F'), mat('vaso', rough=0.9), verts=10, r2=0.36)
    for k in range(7):
        dx, dy = rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2)
        sphere(0.13, (dx, 0.2 + dy, 0.6), PAL['folha'], mat('folha', rough=0.8), jitter=0.12)
        sphere(0.08, (dx, 0.2 + dy, 0.72), PAL['gerânio'], mat('gerânio', rough=0.7), jitter=0.1)

def _atlas_tree(m, img, final):
    """Árvore do material: para assar (emissão = cor do vértice × pintura procedural × AO) ou final (atlas na cor)."""
    nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    out = N('ShaderNodeOutputMaterial'); tex = N('ShaderNodeTexImage'); tex.image = img; nt.nodes.active = tex
    if final:
        bs = N('ShaderNodeBsdfPrincipled'); L(tex.outputs['Color'], bs.inputs['Base Color'])
        bs.inputs['Roughness'].default_value = m.get('k_rough', 0.9); bs.inputs['Metallic'].default_value = m.get('k_metal', 0.0)
        if m.get('k_emit'):
            bs.inputs['Emission Color'].default_value = (*lin(m['k_emit']), 1); bs.inputs['Emission Strength'].default_value = m['k_emit_s']
        L(bs.outputs['BSDF'], out.inputs['Surface']); return
    name = m.name.split('.')[0]
    vc = N('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    co = N('ShaderNodeTexCoord'); geo = N('ShaderNodeNewGeometry')
    def mul(a, b):
        n_ = N('ShaderNodeMix'); n_.data_type = 'RGBA'; n_.blend_type = 'MULTIPLY'; n_.inputs['Factor'].default_value = 1
        L(a, n_.inputs[6]); L(b, n_.inputs[7]) if not isinstance(b, (int, float)) else None; return n_.outputs[2]
    def rng_(src, a, b, c, d):
        r = N('ShaderNodeMapRange'); L(src, r.inputs['Value']); r.inputs['From Min'].default_value = a; r.inputs['From Max'].default_value = b
        r.inputs['To Min'].default_value = c; r.inputs['To Max'].default_value = d; return r.outputs['Result']
    col = vc.outputs['Color']
    # pincelada: ruído largo e fino em coordenadas do objeto (±7%)
    nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.5; nz.inputs['Detail'].default_value = 8; L(co.outputs['Object'], nz.inputs['Vector'])
    col = mul(col, rng_(nz.outputs['Fac'], 0.3, 0.7, 0.93, 1.07))
    # sujeira: mais escuro perto do chão
    sep = N('ShaderNodeSeparateXYZ'); L(geo.outputs['Position'], sep.inputs['Vector'])
    col = mul(col, rng_(sep.outputs['Z'], 0.0, 1.3, 0.8, 1.0))
    if name in ('reboco', 'arenito', 'moldura'):
        # manchas de chuva: estrias verticais escuras (ruído esticado em z), mais fortes sob peitoris e nas quinas (AO)
        mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (9, 9, 0.6); L(co.outputs['Object'], mp.inputs['Vector'])
        st = N('ShaderNodeTexNoise'); st.inputs['Scale'].default_value = 2.2; st.inputs['Detail'].default_value = 4; L(mp.outputs['Vector'], st.inputs['Vector'])
        col = mul(col, rng_(st.outputs['Fac'], 0.45, 0.75, 1.0, 0.86))
    if name == 'arenito':   # juntas visíveis
        br = N('ShaderNodeTexBrick'); L(co.outputs['Object'], br.inputs['Vector'])
        br.inputs['Color1'].default_value = (1, 1, 1, 1); br.inputs['Color2'].default_value = (0.9, 0.86, 0.84, 1); br.inputs['Mortar'].default_value = (0.55, 0.45, 0.45, 1)
        br.inputs['Scale'].default_value = 1.0; br.inputs['Mortar Size'].default_value = 0.018; br.inputs['Brick Width'].default_value = 0.6; br.inputs['Row Height'].default_value = 0.3
        col = mul(col, br.outputs['Color'])
    if name in ('madeira', 'porta'):   # veio da madeira
        wv = N('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.inputs['Scale'].default_value = 6; wv.inputs['Distortion'].default_value = 7; wv.inputs['Detail'].default_value = 3
        L(co.outputs['Object'], wv.inputs['Vector']); col = mul(col, rng_(wv.outputs['Fac'], 0.0, 1.0, 0.84, 1.06))
    if name == 'telha':   # variação e musgo onde a telha olha para cima
        ms = N('ShaderNodeTexNoise'); ms.inputs['Scale'].default_value = 2.6; ms.inputs['Detail'].default_value = 6; L(co.outputs['Object'], ms.inputs['Vector'])
        up = N('ShaderNodeSeparateXYZ'); L(geo.outputs['Normal'], up.inputs['Vector'])
        f = N('ShaderNodeMath'); f.operation = 'MULTIPLY'; L(rng_(ms.outputs['Fac'], 0.55, 0.72, 0.0, 0.75), f.inputs[0]); L(rng_(up.outputs['Z'], 0.3, 0.8, 0.0, 1.0), f.inputs[1])
        mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(f.outputs['Value'], mx.inputs['Factor']); L(col, mx.inputs[6]); mx.inputs[7].default_value = (*lin('#6E7E45'), 1); col = mx.outputs[2]
    # oclusão por pixel (contato nítido sob peitoris, floreiras e arcos)
    ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 16; ao.inputs['Distance'].default_value = 0.45
    col = mul(col, rng_(ao.outputs['AO'], 0.0, 1.0, 0.7, 1.0))
    em = N('ShaderNodeEmission'); L(col, em.inputs['Color']); L(em.outputs['Emission'], out.inputs['Surface'])

def bake_atlas(ob, size, path_png):
    """UV (smart project) e atlas pintado: assa cor + pintura procedural + AO por pixel numa imagem só."""
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0015, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new('atlas_pintado', size, size, alpha=False)
    mats = [m for m in ob.data.materials if m]
    for m in mats: _atlas_tree(m, img, final=False)
    sc = bpy.context.scene; sc.render.bake.target = 'IMAGE_TEXTURES'; sc.render.bake.margin = 12; sc.cycles.samples = 16
    bpy.ops.object.bake(type='EMIT')
    img.filepath_raw = path_png; img.file_format = 'PNG'; img.save()
    for m in mats: _atlas_tree(m, img, final=True)
    return img

def export(s):
    # junta tudo, assa a oclusão nos vértices e multiplica na cor (cantos e sob as molduras ficam mais escuros)
    for ob in bpy.context.scene.objects: ob.select_set(ob in OBJS)
    bpy.context.view_layer.objects.active = OBJS[0]
    for ob in OBJS:
        for md in list(ob.modifiers):
            bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = OBJS[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)   # nó na origem: base em y = 0 no próprio GLB
    me = ob.data
    me.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = me.color_attributes['AO']
    sc = bpy.context.scene; sc.render.bake.target = 'VERTEX_COLORS'; sc.cycles.samples = 64
    bpy.ops.object.bake(type='AO')
    col, ao = me.color_attributes['Col'], me.color_attributes['AO']
    for i in range(len(col.data)):
        k = 0.62 + 0.38 * ao.data[i].color[0]   # oclusão macia: canto escurece, nunca vira preto
        c = col.data[i].color; col.data[i].color = (c[0] * k, c[1] * k, c[2] * k, 1)
    me.color_attributes.remove(me.color_attributes['AO'])
    me.color_attributes.active_color = me.color_attributes['Col']
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    path = os.path.join(OUT, f"{s['id']}.glb")
    if s.get('atlas'):   # modo atlas (alternativa B): UV + atlas pintado 4K em webp; cor de vértice fica só como fonte
        bake_atlas(ob, int(s['atlas']), os.path.join(OUT, f"{s['id']}-atlas.png"))
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_vertex_color='NONE',
                                  export_image_format='WEBP', export_image_quality=92)
    else:
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_vertex_color='ACTIVE')
    json.dump({'id': s['id'], 'tris': tris, 'bytes': os.path.getsize(path), 'atlas': s.get('atlas')}, open(os.path.join(OUT, f"{s['id']}.json"), 'w'))
    print('casa', s['id'], 'triângulos', tris, flush=True)

for s in SPEC:
    reset(); OBJS.clear(); MATS.clear()
    {'fonte': fountain, 'banca': stall, 'mesas': terrace}.get(s.get('kind'), house)(s); export(s)
