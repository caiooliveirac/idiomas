// W21 (#145): piso em metros para a planta compartilhada por Altstadt e Plaza Mayor.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { World } from '../../lib/world/worlds'
import { pbrMat } from './build'
import { cobble, grass, rnd } from './textures'

type Rect = readonly [west: number, north: number, east: number, south: number]
type Surface = 'cobble' | 'asphalt' | 'paving' | 'grass'
const surfaces = ['cobble', 'asphalt', 'paving', 'grass'] as const
const width: Record<Surface, number> = { cobble: 2.5, asphalt: 2.8, paving: 2, grass: 2 }
// Mantém o piso sob o disco de sombra de contato da main (y=0,015 m).
// A rua continua 4,3 cm abaixo da calçada; o meio-fio elevado contorna o canteiro.
const height: Record<Surface, number> = { cobble: 0.01, asphalt: -0.033, paving: 0.01, grass: 0.012 }

// A rua leste dobra antes da arena. As duas transversais passam atrás das fachadas.
const streets: Rect[] = [
  [-29.6, -27.5, -24.8, 25.7],
  [22.7, -27.5, 27.8, -19.6], [22.7, -10.5, 27.8, 7.4], [27.8, 2.6, 41, 7.4],
  [-24.8, -27.5, 22.7, -21.5], [-24.8, 20.5, 38, 25.7],
  [-40, -27.5, -29.6, -21.5],
]
const beds: Rect[] = [
  [-15.35, -9.05, -12.65, -7.05], [10.65, -9.05, 13.35, -7.05],
  [-7.55, 9.45, -4.5, 11.45], [13.65, 8.5, 16.35, 10.65],
  [-25.85, 7.05, -23.65, 9.35], [-25.05, -9.15, -22.9, -7],
  [22.1, -9.35, 24.85, -7.1], [25.4, 1.8, 27.8, 4.15],
]
const verges: Rect[] = [
  [-32, 18.1, -29.7, 20.6], [28.2, -21.5, 31, -10], [28.2, -7.5, 31, 0.3],
  [29.2, 8.25, 34.5, 17.5], [-19, -33, -2.25, -29], [3.2, -33, 15.5, -29], [17.2, -35.5, 20.85, -31.9],
  [-17.5, 27.2, -3.5, 31.5], [1.5, 27.2, 12.5, 31.5],
]

/** Recorta os planos antes de mesclar as malhas para que calçada e asfalto possam ter alturas diferentes. */
function without([l, t, r, b]: Rect, [x0, z0, x1, z1]: Rect): Rect[] {
  const west = Math.max(l, x0), north = Math.max(t, z0)
  const east = Math.min(r, x1), south = Math.min(b, z1)
  if (west >= east || north >= south) return [[l, t, r, b]]
  const parts: Rect[] = [[l, t, r, north], [l, south, r, b], [l, north, west, south], [east, north, r, south]]
  return parts.filter(([w, n, e, s]) => w < e && n < s)
}

