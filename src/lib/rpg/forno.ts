// Encomendas da Frau Hug (RPG-04/21/30). Motor puro: pedido -> preparo -> forno -> conferência -> entrega.
// Nenhum insumo sai da carteira do aprendiz. A reserva da casa permite corrigir qualquer fornada uma vez,
// inclusive sem dinheiro. Apenas a entrega muda o inventário (D-91); nenhuma ação paga XP (D-84).
import { applyOp, count, type Catalog, type Inventory } from './items'
import type { PilotLevel } from './pilot'
import type { Fala } from './stories'
import { ENCOMENDAS } from './fornoCasos'

export type TextoForno = Record<PilotLevel, Fala>
export type Escolha = 0 | 1
export type Desfecho = 'certa' | 'ruim-entregue' | 'recuperada'
export type Etapa = 'pedido' | 'escolher' | 'assar' | 'assada' | 'conferir' | 'conferida' | 'entregue'
export type NivelAjuda = 1 | 2 | 3
export type AlvoAjuda = number | 'conferencia' | 'recuperacao'
export interface AjudaForno { alvo: AlvoAjuda; nivel: NivelAjuda }
export interface DecisaoForno {
  pergunta: string
  opcoes: readonly [Fala, Fala]
  certa: Escolha
  // O que a contagem, etiqueta ou balança MOSTRA para cada escolha (não o que o jogador desejava).
  provas: readonly [TextoForno, TextoForno]
  dica: string
  porque: TextoForno // trecho literal do cartão de instruções, com sua glosa
}
export interface Encomenda {
  id: string
  cliente: string // id de WORLD_NPCS
  titulo: Fala
  pedido: TextoForno
  instrucao: TextoForno
  decisoes: readonly DecisaoForno[]
  recuperacao: TextoForno
  paga: number
  unidades: readonly string[]
  respostas: Record<Desfecho, TextoForno>
}

export interface ResultadoForno {
  desfecho: Desfecho
  paga: number
  dia: number // dia jogado (BondWorld.dia), nunca relógio de parede
  evidencia: 'assistida' | 'independente'
  avental: boolean
  confirmada: boolean // os efeitos já foram gravados fora deste save
}
export interface AndamentoForno {
  nivel: PilotLevel
  etapa: Etapa
  escolhas: Escolha[] // primeira fornada, preservada para o feedback
  ajudas: AjudaForno[]
  recuperou: boolean
  comparou?: boolean // jogador disse que a fornada bate com o pedido
  comparouErrado: boolean // nem uma correção posterior apaga a primeira comparação errada
  resultado?: ResultadoForno
}
export interface Forno {
  rodada: number
  ativa: string | null
  andamento: Record<string, AndamentoForno>
}
export const emptyForno = (): Forno => ({ rodada: 1, ativa: null, andamento: {} })
export const CUSTO_REFAZER = 2 // euros descontados do salário, NÃO da carteira
export const BONUS_AVENTAL = 1
export const LEMBRANCA_FORNO = 'forno-cartao'
export const desfechoNome: Record<Desfecho, string> = {
  certa: 'Fornada certa', 'ruim-entregue': 'Entrega recusada', recuperada: 'Fornada recuperada',
}

const com = (f: Forno, c: Encomenda, a: AndamentoForno): Forno =>
  ({ ...f, andamento: { ...f.andamento, [c.id]: a } })
const inicio = (nivel: PilotLevel): AndamentoForno =>
  ({ nivel, etapa: 'pedido', escolhas: [], ajudas: [], recuperou: false, comparouErrado: false })

// Tal como na oficina, a rodada fica aberta até atender todos; encomenda pendente nunca expira.
// Uma nova rodada só abre em outro dia JOGADO, depois da última entrega e de seus efeitos gravados.
export function renovarForno(lista: readonly Encomenda[], f: Forno, dia: number): Forno {
  if (!lista.length || !lista.every(c => {
    const r = f.andamento[c.id]?.resultado
    return r?.confirmada && r.dia !== dia
  })) return f
  return { ...emptyForno(), rodada: f.rodada + 1 }
}
export function encomendasDoDia(lista: readonly Encomenda[], dia: number, f: Forno): Encomenda[] {
  // Pendentes primeiro; as concluídas continuam consultáveis até renovar a rodada.
  return [
    ...lista.filter(c => !f.andamento[c.id]?.resultado),
    ...lista.filter(c => f.andamento[c.id]?.resultado?.dia === dia),
    ...lista.filter(c => { const r = f.andamento[c.id]?.resultado; return r && r.dia !== dia }),
  ]
}
export function abrirEncomenda(f: Forno, c: Encomenda, nivel: PilotLevel): Forno {
  const n = f.andamento[c.id] ? f : com(f, c, inicio(nivel))
  return n.ativa === c.id ? n : { ...n, ativa: c.id }
}
export const voltarAoForno = (f: Forno): Forno => f.ativa === null ? f : { ...f, ativa: null }

