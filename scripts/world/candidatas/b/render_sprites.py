#!/usr/bin/env python3
"""
Fábrica reprodutível de folhas de sprites 8 direções (Protótipo B · HD-2D).

Gera folhas de sprites pré-renderizadas no Blender 4 (Cycles CPU) com proporção
estilizada de diorama (~4 cabeças), rosto pintado à mão, sombra violeta-azulada,
luz dourada de fim de tarde e contorno a tinta sépia — empacotadas em WebP com
metadados JSON e SHA-256.

Uso:
  blender -b --python scripts/world/candidatas/b/render_sprites.py
  blender -b --python scripts/world/candidatas/b/render_sprites.py -- --only avatar,frau_hug
  blender -b --python scripts/world/candidatas/b/render_sprites.py -- --spec path/to/city-cast.json

Reutilizável pela fábrica de cidades para Saint-Claire, Kyoto ou qualquer um dos 25 idiomas:
basta passar outro arquivo JSON de elenco (--spec) com paleta, trajes, penteados e adereços.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import sys
import tempfile
import time
from pathlib import Path

# Garante que numpy e Pillow instalados nos módulos do usuário sejam encontrados.
USER_MODS = os.path.expanduser("~/.config/blender/4.0/scripts/addons/modules")
if os.path.isdir(USER_MODS) and USER_MODS not in sys.path:
    sys.path.insert(0, USER_MODS)

import bpy
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector
from PIL import Image, ImageDraw, ImageFilter

REPO_ROOT = Path(__file__).resolve().parents[4]
DEFAULT_OUT_DIR = REPO_ROOT / "public" / "world" / "candidatas" / "b" / "sprites"

# Grade da folha de sprites: 8 direções (linhas) × 8 quadros (colunas: 4 parado + 4 andando)
COLS = 8
ROWS = 8
CELL_PX = 128          # tamanho final do quadro no atlas (1024x1024 total)
RENDER_CELL_PX = 192   # renderiza a 192x192 por quadro (1.5x supersampling) e reduz com Lanczos
CAM_PITCH_DEG = 24.0   # ângulo vertical alinhado à câmera de diorama (~22°–26°)
CELL_WORLD = 4.2       # espaçamento no grid ortográfico para zero sobreposição

# Ordem das 8 direções (linha 0 = topo na imagem PNG/WebP, ângulo yaw relativo à câmera):
# 0: S  (frente para a câmera, 0°)
# 1: SW (3/4 frente-esquerda, 45°)
# 2: W  (perfil esquerdo, 90°)
# 3: NW (3/4 costas-esquerda, 135°)
# 4: N  (costas para a câmera, 180°)
# 5: NE (3/4 costas-direita, 225°)
# 6: E  (perfil direito, 270°)
# 7: SE (3/4 frente-direita, 315°)
DIR_NAMES = ["S", "SW", "W", "NW", "N", "NE", "E", "SE"]

# Elenco de Freiburg (Protótipo B) — parametrizável para qualquer cidade
DEFAULT_CAST = [
    {
        "id": "avatar",
        "name": "Viajante (Avatar)",
        "height": 1.00,
        "skin": "#DFAC84",
        "blush": "#DF8872",
        "eye": "#4B3326",
        "hair": "#3E2920",
        "hairStyle": "adventurer",
        "top": "#F1E3C6",
        "outer": "#3A747C",
        "outerStyle": "scarf_vest",
        "bottom": "#5B4A3D",
        "bottomStyle": "pants",
        "shoes": "#5A3B2B",
        "prop": "satchel",
        "freckles": True,
    },
    {
        "id": "frau_hug",
        "name": "Frau Hug · Bäckerei Hug",
        "height": 0.96,
        "skin": "#ECC1A1",
        "blush": "#E57F6E",
        "eye": "#4C3B2D",
        "hair": "#9D958B",
        "hairStyle": "curls_bun",
        "hat": "baker_cap",
        "hatColor": "#F5EAD4",
        "top": "#A8564A",
        "outer": "#F1E3C6",
        "outerStyle": "apron",
        "bottom": "#A8564A",
        "bottomStyle": "dress",
        "shoes": "#5A3B2B",
        "prop": "pretzel",
    },
    {
        "id": "frau_yilmaz",
        "name": "Frau Yilmaz · Marktstand",
        "height": 0.98,
        "skin": "#D7A178",
        "blush": "#DF7C68",
        "eye": "#38241C",
        "hair": "#32221B",
        "hairStyle": "low_bun",
        "hat": "straw_hat",
        "hatColor": "#E3BE72",
        "hatBand": "#4E6B4F",
        "top": "#F1E3C6",
        "outer": "#4E6B4F",
        "outerStyle": "apron",
        "bottom": "#A8564A",
        "bottomStyle": "dress",
        "shoes": "#5C3D2E",
        "prop": "berry_basket",
    },
    {
        "id": "dr_weber",
        "name": "Dr. Weber · Notaufnahme",
        "height": 1.05,
        "skin": "#E3B694",
        "blush": "#D99280",
        "eye": "#465868",
        "hair": "#968E82",
        "hairStyle": "short_part",
        "glasses": True,
        "top": "#6D9BB5",
        "outer": "#F2EDE1",
        "outerStyle": "coat",
        "bottom": "#425B70",
        "bottomStyle": "pants",
        "shoes": "#6A5A4E",
        "prop": "stethoscope",
    },
    {
        "id": "lena",
        "name": "Lena · Gründerzentrum",
        "height": 0.99,
        "skin": "#ECC3A4",
        "blush": "#E38B7B",
        "eye": "#446D8A",
        "hair": "#D8AE62",
        "hairStyle": "bob",
        "top": "#33363C",
        "outer": "#C89D66",
        "outerStyle": "blazer",
        "bottom": "#3B4A5B",
        "bottomStyle": "pants",
        "shoes": "#E2D8C7",
        "prop": "folio",
    },
    {
        "id": "frau_keller",
        "name": "Frau Keller · Nachbarin",
        "height": 0.95,
        "skin": "#E9C0A2",
        "blush": "#DF8E7E",
        "eye": "#54625A",
        "hair": "#ABA59C",
        "hairStyle": "short_bob",
        "top": "#F1E3C6",
        "outer": "#6B7C54",
        "outerStyle": "cardigan",
        "bottom": "#666770",
        "bottomStyle": "dress",
        "shoes": "#5C4030",
        "prop": "tote",
    },
    {
        "id": "frau_lindner",
        "name": "Frau Lindner · Bibliothek",
        "height": 0.98,
        "skin": "#ECC4A3",
        "blush": "#DF887A",
        "eye": "#433228",
        "hair": "#493224",
        "hairStyle": "low_bun",
        "glasses": True,
        "top": "#893B47",
        "outer": "#E8D5B4",
        "outerStyle": "shawl",
        "bottom": "#7A303B",
        "bottomStyle": "dress",
        "shoes": "#4A3125",
        "prop": "book",
    },
    {
        "id": "jonas",
        "name": "Jonas · Radio Altstadt",
        "height": 1.02,
        "skin": "#C68F68",
        "blush": "#BA7258",
        "eye": "#2E2019",
        "hair": "#281D18",
        "hairStyle": "curly",
        "top": "#E2B36B",
        "outer": "#3D5566",
        "outerStyle": "vest",
        "bottom": "#3B434E",
        "bottomStyle": "pants",
        "shoes": "#5C4332",
        "prop": "headphones",
    },
    {
        "id": "townsfolk_m",
        "name": "Morador de Freiburg",
        "height": 1.02,
        "skin": "#E2B592",
        "blush": "#D98E79",
        "eye": "#3F322A",
        "hair": "#5B4333",
        "hairStyle": "short_part",
        "hat": "flat_cap",
        "hatColor": "#536556",
        "top": "#E8D7B7",
        "outer": "#8A5442",
        "outerStyle": "coat",
        "bottom": "#4A4E57",
        "bottomStyle": "pants",
        "shoes": "#4E3426",
        "prop": "satchel",
    },
    {
        "id": "townsfolk_f",
        "name": "Moradora de Freiburg",
        "height": 0.97,
        "skin": "#DFB08C",
        "blush": "#DF8675",
        "eye": "#48352A",
        "hair": "#6B4730",
        "hairStyle": "ponytail",
        "top": "#F1E3C6",
        "outer": "#58766A",
        "outerStyle": "cardigan",
        "bottom": "#8A5448",
        "bottomStyle": "dress",
        "shoes": "#573B2B",
        "prop": "tote",
    },
]


def hex_to_linear(hex_color: str) -> tuple[float, float, float, float]:
    h = hex_color.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))

    def s2l(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (s2l(r), s2l(g), s2l(b), 1.0)


def hex_to_rgb(hex_color: str) -> tuple[int, int, int]:
    h = hex_color.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def generate_face_texture(spec: dict, blink: bool, out_path: Path) -> None:
    """Pinta textura de rosto estilizado 512x512 (olhos grandes expressivos, blush, sorriso)."""
    w, h = 512, 512
    skin = hex_to_rgb(spec["skin"])
    blush = hex_to_rgb(spec.get("blush", "#E08874"))
    eye = hex_to_rgb(spec.get("eye", "#3F2B20"))
    hair = hex_to_rgb(spec.get("hair", "#4A3224"))

    img = Image.new("RGBA", (w, h), (*skin, 255))
    draw = ImageDraw.Draw(img, "RGBA")

    # Leve aquecimento nas bochechas e sombra suave sob o queixo
    for y in range(h):
        t = y / h
        if t > 0.72:
            a = int(((t - 0.72) / 0.28) * 34)
            draw.line([(0, y), (w, y)], fill=(91, 66, 94, a))

    # Mapeamento UV esférico explícito: u=0.5 frente (-Y), v=0.5 equador (em Pillow y=h/2)
    cx = w // 2
    ey = int(h * 0.505)
    eye_dx = 44

    # Bochechas rosadas aquareladas
    blush_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    bd = ImageDraw.Draw(blush_layer, "RGBA")
    for side in (-1, 1):
        bx = cx + side * (eye_dx + 16)
        by = ey + 28
        bd.ellipse([bx - 28, by - 16, bx + 28, by + 16], fill=(*blush, 155))
    blush_layer = blush_layer.filter(ImageFilter.GaussianBlur(radius=9))
    img = Image.alpha_composite(img, blush_layer)
    draw = ImageDraw.Draw(img, "RGBA")

    # Sardas opcionais
    if spec.get("freckles"):
        for side in (-1, 1):
            for fx, fy in [(44, 26), (54, 30), (62, 24), (49, 34)]:
                px = cx + side * fx
                py = ey + fy
                draw.ellipse([px - 2, py - 2, px + 2, py + 2], fill=(150, 94, 62, 130))

    # Olhos expressivos estilo diorama / JRPG (nítidos em 128px!)
    for side in (-1, 1):
        ex = cx + side * eye_dx
        if blink:
            draw.arc([ex - 20, ey - 10, ex + 20, ey + 18], start=200, end=340, fill=(46, 30, 24, 255), width=8)
        else:
            # Esclera creme suave
            draw.ellipse([ex - 20, ey - 23, ex + 20, ey + 21], fill=(254, 248, 238, 255))
            # Íris grande
            draw.ellipse([ex - 15, ey - 18, ex + 15, ey + 18], fill=(*eye, 255))
            iris_hi = tuple(min(255, c + 62) for c in eye)
            draw.ellipse([ex - 10, ey + 2, ex + 10, ey + 15], fill=(*iris_hi, 200))
            # Pupila
            draw.ellipse([ex - 8, ey - 9, ex + 8, ey + 8], fill=(32, 22, 20, 255))
            # Brilhos especulares (dá vida imediata em 128px!)
            draw.ellipse([ex - 12, ey - 15, ex - 2, ey - 5], fill=(255, 252, 244, 255))
            draw.ellipse([ex + 4, ey + 4, ex + 10, ey + 10], fill=(255, 248, 234, 230))
            # Cílios superiores
            draw.arc([ex - 22, ey - 26, ex + 22, ey + 18], start=195, end=345, fill=(42, 26, 22, 255), width=8)

        # Sobrancelhas expressivas
        brow = tuple(max(0, c - 24) for c in hair)
        draw.arc([ex - 20, ey - 44, ex + 20, ey - 22], start=200, end=340, fill=(*brow, 255), width=7)

    # Óculos (Dr. Weber / Frau Lindner)
    if spec.get("glasses"):
        frame = (98, 74, 46, 255)
        for side in (-1, 1):
            ex = cx + side * eye_dx
            draw.ellipse([ex - 27, ey - 27, ex + 27, ey + 26], outline=frame, width=5)
        draw.line([(cx - eye_dx + 27, ey - 2), (cx + eye_dx - 27, ey - 2)], fill=frame, width=5)

    # Sorriso acolhedor
    my = ey + 44
    draw.arc([cx - 22, my - 13, cx + 22, my + 14], start=15, end=165, fill=(122, 54, 46, 255), width=7)

    img.save(out_path)


def make_painterly_material(name: str, hex_color: str, roughness: float = 0.86, texture_path: Path | None = None) -> bpy.types.Material:
    """Material estilizado com pincelada procedural, gradiente vertical quente/violeta e sem plástico."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Specular IOR Level"].default_value = 0.14
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if texture_path is not None:
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        img_node = nt.nodes.new("ShaderNodeTexImage")
        img = bpy.data.images.load(str(texture_path), check_existing=True)
        img_node.image = img
        nt.links.new(tex_coord.outputs["UV"], img_node.inputs["Vector"])
        nt.links.new(img_node.outputs["Color"], bsdf.inputs["Base Color"])
        return mat

    base = hex_to_linear(hex_color)
    # Sombra levemente aquecida/violeta + brilho suave na parte alta (efeito guache pintado à mão)
    dark = (base[0] * 0.72, base[1] * 0.68, min(1.0, base[2] * 0.82 + 0.02), 1.0)
    light = (min(1.0, base[0] * 1.14 + 0.02), min(1.0, base[1] * 1.11 + 0.015), min(1.0, base[2] * 1.04), 1.0)

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 11.0
    noise.inputs["Detail"].default_value = 4.0
    noise.inputs["Roughness"].default_value = 0.62
    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])

    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tex_coord.outputs["Generated"], sep.inputs["Vector"])

    mix_val = nt.nodes.new("ShaderNodeMath")
    mix_val.operation = "MULTIPLY_ADD"
    mix_val.inputs[1].default_value = 0.35
    nt.links.new(noise.outputs["Fac"], mix_val.inputs[0])
    nt.links.new(sep.outputs["Z"], mix_val.inputs[2])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.12
    ramp.color_ramp.elements[0].color = dark
    mid = ramp.color_ramp.elements.new(0.55)
    mid.color = base
    ramp.color_ramp.elements[-1].position = 0.95
    ramp.color_ramp.elements[-1].color = light
    nt.links.new(mix_val.outputs["Value"], ramp.inputs["Fac"])

    # Leve fresnel/contraluz quente nas bordas (silhueta mais legível)
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.25
    rim_mix = nt.nodes.new("ShaderNodeMix")
    rim_mix.data_type = "RGBA"
    rim_mix.inputs["B"].default_value = light
    nt.links.new(lw.outputs["Facing"], rim_mix.inputs["Factor"])
    nt.links.new(ramp.outputs["Color"], rim_mix.inputs["A"])
    nt.links.new(rim_mix.outputs["Result"], bsdf.inputs["Base Color"])

    return mat


