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

// ---------- Elenco dos moradores (D-90)
// Além das candidatas, um idioma pode ter um elenco (`cast`) de vozes nativas para NPCs e um mapa fixo
// `npcs` (id da missão ou do morador → voz). Quem não está no mapa ganha uma voz do elenco pelo hash do id,
// sempre a mesma, e do gênero pedido quando há.
export const castOf = (code: string): VoiceCand[] => (DATA.langs[code] as LangEntry & { cast?: VoiceCand[] })?.cast ?? []
type NpcExtra = { npcs?: Record<string, string>; npcMood?: Record<string, string>; npcAlias?: Record<string, string> }
const extra = (code: string): NpcExtra => (DATA.langs[code] as LangEntry & NpcExtra) ?? {}
const npcMap = (code: string): Record<string, string> => extra(code).npcs ?? {}

/** Id do morador (q-ler, c-…, leech) → papel com voz e humor (Bibliotecária, Mestre de Combos…). */
export function npcRole(code: string, key: string): string {
  const a = extra(code).npcAlias ?? {}
  return a[key] || a[`${key.split('-')[0]}-*`] || key
}

/** Tag de direção do eleven_v4 para as falas montadas na hora (ex.: [warmly]). */
export const npcMood = (code: string, key: string): string => extra(code).npcMood?.[npcRole(code, key)] ?? ''

export function hashStr(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}

/** Todas as vozes que o servidor aceita para o idioma (candidatas e elenco). */
export const voicePool = (code: string): VoiceCand[] => [...candidates(code), ...castOf(code)]

/** Voz fixa de um morador. `g` restringe ao gênero quando o elenco tem. Sem elenco, usa as candidatas. */
export function npcVoice(code: string, key: string, g?: 'm' | 'f'): string {
  key = npcRole(code, key)
  const fixed = npcMap(code)[key]
  if (fixed && voicePool(code).some(v => v.id === fixed)) return fixed
  const base = castOf(code).length ? castOf(code) : candidates(code)
  const pool = g && base.some(v => v.g === g) ? base.filter(v => v.g === g) : base
  return pool.length ? pool[hashStr(`${code}:${key}`) % pool.length].id : ''
}
