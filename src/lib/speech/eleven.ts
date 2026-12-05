// Voz ElevenLabs servida pelo site (D-90). Só no idiomas.mnrs.com.br: o Artifact não alcança o servidor
// e segue com a voz do Claude. O servidor guarda cada frase gerada; tocar de novo não gasta crédito.
import { speakHere } from '../corpus/client'
import { candidates, loadVoice, npcMood, npcRole, npcVoice, voicePool } from '../voices'
import deScript from '../../../audio/de/npc/script.json'
import frScript from '../../../audio/fr/npc/script.json'

type Line = { text: string; voice?: string; id?: string; language?: string }
const ID = /^[A-Za-z0-9]{20}$/

// ---------- Falas dirigidas já baixadas (audio/<lang>/npc/script.json, D-90)
// Clipe com sha256 já foi gerado e está no repo. A página acha pelo texto que mostra (`de`).
export type Clip = { id: string; key?: string; npc: string; sit: string; say: string; de: string; pt: string; file: string; sha256?: string }
const SCRIPTS: Record<string, { clips: Clip[] }> = { de: deScript as { clips: Clip[] }, fr: frScript as { clips: Clip[] } }
const norm = (t: string) => t.normalize('NFC').replace(/\s+/g, ' ').trim()
const baked = (lang: string) => (SCRIPTS[lang]?.clips ?? []).filter(c => !!c.sha256)
export function bakedClip(lang: string, text: string): Clip | null {
  const t = norm(text)
  return baked(lang).find(c => norm(c.de) === t) ?? null
}
/** Falas prontas de um morador numa situação (greet, done, richtig, falsch, tschuess…). */
export const situationClips = (lang: string, npc: string, sit: string): Clip[] =>
  baked(lang).filter(c => c.npc === npcRole(lang, npc) && c.sit === sit)
export const clipUrl = (lang: string, c: Clip) => `/audio/${lang}/npc/${c.file}`
const TAGS = new Set(['eleven_v4', 'eleven_v3'])

let status: Promise<boolean> | null = null
export const ttsStatus = { on: false, why: '', model: '' }

/** Pergunta uma vez se o servidor tem a voz ligada. */
export function elevenOn(): Promise<boolean> {
  if (!speakHere() || typeof Audio === 'undefined') return Promise.resolve(false)
  status ||= fetch('/api/tts/status', { credentials: 'same-origin' })
    .then(r => r.ok ? r.json() : null)
    .then(j => { ttsStatus.on = !!j?.on; ttsStatus.why = j?.why || ''; ttsStatus.model = j?.model || ''; return ttsStatus.on })
    .catch(() => false)
  return status
}
if (speakHere()) void elevenOn()

/** Escolhe a voz de cada linha: id explícito, `npc:<id>[:m|f]`, ou falantes em ordem (narração, segunda voz, elenco). */
export function pickVoices(code: string, lines: Line[], narr: string, second?: string): string[] {
  const pool = voicePool(code).map(v => v.id)
  const order = [narr, second, ...pool].filter((v, i, a): v is string => !!v && a.indexOf(v) === i)
  const names: string[] = []
  return lines.map(l => {
    const v = l.voice || ''
    if (ID.test(v) && pool.includes(v)) return v
    const npc = v.match(/^npc:([^:]+)(?::([mf]))?$/)
    if (npc) return npcVoice(code, npc[1], npc[2] as 'm' | 'f' | undefined) || narr
    if (!v) return narr
    if (!names.includes(v)) names.push(v)
    return order[names.indexOf(v) % order.length] || narr
  })
}

let run = 0
let cur: HTMLAudioElement | null = null
export function stopEleven() { run++; if (cur) { cur.pause(); cur = null } }

const url = (lang: string, v: string, t: string) => `/api/tts?lang=${encodeURIComponent(lang)}&v=${encodeURIComponent(v)}&t=${encodeURIComponent(t)}`

function play(src: string, rate: number, me: number, onStart?: () => void): Promise<void> {
  return new Promise((res, rej) => {
    const a = new Audio(src)
    a.playbackRate = Math.max(0.5, Math.min(2, rate))
    cur = a
    a.onended = () => res()
    a.onerror = () => rej(new Error('audio'))
    a.play().then(() => { if (me === run) onStart?.() }).catch(rej)
    const tick = setInterval(() => { if (me !== run) { clearInterval(tick); a.pause(); res() } }, 200)
    a.addEventListener('ended', () => clearInterval(tick)); a.addEventListener('error', () => clearInterval(tick))
  })
}

/**
 * Fala pelo servidor. Devolve false (sem tocar nada) quando a voz não está ligada ou a primeira linha falha,
 * para quem chamou cair na voz de antes. Linha longa demais (acima de 400) também volta false.
 */
export async function speakEleven(lines: Line[], lang: string, rate = 1, onLine?: (id: string, i: number) => void): Promise<boolean> {
  if (!lines.length || lines.some(l => l.text.length > 400)) return false
  // A geração deste pedido é marcada antes de qualquer await: parar (ou um pedido mais novo) no meio cancela este.
  stopEleven(); const me = run
  if (!(await elevenOn())) return false
  const ch = await loadVoice(lang).catch(() => null)
  if (me !== run) return true
  const narr = ch?.narr || candidates(lang)[0]?.id
  if (!narr) return false
  const voices = pickVoices(lang, lines, narr, ch?.second)
  for (let i = 0; i < lines.length; i++) {
    if (me !== run) return true
    const l = lines[i], code = l.language && l.language.length === 2 ? l.language : lang
    const clip = bakedClip(code, l.text)
    const npc = l.voice?.match(/^npc:([^:]+)/)?.[1]
    // Fala do morador montada na hora: ganha o humor dele como tag do v4 (o texto na tela continua limpo).
    const mood = npc && TAGS.has(ttsStatus.model) ? npcMood(code, npc) : ''
    const src = clip ? clipUrl(code, clip) : url(code, voices[i], (mood ? `${mood} ` : '') + l.text.trim())
    try { await play(src, rate, me, () => onLine?.(l.id || String(i), i)) }
    catch { if (i === 0) return false; return true }
  }
  return true
}

/** Toca uma fala pronta do morador para a situação (acerto, erro, despedida…). false se não houver. */
export async function speakSituation(lang: string, npc: string, sit: string): Promise<boolean> {
  const all = situationClips(lang, npc, sit)
  if (!all.length || !speakHere()) return false
  const c = all[Math.floor(Math.random() * all.length)]
  stopEleven(); const me = run
  try { await play(clipUrl(lang, c), 1, me); return true } catch { return false }
}

/** Fala de quest pela chave estável (ex.: piloto-mapa/banca/B1). Sem gravação pronta, cai no speak com a voz do NPC. */
export const lineClip = (lang: string, key: string): Clip | null => baked(lang).find(c => c.key === key) ?? null
