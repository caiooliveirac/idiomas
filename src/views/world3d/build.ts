// W21 (D-85): monta prédios, objetos e bonecos do mundo. Modelos do kit CC0 (public/world/kit, créditos em
// public/world/CREDITS.md); se um arquivo não carregar (Artifact sem os arquivos, rede), entra a forma simples.
import * as THREE from 'three'
import { paintedBench, paintedTree } from './painted'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { arenaWalls, type Building, type Prop, type Look, type Sign } from '../../lib/world/worlds'
import kit from '../../lib/world/kit.json'
import { facade, tiles, signTex, posters, stripes, sand, labelTex } from './textures'
import { assemble } from './parts'
import { variantFor, type Variant } from '../../lib/world/variants'
import { loadMask, tintMaterial, widen, type RegionInfo } from './variants'

// ---------------------------------------------------------------- kit

import MESHY_NPCS from '../../lib/world/meshy-npcs.json'

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
const cache = new Map<string, Promise<GLTF | null>>()

/** Caminho relativo: no site, /world/ (D-85). */
export function kitUrl(id: string, base = '') {
  const k = (kit as { id: string; file: string }[]).find(x => x.id === id)
  return k ? base + k.file : null
}
/** No Artifact (que recusa .glb como arquivo extra) o kit vem embutido em base64 por scripts/artifact.mjs. */
function embedded(id: string): ArrayBuffer | null {
  const b64 = (globalThis as { __IDIOMAS_KIT?: Record<string, string> }).__IDIOMAS_KIT?.[id]
  if (!b64) return null
  const bin = atob(b64), out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out.buffer
}

const MIME: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', hdr: 'application/octet-stream', glb: 'model/gltf-binary' }
const blobs = new Map<string, string>()
/** URL de um arquivo do kit: no Artifact, um blob do base64 embutido; no site, /world/…. */
export function kitAsset(id: string, base = ''): string | null {
  const known = blobs.get(id)
  if (known) return known
  const buf = embedded(id), u = kitUrl(id, base)
  if (!buf || !u) return u
  const url = URL.createObjectURL(new Blob([buf], { type: MIME[u.split('.').pop() || ''] || 'application/octet-stream' }))
  blobs.set(id, url)
  return url
}

export type KitLoader = (id: string, base?: string) => Promise<GLTF | null>

/** Bytes do kit para a pré-carga do W22, sem passar pelo cache de modelos decodificados do W21. */
export async function readKit(id: string, signal: AbortSignal, base = ''): Promise<ArrayBuffer | null> {
  signal.throwIfAborted()
  const bytes = embedded(id), url = kitUrl(id, base)
  if (bytes || !url) return bytes
  try {
    const response = await fetch(url, { signal })
    return response.ok ? await response.arrayBuffer() : null
  } catch {
    signal.throwIfAborted()
    return null
  }
}

export const parseKit = (bytes: ArrayBuffer) => loader.parseAsync(bytes, '').catch(() => null)

export function loadKit(id: string, base = ''): Promise<GLTF | null> {
  if (!cache.has(id)) {
    const buf = embedded(id), u = kitUrl(id, base)
    cache.set(id, buf ? parseKit(buf) : u ? loader.loadAsync(u).catch(() => null) : Promise.resolve(null))
  }
  return cache.get(id)!
}

const std = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra })

function shadowAll(o: THREE.Object3D, cast = true, receive = true) {
  o.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh) { m.castShadow = cast; m.receiveShadow = receive } })
}

// ---------------------------------------------------------------- texturas PBR (Poly Haven, CC0)

export type PbrName = 'cobble' | 'roof' | 'brick' | 'grass' | 'plaster'
type PbrSet = { c?: THREE.Texture; n?: THREE.Texture; r?: THREE.Texture }
const PBR: Partial<Record<PbrName, PbrSet>> = {}
const texLoader = new THREE.TextureLoader()

/** Baixa as texturas uma vez antes de montar a cena; o que faltar fica com a textura de canvas. */
export async function preloadPbr(base = '') {
  const one = (id: string, color: boolean) => {
    const u = kitAsset(id, base)
    if (!u) return Promise.resolve(undefined)
    return texLoader.loadAsync(u).then(t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
      t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
      return t
    }).catch(() => undefined)
  }
  const names: PbrName[] = ['cobble', 'roof', 'brick', 'grass', 'plaster']
  await Promise.all(names.map(async n => {
    const [c, nn, r] = await Promise.all([n === 'plaster' ? undefined : one(`tex-${n}-c`, true), one(`tex-${n}-n`, false), one(`tex-${n}-r`, false)])
    PBR[n] = { c, n: nn, r }
  }))
  return Object.values(PBR).some(x => x?.n)
}

/** Imagem da cor (para desenhar no canvas da fachada). */
export const pbrImage = (n: PbrName) => (PBR[n]?.c?.image as CanvasImageSource | undefined) || null

/** Material com as texturas de um conjunto, repetidas rx × ry vezes; off alinha o mapa de relevo com o canvas. */
export function pbrMat(n: PbrName, rx: number, ry: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}, off: [number, number] = [0, 0], useColor = true) {
  const set = PBR[n], rep = (t?: THREE.Texture) => { if (!t) return undefined; const c = t.clone(); c.repeat.set(rx, ry); c.offset.set(...off); return c }
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, ...extra })
  if (useColor && set?.c) m.map = rep(set.c)
  if (set?.n) { m.normalMap = rep(set.n); m.normalScale = new THREE.Vector2(1, 1) }
  if (set?.r) { const r = rep(set.r)!; m.roughnessMap = r; m.aoMap = r; m.aoMapIntensity = 0.8 }
  return m
}
export const hasPbr = (n: PbrName) => !!PBR[n]?.n

