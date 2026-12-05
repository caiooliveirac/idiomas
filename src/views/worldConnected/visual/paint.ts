import * as T from 'three'
import type { Point } from '../../../lib/world/region'

export type Color = string | T.Color
type XYZ = readonly [number, number, number]
export type Part = { shape: T.BufferGeometry; at: XYZ; size: XYZ; color: Color; rotation?: XYZ; ao?: number }
export type Model = { body: Part[]; detail: Part[] }

const cylinder = (top: number, sides: number) => new T.CylinderGeometry(top, 1, 1, sides).toNonIndexed()
export const shapes = {
  box: new T.BoxGeometry(1, 1, 1).toNonIndexed(),
  round: cylinder(1, 12),
  octagon: cylinder(1, 8),
  taper: cylinder(0.68, 8),
  pole: cylinder(0.78, 6),
  cone: cylinder(0, 8),
  leaf: new T.IcosahedronGeometry(1, 1),
  rock: new T.IcosahedronGeometry(1, 0),
  ball: new T.SphereGeometry(1, 8, 6).toNonIndexed(),
}

export const model = (): Model => ({ body: [], detail: [] })
export function box(out: Part[], at: XYZ, size: XYZ, color: Color, rotation?: XYZ, ao?: number) {
  out.push({ shape: shapes.box, at, size, color, rotation, ao })
}
export function round(out: Part[], at: XYZ, size: XYZ, color: Color, shape = shapes.round, ao?: number) {
  out.push({ shape, at, size, color, ao })
}
export function beam(out: Part[], a: XYZ, b: XYZ, width: number, depth: number, color: Color) {
  const axis = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  const length = axis.length()
  const pose = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()))
  box(out, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [width, length, depth], color,
    [pose.x, pose.y, pose.z])
}

export function face(out: Part[], vertices: XYZ[], color: Color, ao = 1) {
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(vertices.flat(), 3))
  shape.setAttribute('uv', new T.Float32BufferAttribute(vertices.flatMap(([x, y, z]) => [x + z, y + z * 0.34]), 2))
  shape.computeVertexNormals()
  out.push({ shape, at: [0, 0, 0], size: [1, 1, 1], color, ao })
}

export function geometry(parts: readonly Part[], transform = new T.Matrix4()) {
  const positions: number[] = [], normals: number[] = [], colors: number[] = [], uvs: number[] = []
  const pos = new T.Vector3(), normal = new T.Vector3(), pose = new T.Quaternion(), angle = new T.Euler()
  const matrix = new T.Matrix4(), normalMatrix = new T.Matrix3(), origin = new T.Vector3(), scale = new T.Vector3()
  const color = new T.Color()
  for (const part of parts) {
    const p = part.shape.getAttribute('position'), n = part.shape.getAttribute('normal'), uv = part.shape.getAttribute('uv')
    angle.set(...(part.rotation || [0, 0, 0]))
    matrix.compose(origin.set(...part.at), pose.setFromEuler(angle), scale.set(...part.size)).premultiply(transform)
    normalMatrix.getNormalMatrix(matrix)
    color.set(part.color)
    const ao = part.ao ?? 1
    for (let i = 0; i < p.count; i++) {
      pos.fromBufferAttribute(p, i).applyMatrix4(matrix)
      normal.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix)
      const shade = ao * (0.96 + 0.04 * Math.min(1, Math.max(0, p.getY(i) + 0.5)))
      positions.push(pos.x, pos.y, pos.z)
      normals.push(normal.x, normal.y, normal.z)
      colors.push(color.r * shade, color.g * shade, color.b * shade)
      uvs.push(uv.getX(i), uv.getY(i))
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  return g
}

export function placement(at: Point, y: number, yaw = 0, scale = 1) {
  return new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(scale, scale, scale)).setPosition(at.x, y, at.z)
}

const cellKey = (p: Point) => `${Math.floor((p.x + 10) / 20)}:${Math.floor((p.z + 10) / 20)}`

// Uma malha por material e nível de detalhe por célula. Objetos repetidos compartilham geometria de instância.
export class PaintCells {
  private readonly cells = new Map<string, { at: Point; body: T.BufferGeometry[]; detail: T.BufferGeometry[] }>()
  private readonly details: { at: Point; object: T.Object3D }[] = []
  private readonly castMeshes: { at: Point; object: T.Mesh }[] = []

  add(at: Point, matrix: T.Matrix4, piece: Model) {
    const key = cellKey(at)
    if (!this.cells.has(key)) {
      const [x, z] = key.split(':').map(Number)
      this.cells.set(key, { at: { x: x * 20, z: z * 20 }, body: [], detail: [] })
    }
    const cell = this.cells.get(key)!
    const body = piece.body.length ? geometry(piece.body, matrix) : undefined
    if (body) cell.body.push(body)
    if (piece.detail.length) cell.detail.push(geometry(piece.detail, matrix))
    return body
  }

