# W21 (I-174, issue #156): variantes grátis de UM personagem do Meshy.
# Máscara de regiões no espaço UV (cor + altura + parte do corpo + ilha UV), recolorização que preserva o sombreado,
# proporções pelo esqueleto e uma grade renderizada (Cycles CPU). Não toca no pacote do site.
# Uso: blender -b --python scripts/world/npc_variants.py -- <merged.glb> <pasta de saída> [perfil] [0,1,2,3]
#      blender -b --python scripts/world/npc_variants.py -- <merged.glb> <pasta> <perfil> --mask-only [--check <pasta>]
#   (o GLB de entrada é o merged.glb do meshy_npc.mjs, ANTES do gltfpack: o importador do Blender não lê meshopt)
# --mask-only grava só o que o motor usa (src/views/world3d): <perfil>.regions.png, 512², 8 bits em cinza, valor cru do
# pixel = região (0 outro, 1 pele, 2 cabelo, 3 camisa, 4 camada de cima, 5 calça, 6 sapatos), na mesma orientação da
# textura de cor do GLB, e <perfil>.regions.json com a mediana (sRGB linear) da textura em cada região. Não renderiza.
import bpy, sys, os, time, math, json, zlib, struct, site
# Blender de distribuição (apt) usa o Python do sistema e pode não ter numpy: aceita o do usuário (pip install --user numpy)
for _p in [os.environ.get('NPC_PYDEPS'), site.getusersitepackages()]:
    if _p and os.path.isdir(_p) and _p not in sys.path: sys.path.append(_p)
import numpy as np
from mathutils import Vector

T0 = time.time()
a = sys.argv[sys.argv.index('--') + 1:]
MASK_ONLY = '--mask-only' in a
CHECK = a[a.index('--check') + 1] if '--check' in a else None
if CHECK: del a[a.index('--check'):a.index('--check') + 2]
a = [x for x in a if x != '--mask-only']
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

# ---------------------------------------------------------------- mapas por texel tirados da malha (pose de repouso):
# altura do corpo, parte do corpo (osso dominante), frente/costas (normal) e ilha UV
arm.data.pose_position = 'REST'; bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
me = body.evaluated_get(dg).to_mesh()
me.calc_loop_triangles()
uvl = me.uv_layers.active.data
R = 512
hmap = np.full((R, R), np.nan, np.float32)
partmap = np.full((R, R), -1, np.int8)      # índice em PARTES
nymap = np.zeros((R, R), np.float32)        # normal em Y do mundo: < 0 olha para a frente (o personagem olha para −Y)
islmap = np.full((R, R), -1, np.int32)
mw = body.matrix_world
zs = np.array([(mw @ v.co).z for v in me.vertices], np.float32)
zmin, zmax = float(zs.min()), float(zs.max())
PARTES = ['cabeca', 'tronco', 'bracos', 'maos', 'pernas', 'pes']
def parte(nome):
    n = nome.split(':')[-1]
    if 'Hand' in n: return 3
    if 'Shoulder' in n or 'Arm' in n: return 2
    if 'Foot' in n or 'Toe' in n: return 5
    if 'Leg' in n: return 4
    if 'Head' in n or 'Neck' in n or 'Eye' in n or 'Jaw' in n: return 0
    return 1
