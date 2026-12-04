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
    before_obj = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    objects = [o for o in bpy.data.objects if o not in before_obj]
    armature = next(o for o in objects if o.type == 'ARMATURE')
    return objects, armature


def tracks(armature):
    if armature.animation_data is None:
        return {}
    return {track.name: track.strips[0].action for track in armature.animation_data.nla_tracks if track.strips}


_, arm = imp(sources['rigged'])
arm.animation_data_clear()
for x in list(bpy.data.actions):
    bpy.data.actions.remove(x)

clips = []
for name in ('Walk', 'Run'):
    p = sources.get(name)
    if p and os.path.exists(p):
        objs, source_arm = imp(p)
        actions = tracks(source_arm)
        if actions:
            clips.append((name, next(iter(actions.values()))))
        for o in objs:
            bpy.data.objects.remove(o, do_unlink=True)
for batch in sources['batches']:
    p = batch['file']
    objs, source_arm = imp(p)
    # A trilha do armature recebe o nome da animação no GLB. bpy.data.actions vem em ordem alfabética.
    with open(p, 'rb') as f:
        head = f.read(20)
        doc = json.loads(f.read(struct.unpack('<I', head[12:16])[0]))
    actions = tracks(source_arm)
    indexed = {}
    names = set()
    for index, animation in enumerate(doc.get('animations', [])):
        desired = (animation.get('name') or f'Anim_{index}').encode('utf-8')
        name, suffix = desired[:63].decode('utf-8', errors='ignore'), 1
        while name in names:
            ending = f'.{suffix:03d}'
            name = desired[:63 - len(ending)].decode('utf-8', errors='ignore') + ending
            suffix += 1
        names.add(name)
        if name in actions:
            indexed[index] = actions[name]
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
