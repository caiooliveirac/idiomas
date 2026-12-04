# W21 (D-85, adendo 3, I-174): humanos MakeHuman (CC0) com o rig game_engine e os clipes
# CC0 da Universal Animation Library do Quaternius retargetados por rotação no espaço do mundo.
# O Blender olha para −Y; o export yup entrega +Z no glTF, que é a frente do motor.
# Uso (pelo hd_people.mjs): blender -b --python scripts/world/hd_people.py -- <saída> <assets> <ual.gltf> [id...]
import importlib
import json
import os
import struct
import sys

import bpy
from mathutils import Matrix, Vector

MOD = "bl_ext.user_default.mpfb"
KEEP = ("Idle", "Walk", "Run", "Roll", "Wave", "Interact")
FACE = (
    ("eyes", "low-poly.mhclo", "Eyes"),
    ("eyebrows", "eyebrow001.mhclo", "Eyebrows"),
    ("eyelashes", "eyelashes01.mhclo", "Eyelashes"),
    ("teeth", "teeth_base.mhclo", "Teeth"),
)
ARM = ("upperarm_r", "lowerarm_r", "hand_r")
BODY = (
    ("DEF-hips", "pelvis"),
    ("DEF-spine.001", "spine_01"),
    ("DEF-spine.002", "spine_02"),
    ("DEF-spine.003", "spine_03"),
    ("DEF-neck", "neck_01"),
    ("DEF-head", "head"),
    ("DEF-shoulder.L", "clavicle_l"),
    ("DEF-upper_arm.L", "upperarm_l"),
    ("DEF-forearm.L", "lowerarm_l"),
    ("DEF-hand.L", "hand_l"),
    ("DEF-thigh.L", "thigh_l"),
    ("DEF-shin.L", "calf_l"),
    ("DEF-foot.L", "foot_l"),
    ("DEF-toe.L", "ball_l"),
    ("DEF-shoulder.R", "clavicle_r"),
    ("DEF-upper_arm.R", "upperarm_r"),
    ("DEF-forearm.R", "lowerarm_r"),
    ("DEF-hand.R", "hand_r"),
    ("DEF-thigh.R", "thigh_r"),
    ("DEF-shin.R", "calf_r"),
    ("DEF-foot.R", "foot_r"),
    ("DEF-toe.R", "ball_r"),
)
FINGERS = (("f_index", "index"), ("f_middle", "middle"), ("f_ring", "ring"), ("f_pinky", "pinky"), ("thumb", "thumb"))
CLIPS = (("Idle_Loop", "Idle"), ("Walk_Loop", "Walk"), ("Sprint_Loop", "Run"), ("Roll", "Roll"), ("Interact", "Interact"))


def bone_map():
    pairs = list(BODY)
    for side_s, side_d in (("L", "l"), ("R", "r")):
        for src, dst in FINGERS:
            for i in ("01", "02", "03"):
                pairs.append((f"DEF-{src}.{i}.{side_s}", f"{dst}_{i}_{side_d}"))
    return pairs


MAP = bone_map()


def ydir(arm, name):
    pb = arm.pose.bones[name]
    mw = arm.matrix_world @ pb.matrix
    return (mw.to_3x3() @ Vector((0, 1, 0))).normalized()


def find_action(prefix):
    by = {a.name: a for a in bpy.data.actions}
    for name in (prefix, prefix + "_Rig"):
        if name in by:
            return by[name]
    raise KeyError(prefix + " ausente em " + ", ".join(sorted(by)))


def retarget(src, dst):
    # Cópia de rotação no mundo: a pose A do MakeHuman acompanha a pose T da biblioteca sem copiar a translação (fica no lugar).
    for sn, dn in MAP:
        if sn not in src.pose.bones or dn not in dst.pose.bones:
            continue
        dp = dst.pose.bones[dn]
        while dp.constraints:
            dp.constraints.remove(dp.constraints[0])
        c = dp.constraints.new("COPY_ROTATION")
        c.target = src
        c.subtarget = sn
        c.mix_mode = "REPLACE"
        c.target_space = "WORLD"
        c.owner_space = "WORLD"


def mute_tracks(rig, muted):
    if rig.animation_data:
        for track in rig.animation_data.nla_tracks:
            track.mute = muted


