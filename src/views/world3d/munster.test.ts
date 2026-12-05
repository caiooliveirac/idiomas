import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { buildMunster, munsterSpot, MUNSTER } from './munster'

describe('Münster ao fundo (D-105)', () => {
  it('fica a ~300 m, 25° à direita de quem olha para o norte (−z), dentro do alcance da câmera (400 m)', () => {
    const p = munsterSpot()
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(MUNSTER.dist, 6)
    expect(p.x).toBeGreaterThan(0); expect(p.z).toBeLessThan(0)
    expect((Math.atan2(p.x, -p.z) * 180) / Math.PI).toBeCloseTo(25, 6)
    expect(MUNSTER.dist + 30).toBeLessThan(400)
  })
  it('ponta 8° a 9° acima do horizonte para a câmera a ~8 m de altura; sem sombra e fora da névoa da cena', () => {
    const g = buildMunster()
    const h = new THREE.Box3().setFromObject(g).max.y
    const deg = (Math.atan2(h - 8, MUNSTER.dist) * 180) / Math.PI
    expect(deg).toBeGreaterThan(8); expect(deg).toBeLessThan(9.2)
    g.traverse(o => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      expect(m.castShadow).toBe(false)
      expect((m.material as THREE.MeshStandardMaterial).fog).toBe(false)
    })
  })
})
