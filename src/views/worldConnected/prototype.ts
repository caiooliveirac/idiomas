// Fábrica provisória de t4. Reaproveita as peças leves do W21 para exercitar o motor com o kit atual.
import * as THREE from 'three'
import { heightAt, distance, type Point, type RegionDef } from '../../lib/world/region'
import type { Building, BuildingStyle, PropKind, World } from '../../lib/world/worlds'
import { building, kitUrl, label, parseKit, person, play, prop, readKit, type KitLoader } from '../world3d/build'
import { cobble, grass } from '../world3d/textures'
import type { RegionVisual } from './engine'
import { RegionResources } from './resources'
import type { RegionFactory } from './streaming'

type KitBytes = Map<string, ArrayBuffer>
const surface = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 })
const yawFor = (yaw: number) => (Math.round(yaw / (Math.PI / 2)) % 4 + 4) % 4 as Building['face']

function plane(width: number, depth: number, material: THREE.Material, region?: RegionDef) {
  const segments = region?.terrain.heights ? Math.ceil(width / 0.5) : 1
  const rows = region?.terrain.heights ? Math.ceil(depth / 0.5) : 1
  const geometry = new THREE.PlaneGeometry(width, depth, segments, rows).rotateX(-Math.PI / 2)
  if (region?.terrain.heights) {
    const position = geometry.getAttribute('position')
    for (let i = 0; i < position.count; i++) position.setY(i, heightAt(region, { x: position.getX(i), z: position.getZ(i) }))
    geometry.computeVertexNormals()
  }
  return new THREE.Mesh(geometry, material)
}

function strip(region: RegionDef, points: readonly Point[], width: number, color: string) {
  const vertices: number[] = []
  function vertex(x: number, z: number) { vertices.push(x, heightAt(region, { x, z }) + 0.025, z) }
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], length = distance(a, b)
    if (!length) continue
    const n = Math.ceil(length / 0.5), dx = (b.x - a.x) / n, dz = (b.z - a.z) / n
    const ox = -(b.z - a.z) / length * width / 2, oz = (b.x - a.x) / length * width / 2
    for (let j = 0; j < n; j++) {
      const x = a.x + dx * j, z = a.z + dz * j
      vertex(x - ox, z - oz); vertex(x + ox, z + oz); vertex(x + dx - ox, z + dz - oz)
      vertex(x + dx - ox, z + dz - oz); vertex(x + ox, z + oz); vertex(x + dx + ox, z + dz + oz)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.computeVertexNormals()
  return new THREE.Mesh(geometry, surface(color))
}

function ring(radius: number, thickness: number, color: string) {
  return new THREE.Mesh(new THREE.RingGeometry(radius - thickness, radius, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }))
}

function portal(radius: number, text: string) {
  const root = new THREE.Group(), stone = surface('#c7b49a')
  const circle = ring(radius, 0.1, '#fef3ae'); circle.position.y = 0.06
  root.add(circle)
  const post = new THREE.BoxGeometry(0.25, 2.6, 0.32)
  for (const side of [-1, 1]) {
    const upright = new THREE.Mesh(post, stone)
    upright.position.set(0, 1.3, side * (radius + 0.15))
    root.add(upright)
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.3, 2 * radius + 0.6), stone)
  bridge.position.y = 2.62
  root.add(bridge)
  const name = label(text, 0.42, '#27443d', '#fff4d8')
  name.position.y = 3.14
  root.add(name)
  return root
}

