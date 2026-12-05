import * as T from 'three'
import type { Point, RegionProp } from '../../../lib/world/region'
import { arenaWalls } from '../../../lib/world/worlds'
import { canopy } from './buildings'
import { beam, box, face, geometry, model, placement, round, shapes, type Model, type Part } from './paint'

const timber = '#74503b', dark = '#404b42', stone = '#bbaa8e', sandstone = '#cfb08a'
const foliage = ['#627a43', '#7c914e', '#94a15c', '#526b46']
const fruit = ['#ad593f', '#d2a342', '#7f9851', '#df8252', '#b6654b']

export const instancedKinds = new Set(['tree', 'pine', 'bush', 'bench', 'lamp', 'flower'])

export function tree(pine = false, low = false): Part[] {
  const body: Part[] = []
  round(body, [0, 1.68, 0], [0.23, 3.35, 0.23], '#6c563c', shapes.pole)
  if (pine) {
    for (let i = 0; i < (low ? 3 : 5); i++) {
      const t = i / (low ? 3 : 5)
      const w = 1.34 - t * 0.97
      round(body, [0, 2.14 + t * 2.65, 0], [w, 1.64 - t * 0.3, w], foliage[3 - i % 3], shapes.cone)
    }
    return body
  }
  for (const [x, y, z, w, color] of [
    [0, 3.29, 0, 1.18, 3], [-0.74, 3.64, 0.08, 0.86, 0], [0.68, 3.84, 0.12, 0.85, 1],
    [-0.10, 4.35, -0.3, 1.03, 2], [0.15, 3.48, 0.66, 0.81, 1], [0.13, 3.65, -0.78, 0.81, 0],
    [-0.47, 4.12, 0.48, 0.79, 2], [0.55, 4.27, -0.35, 0.69, 1],
  ].slice(0, low ? 4 : 8)) {
    round(body, [x, y, z], [w, w * 0.85, w * 0.95], foliage[color], low ? shapes.rock : shapes.leaf)
  }
  if (!low) {
    beam(body, [0, 1.73, 0], [-0.69, 3.25, 0.10], 0.16, 0.15, '#675038')
    beam(body, [0, 2.09, 0], [0.59, 3.46, -0.01], 0.14, 0.13, '#756041')
  }
  return body
}

function bench(body: Part[]) {
  for (const x of [-0.68, 0.68]) {
    box(body, [x, 0.21, 0.02], [0.10, 0.42, 0.46], dark)
    box(body, [x, 0.55, -0.19], [0.07, 0.63, 0.09], dark, [0.09, 0, 0])
    box(body, [x, 0.67, 0.0], [0.075, 0.065, 0.39], dark)
  }
  for (const z of [-0.15, 0, 0.15]) box(body, [0, 0.42, z], [1.68, 0.07, 0.135], timber)
  for (const y of [0.64, 0.80]) box(body, [0, y, -0.22], [1.68, 0.124, 0.055], '#9c6d49', [0.1, 0, 0])
}

function lamp(body: Part[]) {
  round(body, [0, 0.12, 0], [0.19, 0.24, 0.19], dark, shapes.octagon)
  round(body, [0, 1.43, 0], [0.072, 2.78, 0.072], '#3a4a43', shapes.pole)
  round(body, [0, 2.69, 0], [0.13, 0.16, 0.13], '#535e4c', shapes.octagon)
  box(body, [0, 2.86, 0], [0.25, 0.33, 0.25], '#ffe0a1')
  for (const x of [-0.13, 0.13]) for (const z of [-0.13, 0.13]) box(body, [x, 2.86, z], [0.038, 0.37, 0.038], dark)
  round(body, [0, 3.08, 0], [0.24, 0.17, 0.24], dark, shapes.cone)
  round(body, [0, 3.19, 0], [0.06, 0.08, 0.06], '#a78b59', shapes.pole)
}

