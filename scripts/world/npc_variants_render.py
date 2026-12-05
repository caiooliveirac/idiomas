# Versão de RENDER OFFLINE (grades de variantes com perfis de crianças e cachorro, PR #206). O motor usa a máscara
# do npc_variants.py --mask-only (issue #156); este arquivo só gera imagens de conferência.
# W21 (I-174): quantos NPCs dá para tirar de UM personagem do Meshy só com variações grátis.
# Máscara de regiões no espaço UV (cor + altura do corpo), recolorização que preserva o sombreado,
# proporções pelo esqueleto e uma grade 3x3 renderizada (Cycles CPU). Não toca no pacote do site.
# Uso: blender -b --python scripts/world/npc_variants.py -- <merged.glb> <pasta de saída>
#   (o GLB de entrada é o merged.glb do meshy_npc.mjs, ANTES do gltfpack: o importador do Blender não lê meshopt)
import bpy, sys, os, time, math
import numpy as np
from mathutils import Vector

T0 = time.time()
a = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = a[0], a[1]
PERFIL = a[2] if len(a) > 2 else 'baker'
QUAIS = [int(x) for x in a[3].split(',')] if len(a) > 3 else None   # índices das variantes a renderizar
os.makedirs(OUT, exist_ok=True)
tick = {}
def mark(k): tick[k] = round(time.time() - T0, 1); print(f'[{tick[k]:7.1f}s] {k}', flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
body = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
for o in bpy.data.objects:
    if o.type == 'MESH' and o is not body: o.hide_render = True; o.hide_viewport = True
mat = body.material_slots[0].material
tex = next(n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE' and any(l.to_socket.name == 'Base Color' for l in n.outputs[0].links))
IMG = tex.image
W, H = IMG.size
src = np.empty(W * H * 4, np.float32); IMG.pixels.foreach_get(src)
src = src.reshape(H, W, 4)          # sRGB, linha 0 = v=0 (de baixo para cima)
mark('importou')

# ---------------------------------------------------------------- altura do corpo em cada texel (pose de repouso)
arm.data.pose_position = 'REST'; bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
me = body.evaluated_get(dg).to_mesh()
me.calc_loop_triangles()
uvl = me.uv_layers.active.data
R = 512
hmap = np.full((R, R), np.nan, np.float32)
mw = body.matrix_world
zs = np.array([(mw @ v.co).z for v in me.vertices], np.float32)
zmin, zmax = float(zs.min()), float(zs.max())
for t in me.loop_triangles:
    uv = np.array([uvl[l].uv[:] for l in t.loops], np.float32) * R
    z = zs[list(t.vertices)].mean()
    x0, y0 = np.floor(uv.min(0)).astype(int); x1, y1 = np.ceil(uv.max(0)).astype(int)
    x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, R - 1), min(y1, R - 1)
    if x1 < x0 or y1 < y0: continue
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    (ax, ay), (bx, by), (cx, cy) = uv
    d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(d) < 1e-9: hmap[int(uv[:, 1].mean()) % R, int(uv[:, 0].mean()) % R] = z; continue
    l1 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / d
    l2 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / d
    ins = (l1 >= -0.02) & (l2 >= -0.02) & (1 - l1 - l2 >= -0.02)
    sub = hmap[y0:y1 + 1, x0:x1 + 1]; sub[ins] = z
body.evaluated_get(dg).to_mesh_clear()
# preenche as calhas (sangria entre ilhas) com a média dos vizinhos conhecidos
for _ in range(40):
    m = np.isnan(hmap)
    if not m.any(): break
    v = np.where(m, 0, hmap); c = (~m).astype(np.float32)
    s = sum(np.roll(np.roll(v, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1))
    n = sum(np.roll(np.roll(c, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1))
    hmap = np.where(m & (n > 0), s / np.maximum(n, 1), hmap)
hmap = np.nan_to_num(hmap, nan=(zmin + zmax) / 2)
hrel = (np.repeat(np.repeat(hmap, H // R, 0), W // R, 1) - zmin) / (zmax - zmin)   # 0 = pé, 1 = topo da cabeça
arm.data.pose_position = 'POSE'
mark('mapa de altura')

# ---------------------------------------------------------------- regiões por cor (k-means) + altura
NAMES = ['outro', 'pele', 'cabelo', 'camisa', 'avental', 'calca', 'sapatos']
rgb = src[..., :3]
def feat(x):  # sRGB → (luz, croma a, croma b) aproximado, barato e bom o bastante para separar 5 materiais
    r, g, b = x[..., 0], x[..., 1], x[..., 2]
    L = 0.299 * r + 0.587 * g + 0.114 * b
    return np.stack([L * 1.0, (r - g) * 2.0, (b - (r + g) / 2) * 2.0], -1)
# Perfis: cada cor-semente vira uma região conforme a altura relativa (0 = pé, 1 = topo da cabeça).
# 'avental' = camada de cima (avental, cardigã, jaqueta). Regras: lista de (h_min, h_max, região).
NI = {n: i for i, n in enumerate(NAMES)}
PERFIS = {
    'baker': [((0.93, 0.91, 0.89), [(0, 1, 'avental')]), ((0.66, 0.75, 0.88), [(0, 1, 'camisa')]),
              ((0.10, 0.11, 0.16), [(0, 0.06, 'sapatos'), (0.06, 0.80, 'calca'), (0.80, 1, 'cabelo')]),
              ((0.85, 0.62, 0.52), [(0, 1, 'pele')]),
              ((0.25, 0.15, 0.10), [(0, 0.12, 'sapatos'), (0.80, 1, 'cabelo')])],
    'base_m': [((0.74, 0.74, 0.74), [(0, 1, 'camisa')]),
               ((0.10, 0.11, 0.17), [(0, 0.05, 'sapatos'), (0.05, 0.80, 'calca'), (0.80, 1, 'cabelo')]),
               ((0.85, 0.62, 0.52), [(0, 1, 'pele')]),
               ((0.30, 0.19, 0.12), [(0, 0.10, 'sapatos'), (0.80, 1, 'cabelo')])],
    'base_old': [((0.92, 0.92, 0.90), [(0, 0.85, 'camisa'), (0.85, 1, 'cabelo')]),
                 ((0.72, 0.62, 0.48), [(0.30, 0.86, 'avental')]),
                 ((0.85, 0.62, 0.52), [(0, 1, 'pele')]),
                 ((0.36, 0.25, 0.16), [(0.06, 0.60, 'calca')]),
                 ((0.62, 0.62, 0.62), [(0.85, 1, 'cabelo')]),
                 ((0.10, 0.09, 0.09), [(0, 0.08, 'sapatos'), (0.08, 0.60, 'calca')])],
    'kid_girl': [((0.90, 0.68, 0.58), [(0, 1, 'pele')]),
                 ((0.45, 0.32, 0.20), [(0.62, 1, 'cabelo')]),
                 ((0.22, 0.35, 0.55), [(0.06, 0.78, 'calca')]),        # jardineira jeans
                 ((0.95, 0.95, 0.95), [(0, 0.08, 'sapatos'), (0.45, 0.78, 'camisa')]),
                 ((0.80, 0.25, 0.40), [(0.45, 0.78, 'camisa')]),       # listras da camiseta (até o ombro: acima é boca)
                 ((0.95, 0.85, 0.40), [(0.45, 0.78, 'camisa')]),
                 ((0.50, 0.72, 0.85), [(0.45, 0.78, 'camisa')])],
    'kid_boy': [((0.90, 0.66, 0.56), [(0, 1, 'pele')]),
                ((0.40, 0.27, 0.17), [(0.80, 1, 'cabelo')]),
                ((0.42, 0.42, 0.45), [(0, 0.08, 'sapatos'), (0.42, 0.90, 'camisa')]),   # moletom (e a parte cinza do tênis)
                ((0.20, 0.32, 0.50), [(0.05, 0.60, 'calca')]),
                ((0.92, 0.92, 0.93), [(0, 0.08, 'sapatos'), (0.42, 0.90, 'camisa')]),
                ((0.14, 0.14, 0.15), [(0, 0.06, 'sapatos')])],
    'dog': [((0.80, 0.55, 0.33), [(0, 1, 'camisa')]),      # pelo caramelo
            ((0.90, 0.84, 0.76), [(0, 1, 'avental')]),     # pelo claro (peito, patas, focinho)
            ((0.15, 0.13, 0.13), [(0, 1, 'outro')]),       # nariz, olho, almofadas
            ((0.80, 0.50, 0.52), [(0, 1, 'outro')])],      # língua e boca
    'base_young': [((0.93, 0.93, 0.92), [(0, 0.08, 'sapatos'), (0.08, 0.85, 'camisa')]),
                   ((0.36, 0.46, 0.62), [(0.30, 0.86, 'avental')]),
                   ((0.08, 0.08, 0.09), [(0.06, 0.60, 'calca'), (0, 0.06, 'sapatos')]),
                   ((0.85, 0.62, 0.52), [(0, 1, 'pele')]),
                   ((0.52, 0.38, 0.25), [(0.62, 1, 'cabelo')])],
}
seeds = PERFIS[PERFIL]
proto = np.array([c for c, _ in seeds], np.float32)
F = feat(rgb).reshape(-1, 3)
C = feat(proto)
rng = np.random.default_rng(0)
smp = F[rng.choice(len(F), 200_000, replace=False)]
for _ in range(10):
    k = np.argmin(((smp[:, None] - C[None]) ** 2).sum(-1), 1)
    C = np.stack([smp[k == i].mean(0) if (k == i).any() else C[i] for i in range(len(C))])
k = np.argmin(((F[:, None] - C[None]) ** 2).sum(-1), 1).reshape(H, W)
lab = np.zeros((H, W), np.uint8)   # o que não casa com regra nenhuma fica 'outro' (não muda de cor)
for ci, (_, rules) in enumerate(seeds):
    for h0, h1, reg in rules:
        lab[(k == ci) & (hrel >= h0) & (hrel < h1 + (1e-6 if h1 >= 1 else 0))] = NI[reg]
mark('k-means')

# limpeza: moda numa janela 7x7 (abre/fecha morfológico por maioria)
def boxsum(x, r):
    c = np.cumsum(np.cumsum(np.pad(x, ((r + 1, r), (r + 1, r))), 0), 1)
    return c[2 * r + 1:, 2 * r + 1:] - c[:-2 * r - 1, 2 * r + 1:] - c[2 * r + 1:, :-2 * r - 1] + c[:-2 * r - 1, :-2 * r - 1]
votes = np.stack([boxsum((lab == i).astype(np.float32), 3) for i in range(len(NAMES))])
lab = np.argmax(votes, 0).astype(np.uint8)
del votes
skinfrac = boxsum((lab == 1).astype(np.float32), 15) / 961.0
lab[(lab == 2) & (skinfrac > {'kid_girl': 0.30, 'kid_boy': 0.30}.get(PERFIL, 0.45))] = 0   # criança: olho maior no rosto
soft = np.stack([boxsum((lab == i).astype(np.float32), 2) / 25.0 for i in range(len(NAMES))])  # bordas suaves para o tint
if PERFIL == 'dog':
    # pelagem não tem borda nítida entre caramelo e creme: peso contínuo em vez de classe dura
    mx, mn = rgb.max(-1), rgb.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-4); Lr = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    # nariz, olho e almofada (escuros, sem cor) e língua/boca (rosado: azul >= verde); o resto é pelo
    other = ((Lr < 0.30) & (sat < 0.45)) | ((rgb[..., 2] >= rgb[..., 1] * 0.98) & (rgb[..., 0] > rgb[..., 1] * 1.15))
    soft[0] = boxsum(other.astype(np.float32), 2) / 25.0
    soft[1:] = 0
    fur = 1 - soft[0]
    cream = np.clip((Lr - 0.66) / 0.14, 0, 1) * np.clip((0.40 - sat) / 0.18, 0, 1)
    cream = boxsum(cream.astype(np.float32), 2) / 25.0
    soft[3] = fur * (1 - cream); soft[4] = fur * cream
    lab = np.where(soft[0] > 0.5, 0, np.where(cream > 0.5, 4, 3)).astype(np.uint8)
mark('limpeza')

def save_png(arr, name, jpg=False, size=None):
    h, w = arr.shape[:2]
    if size and size < w:
        s = w // size; arr = arr[::s, ::s]; h, w = arr.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=True)
    a4 = np.concatenate([arr, np.ones((h, w, 1), np.float32)], -1) if arr.shape[2] == 3 else arr
    im.pixels.foreach_set(a4.astype(np.float32).ravel())
    im.filepath_raw = os.path.join(OUT, name); im.file_format = 'JPEG' if jpg else 'PNG'; im.save()
    return im
COL = np.array([[0.5, 0.5, 0.5], [1.0, 0.55, 0.35], [0.55, 0.25, 0.05], [0.2, 0.45, 1.0], [1, 1, 1], [0.05, 0.05, 0.35], [0.9, 0.1, 0.6]], np.float32)
idx = np.repeat((lab.astype(np.float32) / 255.0)[..., None], 3, -1)       # PNG de índice: valor = região (0..6)/255
save_png(idx, f'{PERFIL}-mascara-regioes-indice.png')
save_png(rgb * 0.45 + COL[lab] * 0.55, f'{PERFIL}-mascara-regioes-conferencia.jpg', jpg=True, size=1024)
counts = {NAMES[i]: round(float((lab == i).mean()) * 100, 1) for i in range(len(NAMES))}
print('regiões %', counts)

# ---------------------------------------------------------------- recolorização (linear, preserva sombreado)
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - 0.055)
LIN = lin(rgb)
lum = lambda x: x[..., 0] * 0.2126 + x[..., 1] * 0.7152 + x[..., 2] * 0.0722
MEAN = [np.median(LIN[lab == i], 0) if (lab == i).any() else np.ones(3) for i in range(len(NAMES))]
def recolor(spec):
    out = np.zeros_like(LIN)
    for i, name in enumerate(NAMES):
        w = soft[i][..., None]
        tgt = spec.get(name)
        if tgt is None: out += w * LIN; continue
        if name == 'camisa' and 'manchas' in spec:   # pelo com manchas: ruído de baixa frequência no UV (corta nas costuras das ilhas)
            t2 = lin(np.array(spec['manchas'], np.float32))
            l = (lum(LIN) / max(lum(MEAN[i]), 1e-4)) ** 0.75
            base = lin(np.array(tgt, np.float32)) * l[..., None]; spot = t2 * l[..., None]
            out += w * (base * (1 - SPOTS[..., None]) + spot * SPOTS[..., None]); continue
        t = lin(np.array(tgt, np.float32))
        if name == 'pele':  # razão por canal: mantém lábio, bochecha e olho com a variação original
            r = LIN * (t / MEAN[i])
            # pele escura: o branco do olho e o dente não podem escurecer junto
            keep = np.clip((lum(LIN) - lum(MEAN[i]) * 1.8) * 4, 0, 1)[..., None]
            r = r * (1 - keep) + LIN * keep
        else:                # luminância relativa × cor nova (detalhe do tecido e dobras ficam)
            g = 0.75 if lum(t) > lum(MEAN[i]) * 3 else 1.0
            l = (lum(LIN) / max(lum(MEAN[i]), 1e-4)) ** g
            r = t * l[..., None]
        out += w * r
    return np.clip(srgb(out), 0, 1)

def _spots():
    r = np.random.default_rng(7); g = np.zeros((H // 64, W // 64), np.float32)
    g[:] = r.random(g.shape)
    big = np.kron(g, np.ones((64, 64), np.float32))
    for _ in range(3): big = boxsum(big, 24) / (49.0 ** 2)
    return np.clip((big - 0.55) * 12, 0, 1)
SPOTS = _spots()
SKIN = {'claro': (0.93, 0.76, 0.66), 'medio_claro': (0.84, 0.63, 0.50), 'medio': (0.72, 0.50, 0.37), 'moreno': (0.56, 0.37, 0.26), 'escuro': (0.38, 0.24, 0.17)}
HAIR = {'preto': (0.05, 0.045, 0.045), 'castanho': (0.24, 0.14, 0.08), 'loiro': (0.80, 0.66, 0.42), 'ruivo': (0.62, 0.24, 0.09), 'grisalho': (0.62, 0.61, 0.60)}
VB = [  # baker — nome, cores, (altura, largura de ombro/quadril)
    ('original', {}, (1.0, 1.0)),
    ('preto · pele clara · camisa vinho · colete oliva', {'cabelo': HAIR['preto'], 'pele': SKIN['claro'], 'camisa': (0.45, 0.08, 0.10), 'avental': (0.33, 0.36, 0.20), 'calca': (0.35, 0.35, 0.36), 'sapatos': (0.06, 0.05, 0.05)}, (0.92, 0.94)),
    ('loiro · pele média-clara · camisa branca · avental marinho', {'cabelo': HAIR['loiro'], 'pele': SKIN['medio_claro'], 'camisa': (0.93, 0.93, 0.91), 'avental': (0.10, 0.14, 0.30), 'calca': (0.72, 0.64, 0.50), 'sapatos': (0.50, 0.34, 0.20)}, (1.05, 1.0)),
    ('ruivo · pele clara · camisa verde · avental bege', {'cabelo': HAIR['ruivo'], 'pele': SKIN['claro'], 'camisa': (0.25, 0.45, 0.28), 'avental': (0.82, 0.74, 0.60), 'calca': (0.22, 0.32, 0.52), 'sapatos': (0.35, 0.20, 0.10)}, (0.96, 1.06)),
    ('grisalho · pele média · camisa mostarda · avental couro', {'cabelo': HAIR['grisalho'], 'pele': SKIN['medio'], 'camisa': (0.80, 0.62, 0.20), 'avental': (0.40, 0.24, 0.13), 'calca': (0.08, 0.08, 0.09), 'sapatos': (0.06, 0.05, 0.05)}, (1.08, 1.04)),
    ('castanho · pele escura · camisa branca · avental vermelho', {'cabelo': HAIR['castanho'], 'pele': SKIN['escuro'], 'camisa': (0.93, 0.93, 0.91), 'avental': (0.65, 0.10, 0.10), 'calca': (0.60, 0.55, 0.40), 'sapatos': (0.30, 0.18, 0.10)}, (1.0, 0.97)),
    ('preto · pele morena · camisa rosa · avental chumbo', {'cabelo': HAIR['preto'], 'pele': SKIN['moreno'], 'camisa': (0.88, 0.62, 0.66), 'avental': (0.22, 0.23, 0.25), 'calca': (0.10, 0.12, 0.25), 'sapatos': (0.15, 0.09, 0.05)}, (0.94, 1.05)),
    ('castanho · pele média-clara · camisa bordô · avental celeste', {'cabelo': HAIR['castanho'], 'pele': SKIN['medio_claro'], 'camisa': (0.38, 0.06, 0.15), 'avental': (0.55, 0.72, 0.85), 'calca': (0.25, 0.30, 0.18), 'sapatos': (0.20, 0.12, 0.07)}, (1.03, 0.95)),
    ('grisalho · pele escura · camisa petróleo · avental branco', {'cabelo': HAIR['grisalho'], 'pele': SKIN['escuro'], 'camisa': (0.08, 0.30, 0.34), 'calca': (0.32, 0.22, 0.14), 'sapatos': (0.06, 0.05, 0.05)}, (0.98, 1.02)),
]

# ---------------------------------------------------------------- esqueleto: altura e largura sem escalar a malha por igual
pb = arm.pose.bones
HUMANO = 'mixamorig:Hips' in pb      # quadrúpede do Meshy: hips, spine2, chest, head, tail*
P = lambda n: pb['mixamorig:' + n] if HUMANO else pb[n]
if HUMANO:
    for n in ('Spine', 'LeftUpLeg', 'RightUpLeg', 'Neck', 'LeftShoulder', 'RightShoulder'):
        arm.data.bones['mixamorig:' + n].inherit_scale = 'NONE'   # filhos herdam a posição, não a escala
def lateral_scale(bone, s):
    m = (arm.matrix_world @ bone.bone.matrix_local).to_3x3()
    ax = max(range(3), key=lambda i: abs(m.col[i].normalized().x))   # eixo local mais alinhado com o X do mundo
    sc = [1.0, 1.0, 1.0]; sc[ax] = s; bone.scale = sc
def proportions(h, w):
    arm.scale = (h, h, h)
    if HUMANO: lateral_scale(P('Hips'), w); lateral_scale(P('Spine2'), w)
    else: lateral_scale(P('chest'), w)   # animal: tamanho geral + peito mais largo ou mais fino
    bpy.context.view_layer.update()

# ---------------------------------------------------------------- cena: luz, chão, câmeras
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'Standard'
sc.render.film_transparent = False
w0 = bpy.data.worlds.new('w'); sc.world = w0; w0.use_nodes = True
w0.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.66, 0.72, 1); w0.node_tree.nodes['Background'].inputs[1].default_value = 0.7
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), 0, math.radians(-35))); sun = bpy.context.object; sun.data.energy = 3.2; sun.data.angle = math.radians(8)
bpy.ops.mesh.primitive_plane_add(size=12); fl = bpy.context.object
fm = bpy.data.materials.new('chao'); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (0.42, 0.40, 0.38, 1); fl.data.materials.append(fm)
act = bpy.data.actions.get('Idle_Armature') or next(x for x in bpy.data.actions if x.name.startswith('Idle'))
arm.animation_data_create(); arm.animation_data.action = act
sc.frame_set(12)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
def aim(obj, at):
    d = Vector(at) - obj.location; obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
def head_pos():
    return arm.matrix_world @ (P('Head').head if HUMANO else P('head').tail)
mark('cena')

BW, BH, FS, FH = 440, 660, 226, 330   # corpo + coluna com rosto de frente e de perfil → bloco 666 x 660, grade 1998 x 1980
def render(path, w, h):
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.resolution_percentage = 100
    sc.render.filepath = path; sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path); a4 = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a4); bpy.data.images.remove(im)
    return a4.reshape(h, w, 4)[..., :3]

