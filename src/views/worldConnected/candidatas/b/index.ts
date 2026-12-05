// Protótipo B: recorte de Freiburg híbrido 2D/3D (HD-2D · Ragnarok Online / Octopath Traveler).
// Implementa WorldRenderer usando a simulação do motor conectado sem duplicar física,
// colisão, horários ou diálogos: troca toda a camada visual por cenário 3D pintado em guache,
// Bächle vivo, horizonte do Freiburger Münster em paralaxe e personagens em sprites
// pré-renderizados de 8 direções com oclusão real no Z-buffer.
import * as T from 'three'
import { ancoraFixa, corpoFixoPresente } from '../../../../lib/world/presence'
import { heightAt, type Point, type RegionDef } from '../../../../lib/world/region'
import { occludesView } from '../../../world3d/viewport'
import type { RegionVisual } from '../../engine'
import { RegionResources } from '../../resources'
import { lighting } from '../../visual/render'
import { contactTexture, landscapeHeight } from '../../visual/terrain'
import type { BakeryDoorHook, CandidateVisualContext, WorldRenderer } from '../../render'
import { mergeStaticHierarchy } from './batch'
import { BakeryInteriorOverlay } from './BakeryInteriorOverlay'
import { buildHybridLot } from './buildings'
import {
  CANDIDATE_B_BASE,
  decodeCandidateBAssets,
  prepareCandidateBAssets,
  type PreparedCandidateB,
} from './manifest'
import { createHd2dPostPass } from './postfx'
import { buildHybridProps, buildRoadGateway } from './props'
import { createPaintedHorizon } from './sky'
import { CharacterSprite, spriteIdForResident } from './sprites'
import { createHybridTerrain } from './terrain'
import { createSpriteTownsfolkLayer } from './townsfolkSprites'
import { createBaechleFeature, createFountainWater } from './water'

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

function makeResidentBadge(text: string) {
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
  ctx.fillStyle = 'rgba(42, 30, 26, 0.92)'
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, h / 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(244, 214, 152, 0.72)'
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
  return { sprite, tex }
}

