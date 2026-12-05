// W21 (issue #138): monta um NPC a partir da biblioteca de peças do pacote HD. Um corpo base por sexo com o esqueleto
// e os clipes; cabelo, roupa e sapato são malhas à parte presas ao mesmo esqueleto pelo nome do osso. A pele é uma
// textura 2K trocável, o rosto vem de morph targets e a cor da roupa é um tint sobre a textura em cinza.
import * as THREE from 'three'
import { type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { drawOutfit, type Outfit, type PartsManifest, type Sex, type Slot } from '../../lib/world/parts'

type Load = (url: string) => Promise<GLTF | null>

let index: Promise<PartsManifest | null> | null = null
/** Manifest das peças; null no Artifact (sem pacote HD) ou se o site ainda não tem a biblioteca. */
export function partsManifest(base = ''): Promise<PartsManifest | null> {
  if (!index) {
    index = typeof fetch === 'function' && !(globalThis as { __IDIOMAS_KIT?: unknown }).__IDIOMAS_KIT
      ? fetch(base + 'world/hd/people/parts/manifest.json').then(r => (r.ok ? r.json() : null)).then((m: PartsManifest | null) => (m?.bodies && Array.isArray(m.parts) ? m : null)).catch(() => null)
      : Promise.resolve(null)
  }
  return index
}

const texLoader = new THREE.TextureLoader()
const texCache = new Map<string, Promise<THREE.Texture | null>>()
function texture(url: string, srgb: boolean) {
  if (!texCache.has(url)) {
    texCache.set(url, texLoader.loadAsync(url).then(t => {
      t.flipY = false // mesma convenção de UV do glTF
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
      t.anisotropy = 8
      return t
    }).catch(() => null))
  }
  return texCache.get(url)!
}

/** Corpo sem os triângulos que a roupa cobre. A máscara de cada vértice vem na cor (4 bits por canal). */
const maskedIndex = new WeakMap<THREE.BufferGeometry, Map<number, THREE.BufferGeometry>>()
function maskedBody(src: THREE.BufferGeometry, active: number): THREE.BufferGeometry {
  let byMask = maskedIndex.get(src)
  if (!byMask) { byMask = new Map(); maskedIndex.set(src, byMask) }
  const known = byMask.get(active)
  if (known) return known
  const g = new THREE.BufferGeometry()
  for (const [name, attr] of Object.entries(src.attributes)) if (name !== 'color') g.setAttribute(name, attr)
  g.morphAttributes = src.morphAttributes
  g.morphTargetsRelative = src.morphTargetsRelative
  g.boundingBox = src.boundingBox; g.boundingSphere = src.boundingSphere
  const col = src.getAttribute('color'), idx = src.index
  if (!col || !idx || !active) g.setIndex(idx)
  else {
    const bits = new Uint16Array(col.count)
    for (let i = 0; i < col.count; i++) bits[i] = Math.round(col.getX(i) * 15) | (Math.round(col.getY(i) * 15) << 4) | (Math.round(col.getZ(i) * 15) << 8)
    const keep: number[] = []
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2)
      if (bits[a] & active && bits[b] & active && bits[c] & active) continue
      keep.push(a, b, c)
    }
    g.setIndex(keep)
  }
  byMask.set(active, g)
  return g
}

/** Xadrez: listras cruzadas na cor sorteada, multiplicadas sobre a textura em cinza (as dobras continuam). */
function plaidMap(base: THREE.Texture | null, tint: string): THREE.Texture | null {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas'); c.width = c.height = 512
  const x = c.getContext('2d')
  if (!x) return null
  const img = base?.image as CanvasImageSource | undefined
  x.fillStyle = '#ddd'; x.fillRect(0, 0, 512, 512)
  if (img) { try { x.drawImage(img, 0, 0, 512, 512) } catch { /* imagem sem pixels: fica o cinza */ } }
  x.globalCompositeOperation = 'multiply'
  x.fillStyle = tint; x.fillRect(0, 0, 512, 512)
  const dark = new THREE.Color(tint).multiplyScalar(0.35).getStyle()
  const step = 64
  for (let i = 0; i < 512; i += step) {
    x.fillStyle = dark; x.globalAlpha = 0.55
    x.fillRect(i + 8, 0, 18, 512); x.fillRect(0, i + 8, 512, 18)
    x.fillStyle = '#f4ead0'; x.globalAlpha = 0.5
    x.fillRect(i + 42, 0, 3, 512); x.fillRect(0, i + 42, 512, 3)
    x.fillStyle = '#7a1f1f'; x.globalAlpha = 0.45
    x.fillRect(i + 52, 0, 4, 512); x.fillRect(0, i + 52, 512, 4)
  }
  const t = new THREE.CanvasTexture(c)
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

function partMaterial(slot: Slot, src: THREE.MeshStandardMaterial, tint: string, plaid: boolean): THREE.Material {
  const color = new THREE.Color(tint)
  if (slot === 'hair') {
    // cards com alpha: recorte + alpha-to-coverage (com MSAA a borda da mecha fica suave, sem ordenar transparência)
    return new THREE.MeshPhysicalMaterial({
      map: src.map, normalMap: src.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), color, roughness: 0.42, metalness: 0,
      sheen: 0.6, sheenRoughness: 0.35, sheenColor: color.clone().lerp(new THREE.Color('#ffffff'), 0.45),
      alphaTest: 0.38, alphaToCoverage: true, side: THREE.DoubleSide,
    })
  }
  if (slot === 'shoes') return new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, color, roughness: 0.48, metalness: 0 })
  const map = plaid ? plaidMap(src.map, tint) || src.map : src.map
  return new THREE.MeshPhysicalMaterial({
    map, normalMap: src.normalMap, normalScale: new THREE.Vector2(1.1, 1.1), color: plaid && map !== src.map ? new THREE.Color('#ffffff') : color,
    roughness: 0.92, metalness: 0, side: THREE.DoubleSide,
    // tecido: brilho rasante na cor do pano
    sheen: 1, sheenRoughness: 0.55, sheenColor: color.clone().lerp(new THREE.Color('#ffffff'), 0.35),
  })
}

