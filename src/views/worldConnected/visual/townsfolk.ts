// Renderização em pool dos moradores de rotina e brilho barato de postes à noite (#390 / #385).
// Reaproveita os mesmos rigs (worker combinado em 1 draw call com cores no vértice), 1 InstancedMesh
// de sombras de contato e texturas de etiqueta recicláveis: trocar a hora do jogo não recarrega a região
// nem aloca novas geometrias/texturas.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { heightAt, type Point, type RegionDef } from '../../../lib/world/region'
import { presentes, regionSpots, type PresentTownsfolk, type TownsfolkColors } from '../../../lib/world/presence'
import { person, type KitLoader, type Rig } from '../../world3d/build'
import { RegionResources } from '../resources'
import type { DayPhase, Quality } from './render'

export const TOWNSFOLK_CAP_LEVE = 6
export const TOWNSFOLK_CAP_ALTA = 12
const BADGE_RANGE = 15.5
const TURN_RANGE = 5.5
const ANIMATE_RANGE = 19

interface ColorRange {
  part: keyof TownsfolkColors | 'other'
  start: number
  count: number
}

interface PoolSlot {
  rig: Rig
  colorAttr: T.BufferAttribute | null
  ranges: ColorRange[]
  fallbackBody: T.MeshStandardMaterial | null
  badge: T.Sprite
  badgeCanvas: HTMLCanvasElement
  badgeTex: T.CanvasTexture
  badgeText: string
  assigned: PresentTownsfolk | null
  visible: boolean
}

export interface TownsfolkSceneHandle {
  regionId: string
  pick(clientX: number, clientY: number, canvas: HTMLCanvasElement): PresentTownsfolk | null
  nearest(reach?: number): PresentTownsfolk | null
  snapshot(): { phase: DayPhase; visible: { id: string; name: string; placeId: string; at: Point; badgeVisible: boolean }[]; poolSize: number }
}

export interface WorldVisualContext {
  getDate: () => Date
  onTownsfolkReady?: (handle: TownsfolkSceneHandle) => void
  onTownsfolkDisposed?: (handle: TownsfolkSceneHandle) => void
}

export interface TownsfolkPickOccluders {
  ground: T.Object3D[]
  picks: readonly { object: T.Object3D }[]
  cameraBlocks: readonly T.Box3[]
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

function partKey(name: string): keyof TownsfolkColors | 'other' {
  if (name === 'Shirt' || name === 'Pants' || name === 'Skin' || name === 'Hair' || name === 'Socks') return name
  return 'other'
}

/** Combina as 6 partes do Worker em 1 SkinnedMesh mantendo os intervalos de vértice para recolorir em pool. */
function combinePooledWorker(root: T.Object3D, owned: RegionResources): { colorAttr: T.BufferAttribute | null; ranges: ColorRange[] } {
  const parts: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>[] = []
  root.traverse(node => {
    if ((node as T.SkinnedMesh).isSkinnedMesh) parts.push(node as typeof parts[number])
  })
  if (parts.length !== 6) return { colorAttr: null, ranges: [] }
  const [first] = parts
  if (!parts.every(part => part.parent === first.parent && part.matrix.equals(first.matrix) &&
    part.bindMatrix.equals(first.bindMatrix) && part.material.isMeshStandardMaterial &&
    part.skeleton.bones.every((bone, i) => bone === first.skeleton.bones[i]))) {
    return { colorAttr: null, ranges: [] }
  }

  const ranges: ColorRange[] = []
  let offset = 0
  const painted = parts.map(part => {
    const g = part.geometry.clone()
    const count = g.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) part.material.color.toArray(colors, i * 3)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    ranges.push({ part: partKey(part.material.name), start: offset, count })
    offset += count
    return g
  })
  const merged = mergeGeometries(painted)
  painted.forEach(g => g.dispose())
  if (!merged) return { colorAttr: null, ranges: [] }

  const material = new T.MeshLambertMaterial({ vertexColors: true })
  const human = new T.SkinnedMesh(merged, material)
  human.name = first.name
  human.position.copy(first.position)
  human.quaternion.copy(first.quaternion)
  human.scale.copy(first.scale)
  human.bindMode = first.bindMode
  human.bind(first.skeleton, first.bindMatrix)
  human.frustumCulled = false
  human.castShadow = false
  first.parent.add(human)
  for (const part of parts) {
    part.removeFromParent()
    owned.add(part)
  }
  return { colorAttr: merged.getAttribute('color') as T.BufferAttribute, ranges }
}

