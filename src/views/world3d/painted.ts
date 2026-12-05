// Art Bible (D-105) §8: árvore de copa redonda em cachos e banco de madeira pintada, feitos aqui (sem foto, sem Meshy).
// Cor vem de vértice: cada cacho clareia para cima e para o lado do sol e escurece para dentro, como pincelada.
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rnd } from './textures'

const LEAF_TOP = new THREE.Color('#c4bd5c') // verde-amarelado quente na luz
const LEAF_MID = new THREE.Color('#7b9150') // sálvia
const LEAF_LOW = new THREE.Color('#2f4430') // sombra fria
const BARK = new THREE.Color('#5c4637')
const BARK_DARK = new THREE.Color('#3b2a22')

/** Esfera irregular (cacho de folhas) com cor por altura e por normal. */
function clump(r: number, seed: number, cy: number, top: number) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(r, 4).deleteAttribute('normal').deleteAttribute('uv')), p = g.getAttribute('position'), rand = rnd(seed)
  const a = rand() * 6, b = rand() * 6
  const v = new THREE.Vector3(), colors = new Float32Array(p.count * 3), c = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n = v.clone().normalize()
    // calombos de folhagem: ruído suave na superfície, achata embaixo
    const bump = 1 + 0.09 * Math.sin(n.x * 7 + a) * Math.sin(n.y * 6 + b) + 0.05 * Math.sin(n.z * 11 + a + b)
    v.copy(n).multiplyScalar(r * bump)
    if (v.y < 0) v.y *= 0.72
    p.setXYZ(i, v.x, v.y, v.z)
    // altura no mundo da copa (0 embaixo, 1 no topo) + quanto olha para o sol
    const h = THREE.MathUtils.clamp((cy + v.y) / top, 0, 1)
    const sunny = THREE.MathUtils.clamp(0.5 + 0.5 * (n.y * 0.7 + n.x * 0.3 + n.z * 0.3), 0, 1)
    const t = THREE.MathUtils.clamp(h * 0.35 + sunny * 0.8 - 0.25, 0, 1) ** 1.2
    if (t < 0.5) c.copy(LEAF_LOW).lerp(LEAF_MID, t / 0.5); else c.copy(LEAF_MID).lerp(LEAF_TOP, (t - 0.5) / 0.5)
    const jitter = 0.94 + rand() * 0.1
    colors.set([c.r * jitter, c.g * jitter, c.b * jitter], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

function tint(g: THREE.BufferGeometry, from: THREE.Color, to: THREE.Color, h: number) {
  const p = g.getAttribute('position'), colors = new Float32Array(p.count * 3), c = new THREE.Color()
  for (let i = 0; i < p.count; i++) { c.copy(from).lerp(to, THREE.MathUtils.clamp(p.getY(i) / h + 0.5, 0, 1)); colors.set([c.r, c.g, c.b], i * 3) }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}

/** Tília pintada: tronco curto e grosso, copa de 6 a 9 cachos. Altura ~5,2 m × scale. */
export function paintedTree(seed = 1, scale = 1) {
  const g = new THREE.Group(), rand = rnd(seed * 97 + 13)
  const bark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 })
  const leaves = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 })
  const trunkH = 2.1
  const trunk = new THREE.Mesh(tint(new THREE.CylinderGeometry(0.17, 0.3, trunkH, 10, 3), BARK_DARK, BARK, trunkH), bark)
  trunk.position.y = trunkH / 2; trunk.rotation.z = (rand() - 0.5) * 0.08; g.add(trunk)
  // dois galhos que entram na copa
  for (const side of [-1, 1]) {
    const br = new THREE.Mesh(tint(new THREE.CylinderGeometry(0.06, 0.11, 1.1, 6), BARK_DARK, BARK, 1.1), bark)
    br.position.set(side * 0.28, trunkH + 0.25, (rand() - 0.5) * 0.2); br.rotation.z = -side * 0.6; g.add(br)
  }
  const top = 5.2, n = 6 + Math.floor(rand() * 4)
  const center = new THREE.Mesh(clump(1.45, seed * 7 + 1, 3.55, top), leaves); center.position.y = 3.55; g.add(center)
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + rand() * 0.6, rr = 0.85 + rand() * 0.45
    const r = 0.75 + rand() * 0.45, y = 3.0 + rand() * 1.4
    const m = new THREE.Mesh(clump(r, seed * 31 + i * 7, y, top), leaves)
    m.position.set(Math.cos(ang) * rr, y, Math.sin(ang) * rr); g.add(m)
  }
  g.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } })
  g.scale.setScalar(scale)
  return g
}

/** Banco de praça: ripas de madeira em dois tons e laterais de ferro fundido arredondadas. */
export function paintedBench() {
  const g = new THREE.Group()
  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })
  const iron = new THREE.MeshStandardMaterial({ color: '#33363a', roughness: 0.7, metalness: 0.2 })
  const slat = (w: number, h: number, d: number) => {
    const geo = new THREE.BoxGeometry(w, h, d, 6, 1, 1), p = geo.getAttribute('position'), cs = new Float32Array(p.count * 3), c = new THREE.Color()
    for (let i = 0; i < p.count; i++) { c.set('#6f5039').lerp(new THREE.Color('#8c6a4b'), 0.5 + 0.5 * Math.sin(p.getX(i) * 3.1)); cs.set([c.r, c.g, c.b], i * 3) }
    geo.setAttribute('color', new THREE.BufferAttribute(cs, 3)); return geo
  }
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(slat(1.7, 0.06, 0.13), wood); s.position.set(0, 0.46, -0.14 + i * 0.145); g.add(s) }
  for (let i = 0; i < 2; i++) { const s = new THREE.Mesh(slat(1.7, 0.12, 0.05), wood); s.position.set(0, 0.68 + i * 0.16, -0.27 - i * 0.03); s.rotation.x = -0.18; g.add(s) }
  for (const sx of [-0.74, 0.74]) {
    const leg = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 14, Math.PI), iron); leg.rotation.y = Math.PI / 2; leg.position.set(sx, 0.22, 0.02); leg.scale.set(1, 1.1, 1); g.add(leg)
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.95, 6), iron); post.position.set(sx, 0.47, -0.25); post.rotation.x = -0.18; g.add(post)
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6), iron); arm.rotation.x = Math.PI / 2; arm.position.set(sx, 0.62, -0.04); g.add(arm)
  }
  g.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } })
  return g
}
