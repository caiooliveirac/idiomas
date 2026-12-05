// Histórico de posse, apêndice do inventário existente. O id em inv.ops é a autoridade:
// o diário nunca cria propriedade, dinheiro ou recompensa.
import { count, type Inventory } from '../items'
import { storyOf } from '../stories'
import { opIdOf } from '../quest'
import { OFERTAS_FREIBURG } from '../packs/objetos-freiburg'
import { eventById, inWindow } from '../calendar'
import type { Origin, Provenance } from '../provenance'
import type { AcaoHistorico, ContextoPosse } from './acoes'

export const HIST_MAX = 300
export const HIST_PATH = 'rpg/inv-hist'
export interface LinhaPosse extends Omit<ContextoPosse, 'quando' | 'lugar'> {
  id: string
  quando?: string // desconhecida em saves anteriores / operações de outras abas sem data
  lugar?: string
  entrou: Record<string, number>
  saiu: Record<string, number>
  recuperado?: boolean // reconstrução de ids antigos, não o delta efetivamente observado
}
export type Historico = readonly LinhaPosse[]

const ACOES = new Set<AcaoHistorico>(['usar', 'entregar', 'expor', 'recolher', 'vender', 'obter', 'comprar', 'trocar', 'descartar', 'recuperar', 'operacao'])
const str = (x: unknown, max = 300) => typeof x === 'string' && x.length > 0 ? x.slice(0, max) : undefined
const data = (x: unknown) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x + 'T00:00:00Z').toISOString().slice(0, 10) === x ? x : undefined
function quantidades(x: unknown): Record<string, number> {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return {}
  return Object.fromEntries(Object.entries(x).filter(([id, n]) => id.length <= 180 && Number.isSafeInteger(n) && n > 0).slice(0, 100))
}
export function cleanHistorico(x: unknown): Historico {
  if (!Array.isArray(x)) return []
  const porId = new Map<string, LinhaPosse>()
  for (const raw of x) {
    if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !raw.id || raw.id.length > 300 || !ACOES.has(raw.acao)) continue
    if (porId.has(raw.id)) continue
    porId.set(raw.id, {
      id: raw.id, acao: raw.acao, quando: data(raw.quando), lugar: str(raw.lugar), regiao: str(raw.regiao),
      com: str(raw.com), quest: str(raw.quest), titulo: str(raw.titulo), evento: str(raw.evento),
      item: str(raw.item, 180), detalhe: str(raw.detalhe, 500), entrou: quantidades(raw.entrou), saiu: quantidades(raw.saiu),
      recuperado: raw.recuperado === true || undefined,
    })
  }
  return [...porId.values()].slice(-HIST_MAX)
}

/** Mudanças observadas: delta REAL (inclusive itens únicos que já existiam). */
export function deltaPosse(antes: Inventory, depois: Inventory) {
  const entrou: Record<string, number> = {}, saiu: Record<string, number> = {}
  for (const id of new Set([...Object.keys(antes.items), ...Object.keys(depois.items)])) {
    const dif = count(depois, id) - count(antes, id)
    if (dif > 0) entrou[id] = dif
    if (dif < 0) saiu[id] = -dif
  }
  return { entrou, saiu }
}

/** Importa uma operação de uma história sem exigir mudança no motor de quests.
 * O id diz a história, e a procedência é o único registro da data/NPC da aquisição.
 * Quando duas rotas compartilham o id (ex.: pechincha), NÃO inventa qual foi feita. */