const tmpColor = new T.Color()

function recolorSlot(slot: PoolSlot, colors: TownsfolkColors) {
  if (slot.colorAttr && slot.ranges.length) {
    const arr = slot.colorAttr.array as Float32Array
    for (const r of slot.ranges) {
      if (r.part === 'other') continue
      tmpColor.set(colors[r.part])
      for (let i = r.start; i < r.start + r.count; i++) {
        arr[i * 3] = tmpColor.r
        arr[i * 3 + 1] = tmpColor.g
        arr[i * 3 + 2] = tmpColor.b
      }
    }
    slot.colorAttr.needsUpdate = true
  } else if (slot.fallbackBody) {
    slot.fallbackBody.color.set(colors.Shirt)
  }
}

function createBadgeSprite(): { sprite: T.Sprite; canvas: HTMLCanvasElement; tex: T.CanvasTexture } {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 44
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  const sprite = new T.Sprite(new T.SpriteMaterial({
    map: tex, depthTest: false, transparent: true, sizeAttenuation: false, toneMapped: false, fog: false,
  }))
  // Proporção equivalente à etiqueta dos residentes (h ≈ 0.25, largura fixa na tela sem distorção).
  sprite.scale.set(0.25 * (256 / 44) * 0.105, 0.25 * 0.105, 1)
  sprite.renderOrder = 11
  sprite.visible = false
  return { sprite, canvas, tex }
}

function paintBadge(slot: PoolSlot, text: string) {
  if (slot.badgeText === text) return
  slot.badgeText = text
  const { badgeCanvas: c, badgeTex: tex } = slot
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, c.width, c.height)
  ctx.font = '600 20px "Schibsted Grotesk", system-ui, sans-serif'
  const measured = Math.min(224, ctx.measureText(text).width)
  const w = Math.min(248, measured + 26)
  const h = 34
  const x = (c.width - w) / 2
  const y = (c.height - h) / 2
  ctx.fillStyle = 'rgba(26, 40, 48, 0.92)'
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, h / 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 240, 206, 0.48)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = '#fff5dd'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, c.width / 2, c.height / 2 + 1, 224)
  tex.needsUpdate = true
}

/** Halo emissivo barato nos postes existentes à noite (2 InstancedMesh no total, 0 PointLights no Leve). */
export function createNightLamps(region: RegionDef, scene: T.Scene, contact: T.Texture) {
  const lamps = region.props.filter(p => p.appearance.light.split('/').at(-1) === 'lamp')
  if (!lamps.length) return { setGlow(_glow: number) {} }

  const bulbGeo = new T.BoxGeometry(0.30, 0.36, 0.30)
  const bulbMat = new T.MeshBasicMaterial({
    color: '#ffe399', transparent: true, opacity: 0.92, fog: false, toneMapped: false,
  })
  const bulbs = new T.InstancedMesh(bulbGeo, bulbMat, lamps.length)

  const poolGeo = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const poolMat = new T.MeshBasicMaterial({
    color: '#ffcf7a', map: contact, transparent: true, opacity: 0.24, depthWrite: false,
    blending: T.AdditiveBlending, fog: false,
  })
  const pools = new T.InstancedMesh(poolGeo, poolMat, lamps.length)

  const pose = new T.Matrix4()
  for (const [i, lamp] of lamps.entries()) {
    const scale = lamp.scale || 1
    const y = heightAt(region, lamp.at)
    pose.makeScale(scale, scale, scale).setPosition(lamp.at.x, y + 2.86 * scale, lamp.at.z)
    bulbs.setMatrixAt(i, pose)
    pose.makeScale(2.4 * scale, 1, 2.4 * scale).setPosition(lamp.at.x, y + 0.029, lamp.at.z)
    pools.setMatrixAt(i, pose)
  }
  bulbs.instanceMatrix.needsUpdate = true
  pools.instanceMatrix.needsUpdate = true
  bulbs.visible = false
  pools.visible = false
  scene.add(bulbs, pools)

  let lastGlow = -1
  return {
    setGlow(glow: number) {
      if (Math.abs(glow - lastGlow) < 0.01) return
      lastGlow = glow
      const on = glow > 0.05
      bulbs.visible = on
      pools.visible = on
      if (on) {
        bulbMat.opacity = 0.62 + 0.35 * glow
        poolMat.opacity = 0.16 + 0.18 * glow
      }
    },
  }
}