/** Escala um modelo para a altura pedida e apoia no chão. */
function box(o: THREE.Object3D) {
  // clone de boneco com esqueleto: as matrizes dos ossos só existem depois de skeleton.update()
  o.updateMatrixWorld(true)
  o.traverse(x => { const sm = x as THREE.SkinnedMesh; if (sm.isSkinnedMesh) { sm.skeleton.update(); sm.computeBoundingBox() } })
  return new THREE.Box3().setFromObject(o)
}

/** Escala um modelo para a altura pedida e apoia no chão. Devolve um grupo em metros (filhos novos não herdam a escala). */
function fit(o: THREE.Object3D, height: number) {
  const s = box(o).getSize(new THREE.Vector3())
  o.scale.multiplyScalar(height / (s.y || 1))
  o.position.y -= box(o).min.y
  const g = new THREE.Group(); g.add(o)
  return g
}

// ---------------------------------------------------------------- placas

export function signMesh(s: Sign, height = 0.9) {
  const { t, aspect } = signTex(s.text, s.bg, s.fg, s.sub)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(height * aspect, height), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }))
  m.castShadow = false
  return m
}

export function label(text: string, h = 0.42, bg?: string, fg?: string) {
  const { t, aspect } = labelTex(text, bg, fg)
  // tamanho fixo na tela: perto da câmera a etiqueta não cobre a cena
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, sizeAttenuation: false, toneMapped: false, fog: false }))
  sp.scale.set(h * aspect * 0.11, h * 0.11, 1)
  sp.renderOrder = 10
  return sp
}

// ---------------------------------------------------------------- prédios

const FACE_ROT = [0, Math.PI / 2, Math.PI, -Math.PI / 2]

/** Telhado de duas águas ao longo de x, com beiral. */
function gable(w: number, d: number, rise: number, color: string, gableColor: string, usePbr: boolean) {
  const g = new THREE.Group(), ov = 0.35, hw = w / 2 + ov, hd = d / 2 + ov
  const slope = Math.hypot(hd, rise)
  const tint = new THREE.Color('#ffffff').lerp(new THREE.Color(color), 0.45)
  const mat = usePbr && hasPbr('roof') ? pbrMat('roof', hw, slope / 1.6, { color: tint }) : std('#ffffff', { map: tiles(color) })
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.16, slope), mat)
    p.position.set(0, rise / 2, s * hd / 2)
    p.rotation.x = s * Math.atan2(rise, hd)
    g.add(p)
  }
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)])
  const tg = new THREE.ShapeGeometry(tri)
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(tg, std(gableColor, { side: THREE.DoubleSide }))
    m.rotation.y = Math.PI / 2
    m.position.x = s * w / 2
    g.add(m)
  }
  shadowAll(g)
  return g
}

function buildingShell(g: THREE.Group, b: Building, accent: string, seed: number, H: number, usePbr: boolean) {
  const plaster = b.plaster || '#ece4d4'
  const T = 1.1 // metros por ladrilho da textura de tijolo
  const mk = (w: number, front: boolean, i: number) => {
    const map = facade(b.style, w, H, b.floors, plaster, front, seed * 4 + i, usePbr && b.style === 'brick' ? pbrImage('brick') : null, T)
    const rough = map.userData.rough as THREE.Texture
    // relevo: tijolo alinhado com o desenho do canvas; reboco nas casas
    if (usePbr && b.style === 'brick' && hasPbr('brick')) {
      const m = pbrMat('brick', w / T, H / T, { roughness: 1 }, [0, (1 - (H / T) % 1) % 1], false); m.map = map; m.roughnessMap = rough; return m
    }
    if (usePbr && b.style !== 'glass' && hasPbr('plaster')) {
      const m = pbrMat('plaster', w / 2.4, H / 2.4, { roughness: 1 }, [0, 0], false); m.map = map; m.roughnessMap = rough; m.normalScale.set(0.7, 0.7); m.aoMap = null; return m
    }
    return std('#ffffff', { map, roughness: 1, roughnessMap: rough, ...(b.style === 'glass' ? { metalness: 0.4 } : {}) })
  }
  // faces do BoxGeometry: +x, -x, +y, -y, +z (frente), -z
  const top = std(b.style === 'glass' ? '#2b3a46' : b.style === 'klinik' ? '#d9dcdb' : '#6b6259')
  const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, H, b.d), [mk(b.d, false, 1), mk(b.d, false, 2), top, top, mk(b.w, true, 0), mk(b.w, false, 3)])
  body.position.y = H / 2
  body.castShadow = body.receiveShadow = true
  g.add(body)
  if (b.style === 'fachwerk' || b.style === 'plain') {
    const r = gable(b.w, b.d, b.d * 0.55, b.roof || accent, plaster, usePbr)
    r.position.y = H
    g.add(r)
  } else {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.3, 0.35, b.d + 0.3), std(b.style === 'brick' ? '#5b2a1a' : '#9aa3a8'))
    cap.position.y = H + 0.17; cap.castShadow = true; g.add(cap)
  }
  if (b.style === 'funk') {
    const mast = new THREE.Group()
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.2, 8), std(i % 2 ? '#ffffff' : '#c8102e'))
      seg.position.y = 0.6 + i * 1.2; mast.add(seg)
    }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), std('#ff4040', { emissive: '#ff2020', emissiveIntensity: 1.5 }))
    lamp.position.y = 7.4; mast.add(lamp)
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3), std('#e5e7eb', { side: THREE.DoubleSide }))
    dish.rotation.x = -Math.PI / 2.6; dish.position.set(-b.w / 4, 0.8, 0)
    mast.add(dish)
    mast.position.set(b.w / 4, H + 0.35, 0)
    shadowAll(mast); g.add(mast)
  }
  if (b.style === 'klinik') {
    // marquise da entrada da emergência
    const can = new THREE.Mesh(new THREE.BoxGeometry(6, 0.25, 2.6), std('#e5e7eb'))
    can.position.set(0, 3.2, b.d / 2 + 1.3); can.castShadow = true; g.add(can)
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 8), std('#9ca3af')); p.position.set(s * 2.8, 1.6, b.d / 2 + 2.4); g.add(p) }
  }
}