function origemQuest(id: string, prov: Provenance): LinhaPosse | null {
  const m = /^quest:([^@]+)@(\d+):/.exec(id)
  if (!m) return null
  const q = storyOf(m[1], 'A0')?.def
  const base: LinhaPosse = { id, acao: 'operacao', quest: m[1], titulo: q?.titulo, entrou: {}, saiu: {}, recuperado: true }
  if (!q || q.version !== Number(m[2])) return base
  const candidatos = q.nos.flatMap(n => n.saidas.filter(e => opIdOf(q, e) === id && (e.dar || e.tomar)).map(e => ({ n, e })))
  // Se a aquisição tem procedência compatível com uma das rotas, ela esclarece lugar/NPC.
  const achados = candidatos.flatMap(({ n, e }) => Object.keys(e.dar || {}).flatMap(item => {
    const p: Origin | undefined = prov[item]
    return p && p.quest === q.id && p.lugar === n.lugar && (!p.com || p.com === e.npc) ? [{ item, origem: p }] : []
  }))
  const match = achados[0], origem = match?.origem
  const rotas = match ? candidatos.filter(({ n, e }) => !!e.dar?.[match.item] && n.lugar === origem.lugar && (!origem.com || e.npc === origem.com)) : candidatos
  const primeira = rotas[0]
  if (!primeira) return base
  const igual = <T,>(f: (c: typeof primeira) => T): T | undefined => rotas.every(c => JSON.stringify(f(c)) === JSON.stringify(f(primeira))) ? f(primeira) : undefined
  const entrou = igual(c => c.e.dar || {}) || {}
  const saiu = igual(c => c.e.tomar || {}) || {}
  const acao = igual(({ e }) => e.acao === 'comprar' ? 'comprar' : e.acao === 'trocar' ? 'trocar' : e.acao === 'entregar' ? 'entregar' : e.tomar ? 'usar' : 'obter')
  return {
    ...base, acao: acao || 'operacao', quando: origem?.quando, lugar: origem?.lugar || igual(c => c.n.lugar),
    regiao: origem?.regiao || igual(c => c.n.regiao), com: origem?.com || igual(c => c.e.npc), evento: origem?.evento || igual(c => c.e.evento),
    entrou, saiu,
  }
}

function recuperar(id: string, prov: Provenance): LinhaPosse {
  const quest = origemQuest(id, prov)
  if (quest) return quest
  const m = /^obj:compra:(\d{4}-\d{2}-\d{2}):([^:]+):/.exec(id)
  if (m) {
    const o = OFERTAS_FREIBURG.find(x => x.item === m[2])
    if (o) {
      const ev = o.evento && eventById(o.evento)
      const reprise = ev && !inWindow(ev, new Date(m[1] + 'T12:00:00'))
      return { id, acao: 'comprar', item: o.item, quando: m[1], lugar: o.lugar, regiao: 'de-altstadt', com: o.npc,
        quest: 'lojas-freiburg', titulo: ev ? `Mercado de Natal${reprise ? ' · reprise' : ''}` : 'Lojas de Freiburg', evento: o.evento,
        entrou: { [o.item]: 1, [o.recibo]: 1 }, saiu: { euro: o.preco }, recuperado: true }
    }
  }
  const kind = id.includes(':venda:') ? 'vender' : id.includes(':compra:') ? 'comprar' : id.includes(':troca:') ? 'trocar' : id.startsWith('montar:') ? 'usar' : id.includes(':achar') || id.includes(':foto:') ? 'obter' : 'operacao'
  return { id, acao: kind, quando: id.match(/(?:^|:)(\d{4}-\d{2}-\d{2})(?=:|$)/)?.[1], entrou: {}, saiu: {}, recuperado: true }
}

/** Só mostra o que existe em inv.ops. Retém as últimas operações, sem ressuscitar linhas
 * expulsas pelo limite em cada reload. Preserva os detalhes exatos já gravados. */
export function reconciliarHistorico(hist: Historico, inv: Inventory, prov: Provenance): Historico {
  const ids = [...new Set(inv.ops)].slice(-HIST_MAX)
  const porId = new Map(hist.map(l => [l.id, l]))
  const rows = ids.map(id => porId.get(id) || recuperar(id, prov))
  return rows.length === hist.length && rows.every((r, i) => r === hist[i]) ? hist : rows
}

export function registrarOperacao(hist: Historico, antes: Inventory, depois: Inventory, contexto: ContextoPosse, prov: Provenance): Historico {
  const novas = depois.ops.filter(id => !antes.ops.includes(id))
  if (!novas.length) return reconciliarHistorico(hist, depois, prov)
  const rows = reconciliarHistorico(hist, depois, prov)
  // As operações unitárias das abas possuem delta inequívoco. Um lote de outra
  // história é importado pelo reconciliador, não atribuímos o delta total a cada linha.
  if (novas.length !== 1) return rows
  const linha: LinhaPosse = { id: novas[0], ...contexto, ...deltaPosse(antes, depois) }
  return rows.map(r => r.id === linha.id && r.recuperado ? linha : r)
}

export const historicoDoItem = (hist: Historico, id: string): Historico => hist.filter(l => l.item === id || l.entrou[id] || l.saiu[id])