export function prototypeFactory(regions: ReadonlyMap<string, RegionDef>, legacy: ReadonlyMap<string, World>): RegionFactory<KitBytes, RegionVisual> {
  return {
    async prepare(region, _variant, signal) {
      const bytes = new Map<string, ArrayBuffer>()
      await Promise.all(region.assets.light.filter(id => kitUrl(id)).map(async id => {
        const encoded = await readKit(id, signal)
        if (encoded) bytes.set(id, encoded)
      }))
      return bytes
    },
    async mount(region, bytes, signal) {
      const owned = new RegionResources()
      const scene = new THREE.Scene(); owned.add(scene)
      try {
        const parsed = await Promise.all([...bytes].map(async ([id, data]) => {
          const gltf = await parseKit(data)
          for (const root of gltf?.scenes || []) owned.add(root)
          return [id, gltf] as const
        }))
        signal.throwIfAborted()
        const byId = new Map(parsed)
        const kit: KitLoader = async id => byId.get(id) || null

        scene.background = new THREE.Color(region.palette.sky)
        scene.fog = new THREE.Fog(region.palette.fog, 30, 65)
        const ambient = new THREE.HemisphereLight('#fff6e3', '#8f826b', 2)
        const sun = new THREE.DirectionalLight(region.palette.sun, 2.7)
        sun.position.set(-12, 22, 14); scene.add(ambient, sun)

        const { width, depth } = region.size
        const legacyWorld = legacy.get(region.id)
        const plaza = region.terrain.ground.light === 'ground/plaza'
        const ground = plane(width, depth, plaza
          ? new THREE.MeshStandardMaterial({ map: cobble(legacyWorld?.plaza || '#a39b8e'), roughness: 0.95 })
          : surface(region.palette.vegetation), region)
        scene.add(ground)
        const pickGround: THREE.Object3D[] = [ground]
        if (!region.terrain.heights) {
          const bank = plane(width + 40, depth + 40,
            new THREE.MeshStandardMaterial({ map: grass(region.palette.vegetation), roughness: 1 }))
          bank.position.y = -0.08
          scene.add(bank)
          pickGround.push(bank)
        }
        for (const path of region.terrain.paths) {
          const mesh = strip(region, path.points, path.width, '#ba9e75')
          scene.add(mesh)
          pickGround.push(mesh)
        }

        const cameraBlocks: THREE.Box3[] = []
        const picks: RegionVisual['picks'][number][] = []
        const occluders: NonNullable<RegionVisual['occluders']>[number][] = []
        for (const [i, lot] of region.lots.entries()) {
          const old = legacyWorld?.buildings.find(b => b.id === lot.id)
          const { center, width, depth, yaw } = lot.bounds
          const recipe = lot.appearance.light.slice('lot/'.length)
          const def: Building = {
            id: lot.id, style: recipe === 'stadtarchiv' ? 'fachwerk' : recipe as BuildingStyle,
            w: width, d: depth, ...center, face: yawFor(yaw), floors: lot.floors,
            plaster: old?.plaster, roof: old?.roof,
            sign: lot.sign && { ...old?.sign, text: lot.sign, bg: old?.sign?.bg || '#2f3a46', fg: old?.sign?.fg || '#fff4dc' },
          }
          const model = recipe === 'stadtarchiv' ? (await kit('stadtarchiv'))?.scene.clone(true) : undefined
          const group = building(def, '#814434', i + 1, model, false)
          group.rotation.y = yaw
          group.position.y = heightAt(region, center)
          scene.add(group)
          group.updateMatrixWorld(true)
          group.traverse(o => {
            if ((o as THREE.Mesh).isMesh && !o.userData.keep) cameraBlocks.push(new THREE.Box3().setFromObject(o).expandByScalar(0.28))
          })
          if (lot.station) picks.push({ kind: 'station', id: lot.station, object: group })
        }
        for (const [i, item] of region.props.entries()) {
          const kind = item.appearance.light.slice('prop/'.length) as PropKind
          const original = legacyWorld?.props[i]
          const text = item.sign ? [item.sign, ...(original?.text?.slice(1) || [])] : undefined
          const object = await prop({ kind, ...item.at, scale: item.scale, rot: item.yaw, text }, '', undefined, kit)
          object.position.y = heightAt(region, item.at)
          scene.add(object)
          if (item.station) picks.push({ kind: 'station', id: item.station, object })
          if (['tree', 'pine', 'lamp', 'litfass'].includes(kind)) {
            occluders.push({ object, at: item.at, radius: (kind === 'lamp' ? 0.6 : 1.8) * (item.scale || 1) })
          }
        }
        for (const exit of region.exits) {
          const gate = portal(exit.radius, regions.get(exit.toRegion)?.name || exit.labelPt)
          gate.position.set(exit.at.x, heightAt(region, exit.at), exit.at.z)
          scene.add(gate)
          picks.push({ kind: 'exit', id: exit.id, object: gate })
        }

        const avatar = await person({ model: 'adventurer' }, '', undefined, kit)
        scene.add(avatar.root); owned.animate(avatar.mixer)
        const contact = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: '#433422', transparent: true, opacity: 0.3, depthWrite: false }))
        scene.add(contact)

        const residents = []
        for (const resident of region.residents) {
          const rig = await person({ model: 'worker' }, '', undefined, kit)
          const { x, z } = resident.at, y = heightAt(region, resident.at)
          rig.root.position.set(x, y, z)
          scene.add(rig.root); owned.animate(rig.mixer)
          const name = label(resident.name, 0.28)
          name.position.set(x, y + 2.13, z)
          name.visible = false
          scene.add(name)
          residents.push({ resident, rig, name })
          picks.push({ kind: 'resident', id: resident.id, object: rig.root })
          picks.push({ kind: 'resident', id: resident.id, object: name })
        }

        const marker = ring(0.45, 0.075, '#fff7bc')
        marker.visible = false
        scene.add(marker)
        signal.throwIfAborted()
        return {
          scene, ground: pickGround, picks, cameraBlocks, occluders,
          update(actor, destination, dt) {
            avatar.root.position.set(actor.x, actor.y, actor.z)
            avatar.root.rotation.y = actor.yaw
            play(avatar, actor.speed > 3 ? 'run' : actor.speed > 0.25 ? 'walk' : 'idle')
            avatar.mixer?.update(dt)
            contact.position.set(actor.x, actor.y + 0.035, actor.z)
            marker.visible = !!destination
            if (destination) marker.position.set(destination.x, heightAt(region, destination) + 0.075, destination.z)
            for (const { resident, rig, name } of residents) {
              const d = distance(resident.at, actor)
              name.visible = d < 5
              rig.root.visible = d < 23
              if (d < 5) rig.root.rotation.y = Math.atan2(actor.x - resident.at.x, actor.z - resident.at.z)
              if (d < 23) rig.mixer?.update(dt)
            }
          },
          dispose: () => owned.dispose(),
        }
      } catch (error) {
        owned.dispose()
        throw error
      }
    },
  }
}
