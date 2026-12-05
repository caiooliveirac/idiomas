import * as T from 'three'
import { ancoraFixa, corpoFixoPresente } from '../../../lib/world/presence'
import { heightAt, type Point, type RegionDef } from '../../../lib/world/region'
import { label, parseKit, person, play, readKit, type KitLoader } from '../../world3d/build'
import { occludesView } from '../../world3d/viewport'
import type { RegionVisual } from '../engine'
import { RegionResources } from '../resources'
import type { RegionFactory } from '../streaming'
import { prepareArt, decodeArt, paintedPeople, type Pack } from './assets'
import { combineWorker } from './actors'
import { addressSeed, building, enamel } from './buildings'
import { geometry, PaintCells, paintedMaterial, pickBox, placement } from './paint'
import { gateway, instances, instancedKinds, plantGeometries, plantInstances, propModel, propSign, tree } from './props'
import { lighting, regionalRender } from './render'
import { contacts, contactTexture, landscapeHeight, skyTexture, terrain, type Contact } from './terrain'
import { createNightLamps, createTownsfolkLayer, type WorldVisualContext } from './townsfolk'
import { fountainWater } from './water'
import { mountFairDoor, mountStoryProp, storyResidentLook, type StoryViewSource } from './story'
import { mountInterior } from './interior'

interface Prepared {
  kit: Map<string, ArrayBuffer>
  pack: Pack
}
const cloth = ['#9d5e49', '#607e75', '#b18c52', '#777887', '#636e54', '#a37959']
const skin = ['#bb8c6d', '#deb08a', '#a47659', '#dab296', '#947052']
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