export function propModel(kind: string, seed = 0): Model {
  if (kind.startsWith('markt-')) return marketStand(kind.slice(6), seed)
  const piece = model(), { body, detail } = piece
  switch (kind) {
    case 'fischbrunnen':
    case 'fountain': {
      round(body, [0, 0.10, 0], [1.95, 0.20, 1.95], '#a38f72', shapes.octagon)
      round(body, [0, 0.29, 0], [1.78, 0.42, 1.78], '#c6b38e', shapes.octagon)
      for (let i = 0; i < 8; i++) {
        const angle = Math.PI * (i + 0.5) / 4
        const x = Math.sin(angle) * 1.62, z = Math.cos(angle) * 1.62
        box(body, [x, 0.49, z], [1.37, 0.24, 0.24], sandstone, [0, angle, 0])
        box(detail, [x * 1.027, 0.33, z * 1.027], [1.29, 0.05, 0.06], '#e2c5a0', [0, angle, 0])
      }
      round(body, [0, 0.47, 0], [0.46, 0.30, 0.46], sandstone, shapes.octagon)
      round(body, [0, 1.03, 0], [0.25, 1.22, 0.25], stone, shapes.pole)
      round(body, [0, 1.54, 0], [0.53, 0.15, 0.53], sandstone, shapes.taper)
      round(body, [0, 1.66, 0], [0.55, 0.11, 0.55], '#c8bb99', shapes.round)
      round(body, [0, 1.82, 0], [0.16, 0.29, 0.16], '#a6a08a', shapes.octagon)
      round(body, [0, 2.06, 0], [0.21, 0.22, 0.21], '#6f8271', shapes.rock)
      if (kind === 'fischbrunnen') {
        round(body, [0, 2.52, 0], [.21,.84,.21], sandstone, shapes.octagon)
        for (let i=0;i<4;i++) {
          const a=i*Math.PI/2, x=Math.sin(a)*.34, z=Math.cos(a)*.34
          round(body,[x,2.31,z],[.14,.45,.15],stone,shapes.taper)
          round(detail,[x,2.59,z],[.11,.13,.11],sandstone,shapes.rock)
        }
        round(body, [0, 3.05, 0], [.38,.25,.38], sandstone, shapes.octagon)
        round(body, [0, 3.47, 0], [.29,.65,.29], '#817d66', shapes.cone)
      }
      break
    }
    case 'bench': bench(body); break
    case 'lamp': lamp(body); break
    case 'tree': body.push(...tree()); break
    case 'pine': body.push(...tree(true)); break
    case 'bush':
      for (let i = 0; i < 4; i++) round(body, [(i - 1.5) * 0.19, 0.23 + i % 2 * 0.11, 0], [0.25, 0.24, 0.28], foliage[i], shapes.rock)
      break
    case 'flower':
      box(body, [0, 0.085, 0], [0.70, 0.17, 0.34], '#9a644b')
      box(body, [0, 0.17, 0], [0.71, 0.034, 0.34], '#625239')
      for (let i = 0; i < 7; i++) {
        const x = (i % 4 - 1.5) * 0.16, z = i < 4 ? 0.07 : -0.08
        round(body, [x, 0.234, z], [0.10, 0.092, 0.095], foliage[i % 4], shapes.rock)
        round(body, [x, 0.312, z], [0.044, 0.035, 0.044], ['#b45f53', '#ebca81', '#f0e1c0'][i % 3], shapes.rock)
      }
      break
    case 'herb-stall':
    case 'stall': {
      const herbs = kind === 'herb-stall'
      for (const x of [-1.65, 1.65]) for (const z of [-0.70, 0.76])
        box(body, [x, 1.20, z], [0.09, 2.40, 0.095], timber)
      box(body, [0, 0.51, 0.11], [3.35, 0.99, 1.06], '#866045')
      box(body, [0, 1.01, 0.15], [3.55, 0.12, 1.19], '#ba8d60')
      canopy(body, 0, 2.39, -1.04, 3.72, herbs ? '#607e62' : '#a75e49', 2.02)
      for (let i = 0; i < 6; i++) {
        const x = (i - 2.5) * 0.50
        box(body, [x, 1.10, 0.31], [0.43, 0.14, 0.48], '#d0a576')
        for (let j = 0; j < 5; j++) round(detail, [x + (j % 3 - 1) * 0.10, 1.20 + (j % 2) * 0.018, 0.25 + Math.floor(j / 3) * 0.15], [0.083, 0.066, 0.073], (herbs ? foliage : fruit)[(i + (j === 4 ? 1 : 0)) % (herbs ? foliage.length : fruit.length)], shapes.rock)
      }
      for (const x of [-1.21, 1.21]) {
        box(detail, [x, 0.39, 0.65], [1, 0.62, 0.09], '#8d5a45')
        box(detail, [x, 0.63, 0.70], [0.93, 0.046, 0.028], '#d4a469')
      }
      break
    }
    case 'cafe':
      round(body, [0, 0.76, 0], [0.51, 0.075, 0.51], '#a17752', shapes.octagon)
      round(body, [0, 0.40, 0], [0.063, 0.76, 0.063], dark, shapes.pole)
      box(body, [0, 0.075, 0], [0.52, 0.10, 0.09], dark)
      for (const x of [-0.72, 0.72]) {
        box(body, [x, 0.42, 0], [0.34, 0.08, 0.38], '#a07150')
        box(body, [x + Math.sign(x) * .16, 0.67, 0], [0.08, 0.39, 0.38], timber)
        for (const z of [-0.14, 0.14]) box(body, [x, 0.19, z], [0.13, 0.39, 0.058], dark)
      }
      for (const x of [-0.19, 0.18]) round(detail, [x, 0.841, 0.11], [0.058, 0.09, 0.058], '#e7d7ae', shapes.octagon)
      break
    case 'planter':
      box(body, [0, 0.25, 0], [1.28, 0.48, 0.90], '#b4a083')
      box(body, [0, 0.51, 0], [1.37, 0.12, 0.98], '#cbb38c')
      for (let i = 0; i < 6; i++) {
        const x = (i % 3 - 1) * 0.40, z = i > 2 ? 0.24 : -0.24
        round(body, [x, 0.64, z], [0.29, 0.26, 0.27], foliage[i % 4], shapes.rock)
        round(detail, [x, 0.85, z], [0.094, 0.071, 0.086], ['#bd725e', '#e5ca80', '#d7cec0'][i % 3], shapes.rock)
      }
      break
    case 'stage': {
      round(body, [0, 0.19, 0], [2.20, 0.38, 2.20], stone, shapes.octagon)
      round(body, [0, 0.42, 0], [2.13, 0.13, 2.13], timber, shapes.octagon)
      for (const x of [-1.44, 1.44]) for (const z of [-1.16, 1.28]) {
        box(body, [x, 1.87, z], [0.14, 2.85, 0.14], '#684938')
        box(body, [x, 0.67, z], [0.24, 0.47, 0.24], '#b59b75')
      }
      for (const x of [-0.92, 0.92]) box(body, [x, 3.30, 0.01], [2.03, 0.15, 3.34], '#627b6e', [0, 0, x > 0 ? -0.24 : 0.24])
      beam(body, [-1.86, 3.09, 1.66], [0, 3.56, 1.66], 0.12, 0.16, timber)
      beam(body, [1.86, 3.09, 1.66], [0, 3.56, 1.66], 0.12, 0.16, timber)
      box(body, [0, 3.52, 0.01], [0.15, 0.13, 3.43], '#779182')
      round(detail, [0, 1.05, 0.58], [0.034, 1.18, 0.034], dark, shapes.pole)
      round(detail, [0, 1.65, 0.58], [0.093, 0.13, 0.093], '#6a766d', shapes.rock)
      break
    }
    case 'kiosk': {
      round(body, [0, 0.15, 0], [2.03, 0.30, 2.03], stone, shapes.octagon)
      round(body, [0, 0.32, 0], [1.92, 0.15, 1.92], '#b0967b', shapes.octagon)
      for (let i = 0; i < 8; i++) {
        const angle = (i + 0.5) * Math.PI / 4
        const x = Math.cos(angle) * 1.72, z = Math.sin(angle) * 1.72
        round(body, [x, 1.63, z], [0.08, 2.50, 0.08], '#4a645b', shapes.pole)
        round(detail, [x, 0.53, z], [0.15, 0.29, 0.15], '#7d8976', shapes.octagon)
        const next = angle + Math.PI / 4
        const dx = Math.cos(next) * 1.72, dz = Math.sin(next) * 1.72
        beam(body, [x, 2.51, z], [(x + dx) / 2, 2.83, (z + dz) / 2], 0.075, 0.085, '#527166')
        beam(body, [dx, 2.51, dz], [(x + dx) / 2, 2.83, (z + dz) / 2], 0.075, 0.085, '#527166')
      }
      round(body, [0, 2.89, 0], [2.03, 0.18, 2.03], '#486258', shapes.octagon)
      round(body, [0, 3.27, 0], [2.09, 0.70, 2.09], '#5e7d70', shapes.cone)
      round(body, [0, 3.69, 0], [0.105, 0.19, 0.105], '#bb9b60', shapes.ball)
      break
    }
    case 'stone-parapet': {
      box(body, [0, 0.37, 0], [6.4, 0.74, 0.38], '#ad9e86')
      box(body, [0, 0.76, 0], [6.51, 0.13, 0.46], '#caba9d')
      for (const x of [-3.03, 3.03]) box(body, [x, 0.42, 0], [0.43, 0.94, 0.53], stone)
      for (let i = 0; i < 10; i++) for (const side of [-1, 1]) {
        const x = (i - 4.5) * 0.58
        box(detail, [x, 0.26 + (i % 2) * 0.28, side * 0.197], [0.55, 0.23, 0.033], i % 3 ? stone : '#bca991')
      }
      break
    }
    case 'marker-post':
      box(body, [0, 0.79, 0], [0.13, 1.58, 0.13], '#675846')
      box(body, [0, 1.58, 0], [1.85, 0.42, 0.12], '#9d896e')
      break
    case 'arena':
      round(body, [0, 0.033, 0], [4.86, 0.064, 4.86], '#b89564', shapes.round)
      for (const wall of arenaWalls()) {
        box(body, [wall.x, wall.height / 2, wall.z], [wall.width, wall.height, wall.depth], stone, [0, wall.yaw, 0])
        box(body, [wall.x, wall.height + 0.048, wall.z], [wall.width + 0.04, 0.11, wall.depth + 0.11], sandstone, [0, wall.yaw, 0])
      }
      for (const z of [-1.34, 1.34]) {
        round(body, [-5.25, 1.70, z], [0.058, 3.4, 0.058], timber, shapes.pole)
        box(body, [-5.25, 2.72, z + 0.30], [0.035, 1.06, 0.65], '#8d4f45')
        box(detail, [-5.28, 2.57, z + 0.30], [0.028, 0.068, 0.63], '#d1ad72')
      }
      break
    case 'litfass':
      round(body, [0, 0.14, 0], [0.76, 0.29, 0.76], dark, shapes.round)
      round(body, [0, 1.33, 0], [0.62, 2.40, 0.62], '#697a69', shapes.round)
      round(body, [0, 2.62, 0], [0.77, 0.19, 0.77], dark, shapes.round)
      round(body, [0, 2.79, 0], [0.74, 0.28, 0.74], '#6e824e', shapes.cone)
      round(body, [0, 2.98, 0], [0.092, 0.18, 0.092], '#cba369', shapes.ball)
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3
        box(body, [Math.sin(a) * 0.56, 1.59, Math.cos(a) * 0.56], [0.57, 1.28, 0.18], ['#d8be90', '#be8a71', '#b6bd96'][i % 3], [0, a, 0])
      }
      break
    case 'baechle': baechle(body, seed); break
    case 'haltestelle': tramStop(body, detail); break
    case 'ubahn':
      box(body, [1.80, 0.035, 0], [2.42, 0.07, 3.17], '#535750')
      for (const x of [0.55, 3.05]) {
        box(body, [x, 0.19, 0], [0.22, 0.38, 3.19], stone)
        box(body, [x, 0.99, 0], [0.07, 0.065, 3.19], dark)
        for (const z of [-1.56, -0.76, 0, 0.76, 1.56]) box(body, [x, 0.66, z], [0.055, 0.68, 0.055], dark)
      }
      for (let i = 0; i < 7; i++) box(detail, [1.8, 0.078, -1.3 + i * 0.41], [2.15, 0.035, 0.13], '#8c8a7d')
      box(body, [0.45, 1.49, 1.55], [0.11, 2.97, 0.11], dark)
      break
    case 'ambulance':
    case 'car': {
      const med = kind === 'ambulance', color = med ? '#e8dec8' : '#6d817b'
      box(body, [0, 0.60, 0], [1.77, 0.77, 3.62], color)
      box(body, [0, med ? 1.49 : 1.06, med ? -0.43 : -0.11], [1.67, med ? 1.29 : 0.68, med ? 2.67 : 1.91], color)
      box(body, [0, 1.30, med ? 0.95 : 0.85], [1.60, 0.53, 0.09], '#5a7a79', [-0.36, 0, 0])
      box(body, [0, 0.54, 1.85], [1.67, 0.16, 0.10], '#b3ae94')
      for (const x of [-0.91, 0.91]) {
        for (const z of [-1.18, 1.18]) box(body, [x, 0.28, z], [0.24, 0.52, 0.56], '#3c4240', [0.24, 0, 0])
        box(detail, [x * 0.74, 0.76, 1.825], [0.26, 0.16, 0.11], '#ffe3aa')
        if (med) box(body, [x * 0.98, 0.94, -0.05], [0.038, 0.18, 3.38], '#a75b4c')
      }
      if (med) box(body, [0, 2.18, 0.41], [0.87, 0.135, 0.22], '#557b88')
      break
    }
  }
  return piece
}

