// Motor de quest como grafo de estados (RPG-08, RPG-17/18 do backlog, RPG-22 multirrota).
// O conteúdo é declarativo; o motor só aceita transições declaradas e aplica efeitos de forma idempotente.
// Um LLM pode propor uma QuestDef, mas quem decide se ela entra é o validador (validate.ts), e quem muda
// inventário é applyOp. Nada aqui grava, chama rede ou paga XP: a evidência linguística sai como dado
// (independente ou assistida) para quem quiser registrá-la pelo log W01.
import { applyOp, count, type Catalog, type Inventory } from './items'
import { montar, type CollectionDef } from './collections'

export type Verb = 'perguntar' | 'ouvir' | 'ler' | 'examinar' | 'pegar' | 'trocar' | 'comprar' | 'entregar' | 'combinar' | 'viajar' | 'anotar' | 'trabalhar'
export type Modality = 'ouvir' | 'ler' | 'falar' | 'escrever'

export interface Edge {
  id: string
  acao: Verb
  texto: string // o que o jogador faz, em português (UI)
  para: string
  npc?: string // quem precisa estar presente
  requer?: Record<string, number>
  flags?: string[] // fatos que o jogador precisa ter descoberto
  sem?: string[] // fatos que fecham esta passagem (ex.: já tem um cuco; já sabe quem fez)
  // Operação material já confirmada no inventário também pode fechar
  // uma escolha, inclusive se o Run ainda não confirmou o mesmo passo.
  semOperacoes?: string[] // chaves locais deste grafo (como op)
  tomar?: Record<string, number>
  dar?: Record<string, number>
  marca?: string[] // fatos descobertos ao passar
  desafio?: { lingua: string; modalidade: Modality; alvo: string } // o ato linguístico que resolve a passagem
  // chave da recompensa: rotas alternativas para o mesmo objetivo compartilham a chave, e a recompensa
  // sai uma vez só, qualquer que seja a rota (troca, favor ou descoberta). Sem ela, vale o id da passagem.
  op?: string
  assistida?: boolean // a mesma passagem com ajuda: avança, mas a evidência sai como assistida
  viagem?: { de: string; para: string } // ids de região (atlas da #122)
  montar?: string // id de coleção montada ao passar
  // Skill e evento abrem rotas a mais, nunca a única: o validador explora sem nenhuma skill e sem evento,
  // então toda quest precisa terminar sem elas (skills.ts, calendar.ts).
  skill?: { id: string; nivel: number }
  evento?: string // só existe enquanto o evento do calendário está ativo (ou em reprise)
  treina?: string[] // skills que esta ação pratica (skills nascem das ações)
  lembra?: { npc: string; fato: string } // o NPC guarda este fato na memória (bonds.lembrar)
  com?: string // só existe com este companheiro junto (vínculo com companhia ligada, bonds.ts); nunca a única rota
}

export interface QNode {
  id: string
  regiao: string
  lugar: string
  objetivo: string
  checkpoint?: boolean
  // outras línguas faladas aqui além da da região: uma visita de fora que fala a própria língua,
  // uma carta escrita para outro país (ex.: ['fr'] na cozinha da Frau Keller com a Claire)
  linguas?: string[]
  // ajuda escalonada sob demanda: 1 lembrar objetivo, 2 indicar pessoa/lugar, 3 destacar pista,
  // 4 glosar/traduzir, 5 exemplo ou solução guiada (backlog, "Sistema de ajuda escalonada")
  ajuda?: [string, string, string, string, string]
  saidas: Edge[]
}

export interface QuestDef {
  id: string
  version: number
  titulo: string
  casa: string // região onde a quest começa e termina (retorno garantido)
  inicio: string
  fins: string[]
  nos: QNode[]
  colecoes?: CollectionDef[]
}

export interface Evidence {
  edge: string
  lingua: string // a evidência vai para l-<lingua>/…, nunca para o idioma da região de casa
  modalidade: Modality
  alvo: string
  tipo: 'independente' | 'assistida'
}

export interface Run {
  quest: string
  version: number
  no: string
  flags: string[]
  checkpoint: string
  ajuda: Record<string, number>
  evidencias: Evidence[]
  terminada: boolean
}

export interface Ctx {
  ausentes?: readonly string[] // NPCs fora do lugar agora (rotina, viagem, evento)
  skills?: Readonly<Record<string, number>> // nível de cada skill do personagem
  eventos?: readonly string[] // eventos do calendário ativos agora
  companheiros?: readonly string[] // vínculos que acompanham o jogador agora (ids de BondDef)
}

export const ASSISTED_FROM = 4 // a partir da glosa/tradução, a evidência conta como assistida

export function nodeOf(def: QuestDef, id: string): QNode {
  const n = def.nos.find(x => x.id === id)
  if (!n) throw new Error(`nó inexistente: ${id}`)
  return n
}

export function start(def: QuestDef): Run {
  return { quest: def.id, version: def.version, no: def.inicio, flags: [], checkpoint: def.inicio, ajuda: {}, evidencias: [], terminada: def.fins.includes(def.inicio) }
}

export const opIdOf = (def: QuestDef, e: Edge) => `quest:${def.id}@${def.version}:${e.op || e.id}`

