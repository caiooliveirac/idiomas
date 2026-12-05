// Fim de leitura compartilhado pela aba Ler e pela mesa de leitura do mundo (W23): mesmo léxico, cards, texto salvo e
// eventos, para que a evidência seja a mesma nos dois lugares (como reviewCore e listenCore).
import { L, saveCur, saveText, saveLex, saveProf, day, saveDay, addCards, bump, type Reading } from '../state'
import { markRestKnown, link, encounterItems } from '../lib/lexicon'
import { tokenize, norm, sentences, today } from '../lib/text'
import { logEvent, encounterEvent } from '../lib/events'
import type { Gloss } from './WordSheet'
import { isNew } from '../lib/fsrs'

/** Tamanho do texto gerado por nível. */
export const LENS = { A0: 120, A1: 180, A2: 260, B1: 380, B2: 500 } as Record<string, number>

/** Conselho de cobertura para o gerador, pela média dos últimos textos. */
export function covAdvice(code: string) {
  const t = L(code).texts.slice(-3)
  if (!t.length) return 'No measurement yet: aim at a solid text for this level.'
  const a = t.reduce((s, x) => s + x.coverage, 0) / t.length
  const p = (a * 100).toFixed(1)
  return a < 0.96 ? `Average coverage of last texts was ${p}%: too hard. Make it clearly easier (shorter sentences, more frequent words).`
    : a > 0.99 ? `Average coverage was ${p}%: slightly too easy. Add a few harder words and longer sentences.` : `Average coverage was ${p}%: keep this level.`
}
export const learning = (code: string) => L(code).cards.filter(c => !isNew(c)).sort((a, b) => (a.S || 0) - (b.S || 0)).slice(0, 12).map(c => c.lemma)
export const topGaps = (code: string, n = 3) => Object.entries(L(code).prof.gaps).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0])

/** Abre o texto gerado pela IA como leitura atual (mesmo formato da aba Ler). */
export function openGenerated(code: string, theme: string, j: any): boolean {
  if (!j || !Array.isArray(j.paragraphs) || !j.paragraphs.length) return false
  const d = L(code)
  d.cur = { id: 't' + Date.now(), theme, title: j.title || 'Texto', paragraphs: j.paragraphs.map(String), paragraphs_pt: j.paragraphs_pt, paragraphs_translit: j.paragraphs_translit, glossary: j.glossary || [], questions: j.questions || [], summary: j.summary || '', folge: theme === 'serie' ? d.prof.series.folge + 1 : null, started: Date.now() }
  d.marked = new Set(); saveCur(); bump()
  return true
}

type G = Gloss & { lemma?: string; gloss?: string; pt?: string; translit?: string }

/** Palavras (tokens) do texto, na ordem. */
export const readingWords = (c: Reading, code: string) => c.paragraphs.flatMap(p => sentences(p, code)).flatMap(s => tokenize(s, code)).filter(t => t.word).map(t => t.t)

/** Cobertura pelo que foi marcado como desconhecido. */
export function readingCoverage(c: Reading, code: string, marked: Set<string>): number {
  const all = readingWords(c, code)
  return all.length ? 1 - all.filter(w => marked.has(norm(w))).length / all.length : 1
}

/**
 * Fecha a leitura: o resto vira conhecido, as marcadas viram cards (com glosa do texto ou da IA), grava o texto,
 * o dia e os eventos read_done e de encontro. Devolve cobertura, cards criados e palavras.
 */
export async function finishReading(code: string, opts: { aiGloss?: (items: { w: string; s: string }[]) => Promise<G[] | null>; where?: string } = {}): Promise<{ cov: number; cards: number; words: number } | null> {
  const d = L(code), c = d.cur
  if (!c) return null
  const all = readingWords(c, code)
  const words = all.length
  const cov = readingCoverage(c, code, d.marked)
  const glossFor = (w: string): G | undefined => { const k = norm(w); return c.glossary.find(g => norm(g.w) === k) as G | undefined }
  markRestKnown(d, all, d.marked)
  c.glossary.forEach(g => link(d, g.w, g.lemma, { g: g.pt }))
  const sents = c.paragraphs.flatMap(p => sentences(p, code))
  const have = new Set(d.cards.map(x => x.word))
  const items = [...d.marked].filter(m => !have.has(m)).map(m => {
    const s = sents.find(x => tokenize(x, code).some(t => norm(t.t) === m)) || ''
    const form = tokenize(s, code).find(t => norm(t.t) === m)?.t || m
    return { m, form, s, g: glossFor(form) }
  })
  const miss = items.filter(i => !i.g)
  if (miss.length && opts.aiGloss) {
    const got = await opts.aiGloss(miss.map(i => ({ w: i.form, s: i.s })))
    ;(got || []).forEach(x => { const it = miss.find(i => norm(i.form) === norm(x.w)); if (it) it.g = x })
  }
  items.forEach(i => i.g?.lemma && link(d, i.form, i.g.lemma, { g: i.g.pt }))
  const n = addCards(items.map(i => ({ word: i.m, lemma: i.g?.lemma || i.form, front: i.s ? i.s.replace(i.form, `**${i.form}**`) : `**${i.form}**`, de: i.g?.gloss || '', pt: i.g?.pt || '', translit: i.g?.translit })), c.theme, c.title)
  saveText({ id: c.id, date: today(), title: c.title, theme: c.theme, folge: c.folge || null, words, unknown: [...d.marked], coverage: +cov.toFixed(4), ...(c.source ? { url: c.source.url, source: c.source.name } : {}) })
  if (c.theme === 'serie' && c.summary) { d.prof.series = { ...d.prof.series, folge: c.folge || d.prof.series.folge + 1, summary: c.summary }; saveProf() }
  const dd = day(); dd.readings++; dd.words += words; saveDay(); saveLex()
  const enc = encounterEvent(encounterItems(d, all), { item: c.id, modality: 'read', src: 'ler' }); if (enc) logEvent(enc, code)
  logEvent({ kind: 'read_done', modality: 'read', result: 'done', item: c.id, n: words, src: 'ler', meta: { coverage: +cov.toFixed(4), unknown: d.marked.size, cards: n, theme: c.theme, real: !!c.source, ...(opts.where ? { where: opts.where } : {}) } }, code)
  d.cur = null; d.marked = new Set(); saveCur(); bump()
  return { cov, cards: n, words }
}

/** Marca ou desmarca uma palavra como desconhecida (mesmo evento da aba Ler). */
export function toggleMark(code: string, w: string, where?: string): boolean {
  const d = L(code), k = norm(w)
  if (!k) return false
  if (d.marked.has(k)) d.marked.delete(k); else d.marked.add(k)
  logEvent({ kind: 'mark_word', modality: 'read', result: 'done', item: k, src: 'ler', meta: { on: d.marked.has(k), text: d.cur?.id || '', ...(where ? { where } : {}) } }, code)
  saveCur(); bump()
  return d.marked.has(k)
}
