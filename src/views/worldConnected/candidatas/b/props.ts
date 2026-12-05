// Mobiliário urbano, fonte de arenito vermelho de Freiburg, árvores em camadas
// pintadas (sem poliedros!) e bancas da feira (Protótipo B · HD-2D).
import * as T from 'three'
import type { Point, RegionExit, RegionProp } from '../../../../lib/world/region'
import { heightAt, type RegionDef } from '../../../../lib/world/region'
import { arenaWalls } from '../../../../lib/world/worlds'

import { mergeStaticHierarchy } from './batch'

export interface PropTextures {
  sandstone: T.Texture
  linden: T.Texture
  pine: T.Texture
  geraniums: T.Texture
}

export interface AnimatedProp {
  update(dt: number, time: number, lampGlow: number): void
}

export interface TreeOccluder {
  object: T.Object3D
  at: Point
  radius: number
}

export function buildSandstoneFountain(sandstoneTex: T.Texture, geraniumMat: T.MeshStandardMaterial) {
  const root = new T.Group()
  const stoneTex = sandstoneTex.clone()
  stoneTex.repeat.set(2.5, 1)
  stoneTex.needsUpdate = true

  const sandMat = new T.MeshStandardMaterial({ map: stoneTex, color: '#be6a5b', roughness: 0.86 })
  const rimMat = new T.MeshStandardMaterial({ color: '#d48d79', roughness: 0.82 })
  const bronzeMat = new T.MeshStandardMaterial({ color: '#5c4b39', roughness: 0.45, metalness: 0.55 })

  // Base octogonal escalonada de arenito vermelho
  const stepBase = new T.Mesh(new T.CylinderGeometry(2.08, 2.18, 0.24, 8), rimMat)
  stepBase.position.y = 0.12
  stepBase.receiveShadow = true
  root.add(stepBase)

  // Paredes da bacia octogonal (8 lados esculpidos formando anel sólido para oclusão real!)
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (Math.PI / 4)
    const r = 1.66
    const wall = new T.Mesh(new T.BoxGeometry(1.42, 0.72, 0.28), sandMat)
    wall.position.set(Math.sin(a) * r, 0.50, Math.cos(a) * r)
    wall.rotation.y = a
    wall.castShadow = true
    wall.receiveShadow = true
    const coping = new T.Mesh(new T.BoxGeometry(1.50, 0.13, 0.36), rimMat)
    coping.position.set(Math.sin(a) * r, 0.88, Math.cos(a) * r)
    coping.rotation.y = a
    root.add(wall, coping)
  }

  // Coluna medieval central de arenito (alta o suficiente para ocluir sprites que passam atrás!)
  const pedestal = new T.Mesh(new T.CylinderGeometry(0.56, 0.64, 0.85, 8), sandMat)
  pedestal.position.y = 0.65
  const shaft = new T.Mesh(new T.CylinderGeometry(0.36, 0.44, 1.48, 8), sandMat)
  shaft.position.y = 1.68
  shaft.castShadow = true
  const capital = new T.Mesh(new T.CylinderGeometry(0.56, 0.36, 0.32, 8), rimMat)
  capital.position.y = 2.48
  const finial = new T.Mesh(new T.CylinderGeometry(0.24, 0.30, 0.62, 8), sandMat)
  finial.position.y = 2.90
  const finialHead = new T.Mesh(new T.SphereGeometry(0.22, 10, 8), rimMat)
  finialHead.position.y = 3.34
  root.add(pedestal, shaft, capital, finial, finialHead)

  // 4 bicas de bronze
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * (Math.PI / 2)
    const spout = new T.Mesh(new T.CylinderGeometry(0.045, 0.055, 0.32, 8).rotateZ(Math.PI / 2), bronzeMat)
    spout.position.set(Math.cos(a) * 0.44, 1.62, Math.sin(a) * 0.44)
    spout.rotation.y = -a
    root.add(spout)
  }

  // 4 floreiras de arenito com gerânios vermelhos nos cantos da fonte (fiel ao conceito!)
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + Math.PI / 4
    const r = 2.02
    const box = new T.Mesh(new T.BoxGeometry(0.92, 0.36, 0.44), sandMat)
    box.position.set(Math.sin(a) * r, 0.24, Math.cos(a) * r)
    box.rotation.y = a
    const fl = new T.Mesh(new T.PlaneGeometry(1.02, 0.64), geraniumMat)
    fl.position.set(Math.sin(a) * (r + 0.04), 0.64, Math.cos(a) * (r + 0.04))
    fl.rotation.y = a
    root.add(box, fl)
  }

  return root
}

