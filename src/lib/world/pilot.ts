import { rng, seedOf } from '../game/quests'

export type Candidate = 'X' | 'Y' | 'Z'
export interface PilotRequest { candidate: Candidate; seed: string }

export interface PilotCatalog {
  bodies: string[]
  hair: string[]
  outfits: string[]
  colors: string[]
}
export interface PilotLook { body: string; hair: string; outfit: string; color: string }

export type PilotStatus = 'carregado' | 'indisponível' | 'falha'
export interface PilotResult { status: PilotStatus; url?: string }

export function pilotRequest(code: string, search: string): PilotRequest | null {
  if (code !== 'de' || (globalThis as { __IDIOMAS_KIT?: unknown }).__IDIOMAS_KIT) return null
  const args = new URLSearchParams(search)
  const candidate = args.get('piloto')?.toUpperCase()
  if (candidate !== 'X' && candidate !== 'Y' && candidate !== 'Z') return null
  return { candidate, seed: args.get('semente')?.trim() || 'altstadt-141' }
}

/** A mesma semente e o mesmo catálogo produzem as seis aparências na ordem da praça. */
export function drawResidents(seed: string, catalog: PilotCatalog): PilotLook[] {
  const next = rng(seedOf(seed))
  const pick = (options: string[]) => options[Math.floor(next() * options.length)]
  return Array.from({ length: 6 }, () => ({
    body: pick(catalog.bodies), hair: pick(catalog.hair), outfit: pick(catalog.outfits), color: pick(catalog.colors),
  }))
}

function options(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && new Set(value).size === value.length
    && value.every(x => typeof x === 'string' && /^[a-z0-9-]+$/.test(x))
}

function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function pilotEntry(raw: unknown, candidate: Candidate): (PilotCatalog & { file: string }) | null {
  const manifest = raw as { version?: unknown; candidates?: Partial<Record<Candidate, unknown>> } | null
  const item = (manifest?.version === 1 ? manifest.candidates?.[candidate] : null) as
    (Partial<PilotCatalog> & { file?: string; sha256?: string; author?: string; origin?: string; license?: string }) | null
  if (!item || typeof item.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(item.sha256)) return null
  if (!text(item.author) || !text(item.origin) || !text(item.license)) return null
  const file = `hd/piloto-141/${candidate.toLowerCase()}/${item.sha256}.glb`
  if (item.file !== file || !options(item.bodies) || !options(item.hair) || !options(item.outfits)
    || !Array.isArray(item.colors) || !item.colors.length || !item.colors.every(x => typeof x === 'string' && /^#[a-f0-9]{6}$/i.test(x))) return null
  return { file, bodies: item.bodies, hair: item.hair, outfits: item.outfits, colors: item.colors }
}
