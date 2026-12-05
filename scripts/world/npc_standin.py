# W21 (issue #156): personagens SUBSTITUTOS sintéticos, para testar a máscara de regiões e o tint do motor sem os
# GLBs do Meshy (que só existem em /dados/world, no servidor). Não são os personagens do jogo e não vão para produção:
# um boneco de tubos com esqueleto de nomes Mixamo, uma textura 1024² pintada por numpy (ilhas UV por parte do corpo)
# e clipes Idle/Walk/Wave/Interact. Reproduz de propósito as armadilhas das texturas reais: sobrancelha e olho,
# barba por fazer (base_m), cardigã de tricô no tom da pele (base_old), cabelo longo (base_young), mechas soltas.
# Uso: blender -b --python scripts/world/npc_standin.py -- <dir> [id...]
#   grava <dir>/hd/.tmp/meshy/<id>/merged.glb (o mesmo lugar em que o meshy_npc.mjs deixa o merged.glb)
import bpy, bmesh, sys, os, math, site
# Blender de distribuição (apt) usa o Python do sistema e pode não ter numpy: aceita o do usuário (pip install --user numpy)
for _p in [os.environ.get('NPC_PYDEPS'), site.getusersitepackages()]:
    if _p and os.path.isdir(_p) and _p not in sys.path: sys.path.append(_p)
import numpy as np
from mathutils import Vector, Matrix

a = sys.argv[sys.argv.index('--') + 1:]
DIR = a[0]
HEIGHT = {'baker': 1.68, 'base_m': 1.79, 'base_old': 1.72, 'base_young': 1.66}
IDS = a[1:] or list(HEIGHT)
T = 1024
SKIN = (0.85, 0.62, 0.52)
STYLE = {
    'baker': dict(hair=(0.25, 0.15, 0.10), shirt=(0.66, 0.75, 0.88), top=(0.93, 0.91, 0.89), pants=(0.10, 0.11, 0.16), shoes=(0.30, 0.19, 0.12)),
    'base_m': dict(hair=(0.30, 0.19, 0.12), shirt=(0.74, 0.74, 0.74), top=None, pants=(0.10, 0.11, 0.17), shoes=(0.30, 0.19, 0.12)),
    'base_old': dict(hair=(0.62, 0.62, 0.62), shirt=(0.92, 0.92, 0.90), top=(0.72, 0.62, 0.48), pants=(0.36, 0.25, 0.16), shoes=(0.10, 0.09, 0.09)),
    'base_young': dict(hair=(0.52, 0.38, 0.25), shirt=(0.93, 0.93, 0.92), top=(0.36, 0.46, 0.62), pants=(0.08, 0.08, 0.09), shoes=(0.93, 0.93, 0.92)),
}
RECT = {
    'head': (0.02, 0.70, 0.50, 0.98), 'torso': (0.02, 0.34, 0.50, 0.68), 'armL': (0.54, 0.70, 0.74, 0.98), 'armR': (0.76, 0.70, 0.96, 0.98),
    'legL': (0.54, 0.20, 0.74, 0.66), 'legR': (0.76, 0.20, 0.96, 0.66), 'handL': (0.54, 0.10, 0.63, 0.18), 'handR': (0.65, 0.10, 0.74, 0.18),
    'footL': (0.76, 0.10, 0.85, 0.18), 'footR': (0.87, 0.10, 0.96, 0.18), 'neck': (0.02, 0.24, 0.20, 0.32), 'hair': (0.22, 0.04, 0.50, 0.32),
    'lock0': (0.02, 0.04, 0.06, 0.12), 'lock1': (0.08, 0.04, 0.12, 0.12), 'lock2': (0.14, 0.04, 0.18, 0.12),
}
EYE_V = 0.554   # altura dos olhos na ilha da cabeça (= 0,9375 da altura do corpo)


