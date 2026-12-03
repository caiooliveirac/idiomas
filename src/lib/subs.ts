// Legendas e transcrições: .srt, .vtt, transcrição colada do YouTube ("0:03" + texto) ou texto puro.
// Saída: falas (cues) com início e fim em segundos, já juntadas em frases para estudar frase a frase.
import { sentences } from './text'

/** a e b em segundos; -1 quando não há tempo (texto puro, ditado ao vivo). NaN não sobrevive ao JSON do banco. */
export interface Cue { a: number; b: number; t: string }
export const hasTime = (c?: Cue) => !!c && typeof c.a === 'number' && c.a >= 0

const ts = (s: string) => {
  const m = s.trim().replace(',', '.').match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/)
  return m ? (+(m[1] || 0)) * 3600 + +m[2] * 60 + +m[3] : NaN
}
const clean = (s: string) => s.replace(/<[^>]+>/g, '').replace(/\{\\[^}]*\}/g, '').replace(/^\s*-\s*/, '').replace(/\s+/g, ' ').trim()
const isNoise = (t: string) => !t || /^[[(♪♫].*[\])♪♫]$/.test(t)

/** .srt / .vtt: blocos com "00:00:01,000 --> 00:00:03,500". */
function parseTimed(raw: string): Cue[] {
  const out: Cue[] = []
  for (const block of raw.replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = block.split('\n'), i = lines.findIndex(l => l.includes('-->'))
    if (i < 0) continue
    const [x, y] = lines[i].split('-->'), a = ts(x), b = ts(y.trim().split(/\s+/)[0])
    const t = clean(lines.slice(i + 1).join(' '))
    if (!isNaN(a) && !isNoise(t)) out.push({ a, b: isNaN(b) ? a + 2 : b, t })
  }
  // legendas automáticas do YouTube repetem a linha anterior: tira o prefixo repetido
  for (let k = 1; k < out.length; k++) if (out[k].t.startsWith(out[k - 1].t) && out[k].t !== out[k - 1].t) out[k].t = out[k].t.slice(out[k - 1].t.length).trim()
  return out.filter((c, k) => c.t && (k === 0 || c.t !== out[k - 1].t))
}

/** Transcrição copiada do YouTube ("Mostrar transcrição"): linha de tempo e depois o texto, ou os dois na mesma linha. */
function parseStamped(raw: string): Cue[] {
  const out: Cue[] = []
  const re = /^((?:\d+:)?\d{1,2}:\d{2})(?:\s+(.*))?$/
  let cur: Cue | null = null
  for (const line of raw.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean)) {
    const m = line.match(re)
    if (m) { if (cur?.t) out.push(cur); cur = { a: ts(m[1]), b: NaN, t: clean(m[2] || '') } }
    else if (cur) cur.t = clean(cur.t + ' ' + line)
  }
  if (cur?.t) out.push(cur)
  out.forEach((c, k) => { const est = c.a + Math.max(2, c.t.split(/\s+/).length * 0.45 + 1); c.b = k + 1 < out.length ? Math.min(out[k + 1].a, est) : est })
  return out.filter(c => !isNoise(c.t))
}

const ENDS = /[.!?…。！？؟]["»”’)]?$/

/** Junta falas curtas até fechar a frase (pontuação), sem passar de ~220 caracteres nem atravessar pausas longas. */
function mergeSentences(cs: Cue[]): Cue[] {
  const out: Cue[] = []
  let acc: Cue | null = null
  for (const c of cs) {
    if (acc && (c.a - acc.b > 1.6 || acc.t.length + c.t.length > 220)) { out.push(acc); acc = null }
    acc = acc ? { a: acc.a, b: c.b, t: acc.t + ' ' + c.t } : { ...c }
    if (ENDS.test(acc.t)) { out.push(acc); acc = null }
  }
  if (acc) out.push(acc)
  return out
}

export type SubKind = 'timed' | 'stamped' | 'text'

export function parseSubs(raw: string, lang: string): { cues: Cue[]; kind: SubKind } {
  const txt = raw.trim()
  if (/-->/.test(txt)) return { cues: mergeSentences(parseTimed(txt)), kind: 'timed' }
  const lines = txt.split('\n').filter(l => l.trim())
  const stamped = lines.filter(l => /^\s*(?:\d+:)?\d{1,2}:\d{2}(\s|$)/.test(l)).length
  if (stamped >= 3 && stamped >= lines.length * 0.25) return { cues: mergeSentences(parseStamped(txt)), kind: 'stamped' }
  // texto puro: uma fala por frase, sem tempos
  const cues = txt.split(/\n\s*\n|\n/).flatMap(p => sentences(p, lang)).map(t => ({ a: -1, b: -1, t: clean(t) })).filter(c => c.t)
  return { cues, kind: 'text' }
}

/** Fala ativa no tempo t (busca binária). */
export function cueAt(cs: Cue[], t: number) {
  let lo = 0, hi = cs.length - 1, ans = -1
  while (lo <= hi) { const m = (lo + hi) >> 1; if (cs[m].a <= t + 0.05) { ans = m; lo = m + 1 } else hi = m - 1 }
  return ans
}

export const fmtT = (s: number) => !(s >= 0) ? '' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