export async function createTownsfolkLayer(
  region: RegionDef,
  scene: T.Scene,
  owned: RegionResources,
  getKit: KitLoader,
  contact: T.Texture,
  context?: WorldVisualContext,
  occluders?: TownsfolkPickOccluders,
) {
  const hasTable = regionSpots(region.id).length > 0
  const getDate = context?.getDate || (() => new Date())
  const pool: PoolSlot[] = []
  const contactPose = new T.Matrix4()
  const raycaster = new T.Raycaster()
  const ndc = new T.Vector2()
  const blockHit = new T.Vector3()

  // 1 InstancedMesh compartilhado para todas as sombras de contato dos moradores de rotina.
  let shadows: T.InstancedMesh | null = null
  if (hasTable) {
    const geo = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
    const mat = new T.MeshBasicMaterial({ color: '#3e3528', map: contact, transparent: true, opacity: 0.66, depthWrite: false })
    shadows = new T.InstancedMesh(geo, mat, TOWNSFOLK_CAP_ALTA)
    contactPose.makeScale(0, 1, 0)
    for (let i = 0; i < TOWNSFOLK_CAP_ALTA; i++) shadows.setMatrixAt(i, contactPose)
    shadows.instanceMatrix.needsUpdate = true
    scene.add(shadows)
  }

  let disposed = false
  let syncing = false
  let desiredCap = TOWNSFOLK_CAP_LEVE
  let appliedKey = ''
  let lastActor: Point = region.spawns.home
  let lastCamera: T.PerspectiveCamera | null = null
  let currentPhase: DayPhase = 'tarde'
  let isHighQuality = false
  let animTurn = 0

  async function growPoolTo(target: number) {
    const needed = Math.min(TOWNSFOLK_CAP_ALTA, target)
    while (pool.length < needed && !disposed) {
      const rig = await person({
        model: 'worker',
        colors: { Shirt: '#607e75', Pants: '#555e53', Skin: '#deb08a', Hair: '#533e32' },
      }, '', undefined, getKit)
      if (disposed) {
        // O mount pode ter sido descartado enquanto person() resolvia.
        const orphan = new RegionResources()
        orphan.add(rig.root)
        orphan.animate(rig.mixer)
        orphan.dispose()
        return
      }
      rig.root.traverse(o => { o.castShadow = false })
      const { colorAttr, ranges } = combinePooledWorker(rig.root, owned)
      let fallbackBody: T.MeshStandardMaterial | null = null
      if (!colorAttr) {
        rig.root.traverse(o => {
          const m = o as T.Mesh
          if (!fallbackBody && m.isMesh && (m.material as T.MeshStandardMaterial).isMeshStandardMaterial) {
            fallbackBody = m.material as T.MeshStandardMaterial
          }
        })
      }
      const { sprite, canvas, tex } = createBadgeSprite()
      rig.mixer?.update(0.016)
      rig.root.visible = false
      scene.add(rig.root, sprite)
      owned.animate(rig.mixer)
      pool.push({
        rig, colorAttr, ranges, fallbackBody, badge: sprite, badgeCanvas: canvas, badgeTex: tex,
        badgeText: '', assigned: null, visible: false,
      })
    }
  }

  function applyList(list: PresentTownsfolk[]) {
    if (disposed) return
    let dirtyShadows = false
    for (let i = 0; i < pool.length; i++) {
      const slot = pool[i]
      const next = list[i] || null
      if (slot.assigned?.id === next?.id && slot.assigned?.slotId === next?.slotId) {
        slot.assigned = next
        continue // sem repintar buffers/texturas a cada minuto quando nada mudou
      }
      // Desligue a sombra da posição anterior mesmo quando o substituto fica fora do alcance.
      if (shadows && slot.visible) {
        contactPose.makeScale(0, 1, 0)
        shadows.setMatrixAt(i, contactPose)
        dirtyShadows = true
      }
      slot.assigned = next
      slot.badge.visible = false
      if (!next) {
        slot.rig.root.visible = false
        slot.badge.visible = false
        slot.visible = false
        continue
      }
      const y = heightAt(region, next.at)
      recolorSlot(slot, next.colors)
      slot.rig.root.scale.setScalar(next.scale)
      slot.rig.root.position.set(next.at.x, y, next.at.z)
      slot.rig.root.rotation.y = next.yaw
      paintBadge(slot, next.name)
      slot.badge.position.set(next.at.x, y + 2.12 * next.scale, next.at.z)
      // Garante sincronia imediata da sombra ao trocar posição.
      slot.visible = false
      dirtyShadows = true
    }
    if (dirtyShadows && shadows) shadows.instanceMatrix.needsUpdate = true
  }

  function bucketKey(d: Date, cap: number) {
    return `${region.id}:${d.getFullYear()}-${d.getMonth()}-${d.getDate()}:${d.getHours()}:${d.getMinutes()}:${cap}`
  }

  async function syncNow(d: Date, cap: number) {
    if (!hasTable || disposed || syncing) return
    const key = bucketKey(d, cap)
    if (key === appliedKey) return
    syncing = true
    try {
      const list = presentes(region.id, d, cap)
      if (list.length > pool.length) await growPoolTo(list.length)
      if (disposed || cap !== desiredCap || key !== bucketKey(getDate(), cap)) return
      appliedKey = key
      applyList(list)
    } finally {
      syncing = false
    }
  }

  // Pré-popula no mount (máximo 6 no Leve) para o 1º quadro já exibir a praça povoada sem pop-in.
  if (hasTable) await syncNow(getDate(), TOWNSFOLK_CAP_LEVE)

  const handle: TownsfolkSceneHandle = {
    regionId: region.id,
    pick(clientX, clientY, canvas) {
      if (disposed || !hasTable || !lastCamera || bucketKey(getDate(), desiredCap) !== appliedKey) return null
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return null
      ndc.set(2 * (clientX - rect.left) / rect.width - 1, 1 - 2 * (clientY - rect.top) / rect.height)
      raycaster.setFromCamera(ndc, lastCamera)
      const targets: T.Object3D[] = []
      const owner = new Map<T.Object3D, { person: PresentTownsfolk; isBadge: boolean }>()
      for (const slot of pool) {
        if (!slot.assigned || !slot.visible) continue
        targets.push(slot.rig.root)
        owner.set(slot.rig.root, { person: slot.assigned, isBadge: false })
        if (slot.badge.visible) {
          targets.push(slot.badge)
          owner.set(slot.badge, { person: slot.assigned, isBadge: true })
        }
      }
      if (!targets.length) return null
      const hits = raycaster.intersectObjects(targets, true)
      if (!hits.length) return null

      // Só avalia oclusão se acertou algum morador de rotina (custo zero em cliques no chão).
      const groundDist = occluders?.ground.length
        ? (raycaster.intersectObjects(occluders.ground, false)[0]?.distance ?? Infinity)
        : Infinity
      let staticDist = Infinity
      let staticBadgeDist = Infinity
      if (occluders?.picks.length) {
        const pickObjs = occluders.picks.map(p => p.object)
        for (const h of raycaster.intersectObjects(pickObjs, true)) {
          let node: T.Object3D | null = h.object
          let visible = true
          while (node) {
            if (!node.visible) { visible = false; break }
            node = node.parent
          }
          if (!visible) continue
          if ((h.object as T.Sprite).isSprite) {
            if (h.distance < staticBadgeDist) staticBadgeDist = h.distance
          } else if (h.distance <= groundDist + 0.05 && h.distance < staticDist) {
            staticDist = h.distance
          }
        }
      }
      let blockDist = Infinity
      if (occluders?.cameraBlocks.length) {
        for (const box of occluders.cameraBlocks) {
          if (raycaster.ray.intersectBox(box, blockHit)) {
            const d = raycaster.ray.origin.distanceTo(blockHit)
            if (d < blockDist) blockDist = d
          }
        }
      }

      for (const hit of hits) {
        let node: T.Object3D | null = hit.object
        let found: { person: PresentTownsfolk; isBadge: boolean } | undefined
        while (node && node.visible) {
          found = owner.get(node)
          if (found) break
          node = node.parent
        }
        if (!found) continue
        if (found.isBadge) {
          // Etiquetas têm depthTest:false (aparecem acima de chão/prédios); só cedem a outra etiqueta estática mais próxima.
          if (hit.distance <= staticBadgeDist + 0.05) return found.person
          continue
        }
        if (hit.distance > groundDist + 0.05) continue
        if (hit.distance > staticDist - 0.05) continue
        if (hit.distance > blockDist - 0.05) continue
        return found.person
      }
      return null
    },
    nearest(reach = 2.8) {
      let best: PresentTownsfolk | null = null
      let bestDist = reach
      for (const slot of pool) {
        if (!slot.assigned || !slot.visible) continue
        const d = distance(slot.assigned.at, lastActor)
        if (d <= bestDist) { best = slot.assigned; bestDist = d }
      }
      return best
    },
    snapshot() {
      return {
        phase: currentPhase,
        poolSize: pool.length,
        visible: pool
          .filter(s => s.assigned && s.visible)
          .map(s => ({ id: s.assigned!.id, name: s.assigned!.name, placeId: s.assigned!.placeId, at: s.assigned!.at, badgeVisible: s.badge.visible })),
      }
    },
  }

  context?.onTownsfolkReady?.(handle)
  owned.own({
    dispose() {
      disposed = true
      lastCamera = null
      for (const slot of pool) {
        slot.rig.root.removeFromParent()
        slot.badge.removeFromParent()
      }
      pool.length = 0
      shadows?.removeFromParent()
      context?.onTownsfolkDisposed?.(handle)
    },
  })

  return {
    update(actor: Point, dt: number) {
      lastActor = actor
      if (!hasTable) return
      const now = getDate()
      if (bucketKey(now, desiredCap) !== appliedKey) void syncNow(now, desiredCap)
      // No modo Leve, alterna a atualização do AnimationMixer (1 corpo/quadro) para cortar custo de skinning na CPU.
      const turn = pool.length ? animTurn++ % pool.length : 0
      for (let i = 0; i < pool.length; i++) {
        const slot = pool[i]
        if (!slot.assigned) continue
        const d = distance(slot.assigned.at, actor)
        slot.badge.visible = d < BADGE_RANGE
        if (d < TURN_RANGE) {
          slot.rig.root.rotation.y = Math.atan2(actor.x - slot.assigned.at.x, actor.z - slot.assigned.at.z)
        } else {
          slot.rig.root.rotation.y = slot.assigned.yaw
        }
        if (d < ANIMATE_RANGE && (isHighQuality || i === turn)) {
          slot.rig.mixer?.update(isHighQuality ? dt : dt * Math.min(pool.length, 4))
        }
      }
    },
    render(camera: T.PerspectiveCamera, at: Point, quality: Quality, reduced: boolean, phase: DayPhase) {
      lastCamera = camera
      currentPhase = phase
      if (!hasTable) return
      const high = quality === 'alta'
      isHighQuality = high
      const nextCap = high ? TOWNSFOLK_CAP_ALTA : TOWNSFOLK_CAP_LEVE
      if (nextCap !== desiredCap) {
        desiredCap = nextCap
        void syncNow(getDate(), desiredCap)
      }
      const range = high ? 28 : reduced ? 19 : 22
      let dirtyShadows = false
      for (let i = 0; i < pool.length; i++) {
        const slot = pool[i]
        if (!slot.assigned) continue
        const vis = distance(at, slot.assigned.at) < range
        slot.rig.root.visible = vis
        slot.badge.visible = vis && slot.badge.visible
        if (slot.visible !== vis) {
          slot.visible = vis
          if (shadows) {
            if (vis) {
              const { x, z } = slot.assigned.at
              contactPose.makeScale(0.65, 1, 0.52).setPosition(x, heightAt(region, slot.assigned.at) + 0.022, z)
            } else {
              contactPose.makeScale(0, 1, 0)
            }
            shadows.setMatrixAt(i, contactPose)
            dirtyShadows = true
          }
        }
      }
      if (dirtyShadows && shadows) shadows.instanceMatrix.needsUpdate = true
    },
  }
}