def add_mesh_obj(name: str, bm: bmesh.types.BMesh, mat: bpy.types.Material, parent: bpy.types.Object,
                 loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth: bool = True, subsurf: int = 0) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    obj.parent = parent
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    if subsurf > 0:
        mod = obj.modifiers.new("Subsurf", "SUBSURF")
        mod.levels = subsurf
        mod.render_levels = subsurf
    return obj


def make_uv_sphere_bm(radius=1.0, segs=24, rings=16) -> bmesh.types.BMesh:
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=radius, calc_uvs=True)
    return bm


def make_cone_bm(r1=0.2, r2=0.14, depth=0.4, segs=20) -> bmesh.types.BMesh:
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    return bm


def make_capsule_bm(radius=0.08, length=0.30, segs=16) -> bmesh.types.BMesh:
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=12, radius=radius)
    for v in bm.verts:
        if v.co.z > 0:
            v.co.z += length * 0.5
        else:
            v.co.z -= length * 0.5
    return bm


def make_box_bm(sx=0.2, sy=0.2, sz=0.2, bevel=0.02) -> bmesh.types.BMesh:
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES")
    return bm


def add_empty(name: str, parent: bpy.types.Object | None, loc=(0, 0, 0), rot=(0, 0, 0)) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    obj.location = loc
    obj.rotation_euler = rot
    return obj


