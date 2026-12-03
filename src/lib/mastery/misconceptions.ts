// W09 · Motor de misconceptions (I-12): junta erros do recast (gapEx), interferência por idioma (interf)
// e, quando houver eventos, o snapshot de domínio, em padrões nomeados com contagem, estado e remédio.
// Pura: recebe dados, devolve lista. Spec: docs/specs/W09-dominio-diretor.md §1.4.
import { label } from './bkt'
import type { Snapshot } from './index'
import type { MiscBrief } from '../director'
import { neighborPairs, type Lemmaish } from './neighbors'
import { LANGS } from '../languages'

export type MiscKind = 'confusao' | 'interferencia' | 'supergeneralizacao' | 'dependencia_de_pista' | 'vizinhos'
export type MiscState = 'ativa' | 'resolvendo' | 'resolvida'
export interface GapEx { cat: string; orig: string; fix: string; date: string }
export interface Misconception {
  id: string; kind: MiscKind; title: string; cat?: string; src?: string
  n: number; n14: number; last: string; state: MiscState
  examples: { orig: string; fix: string }[]; remedy: MiscBrief['remedy']; advice: string
}

const INTERF = 'Interferência de outra língua'
const DAYMS = 864e5
const age = (date: string, today: string) => Math.round((Date.parse(today + 'T12:00:00') - Date.parse(date + 'T12:00:00')) / DAYMS)
const stateOf = (last: string, today: string): MiscState => { const a = age(last, today); return a <= 14 ? 'ativa' : a <= 30 ? 'resolvendo' : 'resolvida' }
/** Fragmento curto e limpo para comparar: minúsculas, sem pontuação nas pontas; funciona em escrita sem espaços (ja, zh, th). */
const clean = (s: string) => String(s || '').trim().toLocaleLowerCase().replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, '')
const short = (s: string) => s.length > 0 && s.length <= 24 && s.split(/\s+/).length <= 3

/** Diferença mínima entre o errado e o certo: tira prefixo e sufixo comuns (por palavra se houver espaços, senão por caractere). */
export function core(orig: string, fix: string): [string, string] {
  const a = clean(orig), b = clean(fix), sp = /\s/.test(a) || /\s/.test(b)
  const A = sp ? a.split(/\s+/) : [...a], B = sp ? b.split(/\s+/) : [...b]
  let i = 0; while (i < A.length && i < B.length && A[i] === B[i]) i++
  let j = 0; while (j < A.length - i && j < B.length - i && A[A.length - 1 - j] === B[B.length - 1 - j]) j++
  const x = A.slice(i, A.length - j).join(sp ? ' ' : ''), y = B.slice(i, B.length - j).join(sp ? ' ' : '')
  // em escrita sem espaços, um caractere só costuma ser partícula (は/が): mantém; em latim/árabe, volta à palavra inteira se ficou só uma letra
  if (!sp && x.length + y.length > 0 && x.length <= 1 && y.length <= 1 && /[\p{Script=Latin}\p{Script=Arabic}\p{Script=Cyrillic}\p{Script=Greek}]/u.test(a + b)) return [a, b]
  return [x, y]
}

