import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { findBone, HELD } from './build'

describe('objetos de mão dos personagens do Meshy', () => {
  it('acha o osso da mão com ou sem os dois-pontos do Mixamo', () => {
    const root = new THREE.Group(), a = new THREE.Bone(), b = new THREE.Bone()
    a.name = 'mixamorigRightHand'; b.name = 'mixamorig:LeftHand'; root.add(a); a.add(b)
    expect(findBone(root, 'RightHand')).toBe(a)
    expect(findBone(root, 'LeftHand')).toBe(b)
    expect(findBone(root, 'Head')).toBeNull()
  })
  it('a cesta e a Brezel vêm do catálogo', () => {
    expect(HELD.baker?.[0].id).toBe('baker_basket')
    expect(HELD.frau_hug?.[0].id).toBe('hug_brezel')
  })
})
