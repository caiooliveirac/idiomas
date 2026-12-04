"""Prepara geometria e rig do piloto #141. Invocado por pilot_people.mjs no Blender 4.2."""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hd_people as hp


def import_glb(path):
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=path, disable_bone_shape=True)
    imported = sorted(set(bpy.context.scene.objects) - before, key=lambda obj: obj.name)
    for obj in imported:
        if obj.type == "ARMATURE":
            hp.rest_pose(obj)
        else:
            obj.animation_data_clear()
    bpy.context.view_layer.update()
    return imported


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def points(meshes, matrix=Matrix.Identity(4)):
    return [matrix @ obj.matrix_world @ v.co for obj in meshes for v in obj.data.vertices]


def bounds(coords):
    return [Vector(values) for values in zip(*[(min(v), max(v)) for v in zip(*coords)])]


def skin_mesh(obj, rig, transform, keep_weights):
    world = obj.matrix_world.copy()
    obj.parent = rig
    obj.matrix_world = transform @ world
    activate(obj)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.modifiers.clear()
    if not keep_weights:
        obj.vertex_groups.clear()
    modifier = obj.modifiers.new("game_engine", "ARMATURE")
    modifier.object = rig


def same_bind(source, rig):
    def close(a, b):
        return max(abs(x - y) for l, r in zip(a, b) for x, y in zip(l, r)) < 0.0001

    return (source is not None and close(source.matrix_world, rig.matrix_world)
            and set(source.data.bones.keys()) == set(rig.data.bones.keys())
            and all(close(b.matrix_local, source.data.bones[b.name].matrix_local) for b in rig.data.bones))


def apply_shape(obj, weights):
    if not obj.data.shape_keys:
        return
    keys = obj.data.shape_keys.key_blocks
    for name, weight in weights.items():
        key = keys.get(name)
        if key is None:
            raise ValueError(f"{obj.name}: preset ausente {name}")
        for vertex, pos, ref in zip(obj.data.vertices, key.data, key.relative_key.data):
            vertex.co += weight * (pos.co - ref.co)
    coords = [v.co.copy() for v in obj.data.vertices]
    obj.shape_key_clear()
    for vertex, coord in zip(obj.data.vertices, coords):
        vertex.co = coord
    obj.data.update()


def mask_body(obj, bits):
    color = obj.data.color_attributes.get("Color")
    if color is None or color.domain != "CORNER":
        raise ValueError("máscara RGB da #138 ausente no corpo bruto")

    def covered(loop):
        rgb = color.data[loop].color
        mask = sum(round(rgb[i] * 15) << (i * 4) for i in range(3))
        return mask & bits

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    drop = [f.index for f in obj.data.polygons if all(covered(i) for i in f.loop_indices)]
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in drop], context="FACES")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.color_attributes.remove(obj.data.color_attributes["Color"])


def simplify(obj, target):
    obj.data.calc_loop_triangles()
    count = len(obj.data.loop_triangles)
    if count <= target:
        return
    activate(obj)
    modifier = obj.modifiers.new("Redução do piloto", "DECIMATE")
    modifier.ratio = target / count
    modifier.use_collapse_triangulate = True
    bpy.ops.object.modifier_move_up(modifier=modifier.name)
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def transfer(obj, donor):
    activate(obj)
    modifier = obj.modifiers.new("Pesos por superfície", "DATA_TRANSFER")
    modifier.object = donor
    modifier.use_vert_data = True
    modifier.data_types_verts = {"VGROUP_WEIGHTS"}
    modifier.vert_mapping = "POLYINTERP_NEAREST"
    modifier.layers_vgroup_select_dst = "NAME"
    bpy.ops.object.modifier_move_up(modifier=modifier.name)
    bpy.ops.object.datalayout_transfer(modifier=modifier.name)
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def normalize_weights(obj, rig):
    bones = set(rig.data.bones.keys())
    for group in list(obj.vertex_groups):
        if group.name not in bones:
            obj.vertex_groups.remove(group)
    groups = list(obj.vertex_groups)
    for vertex in obj.data.vertices:
        weights = sorted(((g.weight, g.group) for g in vertex.groups if g.weight > 0), reverse=True)
        if not weights:
            raise ValueError(f"{obj.name}: vértice {vertex.index} sem peso")
        total = sum(weight for weight, _ in weights[:4])
        for weight, group in weights[:4]:
            groups[group].add([vertex.index], weight / total, "REPLACE")
        for _, group in weights[4:]:
            groups[group].remove([vertex.index])