export function gateway(clearance: number) {
  const piece = model(), { body, detail } = piece
  const opening = clearance + 0.54, radius = opening - 0.18, spring = 2.6
  for (const z of [-opening, opening]) {
    box(body, [0, 0.18, z], [1.07, 0.36, 0.89], '#aa9774')
    box(body, [0, 1.39, z], [0.78, 2.78, 0.69], stone)
    box(body, [0, spring, z], [0.93, 0.16, 0.79], sandstone)
    for (let i = 0; i < 6; i++) {
      const x = i % 2 ? 0.405 : -0.405
      box(detail, [x, 0.46 + i * 0.38, z], [0.048, 0.27, 0.62], i % 2 ? '#c7ad86' : '#a69073')
    }
  }
  for (let i = 0; i < 13; i++) {
    const a = (i + 0.5) * Math.PI / 13
    const z = Math.cos(a) * radius, y = spring + Math.sin(a) * radius
    box(body, [0, y, z], [i === 6 ? 0.84 : 0.71, 0.58, 0.47], i % 3 === 0 ? '#c6af86' : sandstone, [Math.PI / 2 - a, 0, 0])
  }
  // Cobertura curta de telhas com cumeeira, vista de qualquer lado da estrada.
  for (const side of [-1, 1]) box(body, [side * 0.26, spring + radius + 0.28, 0], [0.63, 0.145, 2.62], '#8e5641', [0, 0, -side * 0.25])
  box(body, [0, spring + radius + 0.45, 0], [0.13, 0.135, 2.69], '#a2644a')
  return piece
}

