// Diálogo tolerante a erro: o aluno faz um dos lados de um diálogo curto, digitando cada fala a partir do sentido em
// português. Porte do DialogModule do LangTrainer [INSPIRADO EM: LangTrainer, github.com/raydac/langtrainer, Apache-2.0]:
// - aceita poucos erros de digitação: 0 até 4 letras, depois 1 a cada 10 letras, no máximo 4 (DialogPhraseInputSupport);
// - ignora maiúsculas, pontuação e hífens dentro da palavra; o histórico sempre mostra a fala canônica;
// - "dica" mostra a próxima letra esperada a partir do que já está certo (zona de dica do LangTrainer), só depois
//   da 1ª tentativa (D-35); a resposta inteira só depois de 2 tentativas ou pedido.
// Falas aceitam versões alternativas, como as "Alternative versions" do LibreLingo (AGPL, só inspiração).
// Prática extra: gera eventos drill e não reagenda card nenhum.
import { graphemes, levenshtein, normalize } from './answer'

export interface DLine { who: 'a' | 'b'; t: string; pt: string; alts?: string[] }
export interface Dialogue { id: string; lang: string; title: string; lines: DLine[]; src: 'claude' | 'cards' }

/** Forma comparável: tolerante a acento e caixa, sem pontuação nem separadores dentro da palavra. */
const comparable = (s: string, lang: string) => normalize(s, lang, true).replace(/[\s\-‐‑'’]/g, '')

export function allowedTypos(expected: string, lang: string): number {
  const n = graphemes(comparable(expected, lang), lang).length
  if (n <= 4) return 0
  return Math.min(4, Math.max(1, Math.floor(n / 10)))
}

export interface LineCheck { verdict: 'ok' | 'near' | 'wrong'; expected: string; typos: number; allowed: number }

/** Julga uma fala inteira contra a canônica e as alternativas. near = aceita, com erros de digitação a corrigir. */
export function checkLine(typed: string, line: Pick<DLine, 't' | 'alts'>, lang: string): LineCheck {
  const opts = [line.t, ...(line.alts || [])].filter(Boolean)
  const a = comparable(typed, lang)
  let best: LineCheck = { verdict: 'wrong', expected: line.t, typos: Infinity, allowed: allowedTypos(line.t, lang) }
  if (!a) return { ...best, typos: graphemes(comparable(line.t, lang), lang).length }
  for (const e of opts) {
    const d = levenshtein(a, comparable(e, lang)), allowed = allowedTypos(e, lang)
    if (d < best.typos) best = { verdict: d === 0 ? 'ok' : d <= allowed ? 'near' : 'wrong', expected: e, typos: d, allowed }
  }
  return best
}

/** Quantas letras do começo já estão certas e qual é a próxima esperada (null se completo). */
export function nextHint(typed: string, expected: string, lang: string): { right: number; next: string | null } {
  const A = graphemes(comparable(typed, lang), lang), raw = graphemes(expected, lang)
  // percorre a fala canônica pulando o que não conta (espaço, pontuação, hífen)
  let i = 0
  for (let j = 0; j < raw.length; j++) {
    const g = comparable(raw[j], lang)
    if (!g) continue
    if (i >= A.length || A[i] !== g) return { right: i, next: raw[j] }
    i++
  }
  return { right: i, next: null }
}

export interface DState { pos: number; tries: number; firstTry: number; near: number; shown: number; log: { n: number; typed: string; v: LineCheck['verdict'] }[] }
export const newDState = (d: Dialogue, side: 'a' | 'b'): DState => ({ pos: skipTo(d, side, 0), tries: 0, firstTry: 0, near: 0, shown: 0, log: [] })

/** Próxima fala do aluno a partir de `from` (as do outro lado só aparecem, com áudio). */
export function skipTo(d: Dialogue, side: 'a' | 'b', from: number): number {
  let i = from
  while (i < d.lines.length && d.lines[i].who !== side) i++
  return i
}
export const finishedD = (d: Dialogue, s: DState) => s.pos >= d.lines.length

/**
 * Uma tentativa na fala atual. Aceita (ok/near): avança. Errada: conta a tentativa; na 2ª errada a resposta é
 * mostrada e a fala avança sem crédito de primeira tentativa (D-35). `reveal` = pedido explícito da resposta.
 */
export function submitLine(d: Dialogue, side: 'a' | 'b', s: DState, typed: string, reveal = false): { s: DState; check: LineCheck; advanced: boolean; reveal: boolean } {
  const line = d.lines[s.pos]
  const check = reveal ? { verdict: 'wrong' as const, expected: line.t, typos: 0, allowed: 0 } : checkLine(typed, line, d.lang)
  const log = [...s.log, { n: s.pos, typed: reveal ? '' : typed, v: check.verdict }]
  if (check.verdict !== 'wrong') {
    const first = s.tries === 0
    return { s: { ...s, log, pos: skipTo(d, side, s.pos + 1), tries: 0, firstTry: s.firstTry + (first ? 1 : 0), near: s.near + (check.verdict === 'near' ? 1 : 0) }, check, advanced: true, reveal: false }
  }
  if (reveal || s.tries >= 1) return { s: { ...s, log, pos: skipTo(d, side, s.pos + 1), tries: 0, shown: s.shown + 1 }, check, advanced: true, reveal: true }
  return { s: { ...s, log, tries: s.tries + 1 }, check, advanced: false, reveal: false }
}

/** Valida o JSON do Claude (D-02: ele só propõe). Recusa falas sem texto ou sem sentido em português e lados que não alternam. */
export function parseDialogue(j: any, lang: string, id: string): Dialogue | null {
  const lines: DLine[] = (Array.isArray(j?.lines) ? j.lines : []).map((x: any) => ({
    who: x?.who === 'a' || x?.who === 'A' ? 'a' : 'b', t: String(x?.t || '').trim().slice(0, 200), pt: String(x?.pt || '').trim().slice(0, 240),
    alts: Array.isArray(x?.alts) ? x.alts.map((a: any) => String(a || '').trim()).filter(Boolean).slice(0, 3) : undefined,
  })).filter((x: DLine) => x.t && x.pt).slice(0, 12)
  if (lines.length < 4 || !lines.some(l => l.who === 'b') || !lines.some(l => l.who === 'a')) return null
  return { id, lang, title: String(j?.title || '').trim().slice(0, 80) || 'Diálogo', lines, src: 'claude' }
}

/** Sem o Claude: frases mineradas com tradução viram falas de um lado só (o outro lado fica vazio). */
export function dialogueFromCards(cards: { id: string; front?: string; ctx?: { tr?: string; prev?: string } }[], lang: string, n = 6): Dialogue | null {
  const ok = cards.filter(c => c.front && c.ctx?.tr).slice(0, n)
  if (ok.length < 3) return null
  const lines: DLine[] = ok.map(c => ({ who: 'b', t: c.front!.replace(/\*\*/g, ''), pt: c.ctx!.tr! }))
  return { id: 'cards-' + ok.map(c => c.id).join('').slice(0, 24), lang, title: 'Frases mineradas', lines, src: 'cards' }
}