function addBatch(group: THREE.Group, pieces: THREE.BufferGeometry[], material: THREE.Material, name: string) {
  const geometry = mergeGeometries(pieces)
  for (const piece of pieces) piece.dispose()
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = name
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function plane([x0, z0, x1, z1]: Rect, y: number, tile: number) {
  const w = x1 - x0, d = z1 - z0
  const geo = new THREE.PlaneGeometry(w, d, Math.ceil(w / 1.6), Math.ceil(d / 1.6))
    .rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2)
  const p = geo.getAttribute('position'), uv = geo.getAttribute('uv')
  const colors = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    // Varia a escala gradualmente, em coordenadas do mundo, sem costura entre os trechos.
    const u = x + 0.38 * Math.sin(x * 0.19 + z * 0.14)
    const v = z + 0.42 * Math.sin(z * 0.21 - x * 0.17)
    uv.setXY(i, u / tile, -v / tile)
    const wear = 0.94 + 0.075 * Math.sin(x * 0.91 - z * 0.43) * Math.cos(z * 0.65 + x * 0.27)
      + 0.055 * Math.sin(x * 0.26 + z * 0.52)
    colors.set([wear, wear, wear], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geo
}

function kerbs() {
  const stones: THREE.BufferGeometry[] = []
  const random = rnd(145)
  const edge = (x: number, z: number, length: number, northSouth: boolean, y: number) => {
    const count = Math.ceil(length / 1.12)
    const step = length / count
    for (let i = 0; i < count; i++) {
      const along = (i + 0.5) * step
      const a = northSouth ? 0.17 : step - 0.018
      const b = northSouth ? step - 0.018 : 0.17
      const stone = new THREE.BoxGeometry(a, y - height.asphalt + 0.017, b)
        .translate(x + (northSouth ? 0 : along), (y + height.asphalt - 0.017) / 2, z + (northSouth ? along : 0))
      const color = new THREE.Color('#aaa191').multiplyScalar(0.78 + random() * 0.4)
      const colors = new Float32Array(stone.getAttribute('position').count * 3)
      for (let j = 0; j < colors.length; j += 3) color.toArray(colors, j)
      stone.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      stones.push(stone)
    }
  }
  edge(-24.72, -21.45, 28.45, true, 0.07)
  edge(-24.72, 9.43, 11.0, true, 0.07)
  edge(-29.68, -21.45, 41.88, true, 0.07)
  edge(22.62, -10.5, 1.07, true, 0.07)
  edge(22.62, -7.02, 14.5, true, 0.07)
  edge(27.88, -10.5, 12.21, true, 0.07)
  edge(27.89, 2.52, 13.11, false, 0.07)
  edge(22.70, 7.48, 18.3, false, 0.07)
  edge(22.7, -10.58, 5.1, false, 0.07)
  edge(-24.71, -21.42, 47.41, false, 0.066)
  edge(-24.71, 20.42, 62.71, false, 0.066)
  for (const [x0, z0, x1, z1] of beds) {
    edge(x0, z0, x1 - x0, false, 0.105)
    edge(x0, z1, x1 - x0, false, 0.105)
    edge(x0, z0 + 0.085, z1 - z0 - 0.17, true, 0.105)
    edge(x1, z0 + 0.085, z1 - z0 - 0.17, true, 0.105)
  }
  return stones
}

function makeDecals(group: THREE.Group) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const random = rnd(145)
  // Quatro motivos no mesmo atlas: óleo/umidade, folhas, tinta e ferro.
  for (let i = 0; i < 30; i++) {
    const x = 32 + random() * 63, y = 23 + random() * 79, size = 5 + random() * 17
    const shade = ctx.createRadialGradient(x, y, 0, x, y, size)
    shade.addColorStop(0, 'rgba(38,30,24,0.54)')
    shade.addColorStop(0.6, 'rgba(48,39,30,0.2)')
    shade.addColorStop(1, 'rgba(48,39,30,0)')
    ctx.fillStyle = shade
    ctx.fillRect(x - size, y - size, size * 2, size * 2)
  }
  for (let i = 0; i < 34; i++) {
    ctx.save()
    ctx.translate(140 + random() * 102, 13 + random() * 101)
    ctx.rotate(random() * Math.PI * 2)
    const length = 3 + random() * 9
    ctx.fillStyle = ['#9a6734', '#bf8848', '#795130', '#857032'][i % 4]
    ctx.beginPath(); ctx.moveTo(-length / 2, 0)
    ctx.quadraticCurveTo(0, 3.2, length / 2, 0)
    ctx.quadraticCurveTo(0, -3.2, -length / 2, 0)
    ctx.fill()
    ctx.strokeStyle = 'rgba(68,46,25,.5)'
    ctx.beginPath(); ctx.moveTo(-length / 2, 0); ctx.lineTo(length / 2, 0); ctx.stroke()
    ctx.restore()
  }
  ctx.fillStyle = '#d5cebb'; ctx.fillRect(7, 132, 114, 120)
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 4700; i++) {
    const x = 5 + random() * 118, y = 130 + random() * 124
    const nearEdge = Math.min(x - 7, 121 - x, y - 132, 252 - y) < 4
    ctx.fillStyle = nearEdge ? 'rgba(0,0,0,.62)' : 'rgba(0,0,0,.2)'
    ctx.fillRect(x, y, 0.3 + random() * 2, 0.6 + random() * (nearEdge ? 5 : 2))
  }
  ctx.globalCompositeOperation = 'source-over'
  const circle = (r: number, fill: string) => {
    ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(192, 192, r, 0, Math.PI * 2); ctx.fill()
  }
  circle(56, '#262724'); circle(52, '#55534c'); circle(47, '#302f2c'); circle(44, '#46443d')
  ctx.save()
  ctx.beginPath(); ctx.arc(192, 192, 41, 0, Math.PI * 2); ctx.clip()
  for (let z = 152; z < 236; z += 9) for (let x = 149; x < 236; x += 10) {
    const a = x + (z % 2) * 4
    ctx.fillStyle = '#79736a'; ctx.fillRect(a, z, 6, 2)
    ctx.fillStyle = '#272823'; ctx.fillRect(a, z + 2, 6, 2)
  }
  ctx.restore()

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  const pieces: THREE.BufferGeometry[] = []
  const mark = (cell: number, x: number, z: number, w: number, d: number, y: number, yaw = 0) => {
    const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).rotateY(yaw).translate(x, y + 0.002, z)
    const uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ((cell % 2) * 128 + 2 + uv.getX(i) * 124) / 256,
      ((1 - Math.floor(cell / 2)) * 128 + 2 + uv.getY(i) * 124) / 256)
    pieces.push(g)
  }
  for (const [x, z] of [[-27.2, -12.2], [-27.2, 3.6], [25.25, -1.3]]) {
    for (let i = -3; i <= 3; i++) mark(2, x + i * 0.59, z, 0.50, 2.6, height.asphalt, i % 2 === 0 ? 0 : Math.PI)
  }
  for (const [x, z] of [[24.1, -4.5], [25.9, -8.4], [-27.1, -16.9], [-28.1, 12.8], [9.3, 23.4], [4.8, -24.1]]) {
    mark(3, x, z, 0.77, 0.77, height.asphalt, random() * Math.PI)
  }
  for (const [x, z, scale] of [[25.5, -5.6, 2.3], [-27.75, 6.7, 1.8], [25.7, 0.6, 1.3], [-26.6, -8.5, 1.5], [26.6, -9.15, 1.8], [-27.5, 17.2, 1.8]]) {
    mark(0, x, z, scale * 0.55, scale, height.asphalt, (random() - 0.5) * 0.4)
  }
  for (const [x, z] of [[-14.2, -6.5], [12.3, -6.55], [19.55, 7.15], [-14.9, 6.8], [5.2, 6.2], [-19.35, -5.1]]) {
    mark(1, x, z, 1.4, 0.8, height.cobble, random() * Math.PI)
  }
  for (const [x, z] of [[-24.15, 9.95], [22.25, -6.55], [28.45, -8.0], [15.0, 10.95], [-7.3, 12.2], [-22.85, -7.9]]) {
    mark(1, x, z, 1.22, 0.65, height.paving, random() * Math.PI)
  }
  return addBatch(group, pieces, new THREE.MeshStandardMaterial({
    map: texture, roughness: 0.9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }), 'desgaste e sinalização')
}