gpart = [parte(g.name) for g in body.vertex_groups]
vpart = np.array([gpart[max(v.groups, key=lambda g: g.weight).group] if len(v.groups) else 1 for v in me.vertices], np.int8)
# ilhas UV pela malha: triângulos que dividem um canto (mesmo vértice, mesmo UV) são da mesma ilha
par = list(range(len(me.loop_triangles)))
def find(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
seen = {}
for ti, t in enumerate(me.loop_triangles):
    for vi, li in zip(t.vertices, t.loops):
        u = uvl[li].uv; k = (vi, round(u[0] * 8192), round(u[1] * 8192))
        if k in seen: par[find(ti)] = find(seen[k])
        else: seen[k] = ti
rot = mw.to_3x3()
for ti, t in enumerate(me.loop_triangles):
    uv = np.array([uvl[l].uv[:] for l in t.loops], np.float32) * R
    zt = zs[list(t.vertices)]; z = zt.mean()
    x0, y0 = np.floor(uv.min(0)).astype(int); x1, y1 = np.ceil(uv.max(0)).astype(int)
    x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, R - 1), min(y1, R - 1)
    if x1 < x0 or y1 < y0: continue
    pv = [int(vpart[v]) for v in t.vertices]; pt = max(set(pv), key=pv.count); ny = (rot @ t.normal).y; isl = find(ti)
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    (ax, ay), (bx, by), (cx, cy) = uv
    d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(d) < 1e-9:
        py, px = int(uv[:, 1].mean()) % R, int(uv[:, 0].mean()) % R
        hmap[py, px] = z; partmap[py, px] = pt; nymap[py, px] = ny; islmap[py, px] = isl; continue
    l1 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / d
    l2 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / d
    ins = (l1 >= -0.02) & (l2 >= -0.02) & (1 - l1 - l2 >= -0.02)
    sl = (slice(y0, y1 + 1), slice(x0, x1 + 1))
    hmap[sl][ins] = (l1 * zt[0] + l2 * zt[1] + (1 - l1 - l2) * zt[2])[ins]; partmap[sl][ins] = pt; nymap[sl][ins] = ny; islmap[sl][ins] = isl
body.evaluated_get(dg).to_mesh_clear()
cover = ~np.isnan(hmap)                     # texel coberto por algum triângulo
# altura dos olhos (0 = pé, 1 = topo): osso do olho se houver; senão o meio entre a base do crânio e o topo da cabeça
def bone_z(*names):
    for b in arm.data.bones:
        if b.name.split(':')[-1] in names: return (arm.matrix_world @ b.head_local).z
    return None