export function lerPedido(f: Forno, c: Encomenda): Forno {
  const a = f.andamento[c.id]
  return a?.etapa === 'pedido' ? com(f, c, { ...a, etapa: 'escolher' }) : f
}
export function nivelAjuda(a: AndamentoForno, alvo: AlvoAjuda): number {
  return a.ajudas.find(h => h.alvo === alvo)?.nivel ?? 0
}
function comAjuda(a: AndamentoForno, alvo: AlvoAjuda, nivel: NivelAjuda): AndamentoForno {
  if (nivelAjuda(a, alvo) >= nivel) return a
  return { ...a, ajudas: [...a.ajudas.filter(h => h.alvo !== alvo), { alvo, nivel }] }
}
export function pedirAjuda(f: Forno, c: Encomenda, alvo: AlvoAjuda, nivel: NivelAjuda): Forno {
  const a = f.andamento[c.id]
  if (!a || ![1, 2, 3].includes(nivel)) return f
  const permitido = (a.etapa === 'pedido' && alvo === 0 && nivel <= 2)
    || (a.etapa === 'escolher' && alvo === a.escolhas.length && !!c.decisoes[alvo])
    || (a.etapa === 'conferir' && alvo === 'conferencia')
  if (!permitido) return f
  const n = comAjuda(a, alvo, nivel)
  return n === a ? f : com(f, c, n)
}
// O índice explícito impede que dois cliques repetidos na mesma escolha preencham duas decisões.
export function escolher(f: Forno, c: Encomenda, idx: number, opcao: Escolha): Forno {
  const a = f.andamento[c.id]
  if (a?.etapa !== 'escolher' || idx !== a.escolhas.length || !c.decisoes[idx] || (opcao !== 0 && opcao !== 1)) return f
  const escolhas = [...a.escolhas, opcao]
  return com(f, c, { ...a, escolhas, etapa: escolhas.length === c.decisoes.length ? 'assar' : 'escolher' })
}
export function assar(f: Forno, c: Encomenda): Forno {
  const a = f.andamento[c.id]
  return a?.etapa === 'assar' ? com(f, c, { ...a, etapa: 'assada' }) : f
}
export function fornadaCerta(c: Encomenda, a: AndamentoForno): boolean {
  return a.recuperou || c.decisoes.every((d, i) => a.escolhas[i] === d.certa)
}
export function provasDaFornada(c: Encomenda, a: AndamentoForno): Fala[] {
  return c.decisoes.flatMap((d, i) => {
    const opcao = a.recuperou ? d.certa : a.escolhas[i]
    return opcao === undefined ? [] : [d.provas[opcao][a.nivel]]
  })
}
export function conferir(f: Forno, c: Encomenda): Forno {
  const a = f.andamento[c.id]
  return a?.etapa === 'assada' ? com(f, c, { ...a, etapa: 'conferir' }) : f
}
export function comparar(f: Forno, c: Encomenda, corresponde: boolean): Forno {
  const a = f.andamento[c.id]
  if (a?.etapa !== 'conferir') return f
  return com(f, c, { ...a, etapa: 'conferida', comparou: corresponde, comparouErrado: a.comparouErrado || corresponde !== fornadaCerta(c, a) })
}
export function recuperar(f: Forno, c: Encomenda): Forno {
  const a = f.andamento[c.id]
  if (a?.etapa !== 'conferida' || fornadaCerta(c, a)) return f
  // Frau Hug ajuda com a reserva; a primeira escolha e a ajuda continuam registradas.
  return com(f, c, { ...comAjuda(a, 'recuperacao', 3), recuperou: true, etapa: 'assada', comparou: undefined })
}

