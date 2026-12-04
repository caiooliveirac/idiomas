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
proto = np.array([[0.93, 0.91, 0.89],   # avental branco
                  [0.66, 0.75, 0.88],   # camisa azul-clara
                  [0.10, 0.11, 0.16],   # calça marinho
                  [0.85, 0.62, 0.52],   # pele
                  [0.25, 0.15, 0.10]], np.float32)  # marrom (cabelo e sapatos)
F = feat(rgb).reshape(-1, 3)
C = feat(proto)
rng = np.random.default_rng(0)
smp = F[rng.choice(len(F), 200_000, replace=False)]
for _ in range(10):
    k = np.argmin(((smp[:, None] - C[None]) ** 2).sum(-1), 1)
    C = np.stack([smp[k == i].mean(0) if (k == i).any() else C[i] for i in range(len(C))])
k = np.argmin(((F[:, None] - C[None]) ** 2).sum(-1), 1).reshape(H, W)
lab = np.zeros((H, W), np.uint8)
lab[k == 0] = 4; lab[k == 1] = 3; lab[k == 3] = 1
dark = (k == 2) | (k == 4)
lab[dark & (hrel > 0.80)] = 2                   # escuro na cabeça = cabelo
lab[(k == 4) & (hrel <= 0.80) & (hrel < 0.12)] = 6   # marrom no pé = sapato
lab[(k == 2) & (hrel <= 0.80) & (hrel >= 0.06)] = 5  # marinho no meio = calça
lab[(k == 2) & (hrel < 0.06)] = 6               # escuro bem no chão = sapato
# k == 4 entre o pé e a cabeça (sombra, cordão, sobrancelha) fica 'outro' e não muda de cor
# olho e sobrancelha: escuro cercado de pele não é cabelo (senão o cabelo loiro deixa o olho branco)
mark('k-means')

# limpeza: moda numa janela 7x7 (abre/fecha morfológico por maioria)
def boxsum(x, r):
    c = np.cumsum(np.cumsum(np.pad(x, ((r + 1, r), (r + 1, r))), 0), 1)
    return c[2 * r + 1:, 2 * r + 1:] - c[:-2 * r - 1, 2 * r + 1:] - c[2 * r + 1:, :-2 * r - 1] + c[:-2 * r - 1, :-2 * r - 1]
votes = np.stack([boxsum((lab == i).astype(np.float32), 3) for i in range(len(NAMES))])
lab = np.argmax(votes, 0).astype(np.uint8)
del votes
skinfrac = boxsum((lab == 1).astype(np.float32), 15) / 961.0
lab[(lab == 2) & (skinfrac > 0.45)] = 0
soft = np.stack([boxsum((lab == i).astype(np.float32), 2) / 25.0 for i in range(len(NAMES))])  # bordas suaves para o tint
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
save_png(idx, 'mascara-regioes-indice.png')
save_png(rgb * 0.45 + COL[lab] * 0.55, 'mascara-regioes-conferencia.jpg', jpg=True, size=1024)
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

SKIN = {'claro': (0.93, 0.76, 0.66), 'medio_claro': (0.84, 0.63, 0.50), 'medio': (0.72, 0.50, 0.37), 'moreno': (0.56, 0.37, 0.26), 'escuro': (0.38, 0.24, 0.17)}
HAIR = {'preto': (0.05, 0.045, 0.045), 'castanho': (0.24, 0.14, 0.08), 'loiro': (0.80, 0.66, 0.42), 'ruivo': (0.62, 0.24, 0.09), 'grisalho': (0.62, 0.61, 0.60)}
V = [  # nome, cores, (altura, largura de ombro/quadril)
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
P = lambda n: pb['mixamorig:' + n]
for n in ('Spine', 'LeftUpLeg', 'RightUpLeg', 'Neck', 'LeftShoulder', 'RightShoulder'):
    arm.data.bones['mixamorig:' + n].inherit_scale = 'NONE'   # filhos herdam a posição, não a escala
def lateral_scale(bone, s):
    m = (arm.matrix_world @ bone.bone.matrix_local).to_3x3()
    ax = max(range(3), key=lambda i: abs(m.col[i].normalized().x))   # eixo local mais alinhado com o X do mundo
    sc = [1.0, 1.0, 1.0]; sc[ax] = s; bone.scale = sc
def proportions(h, w):
    arm.scale = (h, h, h)
    lateral_scale(P('Hips'), w); lateral_scale(P('Spine2'), w)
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
    return arm.matrix_world @ P('Head').head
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
for vi, (name, spec, (h, w)) in enumerate(V):
    pix = rgb if not spec else recolor(spec)
    im = bpy.data.images.new(f'var{vi}', W, H, alpha=True)
    im.pixels.foreach_set(np.concatenate([pix, src[..., 3:]], -1).astype(np.float32).ravel())
    tex.image = im
    proportions(h, w); sc.frame_set(12)
    cam.data.lens = 50; cam.data.sensor_fit = 'VERTICAL'
    cam.location = (1.15, -3.9, 1.0); aim(cam, (0, 0, 0.86 * 1.0))
    full = render(os.path.join(tmpd, f'{vi}-corpo.png'), BW, BH)
    face_c = head_pos() + Vector((0, 0, 0.10 * h))
    cam.data.lens = 85; cam.location = face_c + Vector((0.25, -0.95, 0.0)); aim(cam, face_c)
    face = render(os.path.join(tmpd, f'{vi}-rosto.png'), FS, FH)
    cam.location = face_c + Vector((0.95, -0.12, 0.0)); aim(cam, face_c)
    prof = render(os.path.join(tmpd, f'{vi}-perfil.png'), FS, FH)
    tile = np.zeros((BH, BW + FS, 3), np.float32)
    tile[:, :BW] = full; tile[FH:, BW:] = face; tile[:FH, BW:] = prof   # de baixo para cima: rosto em cima, perfil embaixo
    tile[:, BW:BW + 2] = 0.12; tile[FH - 1:FH + 1, BW:] = 0.12
    tiles.append(tile)
    mark(f'variante {vi}: {name} (h {h}, w {w})')

rows = [np.concatenate(tiles[r * 3:r * 3 + 3], 1) for r in range(3)]
grid = np.concatenate(rows[::-1], 0)      # linha 0 da imagem fica embaixo
save_png(np.clip(grid, 0, 1), 'grade-variantes.jpg', jpg=True)
mark('grade')
print('TEMPOS', tick)
print('LEGENDA', [(i, n, hw) for i, (n, _, hw) in enumerate(V)])
