import { BufferAttribute, LoadingManager, RepeatWrapping, type BufferGeometry, type Texture, type WebGLRenderer, type Mesh } from 'three'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MANIFEST_LIMIT, selectEntries, validateManifest } from '../../../lib/world/regions/manifest.mjs'
import type { RegionDef } from '../../../lib/world/region'
import { parseKit } from '../../world3d/build'
import kit from '../../../lib/world/kit.json'
import { RegionResources } from '../resources'
import type { RegionVariant } from '../streaming'

export type Pack = Map<string, ArrayBuffer>
export type RegionalArt = { grain?: Texture; normal?: Texture; linden?: BufferGeometry }

export const paintedPeople = ['adventurer', 'worker'] as const
const basisHashes = {
  'basis-js': '8478b5b6d6b74e7d3082b89f6417321d8d1dc0307f2b30d4484bb11b441696a1',
  'basis-wasm': '6cf17dc889352c42e9acf8897107978d127005fe3386c36a0e3845e27967630a',
}
const digest = async (bytes: BufferSource) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
  b => b.toString(16).padStart(2, '0')).join('')

export async function prepareArt(region: RegionDef, variant: RegionVariant, signal: AbortSignal): Promise<Pack> {
  if (variant === 'local' || !region.assets.hd.length || !globalThis.crypto?.subtle ||
    (globalThis as { __IDIOMAS_KIT?: unknown }).__IDIOMAS_KIT) return new Map()

  // A pré-carga lê bytes verificados. A transcodificação e o upload só acontecem na montagem.
  const request = AbortSignal.any([signal, AbortSignal.timeout(8000)])
  const base = `/world/regions/${region.lang}/${region.id}/`
  const response = await fetch(base + 'manifest.json', { signal: request, cache: 'no-cache' })
  if (response.status === 404 || (response.ok && !response.headers.get('content-type')?.includes('application/json'))) return new Map()
  if (!response.ok) throw new Error(`Manifesto regional: HTTP ${response.status}`)
  const text = await response.text()
  const bytes = new TextEncoder().encode(text).length
  if (bytes > MANIFEST_LIMIT) throw new Error('Manifesto regional acima do limite')
  const kitBytes = kit.reduce((sum, entry) =>
    sum + (paintedPeople.some(id => id === entry.id && region.assets.light.includes(id)) ? entry.bytes : 0), 0)
  const manifest = validateManifest(JSON.parse(text), {
    regionId: region.id, lang: region.lang, light: region.budget.siteLightBytes - kitBytes - bytes,
    high: region.budget.siteHighBytes - kitBytes - bytes,
  })
  if (await digest(new TextEncoder().encode(JSON.stringify(manifest.entries))) !== manifest.revision)
    throw new Error('Revisão regional divergente')
  const declared = new Set(region.assets.hd.map(id => id.split('/').at(-1)))
  const entries = selectEntries(manifest, variant)
  if (entries.some(entry => !declared.has(entry.id) ||
    (entry.type === 'decoder' && (!Object.hasOwn(basisHashes, entry.id) || basisHashes[entry.id] !== entry.sha256)))) {
    throw new Error('Arquivo fora do catálogo regional')
  }
  return new Map(await Promise.all(entries.filter(entry => entry.type !== 'license').map(async entry => {
    const res = await fetch(base + entry.file, { signal: request })
    if (!res.ok || (res.headers.has('content-length') && Number(res.headers.get('content-length')) !== entry.bytes))
      throw new Error(`Arquivo regional indisponível: ${entry.id}`)
    const buffer = await res.arrayBuffer()
    if (buffer.byteLength !== entry.bytes || await digest(buffer) !== entry.sha256)
      throw new Error(`Arquivo regional divergente: ${entry.id}`)
    return [entry.id, buffer] as const
  })))
}

async function decodeMaps(pack: Pack, renderer: WebGLRenderer, signal: AbortSignal) {
  const js = pack.get('basis-js'), wasm = pack.get('basis-wasm')
  if (!js || !wasm) return {}
  const request = AbortSignal.any([signal, AbortSignal.timeout(8000)])
  const urls = {
    '/basis/basis_transcoder.js': URL.createObjectURL(new Blob([js], { type: 'text/javascript' })),
    '/basis/basis_transcoder.wasm': URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' })),
  }
  const manager = new LoadingManager()
  manager.setURLModifier(url => urls[url] || url)
  const loader = new KTX2Loader(manager).setTranscoderPath('/basis/').setWorkerLimit(1).detectSupport(renderer)
  const textures: Texture[] = []
  try {
    await loader.init()
    request.throwIfAborted()
    const read = (id: string): Promise<Texture | undefined> => {
      const buffer = pack.get(id)
      if (!buffer) return Promise.resolve(undefined)
      return new Promise((resolve, reject) => {
        const fail = () => reject(request.reason)
        request.addEventListener('abort', fail, { once: true })
        loader.parse(buffer, texture => {
          request.removeEventListener('abort', fail)
          if (request.aborted) { texture.dispose(); reject(request.reason); return }
          texture.wrapS = texture.wrapT = RepeatWrapping
          texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
          textures.push(texture)
          resolve(texture)
        }, error => {
          request.removeEventListener('abort', fail)
          reject(error)
        })
      })
    }
    const [grain, normal] = await Promise.allSettled([read('plaster-grain'), read('plaster-normal')])
    if (grain.status === 'rejected') throw grain.reason
    if (normal.status === 'rejected') throw normal.reason
    return { grain: grain.value, normal: normal.value }
  } catch (error) {
    for (const texture of textures) texture.dispose()
    throw error
  } finally {
    loader.dispose()
    Object.values(urls).forEach(url => URL.revokeObjectURL(url))
  }
}

export async function decodeArt(pack: Pack, renderer: WebGLRenderer, signal: AbortSignal): Promise<RegionalArt> {
  const maps = await decodeMaps(pack, renderer, signal)
  const raw = pack.get('linden')
  if (!raw) return maps

  const temporary = new RegionResources()
  try {
    const gltf = await parseKit(raw)
    if (!gltf) throw new Error('Malha regional indisponível')
    gltf.scenes.forEach(scene => temporary.add(scene))
    signal.throwIfAborted()
    gltf.scene.updateMatrixWorld(true)
    const parts: Mesh[] = []
    gltf.scene.traverse(object => { if ((object as Mesh).isMesh) parts.push(object as Mesh) })
    if (parts.length !== 1 || !parts[0].geometry.hasAttribute('color')) throw new Error('Malha regional inválida')
    const linden = parts[0].geometry.clone().applyMatrix4(parts[0].matrixWorld)
    if (!linden.hasAttribute('uv')) {
      const p = linden.getAttribute('position'), uv = new Float32Array(p.count * 2)
      for (let i = 0; i < p.count; i++) {
        uv[2 * i] = p.getX(i) * 0.33 + p.getZ(i) * 0.29
        uv[2 * i + 1] = p.getY(i) * 0.32 + p.getZ(i) * 0.17
      }
      linden.setAttribute('uv', new BufferAttribute(uv, 2))
    }
    return { ...maps, linden }
  } catch (error) {
    maps.grain?.dispose()
    maps.normal?.dispose()
    throw error
  } finally { temporary.dispose() }
}