def noise(shape, seed, scale=1):
    r = np.random.default_rng(seed).random((shape[0] // scale + 2, shape[1] // scale + 2)).astype(np.float32)
    return np.repeat(np.repeat(r, scale, 0), scale, 1)[:shape[0], :shape[1]]


def paint(tex, rect, f):
    """f(uu, vv) → rgb; uu = ângulo (0,5 = frente), vv = ao longo do tubo. Pinta com 6 px de sangria."""
    u0, v0, u1, v1 = rect
    x0, x1, y0, y1 = int(u0 * T) - 6, int(u1 * T) + 6, int(v0 * T) - 6, int(v1 * T) + 6
    xs = np.clip((np.arange(x0, x1) + 0.5 - u0 * T) / ((u1 - u0) * T), 0, 1)
    ys = np.clip((np.arange(y0, y1) + 0.5 - v0 * T) / ((v1 - v0) * T), 0, 1)
    uu, vv = np.meshgrid(xs, ys)
    tex[y0:y1, x0:x1] = np.clip(f(uu.astype(np.float32), vv.astype(np.float32)), 0, 1)


def cloth(col, uu, vv, seed, weave=0.05, folds=0.06):
    n = noise(uu.shape, seed) - 0.5
    shade = 0.86 + 0.14 * np.cos((uu - 0.5) * 2 * math.pi) + folds * np.sin(vv * 23 + uu * 9)
    return np.array(col, np.float32) * (shade + weave * n)[..., None]


def knit(col, uu, vv, seed):  # tricô: nervuras claras/escuras que encostam no tom de pele
    rib = 0.5 + 0.5 * np.sin(uu * 2 * math.pi * 38) * np.sin(vv * 2 * math.pi * 30)
    c = cloth(col, uu, vv, seed, weave=0.10)
    return c * (0.84 + 0.30 * rib)[..., None] + (np.array(SKIN, np.float32) - np.array(col, np.float32)) * (0.35 * rib * rib)[..., None]


def skin(uu, vv, seed):
    n = noise(uu.shape, seed, 2) - 0.5
    shade = 0.90 + 0.10 * np.cos((uu - 0.5) * 2 * math.pi)
    return np.array(SKIN, np.float32) * (shade + 0.05 * n)[..., None]


def hairtex(col, uu, vv, seed):
    strand = np.repeat(np.random.default_rng(seed).random((1, uu.shape[1])).astype(np.float32), uu.shape[0], 0)
    return np.array(col, np.float32) * (0.72 + 0.5 * strand + 0.1 * (noise(uu.shape, seed + 1) - 0.5))[..., None]


def texture(pid):
    s = STYLE[pid]
    tex = np.zeros((T, T, 3), np.float32) + 0.18

    def head(uu, vv):
        c = skin(uu, vv, 1)
        du = np.abs(uu - 0.5)
        c[..., 1] -= 0.04 * np.exp(-((du - 0.10) ** 2 / 0.002 + (vv - 0.38) ** 2 / 0.01))   # bochecha
        if pid == 'base_old':
            c *= (1 - 0.10 * (np.sin(vv * 90 + uu * 14) > 0.93))[..., None]                 # rugas
        if pid == 'base_m':  # barba por fazer: escurece queixo e maxilar com o tom do cabelo
            m = np.clip((0.40 - vv) * 12, 0, 1) * np.clip((0.30 - du) * 12, 0, 1) * (0.55 + 0.45 * noise(uu.shape, 7))
            c = c * (1 - 0.8 * m[..., None]) + np.array(s['hair'], np.float32) * 0.8 * m[..., None]
            # como no modelo real (capturas do #226): sombra de barba sem croma (cai no cinza da camisa), cavanhaque e
            # costeleta na cor do cabelo até abaixo do queixo, e um tom de passagem cinza entre a costeleta e a pele
            g = np.clip((0.34 - vv) * 10, 0, 1) * np.clip((0.26 - du) * 10, 0, 1) * (noise(uu.shape, 8, 2) > 0.45)
            c = c * (1 - 0.7 * g[..., None]) + 0.52 * 0.7 * g[..., None]
            hb = hairtex(s['hair'], uu, vv, 9)
            for mk in ((vv < 0.13) & (du < 0.09), (du > 0.215) & (du < 0.27) & (vv > 0.30)):
                c[mk] = hb[mk]
            tr = (du > 0.19) & (du <= 0.215) & (vv > 0.34) & (vv < 0.80)
            c[tr] = (0.50, 0.49, 0.50)
        mouth = (np.abs(vv - 0.25) < 0.018) & (du < 0.05)
        c[mouth] = (0.70, 0.36, 0.34)
        for sx in (-1, 1):
            e = ((uu - 0.5 - sx * 0.065) / 0.028) ** 2 + ((vv - EYE_V) / 0.024) ** 2
            c[e < 1] = (0.93, 0.92, 0.90)
            c[((uu - 0.5 - sx * 0.065) / 0.011) ** 2 + ((vv - EYE_V) / 0.019) ** 2 < 1] = (0.16, 0.10, 0.07)
        brow = (np.abs(vv - 0.645) < 0.017) & (du > 0.03) & (du < 0.105)
        h = hairtex(s['hair'], uu, vv, 3)
        browcol = hairtex(tuple(x * 0.55 for x in s['hair']) if pid != 'base_old' else (0.45, 0.45, 0.45), uu, vv, 4)
        c[brow] = browcol[brow]
        back = {'baker': 0.30, 'base_m': 0.46, 'base_old': 0.50, 'base_young': 0.34}[pid]
        line = np.where(du < 0.20, 0.82, np.where(du < 0.26, 0.82 - (du - 0.20) / 0.06 * (0.82 - back), back))
        if pid == 'base_old': line = np.where(du < 0.24, 0.90, line)                           # entradas
        hm = vv > line
        c[hm] = h[hm]
        return c

    def torso(uu, vv):
        du = np.abs(uu - 0.5)
        base = s['top'] if pid in ('base_old', 'base_young') else s['shirt']
        c = knit(base, uu, vv, 11) if pid == 'base_old' else cloth(base, uu, vv, 11)
        shirt = cloth(s['shirt'], uu, vv, 12)
        if pid == 'base_old':
            op = du < np.where(vv > 0.6, 0.03 + (vv - 0.6) * 0.22, 0.03)
            c[op] = shirt[op]
        if pid == 'base_young':
            op = du < 0.09
            c[op] = shirt[op]
        if pid in ('base_old', 'base_young'):
            # pontinhos do modelo real: brilho do tricô na cor da camisa e sombra na cor da calça, mais densos na barra
            n = noise(uu.shape, 16, 4); barra = (vv < 0.24)   # 4 px da textura = 2 texels da máscara
            dark = cloth(s['pants'], uu, vv, 17)
            if pid == 'base_old':
                hi = (n > np.where(barra, 0.70, 0.975)) & ~op
                c[hi] = shirt[hi]
            lo = (n < np.where(barra, 0.12, 0.02)) & ~op
            c[lo] = dark[lo]
        pants = cloth(s['pants'], uu, vv, 13)
        pm = vv < 0.15
        c[pm] = pants[pm]
        if pid == 'baker':
            ap = (du < 0.17) & (vv < 0.80) | ((np.abs(du - 0.12) < 0.02) & (vv >= 0.80))
            apron = cloth(s['top'], uu, vv, 14, folds=0.03)
            c[ap] = apron[ap]
        if pid != 'base_old':
            nk = (vv > 0.93) | ((vv > 0.84) & (du < (vv - 0.84) * 0.7))
            sk = skin(uu, vv, 15)
            c[nk] = sk[nk]
        return c

    def arm(seed):
        def f(uu, vv):  # vv: 0 = ombro, 1 = punho
            if pid == 'baker':
                c = cloth(s['shirt'], uu, vv, seed); sk = skin(uu, vv, seed + 1); m = vv > 0.5; c[m] = sk[m]; return c
            if pid == 'base_old':
                c = knit(s['top'], uu, vv, seed); cu = cloth(s['shirt'], uu, vv, seed + 1); m = vv > 0.93; c[m] = cu[m]; return c
            return cloth(s['top'] or s['shirt'], uu, vv, seed)
        return f

    paint(tex, RECT['head'], head)
    paint(tex, RECT['torso'], torso)
    paint(tex, RECT['armL'], arm(21)); paint(tex, RECT['armR'], arm(23))
    for k, sd in (('legL', 31), ('legR', 32)): paint(tex, RECT[k], lambda uu, vv, sd=sd: cloth(s['pants'], uu, vv, sd))
    for k, sd in (('handL', 41), ('handR', 42)): paint(tex, RECT[k], lambda uu, vv, sd=sd: skin(uu, vv, sd))
    def neck(uu, vv):
        c = skin(uu, vv, 43)
        if pid == 'base_m':   # a barba desce pelo pescoço (abaixo da faixa do rosto)
            m = (np.clip((vv - 0.55) * 6, 0, 1) * np.clip((0.28 - np.abs(uu - 0.5)) * 10, 0, 1) * (noise(uu.shape, 44, 2) > 0.4))[..., None]
            c = c * (1 - 0.8 * m) + np.array(s['hair'], np.float32) * 0.8 * m
        return c
    paint(tex, RECT['neck'], neck)
    for k, sd in (('footL', 51), ('footR', 52)): paint(tex, RECT[k], lambda uu, vv, sd=sd: cloth(s['shoes'], uu, vv, sd, weave=0.03, folds=0.02))
    for k, sd in (('hair', 61), ('lock0', 62), ('lock1', 63), ('lock2', 64)): paint(tex, RECT[k], lambda uu, vv, sd=sd: hairtex(s['hair'], uu, vv, sd))
    return tex


def build(pid):
    H = HEIGHT[pid]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    wts = {}   # índice do vértice → osso

    def tube(rect, p0, p1, rad, bone, nr=10, ns=14, arc=None):
        """rad(t) → (r1, r2); bone(t) → nome. u = ângulo (0,5 = frente, −Y), v = t."""
        p0, p1 = Vector(p0) * H, Vector(p1) * H
        d = (p1 - p0).normalized()
        e2 = Vector((0, -1, 0)) if abs(d.y) < 0.9 else Vector((0, 0, 1))
        e1 = e2.cross(d).normalized(); e2 = d.cross(e1).normalized()
        if e2.y > 0 and abs(d.y) < 0.9: e1, e2 = -e1, -e2
        a0, a1 = arc or (-math.pi, math.pi)
        cols = ns + 1 if arc else ns
        rings = []
        for i in range(nr + 1):
            t = i / nr; r1, r2 = rad(t); ring = []
            for j in range(cols):
                ph = a0 + (a1 - a0) * j / ns
                v = bm.verts.new(p0 + (p1 - p0) * t + e1 * (math.sin(ph) * r1 * H) + e2 * (math.cos(ph) * r2 * H))
                ring.append(v)
            rings.append(ring)
        bm.verts.index_update()
        for i, ring in enumerate(rings):
            for v in ring: wts[v.index] = bone(i / nr)
        u0, v0, u1, v1 = rect
        for i in range(nr):
            for j in range(ns):
                j2 = (j + 1) % cols
                # frente do tubo = e2; visto de fora, o sentido anti-horário é j2 → j
                quad = [(i, j2, j + 1), (i, j, j), (i + 1, j, j), (i + 1, j2, j + 1)]
                try: f = bm.faces.new([rings[r][c] for r, c, _ in quad])
                except ValueError: continue
                for lp, (r, _, ju) in zip(f.loops, quad):
                    lp[uvl].uv = (u0 + (u1 - u0) * ju / ns, v0 + (v1 - v0) * r / nr)

    ball = lambda r1, r2: (lambda t: (max(r1 * math.sqrt(max(1 - (2 * t - 1) ** 2, 0)), 0.002), max(r2 * math.sqrt(max(1 - (2 * t - 1) ** 2, 0)), 0.002)))
    lerp = lambda x, y, t: x + (y - x) * t

    def torso_r(t):
        pts = [(0, 0.105), (0.15, 0.11), (0.35, 0.095), (0.75, 0.115), (0.92, 0.10), (1, 0.03)]
        for (ta, ra), (tb, rb) in zip(pts, pts[1:]):
            if t <= tb: r = lerp(ra, rb, (t - ta) / (tb - ta)); return (r, r * 0.62)
    def torso_b(t):
        z = 0.50 + 0.34 * t
        return 'Hips' if z < 0.57 else 'Spine' if z < 0.635 else 'Spine1' if z < 0.705 else 'Spine2'
    tube(RECT['torso'], (0, 0, 0.50), (0, 0, 0.84), torso_r, torso_b, nr=14, ns=20)
    tube(RECT['neck'], (0, 0, 0.82), (0, 0, 0.885), lambda t: (0.03, 0.03), lambda t: 'Neck', nr=3, ns=10)
    tube(RECT['head'], (0, 0, 0.86), (0, 0, 1.0), ball(0.062, 0.072), lambda t: 'Head', nr=18, ns=28)
    for s, side in ((1, 'Left'), (-1, 'Right')):
        sfx = 'L' if s > 0 else 'R'
        tube(RECT['arm' + sfx], (s * 0.125, 0, 0.815), (s * 0.36, 0, 0.50), lambda t: (lerp(0.034, 0.024, t),) * 2, lambda t, side=side: side + ('Arm' if t < 0.5 else 'ForeArm'), nr=8, ns=10)
        tube(RECT['hand' + sfx], (s * 0.355, 0, 0.51), (s * 0.41, 0, 0.425), ball(0.024, 0.014), lambda t, side=side: side + 'Hand', nr=5, ns=8)
        tube(RECT['leg' + sfx], (s * 0.055, 0, 0.04), (s * 0.068, 0, 0.555), lambda t: (lerp(0.034, 0.062, t) * (1 if t < 0.95 else 0.6),) * 2, lambda t, side=side: side + ('Leg' if t < 0.5 else 'UpLeg'), nr=10, ns=12)
        tube(RECT['foot' + sfx], (s * 0.055, 0.045, 0.024), (s * 0.055, -0.115, 0.02), ball(0.034, 0.024), lambda t, side=side: side + 'Foot', nr=5, ns=8)
    if pid == 'baker':
        tube(RECT['hair'], (0, 0.075, 0.875), (0, 0.075, 0.945), ball(0.036, 0.036), lambda t: 'Head', nr=6, ns=10)
    if pid == 'base_young':   # cabelo solto: casca aberta na frente, do topo até os ombros
        tube(RECT['hair'], (0, 0.012, 0.77), (0, 0.004, 0.995), lambda t: (lerp(0.082, 0.07, t) * (1 if t < 0.9 else 0.75), lerp(0.092, 0.08, t) * (1 if t < 0.9 else 0.75)), lambda t: 'Head', nr=10, ns=18, arc=(0.34 * math.pi, 1.66 * math.pi))
    locks = [(1, 0), (-1, 1)] + ([(1, 2)] if pid in ('baker', 'base_young') else [])
    for s, i in locks:   # mechas soltas junto da orelha: tira estreita com ilha UV própria
        off = 0.012 * (i == 2)
        tube(RECT[f'lock{i}'], (s * 0.066, -0.012 + off * 2, 0.895), (s * 0.063, -0.02 + off, 0.955), lambda t: (0.012, 0.004), lambda t: 'Head', nr=3, ns=4, arc=(-0.5 * math.pi - s * 0.6, 0.5 * math.pi - s * 0.6))

    me = bpy.data.meshes.new(pid)
    bm.normal_update(); bm.to_mesh(me); bm.free()
    body = bpy.data.objects.new(pid, me); bpy.context.collection.objects.link(body)
    for p in me.polygons: p.use_smooth = True

    # ------------------------------------------------------------ esqueleto (nomes do Mixamo)
    ad = bpy.data.armatures.new('Armature'); arm = bpy.data.objects.new('Armature', ad); bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    B = [('Hips', (0, 0, .53), (0, 0, .60), None), ('Spine', (0, 0, .60), (0, 0, .67), 'Hips'), ('Spine1', (0, 0, .67), (0, 0, .74), 'Spine'),
         ('Spine2', (0, 0, .74), (0, 0, .82), 'Spine1'), ('Neck', (0, 0, .84), (0, 0, .875), 'Spine2'), ('Head', (0, 0, .875), (0, 0, 1.0), 'Neck'),
         ('HeadTop_End', (0, 0, 1.0), (0, 0, 1.03), 'Head')]
    for s, side in ((1, 'Left'), (-1, 'Right')):
        B += [(side + 'Shoulder', (s * .02, 0, .80), (s * .125, 0, .815), 'Spine2'), (side + 'Arm', (s * .125, 0, .815), (s * .2425, 0, .6575), side + 'Shoulder'),
              (side + 'ForeArm', (s * .2425, 0, .6575), (s * .36, 0, .50), side + 'Arm'), (side + 'Hand', (s * .36, 0, .50), (s * .41, 0, .425), side + 'ForeArm'),
              (side + 'UpLeg', (s * .068, 0, .53), (s * .0615, 0, .2975), 'Hips'), (side + 'Leg', (s * .0615, 0, .2975), (s * .055, 0, .045), side + 'UpLeg'),
              (side + 'Foot', (s * .055, 0, .045), (s * .055, -.09, .012), side + 'Leg'), (side + 'ToeBase', (s * .055, -.09, .012), (s * .055, -.13, .012), side + 'Foot')]
    for n, h, t, par in B:
        eb = ad.edit_bones.new('mixamorig:' + n); eb.head = Vector(h) * H; eb.tail = Vector(t) * H
        if par: eb.parent = ad.edit_bones['mixamorig:' + par]
    bpy.ops.object.mode_set(mode='OBJECT')
    for n, *_ in B: body.vertex_groups.new(name='mixamorig:' + n)
    for vi, bn in wts.items(): body.vertex_groups['mixamorig:' + bn].add([vi], 1.0, 'REPLACE')
    body.parent = arm
    body.modifiers.new('Armature', 'ARMATURE').object = arm

    # ------------------------------------------------------------ material + textura
    raw = os.path.join(DIR, 'hd/.tmp/meshy', pid); os.makedirs(raw, exist_ok=True)
    tex = texture(pid)
    img = bpy.data.images.new(pid + '_cor', T, T, alpha=False)
    img.pixels.foreach_set(np.concatenate([tex, np.ones((T, T, 1), np.float32)], -1).ravel())
    img.filepath_raw = os.path.join(raw, 'standin_cor.png'); img.file_format = 'PNG'; img.save()
    mat = bpy.data.materials.new(pid); mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    tn = mat.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = img
    mat.node_tree.links.new(tn.outputs[0], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.8; bsdf.inputs['Metallic'].default_value = 0
    me.materials.append(mat)

    # ------------------------------------------------------------ clipes (rotações em eixos do mundo → eixo local do osso)
    pb = arm.pose.bones
    USED = ['Spine', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg']
    for n in USED: pb['mixamorig:' + n].rotation_mode = 'QUATERNION'
    def setrot(n, rots):
        b = pb['mixamorig:' + n]; M = b.bone.matrix_local.to_3x3(); R = Matrix.Identity(3)
        for ax, ang in rots: R = Matrix.Rotation(ang, 3, ax) @ R
        b.rotation_quaternion = (M.inverted() @ R @ M).to_quaternion()
    arm.animation_data_create()
    def clip(name, n, pose):
        act = bpy.data.actions.new(name); arm.animation_data.action = act
        for f in range(0, n + 1, 3):
            p = 2 * math.pi * f / n
            rest = {k: [] for k in USED}; rest['LeftArm'] = [('Y', 0.5)]; rest['RightArm'] = [('Y', -0.5)]
            rest.update(pose(p))
            for k, r in rest.items():
                setrot(k, r); pb['mixamorig:' + k].keyframe_insert('rotation_quaternion', frame=f + 1)
        arm.animation_data.action = None
        act.use_fake_user = True
        tr = arm.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 1, act)
    s_ = math.sin
    clip('Idle', 48, lambda p: {'Spine': [('X', 0.025 * s_(p))], 'Head': [('Z', 0.06 * s_(p))]})
    clip('Walk', 24, lambda p: {
        'LeftUpLeg': [('X', 0.45 * s_(p))], 'RightUpLeg': [('X', -0.45 * s_(p))],
        'LeftLeg': [('X', -0.6 * max(0, math.cos(p)))], 'RightLeg': [('X', -0.6 * max(0, -math.cos(p)))],
        'LeftArm': [('Y', 0.5), ('X', -0.35 * s_(p))], 'RightArm': [('Y', -0.5), ('X', 0.35 * s_(p))]})
    clip('Wave', 36, lambda p: {'RightArm': [('Y', 1.9 * min(1, 2 * s_(p / 2)) - 0.5 * (1 - min(1, 2 * s_(p / 2))))], 'RightForeArm': [('Y', 0.35 * s_(3 * p))]})
    clip('Interact', 36, lambda p: {'LeftForeArm': [('X', 0.9 + 0.2 * s_(2 * p))], 'RightForeArm': [('X', 0.9 - 0.2 * s_(2 * p))], 'Head': [('X', 0.08 * s_(2 * p))]})
    for n in USED: pb['mixamorig:' + n].rotation_quaternion = (1, 0, 0, 0)
    dst = os.path.join(raw, 'merged.glb')
    bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animation_mode='NLA_TRACKS', export_force_sampling=True)
    print(f'standin {pid}: {len(me.polygons)} faces → {dst}', flush=True)


for pid in IDS:
    build(pid)
