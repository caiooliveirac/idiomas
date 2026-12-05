import * as T from 'three'
import type { RegionLot } from '../../../lib/world/region'
import { box, beam, face, model, round, shapes, type Model, type Part } from './paint'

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

type Plate = { text: string; x: number; y: number; z: number; width: number; height: number; color: string; yaw?: number }
interface BuildingDesign {
  piece: Model; roof: Model; h: number; peak: number; signY: number; signZ: number; color: string
  signWidth?: number; signHeight?: number; plates?: Plate[]; cameraBoxes?: T.Box3[]
}

// Semente pelo endereço, não pela posição na lista: inserir um lote não repinta os vizinhos.
export function addressSeed(id: string) {
  let hash = 2166136261
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619)
  return hash >>> 0
}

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
  ctx.font = `bold ${Math.round(text.length === 1 ? h * .62 : Math.min(h * 0.48, 65))}px ${serif ? 'Georgia' : 'system-ui'}`
  const lines = text.split('\n')
  if (lines.length === 1) ctx.fillText(text, 256, h * 0.52, 462)
  else {
    const lineHeight = (h - 28) / (lines.length + 1)
    for (const [i, line] of lines.entries()) {
      ctx.font = `${i === 0 ? 'bold ' : ''}${Math.round(Math.min(115, lineHeight * 0.74))}px Georgia`
      ctx.fillText(line, 256, 14 + (i + 1) * lineHeight, 462)
    }
  }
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

export function building(lot: RegionLot, seed: number): BuildingDesign {
  const recipe = lot.appearance.light
  if (recipe === 'lot/gothic-minster') return minster(lot, seed)
  if (recipe === 'lot/arcaded-hall') return arcadedHall(lot, seed)
  if (historicRecipes.has(recipe)) return historicHouse(lot, seed)

  if (lot.appearance.light === 'lot/masonry') return masonry(lot)
  const { width: w, depth: d } = lot.bounds
  const family = lot.appearance.light.slice('lot/'.length)
  const style = family.startsWith('altstadt-') ? family.slice('altstadt-'.length) : family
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

// Freiburg · kit de alvenaria. Vãos ogivais, molduras, cursos de arenito, empenas e
// coberturas compartilham a mesma malha de cor por célula; nenhum modelo ou foto externo.
const historicRecipes = new Set(['lot/stone-civic', 'lot/stepped-gable', 'lot/apothecary', 'lot/bakery', 'lot/inn', 'lot/watchmaker', 'lot/bookseller', 'lot/reading-room'])
const defaultFinish = { walls: '#d5bca0', roof: '#92563f', trim: '#bc9b78', storefront: '#604a3e', awning: '#8c5440' }
type XY = readonly [number, number]
type XYZ = readonly [number, number, number]

// A curva muda de tangente no vértice: arco ogival, não arco semicircular.
// A tesselação fica em quatro segmentos por metade; o contorno sobrevive em LOD Leve.
function ogive(width: number, h: number, rim = 0): XY[] {
  const half = width / 2 - rim, spring = h * .53, rise = h - spring - rim
  const points: XY[] = [[-half, rim], [half, rim], [half, spring]]
  for (let i = 1; i <= 4; i++) {
    const t = i / 4
    points.push([half * (1 - t * t), spring + rise * t])
  }
  for (let i = 3; i >= 0; i--) {
    const t = i / 4
    points.push([-half * (1 - t * t), spring + rise * t])
  }
  return points
}
function around(x: number, y: number, z: number, yaw = 0) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  return (p: XY, forward = 0): XYZ => [x + p[0] * cos + forward * sin, y + p[1], z - p[0] * sin + forward * cos]
}

