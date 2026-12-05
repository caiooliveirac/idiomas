import * as T from 'three'
import { heightAt, type Point, type RegionDef } from '../../../lib/world/region'
import { groundPigment } from './groundPigment'

const smooth = T.MathUtils.smoothstep
export function landscapeHeight(region: RegionDef, x: number, z: number) {
  const { width, depth } = region.size
  const edge = Math.max(Math.abs(x) - width / 2, Math.abs(z) - depth / 2)
  const base = heightAt(region, { x, z })
  if (edge <= 0) return base
  const rolling = 2.0 + 4.6 * Math.cos(x * 0.086 - 0.2) * Math.sin(z * 0.088 - 0.61)
    + 3 * Math.sin(x * 0.039 + z * 0.074 + 1)
  const hill = region.terrain.splat?.light === 'ground/schlossberg'
    ? smooth(x, width/2, width/2 + 35) * (11 + 2.5 * Math.cos(z*.05)) : 0
  return base + rolling * smooth(edge, 0, 14) + hill
}

function groundMesh(region: RegionDef, material: T.Material, width: number, depth: number,
  stepX: number, stepZ: number, textureWidth: number, textureDepth: number, x = 0, z = 0, axisX?: readonly number[]) {
  const columns = axisX ? axisX.length - 1 : Math.ceil(width / stepX)
  const geometry = new T.PlaneGeometry(width, depth, columns, Math.ceil(depth / stepZ))
    .rotateX(-Math.PI / 2).translate(x, 0, z)
  const p = geometry.getAttribute('position'), uv = geometry.getAttribute('uv')
  for (let i = 0; i < p.count; i++) {
    if (axisX) p.setX(i, axisX[i % (columns + 1)] + x)
    p.setY(i, landscapeHeight(region, p.getX(i), p.getZ(i)))
    uv.setXY(i, p.getX(i) / textureWidth + 0.5, 0.5 - p.getZ(i) / textureDepth)
  }
  geometry.computeVertexNormals()
  const mesh = new T.Mesh(geometry, material)
  mesh.receiveShadow = true
  return mesh
}

function pigmentMaterial(region: RegionDef, width: number, depth: number, cols: number) {
  const rows = Math.round(cols * depth / width)
  const map = new T.DataTexture(groundPigment(region, width, depth, cols, rows), cols, rows)
  map.colorSpace = T.SRGBColorSpace
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.anisotropy = 2
  map.needsUpdate = true
  return new T.MeshLambertMaterial({ map })
}

export function terrain(region: RegionDef) {
  const { width, depth } = region.size
  const urban = region.terrain.ground.light === 'ground/painted-plaza'
  const inside = pigmentMaterial(region, width, depth, urban ? 1536 : 384)
  const core = groundMesh(region, inside, width, depth, 2, 2, width, depth)
  const reach = 64
  const worldWidth = width + 2 * reach, worldDepth = depth + 2 * reach
  const outside = pigmentMaterial(region, worldWidth, worldDepth, 512)
  // O relevo distante usa malha mais grossa na direção exterior, mantendo
  // exatamente os mesmos vértices na emenda com a praça e as duas laterais.
  const compact = region.terrain.splat?.light === 'ground/schlossberg'
  const awayStep = compact ? 8 : 4
  const axis = (start: number, length: number, step: number) => {
    const n = Math.ceil(length / step)
    return Array.from({ length: n + 1 }, (_, i) => start + i * length / n)
  }
  const sharedX = compact ? [
    ...axis(-worldWidth/2, reach, awayStep).slice(0,-1),
    ...axis(-width/2, width, 2).slice(0,-1),
    ...axis(width/2, reach, awayStep),
  ] : undefined
  const sides = [-1, 1].flatMap(side => [
    groundMesh(region, outside, reach, depth, awayStep, 2, worldWidth, worldDepth, side * (width + reach) / 2, 0),
    groundMesh(region, outside, worldWidth, reach, 2, awayStep, worldWidth, worldDepth, 0, side * (depth + reach) / 2, sharedX),
  ])
  return { core, sides }
}

export function skyTexture(color: string) {
  const w = 64, h = 32, data = new Uint8Array(w * h * 4)
  const horizon = new T.Color('#e4e5cc'), zenith = new T.Color(color)
  const floor = new T.Color('#7b835f'), mix = new T.Color()
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = y / (h - 1), u = x / (w - 1)
    mix.copy(horizon).lerp(v > 0.5 ? zenith : floor, Math.min(1, Math.abs(v - 0.5) * 2.2))
    const glow = Math.exp(-Math.pow((v - 0.67) * 8, 2) - Math.pow((u - 0.62) * 7, 2)) * 0.16
    mix.r += glow; mix.g += glow * 0.66; mix.b += glow * 0.36
    mix.convertLinearToSRGB()
    const i = (y * w + x) * 4
    data[i] = Math.min(255, Math.round(mix.r * 255)); data[i + 1] = Math.min(255, Math.round(mix.g * 255))
    data[i + 2] = Math.min(255, Math.round(mix.b * 255)); data[i + 3] = 255
  }
  const map = new T.DataTexture(data, w, h)
  map.mapping = T.EquirectangularReflectionMapping
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

export function contactTexture() {
  const size = 32, data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot((x + 0.5) / size * 2 - 1, (y + 0.5) / size * 2 - 1)
    const i = (y * size + x) * 4
    data[i] = data[i + 1] = data[i + 2] = 255
    data[i + 3] = (1 - smooth(d, 0.08, 1)) * 226
  }
  const map = new T.DataTexture(data, size, size)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

export type Contact = { at: Point; x: number; z: number; yaw?: number; lifted?: number }
export function contacts(region: RegionDef, footprints: Contact[], map: T.Texture, opacity = 0.66) {
  const geometry = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const material = new T.MeshBasicMaterial({ color: '#3e3528', map, transparent: true, opacity, depthWrite: false })
  const mesh = new T.InstancedMesh(geometry, material, footprints.length)
  const pose = new T.Matrix4()
  for (const [i, { at, x, z, yaw, lifted }] of footprints.entries()) {
    pose.makeRotationY(yaw || 0).scale(new T.Vector3(x, 1, z)).setPosition(at.x, heightAt(region, at) + (lifted || 0.022), at.z)
    mesh.setMatrixAt(i, pose)
  }
  return mesh
}