interface Instance {
  at: Point; y: number; yaw?: number; scale?: number
}
export function instances(g: T.BufferGeometry, material: T.Material, items: Instance[]) {
  const mesh = new T.InstancedMesh(g, material, items.length)
  mesh.receiveShadow = true
  for (const [i, item] of items.entries()) mesh.setMatrixAt(i, placement(item.at, item.y, item.yaw, item.scale))
  mesh.computeBoundingSphere()
  return mesh
}

export function plantGeometries(kind: string, external?: T.BufferGeometry) {
  return {
    near: external || geometry(propModel(kind).body),
    far: kind === 'tree' || kind === 'pine' ? geometry(tree(kind === 'pine', true)) : null,
  }
}

export function plantInstances(geometries: ReturnType<typeof plantGeometries>, material: T.Material, items: Instance[]) {
  const near = instances(geometries.near, material, items)
  const far = geometries.far ? instances(geometries.far, material, items) : null
  if (far) far.visible = false
  return { near, far }
}

export function propSign(prop: RegionProp) {
  const kind = prop.appearance.light.split('/').at(-1)!
  if (kind.startsWith('markt-')) return {
    y: 2.07, x: 0, z: 1.02, width: 3.12, height: .38, yaw: 0, color: marketColors[kind.slice(6)] || '#72543c',
  }
  switch (prop.appearance.light) {
    case 'prop/herb-stall': return { y: 2.03, x: 0, z: 0.98, width: 1.70, height: 0.39, yaw: 0, color: '#4e6c55' }
    case 'prop/stall': return { y: 2.03, x: 0, z: 0.98, width: 2.14, height: 0.38, yaw: 0, color: '#744b36' }
    case 'prop/haltestelle': return { y: 2.47, x: 0, z: .89, width: 3.58, height: .45, yaw: 0, color: '#3c564d' }
    case 'prop/stage': return { y: 2.76, x: 0, z: 1.70, width: 1.55, height: 0.44, yaw: 0, color: '#3e6356' }
    case 'prop/kiosk': return { y: 2.87, x: 1.94, z: 0, width: 1.77, height: 0.31, yaw: Math.PI / 2, color: '#426358' }
    case 'prop/litfass': return { y: 2.40, x: 0, z: 0.66, width: 0.83, height: 0.22, yaw: 0, color: '#426358' }
    case 'prop/marker-post': return { y: 1.58, x: 0, z: 0.063, width: 1.78, height: 0.37, yaw: 0, color: '#426358' }
    case 'prop/arena': return { y: 2.18, x: -5.32, z: 0, width: 1.62, height: 0.47, yaw: -Math.PI / 2, color: '#64413d' }
    case 'prop/ubahn': return { y: 2.86, x: 0.45, z: 1.65, width: 0.61, height: 0.62, yaw: 0, color: '#345d78' }
    default: return undefined
  }
}