tiles = []
tmpd = os.path.join(OUT, 'tmp'); os.makedirs(tmpd, exist_ok=True)
VARS = {
    'baker': VB,
    'base_m': [('original', {}, (1.0, 1.0)),
               ('loiro · pele clara · camisa azul · calça cáqui', {'cabelo': HAIR['loiro'], 'pele': SKIN['claro'], 'camisa': (0.40, 0.55, 0.78), 'calca': (0.62, 0.56, 0.42), 'sapatos': (0.06, 0.05, 0.05)}, (0.95, 0.97)),
               ('preto · pele escura · camisa vinho · calça cinza', {'cabelo': HAIR['preto'], 'pele': SKIN['escuro'], 'camisa': (0.45, 0.08, 0.12), 'calca': (0.30, 0.30, 0.32), 'sapatos': (0.30, 0.18, 0.10)}, (1.05, 1.06)),
               ('ruivo · pele média · camisa verde · calça jeans', {'cabelo': HAIR['ruivo'], 'pele': SKIN['medio'], 'camisa': (0.25, 0.42, 0.26), 'calca': (0.20, 0.30, 0.50), 'sapatos': (0.12, 0.08, 0.05)}, (0.98, 1.02))],
    'base_old': [('original', {}, (1.0, 1.0)),
                 ('cardigã verde · camisa azul · calça cinza · pele média', {'avental': (0.28, 0.38, 0.26), 'camisa': (0.62, 0.72, 0.86), 'calca': (0.35, 0.35, 0.37), 'pele': SKIN['medio']}, (0.97, 1.03)),
                 ('cardigã vinho · calça marinho · pele escura · cabelo branco', {'avental': (0.42, 0.10, 0.14), 'calca': (0.10, 0.12, 0.25), 'pele': SKIN['escuro'], 'cabelo': (0.85, 0.85, 0.84)}, (1.02, 0.97)),
                 ('cardigã cinza · camisa xadrez não · calça bege · pele clara', {'avental': (0.45, 0.45, 0.47), 'calca': (0.70, 0.62, 0.48), 'pele': SKIN['claro']}, (0.94, 1.0))],
    'kid_girl': [('original', {}, (1.0, 1.0)),
                 ('loira · pele clara · jardineira rosa', {'cabelo': HAIR['loiro'], 'pele': SKIN['claro'], 'calca': (0.78, 0.42, 0.52)}, (0.96, 0.98)),
                 ('preto · pele escura · jardineira oliva · camiseta amarela', {'cabelo': HAIR['preto'], 'pele': SKIN['escuro'], 'calca': (0.33, 0.36, 0.20), 'camisa': (0.92, 0.80, 0.30)}, (1.04, 1.02)),
                 ('ruiva · pele média-clara · jardineira mostarda · camiseta azul', {'cabelo': HAIR['ruivo'], 'pele': SKIN['medio_claro'], 'calca': (0.72, 0.55, 0.20), 'camisa': (0.40, 0.58, 0.82)}, (0.98, 1.0))],
    'kid_boy': [('original', {}, (1.0, 1.0)),
                ('loiro · moletom vermelho · jeans preto', {'cabelo': HAIR['loiro'], 'pele': SKIN['claro'], 'camisa': (0.62, 0.10, 0.12), 'calca': (0.07, 0.07, 0.08)}, (0.95, 0.97)),
                ('preto · pele morena · moletom verde · calça cáqui', {'cabelo': HAIR['preto'], 'pele': SKIN['moreno'], 'camisa': (0.22, 0.40, 0.25), 'calca': (0.60, 0.54, 0.40)}, (1.04, 1.03)),
                ('castanho · pele escura · moletom marinho · tênis preto', {'cabelo': HAIR['castanho'], 'pele': SKIN['escuro'], 'camisa': (0.10, 0.13, 0.28), 'sapatos': (0.08, 0.08, 0.09)}, (1.0, 1.0))],
    'dog': [('caramelo (original)', {}, (1.0, 1.0)),
            ('preto com peito branco', {'camisa': (0.05, 0.045, 0.045), 'avental': (0.88, 0.86, 0.82)}, (1.08, 1.04)),
            ('chocolate', {'camisa': (0.30, 0.17, 0.10), 'avental': (0.55, 0.40, 0.28)}, (0.92, 0.96)),
            ('branco com manchas', {'camisa': (0.90, 0.88, 0.84), 'manchas': (0.22, 0.13, 0.08), 'avental': (0.92, 0.90, 0.86)}, (0.86, 0.97))],
    'base_young': [('original', {}, (1.0, 1.0)),
                   ('preto · pele morena · jaqueta verde-oliva · camiseta preta', {'cabelo': HAIR['preto'], 'pele': SKIN['moreno'], 'avental': (0.33, 0.36, 0.20), 'camisa': (0.08, 0.08, 0.09)}, (1.03, 1.0)),
                   ('loiro · pele clara · jaqueta bege · calça azul', {'cabelo': HAIR['loiro'], 'pele': SKIN['claro'], 'avental': (0.75, 0.66, 0.50), 'calca': (0.18, 0.26, 0.45)}, (0.95, 0.96)),
                   ('ruivo · pele escura · jaqueta vermelha · camiseta amarela', {'cabelo': HAIR['ruivo'], 'pele': SKIN['escuro'], 'avental': (0.60, 0.10, 0.10), 'camisa': (0.90, 0.78, 0.30)}, (1.0, 1.04))],
}
V = VARS[PERFIL]
idxs = QUAIS if QUAIS is not None else list(range(len(V)))
for vi in idxs:
    name, spec, (h, w) = V[vi]
    pix = rgb if not spec else recolor(spec)
    im = bpy.data.images.new(f'var{vi}', W, H, alpha=True)
    im.pixels.foreach_set(np.concatenate([pix, src[..., 3:]], -1).astype(np.float32).ravel())
    tex.image = im
    proportions(h, w); sc.frame_set(12)
    cam.data.lens = 50; cam.data.sensor_fit = 'VERTICAL'
    if HUMANO: cam.location = (1.15, -3.9, 1.0); aim(cam, (0, 0, 0.86 * 1.0))
    else: cam.location = (2.9, -2.5, 0.85); aim(cam, (0, 0.05, 0.42))
    full = render(os.path.join(tmpd, f'{vi}-corpo.png'), BW, BH)
    face_c = head_pos() + Vector((0, 0, 0.10 * h)) if HUMANO else head_pos()
    k = 1.0 if HUMANO else 1.15
    cam.data.lens = 85; cam.location = face_c + Vector((0.25, -0.95, 0.0)) * k; aim(cam, face_c)
    face = render(os.path.join(tmpd, f'{vi}-rosto.png'), FS, FH)
    cam.location = face_c + Vector((0.95, -0.12, 0.0)) * k; aim(cam, face_c)
    prof = render(os.path.join(tmpd, f'{vi}-perfil.png'), FS, FH)
    tile = np.zeros((BH, BW + FS, 3), np.float32)
    tile[:, :BW] = full; tile[FH:, BW:] = face; tile[:FH, BW:] = prof   # de baixo para cima: rosto em cima, perfil embaixo
    tile[:, BW:BW + 2] = 0.12; tile[FH - 1:FH + 1, BW:] = 0.12
    tiles.append(tile)
    save_png(np.clip(tile, 0, 1), f'{PERFIL}-tile-{vi}.png')
    mark(f'variante {vi}: {name} (h {h}, w {w})')

if len(tiles) == 9:
    rows = [np.concatenate(tiles[r * 3:r * 3 + 3], 1) for r in range(3)]
    grid = np.concatenate(rows[::-1], 0)      # linha 0 da imagem fica embaixo
    save_png(np.clip(grid, 0, 1), 'grade-variantes.jpg', jpg=True)
else:
    save_png(np.clip(np.concatenate(tiles, 1), 0, 1), f'{PERFIL}-linha.png')
mark('grade')
print('TEMPOS', tick)
print('LEGENDA', [(i, V[i][0], V[i][2]) for i in idxs])
