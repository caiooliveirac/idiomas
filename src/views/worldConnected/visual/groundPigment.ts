import { Color, MathUtils } from 'three'
import type { Point, RegionDef } from '../../../lib/world/region'

const smooth = MathUtils.smoothstep
const srgb = Uint8Array.from({ length: 4096 }, (_, i) => Math.round(255 * (
  i < 13 ? 12.92 * i / 4095 : 1.055 * (i / 4095) ** (1 / 2.4) - 0.055)))
const byte = (linear: number) => srgb[Math.max(0, Math.min(4095, (linear * 4095) | 0))]
const lerp = MathUtils.lerp

function hash(x: number, z: number) {
  let n = Math.imul(x, 1597334677) ^ Math.imul(z, 3812015801)
  n = Math.imul(n ^ (n >>> 16), 1640531513)
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296
}

function segmentsFor(region: RegionDef) {
  const extend = ['ground/market-fields','ground/schlossberg'].includes(region.terrain.splat?.light || '') || !!region.terrain.paint?.fields?.length
  const segments: { ax: number; az: number; dx: number; dz: number; inv: number; halfWidth: number }[] = []
  function segment(a: Point, b: Point, width: number) {
    const dx = b.x - a.x, dz = b.z - a.z
    const length = dx * dx + dz * dz
    if (length) segments.push({ ax: a.x, az: a.z, dx, dz, inv: 1 / length, halfWidth: width / 2 })
  }
  for (const path of region.terrain.paths) {
    for (let i = 1; i < path.points.length; i++) segment(path.points[i - 1], path.points[i], path.width)
    const b = path.points.at(-1), a = path.points.at(-2)
    if (extend && Math.abs(b.x) >= region.size.width / 2) {
      const shoulder = { x: b.x + (b.x - a.x) * 1.8, z: b.z + (b.z - a.z) * 2.2 }
      segment(b, shoulder, path.width)
      segment(shoulder, { x: Math.sign(b.x) * (region.size.width / 2 + 38), z: shoulder.z + (b.z - a.z) * 2.6 }, path.width)
    }
  }
  return segments
}