export function floorHeight(b: Building) {
  return b.style === 'klinik' || b.style === 'glass' ? 3.4 : 3.1
}

export function building(b: Building, accent: string, seed: number, model?: THREE.Object3D, usePbr = true) {
  const g = new THREE.Group()
  const fh = floorHeight(b)
  if (model) {
    shadowAll(model)
    g.add(model)
  } else {
    buildingShell(g, b, accent, seed, b.floors * fh, usePbr)
  }
  if (b.sign) {
    const s = signMesh(b.sign, b.sign.sub ? 1.05 : 0.8)
    const maxW = b.w * 0.8, sw = (s.geometry as THREE.PlaneGeometry).parameters.width
    if (sw > maxW) s.scale.setScalar(maxW / sw)
    s.position.set(0, b.style === 'klinik' ? 3.75 : fh + 0.55, b.d / 2 + (model ? 0.24 : 0.04))
    s.userData.keep = true
    g.add(s)
    if (b.id === 'apotheke') { // "A" gótico pendurado
      const a = signMesh({ text: 'A', bg: '#c8102e', fg: '#ffffff' }, 1.1)
      a.position.set(b.w / 2 - 0.2, fh * 1.5, b.d / 2 + 0.75); a.rotation.y = Math.PI / 2; g.add(a)
      const a2 = a.clone(); a2.rotation.y = -Math.PI / 2; a2.position.x += 0.01; g.add(a2)
      a.userData.keep = a2.userData.keep = true
    }
  }
  g.position.set(b.x, 0, b.z)
  g.rotation.y = FACE_ROT[b.face]
  return g
}

// ---------------------------------------------------------------- objetos

function treeFallback(pine: boolean) {
  const g = new THREE.Group()
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.2, 6), std('#6b4a2f'))
  trunk.position.y = 0.6; g.add(trunk)
  const top = pine ? new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 7), std('#2f6b47')) : new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), std('#4f8a3c', { flatShading: true }))
  top.position.y = pine ? 2.2 : 2.0; g.add(top)
  shadowAll(g)
  return g
}

async function kitProp(id: string, height: number, fallback: () => THREE.Object3D, base: string, kitLoader: KitLoader) {
  const k = await kitLoader(id, base)
  if (!k) return fallback()
  const o = k.scene.clone(true)
  o.traverse(x => {
    const m = x as THREE.Mesh
    // modelos "unlit" do kit vêm sem normais; sem elas o material com luz fica preto
    if (m.isMesh && !m.geometry.getAttribute('normal')) m.geometry.computeVertexNormals()
    if (m.isMesh && m.material) {
      // árvores do kit vêm "unlit": troca por material com luz para casar com o resto
      const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]
      // e sem metallicFactor o glTF vale metal = 1, que sem mapa de ambiente fica preto: zera e usa sombreamento plano
      const lit = mats.map(mt => {
        if (mt.type === 'MeshBasicMaterial') return std('#' + (mt as unknown as THREE.MeshBasicMaterial).color.getHexString(), { flatShading: true, vertexColors: !!m.geometry.getAttribute('color') })
        const c = mt.clone() as THREE.MeshStandardMaterial; c.flatShading = true; c.metalness = 0; c.roughness = Math.max(0.6, c.roughness ?? 1)
        if (/^leafs/.test(mt.name)) c.color.set(/Dark/.test(mt.name) ? '#3f7a3a' : '#5c9a45') // tília, não o verde-água do kit
        return c
      })
      m.material = Array.isArray(m.material) ? lit : lit[0]
    }
  })
  shadowAll(o)
  return fit(o, height)
}

