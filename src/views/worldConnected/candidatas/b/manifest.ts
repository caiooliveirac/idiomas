import * as T from 'three'
import type { CandidateAssetStatus } from '../../render'

export interface SpriteSheetMeta {
  id: string
  name: string
  file: string
  bytes: number
  sha256: string
  width: number
  height: number
  cols: number
  rows: number
  cellPx: number
  directions: readonly string[]
  idleFrames: readonly number[]
  walkFrames: readonly number[]
}

export interface TextureAssetMeta {
  id: string
  file: string
  bytes: number
  sha256: string
  width: number
  height: number
  origin: string
  license: string
}

export interface CandidateBManifest {
  version: number
  candidate: string
  style: string
  totalBytes: number
  sprites: SpriteSheetMeta[]
  textures: TextureAssetMeta[]
}

export interface PreparedCandidateB {
  manifest: CandidateBManifest
  blobs: Map<string, Blob>
  totalBytes: number
  loadMs: number
  fallbacks: string[]
}

export interface DecodedCandidateBAssets {
  manifest: CandidateBManifest
  sprites: Map<string, { meta: SpriteSheetMeta; texture: T.Texture }>
  textures: Map<string, T.Texture>
  status: CandidateAssetStatus
  dispose(): void
}

export const CANDIDATE_B_BASE = '/world/candidatas/b/'

/** Estima memória GPU em bytes (RGBA8 × 1.333 para mipmaps quando habilitados). */
export function estimateTextureBytes(width: number, height: number, mipmaps: boolean): number {
  return Math.round(width * height * 4 * (mipmaps ? 4 / 3 : 1))
}

export async function prepareCandidateBAssets(signal: AbortSignal): Promise<PreparedCandidateB> {
  const t0 = performance.now()
  const manifestRes = await fetch(CANDIDATE_B_BASE + 'manifest.json', { signal, cache: 'no-cache' })
  if (!manifestRes.ok) throw new Error(`Manifesto Protótipo B indisponível: HTTP ${manifestRes.status}`)
  const manifest = (await manifestRes.json()) as CandidateBManifest
  const blobs = new Map<string, Blob>()
  const fallbacks: string[] = []
  let totalBytes = 0

  const jobs = [
    ...manifest.sprites.map(s => ({ key: `sprite:${s.id}`, file: s.file })),
    ...manifest.textures.map(t => ({ key: `tex:${t.id}`, file: t.file })),
  ]

  await Promise.all(jobs.map(async job => {
    try {
      const res = await fetch(CANDIDATE_B_BASE + job.file, { signal })
      if (!res.ok) {
        fallbacks.push(job.file)
        return
      }
      const blob = await res.blob()
      totalBytes += blob.size
      blobs.set(job.key, blob)
    } catch (err) {
      if (signal.aborted) throw err
      fallbacks.push(job.file)
    }
  }))

  return {
    manifest,
    blobs,
    totalBytes,
    loadMs: Math.round(performance.now() - t0),
    fallbacks,
  }
}

async function blobToTexture(blob: Blob, options: { repeat?: boolean; mipmaps?: boolean; anisotropy?: number }): Promise<T.Texture> {
  const url = URL.createObjectURL(blob)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.decoding = 'async'
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Falha ao decodificar imagem WebP'))
      el.src = url
    })
    const tex = new T.Texture(img)
    tex.colorSpace = T.SRGBColorSpace
    if (options.repeat) {
      tex.wrapS = T.RepeatWrapping
      tex.wrapT = T.RepeatWrapping
    } else {
      tex.wrapS = T.ClampToEdgeWrapping
      tex.wrapT = T.ClampToEdgeWrapping
    }
    tex.generateMipmaps = options.mipmaps ?? true
    tex.minFilter = tex.generateMipmaps ? T.LinearMipmapLinearFilter : T.LinearFilter
    tex.magFilter = T.LinearFilter
    if (options.anisotropy) tex.anisotropy = options.anisotropy
    tex.needsUpdate = true
    return tex
  } finally {
    URL.revokeObjectURL(url)
  }
}

const REPEAT_TEXTURES = new Set(['cobble-plaza', 'sandstone', 'plaster', 'roof-tiles'])

export async function decodeCandidateBAssets(
  prepared: PreparedCandidateB,
  renderer: T.WebGLRenderer,
  signal: AbortSignal,
): Promise<DecodedCandidateBAssets> {
  const t0 = performance.now()
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const sprites = new Map<string, { meta: SpriteSheetMeta; texture: T.Texture }>()
  const textures = new Map<string, T.Texture>()
  const fallbacks = [...prepared.fallbacks]
  let textureMemoryBytes = 0

  const spriteJobs = prepared.manifest.sprites.map(async meta => {
    const blob = prepared.blobs.get(`sprite:${meta.id}`)
    if (!blob) return
    const texture = await blobToTexture(blob, { repeat: false, mipmaps: true, anisotropy: Math.min(4, maxAniso) })
    signal.throwIfAborted()
    sprites.set(meta.id, { meta, texture })
    textureMemoryBytes += estimateTextureBytes(meta.width, meta.height, true)
  })

  const texJobs = prepared.manifest.textures.map(async meta => {
    // O interior da padaria é exibido na sobreposição 2D HTML (não ocupa VRAM WebGL)
    if (meta.id === 'interior-baeckerei') return
    const blob = prepared.blobs.get(`tex:${meta.id}`)
    if (!blob) return
    const repeat = REPEAT_TEXTURES.has(meta.id)
    const mipmaps = meta.id !== 'panorama-freiburg'
    const texture = await blobToTexture(blob, { repeat, mipmaps, anisotropy: repeat ? maxAniso : 2 })
    signal.throwIfAborted()
    textures.set(meta.id, texture)
    textureMemoryBytes += estimateTextureBytes(meta.width, meta.height, mipmaps)
  })

  await Promise.all([...spriteJobs, ...texJobs])

  const totalAssets = prepared.manifest.sprites.length + prepared.manifest.textures.length
  const loadedAssets = totalAssets - fallbacks.length
  const status: CandidateAssetStatus = {
    id: 'b',
    label: 'Protótipo B · HD-2D',
    loaded: loadedAssets,
    total: totalAssets,
    fallbacks: fallbacks.length,
    fallbackItems: fallbacks,
    totalBytes: prepared.totalBytes,
    textureMemoryBytes,
    loadMs: prepared.loadMs + Math.round(performance.now() - t0),
  }

  return {
    manifest: prepared.manifest,
    sprites,
    textures,
    status,
    dispose() {
      for (const { texture } of sprites.values()) texture.dispose()
      for (const texture of textures.values()) texture.dispose()
      sprites.clear()
      textures.clear()
    },
  }
}
