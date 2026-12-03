// I-88 (Meta): o EncounterLog melhora a previsão do FSRS? Teste fora do agendador, só com o log do W01.
// Hipótese: ver a palavra lendo ou ouvindo entre duas revisões é uma revisão parcial. Modelo: o "último
// contato" efetivo avança uma fração w do caminho entre a revisão anterior e o último encontro;
// w = 0 é o FSRS puro, w = 1 trata o encontro como revisão completa.
// Avaliação temporal: escolhe w nas primeiras 75% das revisões (por tempo) e mede log loss nas últimas 25%.
// Não muda o agendamento (isso é do W02, e o schema do ReviewLog não muda: D-32).
import type { LearningEvent } from '../events'

const DAY = 864e5
/** Curva de esquecimento do FSRS-5 (potência, decay −0,5). Local para o teste não depender da versão do agendador. */
export const curve = (t: number, s: number) => Math.pow(1 + (19 / 81) * t / s, -0.5)
export const WS = [0, 0.1, 0.25, 0.5, 0.75, 1]
export const MIN_REVIEWS = 200, MIN_WITH_ENC = 30

export interface EncRow { t: number; y: 0 | 1; S: number; elapsed: number; gap: number | null }  // gap: dias entre o último encontro e a revisão

/** Junta revisões de cards em revisão com os encontros das formas do card entre a revisão anterior e esta. */
export function encounterRows(events: LearningEvent[], forms: Map<string, string[]>): EncRow[] {
  const enc = new Map<string, number[]>()
  for (const e of events) if (e.kind === 'encounter') for (const f of e.items || []) { const a = enc.get(f); if (a) a.push(e.t); else enc.set(f, [e.t]) }
  const rows: EncRow[] = []
  for (const e of events) {
    const rv = e.rv
    if (e.kind !== 'review' || !rv || rv.state !== 2 || rv.last == null || !rv.before?.S || rv.elapsed <= 0 || !e.grade || !e.item) continue
    let lastEnc = -Infinity
    for (const f of forms.get(e.item) || []) for (const t of enc.get(f) || []) if (t > rv.last && t < e.t && t > lastEnc) lastEnc = t
    rows.push({ t: e.t, y: e.grade > 1 ? 1 : 0, S: rv.before.S, elapsed: rv.elapsed, gap: Number.isFinite(lastEnc) ? (e.t - lastEnc) / DAY : null })
  }
  return rows.sort((a, b) => a.t - b.t)
}

export const predict = (r: EncRow, w: number) => {
  const el = r.gap == null ? r.elapsed : r.elapsed - w * (r.elapsed - r.gap)
  return curve(Math.max(0, el), r.S)
}
export function logLoss(rows: EncRow[], w: number) {
  if (!rows.length) return NaN
  return -rows.reduce((s, r) => { const p = Math.min(1 - 1e-4, Math.max(1e-4, predict(r, w))); return s + (r.y ? Math.log(p) : Math.log(1 - p)) }, 0) / rows.length
}

export interface EncEval { n: number; withEnc: number; enough: boolean; w: number | null; base: number; best: number; gain: number; z: number; verdict: string }
export function evalEncounter(rows: EncRow[]): EncEval {
  const withEnc = rows.filter(r => r.gap != null).length
  const enough = rows.length >= MIN_REVIEWS && withEnc >= MIN_WITH_ENC
  if (!enough) return { n: rows.length, withEnc, enough, w: null, base: NaN, best: NaN, gain: NaN, z: NaN, verdict: `Ainda faltam dados: ${rows.length}/${MIN_REVIEWS} revisões e ${withEnc}/${MIN_WITH_ENC} com encontro antes.` }
  const cut = Math.floor(rows.length * 0.75), tr = rows.slice(0, cut), te = rows.slice(cut)
  const w = WS.reduce((b, x) => (logLoss(tr, x) < logLoss(tr, b) - 1e-9 ? x : b), 0)
  const base = logLoss(te, 0), best = logLoss(te, w), gain = base - best
  // teste pareado por revisão: diferença de perda entre o FSRS puro e o ajustado; ganho só conta com z > 2
  const ll = (r: EncRow, x: number) => { const p = Math.min(1 - 1e-4, Math.max(1e-4, predict(r, x))); return -(r.y ? Math.log(p) : Math.log(1 - p)) }
  const dif = te.map(r => ll(r, 0) - ll(r, w)), m = dif.reduce((a, b) => a + b, 0) / dif.length
  const sd = Math.sqrt(dif.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, dif.length - 1)), z = sd ? m / (sd / Math.sqrt(dif.length)) : 0
  const verdict = w === 0 ? 'Os encontros não melhoraram a previsão no treino: o FSRS puro fica.'
    : z > 2 ? `Contar o encontro como ${Math.round(w * 100)}% de uma revisão melhorou a previsão no teste (log loss ${base.toFixed(3)} → ${best.toFixed(3)}). Sinal para o W02 testar no agendamento.`
      : `O ajuste escolhido no treino (w = ${w}) não se sustentou no teste (${base.toFixed(3)} → ${best.toFixed(3)}): sem evidência de ganho.`
  return { n: rows.length, withEnc, enough, w, base, best, gain, z, verdict }
}