// Münstermarkt: mesma armação, toldos e balcão; mercadoria e tecido definidos pela
// família de banca e pela semente do ponto. Sem texturas ou meshes externos.
const marketColors: Record<string, string> = {
  produce: '#aa5946', flowers: '#826a86', bread: '#ab7b3e', cheese: '#b99449',
  imbiss: '#9b483a', herbs: '#587e62', craft: '#486b7e',
}
function marketStand(goods: string, seed: number): Model {
  const piece = model(), { body, detail } = piece
  const color = marketColors[goods] || '#986f48'
  const post = seed % 2 ? '#826049' : '#a38b66'
  for (const x of [-1.68,1.68]) for (const z of [-.73,.73])
    box(body,[x,1.15,z],[.075,2.30,.075],post)
  box(body,[0,.51,.16],[3.37,.99,.99],timber)
  box(body,[0,.98,.16],[3.48,.12,1.02],'#c49968')
  // Lona de duas águas: faixas como faces (não caixas sobrepostas).
  const bands = 10
  for (let i=0;i<bands;i++) {
    const a = (i/bands-.5)*3.72, b = ((i+1)/bands-.5)*3.72
    const stripe = (i+seed)%2 ? '#f1e6ca' : color
    for (const side of [-1,1]) {
      const z = side*.98
      face(body, [[a,2.67,0],[b,2.67,0],[b,2.24,z],
        [a,2.67,0],[b,2.24,z],[a,2.24,z]], stripe)
      // Lona visível também por baixo, sem material transparente ou outro passe.
      face(body, [[a,2.67,0],[b,2.24,z],[b,2.67,0],
        [a,2.67,0],[a,2.24,z],[b,2.24,z]], stripe)
    }
    face(body, [[a,2.02,.99],[b,2.02,.99],[b,2.25,.99],[a,2.02,.99],[b,2.25,.99],[a,2.25,.99]], stripe)
  }
  box(body,[0,2.07,.995],[3.18,.41,.04],color)
  for (let i=0;i<3;i++) {
    const x = (i-1)*1.07
    box(body,[x,.42,.666],[1.02,.55,.045],seed%2 ? '#8e6447' : '#9d7453')
    box(detail,[x,.64,.694],[.93,.05,.025],'#c39663')
    if (goods === 'imbiss') {
      box(body,[x,1.10,.22],[.95,.15,.61],'#4c5149')
      for(let j=0;j<4;j++)
        box(detail,[x+(j-1.5)*.18,1.21,.23],[.095,.085,.46],j===0?'#d1a15b':'#a64b31',[0,.09*(i-1),0])
      continue
    }
    if (goods === 'craft' || goods === 'flowers') {
      for (let j=0;j<3;j++) {
        const bx=x+(j-1)*.29, h=.19+(j%2)*.1
        const palette = ['#b7684b','#cca572','#77898a']
        round(body,[bx,1.06+h/2,.28],[.126,h,.126],palette[(i+j+seed)%3],shapes.taper)
        if(goods==='flowers') {
          round(detail,[bx,1.25+h,.28],[.13,.18,.12],foliage[(i+j)%4],shapes.rock)
          round(detail,[bx,1.39+h,.28],[.10,.10,.10],['#d27f85','#ead39a','#cbc3df'][(i+j)%3],shapes.rock)
        } else round(detail,[bx,1.06+h,.28],[.13,.045,.13],palette[(i+j+seed)%3],shapes.octagon)
      }
      continue
    }
    box(body,[x,1.10,.25],[.92,.13,.60],'#b98b60')
    for (let j=0;j<5;j++) {
      const bx=x+(j%3-1)*.22, bz=.13+Math.floor(j/3)*.26
      const shades = goods==='bread' ? ['#b27c42','#d5ae67','#bd8e53'] :
        goods==='herbs' ? foliage : goods==='cheese' ? ['#e0be70','#e6d29e','#c9a35e'] : fruit
      if(goods==='cheese') box(detail,[bx,1.25,bz],[.19,.15,.20],shades[(i+j)%shades.length],[0,.36*(j%2),0])
      else round(detail,[bx,1.23,bz],[.105,goods==='bread'?.085:.105,goods==='bread'?.18:.105],
        shades[(seed+i*3+j)%shades.length],shapes.rock)
    }
  }
  return piece
}