function ogival(out: Part[], detail: Part[], at: XYZ, width: number, h: number, frameColor: string | T.Color,
  fill: string | T.Color | null, yaw = 0, rim = .15, tracery = false) {
  const point = around(...at, yaw), outer = ogive(width, h), inner = ogive(width, h, rim)
  // A face de fundo pode ser omitida: a arcada do salão tem um vão visual real.
  const triangles: XYZ[] = [], border: XYZ[] = [], bevel: XYZ[] = []
  for (let i = 0; i < outer.length; i++) {
    const j = (i + 1) % outer.length
    if (fill) triangles.push(point([0, h * .4], .025), point(inner[i], .025), point(inner[j], .025))
    border.push(point(outer[i], .10), point(outer[j], .10), point(inner[j], .10),
      point(outer[i], .10), point(inner[j], .10), point(inner[i], .10))
    bevel.push(point(inner[i], .025), point(inner[i], .10), point(inner[j], .10),
      point(inner[i], .025), point(inner[j], .10), point(inner[j], .025))
  }
  if (fill) face(out, triangles, fill)
  face(out, border, frameColor)
  face(fill ? detail : out, bevel, tint(frameColor, .74))
  if (tracery) {
    beam(out, point([0, rim], .12), point([0, h * .78], .12), .06, .045, frameColor)
    for (const side of [-1, 1]) beam(detail, point([0, h * .57], .13), point([side * width * .27, h * .72], .13), .055, .04, frameColor)
  }
}

// Vitrine ou janela de alvenaria: vidro escuro recuado no vão, peitoril iluminado,
// madeira/ferro com divisórias finas. Uma única receita serve a épocas e escalas diferentes.
function stoneWindow(body: Part[], detail: Part[], x: number, y: number, z: number, w: number, h: number,
  trim: string, mullion: string, shutter = false) {
  box(body, [x, y, z + .025], [w + .15, h + .17, .12], trim)
  box(body, [x, y, z + .096], [w, h, .035], '#344d51')
  box(body, [x, y - h / 2 - .06, z + .10], [w + .25, .11, .25], tint(trim, 1.14))
  box(detail, [x, y, z + .125], [.046, h, .035], mullion)
  box(detail, [x, y + h * .15, z + .125], [w, .04, .035], mullion)
  box(detail, [x - w * .27, y + h * .08, z + .117], [w * .14, h * .62, .012], '#708c8a', [0, 0, -.1])
  if (shutter) for (const side of [-1, 1]) {
    box(body, [x + side * w * .72, y, z + .10], [w * .36, h, .08], mullion)
    box(detail, [x + side * w * .72, y + h * .24, z + .15], [w * .36, .045, .04], tint(mullion, 1.24))
  }
}

// Telha cerâmica ou ardósia. A base tem posições exatas; o detalhe dos frisos some
// com a distância. A mesma peça pode receber uma empena de alvenaria mais alta.
function pitchedRoof(roof: Model, w: number, d: number, h: number, rise: number,
  finish: NonNullable<RegionLot['finish']>, hip: boolean) {
  const { body, detail } = roof
  const ex = w / 2 + .20, ez = d / 2 + .22
  if (hip && w > d) {
    const ridge = Math.max(.3, ex - ez * .78)
    for (const side of [-1,1]) {
      const c = tint(finish.roof, side===1 ? 1.02 : .84)
      face(body, [[-side*ex,h,side*ez],[side*ex,h,side*ez],[side*ridge,h+rise,0],
        [-side*ex,h,side*ez],[side*ridge,h+rise,0],[-side*ridge,h+rise,0]], c)
      face(body, [[side*ex,h,side*ez],[side*ex,h,-side*ez],[side*ridge,h+rise,0]], tint(c,.91))
      box(body,[0,h,side*ez],[ex*2,.13,.15],finish.roof)
      box(body,[side*ex,h,0],[.15,.13,ez*2],finish.roof)
      for(let row=1;row<7;row++) {
        const t=row/7
        box(detail,[0,h+rise*t+.027,side*ez*(1-t)],[2*T.MathUtils.lerp(ex,ridge,t)-.04,.045,.04],tint(c,.84))
      }
    }
    box(body,[0,h+rise+.03,0],[ridge*2+.1,.12,.14],tint(finish.roof,1.14))
    return
  }
  const ridge = hip ? Math.max(.3, ez - ex * .78) : ez
  for (const side of [-1, 1]) {
    const c = tint(finish.roof, side === 1 ? 1.02 : .84)
    face(body, [[side * ex, h, side * ez], [side * ex, h, -side * ez], [0, h + rise, -side * ridge],
      [side * ex, h, side * ez], [0, h + rise, -side * ridge], [0, h + rise, side * ridge]], c)
    box(body, [side * ex, h, 0], [.13, .15, ez * 2], tint(finish.roof, .85))
    if (hip) face(body, [[-side * ex, h, side * ez], [side * ex, h, side * ez],
      [0, h + rise, side * ridge]], tint(finish.roof, .92))
    else face(body, [[-side * w / 2, h, side * d / 2], [side * w / 2, h, side * d / 2],
      [0, h + rise, side * d / 2]], finish.walls)
    for (let row = 1; row < 7; row++) {
      const t = row / 7
      box(detail, [side * ex * (1 - t), h + rise * t + .027, 0],
        [.045, .045, 2 * T.MathUtils.lerp(ez, ridge, t) - .04], tint(c, .84))
    }
  }
  box(body, [0, h + rise + .03, 0], [.14, .12, ridge * 2 + .10], tint(finish.roof, 1.14))
}
function steppedGable(roof: Model, w: number, d: number, h: number, rise: number, wall: string, trim: string) {
  for (let step = 0; step < 5; step++) {
    const width = w * (1 - step * .18), y = h + (step + .5) * rise / 5
    for (const side of [-1, 1]) {
      box(roof.body, [0, y, side * (d / 2 + .04)], [width, rise / 5 + .025, .23], wall)
      box(roof.body, [0, y + rise / 10, side * (d / 2 + .04)], [width + .12, .095, .31], trim)
    }
  }
  ogival(roof.body, roof.detail, [0, h + .25, d / 2 + .17], .68, Math.min(1.18, rise * .62), trim, glass, 0, .10)
}