ez, hz, tz = bone_z('LeftEye', 'RightEye'), bone_z('Head'), bone_z('HeadTop_End')
EYE = (ez - zmin) / (zmax - zmin) if ez is not None else ((hz + tz) / 2 - zmin) / (zmax - zmin) if hz is not None and tz is not None else 0.935
if not 0.90 < EYE < 0.96: EYE = 0.935
# preenche as calhas (sangria entre ilhas) com a média dos vizinhos conhecidos
for _ in range(40):
    m = np.isnan(hmap)
    if not m.any(): break
    v = np.where(m, 0, hmap); c = (~m).astype(np.float32)
    s = sum(np.roll(np.roll(v, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1))
    n = sum(np.roll(np.roll(c, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1))
    hmap = np.where(m & (n > 0), s / np.maximum(n, 1), hmap)
hmap = np.nan_to_num(hmap, nan=(zmin + zmax) / 2)
hrel512 = (hmap - zmin) / (zmax - zmin)
hrel = np.repeat(np.repeat(hrel512, H // R, 0), W // R, 1)   # 0 = pé, 1 = topo da cabeça
arm.data.pose_position = 'POSE'
mark(f'mapas da malha (olhos em {EYE:.3f})')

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
    'base_young': [((0.93, 0.93, 0.92), [(0, 0.08, 'sapatos'), (0.08, 0.85, 'camisa')]),
                   ((0.36, 0.46, 0.62), [(0.30, 0.86, 'avental')]),
                   ((0.08, 0.08, 0.09), [(0.06, 0.60, 'calca'), (0, 0.06, 'sapatos')]),
                   ((0.85, 0.62, 0.52), [(0, 1, 'pele')]),
                   ((0.52, 0.38, 0.25), [(0.62, 1, 'cabelo')])],
    # crianças e cachorro (do npc_variants_render.py, PR #206)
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
    # Frau Keller (RPG-23): cardigã oliva = camada de cima, blusa creme, saia cinza = 'calça', cabelo grisalho curto
    'keller': [((0.36, 0.38, 0.24), [(0.30, 0.86, 'avental')]),
               ((0.90, 0.86, 0.78), [(0.45, 0.85, 'camisa'), (0.85, 1, 'cabelo')]),
               ((0.45, 0.45, 0.47), [(0.08, 0.50, 'calca'), (0.85, 1, 'cabelo')]),
               ((0.85, 0.62, 0.52), [(0, 1, 'pele')]),
               ((0.66, 0.66, 0.66), [(0.85, 1, 'cabelo')]),
               ((0.32, 0.22, 0.15), [(0, 0.08, 'sapatos')])],
    # cachorro: 'camisa' = pelo principal (caramelo), 'avental' = pelo claro; o rótulo sai da regra explícita abaixo
    'dog': [((0.80, 0.55, 0.33), [(0, 1, 'camisa')]), ((0.90, 0.84, 0.76), [(0, 1, 'avental')]),
            ((0.15, 0.13, 0.13), [(0, 1, 'outro')]), ((0.80, 0.50, 0.52), [(0, 1, 'outro')])],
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
if PERFIL == 'dog':
    # pelagem sem borda nítida: nariz, olho, almofada (escuros e sem cor) e língua (rosada) ficam; creme claro e sem
    # saturação é o pelo claro; o resto é o pelo principal
    mx, mn = rgb.max(-1), rgb.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-4); Lr = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
    other = ((Lr < 0.30) & (sat < 0.45)) | ((rgb[..., 2] >= rgb[..., 1] * 0.98) & (rgb[..., 0] > rgb[..., 1] * 1.15))
    cream = (Lr > 0.73) & (sat < 0.31)
    lab = np.where(other, 0, np.where(cream, NI['avental'], NI['camisa'])).astype(np.uint8)
mark('k-means')

# limpeza: moda numa janela 7x7 (abre/fecha morfológico por maioria)
def boxsum(x, r):
    c = np.cumsum(np.cumsum(np.pad(x, ((r + 1, r), (r + 1, r))), 0), 1)
    return c[2 * r + 1:, 2 * r + 1:] - c[:-2 * r - 1, 2 * r + 1:] - c[2 * r + 1:, :-2 * r - 1] + c[:-2 * r - 1, :-2 * r - 1]
votes = np.stack([boxsum((lab == i).astype(np.float32), 3) for i in range(len(NAMES))])
lab = np.argmax(votes, 0).astype(np.uint8)
del votes

# ---------------------------------------------------------------- correções a 512² com os mapas da malha (issue #156)
S = W // R
def moda(x):       # reduz por moda (média de índice inventaria região)
    v = np.stack([(x == i).reshape(R, S, R, S).sum((1, 3)) for i in range(len(NAMES))])
    return np.argmax(v, 0).astype(np.uint8)
L = moda(lab)
rgb512 = rgb.reshape(R, S, R, S, 3).mean((1, 3))
lum512 = rgb512 @ np.array([0.299, 0.587, 0.114], np.float32)
head, front = partmap == 0, nymap < -0.3
OPC = {   # por perfil: o que a cor sozinha não resolve
    'baker': {},
    # barba por fazer e sobrancelha entravam no cabelo: na frente do rosto, abaixo dos olhos, é pele
    'base_m': {'barba_pele': True},
    # cardigã de tricô no tom da pele: tronco (acima da cintura) e braços que não são camisa viram camada de cima
    'base_old': {'barba_pele': True, 'camada_corpo': {'cintura': 0.56, 'decote': 0.81}},
    'base_young': {},
    'kid_girl': {}, 'kid_boy': {}, 'dog': {}, 'keller': {},
}.get(PERFIL, {})

# (d) camada de cima pela posição no corpo
cc = OPC.get('camada_corpo')
if cc:
    braco = partmap == 2
    tronco = (partmap == 1) & (hrel512 >= cc['cintura'])
    L[braco & (L != NI['camisa'])] = NI['avental']
    L[tronco & (L != NI['camisa']) & ~((L == NI['pele']) & (hrel512 >= cc['decote']))] = NI['avental']
    L[(partmap == 1) & (L == NI['pele']) & (hrel512 < cc['cintura']) & (hrel512 > cc['cintura'] - 0.05)] = NI['avental']   # barra do cardigã
    # brilho do tricô caía em 'camisa' (pontinhos claros na barra e nos botões): camisa de verdade é área cheia (gola,
    # decote). Abertura morfológica: fica o miolo (>= 70% de camisa em 7x7) e o que encosta nele; o resto é cardigã.
    # Na barra (da cintura para baixo, mais uma folga) não aparece camisa nenhuma
    cam = (L == NI['camisa']) & cover & ((partmap == 1) | braco)
    miolo = cam & (boxsum(cam.astype(np.float32), 3) >= 34)
    L[cam & ~(boxsum(miolo.astype(np.float32), 3) > 0)] = NI['avental']
    L[(partmap == 1) & (L == NI['camisa']) & (hrel512 < cc['cintura'] + 0.06) & (hrel512 > cc['cintura'] - 0.05)] = NI['avental']

# pele no tronco abaixo do peito não existe em personagem vestido (tom de pele no tecido): pega a roupa vizinha
corpo = cover & (partmap != 0)
pt = corpo & (partmap == 1) & (L == NI['pele']) & (hrel512 < 0.70)
for _ in range(12):
    if not pt.any(): break
    v = np.stack([boxsum(((L == i) & corpo & ~pt).astype(np.float32), 1) for i in range(len(NAMES))]); v[NI['pele']] = 0
    ok = pt & (v.sum(0) > 0)
    if not ok.any(): break
    L[ok] = np.argmax(v, 0).astype(np.uint8)[ok]; pt &= ~ok
# pontinhos no corpo (sombra do tecido que caiu em outra região ou em 'outro'): texel cuja região tem menos de 15% da
# janela 9x9 pega a região mais comum dela. Só fora da cabeça: sobrancelha e olho são pequenos de propósito
for _ in range(2):
    v = np.stack([boxsum(((L == i) & corpo).astype(np.float32), 4) for i in range(len(NAMES))])
    tot9 = np.maximum(v.sum(0), 1)
    own = np.take_along_axis(v, L[None].astype(np.int64), 0)[0]
    sp = corpo & (own / tot9 < np.where(L == 0, 0.30, 0.15))   # 'outro' no meio da roupa é o pior: mostra a cor original
    L[sp] = np.argmax(v, 0).astype(np.uint8)[sp]

# rosto: roupa não existe na cabeça (esclera e dente caíam em 'camisa'/'avental' pela cor)
face_h = hrel512 > EYE - 0.07
L[head & face_h & (L >= 3)] = 0
# (b) mechas soltas: ilha UV que é quase só cabelo vira cabelo inteira (sem resto de 'outro' na borda da mecha)
ids, inv = np.unique(islmap[cover], return_inverse=True)
tot = np.bincount(inv, minlength=len(ids)).astype(np.float32)
hair = np.bincount(inv, weights=(L[cover] == 2), minlength=len(ids)) / tot
skinf = np.bincount(inv, weights=(L[cover] == 1), minlength=len(ids)) / tot
# ilha que é quase toda rosto abaixo dos olhos (barba, cavanhaque) não é ilha de cabelo, por mais escura que seja
rosto_baixo = head & (nymap < 0.15) & (hrel512 < EYE - 0.008)
baixo = np.bincount(inv, weights=rosto_baixo[cover], minlength=len(ids)) / tot
hair_isl = ids[(hair > 0.5) & (skinf < 0.10) & ~((baixo > 0.5) & bool(OPC.get('barba_pele')))]
ilha_cabelo = np.isin(islmap, hair_isl) & cover
L[ilha_cabelo] = NI['cabelo']
print(f'ilhas UV: {len(ids)}, de cabelo: {len(hair_isl)}')
skin_l = float(np.median(lum512[head & (L == 1)])) if (head & (L == 1)).any() else 0.6
# (c) barba: cabelo na frente do rosto e abaixo dos olhos vira pele, do olho até o pescoço (no modelo real o cavanhaque
# e a barba do pescoço ficavam abaixo da faixa antiga e saíam ruivos); a nuca e a lateral de trás não entram
def barba():
    if not OPC.get('barba_pele'): return
    L[rosto_baixo & ~ilha_cabelo & (L == 2)] = 1
    # costeleta e barba na lateral do rosto (abaixo da orelha): no modelo real o ruivo manchava aqui; a nuca fica cabelo
    L[head & (nymap < 0.35) & (hrel512 < EYE - 0.015) & (hrel512 > EYE - 0.10) & (L == 2)] = 1
barba()
# cabelo solto dentro da pele (pinta, sombra) não é cabelo; a sobrancelha volta logo abaixo
sf = boxsum((L == 1).astype(np.float32), 4) / 81.0
L[(L == 2) & head & front & (sf > 0.55)] = 0
# (e) pele do rosto contígua: buraco 'outro' cercado de pele, fora da faixa dos olhos, é pele
olho = head & front & (hrel512 > EYE - 0.012) & (hrel512 < EYE + 0.009)
for _ in range(2):
    sf = boxsum((L == 1).astype(np.float32), 3) / 49.0
    L[head & (L == 0) & ~olho & (sf > 0.5)] = 1
# (a) olhos fora (esclera clara e sem croma, íris e cílios escuros) e sobrancelhas no cabelo
croma = rgb512[..., 0] - rgb512[..., 2]
escuro, claro = lum512 < skin_l * 0.55, (lum512 > skin_l * 1.08) & (croma < 0.12)
solto = olho & (L != 1) & (L != 2) & ~escuro & ~claro     # tom de pele na faixa dos olhos que a cor não reconheceu
L[olho & ((L != 1) | escuro | claro)] = 0
L[solto] = 1
sobr = head & front & (hrel512 >= EYE + 0.007) & (hrel512 < EYE + 0.034) & ((lum512 < skin_l * 0.74) | ((croma < 0.12) & (lum512 < skin_l * 0.95)))   # escura, ou grisalha (sem croma)
sobr &= boxsum(sobr.astype(np.float32), 1) >= 3          # ponto solto não é sobrancelha
L[sobr] = NI['cabelo']
# (e2) emenda de pele escura: 'outro' que sobra na cabeça (sombra de barba sem croma, passagem entre costeleta e pele,
# volta da sobrancelha) fica com a cor original e aparece claro na pele escura. Fora dos olhos e do dente, pega a
# região vizinha (pele ou cabelo), de fora para dentro
# roupa solta no meio do rosto (a sombra de barba sem croma casa com o cinza da camisa): gola de verdade é área cheia
roupa = ((L >= 3) & head & cover).astype(np.float32)
L[head & (L >= 3) & (boxsum(roupa, 4) < 0.5 * np.maximum(boxsum((head & cover).astype(np.float32), 4), 1))] = 0
if OPC.get('barba_pele'):   # com barba a mancha é maior: no rosto abaixo dos olhos, janela de 15x15
    L[rosto_baixo & (L >= 3) & (boxsum(roupa, 7) < 0.6 * 225)] = 0
# (o branco do olho que passa da faixa e o dente continuam fora, e o cílio escuro em volta do olho também)
volta = head & front & (hrel512 > EYE - 0.02) & (hrel512 < EYE + 0.015)
resto = head & cover & (L == 0) & ~olho & ~(claro & front) & ~(escuro & volta)
for _ in range(10):
    if not resto.any(): break
    ns, nh = boxsum(((L == 1) & head).astype(np.float32), 1), boxsum(((L == 2) & head).astype(np.float32), 1)
    ok = resto & (ns + nh > 0)
    if not ok.any(): break
    L[ok] = np.where(ns >= nh, 1, 2).astype(np.uint8)[ok]; resto &= ~ok
barba()

L[ilha_cabelo] = NI['cabelo']
# (f) pontinhos da cor original na roupa (barra do cardigã, jaqueta): moda 5×5 só no miolo da ilha UV (não atravessa
# costura) e buraco 'outro' cercado de roupa vira roupa. Fora da cabeça, onde olho e boca precisam ficar 'outro'.
miolo = cover.copy()
for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)):
    miolo &= np.roll(np.roll(islmap, dy, 0), dx, 1) == islmap
for _ in range(3):
    v = np.stack([boxsum(((L == i) & cover).astype(np.float32), 2) for i in range(len(NAMES))])
    best, frac = np.argmax(v, 0).astype(np.uint8), v.max(0) / 25.0
    roupa = best >= NI['camisa']
    L[miolo & ~head & roupa & (frac >= 0.6) & (best != L)] = best[miolo & ~head & roupa & (frac >= 0.6) & (best != L)]
    buraco = cover & ~head & (L == 0) & roupa & (frac >= 0.45)
    L[buraco] = best[buraco]
# sangria: texel de calha pega o rótulo da ilha vizinha (4 px), para o filtro da textura de cor não mostrar borda
L[~cover] = 0
cov = cover.copy()
for _ in range(4):
    new, add = L.copy(), np.zeros_like(cov)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            m = ~cov & ~add & np.roll(np.roll(cov, dy, 0), dx, 1)
            new[m] = np.roll(np.roll(L, dy, 0), dx, 1)[m]; add |= m
    L, cov = new, cov | add
lab = np.repeat(np.repeat(L, S, 0), S, 1)
soft = np.stack([boxsum((lab == i).astype(np.float32), 2) / 25.0 for i in range(len(NAMES))])  # bordas suaves para o tint
counts = {NAMES[i]: round(float((L[cover] == i).mean()) * 100, 1) for i in range(len(NAMES))}
print('regiões % (texels cobertos)', counts)
mark('limpeza e correções')

def save_png(arr, name, jpg=False, size=None, out=None):
    h, w = arr.shape[:2]
    if size and size < w:
        s = w // size; arr = arr[::s, ::s]; h, w = arr.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=True)
    a4 = np.concatenate([arr, np.ones((h, w, 1), np.float32)], -1) if arr.shape[2] == 3 else arr
    im.pixels.foreach_set(a4.astype(np.float32).ravel())
    im.filepath_raw = os.path.join(out or OUT, name); im.file_format = 'JPEG' if jpg else 'PNG'
    try: im.save(quality=82) if jpg else im.save()
    except TypeError: im.save()
    return im
def gray_png(path, g):     # PNG cinza de 8 bits com o valor exato (sem gerenciamento de cor); linha 0 do arquivo = topo
    h, w = g.shape
    raw = b''.join(b'\x00' + g[y].astype(np.uint8).tobytes() for y in range(h))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 0, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b''))