def bake_clip(src, dst, src_name, out_name):
    act = find_action(src_name)
    src.animation_data_create()
    src.animation_data.action = act
    if dst.animation_data:
        dst.animation_data.action = None
    mute_tracks(dst, True)
    retarget(src, dst)
    start, end = int(act.frame_range[0]), int(act.frame_range[1])
    mid = (start + end) // 2
    bpy.context.view_layer.objects.active = dst
    dst.select_set(True)
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.select_all(action="SELECT")
    bpy.ops.nla.bake(
        frame_start=start,
        frame_end=end,
        step=1,
        only_selected=True,
        visual_keying=True,
        clear_constraints=True,
        clear_parents=False,
        use_current_action=False,
        clean_curves=False,
        bake_types={"POSE"},
    )
    baked = dst.animation_data.action
    baked.name = out_name
    bpy.context.scene.frame_set(mid)
    bpy.context.view_layer.update()
    for sn, dn in (("DEF-upper_arm.L", "upperarm_l"), ("DEF-thigh.L", "thigh_l")):
        if sn not in src.pose.bones or dn not in dst.pose.bones:
            continue
        a, b = ydir(src, sn), ydir(dst, dn)
        if (a - b).length > 0.08:
            raise SystemExit(f"{out_name} frame {mid}: {sn} {tuple(round(x, 3) for x in a)} != {dn} {tuple(round(x, 3) for x in b)}")
    track = dst.animation_data.nla_tracks.new()
    track.name = out_name
    track.strips.new(out_name, start, baked)
    track.mute = True
    dst.animation_data.action = None
    bpy.ops.object.mode_set(mode="OBJECT")
    print("BAKE", out_name, start, end, flush=True)
    return baked


def rot_of(pb):
    return pb.rotation_quaternion.copy() if pb.rotation_mode == "QUATERNION" else pb.rotation_euler.copy()


def set_rot(pb, value):
    if pb.rotation_mode == "QUATERNION":
        pb.rotation_quaternion = value
    else:
        pb.rotation_euler = value


def key_rot(pb, frame):
    path = "rotation_quaternion" if pb.rotation_mode == "QUATERNION" else "rotation_euler"
    pb.keyframe_insert(path, frame=frame)


def aim(arm, pb, desired):
    bpy.context.view_layer.update()
    mw = arm.matrix_world @ pb.matrix
    cur = (mw.to_3x3() @ Vector((0, 1, 0))).normalized()
    turn = cur.rotation_difference(desired.normalized())
    new_mw = Matrix.LocRotScale(mw.to_translation(), turn @ mw.to_quaternion(), mw.to_scale())
    pb.matrix = arm.matrix_world.inverted() @ new_mw
    bpy.context.view_layer.update()


