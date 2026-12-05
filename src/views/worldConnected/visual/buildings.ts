import * as T from 'three'
import type { RegionLot } from '../../../lib/world/region'
import { box, beam, face, model, type Model, type Part } from './paint'

const wood = '#593b2d', woodEdge = '#865841', iron = '#394c47', glass = '#375a63'
const limestone = '#bca68a', grate = '#483f38'

type Front = {
  plaster: string; roof: string; trim: string; shop?: string
  kind: 'gable' | 'civic' | 'workshop'
}
const fronts: Record<string, Front> = {
  arquivo: { plaster: '#efdbb0', roof: '#984d39', trim: '#6d4435', shop: '#2d5453', kind: 'gable' },
  biblioteca: { plaster: '#e1b88e', roof: '#754343', trim: '#633c34', shop: '#6f4236', kind: 'gable' },
  apotheke: { plaster: '#d2d4ab', roof: '#955e48', trim: '#4d5b49', shop: '#3d685e', kind: 'gable' },
  baeckerei: { plaster: '#efc787', roof: '#a35340', trim: '#754937', shop: '#955343', kind: 'gable' },
  radio: { plaster: '#c4ac8d', roof: '#515969', trim: '#785a4a', shop: '#3d646e', kind: 'civic' },
  klinikum: { plaster: '#d7c8aa', roof: '#626873', trim: '#b5937b', shop: '#77585b', kind: 'civic' },
  gruender: { plaster: '#a6a88a', roof: '#565a5c', trim: '#675b49', shop: '#3b6967', kind: 'workshop' },
  ginasio: { plaster: '#b9795f', roof: '#8c5646', trim: '#915a44', shop: '#596a66', kind: 'workshop' },
}
const defaultFront: Front = { plaster: '#dbc19a', roof: '#8d5144', trim: wood, shop: iron, kind: 'gable' }
const tint = (c: T.ColorRepresentation, shade: number) => new T.Color(c).multiplyScalar(shade)

export function enamel(text: string, width: number, height: number, color = '#354a43', edge = '#cdb38b', serif = true) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = Math.max(64, Math.round(512 * height / width))
  const ctx = canvas.getContext('2d')!
  const h = canvas.height
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 512, h)
  ctx.strokeStyle = edge
  ctx.lineWidth = 3
  ctx.strokeRect(9, 8, 494, h - 16)
  ctx.lineWidth = 1.5
  ctx.strokeRect(15, 14, 482, h - 28)
  ctx.fillStyle = '#fff1cd'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `bold ${Math.round(Math.min(h * 0.48, 65))}px ${serif ? 'Georgia' : 'system-ui'}`
  ctx.fillText(text, 256, h * 0.52, 462)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map, toneMapped: false }))
}

function window(out: Part[], details: Part[], x: number, y: number, z: number, w: number, h: number, frame: string, shutter = true) {
  box(out, [x, y, z], [w + 0.14, h + 0.15, 0.12], wood, undefined, 0.78)
  box(out, [x, y, z + 0.078], [w, h, 0.06], glass, undefined, 0.83)
  box(out, [x, y - h / 2 - 0.11, z + 0.14], [w + 0.36, 0.11, 0.27], limestone)
  box(out, [x, y + h / 2 + 0.11, z + 0.11], [w + 0.28, 0.095, 0.19], frame)
  box(details, [x, y, z + 0.128], [0.047, h, 0.033], '#d2b996')
  box(details, [x, y + 0.06, z + 0.128], [w, 0.039, 0.037], '#d2b996')
  box(details, [x - w * 0.22, y + h * 0.16, z + 0.114], [w * 0.18, h * 0.59, 0.012], '#74918e', [0, 0, -0.12])
  if (!shutter) return
  for (const side of [-1, 1]) {
    const sx = x + side * w * 0.73
    box(out, [sx, y, z + 0.09], [w * 0.36, h * 0.96, 0.08], frame, [0, side * -0.19, 0])
    for (const yOffset of [-0.29, 0.28]) box(details, [sx, y + yOffset * h, z + 0.15], [w * 0.32, 0.045, 0.04], tint(frame, 1.3))
  }
}

