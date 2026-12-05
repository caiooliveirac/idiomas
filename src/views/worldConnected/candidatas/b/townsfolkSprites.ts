// Camada de moradores de rotina em sprites pré-renderizados 8 direções (Protótipo B).
// Implementa exatamente o mesmo contrato TownsfolkSceneHandle do motor conectado:
// programação por hora do jogo, toque no corpo/etiqueta sem interferir na navegação,
// memória de conversa e zero bonecos 3D fallback.
import * as T from 'three'
import { presentes, regionSpots, type PresentTownsfolk } from '../../../../lib/world/presence'
import { heightAt, type Point, type RegionDef } from '../../../../lib/world/region'
import type { DayPhase, Quality } from '../../visual/render'
import { TOWNSFOLK_CAP_ALTA, TOWNSFOLK_CAP_LEVE, type TownsfolkPickOccluders, type TownsfolkSceneHandle } from '../../visual/townsfolk'
import type { CandidateVisualContext } from '../../render'
import type { DecodedCandidateBAssets } from './manifest'
import { CharacterSprite, spriteIdForTownsfolk } from './sprites'

const BADGE_RANGE = 16
const TURN_RANGE = 5.5
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

interface SpriteSlot {
  person: PresentTownsfolk
  sprite: CharacterSprite
  badge: T.Sprite
  badgeCanvas: HTMLCanvasElement
  badgeTex: T.CanvasTexture
  visible: boolean
}

function makeBadge(text: string): { sprite: T.Sprite; canvas: HTMLCanvasElement; tex: T.CanvasTexture } {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 44
  const ctx = canvas.getContext('2d')!
  ctx.font = '600 19px "Schibsted Grotesk", system-ui, sans-serif'
  const measured = Math.min(224, ctx.measureText(text).width)
  const w = Math.min(248, measured + 26)
  const h = 34
  const x = (canvas.width - w) / 2
  const y = (canvas.height - h) / 2
  ctx.fillStyle = 'rgba(37, 29, 27, 0.90)'
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, h / 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(244, 214, 152, 0.65)'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.fillStyle = '#fff5dd'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1, 224)

  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  const sprite = new T.Sprite(new T.SpriteMaterial({
    map: tex,
    depthTest: false,
    transparent: true,
    sizeAttenuation: false,
    toneMapped: false,
    fog: false,
  }))
  sprite.scale.set(0.24 * (256 / 44) * 0.105, 0.24 * 0.105, 1)
  sprite.renderOrder = 11
  sprite.visible = false
  return { sprite, canvas, tex }
}

