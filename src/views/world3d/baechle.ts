// D-105 · O Bächle de Freiburg (Art Bible §1, §3 e §13): canal raso de água no chão da praça, com meio-fio de pedra.
// Fita de água turquesa (#4FA3A5) com brilho quente (#FFF4D6) que corre devagar, e duas fitas de pedra na borda.
// Sem colisão: o Bächle real se atravessa com um passo.
import * as THREE from 'three'

export interface Pt { x: number; z: number }

/** Suaviza a polilinha (Catmull-Rom) e devolve pontos a cada ~`step` metros. */
export function smoothPath(pts: Pt[], step = 0.5): Pt[] {
  if (pts.length < 2) return pts.slice()
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p.x, 0, p.z)), false, 'centripetal')
  const n = Math.max(2, Math.ceil(curve.getLength() / step))
  return curve.getSpacedPoints(n).map(v => ({ x: v.x, z: v.z }))
}

/** Fita de largura `w` deslocada `off` metros para a direita do caminho, na altura `y`; uv.x ao longo (m), uv.y na largura. */
export function ribbon(path: Pt[], w: number, off: number, y: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  let along = 0
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)]
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1
    const nx = dz / l, nz = -dx / l   // direita de quem anda pelo caminho
    if (i > 0) along += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z)
    for (const s of [-0.5, 0.5]) {
      const o = off + s * w
      pos.push(path[i].x + nx * o, y, path[i].z + nz * o)
      uv.push(along, s + 0.5)
    }
    if (i > 0) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx); g.computeVertexNormals()
  return g
}

/** Água que corre: faixas de brilho que andam ao longo do canal (uniform uTime avança no `tick`). */
function waterMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#4FA3A5', roughness: 0.08, metalness: 0.1, emissive: '#2E6E70', emissiveIntensity: 0.25 })
  const u = { uTime: { value: 0 } }
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = u.uTime
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvB = uv;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;\nuniform float uTime;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        float t = vB.x * 1.7 - uTime * 0.9;
        float wave = sin( t * 6.2831 + sin( vB.y * 9.0 + uTime ) * 1.4 );
        float glint = smoothstep( 0.82, 1.0, wave ) * ( 1.0 - abs( vB.y - 0.5 ) * 1.6 );
        totalEmissiveRadiance += vec3( 1.0, 0.957, 0.839 ) * glint * 0.9;
        diffuseColor.rgb *= 0.88 + 0.12 * smoothstep( 0.0, 0.25, min( vB.y, 1.0 - vB.y ) );
      }`)
  }
  m.customProgramCacheKey = () => 'baechle-agua'
  return { m, u }
}

export function buildBaechle(points: Pt[]): { group: THREE.Group; tick: (dt: number) => void } {
  const path = smoothPath(points, 0.4)
  const group = new THREE.Group(); group.name = 'baechle'
  const { m, u } = waterMaterial()
  const water = new THREE.Mesh(ribbon(path, 0.42, 0, 0.018), m)
  water.receiveShadow = true
  const stone = new THREE.MeshStandardMaterial({ color: '#8E7F7D', roughness: 0.95 })
  const dark = new THREE.MeshStandardMaterial({ color: '#5E5361', roughness: 1 })
  for (const s of [-1, 1]) {
    const curb = new THREE.Mesh(ribbon(path, 0.16, s * 0.29, 0.03), stone); curb.receiveShadow = true; group.add(curb)
    const lip = new THREE.Mesh(ribbon(path, 0.05, s * 0.2, 0.022), dark); group.add(lip)   // junta escura entre a água e a pedra
  }
  group.add(water)
  return { group, tick: dt => { u.uTime.value += dt } }
}