function doorway(body: Part[], detail: Part[], z: number, color: string, civic: boolean) {
  box(body, [0, 1.16, z + 0.09], [civic ? 1.75 : 1.36, 2.29, 0.19], limestone, undefined, 0.83)
  box(body, [0, 1.14, z + 0.20], [civic ? 1.52 : 1.13, 2.12, 0.12], color, undefined, 0.83)
  box(body, [0, 0.09, z + 0.23], [2.02, 0.17, 0.46], limestone)
  box(detail, [0, 1.61, z + 0.27], [0.73, 0.78, 0.035], glass)
  box(detail, [0, 1.61, z + 0.30], [0.035, 0.77, 0.035], '#b59a78')
  box(detail, [0.32, 1.02, z + 0.27], [0.07, 0.11, 0.065], '#d9a85d')
}

export function canopy(out: Part[], x: number, y: number, z: number, width: number, color: string, depth = 1.3) {
  const bands = Math.round(width / 0.36)
  for (let i = 0; i < bands; i++) {
    const w = width / bands
    const bx = x + (i + 0.5) * w - width / 2
    const stripe = i % 2 ? '#eee0be' : color
    box(out, [bx, y, z + depth / 2], [w + 0.002, 0.038, depth * 1.04], stripe, [0.24, 0, 0])
    box(out, [bx, y - depth * 0.125 - 0.10, z + depth], [w + 0.001, 0.20, 0.034], stripe)
  }
}

function gableRoof(piece: Model, front: Front, w: number, d: number, h: number, rise: number, seed: number) {
  const { body, detail } = piece
  const span = w / 2 + 0.24
  for (const side of [-1, 1]) {
    const angle = Math.atan2(rise, span)
    const slope = Math.hypot(rise, span)
    box(body, [side * span / 2, h + rise / 2, 0], [slope, 0.19, d + 0.65], tint(front.roof, side < 0 ? 0.87 : 1.08), [0, 0, -side * angle])
    box(body, [side * span, h - 0.03, 0], [0.16, 0.20, d + 0.72], front.trim)
    for (let row = 1; row < 11; row++) {
      const t = row / 11
      const color = tint(front.roof, 0.80 + (row * 3 % 7) * 0.034)
      box(detail, [side * (span * t + 0.06), h + rise * (1 - t) + 0.13, 0],
        [0.052, 0.052, d + 0.49], color, [0, 0, -side * angle])
    }
  }
  for (const side of [-1, 1]) {
    const z = side * d / 2
    const a = [-w / 2 * side, h - 0.03, z] as const
    const b = [w / 2 * side, h - 0.03, z] as const
    const c = [0, h + rise - 0.10, z] as const
    face(body, [a, b, c], front.plaster, 0.88)
    beam(body, [a[0], a[1], z + side * 0.10], [0, c[1] + 0.08, z + side * 0.10], 0.19, 0.14, front.trim)
    beam(body, [b[0], b[1], z + side * 0.10], [0, c[1] + 0.08, z + side * 0.10], 0.19, 0.14, front.trim)
  }
  const z = d / 2 + 0.055
  box(body, [0, h + rise * 0.52, z], [0.15, rise * 0.84, 0.11], front.trim)
  box(body, [0, h + rise * 0.31, z], [w * 0.65, 0.12, 0.12], front.trim)
  if (rise > 1.7) window(body, detail, 0, h + rise * 0.40, z + 0.075, 0.53, 0.65, front.shop || wood, false)
  box(body, [0, h + rise + 0.09, 0], [0.20, 0.19, d + 0.74], tint(front.roof, 1.17))
  const chimneyX = (seed % 2 ? -1 : 1) * w * 0.19
  box(body, [chimneyX, h + rise * 0.84, -d * 0.22], [0.61, 1.65, 0.62], '#a27966')
  box(body, [chimneyX, h + rise * 0.84 + 0.84, -d * 0.22], [0.73, 0.14, 0.72], '#c1a17e')
}

