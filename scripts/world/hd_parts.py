# W21 (issue #138): biblioteca de peças dos NPCs. Um corpo base por sexo (MakeHuman, CC0) com o rig game_engine,
# os clipes do Quaternius e os presets de rosto como morph targets; cada cabelo, roupa e sapato sai num GLB próprio,
# ajustado ao corpo base e preso ao mesmo esqueleto. A máscara do corpo (o que cada roupa esconde) vai na cor do vértice.
# Uso (pelo hd_parts.mjs): blender -b --python scripts/world/hd_parts.py -- <saída> <assets> <ual.gltf> [f|m]
import importlib
import json
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hd_people as hp  # noqa: E402

MOD = hp.MOD
CAP = {"hair": 1024, "top": 1024, "bottom": 1024, "shoes": 512, "eyes": 256, "brows": 512, "lashes": 512}
ALPHA = {"hair", "brows", "lashes"}
GRAY = {"hair", "top", "bottom", "shoes"}


def mhmat_of(mhclo):
    with open(mhclo, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            if line.startswith("material "):
                return os.path.join(os.path.dirname(mhclo), line.split(None, 1)[1].strip())
    return None


def read_mhmat(path):
    out = {}
    if not path or not os.path.exists(path):
        return out
    with open(path, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            bits = line.strip().split(None, 1)
            if len(bits) == 2 and bits[0] in ("diffuseTexture", "normalmapTexture", "bumpTexture"):
                out[bits[0]] = os.path.join(os.path.dirname(path), bits[1].strip())
    return out


def check_license(path):
    # Só entra CC0: cabeçalho que cite outra licença derruba a geração.
    with open(path, encoding="utf-8", errors="replace") as fh:
        head = fh.read(1500).lower()
    for bad in ("agpl", "gpl", "cc-by", "cc by", "ccby"):
        if bad in head:
            raise SystemExit(f"{path}: cabeçalho cita {bad}; só CC0 entra")


def pixels_of(img):
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    return px.reshape(h, w, 4)


def load_img(path, cap, gray=False, noncolor=False):
    img = bpy.data.images.load(path, check_existing=False)
    if noncolor:
        img.colorspace_settings.name = "Non-Color"
    w, h = img.size
    m = max(w, h)
    if m > cap:
        img.scale(max(1, int(w * cap / m)), max(1, int(h * cap / m)))
    if gray:
        # Peça que recebe tint: textura em cinza claro, o motor multiplica pela cor sorteada.
        px = pixels_of(img)
        lum = px[..., 0] * 0.3 + px[..., 1] * 0.59 + px[..., 2] * 0.11
        solid = lum[px[..., 3] > 0.5]
        top = float(np.percentile(solid, 92)) if solid.size else 1.0
        lum = np.clip(lum / max(top, 0.05) * 0.92, 0, 1)
        px[..., 0] = px[..., 1] = px[..., 2] = lum
        img.pixels.foreach_set(px.ravel())
    return img


def normal_from_height(src, name, strength):
    # Relevo fino derivado da luminância (convenção OpenGL, +Y para cima; as linhas do Blender já sobem).
    px = pixels_of(src)
    g = px[..., 0] * 0.3 + px[..., 1] * 0.59 + px[..., 2] * 0.11
    dx = (np.roll(g, -1, 1) - np.roll(g, 1, 1)) * strength
    dy = (np.roll(g, -1, 0) - np.roll(g, 1, 0)) * strength
    n = np.dstack([-dx, -dy, np.ones_like(g)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    h, w = g.shape
    out = bpy.data.images.new(name, w, h, alpha=False)
    out.colorspace_settings.name = "Non-Color"  # antes dos pixels: trocar depois recria a imagem em branco
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[..., :3] = n * 0.5 + 0.5
    out.pixels.foreach_set(rgba.ravel())
    return out


def make_material(name, slot, tex, plaid=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 0.35 if slot == "eyes" else 0.85
    cap = CAP.get(slot, 1024)
    diffuse = tex.get("diffuseTexture")
    if diffuse and os.path.exists(diffuse):
        img = load_img(diffuse, cap, gray=slot in GRAY)
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = img
        nt.links.new(node.outputs["Color"], bsdf.inputs["Base Color"])
        if slot in ALPHA:
            nt.links.new(node.outputs["Alpha"], bsdf.inputs["Alpha"])
            mat.blend_method = "HASHED"
    normal = tex.get("normalmapTexture")
    bump = tex.get("bumpTexture")
    nimg = None
    if normal and os.path.exists(normal):
        nimg = load_img(normal, cap, noncolor=True)
    elif bump and os.path.exists(bump) and "norm" in os.path.basename(bump).lower():
        nimg = load_img(bump, cap, noncolor=True)
    elif bump and os.path.exists(bump):
        nimg = normal_from_height(load_img(bump, cap, noncolor=True), name + "-n", 14.0)
    elif diffuse and os.path.exists(diffuse) and slot in ("top", "bottom", "hair"):
        # Sem normal no pacote: relevo do próprio difuso (trama do tecido, mechas).
        nimg = normal_from_height(load_img(diffuse, cap), name + "-n", 10.0)
    if nimg is not None:
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = nimg
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def set_material(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.material_index = 0


def mix_coords(obj):
    n = len(obj.data.vertices)
    keys = obj.data.shape_keys
    if not keys:
        out = np.empty(n * 3, dtype=np.float32)
        obj.data.vertices.foreach_get("co", out)
        return out
    kb = keys.key_blocks
    basis = np.empty(n * 3, dtype=np.float32)
    kb[0].data.foreach_get("co", basis)
    out = basis.copy()
    for k in kb[1:]:
        if abs(k.value) < 1e-6:
            continue
        a = np.empty(n * 3, dtype=np.float32)
        k.data.foreach_get("co", a)
        out += k.value * (a - basis)
    return out


def covered(body, obj, depth=0.035):
    # Roupa sem grupo de apagar no .mhclo: esconde o vértice do corpo que fica logo atrás do pano.
    mw = obj.matrix_world
    tree = BVHTree.FromPolygons([mw @ v.co for v in obj.data.vertices], [tuple(p.vertices) for p in obj.data.polygons])
    pos = mix_coords(body).reshape(-1, 3)
    bw = body.matrix_world
    rot = bw.to_3x3()
    keep = body.vertex_groups.get("body")
    out = set()
    for v in body.data.vertices:
        if keep is not None and not any(g.group == keep.index for g in v.groups):
            continue
        p = bw @ Vector(pos[v.index])
        loc, _, _, dist = tree.find_nearest(p, depth)
        if loc is None:
            continue
        n = (rot @ v.normal).normalized()
        if dist < 0.004 or (loc - p).dot(n) > 0:
            out.add(v.index)
    return out


def select_only(obj):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)


def set_keys(obj, presets):
    select_only(obj)
    if obj.data.shape_keys:
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    obj.shape_key_add(name="Basis")
    for name, coords in presets:
        k = obj.shape_key_add(name=name)
        k.data.foreach_set("co", coords)
        k.value = 0.0


def strip_modifiers(obj):
    for mod in list(obj.modifiers):
        if mod.type != "ARMATURE":
            obj.modifiers.remove(mod)


def tris_of(obj):
    return int(sum(len(p.vertices) - 2 for p in obj.data.polygons))


def export(path, rig, meshes, anims, morphs):
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    for obj in meshes:
        obj.select_set(True)
    hp.mute_tracks(rig, not anims)
    if rig.animation_data:
        rig.animation_data.action = None
    kw = dict(
        filepath=path, export_format="GLB", use_selection=True, export_apply=False, export_skins=True,
        export_morph=morphs, export_morph_normal=False, export_animations=anims, export_animation_mode="ACTIONS",
        export_anim_single_armature=False, export_yup=True, export_lights=False, export_cameras=False,
        export_texcoords=True, export_normals=True, export_tangents=False, export_materials="EXPORT",
        export_image_format="WEBP", export_image_quality=int(os.environ.get("HD_PARTS_Q", "62")), export_vertex_color="ACTIVE",
        export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True,
        export_copyright="MakeHuman Community and asset authors (CC0); animations Quaternius (CC0)",
    )
    known = set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
    bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in known})


def build_sex(sex, catalog, src, services, out_dir, assets):
    HumanService, TargetService, ClothesService = services
    spec = catalog["bodies"][sex]
    macro = TargetService.get_default_macro_info_dict()
    macro.update({k: spec[k] for k in ("gender", "age", "muscle", "weight", "height")})
    macro["race"] = spec["race"]
    before_obj = set(bpy.data.objects)
    before_act = set(bpy.data.actions)
    body = HumanService.create_human(scale=0.1, feet_on_ground=True, macro_detail_dict=macro, mask_helpers=True)
    rig = HumanService.add_builtin_rig(body, "game_engine")
    nverts = len(body.data.vertices)
    info = {"sex": sex, "parts": {}, "faces": []}

    face_objs = []
    for f in catalog["face"]:
        path = os.path.join(assets, f["src"])
        check_license(path)
        obj = HumanService.add_mhclo_asset(path, body, asset_type=f["type"], material_type="GAMEENGINE", subdiv_levels=0)
        obj.name = f["slot"]
        mat_path = os.path.join(assets, f["mat"]) if f.get("mat") else mhmat_of(path)
        face_objs.append((f, obj, mat_path))

    def drain_delete_groups():
        hidden = set()
        for vg in [g for g in body.vertex_groups if g.name.startswith("Delete")]:
            gi = vg.index
            for v in body.data.vertices:
                if any(g.group == gi and g.weight > 0 for g in v.groups):
                    hidden.add(v.index)
            for mod in [m for m in body.modifiers if m.type == "MASK" and m.vertex_group == vg.name]:
                body.modifiers.remove(mod)
            body.vertex_groups.remove(vg)
        return hidden

    drain_delete_groups()
    part_objs = []
    mask = np.zeros(nverts, dtype=np.int32)
    bit = 0
    for p in catalog["parts"]:
        if sex not in p["sex"]:
            continue
        path = os.path.join(assets, p["src"])
        check_license(path)
        atype = "Hair" if p["slot"] == "hair" else "Clothes"
        obj = HumanService.add_mhclo_asset(path, body, asset_type=atype, material_type="GAMEENGINE", subdiv_levels=0)
        obj.name = p["id"]
        hidden = drain_delete_groups()
        if p["slot"] != "hair":
            bpy.context.view_layer.update()
            hidden |= covered(body, obj)
        entry = {"maskBit": None}
        if hidden and p["slot"] != "hair":
            if bit >= 12:
                raise SystemExit("mais de 12 peças com máscara num sexo; a cor do vértice só leva 12 bits")
            for i in hidden:
                mask[i] |= 1 << bit
            entry["maskBit"] = bit
            bit += 1
        info["parts"][p["id"]] = entry
        part_objs.append((p, obj, mhmat_of(path)))
        print(sex, "PART", p["id"], "esconde", len(hidden), flush=True)

    # Presets de rosto: liga os targets, reajusta olhos, sobrancelhas e cílios, guarda as posições e desfaz.
    morph = [f[1] for f in face_objs]
    presets = {o.name: [] for o in [body] + morph}
    for face in catalog["faces"]:
        added = []
        for target, weight in face["targets"].items():
            full = TargetService.target_full_path(target.split("/")[-1])
            if not full:
                raise SystemExit("target ausente " + target)
            key = TargetService.load_target(body, full, weight=float(weight), name="tmp-" + target.split("/")[-1])
            added.append(key.name)
        bpy.context.view_layer.update()
        for obj in morph:
            ClothesService.fit_clothes_to_human(obj, body)
        presets[body.name].append((face["id"], mix_coords(body)))
        for obj in morph:
            presets[obj.name].append((face["id"], mix_coords(obj)))
        for name in added:
            body.shape_key_remove(body.data.shape_keys.key_blocks[name])
        info["faces"].append(face["id"])
    bpy.context.view_layer.update()
    for obj in morph:
        ClothesService.fit_clothes_to_human(obj, body)

    toe = rig.data.bones["ball_l"].head_local - rig.data.bones["foot_l"].head_local
    if toe.y >= -0.005:
        raise SystemExit(sex + " não olha para −Y no Blender")
    for src_name, out_name in hp.CLIPS:
        hp.bake_clip(src, rig, src_name, out_name)
    hp.bake_wave(rig, bpy.data.actions["Idle"])
    hp.rest_pose(rig)

    # Corpo: morphs, máscara na cor do vértice (4 bits por canal) e só os vértices do grupo "body".
    strip_modifiers(body)
    set_keys(body, presets[body.name])
    col = body.data.color_attributes.new("mask", "FLOAT_COLOR", "POINT")
    rgba = np.ones((nverts, 4), dtype=np.float32)
    for c in range(3):
        rgba[:, c] = ((mask >> (4 * c)) & 15) / 15.0
    col.data.foreach_set("color", rgba.ravel())
    body.data.color_attributes.active_color = col
    body.data.color_attributes.render_color_index = body.data.color_attributes.find("mask")
    keep = body.vertex_groups.get("body")
    if keep is None:
        raise SystemExit("grupo body ausente: " + ", ".join(g.name for g in body.vertex_groups)[:400])
    bm = bmesh.new()
    bm.from_mesh(body.data)
    deform = bm.verts.layers.deform.verify()
    drop = [v for v in bm.verts if keep.index not in v[deform]]
    bmesh.ops.delete(bm, geom=drop, context="VERTS")
    bm.to_mesh(body.data)
    bm.free()
    body.data.update()
    body.name = "body"
    skin = bpy.data.materials.new("skin")
    skin.use_nodes = True
    skin.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.6
    set_material(body, skin)

    for f, obj, mat_path in face_objs:
        strip_modifiers(obj)
        set_keys(obj, presets[obj.name])
        set_material(obj, make_material(f["slot"], f["slot"], read_mhmat(mat_path)))
    for p, obj, mat_path in part_objs:
        hp.finalize_mesh(obj)
        set_material(obj, make_material(p["id"], p["slot"], read_mhmat(mat_path)))
        for poly in obj.data.polygons:
            poly.use_smooth = True

    sex_dir = os.path.join(out_dir, sex)
    os.makedirs(sex_dir, exist_ok=True)
    raw = os.path.join(sex_dir, "body.raw.glb")
    body_meshes = [body] + [f[1] for f in face_objs]
    export(raw, rig, body_meshes, True, True)
    hp.glb_check(raw)
    info["body"] = {"tris": {o.name: tris_of(o) for o in body_meshes}}
    for p, obj, _ in part_objs:
        export(os.path.join(sex_dir, p["id"] + ".raw.glb"), rig, [obj], False, False)
        info["parts"][p["id"]]["tris"] = tris_of(obj)
    print(sex, "TRIS", json.dumps(info["body"]), flush=True)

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
    return info


def skins(catalog, assets, out_dir):
    # A pele vai fora do GLB (troca de tom sem repetir o corpo). O relevo fino sai da luminância do difuso.
    os.makedirs(os.path.join(out_dir, "skins"), exist_ok=True)
    done = []
    for s in catalog["skins"]:
        path = os.path.join(assets, s["src"])
        check_license(path)
        diffuse = read_mhmat(path).get("diffuseTexture")
        if not diffuse or not os.path.exists(diffuse):
            raise SystemExit("pele sem difuso " + s["id"])
        img = load_img(diffuse, 1024)
        n = normal_from_height(img, s["id"] + "-n", 22.0)
        n.filepath_raw = os.path.join(out_dir, "skins", s["id"] + "-n.png")
        n.file_format = "PNG"
        n.save()
        done.append({"id": s["id"], "diffuse": diffuse})
        bpy.data.images.remove(img)
        bpy.data.images.remove(n)
    return done


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out_dir, assets, ual = argv[0], argv[1], argv[2]
    only = set(argv[3:])
    root = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
    catalog = json.load(open(os.path.join(root, "src/lib/world/people-parts.json"), encoding="utf-8"))
    bpy.ops.preferences.addon_enable(module=MOD)
    prefs = bpy.context.preferences.addons[MOD].preferences
    prefs.mpfb_second_root = assets
    importlib.import_module(MOD + ".services.locationservice").LocationService.update_second_root()
    services = (
        importlib.import_module(MOD + ".services.humanservice").HumanService,
        importlib.import_module(MOD + ".services.targetservice").TargetService,
        importlib.import_module(MOD + ".services.clothesservice").ClothesService,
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
    os.makedirs(out_dir, exist_ok=True)
    build = {"sexes": {}, "skins": []}
    for sex in catalog["bodies"]:
        if only and sex not in only:
            continue
        build["sexes"][sex] = build_sex(sex, catalog, src, services, out_dir, assets)
    if not only or "skins" in only:
        build["skins"] = skins(catalog, assets, out_dir)
    json.dump(build, open(os.path.join(out_dir, "build-" + ("-".join(sorted(only)) or "all") + ".json"), "w"), indent=1)
    print("PARTS_OK", flush=True)


if __name__ == "__main__":
    main()
