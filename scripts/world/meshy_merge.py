# Junta o personagem do rigging do Meshy com os clipes (andar, correr e os da biblioteca) num GLB só.
# blender -b --python meshy_merge.py -- <pasta> <saída.glb> <Idle,Wave,...>
# <pasta> tem rigged.glb e, se houver, Walk.glb, Run.glb e clips.glb (um clipe por ação, na ordem pedida).
import bpy, sys, os, json, struct

a = sys.argv[sys.argv.index('--') + 1:]
src, dst = a[0], a[1]
order = [x for x in (a[2] if len(a) > 2 else '').split(',') if x]

bpy.ops.wm.read_factory_settings(use_empty=True)


def imp(path):
    before_obj, before_act = set(bpy.data.objects), list(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=path)
    new_obj = [o for o in bpy.data.objects if o not in before_obj]
    new_act = [x for x in bpy.data.actions if x not in before_act]
    return new_obj, new_act


main_objs, _ = imp(os.path.join(src, 'rigged.glb'))
arm = next(o for o in main_objs if o.type == 'ARMATURE')
for x in list(bpy.data.actions):
    bpy.data.actions.remove(x)

clips = []
for name in ('Walk', 'Run'):
    p = os.path.join(src, name + '.glb')
    if os.path.exists(p):
        objs, acts = imp(p)
        if acts:
            clips.append((name, acts[0]))
        for o in objs:
            bpy.data.objects.remove(o, do_unlink=True)
p = os.path.join(src, 'clips.glb')
if os.path.exists(p):
    objs, acts = imp(p)
    # bpy.data.actions vem em ordem alfabética: casa pelo nome da animação no próprio GLB, na ordem pedida
    with open(p, 'rb') as f:
        head = f.read(20)
        doc = json.loads(f.read(struct.unpack('<I', head[12:16])[0]))
    gl_names = [a.get('name', '') for a in doc.get('animations', [])]
    free = list(acts)  # cada ação serve a um clipe só (nomes vazios ou repetidos não podem pegar a mesma)
    for name, gl in zip(order, gl_names):
        act = next((x for x in free if gl and x.name == gl), None) or next((x for x in free if gl and x.name.startswith(gl)), None)
        if act:
            free.remove(act)
            clips.append((name, act))
        else:
            print('sem ação para', name, gl)
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)

arm.animation_data_create()
# Quadrúpede do Meshy: a pose de repouso e os clipes da biblioteca ficam ~0,37 m acima do chão; andar e correr (do
# rig) tocam o chão. O motor apoia a pose de repouso no chão, então andar afundava o cachorro. Aqui o objeto desce
# o quanto a pose de repouso flutua e cada clipe recebe, no osso da raiz, o ajuste que põe o pé dele no chão.
if 'mixamorig:Hips' not in arm.pose.bones and 'hips' in arm.pose.bones and clips:
    from mathutils import Vector
    body = max((o for o in main_objs if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
    sc = bpy.context.scene
    def low():
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me = body.evaluated_get(dg).to_mesh()
        z = min((body.matrix_world @ v.co).z for v in me.vertices); body.evaluated_get(dg).to_mesh_clear(); return z
    arm.data.pose_position = 'REST'; r0 = low(); arm.data.pose_position = 'POSE'
    arm.location.z -= r0
    hips = arm.pose.bones['hips']
    for name, act in clips:
        arm.animation_data.action = act; sc.frame_set(int(act.frame_range[0])); m = low()
        if abs(m) < 0.01: continue
        to_local = (arm.matrix_world @ hips.bone.matrix_local).to_3x3().inverted()
        d = to_local @ Vector((0, 0, -m))
        for fc in act.fcurves:
            if fc.data_path == 'pose.bones["hips"].location':
                for k in fc.keyframe_points: k.co.y += d[fc.array_index]; k.handle_left.y += d[fc.array_index]; k.handle_right.y += d[fc.array_index]
        print(f'quadrúpede: {name} ajustado {-m:+.3f} m')
    arm.animation_data.action = None
    print(f'quadrúpede: repouso descido {r0:.3f} m')
for name, act in clips:
    act.name = name
    act.use_fake_user = True
    tr = arm.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, int(act.frame_range[0]), act)
arm.animation_data.action = None
print('clipes:', [n for n, _ in clips])
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animation_mode='NLA_TRACKS', export_force_sampling=True)
