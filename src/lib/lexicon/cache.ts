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
}