export const fatoForno = (c: Encomenda, desfecho: Desfecho): string => `${c.id}-${desfecho}`
export const operacaoForno = (f: Forno, c: Encomenda, x = 'entrega'): string => `forno:${f.rodada}:${c.id}:${x}`
export function pagamento(c: Encomenda, desfecho: Desfecho, avental: boolean): number {
  return desfecho === 'ruim-entregue' ? 0 : Math.max(1, c.paga - (desfecho === 'recuperada' ? CUSTO_REFAZER : 0)) + (avental ? BONUS_AVENTAL : 0)
}
type Entrega = { ok: true; f: Forno; inv: Inventory; resultado: ResultadoForno } | { ok: false; motivo: string }
// O resultado fica congelado no save da encomenda: retomar uma entrega pendente reaplica EXATAMENTE
// a operação original, sem recalcular pelo avental ou pelo dia atuais. applyOp garante não pagar de novo.
export function entregar(f: Forno, inv: Inventory, cat: Catalog, c: Encomenda, dia: number): Entrega {
  const a = f.andamento[c.id]
  if (!a || !['assada', 'conferir', 'conferida', 'entregue'].includes(a.etapa)) return { ok: false, motivo: 'Primeiro prepare e asse a encomenda.' }
  const desfecho: Desfecho = a.etapa !== 'conferida' || !fornadaCerta(c, a) ? 'ruim-entregue' : a.recuperou ? 'recuperada' : 'certa'
  const avental = count(inv, 'pad-schuerze') > 0
  const resultado: ResultadoForno = a.resultado ?? {
    desfecho, avental, dia, paga: pagamento(c, desfecho, avental),
    evidencia: desfecho === 'certa' && !a.ajudas.length && !a.comparouErrado ? 'independente' : 'assistida',
    confirmada: false,
  }
  const add: Record<string, number> = {}
  if (resultado.paga) add.euro = resultado.paga
  if (resultado.desfecho !== 'ruim-entregue') add[LEMBRANCA_FORNO] = 1
  const r = applyOp(inv, { id: operacaoForno(f, c), kind: 'obter', add }, cat)
  if (r.ok === false) return { ok: false, motivo: r.motivo }
  return { ok: true, f: a.resultado ? f : com(f, c, { ...a, etapa: 'entregue', resultado }), inv: r.inv, resultado }
}
export function confirmarEntrega(f: Forno, c: Encomenda): Forno {
  const a = f.andamento[c.id]
  if (!a?.resultado || a.resultado.confirmada) return f
  return com(f, c, { ...a, resultado: { ...a.resultado, confirmada: true } })
}

// Saves antigos/corrompidos: só IDs do catálogo e valores admitidos. Andamento impossível recua até
// um ponto jogável. Nunca confia em pagamento ou evidência arbitrários; deriva ambos das regras.
const obj = (x: unknown): Record<string, unknown> => x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : {}
const inteiro = (x: unknown, fallback: number) => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0 ? x : fallback
export function cleanForno(x: unknown): Forno {
  const v = obj(x)
  const f = emptyForno()
  f.rodada = Math.max(1, inteiro(v.rodada, 1))
  const andamento = obj(v.andamento)
  for (const c of ENCOMENDAS) {
    if (!andamento[c.id] || !Object.keys(obj(andamento[c.id])).length) continue
    const raw = obj(andamento[c.id])
    const a = inicio(raw.nivel === 'B1' ? 'B1' : 'A0')
    for (const opcao of Array.isArray(raw.escolhas) ? raw.escolhas.slice(0, c.decisoes.length) : []) {
      if (opcao !== 0 && opcao !== 1) break
      a.escolhas.push(opcao)
    }
    for (const h0 of Array.isArray(raw.ajudas) ? raw.ajudas : []) {
      const h = obj(h0)
      const alvo = h.alvo
      const nivel = h.nivel
      if ((typeof alvo === 'number' && Number.isInteger(alvo) && alvo >= 0 && alvo < c.decisoes.length || alvo === 'conferencia' || alvo === 'recuperacao') && (nivel === 1 || nivel === 2 || nivel === 3)) {
        a.ajudas = comAjuda(a, alvo, nivel).ajudas
      }
    }
    a.comparouErrado = raw.comparouErrado === true
    if (a.escolhas.length === c.decisoes.length) {
      a.etapa = 'assar'
      a.recuperou = raw.recuperou === true && !fornadaCerta(c, a)
        && ['assada', 'conferir', 'conferida', 'entregue'].includes(String(raw.etapa))
      if (a.recuperou) a.ajudas = comAjuda(a, 'recuperacao', 3).ajudas
      if (raw.etapa === 'assada' || raw.etapa === 'conferir') a.etapa = raw.etapa
      if ((raw.etapa === 'conferida' || raw.etapa === 'entregue') && typeof raw.comparou === 'boolean') {
        a.etapa = 'conferida'
        a.comparou = raw.comparou
        a.comparouErrado ||= a.comparou !== fornadaCerta(c, a)
      }
      if (raw.etapa === 'entregue') {
        const r = obj(raw.resultado)
        // A entrega sem conferência é válida, mas recusada. Se o resultado estiver faltando,
        // retorna à fornada pronta para que o jogador conclua.
        const real: Desfecho = a.etapa !== 'conferida' || !fornadaCerta(c, a) ? 'ruim-entregue' : a.recuperou ? 'recuperada' : 'certa'
        if (r.desfecho === real && inteiro(r.dia, -1) >= 0) {
          const avental = r.avental === true
          a.resultado = {
            desfecho: real, paga: pagamento(c, real, avental), avental, dia: r.dia as number,
            evidencia: real === 'certa' && !a.ajudas.length && !a.comparouErrado ? 'independente' : 'assistida',
            confirmada: r.confirmada === true,
          }
          a.etapa = 'entregue'
        } else if (a.etapa === 'assar') a.etapa = 'assada'
      }
    } else if (raw.etapa !== 'pedido' || a.escolhas.length) a.etapa = 'escolher'
    f.andamento[c.id] = a
  }
  f.ativa = typeof v.ativa === 'string' && Object.hasOwn(f.andamento, v.ativa) ? v.ativa : null
  return f
}