export async function prop(p: Prop, base: string, onBeast?: (o: THREE.Object3D) => void, kitLoader = loadKit): Promise<THREE.Object3D> {
  const s = p.scale || 1
  let o: THREE.Object3D
  const seed = Math.abs(Math.round(p.x * 13 + p.z * 7)) + 1
  switch (p.painted && (p.kind === 'tree' || p.kind === 'pine') ? 'painted-tree' : p.painted && p.kind === 'bench' ? 'painted-bench' : p.kind) {
    case 'painted-tree': o = paintedTree(seed, (p.kind === 'pine' ? 1.05 : 0.95) * s); break
    case 'painted-bench': o = paintedBench(); break
    case 'tree': o = await kitProp('tree-oak', 4.2 * s, () => treeFallback(false), base, kitLoader); break
    case 'pine': o = await kitProp('tree-pine', 5 * s, () => treeFallback(true), base, kitLoader); break
    case 'bush': {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55 * s / 2, 1), std('#4f7a35', { flatShading: true }))
      b.scale.y = 0.7; b.position.y = 0.3 * s / 2; b.castShadow = true; o = new THREE.Group(); o.add(b); break
    }
    case 'flower': { // beet: jardineira com flores
      const g = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 0.6), std('#7c5c3b')); box.position.y = 0.18; g.add(box)
      const cols = ['#d62828', '#f4a261', '#e9c46a', '#c8102e', '#ffffff']
      for (let i = 0; i < 10; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), std(cols[i % cols.length])); f.position.set(-0.65 + (i % 5) * 0.32, 0.42, i < 5 ? -0.12 : 0.12); g.add(f) }
      shadowAll(g, true, false); o = g; break
    }
    case 'ambulance': o = await kitProp('ambulance', 2.5, () => new THREE.Mesh(new THREE.BoxGeometry(2, 2, 4.6), std('#f8fafc')), base, kitLoader); break
    case 'car': o = await kitProp('sedan', 1.5, () => new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.3, 4), std('#64748b')), base, kitLoader); break
    case 'fountain': {
      o = await kitProp('fountain', 0.6 * s, () => {
        const g = new THREE.Group()
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.2, 0.6, 24), std('#9a9387')); basin.position.y = 0.3; g.add(basin)
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 2.2, 12), std('#b5ad9f')); col.position.y = 1.1; g.add(col)
        shadowAll(g); return g
      }, base, kitLoader)
      // arenito, como os Marktbrunnen (o kit vem azul-claro)
      o.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh) for (const mt of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) { mt.map = null; mt.color?.set('#cbb592'); mt.roughness = 0.9 } })
      // água e coluna com figura, para o brunnen ter cara de praça alemã
      const water = new THREE.Mesh(new THREE.CircleGeometry(1.75 * s / 4.2, 24), std('#5d8fb0', { roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 }))
      water.rotation.x = -Math.PI / 2; water.position.y = 0.42 * s / 4.2
      o.add(water)
      break
    }
    case 'litfass': {
      const g = new THREE.Group()
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.7, 24, 1, true), std('#ffffff', { map: posters(p.text || []) }))
      col.position.y = 1.55; g.add(col)
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.2, 24), std('#2f4f3a')); ring.position.y = 0.1; g.add(ring)
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.78, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), std('#2f4f3a')); cap.position.y = 2.9; g.add(cap)
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), std('#c9a227', { metalness: 0.6, roughness: 0.3 })); tip.position.y = 3.72; g.add(tip)
      shadowAll(g); o = g; break
    }
    case 'bench': {
      const g = new THREE.Group(), wood = std('#8b5a2b'), iron = std('#2d2d2d')
      for (let i = 0; i < 3; i++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.12), wood); sl.position.set(0, 0.45, -0.12 + i * 0.13); g.add(sl) }
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 0.06), wood); back.position.set(0, 0.75, -0.2); back.rotation.x = -0.15; g.add(back)
      for (const sx of [-0.7, 0.7]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.4), iron); l.position.set(sx, 0.22, 0); g.add(l) }
      shadowAll(g); o = g; break
    }
    case 'lamp': {
      const g = new THREE.Group(), iron = std('#1f2a2e')
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.6, 8), iron); pole.position.y = 1.8; g.add(pole)
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.45, 6), std('#fff3c4', { emissive: '#ffd27a', emissiveIntensity: 0.8 })); head.position.y = 3.75; g.add(head)
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.25, 6), iron); hat.position.y = 4.1; g.add(hat)
      shadowAll(g); o = g; break
    }
    case 'ubahn': {
      const g = new THREE.Group()
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3, 0.14), std('#374151')); pole.position.y = 1.5; g.add(pole)
      const u = signMesh({ text: p.text?.[0] || 'U', bg: '#1d4ed8', fg: '#ffffff' }, 0.9); u.position.set(0, 3.2, 0.08); g.add(u)
      const ub = u.clone(); ub.rotation.y = Math.PI; ub.position.z = -0.08; g.add(ub)
      if (p.text?.[1]) { const n = signMesh({ text: p.text[1], bg: '#f8fafc', fg: '#111827' }, 0.42); n.position.set(0, 2.45, 0.08); g.add(n) }
      // escada descendo
      const hole = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 3.2), std('#3f3f46')); hole.position.set(1.8, 0.03, 0); g.add(hole)
      for (const sx of [0.55, 3.05]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1, 3.2), std('#9ca3af')); r.position.set(sx, 0.5, 0); g.add(r) }
      shadowAll(g); o = g; break
    }
    case 'stall': {
      const g = new THREE.Group()
      const counter = new THREE.Mesh(new THREE.BoxGeometry(3, 0.95, 1.1), std('#8b5a2b')); counter.position.y = 0.48; g.add(counter)
      for (const [sx, sz] of [[-1.4, -0.5], [1.4, -0.5], [-1.4, 0.5], [1.4, 0.5]]) { const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), std('#4b3621')); p2.position.set(sx, 1.2, sz); g.add(p2) }
      const awn = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 1.8), std('#ffffff', { map: stripes('#c8102e', '#f8f5ef') })); awn.position.y = 2.4; awn.rotation.x = 0.18; g.add(awn)
      const fruit = ['#d62828', '#f77f00', '#2b9348', '#fcbf49', '#7b2cbf']
      for (let i = 0; i < 5; i++) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.45), std('#c8a26b')); crate.position.set(-1.1 + i * 0.55, 1.05, 0.1); g.add(crate)
        for (let j = 0; j < 4; j++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), std(fruit[i])); f.position.set(-1.2 + i * 0.55 + (j % 2) * 0.18, 1.2, (j < 2 ? 0 : 0.18)); g.add(f) }
      }
      if (p.text?.[0]) { const s2 = signMesh({ text: p.text[0], bg: '#fef3c7', fg: '#7c2d12' }, 0.42); s2.position.set(0, 2.05, 0.92); g.add(s2) }
      shadowAll(g); o = g; break
    }
    case 'stage': {
      const g = new THREE.Group()
      const st = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.3, 0.5, 8), std('#7c5c3b')); st.position.y = 0.25; g.add(st)
      const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 6), std('#111')); mic.position.set(0, 1.2, 0.6); g.add(mic)
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), std('#333')); ball.position.set(0, 1.92, 0.6); g.add(ball)
      if (p.text?.[0]) { const s2 = signMesh({ text: p.text[0], bg: '#111827', fg: '#fde68a' }, 0.5); s2.position.set(0, 0.25, 2.32); g.add(s2) }
      shadowAll(g); o = g; break
    }
    case 'arena': {
      const g = new THREE.Group()
      const floor = new THREE.Mesh(new THREE.CircleGeometry(5, 32), std('#ffffff', { map: sand() })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02; floor.receiveShadow = true; g.add(floor)
      const wall = std('#b9a58a')
      for (const seg of arenaWalls()) {
        const blk = new THREE.Mesh(new THREE.BoxGeometry(seg.width, seg.height, seg.depth), wall)
        blk.position.set(seg.x, 0.8, seg.z); blk.rotation.y = seg.yaw; g.add(blk)
      }
      for (const sz of [-1.3, 1.3]) {
        const flag = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4, 0.1), std('#3f3f46')); flag.position.set(-5.5, 2, sz); g.add(flag)
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.3), std('#b91c1c', { side: THREE.DoubleSide })); cloth.position.set(-5.5, 3.2, sz + 0.5); cloth.rotation.y = Math.PI / 2; g.add(cloth)
      }
      if (p.text?.[0]) { const s2 = signMesh({ text: p.text[0], bg: '#3f1d1d', fg: '#fde68a' }, 0.6); s2.position.set(-5.9, 2.4, 0); s2.rotation.y = -Math.PI / 2; g.add(s2) }
      shadowAll(g)
      const beast = await kitLoader('dragon-whelp', base)
      if (beast && onBeast) {
        const raw = cloneSkinned(beast.scene); shadowAll(raw)
        const b2 = fit(raw, 2.4); b2.position.y = 0.8
        b2.userData.clips = beast.animations; b2.userData.root = raw
        g.add(b2); onBeast(b2)
      }
      o = g; break
    }
    default: o = new THREE.Group()
  }
  o.position.set(p.x, 0, p.z)
  if (p.rot) o.rotation.y = p.rot
  return o
}