// Assa a variação de pedra, manchas e talhões uma vez em CPU. O shader só amostra a cor.
export function groundPigment(region: RegionDef, width: number, depth: number, cols: number, rows: number) {
  const data = new Uint8Array(cols * rows * 4)
  const town = region.terrain.ground.light === 'ground/painted-plaza'
  const fields = region.terrain.splat?.light === 'ground/market-fields'
  const paint = region.terrain.paint
  const plaza = paint?.plaza
  const stoneTint = plaza && new Color(plaza.stone)
  const insetTint = plaza && new Color(plaza.inlay)
  const paintedFields = (paint?.fields || []).map(field => ({
    ...field, color: new Color(field.color), cos: Math.cos(field.yaw), sin: Math.sin(field.yaw),
  }))
  const stream = paint?.stream
  const waterTint = stream && new Color(stream.color)
  const base = new Color(region.palette.vegetation)
  const segments = segmentsFor(region)
  const xStep = width / cols, zStep = depth / rows
  let out = 0
  for (let row = 0; row < rows; row++) {
    const z = depth / 2 - (row + 0.5) * zStep
    const west = Math.cos(z * 0.36) * 1.5, driftZ = Math.sin(z * 0.54) * 0.46
    const warp = Math.sin(z * 1.37) * 0.15, ripple = Math.sin(z * 2.1), mixed = Math.sin(z * 2.7) * 0.38
    for (let col = 0; col < cols; col++) {
      const x = (col + 0.5) * xStep - width / 2
      const drift = Math.cos(x * 0.58 + west) * driftZ + Math.cos(x * 0.19 - z * 0.25) * 0.54
      const mottle = Math.cos(x * 1.77 - ripple) * mixed + (hash(col, row) - 0.5) * 0.29
      const grass = 0.90 + drift * 0.15 + mottle * 0.12
      let r = base.r * grass, g = base.g * grass, b = base.b * grass

      if (fields) {
        const fieldWest = (1 - smooth(Math.sqrt(((x + 42) / 16) ** 2 + ((z + 15) / 10) ** 2) + 0.06 * drift, 0.85, 1.05)) * 0.86
        const fieldNorth = (1 - smooth(Math.sqrt(((x + 9) / 24) ** 2 + ((z + 33) / 9) ** 2) + 0.07 * drift, 0.83, 1.07)) * 0.8
        const fieldSouth = (1 - smooth(Math.sqrt(((x + 45) / 19) ** 2 + ((z - 15) / 12) ** 2) + 0.08 * drift, 0.83, 1.03)) * 0.69
        if (fieldWest || fieldNorth || fieldSouth) {
          const stripe = 0.5 + 0.5 * Math.cos(x * 3.35 + z * 2.45 + z * z * 0.026)
          const yellow = 0.82 + stripe * 0.30 + mottle * 0.18
          const green = 0.84 + stripe * 0.23 + drift * 0.15
          const ochre = 0.92 + Math.cos(x * 2.2 - z * 2.7) * 0.18 + mottle * 0.15
          r = lerp(lerp(lerp(r, 0.40 * yellow, fieldWest), 0.28 * green, fieldNorth), 0.32 * ochre, fieldSouth)
          g = lerp(lerp(lerp(g, 0.29 * yellow, fieldWest), 0.31 * green, fieldNorth), 0.23 * ochre, fieldSouth)
          b = lerp(lerp(lerp(b, 0.095 * yellow, fieldWest), 0.11 * green, fieldNorth), 0.12 * ochre, fieldSouth)
        }
      }
      for (const field of paintedFields) {
        const dx = x - field.at.x, dz = z - field.at.z
        if (Math.abs(dx) > field.width || Math.abs(dz) > field.depth) continue
        const u = dx * field.cos - dz * field.sin, v = dx * field.sin + dz * field.cos
        const edge = Math.sqrt((2 * u / field.width) ** 2 + (2 * v / field.depth) ** 2)
        const amount = 1 - smooth(edge + drift * 0.035, 0.84, 1.06)
        const rows = 0.75 + 0.33 * (0.5 + 0.5 * Math.cos(u * 5.4 + v * v * 0.036)) + mottle * 0.18
        r = lerp(r, field.color.r * rows, amount)
        g = lerp(g, field.color.g * rows, amount)
        b = lerp(b, field.color.b * rows, amount)
      }
      if (stream && waterTint && Math.abs(z) < region.size.depth / 2 + 9) {
        const offset = Math.abs(x - stream.x + Math.sin(z * 0.77) * 0.15)
        const wet = 1 - smooth(offset, stream.width * 0.38, stream.width * 0.53)
        const ripples = 1 + 0.12 * Math.cos(z * 5.4 + x * 2 + mottle) + 0.3 * (1 - smooth(offset, 0.2, 1.5))
        r = lerp(r, waterTint.r * ripples, wet)
        g = lerp(g, waterTint.g * ripples, wet)
        b = lerp(b, waterTint.b * ripples, wet)
      }

      let distanceToRoad = Infinity, halfWidth = 1
      for (const { ax, az, dx, dz, inv, halfWidth: half } of segments) {
        const px = x - ax, pz = z - az
        const t = Math.max(0, Math.min(1, (px * dx + pz * dz) * inv))
        const d = (px - t * dx) ** 2 + (pz - t * dz) ** 2
        if (d < distanceToRoad) { distanceToRoad = d; halfWidth = half }
      }
      if (distanceToRoad < (halfWidth * 1.3 + 0.4) ** 2) {
        const distance = Math.sqrt(distanceToRoad)
        const meadow = smooth(distance + drift * 0.4, halfWidth * 0.72, halfWidth * 1.30)
        const ruts = Math.cos(distance / halfWidth * 13)
        const gravel = 1.04 + drift * 0.15 + mottle * 0.21 - ruts * 0.055
        r = lerp(0.46 * gravel, r, meadow)
        g = lerp(0.315 * gravel, g, meadow)
        b = lerp(0.18 * gravel, b, meadow)
      }
      const plazaX = x - (plaza?.at.x || 0), plazaZ = z - (plaza?.at.z || 0)
      const limit = Math.max(Math.abs(plazaX) - (plaza ? plaza.width / 2 : 22),
        Math.abs(plazaZ) - (plaza ? plaza.depth / 2 : 18.5)) + drift * 1.22
      if (town && limit < 2.2) {
        const cz = z * 3.9 - x * 0.31 + Math.cos(x * 0.91) * 0.15
        const brickZ = Math.floor(cz)
        const cx = x * 2.7 + z * 0.22 + warp + Math.sin(x * 0.62 + z * 0.31) * 0.15
          + (brickZ & 1) * 0.5 + hash(0, brickZ) * 0.7
        const shade = hash(Math.floor(cx), brickZ)
        const fx = Math.abs(cx - Math.floor(cx) - 0.5), fz = Math.abs(cz - brickZ - 0.5)
        const border = Math.max(fx, fz) + Math.min(fx, fz) ** 3 * 0.85
        const mortar = smooth(border + shade * 0.026, 0.41, 0.514) * 0.64
        const bevel = smooth(0.55 - (cz - brickZ), 0.18, 0.45) * (1 - mortar)
        const weather = Math.cos(x * 0.79 + Math.sin(z * 0.83) * 2) * Math.sin(z * 0.71 - x * 0.34)
        const courtyard = Math.sqrt((plazaX * 0.83) ** 2 + plazaZ * plazaZ)
        const band = smooth(courtyard, 6.8, 7.05) * (1 - smooth(courtyard, 7.63, 7.90))
        const insert = smooth(courtyard, 7.17, 7.22) * (1 - smooth(courtyard, 7.47, 7.55))
        const stone = (1 + drift * 0.13 + mottle * 0.11 + bevel * 0.11 + weather * 0.115) * (1 - band * 0.32 + insert * 0.18)
        const paving = 1 - smooth(limit, -0.1, 2.2)
        if (stoneTint && insetTint) {
          const finish = stone * (0.86 + shade * 0.25)
          const joint = mortar * 0.81 + band * 0.09
          r = lerp(r, lerp(stoneTint.r * finish, insetTint.r, joint), paving)
          g = lerp(g, lerp(stoneTint.g * finish, insetTint.g, joint), paving)
          b = lerp(b, lerp(stoneTint.b * finish, insetTint.b, joint), paving)
        } else {
          r = lerp(r, lerp((0.36 + shade * 0.12) * stone, 0.215, mortar), paving)
          g = lerp(g, lerp((0.31 + shade * 0.099) * stone, 0.192, mortar), paving)
          b = lerp(b, lerp((0.242 + shade * 0.062) * stone, 0.158, mortar), paving)
        }
      }
      data[out++] = byte(r); data[out++] = byte(g); data[out++] = byte(b); data[out++] = 255
    }
  }
  return data
}
