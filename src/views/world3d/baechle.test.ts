import { describe, it, expect } from 'vitest'
import { smoothPath, ribbon } from './baechle'
import { DE_WORLD, colliders, resolve } from '../../lib/world/worlds'

describe('Bächle (D-105)', () => {
  it('caminho suave, dentro da praça e longe de obstáculos (barril, banca, lanternas, bancos)', () => {
    const path = smoothPath(DE_WORLD.baechle!, 0.4)
    expect(path.length).toBeGreaterThan(40)
    const col = colliders(DE_WORLD, DE_WORLD.decor)
    for (const p of path) {
      expect(Math.abs(p.x)).toBeLessThan(DE_WORLD.W / 2); expect(Math.abs(p.z)).toBeLessThan(DE_WORLD.D / 2)
      const [rx, rz] = resolve(DE_WORLD, col, p.x, p.z, 0.45)
      expect(Math.hypot(rx - p.x, rz - p.z), `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeLessThan(1e-6)
    }
    for (const m of DE_WORLD.missionNpcs) for (const p of path) expect(Math.hypot(m.x - p.x, m.z - p.z)).toBeGreaterThan(0.9)
  })
  it('fita: dois vértices por ponto, largura certa, uv ao longo em metros', () => {
    const g = ribbon([{ x: 0, z: 0 }, { x: 0, z: 4 }], 0.4, 0, 0.02)
    const p = g.getAttribute('position'), uv = g.getAttribute('uv')
    expect(p.count).toBe(4)
    expect(Math.abs(p.getX(0) - p.getX(1))).toBeCloseTo(0.4, 6)
    expect(uv.getX(2)).toBeCloseTo(4, 6)
    expect(g.getIndex()!.count).toBe(6)
  })
})
