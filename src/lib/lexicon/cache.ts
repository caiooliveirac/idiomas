// Cache das explosões de frase: memória da sessão + db em l-<lang>/xs/<chave>.
import * as db from '../store'
import { sentKey, normalizeExplosion, type Explosion } from './explode'

const mem = new Map<string, Explosion>()
const path = (lang: string, s: string) => `l-${lang}/xs/${sentKey(s)}`

export function peekExplosion(lang: string, s: string): Explosion | null { return mem.get(path(lang, s)) || null }

export async function loadExplosion(lang: string, s: string): Promise<Explosion | null> {
  const p = path(lang, s)
  if (mem.has(p)) return mem.get(p)!
  try {
    const doc = await db.withTimeout(db.get<{ s: string; x: unknown }>(p), 8000)
    const x = doc && normalizeExplosion(doc.x)
    if (x) { mem.set(p, x); return x }
  } catch { /* sem cache: segue para o Claude */ }
  return null
}

export function saveExplosion(lang: string, s: string, x: Explosion) {
  const p = path(lang, s)
  mem.set(p, x)
  db.put(p, { s: s.slice(0, 500), x, t: Date.now() })
  if (++saves % PRUNE_EVERY === 0) pruneExplosions(lang).catch(() => {})
}

/** Teto de frases explodidas guardadas por idioma; acima disso apaga as mais antigas. */
export const KEEP = 600
const PRUNE_EVERY = 25
let saves = 0
export const oldest = (docs: { id: string; t?: number }[], keep = KEEP) =>
  docs.length <= keep ? [] : [...docs].sort((a, b) => (a.t || 0) - (b.t || 0)).slice(0, docs.length - keep).map(x => x.id)

export async function pruneExplosions(lang: string, keep = KEEP) {
  const docs = await db.list<{ id: string; t?: number }>(`l-${lang}/xs`)
  const del = oldest(docs, keep)
  del.forEach(id => { db.del(`l-${lang}/xs/${id}`); for (const k of mem.keys()) if (k.endsWith('/' + id)) mem.delete(k) })
  return del.length
}