def build_character_instance(spec: dict, mats: dict[str, bpy.types.Material], face_mat: bpy.types.Material,
                             pose: dict, yaw_rad: float, world_pos: Vector, prefix: str) -> bpy.types.Object:
    """Constrói uma instância estilizada (4 cabeças) em uma pose específica do ciclo."""
    h_scale = spec.get("height", 1.0)
    root = add_empty(f"{prefix}_root", None, loc=world_pos, rot=(0.0, 0.0, yaw_rad))
    root.scale = (h_scale, h_scale, h_scale)

    bob = pose.get("bob", 0.0)
    sway_x = pose.get("sway_x", 0.0)
    lean_x = pose.get("lean_x", 0.0)
    torso_twist = pose.get("torso_twist", 0.0)
    breathe = pose.get("breathe", 1.0)

    # Pelve como centro articulado (altura ~0.62 m sobre o chão z=0)
    pelvis = add_empty(f"{prefix}_pelvis", root, loc=(sway_x, 0.0, 0.60 + bob), rot=(lean_x, 0.0, torso_twist * 0.35))

    # --- PERNAS E BOTAS ---
    is_dress = spec.get("bottomStyle") == "dress"
    for side, sname in ((-1, "L"), (1, "R")):
        hip_pitch = pose.get(f"hip_{sname}", 0.0)
        knee_pitch = pose.get(f"knee_{sname}", 0.0)
        hip = add_empty(f"{prefix}_hip_{sname}", pelvis, loc=(side * 0.115, 0.0, -0.02), rot=(hip_pitch, 0.0, 0.0))

        # Coxa
        add_mesh_obj(f"{prefix}_thigh_{sname}", make_capsule_bm(0.088, 0.19), mats["bottom"], hip, loc=(0, 0, -0.14))
        # Joelho / canela
        knee = add_empty(f"{prefix}_knee_{sname}", hip, loc=(0, 0, -0.27), rot=(knee_pitch, 0.0, 0.0))
        add_mesh_obj(f"{prefix}_shin_{sname}", make_capsule_bm(0.076, 0.18), mats["bottom"], knee, loc=(0, 0, -0.13))
        # Bota robusta de diorama
        boot_bm = make_uv_sphere_bm(radius=0.105, segs=16, rings=10)
        add_mesh_obj(f"{prefix}_boot_{sname}", boot_bm, mats["shoes"], knee, loc=(0, -0.045, -0.27), scale=(0.95, 1.48, 0.66))
        # Sola
        add_mesh_obj(f"{prefix}_sole_{sname}", make_cone_bm(0.11, 0.105, 0.045, 14), mats["dark"], knee,
                     loc=(0, -0.04, -0.31), scale=(0.95, 1.42, 1.0))

    # Saia / vestido evasê
    if is_dress:
        skirt_tilt = (pose.get("hip_L", 0.0) + pose.get("hip_R", 0.0)) * 0.25
        add_mesh_obj(f"{prefix}_skirt", make_cone_bm(0.32, 0.195, 0.49, 24), mats["bottom"], pelvis,
                     loc=(0, 0, -0.16), rot=(skirt_tilt, 0, 0))
        # Bainha decorativa
        add_mesh_obj(f"{prefix}_hem", make_cone_bm(0.328, 0.312, 0.055, 24), mats["accent"], pelvis,
                     loc=(0, 0, -0.385), rot=(skirt_tilt, 0, 0))

    # --- TORSO E CAMADAS DE ROUPA ---
    torso = add_empty(f"{prefix}_torso", pelvis, loc=(0, 0, 0.04), rot=(0, 0, torso_twist * 0.65))
    torso.scale = (1.0, breathe, 1.0)
    add_mesh_obj(f"{prefix}_chest", make_cone_bm(0.21, 0.18, 0.44, 20), mats["top"], torso, loc=(0, 0, 0.22), scale=(1.08, 0.88, 1.0))
    # Ombros arredondados
    add_mesh_obj(f"{prefix}_shoulders", make_uv_sphere_bm(0.22, 18, 12), mats["top"], torso, loc=(0, 0, 0.39), scale=(1.12, 0.84, 0.56))

    outer_style = spec.get("outerStyle", "vest")
    if outer_style == "apron":
        # Avental frontal + alças + laço na cintura (Frau Hug, Frau Yilmaz)
        add_mesh_obj(f"{prefix}_apron_bib", make_box_bm(0.24, 0.06, 0.24, 0.02), mats["outer"], torso, loc=(0, -0.175, 0.26))
        add_mesh_obj(f"{prefix}_apron_skirt", make_cone_bm(0.31, 0.21, 0.44, 20), mats["outer"], pelvis,
                     loc=(0, -0.035, -0.12), scale=(0.94, 0.96, 1.0))
        # Faixa de cintura
        add_mesh_obj(f"{prefix}_sash", make_cone_bm(0.225, 0.225, 0.075, 22), mats["outer"], torso, loc=(0, 0, 0.05), scale=(1.08, 0.92, 1.0))
        # Laço lateral
        for dy in (-0.04, 0.04):
            add_mesh_obj(f"{prefix}_bow_{dy}", make_uv_sphere_bm(0.055, 10, 8), mats["outer"], torso,
                         loc=(0.20, -0.08 + dy, 0.02), scale=(0.9, 0.6, 1.4))
    elif outer_style in ("coat", "blazer", "cardigan"):
        # Casaco/jaleco/cardigã aberto na frente com lapelas
        for side in (-1, 1):
            add_mesh_obj(f"{prefix}_coat_{side}", make_box_bm(0.18, 0.27, 0.52, 0.04), mats["outer"], torso,
                         loc=(side * 0.125, 0.02, 0.14))
        add_mesh_obj(f"{prefix}_coat_back", make_box_bm(0.34, 0.16, 0.54, 0.04), mats["outer"], torso, loc=(0, 0.11, 0.13))
        if outer_style == "coat":
            add_mesh_obj(f"{prefix}_coat_tail", make_cone_bm(0.29, 0.23, 0.30, 18), mats["outer"], pelvis,
                         loc=(0, 0.02, -0.14), scale=(1.05, 0.92, 1.0))
        # Gola/lapela
        for side in (-1, 1):
            add_mesh_obj(f"{prefix}_lapel_{side}", make_box_bm(0.08, 0.07, 0.18, 0.02), mats["outer"], torso,
                         loc=(side * 0.085, -0.155, 0.34), rot=(0.15, 0, side * -0.25))
    elif outer_style == "scarf_vest":
        # Colete/túnica + cachecol azul-petróleo do viajante (conceito A!)
        add_mesh_obj(f"{prefix}_tunic_skirt", make_cone_bm(0.26, 0.21, 0.24, 18), mats["outer"], pelvis, loc=(0, 0, -0.07), scale=(1.04, 0.9, 1.0))
        add_mesh_obj(f"{prefix}_belt", make_cone_bm(0.225, 0.225, 0.07, 20), mats["shoes"], torso, loc=(0, 0, 0.04), scale=(1.06, 0.90, 1.0))
        add_mesh_obj(f"{prefix}_buckle", make_box_bm(0.08, 0.06, 0.08, 0.015), mats["gold"], torso, loc=(0, -0.195, 0.04))
        # Cachecol grosso + ponta caindo nas costas
        add_mesh_obj(f"{prefix}_scarf_ring", make_uv_sphere_bm(0.21, 18, 12), mats["outer"], torso, loc=(0, 0, 0.44), scale=(1.08, 1.02, 0.48))
        scarf_swing = pose.get("scarf", 0.0)
        add_mesh_obj(f"{prefix}_scarf_tail", make_box_bm(0.18, 0.06, 0.30, 0.025), mats["outer"], torso,
                     loc=(0.04, 0.19, 0.30), rot=(0.28 + scarf_swing, 0, 0.08))
    elif outer_style == "shawl":
        add_mesh_obj(f"{prefix}_shawl", make_uv_sphere_bm(0.25, 18, 12), mats["outer"], torso, loc=(0, 0.01, 0.37), scale=(1.15, 0.95, 0.62))
    else:
        # Colete
        add_mesh_obj(f"{prefix}_vest", make_cone_bm(0.22, 0.19, 0.38, 18), mats["outer"], torso, loc=(0, 0.005, 0.21), scale=(1.10, 0.92, 1.0))

    # Pescoço
    add_mesh_obj(f"{prefix}_neck", make_cone_bm(0.09, 0.08, 0.12, 14), mats["skin"], torso, loc=(0, 0, 0.46))

    # --- BRAÇOS E MÃOS ---
    sleeve_mat = mats["outer"] if outer_style in ("coat", "blazer", "cardigan") else mats["top"]
    for side, sname in ((-1, "L"), (1, "R")):
        sh_pitch = pose.get(f"arm_{sname}", 0.0)
        sh_roll = side * (0.20 + pose.get("arm_out", 0.0))
        elb_pitch = pose.get(f"elbow_{sname}", -0.28)
        shoulder = add_empty(f"{prefix}_sh_{sname}", torso, loc=(side * 0.235, 0.0, 0.38), rot=(sh_pitch, sh_roll, 0.0))
        # Manga fofa
        add_mesh_obj(f"{prefix}_puff_{sname}", make_uv_sphere_bm(0.105, 14, 10), sleeve_mat, shoulder, loc=(0, 0, -0.05), scale=(1.0, 1.0, 1.25))
        add_mesh_obj(f"{prefix}_uarm_{sname}", make_capsule_bm(0.068, 0.17), sleeve_mat, shoulder, loc=(0, 0, -0.15))
        elbow = add_empty(f"{prefix}_elb_{sname}", shoulder, loc=(0, 0, -0.24), rot=(elb_pitch, 0, 0))
        fore_mat = mats["skin"] if outer_style in ("apron", "scarf_vest") else sleeve_mat
        add_mesh_obj(f"{prefix}_farm_{sname}", make_capsule_bm(0.060, 0.14), fore_mat, elbow, loc=(0, 0, -0.10))
        # Mão expressiva de diorama
        hand = add_empty(f"{prefix}_hand_{sname}", elbow, loc=(0, -0.02, -0.22))
        add_mesh_obj(f"{prefix}_palm_{sname}", make_uv_sphere_bm(0.074, 14, 10), mats["skin"], hand, scale=(0.95, 1.15, 0.95))

        # Adereços de mão esquerda (L = -X, direita visual de frente) ou direita (R = +X)
        prop = spec.get("prop")
        if side == 1 and prop == "pretzel":
            # Brezel dourado gigante da Frau Hug!
            bm_p = bmesh.new()
            pts = []
            for i in range(28):
                t = i / 28.0 * math.tau
                x = 0.135 * math.sin(t)
                z = 0.115 * math.cos(t) + 0.03 * math.cos(2 * t)
                y = 0.02 * math.sin(2 * t)
                pts.append(Vector((x, y, z)))
            for idx in range(len(pts)):
                p0 = pts[idx]
                p1 = pts[(idx + 1) % len(pts)]
                mid = (p0 + p1) * 0.5
                seg = make_uv_sphere_bm(0.028, 8, 6)
                bmesh.ops.translate(seg, vec=mid, verts=seg.verts)
                for v in seg.verts:
                    bm_p.verts.new(v.co)
                seg.free()
            # Cria anel torcido mais limpo com dois arcos e barra cruzada
            bm_p.free()
            pretzel = add_empty(f"{prefix}_pretzel", hand, loc=(0.06, -0.04, -0.10), rot=(0.1, 0, 0.2))
            for k in range(22):
                a = k / 22.0 * math.tau
                px = 0.125 * math.sin(a)
                pz = 0.105 * math.cos(a) - 0.015 * math.sin(a) ** 2
                add_mesh_obj(f"{prefix}_pr_{k}", make_uv_sphere_bm(0.032, 8, 6), mats["pretzel"], pretzel, loc=(px, 0, pz))
            for sgn in (-1, 1):
                add_mesh_obj(f"{prefix}_prx_{sgn}", make_capsule_bm(0.024, 0.16, 8), mats["pretzel"], pretzel,
                             loc=(0, 0.008 * sgn, -0.01), rot=(0, sgn * 0.85, 0))
        elif side == 1 and prop == "berry_basket":
            # Cesta de vime cheia de morangos vermelhos da Frau Yilmaz!
            basket = add_empty(f"{prefix}_basket", hand, loc=(0.05, -0.02, -0.19))
            add_mesh_obj(f"{prefix}_bsk_body", make_cone_bm(0.11, 0.14, 0.16, 16), mats["straw"], basket, loc=(0, 0, 0))
            add_mesh_obj(f"{prefix}_bsk_rim", make_cone_bm(0.148, 0.148, 0.032, 16), mats["pretzel"], basket, loc=(0, 0, 0.075))
            # Alça
            for k in range(9):
                a = k / 8.0 * math.pi
                add_mesh_obj(f"{prefix}_bsk_h_{k}", make_uv_sphere_bm(0.018, 6, 6), mats["pretzel"], basket,
                             loc=(0.12 * math.cos(a), 0, 0.08 + 0.13 * math.sin(a)))
            # Morangos vermelhos brilhantes
            for bx, by, bz in [(-0.05, -0.03, 0.10), (0.04, -0.04, 0.10), (0, 0.04, 0.10), (-0.01, -0.01, 0.13), (0.06, 0.02, 0.095), (-0.06, 0.03, 0.095)]:
                add_mesh_obj(f"{prefix}_str_{bx}_{by}", make_uv_sphere_bm(0.036, 8, 6), mats["berry"], basket, loc=(bx, by, bz))
        elif side == 1 and prop == "book":
            add_mesh_obj(f"{prefix}_book", make_box_bm(0.08, 0.22, 0.26, 0.015), mats["berry"], hand, loc=(0.02, -0.05, -0.03), rot=(0.2, 0.2, 0.1))
            add_mesh_obj(f"{prefix}_pages", make_box_bm(0.06, 0.20, 0.24, 0.01), mats["cream"], hand, loc=(0.035, -0.05, -0.03), rot=(0.2, 0.2, 0.1))
        elif side == 1 and prop == "folio":
            add_mesh_obj(f"{prefix}_folio", make_box_bm(0.05, 0.22, 0.27, 0.01), mats["shoes"], hand, loc=(0.02, -0.04, -0.04), rot=(0.1, 0.15, 0))
        elif side == 1 and prop == "tote":
            add_mesh_obj(f"{prefix}_tote", make_box_bm(0.11, 0.20, 0.22, 0.03), mats["straw"], hand, loc=(0.04, -0.02, -0.14))

    # Adereços de torso (bolsa transversal, estetoscópio, fones)
    prop = spec.get("prop")
    if prop == "satchel":
        # Bolsa de couro do viajante no quadril esquerdo + alça diagonal
        add_mesh_obj(f"{prefix}_satchel", make_box_bm(0.13, 0.20, 0.19, 0.03), mats["shoes"], pelvis, loc=(-0.22, 0.04, -0.02), rot=(0, 0.15, 0.2))
        add_mesh_obj(f"{prefix}_satchel_flap", make_box_bm(0.14, 0.21, 0.09, 0.02), mats["pretzel"], pelvis, loc=(-0.22, 0.04, 0.04), rot=(0, 0.15, 0.2))
        add_mesh_obj(f"{prefix}_strap", make_capsule_bm(0.026, 0.56, 8), mats["shoes"], torso, loc=(-0.02, -0.14, 0.20), rot=(0.05, 0.65, 0))
    elif prop == "stethoscope":
        for k in range(11):
            a = -0.75 * math.pi + k / 10.0 * 1.5 * math.pi
            add_mesh_obj(f"{prefix}_steth_{k}", make_uv_sphere_bm(0.022, 8, 6), mats["dark"], torso,
                         loc=(0.145 * math.sin(a), -0.125 * math.cos(a), 0.39 - 0.10 * max(0.0, math.cos(a))))
        add_mesh_obj(f"{prefix}_steth_bell", make_cone_bm(0.042, 0.042, 0.022, 12), mats["gold"], torso, loc=(0, -0.165, 0.26), rot=(math.pi / 2, 0, 0))
    elif prop == "headphones":
        for side in (-1, 1):
            add_mesh_obj(f"{prefix}_hp_{side}", make_uv_sphere_bm(0.065, 10, 8), mats["dark"], torso, loc=(side * 0.145, -0.09, 0.41), scale=(0.75, 1.0, 1.0))

    # --- CABEÇA EXPRESSIVA (PROPORÇÃO ~4 CABEÇAS) ---
    head_nod = pose.get("head_nod", 0.0)
    head_tilt = pose.get("head_tilt", 0.0)
    head = add_empty(f"{prefix}_head", torso, loc=(0, -0.01, 0.72), rot=(head_nod, head_tilt, -torso_twist * 0.3))

    # Esfera da cabeça com UV esférico explícito voltado para frente (-Y -> u=0.5, v=0.5)
    head_bm = make_uv_sphere_bm(radius=0.305, segs=28, rings=20)
    uv_layer = head_bm.loops.layers.uv.verify()
    for v in head_bm.verts:
        if v.co.z < -0.05:
            v.co.x *= 0.94
            v.co.y *= 0.96
    for face in head_bm.faces:
        us = []
        for loop in face.loops:
            co = loop.vert.co
            r = max(1e-6, co.length)
            theta = math.atan2(co.x, -co.y)
            phi = math.asin(max(-1.0, min(1.0, co.z / r)))
            u = 0.5 + theta / math.tau
            vv = 0.5 + phi / math.pi
            us.append((loop, u, vv))
        # Corrige costura na nuca (+Y) se a face cruzar u=0/1
        u_vals = [item[1] for item in us]
        if max(u_vals) - min(u_vals) > 0.5:
            for loop, u, vv in us:
                loop[uv_layer].uv = (u + 1.0 if u < 0.5 else u, vv)
        else:
            for loop, u, vv in us:
                loop[uv_layer].uv = (u, vv)
    add_mesh_obj(f"{prefix}_head_mesh", head_bm, face_mat, head, rot=(0, 0, 0), scale=(1.02, 0.96, 0.98))

    # Narizinho estilizado + orelhas
    add_mesh_obj(f"{prefix}_nose", make_uv_sphere_bm(0.036, 10, 8), mats["skin"], head, loc=(0, -0.292, -0.03), scale=(0.85, 0.78, 0.78))
    for side in (-1, 1):
        add_mesh_obj(f"{prefix}_ear_{side}", make_uv_sphere_bm(0.062, 10, 8), mats["skin"], head, loc=(side * 0.295, 0.01, -0.02), scale=(0.65, 0.85, 1.05))

    # --- CABELOS ESCULPIDOS EM MECHAS ---
    hair_style = spec.get("hairStyle", "short_part")
    # Calota base do cabelo (recuada para +Y e +Z para deixar o rosto completamente iluminado!)
    add_mesh_obj(f"{prefix}_hair_cap", make_uv_sphere_bm(0.312, 22, 16), mats["hair"], head, loc=(0, 0.072, 0.072), scale=(1.03, 0.96, 0.94))

    if hair_style == "adventurer":
        # Franja em mechas + pontas bagunçadas atrás
        for bx, by, bz, rz, sx in [(-0.15, -0.22, 0.16, 0.35, 0.9), (-0.04, -0.25, 0.18, 0.12, 1.0),
                                   (0.08, -0.24, 0.17, -0.18, 0.95), (0.18, -0.20, 0.14, -0.40, 0.85)]:
            add_mesh_obj(f"{prefix}_bang_{bx}", make_cone_bm(0.085, 0.015, 0.20, 10), mats["hair"], head,
                         loc=(bx, by, bz), rot=(2.4, 0, rz), scale=(sx, 0.65, 1.0))
        for bx, bz, rx in [(-0.14, 0.02, -0.7), (0, -0.02, -0.8), (0.14, 0.02, -0.7), (-0.08, 0.18, -0.35), (0.09, 0.18, -0.35)]:
            add_mesh_obj(f"{prefix}_tuft_{bx}_{bz}", make_cone_bm(0.095, 0.018, 0.22, 10), mats["hair"], head,
                         loc=(bx, 0.28, bz), rot=(rx, 0, 0))
    elif hair_style in ("low_bun", "curls_bun"):
        for side in (-1, 1):
            add_mesh_obj(f"{prefix}_hside_{side}", make_uv_sphere_bm(0.15, 14, 10), mats["hair"], head,
                         loc=(side * 0.23, -0.03, 0.05), scale=(0.8, 1.15, 1.25))
            if hair_style == "curls_bun":
                add_mesh_obj(f"{prefix}_curl_{side}", make_uv_sphere_bm(0.11, 12, 8), mats["hair"], head,
                             loc=(side * 0.26, -0.04, -0.08))
        add_mesh_obj(f"{prefix}_bun", make_uv_sphere_bm(0.145, 16, 12), mats["hair"], head, loc=(0.05, 0.29, -0.06))
    elif hair_style in ("bob", "short_bob"):
        z_drop = -0.14 if hair_style == "bob" else -0.06
        for side in (-1, 1):
            add_mesh_obj(f"{prefix}_bob_{side}", make_capsule_bm(0.115, 0.24 if hair_style == "bob" else 0.14, 14), mats["hair"], head,
                         loc=(side * 0.245, 0.0, z_drop + 0.08), rot=(0.05, side * -0.14, 0))
        add_mesh_obj(f"{prefix}_bob_back", make_capsule_bm(0.24, 0.22 if hair_style == "bob" else 0.12, 18), mats["hair"], head,
                     loc=(0, 0.14, z_drop + 0.08), scale=(1.12, 0.72, 1.0))
        add_mesh_obj(f"{prefix}_bang_s", make_uv_sphere_bm(0.16, 14, 10), mats["hair"], head, loc=(-0.09, -0.19, 0.19), scale=(1.2, 0.65, 0.68))
    elif hair_style == "ponytail":
        for side in (-1, 1):
            add_mesh_obj(f"{prefix}_pside_{side}", make_uv_sphere_bm(0.13, 12, 10), mats["hair"], head, loc=(side * 0.22, -0.04, 0.08))
        add_mesh_obj(f"{prefix}_ptail", make_capsule_bm(0.10, 0.26, 12), mats["hair"], head, loc=(0, 0.32, -0.08), rot=(-0.45, 0, 0))
    elif hair_style == "curly":
        for cx, cy, cz, cr in [(-0.18, -0.14, 0.22, 0.12), (0, -0.16, 0.27, 0.13), (0.18, -0.14, 0.22, 0.12),
                               (-0.22, 0.06, 0.18, 0.13), (0.22, 0.06, 0.18, 0.13), (0, 0.18, 0.24, 0.14),
                               (-0.14, 0.22, 0.10, 0.12), (0.14, 0.22, 0.10, 0.12)]:
            add_mesh_obj(f"{prefix}_cr_{cx}_{cz}", make_uv_sphere_bm(cr, 10, 8), mats["hair"], head, loc=(cx, cy, cz))
    else:  # short_part
        add_mesh_obj(f"{prefix}_part_l", make_uv_sphere_bm(0.18, 14, 10), mats["hair"], head, loc=(-0.10, -0.14, 0.21), scale=(1.15, 0.85, 0.65))
        add_mesh_obj(f"{prefix}_part_r", make_uv_sphere_bm(0.15, 14, 10), mats["hair"], head, loc=(0.14, -0.12, 0.20), scale=(1.0, 0.85, 0.65))

    # --- CHAPÉUS / TOUCAS ---
    hat = spec.get("hat")
    if hat == "baker_cap":
        # Touca bufante de padeira da Frau Hug!
        add_mesh_obj(f"{prefix}_cap_band", make_cone_bm(0.285, 0.295, 0.11, 20), mats["hat"], head, loc=(0, 0.01, 0.24), rot=(-0.15, 0, 0))
        for cx, cy, cz, cr in [(-0.15, 0.0, 0.36, 0.16), (0.15, 0.0, 0.36, 0.16), (0.0, -0.09, 0.39, 0.17),
                               (0.0, 0.12, 0.37, 0.16), (0.0, 0.02, 0.42, 0.17)]:
            add_mesh_obj(f"{prefix}_puff_{cx}_{cy}", make_uv_sphere_bm(cr, 14, 10), mats["hat"], head, loc=(cx, cy, cz))
    elif hat == "straw_hat":
        # Chapéu de palha largo da Frau Yilmaz!
        add_mesh_obj(f"{prefix}_hat_brim", make_cone_bm(0.54, 0.34, 0.09, 28), mats["hat"], head, loc=(0, 0.02, 0.24), rot=(-0.16, 0, 0.05))
        add_mesh_obj(f"{prefix}_hat_crown", make_uv_sphere_bm(0.27, 20, 14), mats["hat"], head, loc=(0, 0.02, 0.31), rot=(-0.16, 0, 0.05), scale=(1.0, 1.0, 0.72))
        add_mesh_obj(f"{prefix}_hat_band", make_cone_bm(0.282, 0.276, 0.06, 22), mats["hatBand"], head, loc=(0, 0.02, 0.285), rot=(-0.16, 0, 0.05))
    elif hat == "flat_cap":
        add_mesh_obj(f"{prefix}_fcap", make_uv_sphere_bm(0.32, 20, 14), mats["hat"], head, loc=(0, -0.02, 0.23), rot=(-0.12, 0, 0), scale=(1.04, 1.18, 0.46))
        add_mesh_obj(f"{prefix}_fvisor", make_cone_bm(0.25, 0.22, 0.03, 16), mats["dark"], head, loc=(0, -0.24, 0.18), rot=(0.2, 0, 0), scale=(1.0, 0.65, 1.0))

    return root