// ---------------------------------------------------------------- bonecos

const MODEL: Record<Look['model'], { id: string; h: number; kit?: string }> = {
  adventurer: { id: 'adventurer', h: 1.8 }, hooded: { id: 'hooded-adventurer', h: 1.75 }, worker: { id: 'worker', h: 1.78 },
  // humanos realistas do Quaternius (Animated Men/Women)
  man: { id: 'man', h: 1.8 }, suit: { id: 'suit', h: 1.82 }, shirt: { id: 'shirt', h: 1.8 },
  woman: { id: 'woman', h: 1.7 }, dress: { id: 'dress', h: 1.68 }, alt: { id: 'alt', h: 1.7 },
  // gerada pelo Meshy (scripts/world/meshy_npc.mjs); sem o pacote HD usa o vestido do kit
  baker: { id: 'baker', h: 1.68, kit: 'dress' },
  // bases dos figurantes (issue #156); só aparecem com o pacote HD e a máscara de regiões
  base_m: { id: 'base_m', h: 1.79, kit: 'man' }, base_old: { id: 'base_old', h: 1.72, kit: 'suit' }, base_young: { id: 'base_young', h: 1.66, kit: 'woman' },
  // crianças e cachorro (só com o pacote HD e a máscara; sem eles não entram, por isso o kit é só o tipo de corpo)
  // Frau Keller (RPG-23): base do Meshy quando existir; sem ela, o vestido do kit
  keller: { id: 'keller', h: 1.63, kit: 'dress' },
  frau_hug: { id: 'frau_hug', h: 1.62, kit: 'dress' },
  kid_girl: { id: 'kid_girl', h: 1.28, kit: 'dress' }, kid_boy: { id: 'kid_boy', h: 1.45, kit: 'man' }, dog: { id: 'dog', h: 0.75 },
  // jogador e moradores fixos refeitos no Meshy em qualidade alta (textura 4K→2K, sem remalha); sem o arquivo, o kit
  player_m: { id: 'player_m', h: 1.8, kit: 'man' }, player_f: { id: 'player_f', h: 1.7, kit: 'woman' },
  weber: { id: 'weber', h: 1.82, kit: 'suit' }, lena: { id: 'lena', h: 1.7, kit: 'alt' },
}
/** Pasta do pacote HD de cada modelo (o cachorro fica em hd/animals, kind animal-ai). */
const hdDir = (id: string) => (id === 'dog' ? 'animals' : 'people')