// Alvenaria com telhado de quatro águas. Cores e uso comercial vêm da planta.
function masonry(lot: RegionLot) {
  const { width: w, depth: d } = lot.bounds
  const front = lot.finish || { walls: '#d9c3a4', roof: '#526077', trim: '#63756b' }
  const piece = model(), { body, detail } = piece
  const roof = model()
  const street = 2.90, floorHeight = 2.08, z = d / 2
  const h = street + (lot.floors - 1) * floorHeight, color = front.storefront || front.trim
  box(body, [0, h / 2, 0], [w, h, d], front.walls)
  box(body, [0, 0.23, 0], [w + 0.12, 0.46, d + 0.13], '#b5a18b')
  for (const y of [street, h - 0.14]) {
    box(body, [0, y, 0], [w + 0.22, 0.14, d + 0.22], tint(front.walls, 1.09))
    box(detail, [0, y - 0.12, z + 0.06], [w + 0.14, 0.06, 0.13], tint(front.walls, 0.77))
  }
  for (const x of [-w / 2 + 0.24, w / 2 - 0.24]) {
    for (let y = 0.66, i = 0; y < h - 0.32; y += 0.46, i++)
      box(body, [x, y, z + 0.025], [i % 2 ? 0.50 : 0.40, 0.41, 0.095], tint(front.walls, 1.05 + i % 3 * 0.025))
  }
  if (front.awning) {
    box(body, [0, 1.43, z + 0.06], [w - 0.86, 2.21, 0.15], color)
    box(body, [0, 0.55, z + 0.16], [w - 0.88, 0.46, 0.10], tint(color, 0.83))
    canopy(body, 0, 2.50, z + 0.08, w - 0.96, front.awning, 1.25)
  }
  doorway(body, detail, z, color, !front.awning)
  for (const side of [-1, 1]) {
    window(body, detail, side * w * 0.28, 1.52, z + (front.awning ? 0.14 : 0), w * 0.24, 1.36, color, false)
  }
  for (let floor = 1; floor < lot.floors; floor++) {
    const y = street + (floor - 0.46) * floorHeight
    const bays = Math.floor(w / 2.20)
    for (let bay = 0; bay < bays; bay++) {
      const x = (bay - (bays - 1) / 2) * w / (bays + 0.42)
      window(body, detail, x, y, z, 0.84, 1.31, front.trim)
      box(body, [x, y + 0.74, z + 0.14], [1.19, 0.11, 0.18], tint(front.walls, 1.12))
      if (front.awning) {
        box(body, [x, y - 0.45, z + 0.29], [1.12, 0.055, 0.055], iron)
        for (let bar = -3; bar <= 3; bar++) box(detail, [x + 0.164 * bar, y - 0.63, z + 0.29], [0.035, 0.36, 0.04], iron)
      }
    }
    for (const side of [-1, 1]) for (const offset of [-0.24, 0.23]) {
      const x = side * w / 2, zz = d * offset
      box(body, [x, y, zz], [0.11, 1.36, 0.98], front.trim)
      box(body, [x + side * 0.067, y, zz], [0.05, 1.14, 0.76], glass)
      box(detail, [x + side * 0.10, y - 0.76, zz], [0.23, 0.12, 1.13], limestone)
    }
  }
  const eaveX = w / 2 + 0.25, eaveZ = z + 0.25, ridge = Math.max(w / 2 - 1.50, 0.6)
  const rise = Math.min(2.45, d * 0.36)
  for (const side of [-1, 1]) {
    const roofColor = tint(front.roof, side === 1 ? 1.08 : 0.87)
    face(roof.body, [[-side * eaveX, h, side * eaveZ], [side * eaveX, h, side * eaveZ], [side * ridge, h + rise, 0],
      [-side * eaveX, h, side * eaveZ], [side * ridge, h + rise, 0], [-side * ridge, h + rise, 0]], roofColor)
    face(roof.body, [[side * eaveX, h, side * eaveZ], [side * eaveX, h, -side * eaveZ],
      [side * ridge, h + rise, 0]], tint(front.roof, side === 1 ? 0.94 : 1.04))
    for (let row = 1; row <= 7; row++) {
      const t = row / 8, half = T.MathUtils.lerp(eaveX, ridge, t)
      box(roof.detail, [0, h + rise * t + 0.027, side * eaveZ * (1 - t)], [half * 1.96, 0.046, 0.041], tint(roofColor, 0.87))
    }
    box(roof.body, [0, h + 0.027, side * eaveZ], [w + 0.62, 0.13, 0.14], front.roof)
    box(roof.body, [side * eaveX, h + 0.027, 0], [0.14, 0.13, d + 0.56], front.roof)
  }
  box(roof.body, [0, h + rise + 0.025, 0], [ridge * 2 + 0.12, 0.13, 0.13], tint(front.roof, 1.21))
  for (const x of [-w * 0.24, w * 0.24]) {
    const y = h + rise * 0.48, zz = z * 0.57
    box(roof.body, [x, y, zz - 0.30], [0.98, 0.93, 0.88], front.walls)
    window(roof.body, roof.detail, x, y + 0.04, zz + 0.14, 0.53, 0.61, front.trim, false)
    for (const sign of [-1, 1]) box(roof.body, [x + sign * 0.27, y + 0.57, zz - 0.30],
      [0.64, 0.11, 1.12], front.roof, [0, 0, -sign * 0.37])
  }
  box(roof.body, [w * 0.22, h + rise * 0.88, -z * 0.31], [0.58, 1.30, 0.65], '#a9836c')
  box(roof.body, [w * 0.22, h + rise * 0.88 + 0.68, -z * 0.31], [0.73, 0.13, 0.79], '#b5967d')
  return { piece, roof, h, peak: h + rise + 0.7, signY: front.awning ? 3.10 : 2.60, signZ: z + 0.21, color }
}

