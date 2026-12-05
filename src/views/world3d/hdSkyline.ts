// W21 (#145): fachadas e telhados ao fundo, agrupados por quarteirão. A cidade jogável não entra nessa malha.
import { buildMunster, munsterSpot } from './munster'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Box, World } from '../../lib/world/worlds'
import { loadKit, pbrImage } from './build'
import { facade, rnd, tiles } from './textures'

const cell = 256
const atlasSize = cell * 4

function skylineAtlas(spanish: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = atlasSize
  const ctx = canvas.getContext('2d')!
  const walls = spanish
    ? ['#bd9a7e', '#ad7d64', '#c3a983', '#b78c70', '#c1a493', '#a88768']
    : ['#b8a68e', '#a39b88', '#b69d91', '#c3b398', '#b2a093', '#a9957a']
  const roofs = spanish ? ['#98634e', '#845644', '#a17158'] : ['#735549', '#806053', '#6d635e']
  const origin = (slot: number) => [(slot % 4) * cell, Math.floor(slot / 4) * cell] as const
  const stone = pbrImage('cobble')
  for (const [i, color] of walls.entries()) {
    const style = !spanish && (i === 1 || i === 5) ? 'fachwerk' : 'plain'
    const texture = facade(style, i % 2 ? 7 : 9, 9, 3, color, true, i + 1)
    const [x, y] = origin(i)
    ctx.save()
    ctx.filter = 'saturate(0.7) brightness(0.91)'
    ctx.drawImage(texture.image, x, y, cell, cell)
    ctx.filter = 'none'
    if (stone) {
      ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.31
      ctx.drawImage(stone, 10 + i * 23, 25 + i * 14, 275, 308, x, y, cell, cell)
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1
    }
    const shade = ctx.createLinearGradient(x, y + cell * 0.57, x, y + cell)
    shade.addColorStop(0, 'rgba(84,72,61,0)')
    shade.addColorStop(1, 'rgba(64,59,52,0.28)')
    ctx.fillStyle = shade; ctx.fillRect(x, y, cell, cell)
    ctx.restore()
    texture.userData.rough.dispose()
    texture.dispose()
    ctx.fillStyle = color
    ctx.fillRect(...origin(i + 10), cell, cell)
  }
  for (const [i, color] of [...roofs, spanish ? '#876557' : '#52615f'].entries()) {
    const texture = tiles(color)
    ctx.drawImage(texture.image, ...origin(i + 6), cell, cell)
    texture.dispose()
  }
  // Os campanários reutilizam a célula de reboco, com uma abertura alta em arco.
  const [x, y] = origin(15)
  ctx.fillStyle = spanish ? '#c4ad94' : '#b8b1a6'
  ctx.fillRect(x, y, cell, cell)
  ctx.fillStyle = 'rgba(86,71,57,.25)'; ctx.fillRect(x, y + 53, cell, 7)
  ctx.fillStyle = '#544b45'
  ctx.beginPath(); ctx.roundRect(x + 92, y + 83, 72, 100, [36, 36, 0, 0]); ctx.fill()
  ctx.fillStyle = '#756759'; ctx.fillRect(x + 125, y + 93, 6, 84)
  ctx.fillStyle = 'rgba(70,60,50,.3)'; ctx.fillRect(x + 78, y + 183, 100, 8)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

type Point = [number, number, number]

/** Fachadas, empenas e águas como planos texturizados em um único buffer por rua. */
function streetMesh(x: number, z: number, yaw: number) {
  const p: number[] = [], uv: number[] = []
  const transform = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z)
  const vert = (pos: Point, u: number, v: number, slot: number) => {
    p.push(...pos)
    uv.push(((slot % 4) * cell + 4 + u * (cell - 8)) / atlasSize,
      ((3 - Math.floor(slot / 4)) * cell + 4 + v * (cell - 8)) / atlasSize)
  }
  const quad = (a: Point, b: Point, c: Point, d: Point, slot: number) => {
    vert(a, 0, 0, slot); vert(b, 1, 0, slot); vert(c, 1, 1, slot)
    vert(a, 0, 0, slot); vert(c, 1, 1, slot); vert(d, 0, 1, slot)
  }
  const triangle = (a: Point, b: Point, top: Point, slot: number) => {
    vert(a, 0, 0, slot); vert(b, 1, 0, slot); vert(top, 0.5, 1, slot)
  }
  const wall = (left: number, right: number, front: number, back: number, bottom: number, top: number, slot: number) => {
    quad([left, bottom, front], [right, bottom, front], [right, top, front], [left, top, front], slot)
    quad([right, bottom, front], [right, bottom, back], [right, top, back], [right, top, front], slot)
    quad([left, bottom, back], [left, bottom, front], [left, top, front], [left, top, back], slot)
    quad([right, bottom, back], [left, bottom, back], [left, top, back], [right, top, back], slot)
  }
  return {
    house(center: number, front: number, w: number, d: number, eaves: number, ridge: number, facadeSlot: number, roof: number, frontGable: boolean) {
      const l = center - w / 2, r = center + w / 2, b = front - d, m = (front + b) / 2
      wall(l, r, front, b, -0.08, eaves, facadeSlot)
      const plaster = 10 + facadeSlot % 5
      if (frontGable) {
        quad([r + 0.22, eaves, front + 0.2], [r + 0.22, eaves, b - 0.2],
          [center, ridge, b - 0.2], [center, ridge, front + 0.2], roof)
        quad([l - 0.22, eaves, b - 0.2], [l - 0.22, eaves, front + 0.2],
          [center, ridge, front + 0.2], [center, ridge, b - 0.2], roof)
        triangle([l, eaves, front], [r, eaves, front], [center, ridge, front], plaster)
        triangle([r, eaves, b], [l, eaves, b], [center, ridge, b], plaster)
        return
      }
      quad([l - 0.22, eaves - 0.08, front + 0.2], [r + 0.22, eaves - 0.08, front + 0.2],
        [r + 0.22, ridge, m], [l - 0.22, ridge, m], roof)
      quad([r + 0.22, eaves - 0.08, b - 0.2], [l - 0.22, eaves - 0.08, b - 0.2],
        [l - 0.22, ridge, m], [r + 0.22, ridge, m], roof)
      triangle([r, eaves, front], [r, eaves, b], [r, ridge, m], plaster)
      triangle([l, eaves, b], [l, eaves, front], [l, ridge, m], plaster)
    },
    tower(center: number, front: number, spanish: boolean) {
      const h = spanish ? 19.1 : 20.2, w = spanish ? 5.5 : 4.1
      const l = center - w / 2, r = center + w / 2, b = front - w
      wall(l, r, front, b, -0.08, h - 5.5, 14)
      wall(l - 0.26, r + 0.26, front + 0.26, b - 0.26, h - 5.5, h, 15)
      const tip: Point = [center, h + (spanish ? 3.1 : 7.3), (front + b) / 2]
      const a: Point = [l - 0.5, h, front + 0.5], c: Point = [r + 0.5, h, front + 0.5]
      const d: Point = [r + 0.5, h, b - 0.5], e: Point = [l - 0.5, h, b - 0.5]
      for (const [u, v] of [[a, c], [c, d], [d, e], [e, a]]) triangle(u, v, tip, 9)
      const y = tip[1], z = tip[2]
      quad([center - 0.07, y, z], [center + 0.07, y, z], [center + 0.07, y + 1.25, z], [center - 0.07, y + 1.25, z], 9)
      quad([center - 0.41, y + 0.77, z], [center + 0.41, y + 0.77, z], [center + 0.41, y + 0.93, z], [center - 0.41, y + 0.93, z], 9)
    },
    geometry() {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      g.computeVertexNormals()
      return g.applyMatrix4(transform)
    },
    box(l: number, r: number, f: number, b: number, h: number) {
      const bounds = new THREE.Box3(new THREE.Vector3(l, 0, b), new THREE.Vector3(r, h, f)).applyMatrix4(transform)
      return { x0: bounds.min.x, z0: bounds.min.z, x1: bounds.max.x, z1: bounds.max.z, h }
    },
  }
}