/** Ações por nome de clipe (Quaternius usa "CharacterArmature|Run", o worker usa "HumanArmature|Man_Run"). */
const CLIP: Record<string, string[]> = {
  idle: ['Idle', 'Man_Idle', 'Female_Idle', 'Idle_Neutral'], walk: ['Walk', 'Man_Walk', 'Female_Walk'], run: ['Run', 'Man_Run', 'Female_Run'],
  roll: ['Roll', 'Man_Roll', 'Female_Roll', 'Man_RunningJump', 'Man_Jump'],
  wave: ['Wave', 'Man_Clapping', 'Female_Clapping'], interact: ['Interact', 'Man_Standing', 'Female_Standing', 'Wave'], cheer: ['Cheer', 'Man_Clapping', 'Female_Clapping', 'Wave'],
}

export interface Rig { root: THREE.Object3D; mixer: THREE.AnimationMixer | null; actions: Record<string, THREE.AnimationAction>; cur: string; fake: boolean }

/** Aparências com malha realista no pacote HD. Viajante, capuz e trabalhador continuam no kit. */
const HD_PEOPLE = new Set<Look['model']>(['man', 'suit', 'shirt', 'woman', 'dress', 'alt', 'baker', 'base_m', 'base_old', 'base_young', 'kid_girl', 'kid_boy', 'dog', 'keller', 'player_m', 'player_f', 'weber', 'lena', 'frau_hug'])
const FEMALE = new Set<Look['model']>(['woman', 'dress', 'alt'])
/** Personagens do Meshy: malha própria, fora do sorteio de peças. */
export const MESHY = new Set<Look['model']>(['baker', 'base_m', 'base_old', 'base_young', 'kid_girl', 'kid_boy', 'dog', 'keller', 'player_m', 'player_f', 'weber', 'lena', 'frau_hug'])

/**
 * GLB do pacote HD, se o manifest citar o id. A frente medida no export é +Z (dedo à frente do pé;
 * Blender −Y vira +Z no glTF). O motor já usa +Z como frente, então o modelo entra sem giro.
 */
async function loadHdPerson(id: string, base: string): Promise<GLTF | null> {
  if (!HD_PEOPLE.has(id as Look['model'])) return null
  const have = await hdManifest(base)
  if (!have?.has(id)) return null
  const url = `${base}world/hd/${hdDir(id)}/${id}.glb`
  if (!hdCache.has(url)) hdCache.set(url, loader.loadAsync(url).catch(() => null))
  const g = await hdCache.get(url)
  return g?.scene ? g : null
}

/** Boneco do kit com cores por material; no site, a versão realista quando o pacote HD existe. Se o arquivo faltar, um boneco simples.
 *  `variant` (figurante, issue #156) recolore pela máscara de regiões e mexe nas proporções; sem a máscara, nada muda.
 *  `kitLoader` (Mundo beta) troca a fonte do kit e desliga o pacote HD. */