export function detect(gapEx: GapEx[], interf: Record<string, number> | undefined, today: string, snap?: Snapshot, now = Date.now(), cards: (Lemmaish & { last?: number })[] = []): Misconception[] {
  const out: Misconception[] = []
  const recent = gapEx.filter(e => e && e.date)

  // 1. Confusões: o mesmo par (errado ↔ certo) voltando, em qualquer direção.
  const pairs = new Map<string, GapEx[]>()
  for (const e of recent) {
    if (e.cat === INTERF) continue
    const [x, y] = core(e.orig, e.fix)
    if (!short(x) || !short(y) || x === y) continue
    const k = [x, y].sort().join(' ↔ ')
    pairs.set(k, [...(pairs.get(k) || []), e])
  }
  for (const [k, es] of pairs) if (es.length >= 2) {
    const last = es.map(e => e.date).sort().at(-1)!
    out.push({ id: 'conf:' + k, kind: 'confusao', title: k, cat: es[0].cat, n: es.length, n14: es.filter(e => age(e.date, today) <= 14).length, last, state: stateOf(last, today),
      examples: es.slice(0, 3).map(e => ({ orig: e.orig, fix: e.fix })), remedy: 'produzir', advice: `Escreva 4 frases curtas usando as duas formas (${k.replace(' ↔ ', ' e ')}) e peça recast: contrastar de propósito corrige mais rápido do que esperar o erro voltar.` })
  }

  // 2. Supergeneralização: a mesma categoria errada em 3 ou mais trechos diferentes nos últimos 14 dias.
  const byCat = new Map<string, GapEx[]>()
  for (const e of recent) if (e.cat !== INTERF && e.cat !== 'Outro' && age(e.date, today) <= 14) byCat.set(e.cat, [...(byCat.get(e.cat) || []), e])
  for (const [cat, es] of byCat) {
    const distinct = new Set(es.map(e => clean(e.fix))).size
    if (distinct < 3) continue
    const last = es.map(e => e.date).sort().at(-1)!
    out.push({ id: 'gen:' + cat, kind: 'supergeneralizacao', title: `Padrão em ${cat.toLowerCase()}`, cat, n: gapEx.filter(e => e.cat === cat).length, n14: es.length, last, state: stateOf(last, today),
      examples: es.slice(0, 3).map(e => ({ orig: e.orig, fix: e.fix })), remedy: 'produzir', advice: `Não é uma palavra, é a regra: escreva 5 frases curtas forçando ${cat.toLowerCase()} e peça recast focado nisso.` })
  }

  // 3. Interferência: por idioma de origem (interf) com exemplos datados do gapEx.
  const ie = recent.filter(e => e.cat === INTERF)
  const srcs = Object.entries(interf || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
  for (const [src, n] of srcs) {
    const last = ie.map(e => e.date).sort().at(-1) || today
    out.push({ id: 'int:' + src, kind: 'interferencia', title: `Interferência do ${src === 'pt' ? 'português' : LANGS.find(l => l.code === src)?.pt.toLowerCase() || src}`, src, n, n14: srcs.length === 1 ? ie.filter(e => age(e.date, today) <= 14).length : Math.min(n, ie.filter(e => age(e.date, today) <= 14).length), last, state: ie.length ? stateOf(last, today) : 'ativa',
      examples: ie.slice(0, 3).map(e => ({ orig: e.orig, fix: e.fix })), remedy: 'pontes', advice: 'Treino alternado das duas línguas na aba Pontes: é o remédio para a intrusão.' })
  }

  // 4. Dependência de pista (precisa do log): reconhece bem, mas não recupera sem ajuda.
  if (snap) {
    const dep = Object.values(snap.items).filter(it => label(it.lv.rec, 'rec', now) === 'domina' && label(it.lv.rcl, 'rcl', now) === 'nao_sabe')
    if (dep.length >= 3) {
      const last = new Date(Math.max(...dep.map(it => it.lv.rcl!.last))).toISOString().slice(0, 10)
      out.push({ id: 'cue', kind: 'dependencia_de_pista', title: 'Reconhece, mas não lembra sem pista', n: dep.length, n14: dep.length, last, state: stateOf(last, today),
        examples: dep.slice(0, 3).map(it => ({ orig: it.item.replace(/^w:/, ''), fix: '' })), remedy: 'cards', advice: 'Treine sem opções: digitar ou dizer a palavra antes de ver a resposta.' })
    }
  }
  // 5. Vizinhos confundíveis: formas parecidas em que as duas já tiveram lapso (evidência, não só semelhança).
  const lastOf = new Map(cards.map(c => [c.lemma, c.last || 0]))
  for (const p of neighborPairs(cards).filter(p => p.both)) {
    const k = [p.a, p.b].sort().join(' ~ ')
    if (out.some(m => m.kind === 'confusao' && m.title === k.replace(' ~ ', ' ↔ '))) continue
    // recência = última FALHA (não a última revisão: acertar depois mostra que a confusão está passando)
    const t = Math.max(lastOf.get(p.a) || 0, lastOf.get(p.b) || 0), last = t ? new Date(t).toISOString().slice(0, 10) : ''
    const st: MiscState = t ? stateOf(last, today) : 'resolvendo'
    out.push({ id: 'viz:' + k, kind: 'vizinhos', title: `Vizinhos: ${k}`, n: 2, n14: st === 'ativa' ? 2 : 0, last: last || today, state: st,
      examples: [{ orig: `${p.a} · ${p.b}`, fix: '' }], remedy: 'cards', advice: `As duas formas já falharam. Revise ${p.a} e ${p.b} lado a lado, cada uma numa frase que só ela completa.` })
  }
  const rank = { ativa: 0, resolvendo: 1, resolvida: 2 }
  return out.sort((a, b) => rank[a.state] - rank[b.state] || b.n14 - a.n14 || b.n - a.n || a.id.localeCompare(b.id))
}

/** Resumo para o diretor: só as ativas. */
export const briefs = (ms: Misconception[]): MiscBrief[] => ms.filter(m => m.state === 'ativa').map(m => ({ id: m.id, title: m.title, n14: m.n14, remedy: m.remedy, advice: m.advice }))