def bake_wave(rig, idle):
    # A biblioteca não tem aceno. O corpo fica no Idle e o braço direito sobe (o motor trata como LoopOnce).
    mute_tracks(rig, True)
    rig.animation_data.action = idle
    start, end = int(idle.frame_range[0]), int(idle.frame_range[1])
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="POSE")
    bpy.context.scene.frame_set(start)
    bpy.context.view_layer.update()
    base = {name: rot_of(rig.pose.bones[name]) for name in ARM}
    wave = idle.copy()
    wave.name = "Wave"
    for fc in list(wave.fcurves):
        if any(f'pose.bones["{name}"]' in fc.data_path for name in ARM):
            wave.fcurves.remove(fc)
    rig.animation_data.action = wave

    def stamp(frame, values):
        bpy.context.scene.frame_set(frame)
        for name, value in values.items():
            pb = rig.pose.bones[name]
            set_rot(pb, value)
            key_rot(pb, frame)

    stamp(start, base)
    stamp(end, base)
    for name, value in base.items():
        set_rot(rig.pose.bones[name], value)
    bpy.context.view_layer.update()
    aim(rig, rig.pose.bones["upperarm_r"], Vector((-0.35, -0.25, 0.9)))
    aim(rig, rig.pose.bones["lowerarm_r"], Vector((-0.15, -0.5, 0.85)))
    aim(rig, rig.pose.bones["hand_r"], Vector((-0.05, -0.7, 0.71)))
    raised = {name: rot_of(rig.pose.bones[name]) for name in ARM}
    span = max(4, (end - start) // 5)
    stamp(start + span, raised)
    stamp(end - span, raised)
    bpy.context.scene.frame_set(start + span)
    bpy.context.view_layer.update()
    up = ydir(rig, "upperarm_r")
    if up.z < 0.45:
        raise SystemExit(f"aceno não levantou o braço: {tuple(round(x, 3) for x in up)}")
    track = rig.animation_data.nla_tracks.new()
    track.name = "Wave"
    track.strips.new("Wave", start, wave)
    track.mute = True
    rig.animation_data.action = None
    bpy.ops.object.mode_set(mode="OBJECT")
    print("WAVE", tuple(round(x, 3) for x in up), flush=True)


def meshes_of(rig, body):
    found = []
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        uses = any(m.type == "ARMATURE" and m.object == rig for m in obj.modifiers)
        if uses or obj == body or obj.parent == rig or obj.parent == body:
            found.append(obj)
    return found


def rest_pose(rig):
    if rig.animation_data:
        rig.animation_data.action = None
        mute_tracks(rig, True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.select_all(action="SELECT")
    bpy.ops.pose.transforms_clear()
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()


def finalize_mesh(obj):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="OBJECT")
    for mod in obj.modifiers:
        if mod.type == "ARMATURE":
            mod.show_viewport = False
            mod.show_render = False
    if obj.data.shape_keys:
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    for mod in [m for m in obj.modifiers if m.type == "MASK"]:
        while obj.modifiers.find(mod.name) > 0:
            bpy.ops.object.modifier_move_up(modifier=mod.name)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    for mod in list(obj.modifiers):
        if mod.type != "ARMATURE":
            obj.modifiers.remove(mod)
        else:
            mod.show_viewport = True
            mod.show_render = True


def shrink(objs, cap):
    seen = set()
    for obj in objs:
        for mat in obj.data.materials:
            if not mat or not mat.node_tree:
                continue
            for node in mat.node_tree.nodes:
                img = getattr(node, "image", None)
                if img is None or img in seen or img.size[0] == 0:
                    continue
                seen.add(img)
                w, h = img.size
                m = max(w, h)
                if m > cap:
                    img.scale(max(1, int(w * cap / m)), max(1, int(h * cap / m)))
    print("TEX", len(seen), "cap", cap, flush=True)


def export_glb(path, rig, meshes):
    for obj in bpy.data.objects:
        obj.select_set(False)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    for obj in meshes:
        if obj.type == "MESH" and any(m.type == "ARMATURE" and m.object == rig for m in obj.modifiers):
            obj.select_set(True)
    mute_tracks(rig, False)
    rig.animation_data.action = None
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_skins=True,
        export_morph=False,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_anim_single_armature=False,
        export_yup=True,
        export_lights=False,
        export_cameras=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_image_quality=75,
        export_copyright="MakeHuman Community (CC0); animations Quaternius (CC0)",
    )


def glb_check(path):
    with open(path, "rb") as fh:
        data = fh.read()
    if data[:4] != b"glTF":
        raise SystemExit("GLB inválido " + path)
    length = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20:20 + length])
    names = [a.get("name") for a in gltf.get("animations", [])]
    missing = [n for n in KEEP if n not in names]
    if missing or len(gltf.get("skins") or []) < 1:
        raise SystemExit(f"{path} animações {names} skins {len(gltf.get('skins') or [])} faltam {missing}")
    print("GLB", os.path.basename(path), len(data), "anims", names, "meshes", len(gltf.get("meshes") or []), flush=True)


def check_gender(spec):
    # MakeHuman (mpfb gender.json): 0 = mulher, 1 = homem. Pele e roupa têm de acompanhar o corpo.
    g = float(spec["gender"])
    male = spec["skin"].endswith("_male.mhmat") or any(c.startswith("male_") for c in spec["clothes"])
    female = spec["skin"].endswith("_female.mhmat") or any(c.startswith("female_") for c in spec["clothes"])
    if male and female:
        raise SystemExit(spec["id"] + " mistura pele ou roupa de homem e de mulher")
    if male and g < 0.5:
        raise SystemExit(f"{spec['id']}: gender {g} gera corpo feminino (0=mulher, 1=homem) com assets masculinos")
    if female and g > 0.5:
        raise SystemExit(f"{spec['id']}: gender {g} gera corpo masculino (0=mulher, 1=homem) com assets femininos")