def frame_poses() -> list[dict]:
    """8 quadros por direção: 0..3 parado (respiração + piscada), 4..7 caminhada energética."""
    return [
        # 0..3: Idle (braços relaxados, respiração suave, piscada no quadro 2)
        {"bob": 0.000, "sway_x": 0.000, "breathe": 1.00, "arm_L": -0.06, "arm_R": -0.08, "elbow_L": -0.24, "elbow_R": -0.32, "head_nod": 0.00, "head_tilt": 0.02, "blink": False},
        {"bob": 0.018, "sway_x": 0.008, "breathe": 1.04, "arm_L": -0.10, "arm_R": -0.12, "elbow_L": -0.28, "elbow_R": -0.36, "head_nod": -0.03, "head_tilt": 0.04, "blink": False},
        {"bob": 0.006, "sway_x": 0.000, "breathe": 1.01, "arm_L": -0.05, "arm_R": -0.07, "elbow_L": -0.22, "elbow_R": -0.30, "head_nod": 0.02, "head_tilt": -0.02, "blink": True},
        {"bob": -0.008, "sway_x": -0.008, "breathe": 0.98, "arm_L": -0.03, "arm_R": -0.05, "elbow_L": -0.20, "elbow_R": -0.28, "head_nod": 0.03, "head_tilt": -0.04, "blink": False},
        # 4..7: Walk cycle (passo esquerdo, passagem, passo direito, passagem)
        {"bob": 0.000, "lean_x": 0.11, "torso_twist": 0.14, "hip_L": 0.58, "knee_L": -0.12, "hip_R": -0.52, "knee_R": -0.32,
         "arm_L": -0.55, "arm_R": 0.52, "elbow_L": -0.45, "elbow_R": -0.35, "head_nod": 0.04, "scarf": 0.18, "blink": False},
        {"bob": 0.075, "lean_x": 0.07, "torso_twist": 0.00, "hip_L": 0.10, "knee_L": -0.05, "hip_R": 0.25, "knee_R": -0.68,
         "arm_L": -0.08, "arm_R": 0.06, "elbow_L": -0.32, "elbow_R": -0.32, "head_nod": -0.04, "scarf": 0.08, "blink": False},
        {"bob": 0.000, "lean_x": 0.11, "torso_twist": -0.14, "hip_L": -0.52, "knee_L": -0.32, "hip_R": 0.58, "knee_R": -0.12,
         "arm_L": 0.52, "arm_R": -0.55, "elbow_L": -0.35, "elbow_R": -0.45, "head_nod": 0.04, "scarf": 0.18, "blink": False},
        {"bob": 0.075, "lean_x": 0.07, "torso_twist": 0.00, "hip_L": 0.25, "knee_L": -0.68, "hip_R": 0.10, "knee_R": -0.05,
         "arm_L": 0.06, "arm_R": -0.08, "elbow_L": -0.32, "elbow_R": -0.32, "head_nod": -0.04, "scarf": 0.08, "blink": False},
    ]


