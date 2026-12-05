import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { GLOW, glowBuilding, glowLamp } from './glow'

const compile = (mt: THREE.Material) => {
  const sh = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }
  mt.onBeforeCompile(sh as never, {} as never)
  return sh
}

describe('brilho de fim de tarde', () => {
  it('fachada desenhada: acende só o material com máscara de vidro', () => {
    const map = new THREE.Texture(), rough = new THREE.Texture(); map.userData.rough = rough
    const facade = new THREE.MeshStandardMaterial({ map, roughnessMap: rough }), roof = new THREE.MeshStandardMaterial()
    const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(4, 6, 4), [facade, roof]))
    glowBuilding(g, 'mask')
    const sh = compile(facade)
    expect(sh.fragmentShader).toContain('totalEmissiveRadiance += uGlowColor')
    expect(sh.fragmentShader).toContain('texture2D( roughnessMap, vRoughnessMapUv )')
    expect(sh.vertexShader).toContain('vGlowY =')
    expect(sh.uniforms.uGlowShop.value).toBe(GLOW.shop)
    expect(roof.customProgramCacheKey()).not.toContain('glow')
  })
  it('casa de foto: máscara pelo vidro escuro e frio, telhado de fora', () => {
    const mt = new THREE.MeshStandardMaterial({ map: new THREE.Texture() })
    const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(6, 10, 4), mt); m.position.y = 5; g.add(m)
    glowBuilding(g, 'photo')
    const sh = compile(mt)
    expect(sh.fragmentShader).toContain('glowPhoto(')
    expect(sh.uniforms.uGlowShop.value).toBe(GLOW.photo.shop)
    expect(sh.uniforms.uGlowTop.value as number).toBeCloseTo(6.8)
  })
  it('lanterna: a cúpula emissiva vira âmbar e não projeta sombra', () => {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2), new THREE.MeshStandardMaterial({ emissive: '#ffd27a', emissiveIntensity: 0.8 }))
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3), new THREE.MeshStandardMaterial())
    head.castShadow = true
    const g = new THREE.Group(); g.add(head, pole)
    expect(glowLamp(g)).toBe(1)
    const mt = head.material as THREE.MeshStandardMaterial
    expect(mt.emissiveIntensity).toBe(GLOW.lamp.intensity)
    expect(mt.emissive.getHexString()).toBe(new THREE.Color(GLOW.lamp.color).getHexString())
    expect(head.castShadow).toBe(false)
  })
})
