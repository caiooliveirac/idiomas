// Não calcula vencimentos nem reordena a fila. O chamador entrega queueFor(lang).
import type { Card } from '../../fsrs'
import type { Level } from '../../languages'
import type { BondWorld } from '../bonds'
import type { Inventory } from '../items'
import type { Provenance } from '../provenance'
import { WORLD_NPCS } from '../stories'
import type { LearningEvent } from '../../events'
import { PERFIS, disponivel, type Perfil } from './perfis'
import { criarCena, type Cena, type ItemEvocado } from './cenas'
import { revelaAlvo } from './avaliar'
import { chave, contagem, MAX_DIA, MAX_NPC, type EstadoRevisao } from './registro'

export interface Encontro {
  key: string
  lang: string
  cardId: string
  due: number
  last?: number
  reps: number
  npc: string
  lugar: string
  lugarId: string
  rotina: string
  pontos: number
  motivos: string[]
  cena: Cena
  cefr: Level
  dificuldade?: number
}

export interface Contexto {
  nivel: Level
  estado?: EstadoRevisao
  historico?: readonly LearningEvent[]
  bonds?: BondWorld | null
  prov?: Provenance
  inv?: Inventory
}

export const vencido = (c: Card, agora: number) => typeof c.due === 'number' && Number.isFinite(c.due) && c.due <= agora && !c.suspended && !c.needsReview

// Igualdade de raízes/assuntos sem acento, em fronteiras de palavra; aceita compostos
// cuja borda é uma raiz curada, não uma mera ocorrência de duas letras em qualquer lugar.
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss')
const palavras = (s: string) => norm(s).match(/[\p{L}\p{N}]+/gu) || []
const contem = (s: string, termos: readonly string[]) => termos.some(r => {
  const raiz = norm(r)
  return palavras(s).some(w => w === raiz || (raiz.length >= 4 && (w.startsWith(raiz) || w.endsWith(raiz))))
})

const LIMIAR = 5

function evocar(c: Card, ctx: Contexto): ItemEvocado | undefined {
  const id = c.source?.match(/^rpg:item:([^:]+)$/)?.[1]
  const origem = id && ctx.prov?.[id]
  // Se saiu do inventário, ainda há a memória de ter recebido o objeto. A fala não
  // presume posse atual: "naquela ocasião você levou algo".
  if (!id || !origem) return undefined
  return { id, origem, ...(ctx.inv ? { posseAtual: (ctx.inv.items[id] || 0) > 0 } : {}) }
}

function casar(c: Card, p: Perfil, ctx: Contexto, item?: ItemEvocado) {
  const motivos: string[] = []
  let pontos = 0
  const add = (n: number, motivo: string) => { pontos += n; motivos.push(`+${n} ${motivo}`) }
  if (contem(c.lemma + ' ' + c.word, p.raizes)) add(5, 'lema ligado à profissão')
  const termos = [...p.assuntos, ...p.raizes]
  if (contem([c.domain, c.ctx?.topic].filter(Boolean).join(' '), termos)) add(3, 'assunto afim')
  if (contem([c.source, c.ctx?.src, c.ctx?.tr, ...(c.ctx?.why || [])].filter(Boolean).join(' '), termos)) add(2, 'fonte ou contexto afim')
  if (contem(c.pt || '', termos)) add(2, 'sentido afim')
  if (c.source === 'rpg:fala:' + p.npc || item?.origem.com === p.npc) add(4, 'pessoa da história de origem')
  // Relação nunca inventa uma afinidade semântica. Rotina também não: só desempata.
  if (pontos < LIMIAR) return { pontos: 0, motivos: [] }
  add(1, 'disponível na rotina')
  const mem = ctx.bonds?.bonds[p.npc]
  if (mem?.memoria.length || mem?.visto) add(1, 'já se conhecem')
  if (mem?.memoria.some(m => contem(m.fato, [c.lemma, ...p.assuntos]))) add(1, 'memória relacionada')
  return { pontos, motivos }
}

/** Até seis convites/dia e até três por pessoa/dia (mais restrito que por visita).
 * Não reserva, remove ou altera cards na fila direta. Cards fora do recorte continuam acessíveis.
 * O contexto pertence ao mesmo idioma; sem perfil curado, a lista fica vazia.
 */
export function encontrosPara(lang: string, cards: readonly Card[], agora: number, ctx: Contexto): Encontro[] {
  const perfis = (Object.hasOwn(PERFIS, lang) ? PERFIS[lang] || [] : []).filter(p => WORLD_NPCS[p.npc]?.lingua === lang)
  if (!perfis.length) return []
  const estado = ctx.estado?.lang === lang ? ctx.estado : undefined
  const used = contagem(estado, agora)
  const porNpc = { ...used.porNpc }
  const feitos = new Set((ctx.historico || []).filter(e => e.lang === lang && e.kind === 'review' && typeof e.meta?.encontro === 'string').map(e => e.meta!.encontro))
  const out: Encontro[] = []
  const data = new Date(agora)
  const disponiveis = perfis.flatMap(p => { const onde = disponivel(p, data); return onde ? [{ p, onde }] : [] })
  if (!disponiveis.length) return []
  for (const c of cards) {
    if (out.length + used.total >= MAX_DIA) break
    if (!vencido(c, agora)) continue
    const key = chave(c)
    if (used.chaves.has(key) || feitos.has(key) || out.some(e => e.key === key)) continue
    const item = evocar(c, ctx)
    const candidatos = disponiveis.flatMap(({ p, onde }) => {
      if ((porNpc[p.npc] || 0) >= MAX_NPC) return []
      const notas = casar(c, p, ctx, item)
      if (!notas.pontos) return []
      const mods = item && p.modalidades.includes('identificar') ? ['identificar' as const, ...p.modalidades.filter(m => m !== 'identificar')]
        : [...p.modalidades]
      // Rodízio determinístico dentro do perfil (a repetição muda a situação, não a nota).
      const i = item ? 0 : (c.reps || 0) % mods.length
      const cena = [...mods.slice(i), ...mods.slice(0, i)].map(m => criarCena(lang, c, p, ctx.nivel, m, item)).find(Boolean)
      if (!cena || [onde.lugar.nome, onde.faz, WORLD_NPCS[p.npc].nome, WORLD_NPCS[p.npc].papel].some(s => revelaAlvo(s, cena.formas, lang))) return []
      return [{ p, onde, cena, ...notas }]
    }).sort((a, b) => b.pontos - a.pontos || (a.p.npc < b.p.npc ? -1 : 1))
    const melhor = candidatos[0]
    if (!melhor) continue
    const { p, onde, cena, pontos, motivos } = melhor
    out.push({ key, lang, cardId: c.id, due: c.due!, last: c.last, reps: c.reps || 0, npc: p.npc, lugar: onde.lugar.nome, lugarId: onde.lugar.id, rotina: onde.faz, pontos, motivos, cena, cefr: ctx.nivel, dificuldade: c.ctx?.diff })
    porNpc[p.npc] = (porNpc[p.npc] || 0) + 1
  }
  return out
}