// Por que a passagem não está disponível agora, ou null se está.
export function blocked(def: QuestDef, run: Run, inv: Inventory, e: Edge, ctx: Ctx = {}): string | null {
  if (e.npc && ctx.ausentes?.includes(e.npc)) return `${e.npc} não está aqui agora`
  if (e.evento && !ctx.eventos?.includes(e.evento)) return `só durante: ${e.evento}`
  if (e.com && !ctx.companheiros?.includes(e.com)) return `só com: ${e.com}`
  if (e.skill && (ctx.skills?.[e.skill.id] || 0) < e.skill.nivel) return `precisa de ${e.skill.id} ${e.skill.nivel}`
  for (const f of e.flags || []) if (!run.flags.includes(f)) return `falta descobrir: ${f}`
  for (const f of e.sem || []) if (run.flags.includes(f)) return `já feito: ${f}`
  for (const op of e.semOperacoes || []) if (inv.ops.includes(`quest:${def.id}@${def.version}:${op}`)) return `já feito: ${op}`
  for (const [id, n] of Object.entries(e.requer || {})) if (count(inv, id) < n) return `falta ${id}`
  const done = inv.ops.includes(opIdOf(def, e))
  if (!done) for (const [id, n] of Object.entries(e.tomar || {})) if (count(inv, id) < n) return `falta ${id}`
  if (e.montar) {
    const col = def.colecoes?.find(c => c.id === e.montar)
    if (!col) return `coleção inexistente: ${e.montar}`
    if (!inv.ops.includes(`montar:${col.id}`) && col.pecas.some(p => count(inv, p.item) === 0)) return 'coleção incompleta'
  }
  return null
}

export function options(def: QuestDef, run: Run, inv: Inventory, ctx: Ctx = {}) {
  return nodeOf(def, run.no).saidas.map(e => ({ edge: e, bloqueio: blocked(def, run, inv, e, ctx) }))
}

export type StepResult = { ok: true; run: Run; inv: Inventory; evidencia: Evidence | null } | { ok: false; run: Run; inv: Inventory; motivo: string }

export function step(def: QuestDef, cat: Catalog, run: Run, inv: Inventory, edgeId: string, ctx: Ctx = {}): StepResult {
  if (run.terminada) return { ok: false, run, inv, motivo: 'quest já terminada' }
  const e = nodeOf(def, run.no).saidas.find(x => x.id === edgeId)
  if (!e) return { ok: false, run, inv, motivo: `ação indisponível aqui: ${edgeId}` }
  const why = blocked(def, run, inv, e, ctx)
  if (why) return { ok: false, run, inv, motivo: why }
  let next = inv
  if (e.tomar || e.dar) {
    const kind = e.acao === 'trocar' ? 'trocar' : e.acao === 'comprar' ? 'comprar' : e.tomar ? 'usar' : 'obter'
    const r = applyOp(next, { id: opIdOf(def, e), kind, remove: e.tomar, add: e.dar }, cat)
    if (r.ok === false) return { ok: false, run, inv, motivo: r.motivo }
    next = r.inv
  }
  if (e.montar) {
    const col = def.colecoes!.find(c => c.id === e.montar)!
    const r = montar(next, col, cat)
    if (r.ok === false) return { ok: false, run, inv, motivo: r.motivo }
    next = r.inv
  }
  const target = nodeOf(def, e.para)
  const lvl = run.ajuda[run.no] || 0
  const evidencia: Evidence | null = e.desafio
    ? { edge: e.id, ...e.desafio, tipo: e.assistida || lvl >= ASSISTED_FROM ? 'assistida' : 'independente' }
    : null
  const flags = [...run.flags]
  for (const f of e.marca || []) if (!flags.includes(f)) flags.push(f)
  const r2: Run = {
    ...run,
    no: target.id,
    flags,
    checkpoint: target.checkpoint ? target.id : run.checkpoint,
    evidencias: evidencia ? [...run.evidencias, evidencia] : run.evidencias,
    terminada: def.fins.includes(target.id),
  }
  return { ok: true, run: r2, inv: next, evidencia }
}

// Próximo nível de ajuda do nó atual. Pedir ajuda nunca tira recompensa; só marca a evidência como assistida.
export function ajuda(def: QuestDef, run: Run): { run: Run; nivel: number; texto: string } {
  const n = nodeOf(def, run.no)
  const nivel = Math.min(5, (run.ajuda[run.no] || 0) + 1)
  const texto = n.ajuda?.[nivel - 1] || n.objetivo
  return { run: { ...run, ajuda: { ...run.ajuda, [run.no]: nivel } }, nivel, texto }
}

// Voltar ao último checkpoint. Inventário e fatos descobertos ficam: nada se perde por recomeçar.
export function restaurar(run: Run): Run {
  if (run.terminada) return run
  return { ...run, no: run.checkpoint, terminada: false }
}

// Abandonar volta ao começo sem apagar o que o jogador já sabe nem os itens que tem.
export function abandonar(def: QuestDef, run: Run): Run {
  if (run.terminada) return run
  return { ...run, no: def.inicio, checkpoint: def.inicio, terminada: false }
}
