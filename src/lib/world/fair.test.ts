import { describe, expect, it } from 'vitest'
import { stations } from '../game/city'
import { withFair, withFairResidents } from './fair'
import { DE_WORLD, ES_WORLD, worldFor, nearest, resolve, colliders } from './worlds'
import { mapMarks } from '../../views/world3d/hud/marks'
import { fairSquare, fairStall } from '../../views/world3d/fairScenery'
import { Box3, Mesh, Raycaster, Vector3 } from 'three'

const places = stations({ due: 0, newCards: 0, beast: null, quests: null, combos: [], leech: null })
describe('feira de Freiburg', () => {
  it('instala a feira uma vez e mantém os pontos dos outros idiomas', () => {
    const world = withFair(DE_WORLD)
    expect(withFair(world)).toBe(world)
    expect(world.props.length).toBe(DE_WORLD.props.length + 2)
    const residents = withFairResidents(world, [])
    expect(withFairResidents(world, residents)).toEqual(residents)
    expect(withFairResidents(withFair(DE_WORLD), [])).toEqual(residents)
    for (const other of [ES_WORLD, worldFor('fr', 'Salut', '#ace')]) {
      expect(withFair(other)).toBe(other)
      expect(withFairResidents(other, [])).toEqual([])
    }
  })
  it('chega às duas âncoras a pé e pelo destino do mapa nos modos leve e HD', () => {
    const world = withFair(DE_WORLD), residents = withFairResidents(world, [])
    const marks = mapMarks(world, residents, places, () => null)
    for (const p of residents) {
      expect(marks.find(m => m.id === p.npc.id)).toMatchObject({ kind: 'npc', go: '#feira', x: p.x, z: p.z })
      expect(world.say(p.npc, {})).toBe(p.npc.line)
      for (const decor of [[], world.decor]) {
        const obstacles = colliders(world, decor)
        for (let i = 0; i <= 40; i++) {
          const x = world.spawn.x + (p.x - world.spawn.x) * i / 40, z = world.spawn.z + (p.z - world.spawn.z) * i / 40
          const [rx, rz] = resolve(world, obstacles, x, z)
          expect(Math.hypot(rx - x, rz - z), p.npc.id).toBeLessThan(0.0001)
        }
        expect(nearest(world, residents, places, p.x, p.z)).toMatchObject({ kind: 'npc', id: p.npc.id })
      }
    }
  })
  it('vê o mostrador exposto pela frente da banca à altura de Brandt e da câmera', () => {
    const world = withFair(DE_WORLD)
    const brandt = withFairResidents(world, [])[0]
    const stall = fairStall(world.props.find(p => p.station === 'antiquariat-brandt')!)!
    const compass = stall.getObjectByName('B 17')!
    compass.visible = true
    stall.updateMatrixWorld(true)
    const center = new Box3().setFromObject(compass).getCenter(new Vector3())
    for (const eye of [
      new Vector3(brandt.x, 1.62, brandt.z),
      new Vector3(brandt.x, 3.25, brandt.z + 7.5),
    ]) {
      const hit = new Raycaster(eye, center.clone().sub(eye).normalize()).intersectObject(stall, true)[0]
      expect(hit?.object).toBe(compass)
    }
  })
  it('usa até quatro malhas na feira e só expõe a bússola após a decisão', () => {
    const world = withFair(DE_WORLD)
    const objects = [fairSquare(), ...world.props.flatMap(p => fairStall(p) || [])]
    let meshes = 0
    for (const obj of objects) obj.traverse(o => {
      if (o instanceof Mesh) {
        meshes++
        expect(o.geometry.getAttribute('color').count).toBe(o.geometry.getAttribute('position').count)
        o.geometry.dispose()
        o.material.dispose()
      }
    })
    expect(meshes).toBe(4)
    expect(objects.map(o => o.getObjectByName('B 17')).find(Boolean)?.visible).toBe(false)
  })
})