export const candidateBRenderer: WorldRenderer = {
  id: 'b',
  label: 'Protótipo B · HD-2D',
  InteriorOverlay: BakeryInteriorOverlay,
  createFactory(regions, renderer, context?: CandidateVisualContext) {
    return {
      async prepare(_region, _variant, signal): Promise<PreparedCandidateB> {
        return prepareCandidateBAssets(signal)
      },
      async mount(region: RegionDef, preparedRaw: unknown, signal: AbortSignal): Promise<RegionVisual> {
        const prepared = preparedRaw as PreparedCandidateB
        const owned = new RegionResources()
        const scene = new T.Scene()
        owned.add(scene)

        const assets = await decodeCandidateBAssets(prepared, renderer, signal)
        owned.own(assets)
        context?.onAssetStatus?.(assets.status)

        try {
          const cobbleTex = assets.textures.get('cobble-plaza')!
          const sandstoneTex = assets.textures.get('sandstone')!
          const plasterTex = assets.textures.get('plaster')!
          const roofTex = assets.textures.get('roof-tiles')!
          const vitrinesTex = assets.textures.get('vitrines')!
          const lindenTex = assets.textures.get('foliage-linden')!
          const pineTex = assets.textures.get('foliage-pine')!
          const geraniumsTex = assets.textures.get('geraniums')!
          const panoramaTex = assets.textures.get('panorama-freiburg')!

          const skyBg = new T.Color('#b6d2de')
          scene.background = skyBg
          const fog = new T.Fog('#d9d7c8', 38, 108)
          scene.fog = fog

          // Luz de fim de tarde de Freiburg (sol quente #FFD9A0, sombra violeta-azulada #5B5277)
          const setSun = lighting(scene, {
            ...region.palette,
            sky: '#b6d2de',
            fog: '#dfd6c2',
            sun: '#ffdca2',
          })
          // Luz de preenchimento violeta suave para sombras nunca ficarem pretas (Art Bible §3)
          const violetFill = new T.DirectionalLight('#867eb8', 0.45)
          violetFill.position.set(14, 12, -16)
          scene.add(violetFill)

          const postPass = createHd2dPostPass(renderer, scene)
          owned.own(postPass)

          const contact = contactTexture()
          owned.own(contact)

          // Horizonte panorâmico pintado (Münster + Floresta Negra) + poeira dourada bokeh
          const horizon = createPaintedHorizon(panoramaTex, contact)
          scene.add(horizon.root)
          owned.own(horizon)

          // Terreno híbrido com paralelepípedo pintado em guache
          const land = createHybridTerrain(region, cobbleTex)
          scene.add(land.core, ...land.sides)

          // Materiais compartilhados entre fachadas e mobiliário (permite mesclagem em ~16 draw calls!)
          const sandTiled = sandstoneTex.clone()
          sandTiled.repeat.set(3, 1.4)
          sandTiled.needsUpdate = true
          const plasterTiled = plasterTex.clone()
          plasterTiled.repeat.set(2.5, 1.5)
          plasterTiled.needsUpdate = true
          const roofTiled = roofTex.clone()
          roofTiled.repeat.set(3.2, 2.2)
          roofTiled.needsUpdate = true

          const sandstoneMat = new T.MeshStandardMaterial({ map: sandTiled, roughness: 0.90 })
          const trimSandMat = new T.MeshStandardMaterial({ color: '#9c4e43', roughness: 0.88 })
          const plasterMat = new T.MeshStandardMaterial({ map: plasterTiled, vertexColors: true, roughness: 0.90 })
          const roofMat = new T.MeshStandardMaterial({ map: roofTiled, color: '#be573f', roughness: 0.86 })
          const shutterMat = new T.MeshStandardMaterial({ color: '#4b6b4d', roughness: 0.84 })
          const vitrineMat = new T.MeshStandardMaterial({
            map: vitrinesTex,
            emissiveMap: vitrinesTex,
            emissive: new T.Color('#ffd382'),
            emissiveIntensity: 0.52,
            roughness: 0.36,
          })
          const timberMat = new T.MeshStandardMaterial({ color: '#5a3b2b', roughness: 0.88 })
          const ironMat = new T.MeshStandardMaterial({ color: '#373e3c', roughness: 0.48, metalness: 0.55 })
          const goldMat = new T.MeshStandardMaterial({ color: '#e5b244', roughness: 0.36, metalness: 0.48 })
          const doorWoodMat = new T.MeshStandardMaterial({ color: '#78482e', roughness: 0.80 })
          const geraniumMat = new T.MeshStandardMaterial({
            map: geraniumsTex,
            alphaTest: 0.42,
            side: T.DoubleSide,
            roughness: 0.85,
          })
          const awningRedMat = new T.MeshStandardMaterial({ color: '#b8503c', roughness: 0.86 })
          const awningGreenMat = new T.MeshStandardMaterial({ color: '#466c5c', roughness: 0.86 })
          const awningCreamMat = new T.MeshStandardMaterial({ color: '#f3e5c7', roughness: 0.86 })

          const picks: RegionVisual['picks'][number][] = []
          const cameraBlocks: T.Box3[] = []
          const swingingSigns: T.Object3D[] = []
          const emissiveWindows: T.MeshStandardMaterial[] = [vitrineMat]
          const staticBuildings = new T.Group()
          const dynamicExclude = new Set<T.Object3D>()
          let bakeryDoorMesh: T.Mesh | null = null
          let bakeryDoorAt: Point = { x: 6.2, z: -11.3 }

          // Fachadas pintadas com silhuetas, telhados, vitrines e placas distintas
          for (const lot of region.lots) {
            const built = buildHybridLot(
              region,
              lot,
              {
                sandstone: sandstoneTex,
                plaster: plasterTex,
                roofTiles: roofTex,
                vitrines: vitrinesTex,
                geraniums: geraniumsTex,
              },
              {
                sandstoneMat, trimSandMat, plasterMat, roofMat, shutterMat, vitrineMat,
                timberMat, ironMat, goldMat, doorWoodMat, geraniumMat,
                awningRedMat, awningGreenMat, awningCreamMat,
              },
            )
            staticBuildings.add(built.group)
            cameraBlocks.push(...built.cameraBoxes)
            if (built.pickBox && lot.station) {
              scene.add(built.pickBox)
              picks.push({ kind: 'station', id: lot.station, object: built.pickBox })
            }
            if (built.bakeryDoorMesh) {
              // Move o volume de pick da porta para a cena para sobreviver à mesclagem estática
              built.group.updateMatrixWorld(true)
              const worldDoorPos = new T.Vector3()
              built.bakeryDoorMesh.getWorldPosition(worldDoorPos)
              built.bakeryDoorMesh.removeFromParent()
              built.bakeryDoorMesh.position.copy(worldDoorPos)
              built.bakeryDoorMesh.rotation.y = lot.bounds.yaw
              scene.add(built.bakeryDoorMesh)
              bakeryDoorMesh = built.bakeryDoorMesh
              bakeryDoorAt = lot.door || { x: lot.bounds.center.x - 1.2, z: lot.bounds.center.z + lot.bounds.depth / 2 + 0.9 }
            }
            if (built.swingingSign) {
              built.group.updateMatrixWorld(true)
              const wp = new T.Vector3()
              built.swingingSign.getWorldPosition(wp)
              built.swingingSign.removeFromParent()
              built.swingingSign.position.copy(wp)
              built.swingingSign.rotation.y = lot.bounds.yaw
              scene.add(built.swingingSign)
              swingingSigns.push(built.swingingSign)
              built.swingingSign.traverse(n => dynamicExclude.add(n))
            }
            emissiveWindows.push(...built.emissiveWindows)
          }
          scene.add(mergeStaticHierarchy(staticBuildings, dynamicExclude))

          // Sombras de contato/projeção tingidas de violeta (#5B5277) sob fachadas, fonte e mobiliário (1 draw call!)
          const shadowDecals: { x: number; z: number; sx: number; sz: number }[] = [
            ...region.lots.map(l => ({ x: l.bounds.center.x + 1.2, z: l.bounds.center.z + 1.1, sx: l.bounds.width * 0.65, sz: l.bounds.depth * 0.65 })),
            ...region.props
              .filter(p => ['fountain', 'stall', 'herb-stall', 'tree', 'pine', 'bench', 'cafe', 'litfass'].includes(p.appearance.light.split('/').at(-1)!))
              .map(p => {
                const k = p.appearance.light.split('/').at(-1)!
                const r = (k === 'fountain' ? 2.5 : k === 'tree' || k === 'pine' ? 1.85 : k.endsWith('stall') ? 2.1 : 1.0) * (p.scale || 1)
                return { x: p.at.x + 0.45, z: p.at.z + 0.35, sx: r, sz: r * 0.85 }
              }),
          ]
          if (shadowDecals.length) {
            const decGeo = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
            const decMat = new T.MeshBasicMaterial({
              map: contact,
              color: '#524468',
              transparent: true,
              opacity: 0.46,
              depthWrite: false,
            })
            const decInst = new T.InstancedMesh(decGeo, decMat, shadowDecals.length)
            const mat4 = new T.Matrix4()
            for (const [i, d] of shadowDecals.entries()) {
              mat4.makeScale(d.sx, 1, d.sz).setPosition(d.x, heightAt(region, { x: d.x, z: d.z }) + 0.020, d.z)
              decInst.setMatrixAt(i, mat4)
            }
            decInst.instanceMatrix.needsUpdate = true
            scene.add(decInst)
          }

          // Mobiliário urbano, fonte de arenito vermelho e árvores pintadas em camadas
          const propsBuilt = buildHybridProps(
            region,
            {
              sandstone: sandstoneTex,
              linden: lindenTex,
              pine: pineTex,
              geraniums: geraniumsTex,
            },
            { timberMat, ironMat, sandstoneMat, geraniumMat },
          )
          scene.add(propsBuilt.root)
          picks.push(...propsBuilt.picks)

          // Água da fonte + Bächle vivo com Bächleboot vermelho
          const fountainProp = region.props.find(p => p.appearance.light.endsWith('/fountain'))
          const fountainWater = fountainProp ? createFountainWater() : null
          if (fountainProp && fountainWater) {
            const s = (fountainProp.scale || 4.2) / 4.2
            fountainWater.root.position.set(fountainProp.at.x, heightAt(region, fountainProp.at), fountainProp.at.z)
            fountainWater.root.scale.setScalar(s)
            scene.add(fountainWater.root)
          }
          const baechle = region.id === 'de-altstadt' ? createBaechleFeature(region, sandstoneTex) : null
          if (baechle) scene.add(baechle.root)

          // Portais de saída / estrada
          for (const exit of region.exits) {
            const gate = buildRoadGateway(exit, region, sandstoneMat)
            scene.add(gate.group)
            picks.push({ kind: 'exit', id: exit.id, object: gate.pick })
          }

          // --- PERSONAGENS EM SPRITES PRÉ-RENDERIZADOS (8 DIREÇÕES) ---
          const avatarSheet = assets.sprites.get('avatar') || assets.sprites.values().next().value
          if (!avatarSheet) throw new Error('Folha de sprite do avatar ausente no manifesto do Protótipo B')
          const avatarSprite = new CharacterSprite({
            texture: avatarSheet.texture,
            meta: avatarSheet.meta,
            worldHeight: 2.15,
            seed: 0,
          }, contact)
          scene.add(avatarSprite.group)
          owned.own(avatarSprite)

          const residents = region.residents.map((resident, i) => {
            const pick = spriteIdForResident(resident.id, resident.role, resident.name)
            const entry = assets.sprites.get(pick.id) || assets.sprites.get('townsfolk_f') || avatarSheet
            const sprite = new CharacterSprite({
              texture: entry.texture,
              meta: entry.meta,
              worldHeight: 2.10,
              hueShift: pick.hueShift ?? 0,
              seed: i + 1,
            }, contact)
            const y = heightAt(region, resident.at)
            const baseYaw = resident.id === 'hug' ? 0.08 : (0.35 + i * 1.15) % (Math.PI * 2)
            sprite.setPosition(resident.at.x, y, resident.at.z)
            sprite.updateMotion(baseYaw, 0, 0)
            const badge = makeResidentBadge(ancoraFixa(region.id, resident.id)?.label || resident.name)
            badge.sprite.position.set(resident.at.x, y + 2.28, resident.at.z)
            scene.add(sprite.group, badge.sprite)
            owned.own(sprite)
            owned.own(badge.tex)
            picks.push(
              { kind: 'resident', id: resident.id, object: sprite.mesh },
              { kind: 'resident', id: resident.id, object: badge.sprite },
            )
            return { resident, sprite, badge: badge.sprite, baseYaw }
          })

          // Moradores de rotina em sprites (6 no modo Leve, até 12 no modo Alto)
          const townsfolk = createSpriteTownsfolkLayer(region, scene, assets, contact, context, {
            ground: [land.core, ...land.sides],
            picks,
            cameraBlocks,
          })
          owned.own(townsfolk)

          // Marcador dourado de destino de caminhada
          const marker = new T.Mesh(
            new T.RingGeometry(0.32, 0.42, 24).rotateX(-Math.PI / 2),
            new T.MeshBasicMaterial({ color: '#ffe18f', polygonOffset: true, polygonOffsetFactor: -1 }),
          )
          marker.visible = false
          scene.add(marker)

          // Hook interativo da porta da Bäckerei Hug
          let lastCamera: T.PerspectiveCamera | null = null
          const doorRay = new T.Raycaster()
          const doorNdc = new T.Vector2()
          if (bakeryDoorMesh) {
            const doorHook: BakeryDoorHook = {
              doorAt: bakeryDoorAt,
              interiorImageUrl: CANDIDATE_B_BASE + 'textures/interior-baeckerei.webp',
              frauHugSpriteUrl: CANDIDATE_B_BASE + 'sprites/frau_hug.webp',
              isNear(actor) {
                return distance(actor, bakeryDoorAt) <= 3.1
              },
              pick(clientX, clientY, canvas) {
                if (!lastCamera || !bakeryDoorMesh) return false
                const rect = canvas.getBoundingClientRect()
                if (!rect.width || !rect.height) return false
                doorNdc.set(2 * (clientX - rect.left) / rect.width - 1, 1 - 2 * (clientY - rect.top) / rect.height)
                doorRay.setFromCamera(doorNdc, lastCamera)
                return doorRay.intersectObject(bakeryDoorMesh, false).length > 0
              },
            }
            context?.onBakeryDoorReady?.(doorHook)
            owned.own({ dispose() { context?.onBakeryDoorDisposed?.() } })
          }

          let at: Point = region.spawns.home
          let elapsedTime = 0
          let lastStaticMinute = Number.NaN
          let staticPresence = new Map<string, boolean>()

          // Telemetria leve de desenvolvimento/benchmark exposta no canvas para scripts de evidência
          const canvasEl = renderer.domElement
          Object.defineProperty(canvasEl, '__candidateB', {
            configurable: true,
            value: {
              status: () => assets.status,
              avatarSprite: () => avatarSprite.debugState(),
              bakeryDoorAt: () => bakeryDoorAt,
              spriteCount: () => 1 + residents.filter(r => r.sprite.group.visible).length + townsfolk.count(),
            },
          })
          owned.own({
            dispose() {
              Reflect.deleteProperty(canvasEl, '__candidateB')
            },
          })

          return {
            scene,
            ground: [land.core, ...land.sides],
            picks,
            cameraBlocks,
            groundHeight: (x, z) => landscapeHeight(region, x, z),
            update(actor, destination, dt) {
              at = actor
              elapsedTime += dt
              avatarSprite.setPosition(actor.x, actor.y, actor.z)
              avatarSprite.updateMotion(actor.yaw, actor.speed, dt)

              marker.visible = !!destination
              if (destination) {
                marker.position.set(destination.x, heightAt(region, destination) + 0.06, destination.z)
              }

              for (const sign of swingingSigns) {
                sign.rotation.z = Math.sin(elapsedTime * 1.45) * 0.065
              }

              for (const { resident, sprite, badge, baseYaw } of residents) {
                const d = distance(resident.at, actor)
                badge.visible = sprite.group.visible && d < 6.5
                const yaw = d < 5.2 ? Math.atan2(actor.x - resident.at.x, actor.z - resident.at.z) : baseYaw
                sprite.setHighlight(d < 3.0 ? 0.55 : 0)
                sprite.updateMotion(yaw, 0, dt)
              }

              townsfolk.update(actor, dt)
            },
            render(camera, quality, reduced) {
              lastCamera = camera
              const high = quality === 'alta'
              const now = context?.getDate() || new Date()
              const m = Math.floor(now.getTime() / 60_000)
              if (m !== lastStaticMinute) {
                lastStaticMinute = m
                staticPresence = new Map(residents.map(({ resident }) => [resident.id, corpoFixoPresente(region.id, resident.id, now)]))
              }

              const directional = high && !reduced
              const atmo = setSun(at, directional, now.getHours() + now.getMinutes() / 60)
              const night = atmo.phase === 'noite' ? 1 : atmo.phase === 'entardecer' ? 0.35 : 0
              skyBg.set(atmo.sky)
              violetFill.intensity = atmo.phase === 'noite' ? 0.25 : 0.45

              for (const wMat of emissiveWindows) {
                wMat.emissiveIntensity = atmo.phase === 'noite' ? 0.95 : atmo.phase === 'entardecer' ? 0.72 : 0.45
              }

              horizon.update(0.016, atmo.phase)
              fountainWater?.update(0.016, night)
              baechle?.update(0.016, night)
              for (const anim of propsBuilt.animated) anim.update(0.016, elapsedTime, atmo.lampGlow)

              // Orienta todos os sprites para a câmera e atualiza linha de direção (0..7)
              avatarSprite.setPhase(atmo.phase, fog.color, fog.near, fog.far)
              avatarSprite.orientToCamera(camera)

              const visRange = high ? 32 : reduced ? 20 : 25
              for (const { resident, sprite, badge } of residents) {
                const within = distance(at, resident.at) < visRange
                const vis = within && staticPresence.get(resident.id) !== false
                sprite.group.visible = vis
                badge.visible = within && badge.visible
                if (vis) {
                  sprite.setPhase(atmo.phase, fog.color, fog.near, fog.far)
                  sprite.orientToCamera(camera)
                }
              }

              townsfolk.render(camera, at, quality, reduced, atmo.phase, fog.color, fog.near, fog.far)

              // Oculta árvores que fiquem diretamente entre a câmera e o avatar (Art Bible §9)
              for (const occ of propsBuilt.occluders) {
                occ.object.visible = !occludesView(camera.position.x, camera.position.z, at.x, at.z, occ.at.x, occ.at.z, occ.radius)
              }

              postPass.render(camera, quality, directional, night, reduced)
            },
            dispose() {
              owned.dispose()
            },
          }
        } catch (error) {
          owned.dispose()
          throw error
        }
      },
    }
  },
}

export default candidateBRenderer