function historicHouse(lot: RegionLot, seed: number): BuildingDesign {
  const recipe = lot.appearance.light, finish = lot.finish || defaultFinish
  const { walls, trim, roof: tile, storefront: color = '#51483a' } = finish
  const { width: w, depth: d } = lot.bounds
  const piece = model(), roof = model(), { body, detail } = piece
  const street = 2.90, floorHeight = 2.05, h = street + (lot.floors - 1) * floorHeight, z = d / 2
  const stepped = recipe === 'lot/stepped-gable', pharmacy = recipe === 'lot/apothecary', baker = recipe === 'lot/bakery'
  const watchmaker = recipe === 'lot/watchmaker', bookseller = recipe === 'lot/bookseller'
  const reading = recipe === 'lot/reading-room'
  const inn = recipe === 'lot/inn', shop = pharmacy || baker || inn || watchmaker || bookseller
  const hip = inn || (!stepped && !baker && seed % 3 !== 0)
  const rise = stepped ? 2.6 : baker ? 2.45 : hip ? 1.48 + (seed % 4) * .15 : 2.25
  box(body, [0, h / 2, 0], [w, h, d], walls)
  box(body, [0, .23, 0], [w + .08, .46, d + .08], tint(trim, .84))
  for (const y of [street, h - .09]) {
    box(body, [0, y, 0], [w + .20, .15, d + .18], tint(trim, 1.14))
    box(detail, [0, y - .133, z + .08], [w + .1, .05, .16], tint(trim, .82))
  }
  // Quinas cantaria: ritmo e tons determinísticos de cada endereço.
  for (const side of [-1, 1]) for (let i = 0; i < Math.floor(h / .63); i++) {
    box(detail, [side * (w / 2 - .19), .56 + i * .62, z + .025],
      [i % 2 ? .42 : .32, .55, .085], tint(trim, .96 + ((seed + i * 3) % 5) * .045))
  }
  if (!shop && !stepped && !reading) {
    ogival(body, detail, [0, .03, z+.11], 1.72, 2.45, trim, color, 0, .17)
    box(detail, [0, 1.09, z+.15], [.055, 1.91, .04], tint(trim, .65))
    box(detail, [.31, .98, z+.17], [.06, .12, .08], '#d7aa62')
  } else doorway(body, detail, z, color, stepped || inn)

  for (const side of [-1, 1]) {
    const x = side * w * .28
    if (shop) {
      const winW = w * .30, winH = 1.62
      box(body, [x, 1.40, z + .09], [winW + .24, 1.94, .18], color)
      box(body, [x, 1.45, z + .192], [winW, winH, .035], '#344a4a')
      box(body, [x, .56, z + .13], [winW + .16, .14, .27], trim)
      box(body, [x, 1.42, z + .235], [.062, winH, .05], color)
      box(body, [x, 1.89, z + .235], [winW, .075, .05], color)
      // Mercadoria visível na vitrine (silhuetas pintadas de frascos, pães ou garrafas).
      for (let i = 0; i < 5; i++) {
        const bx = x + (i - 2) * winW / 6, bz = z + .224
        const shade = i % 2 ? '#d9b779' : baker ? '#b78148' : '#c1cf9d'
        if (watchmaker) {
          // Vários relógios de parede e de mesa; a peça de Élise só entra
          // na vitrine por projeção do roteiro, nunca como adereço duplicado.
          box(detail, [bx, .91, bz], [.23, .55, .05], '#b38c5c')
          box(detail, [bx, 1.06, bz+.033], [.16, .19, .03], '#f0dfb9')
          box(detail, [bx+.015, 1.07, bz+.054], [.018, .09, .015], '#51493a', [0,0,.5])
        } else if (bookseller) {
          box(detail, [bx, .87 + i % 2 * .10, bz], [.16, .45 + i % 2 * .20, .05], ['#ab6d43','#a6a079','#a05b4b','#51685e','#d8bd8a'][i])
          box(detail, [bx, .97, bz+.035], [.12, .035, .015], '#e3c69b')
        } else if (baker) round(detail, [bx, .78 + (i % 2) * .07, bz], [.12, .13, .042], shade, shapes.rock)
        else {
          box(detail, [bx, .83 + i % 3 * .05, bz], [.13, .28 + i % 3 * .10, .04], shade)
          box(detail, [bx, 1.00 + i % 3 * .10, bz], [.065, .075, .045], '#decba5')
        }
      }
      if (baker || pharmacy) canopy(body, x, 2.51, z + .05, winW + .16, finish.awning || color, baker ? .78 : .52)
    } else if (stepped) {
      ogival(body, detail, [x, .78, z + .03], Math.min(1.68, w * .21), 1.70, trim, glass, 0, .14, true)
    } else stoneWindow(body, detail, x, 1.46, z, Math.min(1.9, w * .23), 1.43, trim, color)
  }
  const bays = Math.max(2, Math.round(w / (shop ? 2.4 : 2.8)))
  for (let floor = 1; floor < lot.floors; floor++) {
    const y = street + (floor - .47) * floorHeight
    for (let bay = 0; bay < bays; bay++) {
      const x = (bay - (bays - 1) / 2) * (w - .8) / bays
      if (stepped) ogival(body, detail, [x, y - .73, z+.03], .98, 1.58, trim, glass, 0, .11, true)
      else stoneWindow(body, detail, x, y, z, .92, 1.33, trim, color, inn || baker)
    }
    for (const side of [-1, 1]) for (const offset of [-.22, .24]) {
      const x = side * w / 2, zz = d * offset
      box(body, [x + side*.026, y, zz], [.12, 1.45, .93], trim)
      box(body, [x + side*.097, y, zz], [.036, 1.26, .76], glass)
      box(detail, [x + side*.13, y - .70, zz], [.19, .115, 1.08], tint(trim, 1.15))
    }
  }
  pitchedRoof(roof, w, d, h, rise, finish, hip)
  if (stepped) steppedGable(roof, w, d, h, rise + .32, walls, trim)
  else {
    const x = (seed % 2 ? -1 : 1) * w * .23
    box(roof.body, [x, h + rise * .72, -d * .20], [.52, 1.26, .56], tint(tile, 1.28))
    box(roof.body, [x, h + rise * .72 + .65, -d * .20], [.65, .14, .68], trim)
  }
  const plates: Plate[] = []
  if (pharmacy) {
    // A sinalização vermelha é própria da loja: A de Apotheke, não símbolo de metrô.
    box(body, [-w*.39, 3.43, z+.22], [.62, .73, .24], '#a84842')
    plates.push({ text: 'A', x: -w*.39, y: 3.43, z: z+.35, width: .56, height: .67, color: '#a84842' })
  }
  if (watchmaker) {
    // Ausleger com mostrador circular e ponteiros, legível de longe.
    beam(body, [w*.38,3.35,z],[w*.38,3.35,z+1.12], .08,.08, iron)
    box(body, [w*.38,2.86,z+.89], [.11,.95,.95], '#82643e')
    for (const side of [-1,1]) plates.push({ text: 'Ⅻ · Ⅲ · Ⅵ · Ⅸ', x: w*.38+side*.065, y: 2.86, z: z+.89,
      width: .88, height: .88, color: '#375a55', yaw: side*Math.PI/2 })
  }
  if (inn) {
    const x = w * .36, boardZ = z + .68
    // Ausleger em ferro, duas faces da placa e cardápio junto à porta (sem cavalete no caminho).
    beam(body, [x, 3.20, z], [x, 3.20, z+1.22], .07, .07, iron)
    beam(body, [x, 3.20, z+.83], [x, 3.72, z+.07], .06, .06, iron)
    for (const dz of [-.42, .42]) box(body, [x, 2.96, boardZ+dz], [.055, .43, .05], iron)
    box(body, [x, 2.52, boardZ], [.075, .68, .96], iron)
    for (const side of [-1, 1]) plates.push({
      text: 'Weinstube', x: x+side*.043, y: 2.52, z: boardZ, width: .91, height: .63, color, yaw: side * Math.PI/2,
    })
    box(body, [1.10, 1.40, z+.15], [.79, 1.02, .15], '#624737')
    plates.push({ text: 'Speisekarte\nFlammkuchen\nZwiebelkuchen\nApfelschorle', x: 1.10, y: 1.40, z: z+.235,
      width: .73, height: .96, color: '#3b4135' })
  }
  return { piece, roof, h, peak: h + rise + .65, signY: shop ? 2.89 : 2.64, signZ: z + .26,
    signHeight: shop ? .62 : .59, signWidth: shop ? w - .60 : undefined, color, plates }
}

