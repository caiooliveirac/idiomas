// Eventos do W11 no formato do log do W01 (LearningEvent/EventInput), sem depender do módulo ainda:
// o tipo abaixo é um subconjunto estrutural de EventInput. Quando events.ts chegar ao main, basta
// `setSpeechSink(logEvent)` (um ponto só); até lá os eventos ficam numa fila em memória (até 200) e
// são entregues quando o sink for ligado.
//
// Por tentativa: 1 evento da atividade (dictation | shadowing | listen) e 1 `encounter` por palavra distinta
// da frase-alvo (adendo do Meta, I-88): a palavra foi encontrada nesta modalidade, com resultado ok/fail
// conforme apareceu ou não na transcrição. ja/zh/th usam a segmentação por palavra do Intl.Segmenter para o
// item, mesmo comparando por caractere.
import { tokenize } from '../text'
import { normalizeFor, type Report } from './compare'
import type { Mod } from './cycle'

export type SpeechKind = 'dictation' | 'shadowing' | 'listen' | 'encounter'
export interface SpeechEvent {
  kind: SpeechKind
  modality: 'listen' | 'speak' | 'write'
  result: 'ok' | 'fail' | 'partial' | 'done'
  item?: string
  ms?: number
  n?: number
  src: string
  meta?: Record<string, string | number | boolean>
}

const MOD_EVENT: Record<Mod, { kind: SpeechKind; modality: SpeechEvent['modality'] }> = {
  ouvir: { kind: 'listen', modality: 'listen' },
  digitar: { kind: 'dictation', modality: 'write' },
  falar: { kind: 'shadowing', modality: 'speak' },
}
const pct = (p: number): SpeechEvent['result'] => (p >= 0.9 ? 'ok' : p >= 0.5 ? 'partial' : 'fail')

/** Palavras distintas da frase, na mesma normalização da comparação (árabe sem harakat etc.), na ordem em que aparecem. */
export function sentenceWords(t: string, code: string): string[] {
  const seen = new Set<string>()
  return tokenize(t, code).filter(x => x.word).map(x => normalizeFor(x.t, code).replace(/\s+/g, '')).filter(w => w && !seen.has(w) && seen.add(w))
}

/**
 * Eventos de uma tentativa. `score` é 0–1 (cobertura ou autoavaliação). `report` (quando há transcrição)
 * decide o resultado de cada encontro: palavra que não apareceu (nem parecida) = fail.
 */
export function speechEvents(target: string, code: string, mod: Mod, score: number, opts: { report?: Report; ms?: number; self?: number; src?: string; stage?: string } = {}): SpeechEvent[] {
  const src = opts.src || 'treino', base = MOD_EVENT[mod]
  const words = sentenceWords(target, code)
  const meta: SpeechEvent['meta'] = { w11: 1 }
  if (opts.report) { meta.err = opts.report.errorRate; meta.unit = opts.report.unit; if (opts.report.pace?.ratio) meta.pace = opts.report.pace.ratio }
  if (opts.self != null) meta.self = opts.self
  if (opts.stage) meta.stage = opts.stage
  meta.asr = !!opts.report && mod === 'falar'
  const out: SpeechEvent[] = [{ ...base, result: pct(score), item: 'frase:' + target.slice(0, 80), ms: opts.ms ? Math.round(opts.ms) : undefined, n: words.length, src, meta }]
  // Palavras que faltaram: compara pela forma normalizada do relatório (mesma normalização do compare).
  const missed = new Set<string>()
  if (opts.report && opts.report.unit === 'word') opts.report.ops.forEach(o => { if ((o.op === 'miss' || o.op === 'sub') && o.ref) missed.add(o.ref) })
  const charMissed = opts.report && opts.report.unit === 'char' ? new Set(opts.report.missing) : null
  for (const w of words) {
    const fail = missed.has(w) || (charMissed ? [...w].some(c => charMissed.has(c)) : false)
    out.push({ kind: 'encounter', modality: base.modality, item: w, result: opts.report ? (fail ? 'fail' : 'ok') : 'done', src, meta: { via: base.kind } })
  }
  return out
}

type Sink = (e: SpeechEvent, lang: string) => unknown
let sink: Sink | null = null
const queue: { e: SpeechEvent; lang: string }[] = []
export function setSpeechSink(f: Sink | null) { sink = f; if (f) queue.splice(0).forEach(q => f(q.e, q.lang)) }
export function emitSpeech(events: SpeechEvent[], lang: string) {
  for (const e of events) { if (sink) sink(e, lang); else { queue.push({ e, lang }); if (queue.length > 200) queue.shift() } }
}
export const pendingSpeech = () => queue.length
