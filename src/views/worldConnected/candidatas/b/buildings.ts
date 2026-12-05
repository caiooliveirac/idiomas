// Arquitetura híbrida 2D/3D de Freiburg Altstadt (Protótipo B · HD-2D).
// Fachadas com silhuetas distintas (empena escalonada, enxaimel, arcos de arenito vermelho,
// telhados Biberschwanz a 52°, vitrines luminosas pintadas à mão, floreiras de gerânios
// e o letreiro de Brezel dourado da Bäckerei Hug).
import * as T from 'three'
import type { RegionLot } from '../../../../lib/world/region'
import { heightAt, type RegionDef } from '../../../../lib/world/region'

export interface BuildingTextures {
  sandstone: T.Texture
  plaster: T.Texture
  roofTiles: T.Texture
  vitrines: T.Texture
  geraniums: T.Texture
}

interface FacadeRecipe {
  plaster: string
  roof: string
  shutter: string
  awning?: string
  signBg: string
  signFg: string
  signText?: string
  signSub?: string
  timber: boolean
  steppedGable: boolean
  vitrineQuad: 0 | 1 | 2 | 3 // 0=Bäckerei, 1=Bibliothek, 2=Apotheke, 3=Gasthaus
  hangingIcon?: 'pretzel' | 'cross' | 'lantern'
}

const RECIPES: Record<string, FacadeRecipe> = {
  baeckerei: {
    plaster: '#ecc278',
    roof: '#c2573e',
    shutter: '#4b6b4d',
    awning: '#b8503c',
    signBg: '#f6ebd0',
    signFg: '#4c2c1e',
    signText: 'Bäckerei Hug',
    signSub: 'seit 1911',
    timber: true,
    steppedGable: true,
    vitrineQuad: 0,
    hangingIcon: 'pretzel',
  },
  apotheke: {
    plaster: '#b9c99e',
    roof: '#b35542',
    shutter: '#47654c',
    signBg: '#f6f0dc',
    signFg: '#2d573d',
    signText: 'Apotheke',
    timber: false,
    steppedGable: true,
    vitrineQuad: 2,
    hangingIcon: 'cross',
  },
  biblioteca: {
    plaster: '#ebc6ac',
    roof: '#a64d3e',
    shutter: '#46614d',
    signBg: '#462c28',
    signFg: '#f7e5be',
    signText: 'Stadtbibliothek',
    timber: true,
    steppedGable: false,
    vitrineQuad: 1,
    hangingIcon: 'lantern',
  },
  arquivo: {
    plaster: '#f0dfbe',
    roof: '#b8563f',
    shutter: '#3c5956',
    signBg: '#32444d',
    signFg: '#f7e9ca',
    signText: 'Stadtarchiv',
    timber: true,
    steppedGable: true,
    vitrineQuad: 1,
    hangingIcon: 'lantern',
  },
  radio: {
    plaster: '#dfa594',
    roof: '#9b4f44',
    shutter: '#3f5d63',
    awning: '#466c5c',
    signBg: '#3c2928',
    signFg: '#f8e6bd',
    signText: 'Gasthaus · Radio',
    timber: true,
    steppedGable: false,
    vitrineQuad: 3,
    hangingIcon: 'lantern',
  },
  klinikum: {
    plaster: '#e9dcc2',
    roof: '#9e5344',
    shutter: '#4b665d',
    signBg: '#8c312e',
    signFg: '#fff5e4',
    signText: 'Klinikum',
    timber: false,
    steppedGable: true,
    vitrineQuad: 2,
  },
  gruender: {
    plaster: '#d6d4b2',
    roof: '#6d5e64',
    shutter: '#445c5e',
    signBg: '#2e3f47',
    signFg: '#f2e8cc',
    signText: 'Gründerzentrum',
    timber: false,
    steppedGable: false,
    vitrineQuad: 3,
  },
  ginasio: {
    plaster: '#d89b82',
    roof: '#a84f3c',
    shutter: '#4c6252',
    signBg: '#5e3528',
    signFg: '#f9ebd0',
    signText: 'Turnhalle',
    timber: true,
    steppedGable: false,
    vitrineQuad: 3,
  },
}