// Faixa de água pouco profunda e mosaico de seixos do Reno. A superfície de
// navegação permanece a do terreno, com lábios visuais de apenas 4 cm.
function baechle(body: Part[], seed: number) {
  const length = 16.2
  box(body,[0,.009,0],[.60,.018,length],'#746c60')
  box(body,[0,.023,0],[.36,.018,length-.02],'#3d747c')
  box(body,[.06,.034,0],[.15,.004,length-.06],'#629397')
  for (const side of [-1,1]) {
    box(body,[side*.245,.039,0],[.12,.045,length],'#c0ad91')
    box(body,[side*.54,.010,0],[.46,.019,length],'#8b8271')
  }
  // Seixos planos, irregulares, com losangos claros ao longo do canal.
  const count=81, pebbles=['#d7c8ad','#b89471','#6e6961','#e1d5b8','#8f7b67']
  for (const side of [-1,1]) for(let row=0;row<2;row++) for(let i=0;i<count;i++) {
    const x=side*(.42+row*.20), z=(i+.5-count/2)*length/count
    const dx=((i*17+seed)%7-3)*.007, dz=((i*11+row*5)%7-3)*.006
    const diamond=Math.abs(i%12-6)<2+row
    const r=.082+(i%3)*.007, sx=x+dx, sz=z+dz, y=.027
    const angle=(i*13+row*7+seed)%11*.16
    const points = Array.from({length:5},(_,j)=>[sx+Math.cos(angle+j*2*Math.PI/5)*r,y,sz+Math.sin(angle+j*2*Math.PI/5)*r] as const)
    face(body, [points[0],points[2],points[1],points[0],points[3],points[2],points[0],points[4],points[3]], diamond ? '#e0cdac' : pebbles[(i+row+seed)%pebbles.length])
  }
  for (let i=0;i<18;i++) {
    const z=-length/2+.5+i*.87
    box(body,[((seed+i*7)%5-2)*.035,.039,z],[.038,.004,.39],i%3?'#78a4a1':'#acc5b7',[0,.1*(i%3-1),0])
  }
}
function tramStop(body: Part[], detail: Part[]) {
  // Abrigo compacto, poste H amarelo-verde e painel de horários. Sem escada de U-Bahn.
  box(body,[0,.065,0],[4.18,.13,1.54],'#b7a58b')
  for (const x of [-1.99,1.99]) for (const z of [-.66,.66])
    box(body,[x,1.31,z],[.09,2.55,.09],dark)
  box(body,[0,2.62,0],[4.40,.17,1.75],'#8d4d3c')
  box(body,[0,2.50,.77],[4.18,.38,.20],dark)
  // Vidro pintado: painel posterior, sem transparência que gere outro passe.
  for(const x of [-1.29,0,1.29]) {
    box(body,[x,1.42,-.695],[1.19,1.78,.05],'#7a9b97')
    box(body,[x,.48,-.69],[1.23,.17,.07],dark)
    box(detail,[x-.24,1.65,-.66],[.11,1.20,.018],'#b9c9bb',[0,0,-.18])
  }
  box(body,[0,.51,-.31],[2.72,.13,.54],timber)
  for (const x of [-1.19,1.19]) box(body,[x,.26,-.31],[.09,.48,.46],dark)
  box(body,[1.62,1.44,-.28],[.58,.88,.09],'#e5d9b7')
  for(let i=0;i<6;i++) box(detail,[1.62,1.68-i*.09,-.227],[.44,.023,.012],'#687567')
  box(body,[-1.88,2.93,.61],[.08,1.02,.08],dark)
  const disk = (radius: number, z: number, col: string) => {
    const pts: (readonly [number,number,number])[]=[]
    for(let i=0;i<16;i++) {
      const p=(j:number)=>[-1.88+Math.cos(j*Math.PI/8)*radius,3.41+Math.sin(j*Math.PI/8)*radius,z] as const
      pts.push([-1.88,3.41,z],p(i),p(i+1))
    }
    face(body,pts,col)
  }
  disk(.39,.67,'#50794d'); disk(.32,.673,'#f2d268')
  for(const x of [-1.99,-1.77]) box(body,[x,3.41,.687],[.06,.36,.02],'#41724b')
  box(body,[-1.88,3.41,.687],[.23,.058,.02],'#41724b')
}
