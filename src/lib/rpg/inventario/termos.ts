// Planejamento puro: addCards possui unicidade por lema no idioma. Sentidos adicionais
// ficam ligados ao MESMO card (sem inventar lema artificial ou outra fila).
import type { Card } from '../../fsrs'
import type { MineCtx } from '../../mining/types'
import { norm } from '../../text'
import type { FonteCenaTermo, Termo } from './types'

export interface FonteTermo { itemId: string; nome: string; lingua: string; lugar?: string }
export interface ContextoItem {
  source: string
  sentido: string
  forma: string
  frase: string
  glosa: string
  tr: string
  src: string
  desde: number
  fonteCena?: FonteCenaTermo
}
type ContextoCard = MineCtx & { itemContexts?: ContextoItem[] }
export const fonteId = (f: FonteTermo) => `rpg:item:${f.itemId}`
export const chaveTermo = (t: Termo) => `${norm(t.lema)}:${t.sentido}`
export const cardDoTermo = (cards: readonly Card[], t: Termo) => cards.find(c => norm(c.lemma) === norm(t.lema))

export function contextosDoCard(c?: Card): readonly ContextoItem[] {
  const arr = (c?.ctx as ContextoCard | undefined)?.itemContexts
  return Array.isArray(arr) ? arr.filter(x => x && typeof x.source === 'string' && typeof x.sentido === 'string' && typeof x.frase === 'string' && typeof x.desde === 'number') : []
}
export function mesmoContexto(c: ContextoItem, t: Termo, f: FonteTermo) {
  return c.source === fonteId(f) && c.sentido === t.sentido && c.frase === t.frase
}
export const contextoDoTermo = (c: Card | undefined, t: Termo, f: FonteTermo) => contextosDoCard(c).find(x => mesmoContexto(x, t, f))

function contexto(t: Termo, f: FonteTermo, agora: number): ContextoItem {
  return { source: fonteId(f), sentido: t.sentido, forma: t.forma, frase: t.frase, glosa: t.glosa, tr: t.traducao, src: [f.nome, f.lugar, t.fonte && `${t.fonte.tipo} (${t.fonte.quest}/${t.fonte.no})`].filter(Boolean).join(' · '), desde: agora, ...(t.fonte ? { fonteCena: t.fonte } : {}) }
}
function fichaContexto(x: ContextoItem): ContextoCard {
  return { src: x.src, tr: x.tr, why: ['Encontrado em um objeto da aventura.', `Sentido no contexto: ${x.glosa}.`], itemContexts: [x] }
}
export function novoCard(t: Termo, f: FonteTermo, agora: number): Partial<Card> {
  const x = contexto(t, f, agora)
  const i = t.frase.indexOf(t.forma)
  const front = i < 0 ? `**${t.forma}** · ${t.frase}` : `${t.frase.slice(0, i)}**${t.forma}**${t.frase.slice(i + t.forma.length)}`
  // `pt` é o sentido do termo em português (usado em Cards e nos encontros); `ctx.tr` guarda
  // a tradução da frase inteira; `de` é definição no idioma-alvo (nunca glosa em português).
  return { lemma: t.lema, word: t.forma, front, de: '', pt: t.glosa, ctx: fichaContexto(x) }
}

/** Não substitui o front, fonte original ou qualquer campo de memória. Conserva o
 * MineCtx primário (inclusive áudio/imagem) e anexa contexto e sentido legíveis.
 * A extensão itemContexts vive no próprio documento do card, em l-<lang>/cards. */
export function anexarContexto(c: Card, t: Termo, f: FonteTermo, agora: number): Card {
  if (contextoDoTermo(c, t, f)) return c
  const x = contexto(t, f, agora)
  const anteriores = contextosDoCard(c)
  const primario = c.ctx || { src: c.source || 'Revisão', tr: c.pt }
  const nota = `Outro contexto · ${x.src}: „${x.frase}“ — ${x.tr} (sentido: ${x.glosa}).`
  const ctx: ContextoCard = { ...primario, why: [...(primario.why || []), nota], itemContexts: [...anteriores, x] }
  return { ...c, ctx }
}
