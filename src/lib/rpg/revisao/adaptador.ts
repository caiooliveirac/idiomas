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
import { normalizar, revelaAlvo } from './avaliar'
import { contextosDoCard } from '../inventario/termos'
import { LANTERNA_REENCONTROS, LANTERNA_TERMOS } from '../packs/lanterna'
import { levelForCefr } from '../pilotLines'
import { chave, contagem, MAX_DIA, MAX_NPC, type EstadoRevisao } from './registro'

export interface MomentoRevisao { quest: string; no: string }
export interface MomentoEncontro extends MomentoRevisao {
  id: string
  termo: string
  fonteCena: string
  criterio: string
}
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
  momento?: MomentoEncontro
}

export interface Contexto {
  nivel: Level
  estado?: EstadoRevisao
  historico?: readonly LearningEvent[]
  bonds?: BondWorld | null
  prov?: Provenance
  inv?: Inventory
  /** O jogador está numa cena escrita do pack. Só procura o pedido daquele momento. */
  momento?: MomentoRevisao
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

export const momentoCurado = (m: MomentoRevisao) => LANTERNA_REENCONTROS.find(x => x.quest === m.quest && x.no === m.no)

/** O lema sozinho não prova que esta foi a inscrição encontrada pelo jogador. Exigimos o
 * contexto de um dos objetos registrado pelo inventário e a procedência real do capítulo.
 * Funciona também se o card já existia, recebeu outro contexto ou a lanterna ficou na oficina. */
const contextoCurado = (c: Card, m: NonNullable<ReturnType<typeof momentoCurado>>, ctx: Contexto) => {
  const t = LANTERNA_TERMOS.find(t => t.id === m.termo)!
  if (normalizar(c.lemma, m.lingua) !== normalizar(t.lema, m.lingua)) return undefined
  return contextosDoCard(c).flatMap(x => {
    const id = x.source.match(/^rpg:item:([^:]+)$/)?.[1]
    const origem = id && ctx.prov?.[id]
    if (!id || !t.itens.includes(id) || !origem || origem.quest !== t.fonte.quest
      || x.sentido !== t.sentido || x.frase !== t.frase) return []
    return [{ id, origem, ...(ctx.inv ? { posseAtual: (ctx.inv.items[id] || 0) > 0 } : {}) }]
  }).sort((a, b) => Number(!!b.posseAtual) - Number(!!a.posseAtual))[0]
}

/** Revalida o alvo narrativo se o card foi editado enquanto a pergunta estava aberta.
 * A versão da memória (due/last/reps) é checada separadamente pelo registro. */
export function cardVinculadoAoMomento(c: Card | undefined, e: Encontro): boolean {
  if (!e.momento) return true
  const m = momentoCurado(e.momento), item = e.cena.item
  return !!(c && m && item && contextoCurado(c, m, { nivel: e.cefr, prov: { [item.id]: item.origem } }))
}

function cenaCurada(c: Card, m: NonNullable<ReturnType<typeof momentoCurado>>, ctx: Contexto): Cena | undefined {
  const item = contextoCurado(c, m, ctx)
  if (!item) return undefined
  const nivel = levelForCefr(ctx.nivel), pergunta = m.pergunta[nivel], pista = m.pista[nivel]
  const alvo = LANTERNA_TERMOS.find(t => t.id === m.termo)!.forma
  const cena: Cena = {
    modalidade: 'pedido-falado', nivel: nivel === 'B1' ? 'B1' : 'A0/A1',
    motivo: pergunta.contexto, fala: pergunta.fala, glosa: nivel === 'A0' ? pergunta.glosa : undefined,
    acao: 'Conte à Frau Sommer o que você lembra da gravação, em alemão.',
    pedido: 'Qual era a frase?',
    // O reencontro oferece só a pista escrita no pack; o runtime não permite revelar
    // a solução dentro da tentativa. Consultar a anotação vem DEPOIS de sair/responder.
    pistas: [pista.fala, '', alvo], pistaGlosa: nivel === 'A0' ? pista.glosa : undefined,
    alvo, formas: [...m.aceita], opcoes: [...m.reconhecimento.opcoes],
    reconhecimentoAceita: [...m.reconhecimento.aceita],
    sucesso: m.aoLembrar, reparo: m.aoEsquecer, item,
  }
  const visivel = [cena.motivo, cena.fala, cena.glosa, cena.acao, cena.pedido, cena.pistas[0], cena.pistaGlosa, ...cena.opcoes!].join(' ')
  return revelaAlvo(visivel, cena.formas, m.lingua) ? undefined : cena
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
  const momento = ctx.momento && momentoCurado(ctx.momento)
  if (ctx.momento && (!momento || momento.lingua !== lang)) return []
  const data = new Date(agora)
  const disponiveis = perfis.flatMap(p => { const onde = disponivel(p, data); return onde ? [{ p, onde }] : [] })
  if (!momento && !disponiveis.length) return []
  for (const c of cards) {
    if (out.length + used.total >= MAX_DIA) break
    if (!vencido(c, agora)) continue
    const key = chave(c)
    if (used.chaves.has(key) || feitos.has(key) || out.some(e => e.key === key)) continue
    if (momento) {
      if ((porNpc[momento.npc] || 0) >= MAX_NPC) break
      const cena = cenaCurada(c, momento, ctx)
      if (!cena) continue
      const termo = LANTERNA_TERMOS.find(t => t.id === momento.termo)!
      // A história já colocou a pessoa e o jogador na oficina, com o chá servido:
      // não é um convite profissional que exige horário comercial.
      out.push({ key, lang, cardId: c.id, due: c.due!, last: c.last, reps: c.reps || 0,
        npc: momento.npc, lugar: momento.lugar, lugarId: momento.lugarId, rotina: 'reencontro da carta',
        pontos: LIMIAR, motivos: ['contexto e procedência da inscrição', 'reencontro curado do capítulo'],
        cena, cefr: ctx.nivel, dificuldade: c.ctx?.diff,
        momento: { id: momento.id, quest: momento.quest, no: momento.no, termo: termo.id,
          fonteCena: `${termo.fonte.tipo}:${termo.fonte.quest}/${termo.fonte.no}`, criterio: momento.criterio } })
      break // um único lápis à espera, não uma fila de exercícios
    }
    // A inscrição tem uma situação própria no Diário. Não troque o reencontro por
    // um pedido genérico de balcão; Cards continua acessível sem essa restrição.
    if (LANTERNA_REENCONTROS.some(m => m.lingua === lang && contextoCurado(c, m, ctx))) continue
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