COL = np.array([[0.5, 0.5, 0.5], [1.0, 0.55, 0.35], [0.55, 0.25, 0.05], [0.2, 0.45, 1.0], [1, 1, 1], [0.05, 0.05, 0.35], [0.9, 0.1, 0.6]], np.float32)
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
if MASK_ONLY:
    # a textura do GLB tem a linha de cima em v=1 do Blender: o arquivo sai de cima para baixo, como ela
    gray_png(os.path.join(OUT, f'{PERFIL}.regions.png'), L[::-1])
    core = np.repeat(np.repeat(cover, S, 0), S, 1)
    LINF = lin(rgb)
    means = [[round(float(x), 5) for x in np.median(LINF[(lab == i) & core], 0)] if ((lab == i) & core).any() else None for i in range(len(NAMES))]
    with open(os.path.join(OUT, f'{PERFIL}.regions.json'), 'w') as f:
        json.dump({'size': R, 'regions': NAMES, 'eye': round(float(EYE), 4), 'percent': counts, 'means': means}, f)
    if CHECK:
        os.makedirs(CHECK, exist_ok=True)
        save_png(rgb * 0.45 + COL[lab] * 0.55, f'{PERFIL}-regioes-conferencia.jpg', jpg=True, size=768, out=CHECK)
    mark('máscara gravada')
    print('TEMPOS', tick)
    sys.exit(0)
idx = np.repeat((lab.astype(np.float32) / 255.0)[..., None], 3, -1)       # PNG de índice: valor = região (0..6)/255
save_png(idx, f'{PERFIL}-mascara-regioes-indice.png')
save_png(rgb * 0.45 + COL[lab] * 0.55, f'{PERFIL}-mascara-regioes-conferencia.jpg', jpg=True, size=1024)

# ---------------------------------------------------------------- recolorização (linear, preserva sombreado)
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