def build(spec, src, services, out_dir, cap):
    check_gender(spec)
    HumanService, AssetService, TargetService = services
    macro = TargetService.get_default_macro_info_dict()
    macro.update({k: spec[k] for k in ("gender", "age", "muscle", "weight", "height")})
    macro["race"] = spec["race"]
    before_obj = set(bpy.data.objects)
    before_act = set(bpy.data.actions)
    body = HumanService.create_human(scale=0.1, feet_on_ground=True, macro_detail_dict=macro, mask_helpers=True)
    skin = AssetService.find_asset_absolute_path(spec["skin"], "skins")
    if not skin:
        raise SystemExit("pele ausente " + spec["skin"])
    HumanService.set_character_skin(skin, body, skin_type="GAMEENGINE")
    rig = HumanService.add_builtin_rig(body, "game_engine")
    for sub, fname, atype in FACE:
        path = AssetService.find_asset_absolute_path(fname, sub)
        if not path:
            raise SystemExit(f"asset ausente {sub}/{fname}")
        HumanService.add_mhclo_asset(path, body, asset_type=atype, material_type="GAMEENGINE", subdiv_levels=0)
    path = AssetService.find_asset_absolute_path(spec["hair"], "hair")
    if not path:
        raise SystemExit("cabelo ausente " + spec["hair"])
    HumanService.add_mhclo_asset(path, body, asset_type="Hair", material_type="GAMEENGINE", subdiv_levels=0)
    for fname in spec["clothes"]:
        path = AssetService.find_asset_absolute_path(fname, "clothes")
        if not path:
            raise SystemExit("roupa ausente " + fname)
        HumanService.add_mhclo_asset(path, body, asset_type="Clothes", material_type="GAMEENGINE", subdiv_levels=0)
    toe = rig.data.bones["ball_l"].head_local - rig.data.bones["foot_l"].head_local
    print(spec["id"], "TOE", tuple(round(float(c), 3) for c in toe), flush=True)
    if toe.y >= -0.005:
        raise SystemExit(spec["id"] + " não olha para −Y no Blender")
    for src_name, out_name in CLIPS:
        bake_clip(src, rig, src_name, out_name)
    bake_wave(rig, bpy.data.actions["Idle"])
    rest_pose(rig)
    meshes = meshes_of(rig, body)
    for obj in meshes:
        finalize_mesh(obj)
    shrink(meshes, cap)
    print(spec["id"], "VERTS", [(obj.name, len(obj.data.vertices)) for obj in meshes if obj.type == "MESH"], flush=True)
    raw = os.path.join(out_dir, spec["id"] + ".raw.glb")
    export_glb(raw, rig, meshes)
    glb_check(raw)
    for obj in list(bpy.data.objects):
        if obj not in before_obj:
            bpy.data.objects.remove(obj, do_unlink=True)
    for act in list(bpy.data.actions):
        if act not in before_act:
            bpy.data.actions.remove(act)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.armatures):
        for item in list(coll):
            if item.users == 0:
                coll.remove(item)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out_dir, assets, ual = argv[0], argv[1], argv[2]
    only = set(argv[3:])
    cap = int(os.environ.get("HD_PEOPLE_TEX", "512"))
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    catalog = json.load(open(os.path.join(root, "src/lib/world/hd-buildings.json"), encoding="utf-8"))
    people = [b for b in catalog if b.get("kind") == "person" and (not only or b["id"] in only)]
    if not people:
        raise SystemExit("nenhuma pessoa no catálogo")
    bpy.ops.preferences.addon_enable(module=MOD)
    prefs = bpy.context.preferences.addons[MOD].preferences
    prefs.mpfb_second_root = assets
    loc = importlib.import_module(MOD + ".services.locationservice")
    loc.LocationService.update_second_root()
    services = (
        importlib.import_module(MOD + ".services.humanservice").HumanService,
        importlib.import_module(MOD + ".services.assetservice").AssetService,
        importlib.import_module(MOD + ".services.targetservice").TargetService,
    )
    for name in ("Cube", "Light", "Camera"):
        obj = bpy.data.objects.get(name)
        if obj:
            bpy.data.objects.remove(obj, do_unlink=True)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=ual)
    src = next(o for o in bpy.data.objects if o not in before and o.type == "ARMATURE")
    for obj in bpy.data.objects:
        if obj not in before and obj.type == "MESH":
            obj.hide_render = True
            obj.hide_set(True)
    src.hide_render = True
    print("SRC", src.name, "fps", bpy.context.scene.render.fps, flush=True)
    os.makedirs(out_dir, exist_ok=True)
    for spec in people:
        print("PERSON", spec["id"], "gender", spec["gender"], flush=True)
        build(spec, src, services, out_dir, cap)
    print("PEOPLE_OK", len(people), flush=True)


if __name__ == "__main__":
    main()