def skin_texture(body, skin):
    if not skin:
        return
    material = body.data.materials[0]
    tree = material.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    color = tree.nodes.new("ShaderNodeTexImage")
    color.image = bpy.data.images.load(skin["diffuse"], check_existing=True)
    tree.links.new(color.outputs["Color"], bsdf.inputs["Base Color"])
    if skin.get("normal"):
        normal = tree.nodes.new("ShaderNodeTexImage")
        normal.image = bpy.data.images.load(skin["normal"], check_existing=True)
        normal.image.colorspace_settings.name = "Non-Color"
        convert = tree.nodes.new("ShaderNodeNormalMap")
        convert.inputs["Strength"].default_value = 0.55
        tree.links.new(normal.outputs["Color"], convert.inputs["Color"])
        tree.links.new(convert.outputs["Normal"], bsdf.inputs["Normal"])


def material_details(mesh, spec):
    for material in mesh.data.materials:
        if not material or not material.node_tree:
            continue
        shader = next((n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if shader and spec.get("factor"):
            # O exportador glTF reconhece a multiplicação de cor no nó Mix RGBA.
            base = shader.inputs["Base Color"]
            if base.is_linked:
                tree = material.node_tree
                source = base.links[0].from_socket
                mix = tree.nodes.new("ShaderNodeMix")
                mix.data_type = "RGBA"
                mix.blend_type = "MULTIPLY"
                mix.inputs[0].default_value = 1
                mix.inputs[7].default_value = (*spec["factor"], 1)
                tree.links.new(source, mix.inputs[6])
                tree.links.new(mix.outputs[2], base)
            else:
                base.default_value = (*spec["factor"], 1)
        if spec.get("cutout") and shader and shader.inputs["Alpha"].is_linked:
            tree = material.node_tree
            alpha = shader.inputs["Alpha"]
            clip = tree.nodes.new("ShaderNodeMath")
            clip.operation = "GREATER_THAN"
            clip.inputs[1].default_value = 0.36
            tree.links.new(alpha.links[0].from_socket, clip.inputs[0])
            tree.links.new(clip.outputs[0], alpha)
            material.use_backface_culling = False


def mark(mesh, spec):
    for key, prop in (("body", "pilotBody"), ("hair", "pilotHair"), ("outfit", "pilotOutfit"), ("tint", "pilotTint")):
        if spec.get(key):
            mesh[prop] = spec[key]


def adapt_parts(parts, spec, rig, rest, donor=None):
    if not parts:
        raise ValueError(f"não há malha em {spec['file']}")
    counts = []
    for part in parts:
        part.data.calc_loop_triangles()
        counts.append(len(part.data.loop_triangles))
    total = sum(counts)
    for part, count in zip(parts, counts):
        if donor is None:
            arm = next((m.object for m in part.modifiers if m.type == "ARMATURE"), None)
            if not same_bind(arm, rig):
                raise ValueError(f"{part.name}: bind pose incompatível com a #138")
        skin_mesh(part, rig, rest, donor is None)
        apply_shape(part, {})
        if donor is not None:
            transfer(part, donor)
        simplify(part, max(1, round(spec["triangles"] * count / total)))
        material_details(part, spec)
        mark(part, spec)
    return parts


def load_part_groups(file, objects, specs, rig, align, donor=None):
    available = {o.name: o for o in objects if o.type == "MESH"}
    chosen = []
    for spec in specs:
        if "nodes" in spec and not set(spec["nodes"]).issubset(available):
            raise ValueError(f"peças ausentes ou duplicadas em {file}: {spec['nodes']}")
        parts = [available.pop(name) for name in spec.get("nodes", list(available))]
        chosen.extend(adapt_parts(parts, spec, rig, align, donor))
    for obj in reversed(objects):
        if obj not in chosen:
            bpy.data.objects.remove(obj, do_unlink=True)
    return chosen


def modular_body(cfg, body_parts, donor, rig, ground):
    skin_texture(donor, cfg.get("skin"))
    meshes = []
    for body in cfg["bodies"]:
        for source in body_parts:
            variants = cfg["masks"].items() if source == donor else [(None, 0)]
            for outfit, bits in variants:
                mesh = source.copy()
                mesh.data = source.data.copy()
                bpy.context.scene.collection.objects.link(mesh)
                bpy.context.view_layer.update()
                mesh.name = "-".join(x for x in (source.name, body["id"], outfit) if x)
                apply_shape(mesh, body.get("shapes", {}))
                if source == donor:
                    mask_body(mesh, bits)
                    simplify(mesh, cfg["bodyTriangles"])
                elif source.name in {"brows", "lashes"}:
                    material_details(mesh, {"cutout": True})
                mark(mesh, {"body": body["id"], "outfit": outfit})
                meshes.append(mesh)
    for source in body_parts:
        bpy.data.objects.remove(source, do_unlink=True)
    for part in cfg["parts"]:
        file = part["file"]
        loaded = load_part_groups(file, import_glb(file), [part], rig, Matrix.Identity(4))
        if part.get("footwear"):
            low, _ = bounds(points(loaded))
            lift = Vector((0, 0, ground - low.z))
            for mesh in loaded:
                mesh.data.transform(Matrix.Translation(mesh.matrix_world.inverted().to_3x3() @ lift))
        meshes.extend(loaded)
    return meshes


def provider_body(cfg, donor, rig, center, minimum, maximum):
    donor.name = "molde-da-138"
    source = cfg["source"]
    initial = import_glb(source)
    meshes = [obj for obj in initial if obj.type == "MESH"]
    layout = cfg.get("align", {})
    rotation = Matrix.Rotation(math.radians(layout.get("yaw", 0)), 4, "Z")
    low, high = bounds(points(meshes, rotation))
    if high.z - low.z < 1e-6:
        raise ValueError("o GLB bruto não tem altura utilizável")
    feet = Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))
    offset = Vector(layout.get("offset", [0, 0, 0]))
    scale = (maximum.z - minimum.z) / (high.z - low.z)
    align = Matrix.Translation(center + offset) @ Matrix.Scale(scale, 4) @ Matrix.Translation(-feet) @ rotation
    groups = {}
    for spec in cfg["parts"]:
        groups.setdefault(spec["file"], []).append(spec)
    main_specs = groups.pop(source, [])
    used = {name for part in main_specs for name in part["nodes"]}
    base = [mesh.name for mesh in meshes if mesh.name not in used]
    base_spec = {"file": source, "nodes": base, "body": "base", "triangles": cfg["bodyTriangles"]}
    output = load_part_groups(source, initial, [base_spec, *main_specs], rig, align, donor)
    for file, specs in groups.items():
        # Os arquivos de peças usam a mesma pose e as coordenadas do GLB principal.
        output.extend(load_part_groups(file, import_glb(file), specs, rig, align, donor))
    return output


