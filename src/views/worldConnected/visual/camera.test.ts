import * as T from 'three'
import { describe, expect, it } from 'vitest'
import { distance, heightAt } from '../../../lib/world/region'
import { regionPlants } from '../../../lib/world/regionCatalog'
import { addressSeed, building } from './buildings'
import { geometry, placement } from './paint'
import { landscapeHeight } from './terrain'

const DEFAULT_VIEW = { yaw: Math.PI / 4, pitch: 0.72, distance: 18, targetHeight: 1.25 }

describe('enquadramento inicial das regiões do Mundo (beta)', () => {
  it.each(regionPlants)('a câmera inicial de $id não colide em paredes, telhados nem terreno', region => {
    const view = region.view || DEFAULT_VIEW
    const home = region.spawns.home
    const target = new T.Vector3(home.x, heightAt(region, home) + view.targetHeight, home.z)
    const horizontal = Math.cos(view.pitch)
    const direction = new T.Vector3(
      Math.sin(view.yaw) * horizontal,
      Math.sin(view.pitch),
      Math.cos(view.yaw) * horizontal,
    )
    const ray = new T.Ray(target, direction)
    const hit = new T.Vector3()

    for (const lot of region.lots) {
      const { center, width, depth, yaw } = lot.bounds
      const y = heightAt(region, center), matrix = placement(center, y, yaw)
      const design = building(lot, addressSeed(lot.id))
      const wallBox = new T.Box3(
        new T.Vector3(-width / 2 - 0.10, 0, -depth / 2 - 0.10),
        new T.Vector3(width / 2 + 0.10, design.h + 0.27, depth / 2 + 0.10),
      ).applyMatrix4(matrix)
      if (design.cameraBoxes) {
        for (const box of design.cameraBoxes) if (ray.intersectBox(box.applyMatrix4(matrix), hit)) {
          expect(target.distanceTo(hit), `${region.id} bateu no marco ${lot.id}`).toBeGreaterThanOrEqual(view.distance)
        }
        continue
      }
      if (ray.intersectBox(wallBox, hit)) {
        expect(target.distanceTo(hit), `${region.id} bateu na parede de ${lot.id}`).toBeGreaterThanOrEqual(view.distance)
      }
      if (design.roof.body.length) {
        const roof = geometry(design.roof.body, matrix)
        roof.computeBoundingBox()
        const roofBox = roof.boundingBox!.expandByScalar(0.10)
        roof.dispose()
        if (ray.intersectBox(roofBox, hit)) {
          expect(target.distanceTo(hit), `${region.id} bateu no telhado de ${lot.id}`).toBeGreaterThanOrEqual(view.distance)
        }
      }
    }

    for (let s = 0.5; s <= view.distance; s += 0.5) {
      ray.at(s, hit)
      expect(hit.y, `${region.id} entrou no terreno a ${s} m`).toBeGreaterThanOrEqual(landscapeHeight(region, hit.x, hit.z) + 0.25)
    }
  })

  it.each(regionPlants)('mantém moradores da praça de $id visíveis mesmo no alcance reduzido (19 m)', region => {
    const nearHome = region.residents.filter(r => distance(region.spawns.home, r.at) < 19)
    expect(nearHome.length).toBeGreaterThanOrEqual(Math.ceil(region.residents.length / 2))
  })
})
