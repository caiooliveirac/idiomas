// D-105 · A silhueta do Münster de Freiburg ao fundo (Art Bible §6/§13): torre de arenito (#A8564A, sombra #7A3A35)
// com base quadrada, campanário octogonal, flecha rendada simplificada (faixas claras e escuras) e pináculos, mais a
// nave à esquerda. Longe (≈300 m), sem sombra nem colisão; a névoa da cena não chega tão longe, então a cor já vem
// misturada ao dourado da névoa (é o que recorta a torre no céu).
import * as THREE from 'three'

export const MUNSTER = {
  /** distância da praça (m) e desvio para a direita do eixo da câmera padrão (que olha para −z) */
  dist: 300, rightDeg: 25,
  /** altura final da ponta: com a câmera a ~8 m, fica ~9° acima do horizonte a 300 m */
  height: 56,
  sandstone: '#A8564A', shadow: '#7A3A35', fog: '#E8C893', haze: 0.42,
}

/** Posição no chão (x, z) a partir do centro da praça. */
export function munsterSpot(d = MUNSTER.dist, deg = MUNSTER.rightDeg) {
  const a = (deg * Math.PI) / 180
  return { x: Math.sin(a) * d, z: -Math.cos(a) * d }
}

function hazed(hex: string, k = MUNSTER.haze) {
  return new THREE.Color(hex).lerp(new THREE.Color(MUNSTER.fog), k)
}

export function buildMunster(): THREE.Group {
  const g = new THREE.Group(); g.name = 'Münster (silhueta)'
  const light = hazed(MUNSTER.sandstone), dark = hazed(MUNSTER.shadow), lace = hazed(MUNSTER.shadow, MUNSTER.haze + 0.1)
  const mat = (c: THREE.Color) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, fog: false })
  const L = mat(light), D = mat(dark), Lc = mat(lace)
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = false; o.receiveShadow = false; g.add(o); return o
  }
  // torre (proporção de diorama, em metros "de modelo"; no fim tudo escala para MUNSTER.height)
  add(new THREE.BoxGeometry(14, 30, 14), L, 0, 15, 0)
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(2.2, 34, 2.2), D, s * 7, 17, 7.2)        // contrafortes da frente
  add(new THREE.BoxGeometry(15, 1.6, 15), D, 0, 30.8, 0)                                        // galeria
  add(new THREE.BoxGeometry(11.5, 14, 11.5), L, 0, 38.6, 0)                                     // estágio quadrado
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(2.2, 8, 0.6), D, s * 3.2, 39, 5.8)         // janelões
  add(new THREE.CylinderGeometry(5.6, 6.2, 13, 8), L, 0, 52, 0, Math.PI / 8)                    // campanário octogonal
  for (let k = 0; k < 8; k++) {   // pináculos nas quinas do octógono
    const a = (k / 8) * Math.PI * 2
    add(new THREE.ConeGeometry(0.9, 7, 6), L, Math.cos(a) * 6.4, 61, Math.sin(a) * 6.4)
  }
  // flecha rendada: anéis claros e escuros alternados (o rendilhado lido de longe)
  const rings = 9, H = 40, base = 58.5
  for (let k = 0; k < rings; k++) {
    const r0 = 6.2 * (1 - k / rings), r1 = 6.2 * (1 - (k + 1) / rings), h = H / rings
    add(new THREE.CylinderGeometry(Math.max(r1, 0.05), r0, h, 8, 1, false), k % 2 ? Lc : L, 0, base + h * (k + 0.5), 0, Math.PI / 8)
  }
  add(new THREE.SphereGeometry(0.8, 8, 6), L, 0, base + H + 0.6, 0)                             // fecho da flecha
  // nave à esquerda, mais baixa, com telhado escuro
  add(new THREE.BoxGeometry(56, 24, 22), L, -35, 12, 6)
  const roof = new THREE.CylinderGeometry(0.01, 15.5, 16, 4, 1)
  roof.rotateY(Math.PI / 4); roof.scale(1, 1, 0.72)
  const r = add(roof, D, -35, 32, 6); r.scale.set(56 / 22, 1, 1)
  for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(1.8, 26, 2.2), D, -60 + k * 9, 13, 17.4) // contrafortes da nave
  // escala para a altura pedida, base no chão
  const box = new THREE.Box3().setFromObject(g)
  const s = MUNSTER.height / (box.max.y - box.min.y)
  g.scale.setScalar(s)
  g.traverse(o => { (o as THREE.Mesh).frustumCulled = false })
  return g
}
