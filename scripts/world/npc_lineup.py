# Fila em escala real: todos os personagens-base lado a lado, mesma câmera ortográfica e mesma luz (pose Idle).
# blender -b --python scripts/world/npc_lineup.py -- <saída.jpg> <merged.glb> [<merged.glb> ...]
import bpy, sys, math
a = sys.argv[sys.argv.index('--') + 1:]
OUT, SRCS = a[0], a[1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
x = 0.0
for i, src in enumerate(SRCS):
    o0, a0 = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=src)
    objs = [o for o in bpy.data.objects if o not in o0]; acts = [x_ for x_ in bpy.data.actions if x_ not in a0]
    arm = next(o for o in objs if o.type == 'ARMATURE')
    body = max((o for o in objs if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
    for o in objs:
        if o.type == 'MESH' and o is not body: o.hide_render = True
    animal = 'mixamorig:Hips' not in arm.pose.bones
    idle = next((x_ for x_ in acts if x_.name.startswith('Idle')), None)
    arm.animation_data_create(); arm.animation_data.action = idle
    w = 1.25 if animal else 0.75
    x += w / 2 + (0.1 if i else 0)
    arm.location = (x, 0, 0); arm.rotation_euler = (0, 0, math.radians(-90 if animal else -15))
    x += w / 2
sc.frame_set(1)
for o in bpy.data.objects:
    if o.type == 'ARMATURE': o.location.x -= x / 2
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'Standard'
w0 = bpy.data.worlds.new('w'); sc.world = w0; w0.use_nodes = True
w0.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.66, 0.72, 1); w0.node_tree.nodes['Background'].inputs[1].default_value = 0.7
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), 0, math.radians(-35))); bpy.context.object.data.energy = 3.2
bpy.ops.mesh.primitive_plane_add(size=40); fl = bpy.context.object
fm = bpy.data.materials.new('chao'); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (0.42, 0.40, 0.38, 1); fl.data.materials.append(fm)
# régua: faixas a cada 0,5 m atrás da fila
for k in range(1, 4):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 1.2, k * 0.5)); r = bpy.context.object; r.scale = (x + 0.6, 0.01, 0.006)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = x + 0.5
cam.location = (0, -8, 0.95); cam.rotation_euler = (math.radians(90), 0, 0)
sc.render.resolution_x = 2000; sc.render.resolution_y = int(2000 * 2.1 / (x + 0.5)); sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 88; sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('largura da fila', round(x, 2), 'm')