// Fachada de arenito em cursos, usada nos pilares do Münster e na arcada do Kaufhaus.
function stoneCourses(parts: Part[], x: number, z: number, w: number, d: number, h: number, color: string, rows = 5) {
  for (let i = 1; i < rows; i++) {
    const y = i * h / rows
    box(parts, [x, y, z], [w + .075, .045, d + .075], tint(color, .78 + (i % 3) * .08))
  }
}
function octagonRings(out: Part[], cx: number, cz: number, color: string, levels: readonly { y: number; radius: number }[],
  openwork: boolean) {
  const vertex = (i: number, y: number, radius: number): XYZ => {
    const angle = i * Math.PI / 4
    return [cx + Math.sin(angle)*radius, y, cz + Math.cos(angle)*radius]
  }
  for (let i = 0; i < levels.length; i++) {
    const { y, radius } = levels[i]
    for (let side = 0; side < 8; side++) {
      const a = vertex(side, y, radius), b = vertex(side+1, y, radius)
      beam(out, a, b, .095, .135, color)
      if (i === levels.length-1) continue
      const next = levels[i+1], c = vertex(side, next.y, next.radius), e = vertex(side+1, next.y, next.radius)
      beam(out, a, c, .13, .15, tint(color, .88 + side % 3 * .07))
      if (openwork && i < levels.length-2) {
        const mid: XYZ = [(c[0]+e[0])*.5, (c[1]+e[1])*.5, (c[2]+e[2])*.5]
        beam(out, a, mid, .075, .075, color)
        beam(out, b, mid, .075, .075, color)
      }
    }
  }
}
function roseWindow(out: Part[], x: number, y: number, z: number, radius: number, trim: string) {
  const ring: XYZ[] = [], glassFace: XYZ[] = []
  for (let i = 0; i < 12; i++) {
    const p = (j: number, r: number): XYZ => [x+Math.cos(j*Math.PI/6)*r, y+Math.sin(j*Math.PI/6)*r, z]
    const a = p(i, radius), b = p(i+1, radius), c = p(i, radius*.82), d = p(i+1, radius*.82)
    ring.push(a,b,d,a,d,c)
    glassFace.push([x,y,z-.015], c, d)
    if (i % 2 === 0) beam(out, [x,y,z+.025], c, .062, .06, trim)
  }
  face(out, glassFace, '#334d54')
  face(out, ring, trim)
}

