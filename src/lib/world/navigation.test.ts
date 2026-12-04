import { describe, expect, it } from 'vitest'
import { createNavigation } from './navigation'
import type { RegionDef } from './region'
import { LANDSTRASSE } from './regions/de-altstadt'

const ground: RegionDef = {
  ...LANDSTRASSE, size: { width: 14, depth: 12 },
  terrain: { ...LANDSTRASSE.terrain, obstacles: [
    { shape: 'box', bounds: { center: { x: 0, z: 0 }, width: 3, depth: 4, yaw: Math.PI / 4 } },
    { shape: 'circle', center: { x: 0.5, z: 3.1 }, radius: 0.6 },
  ] },
}
const left = { x: -5, z: 0 }, right = { x: 5, z: 0 }

describe('grade e movimento', () => {
  it('chega ao clique, contorna obstáculos e só suaviza por chão livre', () => {
    const nav = createNavigation(ground)
    const route = nav.path(left, right)
    expect(route.length).toBeGreaterThan(1)
    expect(route.at(-1)).toEqual(right)
    for (const [i, point] of route.entries()) expect(nav.clear(i ? route[i - 1] : left, point)).toBe(true)
    expect(nav.path(left, { x: -4, z: 0 })).toEqual([{ x: -4, z: 0 }])
  })

  it('ajusta um clique perto da borda e rejeita o que está longe do mapa', () => {
    const nav = createNavigation(ground)
    const near = nav.path(right, { x: 7.3, z: 0 })
    expect(nav.walkable(near.at(-1))).toBe(true)
    expect(near.at(-1).x).toBeLessThan(7)
    expect(nav.path(right, { x: 10, z: 0 })).toBeNull()
    expect(nav.move(right, { x: 10, z: 0 }).x).toBeLessThan(7)
  })

  it('bloqueia a travessia manual mesmo em um passo longo', () => {
    const nav = createNavigation(ground)
    const end = nav.move(left, { x: 10, z: 0 })
    expect(end.x).toBeLessThan(-2)
    expect(nav.walkable(end)).toBe(true)
  })

  it('não corta o canto diagonal entre duas células ocupadas', () => {
    const from = { x: -0.25, z: -0.25 }, to = { x: 0.25, z: 0.25 }
    const nav = createNavigation({
      ...ground, terrain: { ...ground.terrain, obstacles: [
        { shape: 'circle', center: { x: -0.25, z: 0.25 }, radius: 0.004 },
        { shape: 'circle', center: { x: 0.25, z: -0.25 }, radius: 0.004 },
      ] },
    })
    expect(nav.path(from, to).length).toBeGreaterThan(1)
  })
})