export function building(lot: RegionLot, seed: number) {
  if (lot.appearance.light === 'lot/masonry') return masonry(lot)
  const { width: w, depth: d } = lot.bounds
  const recipe = lot.appearance.light.slice('lot/'.length)
  const style = recipe.startsWith('altstadt-') ? recipe.slice('altstadt-'.length) : recipe
  const front = fronts[style] || defaultFront
  const timber = front.kind === 'gable'
  const civic = front.kind === 'civic'
  const piece = model(), { body, detail } = piece
  const f = timber ? 2.21 : 2.33
  const h = 2.78 + (lot.floors - 1) * f
  const z = d / 2, signY = (style === 'baeckerei' || style === 'apotheke') ? 2.92 : 2.54
  box(body, [0, 0.23, 0], [w + 0.06, 0.46, d + 0.06], limestone, undefined, 0.76)
  box(body, [0, 1.58, 0], [w - 0.08, 2.58, d - 0.08], timber ? '#cbb89c' : front.plaster, undefined, 0.92)
  for (const i of [0, 1, 2]) {
    const n = Math.ceil(w / 0.82)
    for (let j = 0; j < n; j++) {
      const x = (j + 0.5) * w / n - w / 2
      box(detail, [x, 0.21 + i * 0.23, z + 0.026], [w / n - 0.028, 0.21, 0.075], tint(limestone, 0.83 + ((i * 7 + j * 11 + seed) % 8) * 0.044))
    }
  }
  doorway(body, detail, z, front.shop || wood, civic)
  const bays = w >= 8.8 ? 4 : 3
  const spacing = (w - 1.05) / bays
  for (const side of [-1, 1]) {
    const x = side * w * 0.29
    const windowW = Math.min(1.65, w * 0.19)
    window(body, detail, x, 1.51, z, windowW, 1.32, front.shop || wood, false)
    if (style === 'baeckerei' || style === 'apotheke')
      canopy(body, x, 2.52, z + 0.08, windowW + 0.36, front.shop || wood, 0.82)
  }
  for (let floor = 1; floor < lot.floors; floor++) {
    const base = 2.78 + (floor - 1) * f
    const shift = timber ? 0.07 + floor * 0.045 : 0
    box(body, [0, base + f / 2, 0], [w, f, d + 2 * shift], front.plaster)
    box(body, [0, base + 0.02, 0], [w + 0.19, timber ? 0.20 : 0.12, d + 2 * shift + 0.19], front.trim)
    box(detail, [0, base + 0.12, z + shift + 0.095], [w + 0.20, 0.044, 0.10], tint(front.trim, 1.42))
    for (let i = 0; i < bays; i++) {
      const x = (i + 0.5) * spacing - spacing * bays / 2
      window(body, detail, x, base + f * 0.54, z + shift, 0.85, timber ? 1.03 : 1.27, front.shop || wood, timber)
    }
    if (timber) {
      for (let i = 0; i <= bays; i++) {
        const x = i === 0 || i === bays ? (i === 0 ? -1 : 1) * (w / 2 - 0.095) : (i - bays / 2) * spacing
        box(body, [x, base + f / 2, z + shift + 0.035], [0.16, f, 0.137], front.trim)
        if (i === 0 || i === bays) {
          const side = i ? -1 : 1
          beam(body, [x, base + 0.14, z + shift + 0.058],
            [x + side * 0.68, base + f * 0.52, z + shift + 0.058], 0.15, 0.10, front.trim)
          beam(detail, [x, base + f - 0.08, z + shift + 0.061],
            [x + side * 0.62, base + f * 0.62, z + shift + 0.061], 0.12, 0.10, front.trim)
        }
      }
      for (let i = 0; i < bays; i++) {
        const x = (i + 0.5) * spacing - spacing * bays / 2
        const lo = base + 0.17, hi = base + 0.50, zs = z + shift + 0.067
        beam(detail, [x - 0.42, lo, zs], [x + 0.42, hi, zs], 0.096, 0.078, front.trim)
        beam(detail, [x + 0.42, lo, zs], [x - 0.42, hi, zs], 0.096, 0.078, front.trim)
      }
    }
    if (timber && floor === 1) {
      for (const side of [-1, 1]) {
        const x = side * w * 0.33
        box(detail, [x, base + 0.48, z + shift + 0.21], [0.76, 0.18, 0.25], '#866447')
        for (let i = -1; i <= 1; i++) {
          box(detail, [x + i * 0.19, base + 0.62, z + shift + 0.24], [0.22, 0.14, 0.18],
            i === 0 ? '#708546' : '#849452', [0, 0.21 * i, i * 0.14])
        }
      }
    }
    // Laterais possuem vãos e material nas quinas, importantes durante a órbita.
    for (const side of [-1, 1]) for (const zz of [-d * 0.24, d * 0.21]) {
      const x = side * (w / 2 + 0.05)
      box(body, [x, base + 1.19, zz], [0.13, 1.13, 0.77], wood)
      box(body, [x + side * 0.077, base + 1.19, zz], [0.047, 0.93, 0.62], glass)
      box(detail, [x + side * 0.10, base + 0.62, zz], [0.19, 0.10, 0.93], limestone)
    }
  }
  const rise = timber ? Math.min(w * 0.43, 3.25) : civic ? 1.25 : 2.0
  const roof = model()
  gableRoof(roof, front, w, d + (timber ? 0.28 : 0), h, rise, seed)
  // Cornija e estrutura recuada na fachada dos edifícios cívicos.
  if (civic) {
    box(body, [0, h - 0.21, 0], [w + 0.41, 0.20, d + 0.37], limestone)
    box(body, [0, 2.48, z + 0.36], [Math.min(w * 0.70, 6.4), 0.16, 0.91], front.shop || iron)
    for (const x of [-w * 0.42, w * 0.42]) box(body, [x, h / 2, z + 0.045], [0.20, h, 0.16], front.trim)
  }
  if (style === 'radio') {
    beam(body, [w * .29, h, -d * .24], [w * .29, h + 3.4, -d * .24], .09, .09, '#646259')
    for (const i of [0, 1, 2]) box(detail, [w * .29, h + 3.24 - i * .40, -d * .24], [1.12 - i * .19, .062, .07], '#837d6a')
  }
  if (style === 'apotheke') {
    box(body, [-w * .40, 2.98, z + .38], [.13, .65, .14], '#a65042')
    box(body, [-w * .40, 2.98, z + .38], [.14, .20, .58], '#a65042')
  }
  return { piece, roof, h, peak: h + rise, signY: civic ? 2.69 : signY, signZ: civic ? z + 0.52 : z + 0.29, color: front.shop || iron }
}
