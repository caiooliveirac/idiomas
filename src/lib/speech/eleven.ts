// Voz ElevenLabs servida pelo site (D-90). Só no idiomas.mnrs.com.br: o Artifact não alcança o servidor
// e segue com a voz do Claude. O servidor guarda cada frase gerada; tocar de novo não gasta crédito.
import { speakHere } from '../corpus/client'
import { candidates, loadVoice, npcVoice, voicePool } from '../voices'

type Line = { text: string; voice?: string; id?: string; language?: string }
const ID = /^[A-Za-z0-9]{20}$/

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

function play(src: string, rate: number, me: number): Promise<void> {
  return new Promise((res, rej) => {
    const a = new Audio(src)
    a.playbackRate = Math.max(0.5, Math.min(2, rate))
    cur = a
    a.onended = () => res()
    a.onerror = () => rej(new Error('audio'))
    a.play().catch(rej)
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
    onLine?.(lines[i].id || String(i), i)
    try { await play(url(lines[i].language && lines[i].language!.length === 2 ? lines[i].language! : lang, voices[i], lines[i].text.trim()), rate, me) }
    catch { if (i === 0) return false; return true }
  }
  return true
}
