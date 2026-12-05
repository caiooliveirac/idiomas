// Brilho quente de fim de tarde (pedido da direção de arte depois da vitrine 3, 05/12/2026): vitrines do térreo
// acesas, um pouco de luz nas janelas de cima e lanternas que brilham de verdade. Tudo é emissivo no próprio
// material (custo zero de luz; o bloom do perfil Alto pega o que passa do limiar).
import * as THREE from 'three'

export const GLOW = {
  color: '#FF9F45',
  /** térreo (vitrines): forte o bastante para o bloom do Alto pegar a borda */
  shop: 0.8,
  /** andares de cima: só um calor de lâmpada lá dentro */
  upper: 0.12,
  /** quanto o vidro do térreo escurece (deixa de ser espelho do céu) */
  dim: 0.75,
  /** casa de foto: o vidro da foto já é escuro; menos brilho para não lavar a vitrine */
  photo: { shop: 0.5, dim: 0.15 },
  /** faixa do térreo em metros (do chão do prédio) */
  shopFrom: 0.35,
  shopTo: 3.3,
  lamp: { color: '#FFA640', intensity: 1.6 },
}

type Mode = 'mask' | 'photo'
const done = new WeakSet<THREE.Material>()

/**
 * Acende as janelas de uma fachada.
 * - 'mask': fachada desenhada (textures.ts), onde o vidro é escuro no roughnessMap; a máscara é exata.
 * - 'photo': fachada de foto (casas de Troyes do pacote HD), sem máscara; o vidro é o que é escuro e frio
 *   (madeira escura é marrom e fica de fora).
 * A altura vem da posição no mundo, então vale para qualquer escala do modelo encaixado no lote.
 */
export function windowGlow(mt: THREE.MeshStandardMaterial, mode: Mode, groundY = 0, top = 1e4) {
  if (done.has(mt) || (mode === 'mask' && !mt.roughnessMap) || (mode === 'photo' && !mt.map)) return
  done.add(mt)
  const c = new THREE.Color(GLOW.color)
  const prev = mt.onBeforeCompile
  mt.onBeforeCompile = (sh, r) => {
    prev?.call(mt, sh, r)
    sh.uniforms.uGlowColor = { value: c }
    sh.uniforms.uGlowShop = { value: mode === 'mask' ? GLOW.shop : GLOW.photo.shop }
    sh.uniforms.uGlowUpper = { value: GLOW.upper }
    sh.uniforms.uGlowGround = { value: groundY }
    sh.uniforms.uGlowTop = { value: top }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vGlowY;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGlowY = ( modelMatrix * vec4( transformed, 1.0 ) ).y;')
    const glass = mode === 'mask'
      ? '1.0 - texture2D( roughnessMap, vRoughnessMapUv ).g'
      // vidro de foto: escuro e frio (madeira, telha e porta são quentes). Lido num mipmap alto (borrado), senão
      // cada pixel escuro da foto acende sozinho e a vitrine vira chuvisco laranja.
      : 'glowPhoto( texture2D( map, vMapUv, 2.0 ).rgb ) * ( 0.35 + 0.65 * ( 1.0 - smoothstep( 0.02, 0.12, dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ) ) )'
    const k = mode === 'mask' ? { shop: GLOW.shop, dim: GLOW.dim } : GLOW.photo
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
      varying float vGlowY;
      uniform vec3 uGlowColor;
      uniform float uGlowShop;
      uniform float uGlowUpper;
      uniform float uGlowGround;
      uniform float uGlowTop;
      float glowPhoto( vec3 c ) {
        float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
        return ( 1.0 - smoothstep( 0.03, 0.09, l ) ) * smoothstep( -0.01, 0.015, c.b - c.r * 0.85 );
      }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        float gy = vGlowY - uGlowGround;
        float shop = smoothstep( ${GLOW.shopFrom.toFixed(2)}, ${(GLOW.shopFrom + 0.3).toFixed(2)}, gy ) * ( 1.0 - smoothstep( ${(GLOW.shopTo - 0.4).toFixed(2)}, ${GLOW.shopTo.toFixed(2)}, gy ) );
        float up = step( ${GLOW.shopTo.toFixed(2)}, gy ) * ( 1.0 - smoothstep( uGlowTop - 0.6, uGlowTop, gy ) );
        float gl = clamp( ${glass}, 0.0, 1.0 );
        // o vidro aceso deixa de refletir o céu: escurece um pouco e a luz de dentro aparece âmbar
        diffuseColor.rgb *= 1.0 - ${k.dim.toFixed(2)} * gl * shop;
        totalEmissiveRadiance += uGlowColor * gl * ( shop * uGlowShop + up * uGlowUpper );
      }`)
  }
  mt.customProgramCacheKey = () => `glow-${mode}`
  mt.needsUpdate = true
}

/** Acende as janelas de um grupo inteiro (prédio desenhado ou casa de foto). */
export function glowBuilding(root: THREE.Object3D, mode: Mode) {
  root.updateMatrixWorld(true)
  const bb = new THREE.Box3().setFromObject(root), groundY = Math.max(0, bb.min.y)
  // casa de foto: o telhado (ardósia é escura e fria) fica fora; corta no último terço do modelo
  const top = mode === 'photo' ? groundY + (bb.max.y - groundY) * 0.68 : 1e4
  root.traverse(o => {
    const m = o as THREE.Mesh
    if (!m.isMesh || !m.material) return
    for (const mt of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
      if (!mt.isMeshStandardMaterial) continue
      if (mode === 'mask' && !(mt.map && mt.map.userData.rough === mt.roughnessMap)) continue // só a fachada
      windowGlow(mt, mode, groundY, top)
    }
  })
}

/** Lanterna: a cúpula (material emissivo, ou a peça de vidro/lâmpada do modelo HD) brilha quente. */
export function glowLamp(root: THREE.Object3D) {
  const meshes: THREE.Mesh[] = []
  root.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh) })
  const mats = (m: THREE.Mesh) => (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]
  const lit = meshes.filter(m => mats(m).some(mt => mt.emissive && (mt.emissive.getHex() !== 0 || mt.emissiveMap) || /glass|bulb|light|lamp_?head|vidro/i.test(mt.name || '')))
  for (const m of lit) {
    m.material = Array.isArray(m.material) ? m.material.map(x => x.clone()) : m.material.clone()
    for (const mt of mats(m)) {
      if (!mt.emissive) continue
      mt.emissive.set(GLOW.lamp.color)
      mt.emissiveIntensity = GLOW.lamp.intensity
      if (mt.color) mt.color.multiplyScalar(0.3) // a cor de base somada ao brilho estourava em branco
    }
    m.castShadow = false
  }
  return lit.length
}