def setup_scene_lighting() -> tuple[bpy.types.Object, Vector, Vector]:
    """Configura cena Cycles ortográfica em 24° com sol quente (#FFD9A0) e sombra violeta (#5B5277)."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 10
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 1
    scene.cycles.diffuse_bounces = 1
    scene.cycles.glossy_bounces = 0
    scene.cycles.transparent_max_bounces = 1

    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.08

    # Mundo com céu azul-lavanda + chão quente para sombras tingidas (nunca pretas)
    world = bpy.data.worlds.new("DioramaWorld")
    scene.world = world
    world.use_nodes = True
    wn = world.node_tree.nodes
    wl = world.node_tree.links
    wn.clear()
    wout = wn.new("ShaderNodeOutputWorld")
    bg_sky = wn.new("ShaderNodeBackground")
    bg_sky.inputs["Color"].default_value = hex_to_linear("#9EA8CC")
    bg_sky.inputs["Strength"].default_value = 0.95
    bg_ground = wn.new("ShaderNodeBackground")
    bg_ground.inputs["Color"].default_value = hex_to_linear("#B08368")
    bg_ground.inputs["Strength"].default_value = 0.72
    mix_sh = wn.new("ShaderNodeMixShader")
    geom = wn.new("ShaderNodeNewGeometry")
    sep = wn.new("ShaderNodeSeparateXYZ")
    ramp = wn.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.42
    ramp.color_ramp.elements[1].position = 0.58
    wl.new(geom.outputs["Incoming"], sep.inputs["Vector"])
    wl.new(sep.outputs["Z"], ramp.inputs["Fac"])
    wl.new(ramp.outputs["Color"], mix_sh.inputs["Fac"])
    wl.new(bg_sky.outputs["Background"], mix_sh.inputs[1])
    wl.new(bg_ground.outputs["Background"], mix_sh.inputs[2])
    wl.new(mix_sh.outputs["Shader"], wout.inputs["Surface"])

    # Sol dourado de 3/4 (Art Bible §4: #FFD9A0)
    sun_data = bpy.data.lights.new("SunKey", type="SUN")
    sun_data.energy = 3.1
    sun_data.color = hex_to_linear("#FFE0AC")[:3]
    sun_data.angle = math.radians(14.0)
    sun = bpy.data.objects.new("SunKey", sun_data)
    bpy.context.collection.objects.link(sun)
    sun.rotation_euler = Euler((math.radians(52), math.radians(-18), math.radians(-38)), "XYZ")

    # Contraluz suave quente para destacar silhueta nas costas
    rim_data = bpy.data.lights.new("WarmRim", type="SUN")
    rim_data.energy = 0.72
    rim_data.color = hex_to_linear("#FFD29B")[:3]
    rim_data.angle = math.radians(24.0)
    rim = bpy.data.objects.new("WarmRim", rim_data)
    bpy.context.collection.objects.link(rim)
    rim.rotation_euler = Euler((math.radians(64), 0.0, math.radians(150)), "XYZ")

    # Câmera ortográfica olhando para +Y com inclinação de 24°
    pitch = math.radians(CAM_PITCH_DEG)
    cam_data = bpy.data.cameras.new("SpriteCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = COLS * CELL_WORLD
    cam_data.clip_start = 0.1
    cam_data.clip_end = 200.0
    cam = bpy.data.objects.new("SpriteCam", cam_data)
    bpy.context.collection.objects.link(cam)
    scene.camera = cam

    # Eixo da câmera: olha de -Y para +Y com leve inclinação para baixo (-Z)
    # Em Blender: rotação X = 90° - pitch faz a câmera olhar para +Y inclinando pitch° para baixo.
    cam.rotation_euler = Euler((math.pi / 2.0 - pitch, 0.0, 0.0), "XYZ")
    cam_mat = cam.rotation_euler.to_matrix()
    cam_right = cam_mat @ Vector((1, 0, 0))
    cam_up = cam_mat @ Vector((0, 1, 0))
    cam_back = cam_mat @ Vector((0, 0, 1))

    # Posição da câmera olhando para a origem (centro da grade 8x8)
    cam.location = cam_back * 45.0
    return cam, cam_right, cam_up


def add_ink_outline_and_finish(raw_png: Path, out_webp: Path) -> dict:
    """Adiciona contorno a tinta sépia (#2C1D18) por célula e reduz 2x -> 1x com Lanczos."""
    src = Image.open(raw_png).convert("RGBA")
    arr = np.array(src, dtype=np.float32)

    # Máscara alfa e dilatação circular de ~3 px em 2x (= 1.5 px nítidos em 1x)
    alpha = arr[:, :, 3]
    alpha_img = Image.fromarray(alpha.astype(np.uint8), mode="L")
    dilated = alpha_img.filter(ImageFilter.MaxFilter(5))
    dilated_soft = dilated.filter(ImageFilter.GaussianBlur(radius=0.8))
    outline_a = np.clip(np.array(dilated_soft, dtype=np.float32) / 255.0, 0.0, 1.0)

    # Cor de contorno: tinta marrom-sépia quente (nunca preto puro, Art Bible §3)
    ink_rgb = np.array([44.0, 29.0, 24.0], dtype=np.float32)

    fg_a = np.clip(alpha / 255.0, 0.0, 1.0)
    # Leve reforço de contraste e saturação para ficar vívido como sprite HD-2D
    fg_rgb = arr[:, :, :3]
    luma = 0.299 * fg_rgb[:, :, 0] + 0.587 * fg_rgb[:, :, 1] + 0.114 * fg_rgb[:, :, 2]
    fg_rgb = np.clip(luma[:, :, None] + (fg_rgb - luma[:, :, None]) * 1.12, 0.0, 255.0)

    # Compõe frente sobre contorno sépia
    out_a = fg_a + outline_a * (1.0 - fg_a)
    safe_a = np.where(out_a > 1e-4, out_a, 1.0)
    out_rgb = (fg_rgb * fg_a[:, :, None] + ink_rgb[None, None, :] * (outline_a * (1.0 - fg_a))[:, :, None]) / safe_a[:, :, None]

    # Zera RGB onde alfa é nulo para evitar franja escura na filtragem bilinear WebGL
    final = np.zeros_like(arr, dtype=np.uint8)
    final[:, :, :3] = np.clip(out_rgb, 0, 255).astype(np.uint8)
    final[:, :, 3] = np.clip(out_a * 255.0, 0, 255).astype(np.uint8)

    hi_img = Image.fromarray(final, mode="RGBA")
    # Reduz cada célula isoladamente para zero vazamento entre células vizinhas
    target = Image.new("RGBA", (COLS * CELL_PX, ROWS * CELL_PX), (0, 0, 0, 0))
    hi_cell = RENDER_CELL_PX
    for r in range(ROWS):
        for c in range(COLS):
            crop = hi_img.crop((c * hi_cell, r * hi_cell, (c + 1) * hi_cell, (r + 1) * hi_cell))
            down = crop.resize((CELL_PX, CELL_PX), Image.Resampling.LANCZOS)
            target.paste(down, (c * CELL_PX, r * CELL_PX))

    out_webp.parent.mkdir(parents=True, exist_ok=True)
    target.save(out_webp, format="WEBP", quality=92, method=6)
    data = out_webp.read_bytes()
    return {
        "file": out_webp.name,
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "width": target.width,
        "height": target.height,
        "cols": COLS,
        "rows": ROWS,
        "cellPx": CELL_PX,
        "directions": DIR_NAMES,
        "idleFrames": [0, 1, 2, 3],
        "walkFrames": [4, 5, 6, 7],
    }


def render_character(spec: dict, out_dir: Path, tmp_dir: Path) -> dict:
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _, cam_right, cam_up = setup_scene_lighting()

    # Gera texturas de rosto (aberto e piscando)
    face_open = tmp_dir / f"{spec['id']}_face_open.png"
    face_blink = tmp_dir / f"{spec['id']}_face_blink.png"
    generate_face_texture(spec, False, face_open)
    generate_face_texture(spec, True, face_blink)

    # Materiais compartilhados entre as 64 células do mesmo personagem
    mats = {
        "skin": make_painterly_material("skin", spec["skin"], 0.82),
        "hair": make_painterly_material("hair", spec["hair"], 0.85),
        "top": make_painterly_material("top", spec["top"], 0.88),
        "outer": make_painterly_material("outer", spec["outer"], 0.88),
        "bottom": make_painterly_material("bottom", spec["bottom"], 0.88),
        "shoes": make_painterly_material("shoes", spec["shoes"], 0.80),
        "hat": make_painterly_material("hat", spec.get("hatColor", spec["outer"]), 0.88),
        "hatBand": make_painterly_material("hatBand", spec.get("hatBand", "#4E6B4F"), 0.88),
        "accent": make_painterly_material("accent", "#E2B36B", 0.84),
        "dark": make_painterly_material("dark", "#3D312C", 0.78),
        "gold": make_painterly_material("gold", "#E8BE54", 0.55),
        "cream": make_painterly_material("cream", "#F4EAD3", 0.88),
        "pretzel": make_painterly_material("pretzel", "#C67A34", 0.72),
        "straw": make_painterly_material("straw", "#D6A85C", 0.90),
        "berry": make_painterly_material("berry", "#D93B32", 0.68),
    }
    mat_face_open = make_painterly_material("face_open", spec["skin"], 0.80, face_open)
    mat_face_blink = make_painterly_material("face_blink", spec["skin"], 0.80, face_blink)

    poses = frame_poses()
    # Centro visual do personagem no espaço da célula: pés em -0.78 m abaixo do centro da célula
    # (o personagem tem ~1.72 m de altura; cabe confortavelmente em CELL_WORLD=4.2 mas escala para ocupar ~78% da altura da célula!)
    # Ajusta ortho_scale para o boneco ocupar ~82% da altura da célula (ótima resolução em 128px!)
    cell_view = 2.12
    cam = bpy.context.scene.camera
    cam.data.ortho_scale = COLS * cell_view

    # Espaça colunas/linhas exatamente por cell_view no plano da câmera
    for r in range(ROWS):
        yaw = r * (math.tau / ROWS)
        gy = ((ROWS - 1) / 2.0 - r) * cell_view
        for c in range(COLS):
            gx = (c - (COLS - 1) / 2.0) * cell_view
            # Pés alinhados a -0.82m do centro da célula -> âncora consistente no chão
            pos = cam_right * gx + cam_up * (gy - 0.84)
            pose = poses[c]
            fmat = mat_face_blink if pose.get("blink") else mat_face_open
            build_character_instance(spec, mats, fmat, pose, yaw, pos, f"c{c}_r{r}")

    scene = bpy.context.scene
    scene.render.resolution_x = COLS * RENDER_CELL_PX
    scene.render.resolution_y = ROWS * RENDER_CELL_PX
    raw_png = tmp_dir / f"{spec['id']}_raw.png"
    scene.render.filepath = str(raw_png)
    bpy.ops.render.render(write_still=True)

    out_webp = out_dir / f"{spec['id']}.webp"
    meta = add_ink_outline_and_finish(raw_png, out_webp)
    meta["id"] = spec["id"]
    meta["name"] = spec["name"]
    meta["renderSec"] = round(time.time() - t0, 2)
    print(f"[sprite] {spec['id']:14s} -> {out_webp.name} ({meta['bytes'] // 1024} KB) em {meta['renderSec']}s")
    return meta


def parse_args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser(description="Renderiza folhas de sprites 8 direções (Protótipo B)")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT_DIR, help="Diretório de saída dos WebP")
    parser.add_argument("--spec", type=Path, default=None, help="JSON opcional de elenco para outra cidade")
    parser.add_argument("--only", type=str, default="", help="Lista separada por vírgula de IDs para renderizar")
    return parser.parse_args(argv)