const DEFAULT_RECIPE: FacadeRecipe = {
  plaster: '#e8d4b2',
  roof: '#b5523b',
  shutter: '#4e6b4f',
  signBg: '#3b4a44',
  signFg: '#f7ead0',
  timber: true,
  steppedGable: false,
  vitrineQuad: 3,
}

function paintedSign(text: string, sub: string | undefined, w: number, h: number, bg: string, fg: string) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = Math.max(96, Math.round(512 * h / w))
  const ctx = c.getContext('2d')!
  const ch = c.height
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.roundRect(4, 4, 504, ch - 8, 16)
  ctx.fill()
  ctx.strokeStyle = '#5a3b2b'
  ctx.lineWidth = 8
  ctx.stroke()
  ctx.strokeStyle = '#d4aa62'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.roundRect(14, 14, 484, ch - 28, 10)
  ctx.stroke()
  ctx.fillStyle = fg
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `bold ${Math.round(Math.min(ch * (sub ? 0.40 : 0.48), 58))}px Georgia, serif`
  ctx.fillText(text, 256, sub ? ch * 0.42 : ch * 0.52, 454)
  if (sub) {
    ctx.font = `italic ${Math.round(Math.min(ch * 0.22, 26))}px Georgia, serif`
    ctx.globalAlpha = 0.85
    ctx.fillText(sub, 256, ch * 0.74, 430)
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: tex, toneMapped: false }),
  )
}

function vitrineQuadGeometry(w: number, h: number, quad: 0 | 1 | 2 | 3) {
  const geo = new T.PlaneGeometry(w, h)
  const uv = geo.getAttribute('uv')
  const u0 = (quad % 2) * 0.5 + 0.008
  const u1 = u0 + 0.484
  // quad 0,1 = metade superior (v=0.5..1), quad 2,3 = metade inferior (v=0..0.5)
  const v0 = quad < 2 ? 0.508 : 0.008
  const v1 = v0 + 0.484
  uv.setXY(0, u0, v1)
  uv.setXY(1, u1, v1)
  uv.setXY(2, u0, v0)
  uv.setXY(3, u1, v0)
  return geo
}

export interface BuiltCityFacade {
  group: T.Group
  cameraBoxes: T.Box3[]
  pickBox?: T.Mesh
  bakeryDoorMesh?: T.Mesh
  swingingSign?: T.Object3D
  emissiveWindows: T.MeshStandardMaterial[]
}

export interface SharedBuildingMaterials {
  sandstoneMat: T.MeshStandardMaterial
  trimSandMat: T.MeshStandardMaterial
  plasterMat: T.MeshStandardMaterial
  roofMat: T.MeshStandardMaterial
  shutterMat: T.MeshStandardMaterial
  vitrineMat: T.MeshStandardMaterial
  timberMat: T.MeshStandardMaterial
  ironMat: T.MeshStandardMaterial
  goldMat: T.MeshStandardMaterial
  doorWoodMat: T.MeshStandardMaterial
  geraniumMat: T.MeshStandardMaterial
  awningRedMat: T.MeshStandardMaterial
  awningGreenMat: T.MeshStandardMaterial
  awningCreamMat: T.MeshStandardMaterial
}