/** Árvore estilizada com tronco mesclado (1 draw) + copa em 3 cartões pintados mesclados (1 draw). */
export function buildPainterlyTree(
  pine: boolean,
  lindenMat: T.MeshStandardMaterial,
  pineMat: T.MeshStandardMaterial,
  barkMat: T.MeshStandardMaterial,
) {
  const root = new T.Group()
  const barkScratch = new T.Group()
  const trunkH = pine ? 2.1 : 2.6
  const trunk = new T.Mesh(new T.CylinderGeometry(0.14, 0.26, trunkH, 8), barkMat)
  trunk.position.y = trunkH / 2
  trunk.castShadow = true
  barkScratch.add(trunk)

  if (!pine) {
    for (const side of [-1, 1]) {
      const br = new T.Mesh(new T.CylinderGeometry(0.07, 0.11, 1.25, 6), barkMat)
      br.position.set(side * 0.42, 2.35, 0)
      br.rotation.z = -side * 0.56
      barkScratch.add(br)
    }
  }
  root.add(mergeStaticHierarchy(barkScratch))

  const crownScratch = new T.Group()
  const mat = pine ? pineMat : lindenMat
  const cardW = pine ? 3.2 : 3.9
  const cardH = pine ? 4.1 : 3.6
  for (let i = 0; i < 3; i++) {
    const card = new T.Mesh(new T.PlaneGeometry(cardW, cardH), mat)
    card.rotation.y = (i * Math.PI) / 3
    crownScratch.add(card)
  }
  const crownGroup = mergeStaticHierarchy(crownScratch)
  crownGroup.position.y = pine ? 2.75 : 3.65
  root.add(crownGroup)
  return { root, crown: crownGroup }
}

export function buildMarketStall(herbs: boolean, timberMat: T.MeshStandardMaterial, signText?: string) {
  const root = new T.Group()
  const woodLight = new T.MeshStandardMaterial({ color: '#c89864', roughness: 0.86 })
  const stripeA = new T.MeshStandardMaterial({ color: herbs ? '#4e6b4f' : '#c44d3a', roughness: 0.85 })
  const stripeB = new T.MeshStandardMaterial({ color: '#f4e6c9', roughness: 0.85 })

  // Postes e balcão
  for (const x of [-1.58, 1.58]) {
    for (const z of [-0.68, 0.72]) {
      const post = new T.Mesh(new T.BoxGeometry(0.11, 2.45, 0.11), timberMat)
      post.position.set(x, 1.225, z)
      root.add(post)
    }
  }
  const counter = new T.Mesh(new T.BoxGeometry(3.32, 0.96, 1.08), timberMat)
  counter.position.set(0, 0.48, 0.10)
  const top = new T.Mesh(new T.BoxGeometry(3.52, 0.12, 1.24), woodLight)
  top.position.set(0, 1.0, 0.14)
  root.add(counter, top)

  // Toldo listrado
  const stripes = 8
  const sw = 3.68 / stripes
  for (let i = 0; i < stripes; i++) {
    const mat = i % 2 === 0 ? stripeA : stripeB
    const sx = -1.84 + (i + 0.5) * sw
    const roof = new T.Mesh(new T.BoxGeometry(sw + 0.005, 0.06, 2.08), mat)
    roof.position.set(sx, 2.46, 0.04)
    roof.rotation.x = 0.24
    const flap = new T.Mesh(new T.BoxGeometry(sw + 0.004, 0.26, 0.04), mat)
    flap.position.set(sx, 2.12, 1.04)
    root.add(roof, flap)
  }

  // Caixotes repletos de frutas / verduras coloridas!
  const produceColors = herbs
    ? ['#5c8c4c', '#74a156', '#86669c', '#d8a642']
    : ['#d93b32', '#e89638', '#689c4a', '#7c4886', '#f0be42']
  const produceMats = produceColors.map(c => new T.MeshStandardMaterial({ color: c, roughness: 0.75 }))
  for (let i = 0; i < 5; i++) {
    const cx = (i - 2) * 0.62
    const crate = new T.Mesh(new T.BoxGeometry(0.52, 0.22, 0.56), woodLight)
    crate.position.set(cx, 1.15, 0.26)
    crate.rotation.x = 0.18
    root.add(crate)
    for (let j = 0; j < 6; j++) {
      const fruit = new T.Mesh(new T.SphereGeometry(0.095, 7, 6), produceMats[i % produceMats.length])
      fruit.position.set(cx + ((j % 3) - 1) * 0.13, 1.28 + (j >= 3 ? 0.04 : 0), 0.16 + Math.floor(j / 3) * 0.18)
      root.add(fruit)
    }
  }

  if (signText) {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 64
    const ctx = c.getContext('2d')!
    ctx.fillStyle = herbs ? '#3b5742' : '#6c3e2a'
    ctx.fillRect(0, 0, 256, 64)
    ctx.strokeStyle = '#e8cf9c'
    ctx.lineWidth = 4
    ctx.strokeRect(4, 4, 248, 56)
    ctx.fillStyle = '#fff3d6'
    ctx.font = 'bold 26px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(signText, 128, 34, 230)
    const tex = new T.CanvasTexture(c)
    tex.colorSpace = T.SRGBColorSpace
    const sign = new T.Mesh(new T.PlaneGeometry(1.75, 0.42), new T.MeshBasicMaterial({ map: tex, toneMapped: false }))
    sign.position.set(0, 2.02, 1.07)
    root.add(sign)
  }

  return root
}

function createLitfassPosterTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#e7d7b4'
  ctx.fillRect(0, 0, 512, 256)
  const posters = [
    { x: 10, w: 154, bg: '#c85844', fg: '#fff4da', t1: 'KONZERT', t2: 'Münster · 19h' },
    { x: 176, w: 158, bg: '#3e6b5b', fg: '#f8ebd0', t1: 'MARKT', t2: 'Frisches Obst' },
    { x: 346, w: 154, bg: '#d49e46', fg: '#3b241a', t1: 'BÄCHLE', t2: 'Boot-Rennen' },
  ]
  for (const p of posters) {
    ctx.fillStyle = p.bg
    ctx.fillRect(p.x, 18, p.w, 220)
    ctx.strokeStyle = '#4e3628'
    ctx.lineWidth = 4
    ctx.strokeRect(p.x + 4, 22, p.w - 8, 212)
    ctx.fillStyle = p.fg
    ctx.textAlign = 'center'
    ctx.font = 'bold 26px Georgia, serif'
    ctx.fillText(p.t1, p.x + p.w / 2, 102)
    ctx.font = 'italic 18px Georgia, serif'
    ctx.fillText(p.t2, p.x + p.w / 2, 148)
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

export function buildHybridProps(
  region: RegionDef,
  textures: PropTextures,
  shared: {
    timberMat: T.MeshStandardMaterial
    ironMat: T.MeshStandardMaterial
    sandstoneMat: T.MeshStandardMaterial
    geraniumMat: T.MeshStandardMaterial
  },
) {
  const root = new T.Group()
  const staticScratch = new T.Group()
  const picks: { kind: 'station'; id: string; object: T.Object3D }[] = []
  const occluders: TreeOccluder[] = []
  const animated: AnimatedProp[] = []
  const lampGlowMaterials: T.MeshBasicMaterial[] = []

  const barkMat = new T.MeshStandardMaterial({ color: '#6b4d37', roughness: 0.92 })
  const lindenMat = new T.MeshStandardMaterial({
    map: textures.linden,
    alphaTest: 0.45,
    side: T.DoubleSide,
    roughness: 0.88,
  })
  const pineMat = new T.MeshStandardMaterial({
    map: textures.pine,
    alphaTest: 0.45,
    side: T.DoubleSide,
    roughness: 0.88,
  })
  const benchWood = new T.MeshStandardMaterial({ color: '#9c6b46', roughness: 0.84 })
  const stoneLight = new T.MeshStandardMaterial({ color: '#cbb79b', roughness: 0.88 })
  const litfassMat = new T.MeshStandardMaterial({ map: createLitfassPosterTexture(), roughness: 0.82 })
  const greenRoofMat = new T.MeshStandardMaterial({ color: '#4d6b50', roughness: 0.82 })
  const umbrellaMat = new T.MeshStandardMaterial({ color: '#f3e5c4', roughness: 0.85 })
  const lampGlowMat = new T.MeshBasicMaterial({ color: '#ffe59c' })
  lampGlowMaterials.push(lampGlowMat)

  const crowns: { obj: T.Object3D; phase: number }[] = []

  for (const [i, prop] of region.props.entries()) {
    const kind = prop.appearance.light.split('/').at(-1)!
    const y = heightAt(region, prop.at)
    const scale = kind === 'fountain' ? (prop.scale || 4.2) / 4.2 : (prop.scale || 1)
    let node: T.Object3D | null = null
    let isDynamic = false

    if (kind === 'fountain') {
      node = buildSandstoneFountain(textures.sandstone, shared.geraniumMat)
    } else if (kind === 'tree' || kind === 'pine') {
      const built = buildPainterlyTree(kind === 'pine', lindenMat, pineMat, barkMat)
      node = built.root
      // Árvores centrais ficam individuais para balançar ao vento e ocultar se bloquearem a câmera;
      // pomar periférico é mesclado em 1 draw call!
      const isCentral = Math.abs(prop.at.x) < 26 && Math.abs(prop.at.z) < 16
      if (isCentral) {
        isDynamic = true
        crowns.push({ obj: built.crown, phase: i * 1.17 })
        occluders.push({ object: built.root, at: prop.at, radius: 1.55 * scale })
      }
    } else if (kind === 'stall' || kind === 'herb-stall') {
      node = buildMarketStall(kind === 'herb-stall', shared.timberMat, prop.sign)
    } else if (kind === 'cafe') {
      const g = new T.Group()
      const pole = new T.Mesh(new T.CylinderGeometry(0.05, 0.06, 0.78, 8), shared.ironMat)
      pole.position.y = 0.39
      const table = new T.Mesh(new T.CylinderGeometry(0.56, 0.56, 0.07, 12), benchWood)
      table.position.y = 0.78
      g.add(pole, table)
      for (const side of [-1, 1]) {
        const seat = new T.Mesh(new T.BoxGeometry(0.38, 0.07, 0.38), benchWood)
        seat.position.set(side * 0.76, 0.44, 0)
        const back = new T.Mesh(new T.BoxGeometry(0.07, 0.44, 0.38), shared.timberMat)
        back.position.set(side * 0.94, 0.68, 0)
        g.add(seat, back)
      }
      const umbrellaPole = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 2.25, 6), shared.timberMat)
      umbrellaPole.position.y = 1.45
      const canopy = new T.Mesh(new T.ConeGeometry(1.18, 0.36, 8), umbrellaMat)
      canopy.position.y = 2.52
      g.add(umbrellaPole, canopy)
      node = g
    } else if (kind === 'bench') {
      const g = new T.Group()
      const seat = new T.Mesh(new T.BoxGeometry(1.74, 0.09, 0.46), benchWood)
      seat.position.y = 0.44
      const back = new T.Mesh(new T.BoxGeometry(1.74, 0.34, 0.08), benchWood)
      back.position.set(0, 0.74, -0.20)
      back.rotation.x = 0.14
      for (const lx of [-0.72, 0.72]) {
        const leg = new T.Mesh(new T.BoxGeometry(0.10, 0.44, 0.44), shared.ironMat)
        leg.position.set(lx, 0.22, 0)
        g.add(leg)
      }
      g.add(seat, back)
      node = g
    } else if (kind === 'lamp') {
      const g = new T.Group()
      const post = new T.Mesh(new T.CylinderGeometry(0.06, 0.09, 3.05, 8), shared.ironMat)
      post.position.y = 1.52
      const cap = new T.Mesh(new T.ConeGeometry(0.26, 0.22, 6), shared.ironMat)
      cap.position.y = 3.24
      const lantern = new T.Mesh(new T.CylinderGeometry(0.16, 0.12, 0.34, 6), lampGlowMat)
      lantern.position.y = 2.98
      g.add(post, cap, lantern)
      node = g
    } else if (kind === 'planter' || kind === 'flower' || kind === 'bush') {
      const g = new T.Group()
      const box = new T.Mesh(new T.BoxGeometry(1.15, 0.46, 0.64), shared.sandstoneMat)
      box.position.y = 0.23
      const cardA = new T.Mesh(new T.PlaneGeometry(1.25, 0.72), shared.geraniumMat)
      cardA.position.y = 0.68
      const cardB = cardA.clone()
      cardB.rotation.y = Math.PI / 2
      g.add(box, cardA, cardB)
      node = g
    } else if (kind === 'litfass') {
      const g = new T.Group()
      const plinth = new T.Mesh(new T.CylinderGeometry(0.66, 0.70, 0.28, 14), shared.ironMat)
      plinth.position.y = 0.14
      const col = new T.Mesh(new T.CylinderGeometry(0.58, 0.60, 2.20, 16), litfassMat)
      col.position.y = 1.38
      const cornice = new T.Mesh(new T.CylinderGeometry(0.68, 0.64, 0.16, 14), shared.ironMat)
      cornice.position.y = 2.52
      const cap = new T.Mesh(new T.ConeGeometry(0.74, 0.42, 14), greenRoofMat)
      cap.position.y = 2.80
      g.add(plinth, col, cornice, cap)
      node = g
    } else if (kind === 'stage') {
      const g = new T.Group()
      const deck = new T.Mesh(new T.CylinderGeometry(2.15, 2.25, 0.44, 8), shared.sandstoneMat)
      deck.position.y = 0.22
      const roof = new T.Mesh(new T.ConeGeometry(2.35, 0.95, 8), greenRoofMat)
      roof.position.y = 3.25
      for (const a of [0.7, 2.3, 3.9, 5.5]) {
        const p = new T.Mesh(new T.CylinderGeometry(0.08, 0.09, 2.7, 6), shared.timberMat)
        p.position.set(Math.cos(a) * 1.65, 1.62, Math.sin(a) * 1.65)
        g.add(p)
      }
      g.add(deck, roof)
      node = g
    } else if (kind === 'arena') {
      const g = new T.Group()
      const floor = new T.Mesh(new T.CircleGeometry(4.8, 24).rotateX(-Math.PI / 2), benchWood)
      floor.position.y = 0.04
      g.add(floor)
      for (const wall of arenaWalls()) {
        const w = new T.Mesh(new T.BoxGeometry(wall.width, wall.height, wall.depth), shared.sandstoneMat)
        w.position.set(wall.x, wall.height / 2, wall.z)
        w.rotation.y = wall.yaw
        g.add(w)
      }
      node = g
    } else if (kind === 'ubahn') {
      const g = new T.Group()
      const slab = new T.Mesh(new T.BoxGeometry(2.4, 0.22, 3.1), stoneLight)
      slab.position.set(1.8, 0.11, 0)
      const post = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 2.9, 8), shared.ironMat)
      post.position.set(0.45, 1.45, 1.55)
      const sign = new T.Mesh(new T.BoxGeometry(0.68, 0.68, 0.10), new T.MeshStandardMaterial({ color: '#2b5978', roughness: 0.5 }))
      sign.position.set(0.45, 2.86, 1.55)
      g.add(slab, post, sign)
      node = g
    }

    if (!node) continue
    node.position.set(prop.at.x, y, prop.at.z)
    node.rotation.y = prop.yaw ?? 0
    node.scale.setScalar(scale)
    if (isDynamic) root.add(node)
    else staticScratch.add(node)

    if (prop.station) {
      const r = kind === 'arena' ? 5.5 : kind === 'stage' ? 2.2 : 1.1
      const pick = new T.Mesh(new T.BoxGeometry(r * 2, 3.2, r * 2), new T.MeshBasicMaterial({ visible: false }))
      pick.position.set(prop.at.x, y + 1.6, prop.at.z)
      root.add(pick)
      picks.push({ kind: 'station', id: prop.station, object: pick })
    }
  }

  root.add(mergeStaticHierarchy(staticScratch))

  animated.push({
    update(_dt, time, lampGlow) {
      for (const c of crowns) {
        c.obj.rotation.z = Math.sin(time * 1.15 + c.phase) * 0.028
      }
      const bulbCol = lampGlow > 0.2 ? '#ffdf88' : '#f4e6c2'
      for (const m of lampGlowMaterials) m.color.set(bulbCol)
    },
  })

  return { root, picks, occluders, animated }
}

export function buildRoadGateway(exit: RegionExit, region: RegionDef, sandstoneMat: T.MeshStandardMaterial) {
  const g = new T.Group()
  const y = heightAt(region, exit.at)
  g.position.set(exit.at.x, y, exit.at.z)
  const open = exit.radius + 0.52
  for (const side of [-1, 1]) {
    const pillar = new T.Mesh(new T.BoxGeometry(0.86, 3.0, 0.78), sandstoneMat)
    pillar.position.set(0, 1.5, side * open)
    g.add(pillar)
  }
  const lintel = new T.Mesh(new T.BoxGeometry(0.92, 0.56, open * 2 + 1.1), sandstoneMat)
  lintel.position.set(0, 3.16, 0)
  g.add(lintel)
  const pick = new T.Mesh(new T.BoxGeometry(1.1, 4.4, exit.radius * 2 + 1.4), new T.MeshBasicMaterial({ visible: false }))
  pick.position.set(0, 2.2, 0)
  g.add(pick)
  return { group: g, pick }
}