function minster(lot: RegionLot, seed: number): BuildingDesign {
  const f = lot.finish || defaultFinish, { walls, trim, roof: tile } = f
  const { width: w, depth: d } = lot.bounds, z = d/2
  const piece = model(), roof = model(), { body, detail } = piece
  const nw = w*.61, h = 6.35, aisleH = 3.80, towerW = w*.55, towerZ = z - towerW/2
  box(body, [0, h/2, 0], [nw, h, d], walls)
  box(body, [0, aisleH/2, -.38], [w, aisleH, d-.76], tint(walls, .92))
  box(body, [0, .27, 0], [w+.03, .54, d-.67], tint(trim,.82))
  for (const side of [-1,1]) {
    box(roof.body, [side*(w+nw)/4, aisleH+.31, -.38], [(w-nw)/2+.26,.15,d-.5], tile, [0,0,-side*.30])
    for (let bay = 0; bay < 5; bay++) {
      const pos = -z+1.8+bay*(d-3.6)/5
      ogival(body, detail, [side*(w/2+.015), .89, pos], 1.38, 2.44, trim, glass, side*Math.PI/2, .15, true)
      ogival(body, detail, [side*(nw/2+.015), 4.24, pos], .94, 1.84, trim, glass, side*Math.PI/2, .12, true)
      // Contrafortes, pináculos e juntas do arenito.
      const pz = pos-1.43, sx = side*(w/2-.13)
      box(body, [sx, 1.75, pz], [.45, 3.5, .47], tint(walls,.86))
      beam(body, [sx, 3.12, pz], [side*nw/2, 4.99, pz], .29, .32, trim)
      box(body, [sx, 3.52, pz], [.57,.15,.59], trim)
      box(detail, [sx, 3.76, pz], [.25,.45,.25], walls)
    }
  }
  pitchedRoof(roof, nw, d-.55, h, 2.55, f, false)
  // Torre oeste quadrada, galeria octogonal vazada e agulha rendilhada.
  const th = 8.65
  box(body, [0, th/2, towerZ], [towerW, th, towerW], walls)
  stoneCourses(detail, 0, towerZ, towerW, towerW, th, trim, 12 + seed % 3)
  for (const x of [-towerW/2+.21, towerW/2-.21]) {
    box(body, [x, th/2, z-.05], [.42, th, .42], tint(walls,.84))
    box(body, [x, th-.18, z+.05], [.53,.20,.52], trim)
  }
  // Portal profundo e tímpano, três arquivoltas.
  ogival(body, detail, [0, .08, z+.015], 2.90, 3.74, tint(trim,.86), '#703e31', 0, .32)
  ogival(body, detail, [0, .08, z+.135], 2.27, 3.16, trim, '#51372e', 0, .22)
  ogival(body, detail, [0, .08, z+.245], 1.83, 2.74, tint(trim,.74), '#584033', 0, .12)
  for (const x of [-.56,-.19,.19,.56]) box(detail, [x, .98, z+.28], [.035,1.68,.035], '#795544')
  box(detail, [0,1.01,z+.34], [.08,.14,.08], '#cfad6f')
  roseWindow(body, 0, 5.12, z+.08, 1.02, trim)
  ogival(body, detail, [0, 6.40, z+.03], 1.28, 1.89, trim, '#414947', 0, .13, true)
  const belfryR = towerW*.43, galleryTop = 11.22
  box(body, [0,th-.06,towerZ], [towerW+.15,.22,towerW+.16], trim)
  // Octógono campanário de pedra com janelas ogivais; só a galeria e a flecha
  // acima são vazadas. A transição em arenito dá massa à torre, não um andaime.
  const bellTop = 10.63
  round(body, [0,(th+bellTop)/2,towerZ], [belfryR, bellTop-th, belfryR], walls, shapes.octagon)
  const inradius = belfryR * Math.cos(Math.PI/8)
  for (let faceIndex=0;faceIndex<8;faceIndex++) {
    const angle=(faceIndex+.5)*Math.PI/4
    ogival(body, detail, [Math.sin(angle)*(inradius+.018),th+.21,towerZ+Math.cos(angle)*(inradius+.018)],
      .85,1.62,trim,'#424745',angle,.11,true)
  }
  round(body, [0,bellTop,towerZ], [belfryR+.09,.16,belfryR+.09],trim,shapes.octagon)
  octagonRings(body, 0, towerZ, trim, [
    { y: bellTop+.08, radius: belfryR }, { y: galleryTop, radius: belfryR*.94 },
  ], false)
  // Torres menores de canto não competem com a flecha única.
  for (const x of [-1,1]) for (const zz of [-1,1]) {
    const atX = x*towerW*.40, atZ = towerZ+zz*towerW*.40
    box(body, [atX,th+.61,atZ], [.37,1.25,.37], walls)
    round(body, [atX,th+1.48,atZ], [.29,.75,.29], trim, shapes.cone)
  }
  const tip = 15.40
  octagonRings(roof.body, 0, towerZ, trim, [
    { y: galleryTop, radius: belfryR*.92 }, { y: 12.6, radius: belfryR*.62 },
    { y: 14.0, radius: belfryR*.31 }, { y: 15.0, radius: .19 }, { y: tip, radius: .035 },
  ], true)
  beam(roof.body, [0,tip-.03,towerZ], [0,tip+.46,towerZ], .055,.055,'#6f654d')
  // A volumetria da torre é maior que a nave; usa seu próprio envelope na colisão de câmera.
  const volume = (cx: number, cz: number, width: number, depth: number, low: number, high: number) =>
    new T.Box3(new T.Vector3(cx-width/2,low,cz-depth/2), new T.Vector3(cx+width/2,high,cz+depth/2))
  const cameraBoxes = [
    volume(0,0,w+.18,d+.18,0,aisleH+.50),
    volume(0,0,nw+.44,d+.44,0,h+2.60),
    volume(0,towerZ,towerW+.25,towerW+.25,0,galleryTop),
    volume(0,towerZ,belfryR*2+.1,belfryR*2+.1,galleryTop,tip+.49),
  ]
  return { piece, roof, h: galleryTop, peak: tip+.49, cameraBoxes, signY: 3.90, signZ: z+.19, signWidth: 4.37,
    signHeight: .67, color: '#604434' }
}