export function createSpriteTownsfolkLayer(
  region: RegionDef,
  scene: T.Scene,
  assets: DecodedCandidateBAssets,
  contactTex: T.Texture,
  context?: CandidateVisualContext,
  occluders?: TownsfolkPickOccluders,
) {
  const hasTable = regionSpots(region.id).length > 0
  const getDate = context?.getDate || (() => new Date())
  const slots = new Map<string, SpriteSlot>()
  const raycaster = new T.Raycaster()
  const ndc = new T.Vector2()
  const blockHit = new T.Vector3()

  let disposed = false
  let desiredCap = TOWNSFOLK_CAP_ALTA
  let appliedKey = ''
  let lastActor: Point = region.spawns.home
  let lastCamera: T.PerspectiveCamera | null = null
  let currentPhase: DayPhase = 'tarde'

  function bucketKey(d: Date, cap: number) {
    return `${region.id}:${d.getFullYear()}-${d.getMonth()}-${d.getDate()}:${d.getHours()}:${d.getMinutes()}:${cap}`
  }

  function clearAll() {
    for (const slot of slots.values()) {
      slot.sprite.group.removeFromParent()
      slot.badge.removeFromParent()
      slot.sprite.dispose()
      slot.badge.material.dispose()
      slot.badgeTex.dispose()
    }
    slots.clear()
  }

  function syncNow(d: Date, cap: number) {
    if (!hasTable || disposed) return
    const key = bucketKey(d, cap)
    if (key === appliedKey) return
    appliedKey = key

    const list = presentes(region.id, d, cap)
    const nextIds = new Set(list.map(p => p.id))
    for (const [id, slot] of slots.entries()) {
      if (!nextIds.has(id)) {
        slot.sprite.group.removeFromParent()
        slot.badge.removeFromParent()
        slot.sprite.dispose()
        slot.badge.material.dispose()
        slot.badgeTex.dispose()
        slots.delete(id)
      }
    }

    for (const [i, person] of list.entries()) {
      const y = heightAt(region, person.at)
      let slot = slots.get(person.id)
      if (!slot) {
        const pick = spriteIdForTownsfolk(person.id, person.name)
        const entry = assets.sprites.get(pick.id) || assets.sprites.get('townsfolk_f') || assets.sprites.values().next().value
        if (!entry) continue
        const sprite = new CharacterSprite({
          texture: entry.texture,
          meta: entry.meta,
          worldHeight: 2.08 * person.scale,
          hueShift: pick.hueShift,
          seed: i + 3,
        }, contactTex)
        const badge = makeBadge(person.name)
        scene.add(sprite.group, badge.sprite)
        slot = { person, sprite, badge: badge.sprite, badgeCanvas: badge.canvas, badgeTex: badge.tex, visible: true }
        slots.set(person.id, slot)
      }
      slot.person = person
      slot.sprite.setPosition(person.at.x, y, person.at.z)
      slot.sprite.updateMotion(person.yaw, 0, 0)
      slot.badge.position.set(person.at.x, y + 2.28 * person.scale, person.at.z)
    }
  }

  if (hasTable) syncNow(getDate(), desiredCap)

  const handle: TownsfolkSceneHandle = {
    regionId: region.id,
    pick(clientX, clientY, canvas) {
      if (disposed || !hasTable || !lastCamera) return null
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return null
      ndc.set(2 * (clientX - rect.left) / rect.width - 1, 1 - 2 * (clientY - rect.top) / rect.height)
      raycaster.setFromCamera(ndc, lastCamera)

      const targets: T.Object3D[] = []
      const owner = new Map<T.Object3D, { person: PresentTownsfolk; isBadge: boolean }>()
      for (const slot of slots.values()) {
        if (!slot.visible) continue
        targets.push(slot.sprite.mesh)
        owner.set(slot.sprite.mesh, { person: slot.person, isBadge: false })
        if (slot.badge.visible) {
          targets.push(slot.badge)
          owner.set(slot.badge, { person: slot.person, isBadge: true })
        }
      }
      if (!targets.length) return null
      const hits = raycaster.intersectObjects(targets, false)
      if (!hits.length) return null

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
        const found = owner.get(hit.object)
        if (!found) continue
        if (!found.isBadge && hit.distance > blockDist - 0.05) continue
        return found.person
      }
      return null
    },
    nearest(reach = 2.8) {
      let best: PresentTownsfolk | null = null
      let bestDist = reach
      for (const slot of slots.values()) {
        if (!slot.visible) continue
        const d = distance(slot.person.at, lastActor)
        if (d <= bestDist) {
          best = slot.person
          bestDist = d
        }
      }
      return best
    },
    snapshot() {
      return {
        phase: currentPhase,
        poolSize: slots.size,
        visible: [...slots.values()]
          .filter(s => s.visible)
          .map(s => ({
            id: s.person.id,
            name: s.person.name,
            placeId: s.person.placeId,
            at: s.person.at,
            badgeVisible: s.badge.visible,
          })),
      }
    },
  }

  context?.onTownsfolkReady?.(handle)

  return {
    update(actor: Point, dt: number) {
      lastActor = actor
      if (!hasTable) return
      const now = getDate()
      if (bucketKey(now, desiredCap) !== appliedKey) syncNow(now, desiredCap)
      for (const slot of slots.values()) {
        const d = distance(slot.person.at, actor)
        slot.badge.visible = slot.visible && d < BADGE_RANGE
        const yaw = d < TURN_RANGE
          ? Math.atan2(actor.x - slot.person.at.x, actor.z - slot.person.at.z)
          : slot.person.yaw
        slot.sprite.setHighlight(d < 3.0 ? 0.6 : 0)
        slot.sprite.updateMotion(yaw, 0, dt)
      }
    },
    render(camera: T.PerspectiveCamera, at: Point, quality: Quality, reduced: boolean, phase: DayPhase, fogColor: T.Color, fogNear: number, fogFar: number) {
      lastCamera = camera
      currentPhase = phase
      if (!hasTable) return
      const high = quality === 'alta'
      const nextCap = high ? TOWNSFOLK_CAP_ALTA : TOWNSFOLK_CAP_LEVE
      if (nextCap !== desiredCap) {
        desiredCap = nextCap
        syncNow(getDate(), desiredCap)
      }
      const range = high ? 32 : reduced ? 20 : 24
      for (const slot of slots.values()) {
        const vis = distance(at, slot.person.at) < range
        slot.visible = vis
        slot.sprite.group.visible = vis
        slot.badge.visible = vis && slot.badge.visible
        if (vis) {
          slot.sprite.setPhase(phase, fogColor, fogNear, fogFar)
          slot.sprite.orientToCamera(camera)
        }
      }
    },
    count: () => slots.size,
    dispose() {
      disposed = true
      lastCamera = null
      clearAll()
      context?.onTownsfolkDisposed?.(handle)
    },
  }
}