type Tree = { x: number; z: number; h: number; pine: boolean; angle: number; tint: number }
async function addTrees(group: THREE.Group, trees: Tree[], base: string, alive: () => boolean) {
  const kits = await Promise.all([loadKit('tree-oak', base), loadKit('tree-pine', base)])
  if (!alive()) return
  const sources = kits.map(kit => {
    const root = kit?.scene
    const parts: { geometry: THREE.BufferGeometry; foliage: boolean }[] = []
    if (!root) return { parts, scale: 0, floor: 0 }
    root.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(root)
    root.traverse(o => {
      const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>
      if (!m.isMesh) return
      const geometry = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      const position = geometry.getAttribute('position')
      // O kit usa coordenadas de 16 bits normalizadas. Decodifica antes de gravar posições em metros.
      const vertices = new Float32Array(position.count * 3)
      const point = new THREE.Vector3()
      for (let i = 0; i < position.count; i++) point.fromBufferAttribute(position, i).toArray(vertices, i * 3)
      geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
      geometry.deleteAttribute('normal')
      geometry.applyMatrix4(m.matrixWorld)
      geometry.computeVertexNormals()
      parts.push({ geometry, foliage: m.material.name.startsWith('leafs') })
    })
    return { parts, scale: 1 / Math.max(bounds.max.y - bounds.min.y, 0.01), floor: bounds.min.y }
  })
  const pieces: THREE.BufferGeometry[] = []
  for (const tree of trees) {
    const { parts, scale, floor } = sources[Number(tree.pine)]
    for (const { geometry, foliage } of parts) {
      const g = geometry.clone().translate(0, -floor, 0)
      const size = tree.h * scale
      g.scale(size, size, size).rotateY(tree.angle).translate(tree.x, -0.02, tree.z)
      const c = new THREE.Color(foliage ? (tree.pine ? '#51604d' : '#636e49') : '#64564b').multiplyScalar(tree.tint)
      const n = g.getAttribute('position').count
      const colors = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) c.toArray(colors, i * 3)
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      pieces.push(g)
    }
  }
  for (const { parts } of sources) for (const { geometry } of parts) geometry.dispose()
  if (!pieces.length) return
  const g = mergeGeometries(pieces)
  pieces.forEach(p => p.dispose())
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }))
  mesh.name = 'árvores do kit no entorno'
  group.add(mesh)
}