export async function person(look: Look, base: string, variant?: Variant, kitLoader?: KitLoader): Promise<Rig> {
  const m = MODEL[look.model]
  // Morador com semente no site: pessoa sorteada da biblioteca de peças (issue #138), também no celular (Caio, 05/12:
  // roda bem, não economizar). Os personagens do Meshy têm malha própria e não entram no sorteio; figurante
  // (`variant`, issue #156) também fica com a base dele.
  // Morador com nome sem corpo próprio (Arquivista, Bibliotecária…): vira uma pessoa das bases do Meshy recolorida
  // pela semente, na mesma linguagem do resto da praça (Art Bible §2). As peças MakeHuman ficam só sem as bases.
  if (!kitLoader && look.seed && !variant && !MESHY.has(look.model)) {
    const reg = await hdRegions(base)
    // a feirante (baker) tem chapéu e cesta: só entra se faltar a base jovem
    const fem = (['base_young', 'baker'] as const).filter(b => reg?.has(b)).slice(0, 1)
    const pool = FEMALE.has(look.model) ? fem : (['base_m', 'base_old'] as const).filter(b => reg?.has(b))
    if (pool.length) {
      const [lang, ...rest] = look.seed.split(':')
      const v = variantFor(lang, `morador:${rest.join(':')}`, pool)
      const r = await person({ model: v.base, scale: v.height }, base, v)
      if (r.root.userData.variant !== undefined) return r
    }
  }
  const parts = !kitLoader && look.seed && !variant && !MESHY.has(look.model)
    ? await assemble(look.seed, FEMALE.has(look.model) ? 'f' : look.model === 'hooded' ? undefined : 'm', base, url => {
      if (!hdCache.has(url)) hdCache.set(url, loader.loadAsync(url).catch(() => null))
      return hdCache.get(url)!
    }).catch(() => null)
    : null
  // Meshy ausente no pacote: tenta a versão realista do tipo de corpo (MakeHuman) antes do boneco do kit
  const hd = parts || kitLoader ? null : (await loadHdPerson(m.id, base)) || (!variant && m.kit && MESHY.has(look.model) ? await loadHdPerson(m.kit, base) : null)
  const reg = variant && hd ? (await hdRegions(base))?.get(m.id) : undefined
  const mask = reg ? await loadMask(`${base}world/hd/${hdDir(m.id)}/${reg.file}`) : null
  const g = parts || hd || await (kitLoader || loadKit)(m.kit || m.id, base)
  if (!g) {
    const root = new THREE.Group()
    const col = look.colors?.Shirt || look.colors?.Metal || '#64748b'
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.8, 4, 10), std(col)); body.position.y = 0.75; root.add(body)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), std(look.colors?.Skin || '#e0b48a')); head.position.y = 1.55; root.add(head)
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.1), std(look.colors?.Skin || '#e0b48a')); nose.position.set(0, 1.55, 0.22); root.add(nose)
    shadowAll(root, true, false)
    root.userData.model = look.model
    return { root, mixer: null, actions: {}, cur: 'idle', fake: true }
  }
  const root = parts ? parts.scene : cloneSkinned(g.scene)
  root.traverse(x => {
    const mesh = x as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = true; mesh.receiveShadow = false
    mesh.frustumCulled = false
    if (parts) return // materiais já montados por peça
    // textura do Meshy vista de perto e em ângulo (rosto, roupa): sem anisotropia ela borra
    if (hd) for (const mt of (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[]) for (const t of [mt.map, mt.normalMap, mt.roughnessMap]) if (t) t.anisotropy = 8
    // textura assada: não repinta pelo nome do material do kit (Shirt, Skin, …)
    const recolor = (mt: THREE.Material) => {
      if (hd) return mt
      const c = look.colors?.[mt.name]
      if (!c) return mt
      const n = (mt as THREE.MeshStandardMaterial).clone(); n.color = new THREE.Color(c); return n
    }
    const fixMetal = (mt: THREE.Material) => {
      const sm = mt as THREE.MeshStandardMaterial
      if (!sm.isMeshStandardMaterial) return mt
      if (hd) { if (sm.metalness >= 1 && !sm.metalnessMap) sm.metalness = 0; return mt }
      sm.metalness = 0; sm.roughness = Math.max(0.55, sm.roughness); return mt
    }
    const tint = (mt: THREE.Material) => (mask && reg && variant ? tintMaterial(mt, mask, variant, reg.means) : mt)
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(x => tint(fixMetal(recolor(x)))) : tint(fixMetal(recolor(mesh.material)))
  })
  // a altura sai da pose de origem; a largura (ombro e quadril) entra depois, só em dois ossos
  const wrap = fit(root, (parts ? parts.h : m.h) * (look.scale || 1))
  // objeto de mão (cesta da feirante, Brezel da padeira): conta quem é a pessoa (Art Bible §7, revisão do piloto)
  if (hd && !variant) await attachHeld(root, m.id, base)
  if (mask && variant) { widen(root, variant.width); wrap.userData.variant = variant.seed }
  wrap.userData.model = look.model
  const mixer = new THREE.AnimationMixer(root), actions: Record<string, THREE.AnimationAction> = {}
  const byName = new Map<string, THREE.AnimationClip>(g.animations.map(a => [a.name.split('|').pop()!, a]))
  for (const [k, names] of Object.entries(CLIP)) {
    const clip = names.map(n => byName.get(n)).find(Boolean)
    if (clip) actions[k] = mixer.clipAction(clip)
  }
  for (const k of ['roll', 'wave', 'interact', 'cheer']) if (actions[k]) { actions[k].setLoop(THREE.LoopOnce, 1); actions[k].clampWhenFinished = true }
  actions.idle?.play()
  return { root: wrap, mixer, actions, cur: 'idle', fake: false }
}

/** Objetos de mão do catálogo do Meshy (`hold` em meshy-npcs.json), por personagem. */
export interface Held { id: string; bone: string; size: number; offset?: [number, number, number]; rot?: [number, number, number] }
export const HELD: Record<string, Held[]> = Object.fromEntries(
  (MESHY_NPCS as { id: string; hold?: Held[] }[]).filter(n => n.hold?.length).map(n => [n.id, n.hold!]),
)

/** Osso do esqueleto do Meshy (Mixamo: "mixamorig:RightHand"; o exportador pode tirar os dois-pontos). */
export function findBone(root: THREE.Object3D, name: string): THREE.Bone | null {
  let hit: THREE.Bone | null = null
  root.traverse(x => { if (!hit && (x as THREE.Bone).isBone && x.name.replace(/[:_]/g, '').toLowerCase().endsWith(name.toLowerCase())) hit = x as THREE.Bone })
  return hit
}

/** Prende cada objeto de mão (hd/props/<id>.glb) no osso da mão, com o maior lado em `size` metros, centrado na palma. */
async function attachHeld(root: THREE.Object3D, id: string, base: string) {
  const list = HELD[id]
  if (!list) return
  const have = await hdManifest(base)
  root.updateMatrixWorld(true)
  for (const h of list) {
    if (!have?.has(h.id)) continue
    const url = `${base}world/hd/props/${h.id}.glb`
    if (!hdCache.has(url)) hdCache.set(url, loader.loadAsync(url).catch(() => null))
    const g = await hdCache.get(url)
    const bone = g?.scene ? findBone(root, h.bone) : null
    if (!g || !bone) continue
    const o = g.scene.clone(true)
    o.traverse(x => { const mm = x as THREE.Mesh; if (mm.isMesh) { mm.castShadow = true; mm.frustumCulled = false } })
    const size = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3())
    const center = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3())
    const inner = new THREE.Group(); o.position.sub(center); inner.add(o)
    // o osso pode estar em centímetros (Mixamo): divide pela escala do mundo para o objeto sair em metros
    const ws = bone.getWorldScale(new THREE.Vector3()).x || 1
    const holder = new THREE.Group()
    holder.scale.setScalar(h.size / Math.max(size.x, size.y, size.z, 1e-6) / ws)
    if (h.offset) holder.position.set(h.offset[0] / ws, h.offset[1] / ws, h.offset[2] / ws)
    if (h.rot) holder.rotation.set(...h.rot)
    holder.add(inner); holder.name = `held:${h.id}`
    bone.add(holder)
  }
}