export interface Assembled { scene: THREE.Object3D; animations: THREE.AnimationClip[]; outfit: Outfit; h: number }

/** Monta a pessoa sorteada pela semente. null se o pacote não tiver a biblioteca ou se algum arquivo faltar. */
export async function assemble(seed: string, sex: Sex | undefined, base: string, load: Load): Promise<Assembled | null> {
  const m = await partsManifest(base)
  if (!m) return null
  const o = drawOutfit(m, seed, sex)
  if (!o) return null
  const skin = m.skins.find(s => s.id === o.skin)!
  const slots = Object.keys(o.parts) as Slot[]
  const chosen = slots.map(slot => m.parts.find(p => p.sex === o.sex && p.id === o.parts[slot])!)
  const url = (file: string) => `${base}world/${file}`
  const [body, skinMap, skinNormal, ...files] = await Promise.all([
    load(url(m.bodies[o.sex].file)), texture(url(skin.file), true), texture(url(skin.normal), false),
    ...chosen.map(p => load(url(p.file))),
  ])
  if (!body?.scene || !skinMap || files.some(f => !f?.scene)) return null

  const root = cloneSkinned(body.scene)
  const bones = new Map<string, THREE.Bone>()
  root.traverse(x => { if ((x as THREE.Bone).isBone) bones.set(x.name, x as THREE.Bone) })
  root.traverse(x => {
    const mesh = x as THREE.SkinnedMesh
    if (!mesh.isSkinnedMesh) return
    const mt = mesh.material as THREE.MeshStandardMaterial
    if (mesh.morphTargetInfluences) mesh.morphTargetInfluences = mesh.morphTargetInfluences.map((_, i) => o.face[i] || 0)
    if (mesh.geometry.getAttribute('color')) {
      mesh.geometry = maskedBody(mesh.geometry, o.mask)
      mesh.material = new THREE.MeshPhysicalMaterial({
        map: skinMap, normalMap: skinNormal, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.52, metalness: 0,
        // pele: brilho rasante suave e uma camada fina de óleo
        sheen: 0.35, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ffd9c4'), clearcoat: 0.12, clearcoatRoughness: 0.55,
      })
    } else if (mt.name === 'eyes') {
      mesh.material = new THREE.MeshPhysicalMaterial({ map: mt.map, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 })
    } else {
      // sobrancelhas e cílios: cards com alpha
      mesh.material = new THREE.MeshStandardMaterial({ map: mt.map, color: mt.name === 'brows' ? new THREE.Color(o.tint.hair).multiplyScalar(0.8) : new THREE.Color('#1a1410'), roughness: 0.7, alphaTest: 0.3, alphaToCoverage: true, side: THREE.DoubleSide })
    }
  })
  const host = root
  files.forEach((g, i) => {
    const slot = slots[i]
    g!.scene.updateMatrixWorld(true)
    g!.scene.traverse(x => {
      const srcMesh = x as THREE.SkinnedMesh
      if (!srcMesh.isSkinnedMesh) return
      const list = srcMesh.skeleton.bones.map(b => bones.get(b.name))
      if (list.some(b => !b)) return
      const mesh = new THREE.SkinnedMesh(srcMesh.geometry, partMaterial(slot, srcMesh.material as THREE.MeshStandardMaterial, o.tint[slot], slot === 'bottom' && o.plaid))
      srcMesh.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale)
      mesh.name = chosen[i].id
      host.add(mesh)
      mesh.bind(new THREE.Skeleton(list as THREE.Bone[], srcMesh.skeleton.boneInverses), srcMesh.bindMatrix)
    })
  })
  root.userData.outfit = o
  return { scene: root, animations: body.animations, outfit: o, h: m.bodies[o.sex].h * o.scale }
}