  finish(scene: T.Scene, material: T.Material) {
    for (const { at, body, detail } of this.cells.values()) {
      if (body.length) {
        const mesh = this.mesh(body, material)
        this.castMeshes.push({ at, object: mesh })
        scene.add(mesh)
      }
      if (detail.length) {
        const mesh = this.mesh(detail, material)
        this.details.push({ at, object: mesh })
        scene.add(mesh)
      }
    }
    this.cells.clear()
  }

  private mesh(pieces: T.BufferGeometry[], material: T.Material) {
    const combined = new T.BufferGeometry()
    for (const name of ['position', 'normal', 'color', 'uv']) {
      const first = pieces[0].getAttribute(name)
      const array = new Float32Array(pieces.reduce((sum, g) => sum + g.getAttribute(name).array.length, 0))
      let offset = 0
      for (const piece of pieces) {
        const attr = piece.getAttribute(name)
        array.set(attr.array, offset)
        offset += attr.array.length
      }
      combined.setAttribute(name, new T.BufferAttribute(array, first.itemSize))
    }
    for (const g of pieces) g.dispose()
    combined.computeBoundingSphere()
    const mesh = new T.Mesh(combined, material)
    mesh.receiveShadow = true
    return mesh
  }

  lod(at: Point, high: boolean, reduced: boolean, dense = false) {
    // Praças com mais peças mantêm as silhuetas e concentram frisos no entorno do avatar.
    const detailRange = high ? 32 : reduced ? 13 : dense ? 16 : 20
    for (const item of this.details) item.object.visible = Math.hypot(item.at.x - at.x, item.at.z - at.z) < detailRange
    for (const item of this.castMeshes) item.object.castShadow = Math.hypot(item.at.x - at.x, item.at.z - at.z) < 25
  }
}

export function pickBox(width: number, height: number, depth: number, at: Point, y: number, yaw = 0) {
  const mesh = new T.Mesh(new T.BoxGeometry(width, height, depth), new T.MeshBasicMaterial({ visible: false }))
  mesh.position.set(at.x, y + height / 2, at.z)
  mesh.rotation.y = yaw
  return mesh
}

// Folha compartilhada com zonas de desgaste/AO pintadas em R. As cores de cada família vêm dos vértices.
export function trimSheet() {
  const size = 64, data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const grain = Math.sin(x * 1.8 + Math.sin(y * 0.29) * 2) * Math.cos(y * 0.86 + x * 0.15)
    const edge = Math.min(x, y, size - x - 1, size - y - 1) / size
    const i = 4 * (y * size + x)
    data[i] = 202 + 46 * Math.min(1, edge * 13) + 6 * grain
    data[i + 1] = 209 + 13 * Math.sin(y * 0.26 + Math.sin(x * 0.26) * 1.5) + grain * 10
    data[i + 2] = 0
    data[i + 3] = 255
  }
  const sheet = new T.DataTexture(data, size, size)
  sheet.wrapS = sheet.wrapT = T.RepeatWrapping
  sheet.generateMipmaps = true
  sheet.magFilter = T.LinearFilter
  sheet.minFilter = T.LinearMipmapLinearFilter
  sheet.needsUpdate = true
  return sheet
}

export function paintedMaterial(grain?: T.Texture, normal?: T.Texture) {
  const trim = trimSheet()
  const high = new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.9, map: trim, normalMap: normal || null, normalScale: new T.Vector2(0.16, 0.16),
  })
  const light = new T.MeshLambertMaterial({ vertexColors: true, map: trim })
  const paint: T.Material['onBeforeCompile'] = shader => {
    shader.uniforms.painterGrain = { value: grain || trim }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform sampler2D painterGrain;')
      .replace('#include <map_fragment>', `
        vec2 trimUv = vMapUv;
        vec2 brushUv = vec2(trimUv.x * 1.8 + trimUv.y * 0.23, trimUv.y * 2.6);
        float edgeAo = texture2D(map, trimUv).r;
        float brush = texture2D(painterGrain, brushUv).g;
        diffuseColor.rgb *= edgeAo * mix(0.92, 1.10, brush);
      `)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= mix(0.86, 1.07, texture2D(map, vMapUv).g);')
  }
  // RegionResources encontra também o mapa opcional, usado apenas pelo shader.
  for (const material of [light, high]) {
    material.onBeforeCompile = paint
    Object.assign(material, { painterGrain: grain })
  }
  return { light, high }
}