def main():
    config, output, report = sys.argv[-3:]
    cfg = json.load(open(config, encoding="utf-8"))
    for obj in list(bpy.context.scene.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    template = import_glb(cfg["template"])
    rig, = [o for o in template if o.type == "ARMATURE"]
    rig.name = "game_engine"
    tracks = rig.animation_data.nla_tracks
    if sorted(track.name for track in tracks) != sorted(hp.KEEP):
        raise ValueError("o corpo canônico deve ter os seis clipes da #138")
    donor = next(o for o in template if o.name == "body" and o.type == "MESH")
    body_parts = [o for o in template if o.type == "MESH" and o.parent == rig]
    lo, hi = bounds(points([donor]))
    feet = sum((rig.matrix_world @ rig.data.bones[b].head_local for b in ("foot_l", "foot_r", "ball_l", "ball_r")), Vector()) / 4
    feet.z = lo.z
    if cfg.get("source"):
        for part in body_parts:
            if part != donor:
                bpy.data.objects.remove(part, do_unlink=True)
        meshes = provider_body(cfg, donor, rig, feet, lo, hi)
        bpy.data.objects.remove(donor, do_unlink=True)
    else:
        meshes = modular_body(cfg, body_parts, donor, rig, lo.z)
    for mesh in meshes:
        normalize_weights(mesh, rig)
    hp.shrink(meshes, cfg["textureSize"])

    # Origem entre os pés e altura em metros, com a mesma transformação para todas as peças e os ossos.
    anchor = bpy.data.objects.new("origem-nos-pes", None)
    bpy.context.scene.collection.objects.link(anchor)
    rig.parent = anchor
    factor = cfg["height"] / (hi.z - lo.z)
    anchor.scale = (factor,) * 3
    anchor.location = -feet * factor
    bpy.context.view_layer.update()
    lo, hi = bounds(points(meshes))
    print("PILOTO_BOUNDS", list(lo), list(hi), flush=True)
    if abs(lo.z) > 0.04 or abs(hi.z - cfg["height"]) > 0.08:
        raise ValueError("altura ou origem fora da tolerância do contrato do piloto")
    activate(rig)
    anchor.select_set(True)
    for mesh in meshes:
        mesh.select_set(True)
    for track in tracks:
        track.mute = False
    bpy.ops.export_scene.gltf(
        filepath=output, export_format="GLB", use_selection=True, export_skins=True,
        export_animations=True, export_animation_mode="NLA_TRACKS", export_morph=False,
        export_image_format="WEBP", export_image_quality=72, export_extras=True,
        export_anim_single_armature=False,
    )
    with open(report, "w", encoding="utf-8") as file:
        json.dump({"min": list(lo), "max": list(hi)}, file)


if __name__ == "__main__":
    main()