def main() -> None:
    args = parse_args()
    cast = json.loads(args.spec.read_text(encoding="utf-8")) if args.spec else DEFAULT_CAST
    only = {x.strip() for x in args.only.split(",") if x.strip()}
    if only:
        cast = [c for c in cast if c["id"] in only]

    args.out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="sprites_b_") as tmp:
        tmp_dir = Path(tmp)
        results = [render_character(spec, args.out, tmp_dir) for spec in cast]

    summary_path = args.out / "sprites-index.json"
    # Preserva entradas anteriores quando usa --only
    existing = {}
    if summary_path.exists():
        try:
            for item in json.loads(summary_path.read_text(encoding="utf-8")).get("sprites", []):
                existing[item["id"]] = item
        except Exception:
            pass
    for item in results:
        existing[item["id"]] = item

    ordered = sorted(existing.values(), key=lambda x: x["id"])
    summary_path.write_text(json.dumps({
        "version": 1,
        "cameraPitchDeg": CAM_PITCH_DEG,
        "cellPx": CELL_PX,
        "cols": COLS,
        "rows": ROWS,
        "directions": DIR_NAMES,
        "sprites": ordered,
    }, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"[ok] {len(results)} folha(s) renderizada(s). Índice em {summary_path}")


if __name__ == "__main__":
    main()
