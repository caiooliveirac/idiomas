# Junta o personagem do rigging do Meshy com os clipes (andar, correr e os da biblioteca) num GLB só.
# blender -b --python meshy_merge.py -- <pasta> <saída.glb> <Idle,Wave,...>
# <pasta> tem rigged.glb e, se houver, Walk.glb, Run.glb e clips.glb (um clipe por ação, na ordem pedida).
# O quarto argumento opcional passa os caminhos dos GLBs e os índices de clipe de cada lote.
import bpy, sys, os, json, struct

a = sys.argv[sys.argv.index('--') + 1:]
src, dst = a[0], a[1]
order = [x for x in (a[2] if len(a) > 2 else '').split(',') if x]
legacy_clips = os.path.join(src, 'clips.glb')
sources = json.loads(a[3]) if len(a) > 3 else {
    **{name: os.path.join(src, name + '.glb') for name in ('rigged', 'Walk', 'Run')},
    'batches': [{'file': legacy_clips, 'clips': {name: i for i, name in enumerate(order)}}]
    if os.path.exists(legacy_clips) else [],
}

bpy.ops.wm.read_factory_settings(use_empty=True)


def imp(path):
    before_obj, before_act = set(bpy.data.objects), list(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=path)
    new_obj = [o for o in bpy.data.objects if o not in before_obj]
    new_act = [x for x in bpy.data.actions if x not in before_act]
    return new_obj, new_act


main_objs, _ = imp(sources['rigged'])
arm = next(o for o in main_objs if o.type == 'ARMATURE')
for x in list(bpy.data.actions):
    bpy.data.actions.remove(x)

clips = []
for name in ('Walk', 'Run'):
    p = sources.get(name)
    if p and os.path.exists(p):
        objs, acts = imp(p)
        if acts:
            clips.append((name, acts[0]))
        for o in objs:
            bpy.data.objects.remove(o, do_unlink=True)
for batch in sources['batches']:
    p = batch['file']
    objs, acts = imp(p)
    # bpy.data.actions vem em ordem alfabética: casa pelo nome da animação no próprio GLB, na ordem pedida
    with open(p, 'rb') as f:
        head = f.read(20)
        doc = json.loads(f.read(struct.unpack('<I', head[12:16])[0]))
    gl_names = [a.get('name', '') for a in doc.get('animations', [])]
    free = list(acts)  # cada ação serve a um clipe só (nomes vazios ou repetidos não podem pegar a mesma)
    indexed = {}
    for index, gl in enumerate(gl_names):
        act = next((x for x in free if gl and x.name == gl), None)
        if act is None and gl:
            act = next((x for x in free if x.name.startswith(gl + '.')), None)
        if act is None and len(gl_names) == 1 and len(free) == 1:
            act = free[0]
        if act:
            free.remove(act)
            indexed[index] = act
    used = set()
    for name, index in batch['clips'].items():
        if index not in indexed:
            raise ValueError(f'{p}: sem ação para {name} no índice {index}')
        act = indexed[index]
        clips.append((name, act.copy() if index in used else act))
        used.add(index)
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)

arm.animation_data_create()
for name, act in clips:
    act.name = name
    act.use_fake_user = True
    tr = arm.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, int(act.frame_range[0]), act)
arm.animation_data.action = None
print('clipes:', [n for n, _ in clips])
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animation_mode='NLA_TRACKS', export_force_sampling=True)