export function buildHybridLot(
  region: RegionDef,
  lot: RegionLot,
  _textures: BuildingTextures,
  shared: SharedBuildingMaterials,
): BuiltCityFacade {
  const recipe = RECIPES[lot.id] || DEFAULT_RECIPE
  const { center, width: w, depth: d, yaw } = lot.bounds
  const baseY = heightAt(region, center)
  // Proporção de maquete viva (Art Bible §6 e §9): beirais a ~3,8m–5,3m deixam telhados,
  // empenas escalonadas, céu e a torre do Freiburger Münster plenamente visíveis no quadro!
  const groundH = 2.28
  const floorH = 1.46
  const upperFloors = lot.id === 'arquivo' || lot.id === 'gruender' ? 2 : 1
  const totalWallH = groundH + upperFloors * floorH
  const roofRise = Math.min(w * 0.35, 2.04)
  const halfW = w / 2
  const halfD = d / 2

  const group = new T.Group()
  group.position.set(center.x, baseY, center.z)
  group.rotation.y = yaw

  const emissiveWindows: T.MeshStandardMaterial[] = []

  // --- TÉRREO DE ARENITO VERMELHO DE FREIBURG (#A8564A) ---
  const groundBody = new T.Mesh(new T.BoxGeometry(w, groundH, d), shared.sandstoneMat)
  groundBody.position.y = groundH / 2
  groundBody.castShadow = true
  groundBody.receiveShadow = true
  group.add(groundBody)

  const plinth = new T.Mesh(new T.BoxGeometry(w + 0.16, 0.32, d + 0.16), shared.trimSandMat)
  plinth.position.y = 0.16
  group.add(plinth)

  const beltCourse = new T.Mesh(new T.BoxGeometry(w + 0.24, 0.18, d + 0.24), shared.trimSandMat)
  beltCourse.position.y = groundH
  group.add(beltCourse)

  const archCount = w >= 8.5 ? 3 : 2
  for (let i = 0; i <= archCount; i++) {
    const px = -halfW + (i / archCount) * w
    const pilaster = new T.Mesh(new T.BoxGeometry(0.40, groundH, 0.22), shared.trimSandMat)
    pilaster.position.set(px, groundH / 2, halfD + 0.08)
    group.add(pilaster)
  }

  // --- VITRINES LUMINOSAS PINTADAS + PORTA DE ENTRADA ---
  const isBakery = lot.id === 'baeckerei'
  const doorX = isBakery ? -w * 0.22 : 0
  const doorW = isBakery ? 1.26 : 1.32
  const doorH = 2.02

  const doorArch = new T.Mesh(new T.BoxGeometry(doorW + 0.34, doorH + 0.20, 0.24), shared.trimSandMat)
  doorArch.position.set(doorX, doorH / 2 + 0.06, halfD + 0.06)
  group.add(doorArch)

  const doorPanel = new T.Mesh(new T.BoxGeometry(doorW, doorH, 0.16), shared.doorWoodMat)
  doorPanel.position.set(doorX, doorH / 2 + 0.04, halfD + 0.12)
  group.add(doorPanel)

  const doorGlass = new T.Mesh(vitrineQuadGeometry(doorW * 0.62, 0.82, recipe.vitrineQuad), shared.vitrineMat)
  doorGlass.position.set(doorX, 1.38, halfD + 0.21)
  const knob = new T.Mesh(new T.SphereGeometry(0.06, 8, 6), shared.goldMat)
  knob.position.set(doorX + doorW * 0.34, 0.96, halfD + 0.23)
  const step = new T.Mesh(new T.BoxGeometry(doorW + 0.56, 0.14, 0.46), shared.trimSandMat)
  step.position.set(doorX, 0.07, halfD + 0.24)
  group.add(doorGlass, knob, step)

  let bakeryDoorMesh: T.Mesh | undefined
  if (isBakery) {
    bakeryDoorMesh = new T.Mesh(
      new T.BoxGeometry(2.2, 2.6, 1.1),
      new T.MeshBasicMaterial({ visible: false }),
    )
    bakeryDoorMesh.position.set(doorX, 1.3, halfD + 0.35)
    group.add(bakeryDoorMesh)
  }

  const vitrinesToPlace = isBakery
    ? [{ x: w * 0.20, vw: w * 0.46 }]
    : [{ x: -w * 0.30, vw: Math.min(2.1, w * 0.28) }, { x: w * 0.30, vw: Math.min(2.1, w * 0.28) }]

  for (const v of vitrinesToPlace) {
    const sill = new T.Mesh(new T.BoxGeometry(v.vw + 0.30, 0.16, 0.34), shared.trimSandMat)
    sill.position.set(v.x, 0.52, halfD + 0.14)
    const frame = new T.Mesh(new T.BoxGeometry(v.vw + 0.20, 1.54, 0.18), shared.timberMat)
    frame.position.set(v.x, 1.32, halfD + 0.06)
    const glass = new T.Mesh(vitrineQuadGeometry(v.vw, 1.38, recipe.vitrineQuad), shared.vitrineMat)
    glass.position.set(v.x, 1.32, halfD + 0.17)
    group.add(sill, frame, glass)
  }

  if (recipe.awning) {
    const awningW = isBakery ? w * 0.86 : w * 0.72
    const stripes = Math.max(6, Math.round(awningW / 0.42))
    const sw = awningW / stripes
    const colA = isBakery ? shared.awningRedMat : shared.awningGreenMat
    const colB = shared.awningCreamMat
    for (let s = 0; s < stripes; s++) {
      const mat = s % 2 === 0 ? colA : colB
      const sx = -awningW / 2 + (s + 0.5) * sw
      const slope = new T.Mesh(new T.BoxGeometry(sw + 0.005, 0.05, 1.18), mat)
      slope.position.set(sx, 2.34, halfD + 0.56)
      slope.rotation.x = 0.28
      const valance = new T.Mesh(new T.BoxGeometry(sw + 0.004, 0.22, 0.04), mat)
      valance.position.set(sx, 2.08, halfD + 1.12)
      group.add(slope, valance)
    }
  }

  // --- ANDARES SUPERIORES EM REBOCO PINTADO + ENXAIMEL (FACHWERK) ---
  const plasterMat = shared.plasterMat
  const tintGeometry = (geo: T.BufferGeometry, hex: string) => {
    const c = new T.Color(hex)
    const n = geo.getAttribute('position').count
    const col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      col[i * 3] = c.r
      col[i * 3 + 1] = c.g
      col[i * 3 + 2] = c.b
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3))
    return geo
  }

  for (let floor = 0; floor < upperFloors; floor++) {
    const fy = groundH + floor * floorH
    const overhang = recipe.timber ? 0.12 + floor * 0.06 : 0.02
    const fd = d + overhang * 2
    const fz = fd / 2

    const body = new T.Mesh(tintGeometry(new T.BoxGeometry(w + overhang, floorH, fd), recipe.plaster), plasterMat)
    body.position.y = fy + floorH / 2
    body.castShadow = true
    body.receiveShadow = true
    group.add(body)

    const beam = new T.Mesh(new T.BoxGeometry(w + overhang + 0.18, 0.18, fd + 0.18), shared.timberMat)
    beam.position.y = fy + 0.05
    group.add(beam)

    const bays = w >= 8.5 ? 3 : 2
    const spacing = (w - 1.1) / bays
    for (let b = 0; b < bays; b++) {
      const wx = -((bays - 1) / 2) * spacing + b * spacing
      const wy = fy + floorH * 0.54
      const winW = 0.88
      const winH = 0.98

      const wFrame = new T.Mesh(new T.BoxGeometry(winW + 0.14, winH + 0.14, 0.14), shared.timberMat)
      wFrame.position.set(wx, wy, fz + 0.04)
      const wPane = new T.Mesh(vitrineQuadGeometry(winW, winH, 3), shared.vitrineMat)
      wPane.position.set(wx, wy, fz + 0.12)
      const wSill = new T.Mesh(new T.BoxGeometry(winW + 0.34, 0.12, 0.26), shared.trimSandMat)
      wSill.position.set(wx, wy - winH / 2 - 0.07, fz + 0.14)
      group.add(wFrame, wPane, wSill)

      for (const side of [-1, 1]) {
        const sh = new T.Mesh(new T.BoxGeometry(winW * 0.42, winH * 0.96, 0.07), shared.shutterMat)
        sh.position.set(wx + side * (winW * 0.72), wy, fz + 0.10)
        sh.rotation.y = side * -0.18
        group.add(sh)
      }

      const planter = new T.Mesh(new T.BoxGeometry(winW + 0.20, 0.18, 0.24), shared.timberMat)
      planter.position.set(wx, wy - winH / 2 + 0.06, fz + 0.22)
      const flowers = new T.Mesh(new T.PlaneGeometry(winW + 0.30, 0.44), shared.geraniumMat)
      flowers.position.set(wx, wy - winH / 2 + 0.24, fz + 0.33)
      flowers.rotation.x = -0.14
      group.add(planter, flowers)
    }

    if (recipe.timber) {
      for (let i = 0; i <= bays; i++) {
        const px = -halfW + (i / bays) * w
        const post = new T.Mesh(new T.BoxGeometry(0.15, floorH, 0.11), shared.timberMat)
        post.position.set(px, fy + floorH / 2, fz + 0.05)
        group.add(post)
      }
      for (const side of [-1, 1]) {
        const diag = new T.Mesh(new T.BoxGeometry(0.12, 1.15, 0.09), shared.timberMat)
        diag.position.set(side * (halfW - 0.48), fy + floorH * 0.42, fz + 0.05)
        diag.rotation.z = side * 0.52
        group.add(diag)
      }
    }
  }

  // --- TELHADO ÍNGREME DE TELHAS BIBERSCHWANZ + EMPENA ESCALONADA (TREPPENGIEBEL) ---
  const eaveOver = 0.42
  const span = halfW + eaveOver
  const slopeLen = Math.hypot(span, roofRise)
  const slopeAng = Math.atan2(roofRise, span)

  for (const side of [-1, 1]) {
    const slab = new T.Mesh(new T.BoxGeometry(slopeLen, 0.18, d + 0.88), shared.roofMat)
    slab.position.set(side * span / 2, totalWallH + roofRise / 2, 0)
    slab.rotation.z = -side * slopeAng
    slab.castShadow = true
    slab.receiveShadow = true
    group.add(slab)
  }
  const ridge = new T.Mesh(new T.BoxGeometry(0.26, 0.22, d + 0.94), shared.roofMat)
  ridge.position.set(0, totalWallH + roofRise + 0.07, 0)
  group.add(ridge)

  const gableShape = new T.Shape()
  gableShape.moveTo(-halfW - 0.08, 0)
  gableShape.lineTo(halfW + 0.08, 0)
  gableShape.lineTo(0, roofRise)
  gableShape.closePath()
  const gableGeo = tintGeometry(new T.ShapeGeometry(gableShape), recipe.plaster)
  for (const side of [-1, 1]) {
    const gMesh = new T.Mesh(gableGeo, plasterMat)
    gMesh.position.set(0, totalWallH, side * (halfD + 0.16))
    if (side < 0) gMesh.rotation.y = Math.PI
    group.add(gMesh)
  }

  // Empena escalonada autêntica da Altstadt (degraus nos bordos laterais, sem cruzar a janela do sótão!)
  if (recipe.steppedGable) {
    const steps = 4
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      const stepHalf = (halfW + 0.14) * (1 - t * 0.72)
      const stepY = totalWallH + roofRise * (t * 0.85 + 0.16)
      for (const side of [-1, 1]) {
        const block = new T.Mesh(new T.BoxGeometry(0.62, 0.42, 0.38), shared.trimSandMat)
        block.position.set(side * stepHalf, stepY, halfD + 0.22)
        group.add(block)
      }
    }
    const apex = new T.Mesh(new T.BoxGeometry(0.76, 0.44, 0.40), shared.trimSandMat)
    apex.position.set(0, totalWallH + roofRise + 0.14, halfD + 0.22)
    group.add(apex)
  }

  const atticWin = new T.Mesh(vitrineQuadGeometry(0.70, 0.78, 3), shared.vitrineMat)
  atticWin.position.set(0, totalWallH + roofRise * 0.42, halfD + 0.20)
  const atticFrame = new T.Mesh(new T.BoxGeometry(0.84, 0.92, 0.14), shared.timberMat)
  atticFrame.position.set(0, totalWallH + roofRise * 0.42, halfD + 0.15)
  const chimney = new T.Mesh(new T.BoxGeometry(0.62, 1.35, 0.62), shared.sandstoneMat)
  chimney.position.set(w * 0.22, totalWallH + roofRise * 0.76, -d * 0.18)
  const chimneyCap = new T.Mesh(new T.BoxGeometry(0.76, 0.15, 0.76), shared.trimSandMat)
  chimneyCap.position.set(w * 0.22, totalWallH + roofRise * 0.76 + 0.72, -d * 0.18)
  group.add(atticFrame, atticWin, chimney, chimneyCap)

  // --- PLACA ESMALTADA E LETREIRO PENDURADO DE FERRO FORJADO ---
  const signLabel = recipe.signText || lot.sign
  if (signLabel) {
    const sw = Math.min(w - 0.7, Math.max(2.6, signLabel.length * 0.27))
    const sh = recipe.signSub ? 0.72 : 0.60
    const plate = paintedSign(signLabel, recipe.signSub, sw, sh, recipe.signBg, recipe.signFg)
    plate.position.set(0, groundH - 0.02, halfD + 0.40)
    group.add(plate)
  }

  let swingingSign: T.Object3D | undefined
  if (recipe.hangingIcon) {
    const bracketX = isBakery ? -halfW + 0.65 : halfW - 0.55
    const bracketY = groundH + 0.55
    const arm = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 1.25), shared.ironMat)
    arm.position.set(bracketX, bracketY, halfD + 0.68)
    const brace = new T.Mesh(new T.BoxGeometry(0.06, 0.82, 0.06), shared.ironMat)
    brace.position.set(bracketX, bracketY - 0.28, halfD + 0.35)
    brace.rotation.x = 0.76
    group.add(arm, brace)

    const hanger = new T.Group()
    hanger.position.set(bracketX, bracketY - 0.06, halfD + 1.15)
    if (recipe.hangingIcon === 'pretzel') {
      // Grande Brezel dourado pendurado na frente da Bäckerei Hug!
      const ring = new T.Mesh(new T.TorusGeometry(0.36, 0.085, 8, 20), shared.goldMat)
      ring.position.y = -0.44
      const cross1 = new T.Mesh(new T.CylinderGeometry(0.062, 0.062, 0.64, 8), shared.goldMat)
      cross1.position.y = -0.44
      cross1.rotation.z = 0.82
      const cross2 = cross1.clone()
      cross2.rotation.z = -0.82
      hanger.add(ring, cross1, cross2)
    } else if (recipe.hangingIcon === 'cross') {
      const greenGlow = new T.MeshStandardMaterial({
        color: '#2f9e59',
        emissive: '#34d16e',
        emissiveIntensity: 0.72,
        roughness: 0.35,
      })
      const vBar = new T.Mesh(new T.BoxGeometry(0.18, 0.68, 0.14), greenGlow)
      vBar.position.y = -0.42
      const hBar = new T.Mesh(new T.BoxGeometry(0.68, 0.18, 0.14), greenGlow)
      hBar.position.y = -0.42
      hanger.add(vBar, hBar)
    } else {
      // Lanterna de ferro forjado com vidro âmbar luminoso
      const lampTop = new T.Mesh(new T.ConeGeometry(0.22, 0.18, 6), shared.ironMat)
      lampTop.position.y = -0.18
      const bulbMat = new T.MeshBasicMaterial({ color: '#ffe59c' })
      const bulb = new T.Mesh(new T.CylinderGeometry(0.14, 0.11, 0.32, 6), bulbMat)
      bulb.position.y = -0.38
      hanger.add(lampTop, bulb)
    }
    group.add(hanger)
    swingingSign = hanger
  }

  // Caixas de bloqueio de câmera e caixa de pick da estação
  group.updateMatrixWorld(true)
  const mainBox = new T.Box3(
    new T.Vector3(-halfW - 0.15, 0, -halfD - 0.15),
    new T.Vector3(halfW + 0.15, totalWallH + roofRise, halfD + 0.25),
  ).applyMatrix4(group.matrixWorld)

  let pickBox: T.Mesh | undefined
  if (lot.station) {
    pickBox = new T.Mesh(
      new T.BoxGeometry(w, totalWallH + roofRise, d + 0.6),
      new T.MeshBasicMaterial({ visible: false }),
    )
    pickBox.position.set(center.x, baseY + (totalWallH + roofRise) / 2, center.z)
    pickBox.rotation.y = yaw
  }

  return {
    group,
    cameraBoxes: [mainBox],
    pickBox,
    bakeryDoorMesh,
    swingingSign,
    emissiveWindows,
  }
}
