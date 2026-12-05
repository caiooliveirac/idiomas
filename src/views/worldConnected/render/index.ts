// Ponte mínima da interface WorldRenderer e registro por glob de candidatas (?arte=<id>).
// NOTA: a fundação t1 (#450) ainda estava em andamento em mission/435 quando este protótipo
// foi iniciado. Este módulo mantém a costura isolada para que ?arte=b funcione de ponta a
// ponta e possa ser substituído diretamente pela fundação definitiva da t1 sem tocar em candidatas/b/.
import type { ComponentType } from 'react'
import type * as THREE from 'three'
import type { Point, RegionDef } from '../../../lib/world/region'
import type { RegionVisual } from '../engine'
import type { RegionFactory } from '../streaming'
import type { WorldVisualContext } from '../visual/townsfolk'

export interface InteriorOverlayProps {
  door: BakeryDoorHook
  studyCode: string
  onExit: () => void
}

export interface CandidateAssetStatus {
  id: string
  label: string
  loaded: number
  total: number
  fallbacks: number
  fallbackItems: string[]
  totalBytes: number
  textureMemoryBytes: number
  loadMs: number
}

export interface BakeryDoorHook {
  isNear(actor: Point): boolean
  pick(clientX: number, clientY: number, canvas: HTMLCanvasElement): boolean
  doorAt: Point
  interiorImageUrl: string
  frauHugSpriteUrl: string
}

export interface CandidateVisualContext extends WorldVisualContext {
  onAssetStatus?: (status: CandidateAssetStatus) => void
  onBakeryDoorReady?: (hook: BakeryDoorHook) => void
  onBakeryDoorDisposed?: () => void
}

export interface WorldRenderer {
  id: string
  label: string
  InteriorOverlay?: ComponentType<InteriorOverlayProps>
  createFactory(
    regions: ReadonlyMap<string, RegionDef>,
    renderer: THREE.WebGLRenderer,
    context?: CandidateVisualContext,
  ): RegionFactory<unknown, RegionVisual>
}

type CandidateModule = { default?: WorldRenderer; renderer?: WorldRenderer }

const candidateLoaders = import.meta.glob<CandidateModule>('../candidatas/*/index.ts')

/** Lê ?arte=<id> da query string (ou da query após o hash, ex.: /#campanha?arte=b). */
export function selectedArteId(loc: Pick<Location, 'search' | 'hash'> = globalThis.location): string | null {
  if (!loc) return null
  const fromSearch = new URLSearchParams(loc.search || '').get('arte')?.trim().toLowerCase()
  if (fromSearch && /^[a-z0-9_-]{1,24}$/.test(fromSearch)) return fromSearch
  const hashQueryIdx = (loc.hash || '').indexOf('?')
  if (hashQueryIdx >= 0) {
    const fromHash = new URLSearchParams(loc.hash.slice(hashQueryIdx + 1)).get('arte')?.trim().toLowerCase()
    if (fromHash && /^[a-z0-9_-]{1,24}$/.test(fromHash)) return fromHash
  }
  return null
}

/** Resolve por glob o módulo de src/views/worldConnected/candidatas/<id>/index.ts. */
export async function loadCandidateRenderer(id: string | null): Promise<WorldRenderer | null> {
  if (!id) return null
  const key = `../candidatas/${id}/index.ts`
  const loader = candidateLoaders[key]
  if (!loader) return null
  const mod = await loader()
  return mod.default || mod.renderer || null
}