function lightMaterial(surface: Surface, w: World) {
  const isGrass = surface === 'grass'
  const color = { cobble: w.code === 'de' ? '#f2ede4' : w.plaza, asphalt: '#77736f', paving: '#cbc8bd', grass: w.code === 'de' ? '#ffffff' : w.ground }
  const repeat = width[surface] / (isGrass ? 4 : 1.4)
  const material = pbrMat(isGrass ? 'grass' : 'cobble', repeat, repeat, { color: color[surface], vertexColors: true })
  if (!material.map) {
    material.map = isGrass ? grass(w.ground) : cobble(w.plaza)
    material.map.repeat.set(repeat, repeat)
  }
  return material
}

export function createHdGround(w: World, hd: Set<string>, base: string) {
  const group = new THREE.Group()
  group.name = 'chão em zonas HD'
  const greens = [...beds, ...verges]
  const plaza: Rect[] = [[-21.85, -8.65, 20.35, 8.25], [-20.95, 8.25, 18.25, 8.85]]
  const carve = (land: Rect[], holes: Rect[]) => holes.reduce((plan, hole) => plan.flatMap(rect => without(rect, hole)), land)
  const lots: Record<Surface, Rect[]> = {
    paving: carve([[-49, -42, 49, 42]], [...streets, ...plaza, ...greens]),
    asphalt: carve(streets, greens),
    cobble: carve(plaza, greens),
    grass: greens,
  }
  const flatMeshes = Object.fromEntries(surfaces.map(surface => {
    const pieces = lots[surface].map(rect => plane(rect, height[surface], width[surface]))
    return [surface, addBatch(group, pieces, lightMaterial(surface, w), surface)]
  })) as Record<Surface, THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>>
  addBatch(group, kerbs(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 }), 'meios-fios')
  const decals = makeDecals(group)

  const loader = new THREE.TextureLoader()
  const light = surfaces.map(surface => flatMeshes[surface].material)
  const high = light.slice()
  let started = false, highEnabled = false, disposed = false
  // D-105 (Art Bible): em Freiburg o chão é pintado à mão (/world/arte/*.jpg, só no site); sem os arquivos, fica o PBR fotográfico.
  const painted: (THREE.MeshStandardMaterial | null)[] = surfaces.map(() => null)
  function showMaterials() {
    surfaces.forEach((surface, i) => { flatMeshes[surface].material = painted[i] || (highEnabled ? high[i] : light[i]) })
    decals.visible = highEnabled && !painted.some(Boolean)
  }
  if (w.code === 'de') {
    // tile = repetições por unidade de UV (a UV já vem em width[surface] metros): pedra de ~20 cm, textura de 2,2 m
    const paint: Record<Surface, { file: string; tile: number; tint: string }> = {
      cobble: { file: 'cobble', tile: width.cobble / 2.2, tint: '#ffffff' },
      paving: { file: 'cobble', tile: width.paving / 2.2, tint: '#efe6dc' },
      asphalt: { file: 'cobble', tile: width.asphalt / 2.2, tint: '#d9cfc8' },
      grass: { file: 'grass', tile: width.grass / 4, tint: '#ffffff' },
    }
    const cache = new Map<string, Promise<THREE.Texture | null>>()
    const load = (file: string) => {
      if (!cache.has(file)) cache.set(file, loader.loadAsync(`${base}world/arte/${file}.jpg`).then(t => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.colorSpace = THREE.SRGBColorSpace
        return t
      }).catch(() => null))
      return cache.get(file)!
    }
    surfaces.forEach((surface, i) => {
      const { file, tile, tint } = paint[surface]
      void load(file).then(tex => {
        if (!tex || disposed) return
        const map = tex.clone(); map.repeat.set(tile, tile); map.needsUpdate = true
        painted[i] = new THREE.MeshStandardMaterial({ map, color: tint, vertexColors: true, roughness: 0.95, metalness: 0 })
        showMaterials()
      })
    })
  }
  async function loadSurface(surface: Surface, i: number) {
    const files = ['c', 'n', 'arm'].map(channel => `hd/tex/ground-${surface}-${channel}.jpg`)
    if (!files.every(file => hd.has(file))) return
    const [map, normalMap, arm] = await Promise.all(files.map(file => loader.loadAsync(`${base}world/${file}`).catch(() => null)))
    if (disposed || !map || !normalMap || !arm) {
      map?.dispose(); normalMap?.dispose(); arm?.dispose()
      return
    }
    for (const texture of [map, normalMap, arm]) {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping
      texture.anisotropy = 8
    }
    map.colorSpace = THREE.SRGBColorSpace
    const color = { cobble: w.code === 'de' ? '#f5f0e9' : '#f5e9d8', asphalt: '#e2e0db', paving: '#eee7db', grass: '#dfe1c8' }
    const relief = surface === 'asphalt' ? 0.42 : surface === 'cobble' ? 0.68 : 0.56
    high[i] = new THREE.MeshStandardMaterial({
      color: color[surface], vertexColors: true, map, normalMap, normalScale: new THREE.Vector2(relief, relief),
      roughness: 1, roughnessMap: arm, aoMap: arm, aoMapIntensity: 0.7,
    })
    showMaterials()
  }
  return {
    group,
    setHigh(value: boolean) {
      highEnabled = value
      showMaterials()
      if (value && !started) {
        started = true
        surfaces.forEach((surface, i) => { void loadSurface(surface, i) })
      }
    },
    dispose() {
      disposed = true
      // O motor recolhe os materiais montados na cena. Libera também os da outra qualidade.
      const seen = new Set(surfaces.map(surface => flatMeshes[surface].material))
      for (const material of new Set([...light, ...high, ...painted.filter(m => !!m)])) {
        if (seen.has(material)) continue
        for (const map of new Set([material.map, material.normalMap, material.roughnessMap, material.aoMap])) map?.dispose()
        material.dispose()
      }
    },
  }
}