export function createHdSkyline(w: World, base: string, alive: () => boolean) {
  const group = new THREE.Group()
  group.name = 'quarteirões fora do mapa HD'
  const spanish = w.code === 'es', random = rnd(spanish ? 492 : 246)
  const material = new THREE.MeshStandardMaterial({ map: skylineAtlas(spanish), roughness: 1 })
  const blockers: (Box & { h: number })[] = []
  const trees: Tree[] = [
    { x: 9.6, z: -31.15, h: 5.9, pine: false, angle: 0.4, tint: 0.97 },
    { x: 18.9, z: -33.8, h: 6.4, pine: false, angle: 0.8, tint: 1.05 },
    { x: -10.5, z: -30.9, h: 6.2, pine: false, angle: 1.3, tint: 1.05 },
    { x: 8.1, z: 29.8, h: 5.2, pine: false, angle: 1.2, tint: 1.05 },
    { x: -11.4, z: 29.6, h: 6.4, pine: true, angle: 0.6, tint: 0.92 },
    { x: 32.1, z: 12.7, h: 6.3, pine: false, angle: 1.5, tint: 1 },
  ]
  for (const [side, yaw] of [0, -Math.PI / 2, Math.PI, Math.PI / 2].entries()) {
    const along = side % 2 ? w.D / 2 : w.W / 2
    const away = side % 2 ? w.W / 2 : w.D / 2
    for (const far of [false, true]) {
      const setback = far ? 36 : 16
      const radius = away + setback
      const x = -Math.sin(yaw) * radius, z = -Math.cos(yaw) * radius
      const result = streetMesh(x, z, yaw)
      const span = along + setback + (side % 2 ? 0 : 4)
      for (let left = -span; left < span;) {
        const remaining = span - left
        const width = remaining < 13 ? remaining : 6.4 + random() * 6.5
        if (width < 2.7) break
        const center = left + width / 2
        const front = (random() - 0.5) * (far ? 5 : 2.6), d = 5.3 + random() * 3.4
        const eaves = 7.4 + random() * (far ? 7.1 : 4.4), ridge = eaves + (spanish ? 1.1 : 2.6) + random() * 2.7
        const wall = Math.floor(random() * 6), roof = 6 + Math.floor(random() * 3)
        result.house(center, front, width, d, eaves, ridge, wall, roof, !spanish && wall % 3 === 1)
        if (!far) blockers.push(result.box(left, left + width, front + 0.22, front - d - 0.2, ridge))
        if (!far && random() > 0.17) {
          const a = center + (random() - 0.5) * width, b = front + 2.35 + random() * 2.65
          trees.push({
            x: x + a * Math.cos(yaw) + b * Math.sin(yaw), z: z - a * Math.sin(yaw) + b * Math.cos(yaw),
            h: 4.7 + random() * 3.1, angle: random() * Math.PI, pine: random() > 0.7, tint: 0.72 + random() * 0.46,
          })
        }
        left += width + (far ? 0 : 0.45 + random() * 1.4)
      }
      // na Altstadt alemã a torre genérica sai: o Münster (munster.ts) é o único campanário, longe e à direita
      if (far && spanish) result.tower((side < 2 ? 1 : -1) * (10 + random() * 16), 3.2, spanish)
      else if (far) random()   // mantém a sequência do sorteio das casas igual à de antes
      const mesh = new THREE.Mesh(result.geometry(), material)
      mesh.name = 'fachadas e telhados do horizonte'
      group.add(mesh)
    }
  }

  if (!spanish) {
    const m = buildMunster(), at = munsterSpot()
    m.position.set(at.x, -0.1, at.z); m.rotation.y = Math.atan2(-at.x, -at.z)   // fachada da torre virada para a praça
    group.add(m)
  }
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(210, 210), new THREE.MeshStandardMaterial({ color: '#827c71', roughness: 1 }))
  backdrop.rotation.x = -Math.PI / 2; backdrop.position.y = -0.065
  backdrop.name = 'base dos quarteirões'; group.add(backdrop)
  const ready = addTrees(group, trees, base, alive)
  return { group, blockers, ready }
}
