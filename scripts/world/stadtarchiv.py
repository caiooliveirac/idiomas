"""Gera a casa original CC0. Na raiz: blender -b --python scripts/world/stadtarchiv.py."""
from math import atan2, cos, sin
from random import Random
from subprocess import run
from tempfile import TemporaryDirectory

import bpy

W, D, EAVE, RISE = 8, 7, 9.3, 3.65
CREAM = 'd9b686'
OAK = '63372b'
END = '814b34'
STONE = 'a39583'
TEAL = '44645b'
GLASS = '36515d'
rng = Random(105)
vertices, faces, colors = [], [], []


def surface(points, hex_color, shade=1):
    first = len(vertices)
    vertices.extend((x, -z, y) for x, y, z in points)
    faces.append(tuple(range(first, len(vertices))))
    # glTF guarda COLOR_0 em espaço linear; a paleta acima é sRGB.
    srgb = [int(hex_color[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    colors.append(tuple(min(1, ((c + .055) / 1.055) ** 2.4 * shade)
                        for c in srgb) + (1,))


def box(x, y, z, w, h, d, color, angle=0, *, back=True):
    points = [(x + a * cos(angle) - b * sin(angle),
               y + a * sin(angle) + b * cos(angle), z + c)
              for c in (-d / 2, d / 2)
              for a, b in [(-w / 2, -h / 2), (w / 2, -h / 2),
                           (w / 2, h / 2), (-w / 2, h / 2)]]
    if back:
        surface([points[i] for i in (3, 2, 1, 0)], color, .86)
    for indices, shade in [((4, 5, 6, 7), 1),
                           ((0, 1, 5, 4), .72), ((2, 3, 7, 6), 1.09),
                           ((1, 2, 6, 5), .9), ((3, 0, 4, 7), .9)]:
        surface([points[i] for i in indices], color, shade)


def facing_panel(x, y, z, w, h, color):
    surface([(x - w / 2, y - h / 2, z), (x + w / 2, y - h / 2, z),
             (x + w / 2, y + h / 2, z), (x - w / 2, y + h / 2, z)], color)


def beam(a, b, z, width=.17, depth=.19, color=OAK, *, back=False):
    dx, dy = b[0] - a[0], b[1] - a[1]
    box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z,
        (dx ** 2 + dy ** 2) ** .5, width, depth, color, atan2(dy, dx), back=back)


def opening(x, bottom, w, h, z, door=False, shutters=True):
    # O reboco ao redor deixa o vão livre. Vidros e folha ficam atrás do plano.
    middle = bottom + h / 2
    trim = .13 if door else .085
    color = OAK if door else 'c2a478'
    facing_panel(x, middle, z - .21, w, h, OAK if door else GLASS)
    for side in (-1, 1):
        jamb = x + side * (w + trim) / 2
        box(jamb, middle, z - .07, trim, h, .32, color)
        if shutters and not door:
            shutter = x + side * (w / 2 + .25)
            box(shutter, middle, z + .035, .27, h * .92, .09, TEAL)
            for t in (-.065, .065):
                facing_panel(shutter + t, middle, z + .086, .015, h * .88, '334c44')
    for y in (bottom, bottom + h):
        box(x, y, z - .04, w + 2 * trim, trim, .40, color)
    if door:
        for i in (-1, 1):
            box(x + i * w / 4, middle - .25, z - .18, w * .34, h * .61, .06, END)
        box(x + w * .29, bottom + 1.05, z - .124, .15, .075, .05, 'c89555')
        box(x, bottom + h - .38, z - .14, w * .83, .31, .09, GLASS)
    else:
        box(x, middle, z - .155, .065, h, .055, color)
        box(x, middle + .09, z - .155, w, .065, .055, color)
        box(x, bottom - .09, z + .035, w + .33, .115, .44, STONE)


def wall(y0, y1, z, left, right, openings, color=CREAM):
    # Cada pavimento usa faixas de alvenaria entre vãos de mesma altura.
    bottom, h = openings[0][1], openings[0][3]

    def panel(a, b, low, high):
        if b > a and high > low:
            surface([(a, low, z), (b, low, z), (b, high, z), (a, high, z)], color)

    panel(left, right, y0, bottom)
    panel(left, right, bottom + h, y1)
    cursor = left
    for x, _, w, _, door in openings:
        panel(cursor, x - w / 2, bottom, bottom + h)
        opening(x, bottom, w, h, z, door)
        cursor = x + w / 2
    panel(cursor, right, bottom, bottom + h)


# Base de pedra, entrada e dois pavimentos de enxaimel em balanço.
box(0, .19, 0, W - .52, .38, D - .56, STONE)
box(0, .14, 3.18, 1.86, .28, .57, 'b4a38e')
for course in range(2):
    y = .58 + course * .30
    for side in (-1, 1):
        for i in range(5):
            x = side * (1.03 + i * .53 + .12 * (course % 2))
            box(x, y, 3.22, .49, .24, .065, STONE, rng.uniform(-.02, .02))
for side in (-1, 1):
    box(side * 2.355, .75, 3.14, 2.77, .74, .16, 'ad9a81')
# A porta atravessa o embasamento e ganha um único vão contínuo.
wall(.38, 3.1, 3.224, -.97, .97, [(0, .38, 1.55, 2.43, True)], 'bcaa91')
for side in (-1, 1):
    lo, hi = sorted((side * .97, side * 3.74))
    wall(1.12, 3.1, 3.22, lo, hi, [(side * 2.37, 1.36, 1.3, 1.28, False)], 'c9ab83')
    box(side * 3.68, 1.74, 3.23, .15, 2.72, .17, OAK)

for floor in (1, 2):
    y = 3.1 * floor
    edge = 3.83 if floor == 1 else 4
    z = 3.35 if floor == 1 else 3.5
    box(0, y + .02, 0, 2 * edge, .22, 2 * z, OAK)
    windows = [(x, y + 1.23, 1.02, 1.27, False) for x in (-2.45, 0, 2.45)]
    wall(y, y + 3.1, z, -edge, edge, windows)
    for dy in (.08, 1.05, 2.66, 3.01):
        beam((-edge, y + dy), (edge, y + dy), z, .18 if dy == .08 else .12, .23)
    for x in (-edge + .09, -1.23, 1.23, edge - .09):
        beam((x, y), (x, y + 3.1), z, .19)
        box(x, y - .17, z - .07, .28, .36, .29, END)
    for x in (-2.45, 0, 2.45):
        beam((x - .78, y + .17), (x, y + .94), z, .125)
        beam((x, y + .94), (x + .78, y + .17), z, .125)

for x in (-.75, .75):
    box(x, 3.64, 3.53, .20, .30, .40, OAK)

# Fachadas laterais e traseira compartilham os mesmos módulos e paleta.
def rotate_parts(start, side):
    for i in range(start, len(vertices)):
        x, y, z = vertices[i]
        vertices[i] = (side * -y, side * x, z)


for side in (-1, 1):
    start = len(vertices)
    for floor in range(3):
        y = floor * 3.1
        d = (3.22, 3.35, 3.5)[floor]
        z = (3.74, 3.83, 4)[floor]
        wall(y, y + 3.1, z, -d, d, [(x, y + 1.18, 1.06, 1.30, False)
                                    for x in (-1.75, 1.75)], 'd0ad82')
        for dy in (.13, 1.02, 2.61, 2.99):
            beam((-d, y + dy), (d, y + dy), z, .16)
        for x in (-d + .08, 0, d - .08):
            beam((x, y), (x, y + 3.1), z)
        for x in (-1.75, 1.75):
            beam((x - 1.03, y + .22), (x, y + .95), z, .14)
            beam((x, y + .95), (x + 1.03, y + .22), z, .14)
    rotate_parts(start, side)

for floor in range(3):
    width, depth = [(3.74, 3.22), (3.83, 3.35), (4, 3.5)][floor]
    y = 3.1 * floor
    box(0, y + 1.55, -depth + .07, width * 2, 3.1, .14, CREAM)
    box(0, y + .115, -depth, width * 2, .23, .23, OAK)
    for x in (-width + .12, -1.35, 1.35, width - .12):
        box(x, y + 1.55, -depth, .2, 3.1, .2, OAK)

# Frontão, tesoura do telhado, beirais e fiadas de telha cerâmica.
for z in (-3.5, 3.5):
    points = [(-4, EAVE, z), (4, EAVE, z), (0, EAVE + RISE, z)]
    surface(points if z > 0 else points[::-1], 'd6b083')
    beam((-4, EAVE + .03), (4, EAVE + .03), z, .23)
    beam((0, EAVE), (0, EAVE + RISE), z, .20)
    for side in (-1, 1):
        beam((side * 3.96, EAVE), (0, EAVE + RISE), z, .21)
        beam((side * 2.98, EAVE + .14), (side * .075, EAVE + 2.68), z - .013, .17)
        beam((side * 1.9, EAVE), (side * 1.9, EAVE + 1.74), z, .16)
box(0, EAVE + 1.15, 3.57, .91, 1.54, .16, OAK)
box(0, EAVE + 1.15, 3.675, .67, 1.26, .06, GLASS)
box(0, EAVE + 1.15, 3.73, .065, 1.29, .065, 'b49971')
box(0, EAVE + 1.10, 3.73, .71, .065, .065, 'b49971')
box(0, EAVE + .36, 3.69, 1.10, .14, .37, STONE)


def roof_point(side, x, z, lift=0):
    return side * x, EAVE + RISE * (1 - x / 4) + lift, z


for side in (-1, 1):
    for z in (-3.80, 3.80):
        beam((0, EAVE + RISE + .045), (side * 4.29, EAVE - .235), z, .25, .19, END, back=True)
    box(side * 4.23, EAVE - .185, 0, .21, .23, 7.68, OAK)
    for z in (-3.27, -2.18, -1.09, 0, 1.09, 2.18, 3.27):
        box(side * 4.01, EAVE - .255, z, .37, .18, .15, END)
    for row in range(13):
        inner, outer = row * .33, (row + 1) * .33
        breaks = [-3.90] + [i * .49 + (.245 if row % 2 else 0)
                            for i in range(-7, 8)] + [3.90]
        for a, b in zip(breaks, breaks[1:]):
            color = rng.choice(('985036', 'a2543d', 'a85a40', '8c4431', '984830'))
            points = [roof_point(side, inner, a, .013), roof_point(side, outer, a, .047),
                      roof_point(side, outer, b - .012, .047), roof_point(side, inner, b - .012, .013)]
            surface(points if side < 0 else points[::-1], color)
        # A aresta inferior da fiada é contínua. As juntas aparecem na face superior.
        lip = [roof_point(side, outer, -3.90, .047), roof_point(side, outer, -3.90),
               roof_point(side, outer, 3.90), roof_point(side, outer, 3.90, .047)]
        surface(lip if side < 0 else lip[::-1], '743927')
    skirt = [roof_point(side, 0, -3.90), roof_point(side, 4.29, -3.90),
             roof_point(side, 4.29, 3.90), roof_point(side, 0, 3.90)]
    surface(skirt if side < 0 else skirt[::-1], '743927')
for i in range(13):
    box(0, EAVE + RISE + .09, (i - 6) * .60, .32, .135, .599, '924630')

bpy.ops.wm.read_factory_settings(use_empty=True)
mesh = bpy.data.meshes.new('Enxaimel')
mesh.from_pydata(vertices, [], faces)
mesh.update()
palette = mesh.color_attributes.new(name='Palette', type='BYTE_COLOR', domain='CORNER')
for polygon, color in zip(mesh.polygons, colors):
    for loop in polygon.loop_indices:
        palette.data[loop].color = color
material = bpy.data.materials.new('Madeira, reboco, pedra e vidro')
material.use_nodes = True
bsdf = material.node_tree.nodes.get('Principled BSDF')
bsdf.inputs['Roughness'].default_value = .83
color_node = material.node_tree.nodes.new('ShaderNodeVertexColor')
color_node.layer_name = palette.name
material.node_tree.links.new(color_node.outputs['Color'], bsdf.inputs['Base Color'])
mesh.materials.append(material)
house = bpy.data.objects.new('Stadtarchiv', mesh)
bpy.context.collection.objects.link(house)
bpy.context.view_layer.objects.active = house
house.select_set(True)
with TemporaryDirectory() as tmp:
    raw = f'{tmp}/stadtarchiv.glb'
    bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', use_selection=True)
    run(['npm', 'exec', '--yes', '--package=gltfpack@1.3.0', '--', 'gltfpack',
         '-i', raw, '-o', 'public/world/kit/stadtarchiv.glb', '-cc', '-ce', 'ext', '-kn'],
        check=True)