export function worldVisualFactory(regions: ReadonlyMap<string, RegionDef>, renderer: T.WebGLRenderer, getStory: StoryViewSource, context?: WorldVisualContext): RegionFactory<Prepared, RegionVisual> {
  return {
    async prepare(region, variant, signal) {
      const [kit, pack] = await Promise.all([
        Promise.all(paintedPeople.filter(id => region.assets.light.includes(id)).map(async id => [id, await readKit(id, signal, '/')] as const)),
        prepareArt(region, variant, signal),
      ])
      return { kit: new Map(kit.filter(([, buffer]) => !!buffer)), pack }
    },
    async mount(region, bytes, signal) {
      const owned = new RegionResources(), scene = new T.Scene()
      owned.add(scene)
      try {
        const models = await Promise.all([...bytes.kit].map(async ([id, buffer]) => {
          const gltf = await parseKit(buffer)
          for (const root of gltf?.scenes || []) owned.add(root)
          return [id, gltf] as const
        }))
        signal.throwIfAborted()
        const kit = new Map(models)
        const getKit: KitLoader = async id => kit.get(id) || null
        if (region.kind === 'interior') return await mountInterior(region, getKit, scene, owned, signal, getStory)
        const art = await decodeArt(bytes.pack, renderer, signal)
        const { light: material, high: pbr } = paintedMaterial(art.grain, art.normal)
        owned.add(new T.Mesh(art.linden || new T.BufferGeometry(), material))
        const sky = skyTexture(region.palette.sky)
        owned.add(new T.Mesh(new T.BufferGeometry(), pbr))
        owned.own(sky)
        const skyBg = new T.Color(region.palette.sky)
        scene.background = skyBg
        const fog = new T.Fog(region.palette.fog, 30, 95)
        scene.fog = fog
        scene.environmentIntensity = 0.42
        const hasFloat = renderer.extensions.has('EXT_color_buffer_float')
        let environment: T.WebGLRenderTarget | null = null
        owned.own({ dispose() { environment?.dispose() } })
        const setSun = lighting(scene, region.palette)
        const rendererPass = regionalRender(renderer, scene)
        owned.own(rendererPass)
        const land = terrain(region)

        scene.add(land.core, ...land.sides)

        const structural = new PaintCells(), picks: RegionVisual['picks'][number][] = []
        const cameraBlocks: T.Box3[] = [], footprints: Contact[] = [], silhouettes: Contact[] = []
        const signRanges: { sign: T.Object3D; at: Point; normal: T.Vector3; range: number }[] = []
        function sign(text: string, matrix: T.Matrix4, x: number, y: number, z: number, w: number, h: number, color: string, yaw = 0) {
          const plate = enamel(text, w, h, color)
          plate.geometry.rotateY(yaw).translate(x, y, z).applyMatrix4(matrix)
          scene.add(plate)
          const at = new T.Vector3(x, y, z).applyMatrix4(matrix)
          const normal = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).transformDirection(matrix)
          signRanges.push({ sign: plate, at, normal, range: 41 })
        }

        const storyProps: ReturnType<typeof mountStoryProp>[] = []
        const fairDoor = mountFairDoor(region, material, getStory, picks)
        if (fairDoor) { storyProps.push(fairDoor); scene.add(fairDoor.root) }
        let tallLandmark = false
        for (const lot of region.lots) {
          const { center, width, depth, yaw } = lot.bounds
          const y = heightAt(region, center), matrix = placement(center, y, yaw)
          const design = building(lot, addressSeed(lot.id))
          structural.add(center, matrix, design.piece)
          const bounds = new T.Box3(new T.Vector3(-width / 2 - 0.10, 0, -depth / 2 - 0.10),
            new T.Vector3(width / 2 + 0.10, design.h + 0.27, depth / 2 + 0.10))
          tallLandmark ||= design.peak > 12
          if (design.cameraBoxes) cameraBlocks.push(...design.cameraBoxes.map(box => box.applyMatrix4(matrix)))
          else cameraBlocks.push(bounds.applyMatrix4(matrix))
          // Os beirais avançam sobre o lote apenas na altura da cobertura.
          const roof = structural.add(center, matrix, design.roof)
          if (roof && !design.cameraBoxes) {
            roof.computeBoundingBox()
            cameraBlocks.push(roof.boundingBox!.expandByScalar(0.10))
          }
          silhouettes.push({ at: { x: center.x + design.h * 0.36, z: center.z - design.h * 0.34 },
            x: width * 0.62 + design.h * 0.35, z: depth * 0.62, yaw: 0.61 })
          if (lot.sign) sign(lot.sign, matrix, 0, design.signY, design.signZ,
            design.signWidth ?? Math.min(width - 0.6, Math.max(2.5, lot.sign.length * 0.30)), design.signHeight ?? 0.66, design.color)
          for (const plate of design.plates || []) sign(plate.text, matrix, plate.x, plate.y, plate.z, plate.width, plate.height, plate.color, plate.yaw)
          const door = region.exits.find(exit => exit.kind === 'door' && exit.lotId === lot.id)
          if (door || lot.station) {
            const volume = pickBox(width, design.peak, depth + 0.48, center, y, yaw)
            scene.add(volume)
            picks.push(door ? { kind: 'door', id: door.id, object: volume } : { kind: 'station', id: lot.station, object: volume })
          }
        }

        const plantCells = new Map<string, { kind: string; at: Point; items: { at: Point; y: number; scale: number; yaw: number }[] }>()
        const features: { root: T.Object3D; update: (dt: number) => void }[] = []
        for (const [i, prop] of region.props.entries()) {
          if (prop.appearance.light.startsWith('story/')) {
            const entry = mountStoryProp(prop, region, material, getStory, picks)
            storyProps.push(entry); scene.add(entry.root)
            continue
          }
          const kind = prop.appearance.light.split('/').at(-1)!
          const { at } = prop, y = heightAt(region, at)
          const fountain = kind === 'fountain' || kind === 'fischbrunnen'
          const market = kind.startsWith('markt-')
          const scale = fountain ? (prop.scale || 4.2) / 4.2 : prop.scale || 1
          const matrix = placement(at, y, prop.yaw, scale)
          if (instancedKinds.has(kind)) {
            const x = Math.floor((at.x + 10) / 20) * 20, z = Math.floor((at.z + 10) / 20) * 20
            const key = `${kind}:${x}:${z}`
            if (!plantCells.has(key)) plantCells.set(key, { kind, at: { x, z }, items: [] })
            plantCells.get(key)!.items.push({ at, y, scale, yaw: prop.yaw ?? i * 2.39996 })
          } else {
            structural.add(at, matrix, propModel(kind, addressSeed(prop.id)))
          }
          if (fountain) {
            const water = fountainWater()
            water.root.applyMatrix4(matrix)
            scene.add(water.root)
            features.push(water)
          }
          const plaque = prop.sign && propSign(prop)
          if (plaque) sign(prop.sign!, matrix, plaque.x, plaque.y, plaque.z, plaque.width, plaque.height, plaque.color, plaque.yaw)
          if (kind === 'ubahn') sign('Marktplatz', matrix, 0.45, 2.42, 1.65, 1.26, 0.24, '#345d78')
          if (prop.station) {
            const radius = kind === 'arena' ? 5.55 : kind === 'stage' || kind === 'kiosk' ? 2.15 : 1.0
            const volume = pickBox(radius * 2, kind === 'arena' ? 2.65 : 3.4, radius * 2, at, y)
            scene.add(volume)
            picks.push({ kind: 'station', id: prop.station, object: volume })
          }
          if (!prop.station && prop.access) {
            const radius = market ? 1.75 * scale : kind === 'haltestelle' ? 2.12 : .7
            const volume = kind === 'haltestelle'
              ? pickBox(3.8, .45, .24, { x: at.x, z: at.z+.89 }, y+2.24, prop.yaw)
              : pickBox(radius * 2, market ? 2.8 : 1.2, market ? 2*scale : radius*2, at, y, prop.yaw)
            scene.add(volume); picks.push({ kind: 'prop', id: prop.id, object: volume })
          }
          if (market || ['tree', 'pine', 'stage', 'kiosk', 'stall', 'herb-stall', 'haltestelle'].includes(kind)) {
            silhouettes.push({ at: { x: at.x + 1.78 * scale, z: at.z - 1.60 * scale }, x: 2.23 * scale,
              z: 0.92 * scale, yaw: 0.76 })
          }
          if (market || fountain || ['stall', 'herb-stall', 'tree', 'pine', 'bench', 'stage', 'kiosk', 'cafe', 'ambulance', 'car', 'haltestelle'].includes(kind)) {
            const radius = (fountain ? 2.4 : kind === 'stage' || kind === 'kiosk' ? 2.36 : kind === 'cafe' ? 0.95 : kind === 'tree' ? 1.25 : 1.36) * scale
            const oriented = market || kind.endsWith('stall') || kind === 'bench' || kind === 'ambulance' || kind === 'car'
            footprints.push({ at, x: radius, z: radius * (market || kind.endsWith('stall') || kind === 'bench' ? 0.57 : 0.89), yaw: oriented ? prop.yaw : undefined })
          }
        }
        const plants = new Map<string, ReturnType<typeof plantGeometries>>()
        const planted = [...plantCells.values()].map(entry => {
          if (!plants.has(entry.kind)) plants.set(entry.kind, plantGeometries(entry.kind, entry.kind === 'tree' ? art.linden : undefined))
          const { near, far } = plantInstances(plants.get(entry.kind)!, material, entry.items)
          scene.add(near)
          if (far) scene.add(far)
          return { ...entry, near, far, hidden: new Set<number>() }
        })
        if (region.terrain.splat?.light === 'ground/market-fields') {
          // Silhuetas do entorno pertencem à Altstadt e ficam além da malha navegável.
          for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
            const items = Array.from({ length: 13 }, (_, i) => {
              const lane = i % 2
              const x = sx * (39 + (i * 13 % 39) + 3 * Math.sin(i * 1.6))
              const z = sz * (lane ? 18 + (i * 9 % 21) : 32 + (i * 13 % 27))
              return { at: { x, z }, y: landscapeHeight(region, x, z), yaw: i * 2.4, scale: 0.66 + (i * 13 % 17) * 0.047 }
            })
            scene.add(instances(geometry(tree(sz < 0, true)), material, items))
          }
        }

        if (region.terrain.splat?.light === 'ground/schlossberg') {
          // O Schlossberg estilizado fica fora do rectângulo navegável (só horizonte).
          // Copas simples compartilhadas por instância, com relevo ancorado à mesma receita de terreno.
          for (const pine of [false, true]) {
            const items = Array.from({ length: 7 }, (_, i) => {
              const x = region.size.width/2 + 5 + (i*13%26) + (pine ? 5 : 0)
              const z = -27 + i*8.2 + Math.sin(i*1.7)*2
              return { at: { x,z }, y: landscapeHeight(region,x,z), yaw: i*2.4, scale: .88 + (i%4)*.12 }
            })
            scene.add(instances(geometry(tree(pine, true)), material, items))
          }
        }

        const thresholds: { mesh: T.Mesh; at: Point }[] = []
        for (const exit of region.exits) {
          if (exit.kind === 'door') {
            // Tapete/soleira de interação, sem gerar arco de fronteira na calçada.
            const threshold = new T.Mesh(new T.RingGeometry(0.48, 0.56, 28).rotateX(-Math.PI / 2),
              new T.MeshBasicMaterial({ color: '#f1d48f', side: T.DoubleSide }))
            threshold.position.set(exit.at.x, heightAt(region, exit.at) + 0.035, exit.at.z)
            scene.add(threshold)
            thresholds.push({ mesh: threshold, at: exit.at })
            picks.push({ kind: 'door', id: exit.id, object: threshold })
            continue
          }
          const { at } = exit, y = heightAt(region, at)
          const matrix = placement(at, y)
          structural.add(at, matrix, gateway(exit.radius))
          // O texto da planta da chegada é o que aparece na estrada.
          const destination = regions.get(exit.toRegion)
          const name = exit.sign || destination?.name || exit.labelPt
          sign(name, matrix, 0.46, 3.56, 0, 1.52, 0.38, '#3e5e50', Math.PI / 2)
          sign(name, matrix, -0.46, 3.56, 0, 1.52, 0.38, '#3e5e50', -Math.PI / 2)
          const volume = pickBox(0.85, 5.0, exit.radius * 2 + 1.4, at, y)
          scene.add(volume)
          picks.push({ kind: 'exit', id: exit.id, object: volume })
        }
        structural.finish(scene, material)

        const contact = contactTexture()
        const avatar = await person({ model: 'adventurer', colors: { Green: '#708053', LightGreen: '#9a9f62' } }, '', undefined, getKit)
        scene.add(avatar.root); owned.animate(avatar.mixer)
        const avatarContact = new T.Mesh(new T.PlaneGeometry(1.62, 1.38).rotateX(-Math.PI / 2),
          new T.MeshBasicMaterial({ map: contact, color: '#382e21', transparent: true, opacity: 0.77, depthWrite: false }))
        scene.add(avatarContact)
        const residents = await Promise.all(region.residents.map(async (resident, i) => {
          const rig = await person(storyResidentLook(resident.id) || { model: 'worker', colors: {
            Shirt: resident.missionId === 'consulta' ? '#ddd4bd' : cloth[i % cloth.length],
            Pants: i % 2 ? '#555e53' : '#566e7b', Skin: skin[i % skin.length], Hair: i % 3 === 0 ? '#605b53' : '#533e32',
          } }, '', undefined, getKit)
          const { x, z } = resident.at, y = heightAt(region, resident.at)
          if (resident.appearance.light !== 'resident/woman') combineWorker(rig.root, owned)
          rig.root.position.set(x, y, z)
          rig.root.rotation.y = 0.38 + i * 1.15
          const badge = label(ancoraFixa(region.id, resident.id)?.label || resident.name, 0.28, 'rgba(37,53,47,.91)', '#fff2d5')
          badge.position.set(x, y + 2.12, z)
          badge.visible = false
          scene.add(rig.root, badge); owned.animate(rig.mixer)
          return { resident, rig, badge }
        }))
        const residentContacts = residents.length
          ? contacts(region, residents.map(({ resident }) => ({ at: resident.at, x: 0.65, z: 0.52 })), contact)
          : null
        if (residentContacts) scene.add(residentContacts)
        const lamps = createNightLamps(region, scene, contact)
        const townsfolk = await createTownsfolkLayer(region, scene, owned, getKit, contact, context, {
          ground: [land.core, ...land.sides], picks, cameraBlocks,
        })
        const contactPose = new T.Matrix4()
        const visibleResidents = new Set<number>()
        for (const [i, { resident, rig, badge }] of residents.entries()) {
          visibleResidents.add(i)
          picks.push({ kind: 'resident', id: resident.id, object: rig.root }, { kind: 'resident', id: resident.id, object: badge })
        }
        const actors = [avatar, ...residents.map(r => r.rig)]
        for (const actor of actors) actor.root.traverse(object => { object.castShadow = false })
        if (footprints.length) scene.add(contacts(region, footprints, contact))
        const castPaint = silhouettes.length ? contacts(region, silhouettes, contact, 0.42) : null
        if (castPaint) scene.add(castPaint)

        const marker = new T.Mesh(new T.RingGeometry(0.35, 0.43, 24).rotateX(-Math.PI / 2),
          new T.MeshBasicMaterial({ color: '#f5dd96', polygonOffset: true, polygonOffsetFactor: -1 }))
        marker.visible = false
        scene.add(marker)
        signal.throwIfAborted()
        let at: Point = region.spawns.home
        const paintwork: T.Mesh[] = []
        scene.traverse(object => {
          if ((object as T.Mesh).material === material) paintwork.push(object as T.Mesh)
        })
        const frustum = new T.Frustum(), projection = new T.Matrix4()
        const actorEnvelope = new T.Sphere(new T.Vector3(), 1.6)
        let richMaterials = false, darkSky = false
        let lastStaticMinute = Number.NaN
        let staticPresence = new Map<string, boolean>()
        function setMaterials(high: boolean, dark: boolean) {
          if (high !== richMaterials) {
            richMaterials = high
            if (high && hasFloat && !environment) {
              const generator = new T.PMREMGenerator(renderer)
              try { environment = generator.fromEquirectangular(sky) } finally { generator.dispose() }
            }
            scene.environment = high ? environment?.texture || null : null
            for (const mesh of paintwork) mesh.material = high ? pbr : material
          }
          darkSky = dark
          scene.background = high && !darkSky ? sky : skyBg
        }

        return {
          scene, ground: [land.core, ...land.sides], picks, cameraBlocks,
          groundHeight: (x, z) => landscapeHeight(region, x, z),
          update(actor, destination, dt) {
            at = actor
            avatar.root.position.set(actor.x, actor.y, actor.z)
            avatar.root.rotation.y = actor.yaw
            play(avatar, actor.speed > 3 ? 'run' : actor.speed > 0.25 ? 'walk' : 'idle')
            avatar.mixer?.update(dt)
            avatarContact.position.set(actor.x, actor.y + 0.033, actor.z)
            marker.visible = !!destination
            if (destination) marker.position.set(destination.x, heightAt(region, destination) + 0.066, destination.z)
            for (const { update } of features) update(dt)
            for (const entry of storyProps) entry.tick(actor, dt)
            for (const { resident, rig, badge } of residents) {
              const d = distance(resident.at, actor)
              badge.visible = d < 4.25
              if (d < 5) rig.root.rotation.y = Math.atan2(actor.x - resident.at.x, actor.z - resident.at.z)
              if (d < 19 && rig.root.visible) rig.mixer?.update(dt)
            }
            townsfolk.update(actor, dt)
          },
          render(camera, quality, reduced) {
            const high = quality === 'alta'
            // O zoom mais aberto permite ler o contorno de marcos altos. Ao aproximar,
            // a lente volta à da rua: mesma órbita, raycast e controles, sem cortar a flecha.
            const portrait = camera.aspect < 1
            const baseFov = portrait ? 38 : 34
            const arm = Math.hypot(camera.position.x - at.x, camera.position.z - at.z)
            const fov = baseFov + (tallLandmark ? 26 * T.MathUtils.smoothstep(arm, 13, 22) : 0)
            if (Math.abs(camera.fov - fov) > .05) {
              camera.fov = fov
              camera.updateProjectionMatrix()
            }
            camera.updateMatrixWorld()
            frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
            const now = context?.getDate() || new Date()
            const m = Math.floor(now.getTime() / 60_000)
            if (m !== lastStaticMinute) {
              lastStaticMinute = m
              staticPresence = new Map(residents.map(({ resident }) => [resident.id, corpoFixoPresente(region.id, resident.id, now)]))
            }
            const directional = high && !reduced
            const atmo = setSun(at, directional, now.getHours() + now.getMinutes() / 60)
            skyBg.set(atmo.sky)
            setMaterials(high, atmo.phase === 'noite' || atmo.phase === 'entardecer')
            structural.lod(at, high, reduced, tallLandmark)
            lamps.setGlow(atmo.lampGlow)
            if (castPaint) castPaint.visible = !directional && !reduced && atmo.lampGlow < 0.8
            townsfolk.render(camera, at, quality, reduced, atmo.phase)
            for (const [i, { resident, rig, badge }] of residents.entries()) {
              const withinRange = distance(at, resident.at) < (high ? 28 : reduced ? 19 : 22)
              const staged = getStory().visible(region.id, resident.id, 'resident')
              actorEnvelope.center.set(resident.at.x, heightAt(region, resident.at) + 1, resident.at.z)
              const visible = withinRange && staged && staticPresence.get(resident.id) !== false && frustum.intersectsSphere(actorEnvelope)
              rig.root.visible = visible
              // A etiqueta da entrada antiga continua clicável, sem um segundo corpo fora da agenda.
              badge.visible = withinRange && staged && badge.visible
              if (visibleResidents.has(i) === visible) continue
              if (visible) visibleResidents.add(i); else visibleResidents.delete(i)
              if (residentContacts) {
                const { x, z } = resident.at
                contactPose.makeScale(visible ? 0.65 : 0, 1, visible ? 0.52 : 0).setPosition(x, heightAt(region, resident.at) + 0.022, z)
                residentContacts.setMatrixAt(i, contactPose)
                residentContacts.instanceMatrix.needsUpdate = true
              }
            }
            for (const { mesh, at: point } of thresholds) {
              mesh.visible = distance(at, point) < 18
            }
            for (const { sign: plate, at: point, normal, range } of signRanges) {
              // Placas são FrontSide; evitar submit de verso (já invisível para o jogador).
              const front = (camera.position.x-point.x)*normal.x + (camera.position.z-point.z)*normal.z > 0
              plate.visible = front && distance(at, point) < (high ? range : reduced ? 18 : 22)
            }
            for (const cell of planted) {
              const { near, far, items, hidden } = cell
              const d = distance(at, cell.at)
              near.visible = d < (high ? 33 : reduced ? 19 : 24) || !far
              if (far) far.visible = !near.visible
              if (!far || !near.visible) continue
              for (const [i, item] of items.entries()) {
                const occludes = camera.position.y < item.y + item.scale * 5.25 &&
                  occludesView(camera.position.x, camera.position.z, at.x, at.z, item.at.x, item.at.z, item.scale * 1.28)
                if (hidden.has(i) === occludes) continue
                if (occludes) hidden.add(i); else hidden.delete(i)
                near.setMatrixAt(i, placement(item.at, item.y, item.yaw, occludes ? 0.0001 : item.scale))
                near.instanceMatrix.needsUpdate = true
              }
            }
            rendererPass.render(camera, quality, directional)
          },
          dispose() { owned.dispose() },
        }
      } catch (error) {
        owned.dispose()
        throw error
      }
    },
  }
}