/** Troca de animação com transição curta. */
export function play(r: Rig, k: string, fade = 0.2, speed = 1) {
  const a = r.actions[k]
  if (!a) return false
  a.timeScale = speed
  if (r.cur === k && a.isRunning()) return true
  const prev = r.actions[r.cur]
  a.reset().fadeIn(fade).play()
  if (prev && prev !== a) prev.fadeOut(fade)
  r.cur = k
  return true
}

// ---------------------------------------------------------------- pacote HD (só no site)

type HdItem = { id: string; file: string; regions?: string; regionMeans?: (number[] | null)[] }
let hdRaw: Promise<HdItem[] | null> | null = null
function hdItems(base: string): Promise<HdItem[] | null> {
  if (!hdRaw) {
    hdRaw = (typeof fetch === 'function' && !(globalThis as { __IDIOMAS_KIT?: unknown }).__IDIOMAS_KIT
      ? fetch(base + 'world/hd/manifest.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null)
      : Promise.resolve(null)
    ).then((raw: unknown) => {
      const m = Array.isArray(raw) ? (raw as HdItem[]) : (raw as { items?: HdItem[] } | null)?.items
      return Array.isArray(m) ? m.filter(x => x && typeof x.file === 'string') : null
    })
  }
  return hdRaw
}

let hdIndex: Promise<Set<string> | null> | null = null
/** GLBs por nome e mapas de chão por caminho do manifest. O Artifact usa o kit embutido. */
export function hdManifest(base = ''): Promise<Set<string> | null> {
  if (!hdIndex) {
    hdIndex = hdItems(base).then(m => {
      if (!m) return null
      const files = new Set<string>()
      for (const { file } of m) {
        if (file.endsWith('.glb')) files.add(file.slice(file.lastIndexOf('/') + 1, -4))
        else if (/^hd\/tex\/ground-[a-z-]+\.jpg$/.test(file)) files.add(file)
      }
      return files
    })
  }
  return hdIndex
}

let hdReg: Promise<Map<string, RegionInfo> | null> | null = null
/** Pessoas do pacote com máscara de regiões (`regions` e `regionMeans` no manifest, issue #156). Sem pacote: null. */
export function hdRegions(base = ''): Promise<Map<string, RegionInfo> | null> {
  if (!hdReg) {
    hdReg = hdItems(base).then(m => {
      if (!m) return null
      const out = new Map<string, RegionInfo>()
      for (const x of m) {
        // só o nome do arquivo, ao lado do GLB: o manifest não escolhe caminho
        if (typeof x.regions !== 'string' || !/^[\w.-]+\.png$/.test(x.regions) || !Array.isArray(x.regionMeans)) continue
        out.set(x.file.split('/').pop()!.replace(/\.glb$/, ''), { file: x.regions, means: x.regionMeans })
      }
      return out
    })
  }
  return hdReg
}

const hdCache = new Map<string, Promise<GLTF | null>>()
/** Um modelo do pacote HD, já em metros e apoiado no chão; pick fica com uma das duas variantes de um arquivo. */
export async function hdObject(id: string, base = '', pick?: 'left' | 'right', house = false): Promise<THREE.Object3D | null> {
  const url = house ? `${base}world/hd/buildings/${id}.glb` : `${base}world/hd/models/${id.replace(/_lite$/, '')}/${id}.glb`
  if (!hdCache.has(url)) hdCache.set(url, loader.loadAsync(url).catch(() => null))
  const g = await hdCache.get(url)!
  if (!g) return null
  const o = g.scene.clone(true)
  o.traverse(x => {
    const m = x as THREE.Mesh
    if (!m.isMesh) return
    m.castShadow = true; m.receiveShadow = true
    for (const mt of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
      if (mt.map) mt.map.anisotropy = 8
      if (house) { mt.metalness = 0; mt.roughness = Math.max(0.75, mt.roughness ?? 1) } // fachada de foto: fosca
    }
  })
  if (pick) {
    // arquivo com duas variantes lado a lado (uma nova, uma gasta): fica a metade pedida, recentrada
    o.updateMatrixWorld(true)
    const all = new THREE.Box3().setFromObject(o), mid = (all.min.x + all.max.x) / 2
    const drop: THREE.Object3D[] = []
    o.traverse(x => {
      const m = x as THREE.Mesh
      if (!m.isMesh) return
      const c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3())
      if ((pick === 'left') !== (c.x < mid)) drop.push(m)
    })
    // (malha única com as duas variantes, como a lixeira: fica inteira)
    for (const m of drop) m.parent?.remove(m)
    const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3())
    o.position.x -= c.x; o.position.z -= c.z
  }
  const g2 = new THREE.Group(); g2.add(o)
  return g2
}
