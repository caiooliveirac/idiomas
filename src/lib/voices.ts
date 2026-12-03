// W19 · Uma voz fixa por idioma (D-78). O catálogo de candidatas vem de `src/data/voices.json`
// (consulta grátis ao catálogo da ElevenLabs, sem gerar áudio). A escolha do Caio fica em
// `l-<lang>/voice`, sincroniza pela fonte única (D-75) e é lida pelo gerador de mp3 no Mac.
import raw from '../data/voices.json'
import { get, put } from './store'

export type VoiceCand = { id: string; name: string; g: 'm' | 'f'; desc: string; preview: string }
export type VoiceChoice = { narr: string; second?: string; t: number }
type LangEntry = { candidates: VoiceCand[]; chosen?: { narr: string; second?: string; by: string } }

const DATA = raw as unknown as { langs: Record<string, LangEntry> }
const ID = /^[A-Za-z0-9]{20}$/

export const candidates = (code: string): VoiceCand[] => DATA.langs[code]?.candidates ?? []
export const voiceName = (code: string, id?: string) => candidates(code).find(c => c.id === id)?.name ?? ''

/** Escolha gravada; sem ela, a que já está decidida no repositório (alemão, D-76). */
export async function loadVoice(code: string): Promise<VoiceChoice | null> {
  const d = await get<VoiceChoice>(`l-${code}/voice`)
  if (d && ID.test(d.narr)) return d
  const c = DATA.langs[code]?.chosen
  return c ? { narr: c.narr, second: c.second, t: 0 } : null
}

/** Narração e segunda voz têm de ser candidatas diferentes do mesmo idioma. */
export function choose(code: string, cur: VoiceChoice | null, role: 'narr' | 'second', id: string): VoiceChoice | null {
  if (!candidates(code).some(c => c.id === id)) return cur
  const next: VoiceChoice = { narr: cur?.narr ?? id, second: cur?.second, t: Date.now() }
  next[role] = id
  if (role === 'narr' && next.second === id) delete next.second
  if (role === 'second' && next.narr === id) return cur
  return next
}

export function saveVoice(code: string, v: VoiceChoice) {
  put(`l-${code}/voice`, v)
}