// O térreo do Kaufhaus é uma loggia: pilares, vãos e parede/porta recessada.
// Os avatares ficam na calçada; o lote inteiro protege o interior em qualquer LOD.
function arcadedHall(lot: RegionLot, seed: number): BuildingDesign {
  const f = lot.finish || defaultFinish, { walls, trim } = f
  const { width: w, depth: d } = lot.bounds, z = d/2
  const piece = model(), roof = model(), { body, detail } = piece
  const archH = 3.12, upper = 3.25, h = upper + (lot.floors-1)*1.80, recess = .72
  const lowerZ = z-recess
  box(body, [0,upper/2,-recess/2], [w,upper,d-recess], tint(walls,.80))
  box(body, [0,(h+upper)/2,0], [w,h-upper,d], walls)
  box(body, [0,upper,0], [w+.18,.21,d+.20], trim)
  box(body, [0,h-.12,0], [w+.24,.21,d+.24], tint(trim,1.08))
  box(body, [0,.07,z-.24], [w,.14,.70], tint(trim,.81))
  ogival(body, detail, [0,.12,lowerZ+.03], 1.64,2.60, trim, '#553931',0,.16)
  const bays = 5, span = w/bays, archW = span-.24
  for (let i = 0; i < bays; i++) {
    const x = (i-(bays-1)/2)*span
    ogival(body, detail, [x,.14,z+.025], archW, archH, trim, null, 0,.18)
    if (i !== 2) ogival(body, detail, [x,.60,lowerZ+.025], archW*.68,2.04, tint(trim,.81), glass,0,.12,true)
    const top = ogive(archW, archH)
    // Fecha somente o tímpano acima do arco, sem pintar o vão de preto.
    const curve = top.slice(2).map(([px,py]) => [x+px,.14+py] as XY)
    const panels: XYZ[] = []
    for (let j = 1; j < curve.length; j++) {
      const a = curve[j], b = curve[j-1]
      panels.push([a[0],a[1],z],[b[0],b[1],z],[b[0],upper,z],
        [a[0],a[1],z],[b[0],upper,z],[a[0],upper,z])
    }
    face(body,panels,walls)
    if (i === 0) box(body,[x-span/2+.08,upper/2,z-.13],[.28,upper,.38],walls)
    box(body,[x+span/2-.03,upper/2,z-.10],[.27,upper,.34],walls)
  }
  for (let i = 0; i < 4; i++) {
    const x = (i-1.5)*w*.16
    ogival(body, detail, [x,4.03,z+.03], 1.20,2.20,trim, glass,0,.13,true)
    // Quatro nichos/figuras estilizados dos Habsburgo, sem escultura importada.
    const nicheX = [-.34,-.16,.16,.34][i]*w
    ogival(body, detail, [nicheX,4.02,z+.03], .56,1.17,trim,tint(walls,.75),0,.07)
    box(body,[nicheX,4.10,z+.16],[.32,.16,.30],trim)
    round(body,[nicheX,4.40,z+.21],[.12,.43,.13],tint(trim,.96),shapes.taper)
    round(body,[nicheX,4.68,z+.21],[.11,.12,.11],trim,shapes.rock)
  }
  pitchedRoof(roof,w,d,h,2.18,f,true)
  for (const side of [-1,1]) {
    const x = side*(w/2-.60), zz = z+.16
    round(body,[x,4.80,zz],[.79,2.98,.79],walls,shapes.octagon)
    round(body,[x,3.40,zz],[.89,.26,.89],trim,shapes.taper)
    round(body,[x,6.24,zz],[.94,.22,.94],trim,shapes.octagon)
    ogival(body,detail,[x,4.35,zz+.745],.72,1.50,trim,glass,0,.10,true)
    const baseY = 6.34, radius = .96, topY = h+1.37
    // Telhas policromas em faixas geométricas, inclinadas com a cobertura.
    for (let i=0;i<8;i++) {
      const point = (j: number, y: number, r: number): XYZ => [x+Math.sin(j*Math.PI/4+.39)*r,y,zz+Math.cos(j*Math.PI/4+.39)*r]
      const bands = ['#796642','#5b7764','#b08347','#87513c']
      for (let row=0;row<4;row++) {
        const t=row/4, u=(row+1)/4
        const a=point(i,T.MathUtils.lerp(baseY,topY,t),radius*(1-t))
        const b=point(i+1,T.MathUtils.lerp(baseY,topY,t),radius*(1-t))
        const c=point(i,T.MathUtils.lerp(baseY,topY,u),radius*(1-u))
        const e=point(i+1,T.MathUtils.lerp(baseY,topY,u),radius*(1-u))
        face(roof.body,[a,b,e,a,e,c],bands[(i+row+seed)%4])
      }
    }
    round(roof.body,[x,topY+.07,zz],[.11,.14,.11],trim,shapes.rock)
  }
  const cameraBoxes = [new T.Box3(new T.Vector3(-w/2-.26,0,-z-.26),new T.Vector3(w/2+.26,h+2.24,z+.26))]
  for(const side of [-1,1]) {
    const x=side*(w/2-.60)
    cameraBoxes.push(new T.Box3(new T.Vector3(x-1,3.25,z-.85),new T.Vector3(x+1,h+1.6,z+1.18)))
  }
  return { piece,roof,h,peak:h+2.23,cameraBoxes,signY:3.60,signZ:z+.18,signWidth:6.9,signHeight:.70,color:'#6e3029',
    plates: [{ text: 'Ausstellung', x: 1.08, y: 1.55, z: lowerZ+.16, width: .94, height: .34, color: '#624538' }] }
}
