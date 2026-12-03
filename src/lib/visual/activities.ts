// Atividades sobre cenas: lógica pura (rodadas, checagem de resposta, pontuação do "Lembrar").
import type { LangPack, Scene } from './types'

/** Gerador determinístico (mulberry32) para rodadas reproduzíveis nos testes. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
export function shuffle<T>(xs: T[], r: () => number): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

const ARTICLES: Record<string, RegExp> = {
  de: /^(der|die|das|den|dem|des|ein|eine|einen)\s+/i, en: /^(the|a|an)\s+/i, fr: /^(?:(?:les|le|la|un|une|des)\s+|l['’]\s*)/i,
  es: /^(el|la|los|las|un|una)\s+/i,
  // fr/it: o elidido (l', un') cola na palavra; os outros exigem espaço (antes, "les" virava "le" + "s tomates" e "insalata" perdia o "i")
  it: /^(?:(?:il|lo|la|i|gli|le|un|uno|una)\s+|(?:l|un)['’]\s*)/i, nl: /^(de|het|een)\s+/i,
  pt: /^(o|a|os|as|um|uma)\s+/i, sv: /^(en|ett)\s+/i, da: /^(en|et)\s+/i, no: /^(en|ei|et)\s+/i, el: /^(ο|η|το|οι|τα)\s+/i,
}
/** Normaliza para comparar respostas: minúsculas, sem pontuação; no árabe e no hebraico tira sinais vocálicos e o artigo ال. */
export function normAnswer(s: string, lang: string): string {
  let t = String(s || '').normalize('NFC').toLocaleLowerCase(lang).trim()
  if (lang === 'ar') t = t.replace(/[ً-ْٰـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/(^|\s)ال/g, '$1')
  if (lang === 'he') t = t.replace(/[֑-ׇ]/g, '')
  return t.replace(/[\s\p{P}\p{S}]+/gu, ' ').trim()
}
export const stripArticle = (s: string, lang: string) => (ARTICLES[lang] ? s.replace(ARTICLES[lang], '') : s)

export type Verdict = 'certo' | 'artigo' | 'quase' | 'errado'
/**
 * Checa uma resposta de "Nomear". Aceita a forma com ou sem artigo, a leitura em kana (japonês) e
 * transliteração; artigo errado vira "artigo" (o gênero é o erro mais comum em alemão); 1 letra de diferença vira "quase".
 */
export function checkName(given: string, item: LangPack['items'][string], lang: string): Verdict {
  const g = normAnswer(given, lang)
  if (!g) return 'errado'
  const full = normAnswer(item.w, lang), lemma = normAnswer(item.lemma, lang)
  const ok = new Set([full, lemma, normAnswer(stripArticle(item.w, lang), lang)])
  if (item.reading) ok.add(normAnswer(item.reading, lang))
  if (item.translit) ok.add(normAnswer(item.translit, lang)).add(normAnswer(item.translit.normalize('NFD').replace(/[̀-ͯ]/g, ''), lang))
  if (ok.has(g)) return 'certo'
  const bare = normAnswer(stripArticle(given.trim(), lang), lang)
  // fr/it: "l'addition" é o artigo definido certo de "une addition" (a elisão esconde o gênero, não é erro)
  if ((lang === 'fr' || lang === 'it') && /^l['’]/i.test(given.trim()) && ok.has(bare) && /^[aeiouhàâéèêîôûœ]/i.test(bare)) return 'certo'
  if (ARTICLES[lang] && bare !== g && ok.has(bare)) return 'artigo'
  for (const o of ok) if (o && lev(o, g) <= (o.length > 5 ? 1 : 0)) return 'quase'
  for (const o of ok) if (o && bare && lev(o, bare) <= (o.length > 5 ? 1 : 0)) return 'quase'
  return 'errado'
}
export function lev(a: string, b: string): number {
  const A = [...a], B = [...b]
  if (Math.abs(A.length - B.length) > 2) return 3
  let prev = Array.from({ length: B.length + 1 }, (_, j) => j)
  for (let i = 1; i <= A.length; i++) {
    const cur = [i]
    for (let j = 1; j <= B.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[B.length]
}

/** "Lembrar": quais objetos o aluno mencionou na descrição feita de memória. Procura o lema (sem artigo) e as formas extras
 *  do pacote (plurais irregulares, nome curto) como prefixo de palavra normalizado. */
export function recallScore(text: string, s: Scene, p: LangPack): { hit: string[]; miss: string[] } {
  const lang = p.lang, t = ' ' + normAnswer(text, lang) + ' '
  const hit: string[] = [], miss: string[] = []
  for (const o of s.objects) {
    const it = p.items[o.k]; if (!it) continue
    const forms = [it.lemma, stripArticle(it.w, lang), it.reading || '', ...(it.forms || [])].map(f => normAnswer(f, lang)).filter(f => f.length >= 1)
    // línguas com espaço: exige início de palavra (evita "Uhr" dentro de "Fuhre") e aceita sufixo (Tasse → Tassen);
    // árabe/hebraico aceitam prefixos clíticos (و, ب, ل…); ja/zh/th: substring simples
    const spaced = !['ja', 'zh', 'th'].includes(lang)
    const pre = lang === 'ar' ? '(?:[وفبلك])?' : lang === 'he' ? '(?:[ובלכמהש])?' : ''
    const found = forms.some(f => spaced ? new RegExp('(^|\\s)' + pre + f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(t.slice(1)) : t.includes(f))
    ;(found ? hit : miss).push(o.k)
  }
  return { hit, miss }
}

export type Round =
  | { kind: 'tap'; prompt: string; say: string; a: string }                 // ouvir e tocar / instrução
  | { kind: 'name'; a: string }                                             // nomear o objeto destacado
  | { kind: 'where'; a: string; b: string; options: string[]; correct: number } // escolher a frase da relação

export function listenRounds(s: Scene, p: LangPack, seed: number): Round[] {
  return shuffle(s.objects.filter(o => p.items[o.k]), rng(seed)).map(o => ({ kind: 'tap' as const, prompt: p.items[o.k].w, say: p.items[o.k].w, a: o.k }))
}
export function instructionRounds(s: Scene, p: LangPack, seed: number): Round[] {
  const all = [...p.ins, ...p.act, ...p.rel.map((t, i) => ({ t, a: s.relations[i].a }))]
  return shuffle(all, rng(seed)).map(x => ({ kind: 'tap' as const, prompt: x.t, say: x.t, a: x.a }))
}
export function nameRounds(s: Scene, p: LangPack, seed: number): Round[] {
  return shuffle(s.objects.filter(o => p.items[o.k]), rng(seed)).map(o => ({ kind: 'name' as const, a: o.k }))
}
/** Onde está: duas regiões destacadas; a frase certa e até duas de outras relações (sem repetir o mesmo par). */
export function whereRounds(s: Scene, p: LangPack, seed: number): Round[] {
  const r = rng(seed)
  return shuffle(s.relations.map((rel, i) => ({ rel, i })), r).map(({ rel, i }) => {
    const others = shuffle(s.relations.map((_, j) => j).filter(j => j !== i && !(s.relations[j].a === rel.a && s.relations[j].b === rel.b)), r).slice(0, 2)
    const opts = shuffle([i, ...others], r)
    return { kind: 'where' as const, a: rel.a, b: rel.b, options: opts.map(j => p.rel[j]), correct: opts.indexOf(i) }
  })
}

// ---------- Pares: figura ↔ palavra ----------
/**
 * Etapas de até `size` pares, como o modo Images do LangTrainer (`ImagesModule.nextStageStart`, Apache-2.0):
 * a etapa seguinte repete 1–2 pares da anterior, o que força recuperar de novo o que acabou de ser casado,
 * e a última etapa termina exatamente no fim da lista.
 */
export function pairStages<T>(items: T[], seed: number, size = 6): T[][] {
  const r = rng(seed), xs = shuffle(items, r), out: T[][] = []
  if (!xs.length) return out
  const n = Math.min(size, xs.length), maxStart = xs.length - n
  let start = 0
  for (;;) {
    out.push(xs.slice(start, start + n))
    if (start + n >= xs.length) break
    const repeat = 1 + Math.floor(r() * Math.min(2, n))
    start = Math.min(start + Math.max(1, n - repeat), maxStart)
  }
  return out
}
export interface PairState { done: Record<string, 'ok' | 'shown'>; miss: Record<string, number> }
export type PairVerdict = 'ok' | 'wrong' | 'shown'
/**
 * Uma tentativa de casar a palavra `word` com a figura `pic` (ambas identificadas pelo id do item).
 * Errou → conta 1 erro para a palavra; no 2º erro a resposta é mostrada (D-35: resposta só depois de tentar).
 */
export function pairTry(st: PairState, word: string, pic: string): { st: PairState; v: PairVerdict } {
  if (st.done[word] || st.done[pic]) return { st, v: 'wrong' }
  if (word === pic) return { st: { ...st, done: { ...st.done, [word]: 'ok' } }, v: 'ok' }
  const m = (st.miss[word] || 0) + 1
  const next: PairState = { done: st.done, miss: { ...st.miss, [word]: m } }
  if (m >= 2) return { st: { ...next, done: { ...st.done, [word]: 'shown' } }, v: 'shown' }
  return { st: next, v: 'wrong' }
}
/** Na mistura de cenas, a mesma palavra com duas figuras (Fenster na cozinha e no aeroporto) seria ambígua: fica a primeira. */
export function uniqueByWord<T extends { w: string }>(xs: T[]): T[] {
  const seen = new Set<string>()
  return xs.filter(x => { const k = x.w.toLocaleLowerCase(); if (seen.has(k)) return false; seen.add(k); return true })
}
