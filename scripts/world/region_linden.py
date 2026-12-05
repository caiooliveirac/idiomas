"""Lindeira pintada original do projeto Idiomas, CC0-1.0. Blender 4+, metros."""
import math
import sys

import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
parts = []


def paint(obj, hex_color):
    rgb = [int(hex_color[i:i+2], 16) / 255 for i in (0, 2, 4)]
    color = tuple(v / 12.92 if v < 0.04045 else ((v + 0.055) / 1.055) ** 2.4
                  for v in rgb)
    layer = obj.data.color_attributes.new(name="Paint", type="FLOAT_COLOR", domain="POINT")
    for i, (vertex, value) in enumerate(zip(obj.data.vertices, layer.data)):
        # Pinceladas orientadas pelo ramo; luz difusa já assada no interior da copa.
        light = 0.92 + 0.10 * math.sin(vertex.co.y * 1.7 + i * 0.91)
        value.color = (*(max(0.0, min(1.0, c * light)) for c in color), 1.0)
    obj.data.color_attributes.active_color = layer
    obj.select_set(False)
    parts.append(obj)


def bough(x, y, z, radius, length, lean):
    bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=radius, radius2=radius * 0.55,
                                   depth=length, location=(x, y, z), rotation=lean)
    paint(bpy.context.object, "6e583c")


bough(0, 0, 1.63, 0.24, 3.3, (0.07, -0.06, 0))
bough(-0.33, -0.05, 2.55, 0.13, 1.70, (0.17, -0.47, 0))
bough(0.35, 0.08, 2.69, 0.12, 1.58, (-0.22, 0.45, 0))

crowns = [
    (0, 0, 3.20, 1.21, "536944"),
    (-0.73, 0.12, 3.58, 0.94, "687f46"),
    (0.72, 0.17, 3.74, 0.94, "7b914e"),
    (0.05, -0.29, 4.25, 1.07, "8b9b57"),
    (0.20, -0.66, 3.44, 0.82, "7c9050"),
    (0.03, 0.74, 3.59, 0.87, "617d45"),
    (-0.49, -0.42, 4.04, 0.83, "9ba65f"),
    (0.60, 0.33, 4.20, 0.73, "82974f"),
    (-0.94, 0.18, 3.06, 0.54, "63814b"),
    (0.78, -0.52, 3.39, 0.60, "739450"),
]
for i, (x, y, z, size, color) in enumerate(crowns):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=(x, y, z))
    obj = bpy.context.object
    for j, vertex in enumerate(obj.data.vertices):
        vertex.co *= 1 + 0.13 * math.sin(j * 2.19 + i * 1.41)
        vertex.co.x *= size
        vertex.co.y *= size * 0.96
        vertex.co.z *= size * 0.86
    paint(obj, color)

bpy.ops.object.select_all(action="DESELECT")
for part in parts:
    part.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
bpy.context.object.name = "Winterlinde"
pigment = bpy.data.materials.new("Linden pigment")
pigment.use_nodes = True
nodes = pigment.node_tree.nodes
color = nodes.new("ShaderNodeVertexColor")
color.layer_name = "Paint"
pigment.node_tree.links.new(color.outputs["Color"], nodes.get("Principled BSDF").inputs["Base Color"])
bpy.context.object.data.materials.append(pigment)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format="GLB", use_selection=True)
