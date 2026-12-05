import { BufferAttribute, BufferGeometry, Mesh } from 'three'
import { describe, expect, it } from 'vitest'
import { bakeLindenMesh } from './packedGeometry'

function model() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Uint16Array([0, 50, 0, 350, 5150, 300]), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Int8Array([0, 127, 0, 0, 127, 0]), 3, true))
  const mesh = new Mesh(geometry)
  mesh.position.set(-0.17, -0.055, -0.20)
  mesh.scale.setScalar(0.001)
  mesh.updateMatrixWorld(true)
  return mesh
}

describe('encaixe do GLB regional com Meshopt', () => {
  it('bakeia os metros sem truncar posições ou perder normais quantizadas', () => {
    const mesh = model()
    const baked = bakeLindenMesh(mesh)
    expect(baked.getAttribute('position').getX(0)).toBeCloseTo(-0.17)
    expect(baked.getAttribute('position').getY(1)).toBeCloseTo(5.095)
    expect(baked.getAttribute('normal').getY(0)).toBeCloseTo(1)
    expect(baked.getAttribute('uv').count).toBe(2)
    expect(mesh.geometry.getAttribute('position').getY(1)).toBe(5150)
  })

  it('recusa a malha se a transformação extrapolar a escala da lindeira', () => {
    const mesh = model()
    mesh.scale.setScalar(1)
    mesh.updateMatrixWorld(true)
    expect(() => bakeLindenMesh(mesh)).toThrow('escala do lote')
  })
})
