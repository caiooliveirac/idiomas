// A banca da Frau Yilmaz no mercado da Münsterplatz (frente "casa, imóveis e patrimônio", DC-12).
// Atividade que diverte até quem já fala alemão (como os jogos de atender pedidos): o freguês pede do jeito
// dele ("ein Pfund", "je ein Kilo", "drei… nein, zwei"), você monta a sacola e dá o troco. Os fregueses
// fixos voltam e, depois de duas vezes bem atendidos, só dizem "das Übliche": aí vale a sua memória.
// Progressão de patrimônio: primeiro você cobre o turno e ganha por freguês bem atendido; depois de
// alguns turnos, a Frau Yilmaz vende o ponto (Standplatz) e o lucro passa a ser seu.
// Puro e determinístico, exceto load/save no fim (rpg/casa/banca). Euro só por ação (D-91); zero XP (D-84).
import * as db from '../store'
import { applyOp, count, type Catalog, type Inventory, type ItemDef, type OpResult } from './items'
import type { StoryPack } from './stories'

export interface Produto { id: string; nome: string; glosa: string; preco: number; unidade: 'kg' | 'stueck'; un: string }

export const PRODUTOS: Produto[] = [
  { id: 'aepfel', nome: 'Äpfel', glosa: 'maçãs', preco: 3, unidade: 'kg', un: '€/kg' },
  { id: 'kartoffeln', nome: 'Kartoffeln', glosa: 'batatas', preco: 2, unidade: 'kg', un: '€/kg' },
  { id: 'karotten', nome: 'Karotten', glosa: 'cenouras', preco: 2, unidade: 'kg', un: '€/kg' },
  { id: 'orangen', nome: 'Orangen', glosa: 'laranjas', preco: 4, unidade: 'kg', un: '€/kg' },
  { id: 'feldsalat', nome: 'Feldsalat', glosa: 'alface-de-cordeiro', preco: 2.5, unidade: 'stueck', un: '€/Schale' },
  { id: 'walnuesse', nome: 'Walnüsse', glosa: 'nozes', preco: 4, unidade: 'stueck', un: '€/Tüte' },
  { id: 'radieschen', nome: 'Radieschen', glosa: 'rabanetes', preco: 1.5, unidade: 'stueck', un: '€/Bund' },
]

export type Cesta = Readonly<Record<string, number>> // produto → kg ou unidades

export interface Pedido {
  id: string
  cesta: Cesta
  A0: { de: string; pt: string }
  B1: { de: string; pt: string }
}

export const PEDIDOS: Pedido[] = [
  { id: 'aepfel1', cesta: { aepfel: 1 },
    A0: { de: 'Ein Kilo Äpfel, bitte.', pt: 'Um quilo de maçãs, por favor.' },
    B1: { de: 'Ich hätte gern ein Kilo von den Äpfeln, aber bitte die roten.', pt: 'Eu queria um quilo das maçãs, mas as vermelhas, por favor.' } },
  { id: 'pfund-karotten', cesta: { karotten: 0.5 },
    A0: { de: 'Ein Pfund Karotten, bitte.', pt: 'Meio quilo (um "Pfund") de cenouras, por favor.' },
    B1: { de: 'Geben Sie mir bitte ein Pfund Karotten – für Suppe, die dürfen ruhig krumm sein.', pt: 'Me dá meio quilo de cenouras, por favor; é para sopa, podem ser tortas.' } },
  { id: 'kartoffeln-salat', cesta: { kartoffeln: 2, feldsalat: 1 },
    A0: { de: 'Zwei Kilo Kartoffeln und eine Schale Feldsalat.', pt: 'Dois quilos de batatas e uma bandeja de alface-de-cordeiro.' },
    B1: { de: 'Für heute Abend: zwei Kilo festkochende Kartoffeln und eine Schale Feldsalat, bitte.', pt: 'Para hoje à noite: dois quilos de batatas firmes e uma bandeja de alface-de-cordeiro, por favor.' } },
  { id: 'radieschen-nuesse', cesta: { radieschen: 1, walnuesse: 1 },
    A0: { de: 'Einen Bund Radieschen und eine Tüte Walnüsse.', pt: 'Um maço de rabanetes e um saquinho de nozes.' },
    B1: { de: 'Einen Bund Radieschen – und haben Sie noch Walnüsse? Dann nehme ich eine Tüte.', pt: 'Um maço de rabanetes; e ainda tem nozes? Então levo um saquinho.' } },
  { id: 'halb-orangen', cesta: { orangen: 0.5 },
    A0: { de: 'Ein halbes Kilo Orangen, bitte.', pt: 'Meio quilo de laranjas, por favor.' },
    B1: { de: 'Ein halbes Kilo Orangen – nicht die Mandarinen, die richtigen Orangen.', pt: 'Meio quilo de laranjas; não as tangerinas, laranjas mesmo.' } },
  { id: 'nein-zwei', cesta: { aepfel: 2 },
    A0: { de: 'Drei Kilo Äpfel … nein, zwei! Zwei Kilo, bitte.', pt: 'Três quilos de maçãs… não, dois! Dois quilos, por favor.' },
    B1: { de: 'Drei Kilo Äpfel … ach nein, so viel kann ich gar nicht tragen. Machen wir zwei.', pt: 'Três quilos de maçãs… ah, não, não consigo carregar tanto. Vamos de dois.' } },
  { id: 'salat-pfund-aepfel', cesta: { feldsalat: 1, aepfel: 0.5 },
    A0: { de: 'Eine Schale Feldsalat und ein Pfund Äpfel.', pt: 'Uma bandeja de alface-de-cordeiro e meio quilo de maçãs.' },
    B1: { de: 'Einmal Feldsalat und ein Pfund Äpfel, die sauren, für den Kuchen.', pt: 'Uma alface-de-cordeiro e meio quilo de maçãs, as azedas, para o bolo.' } },
  { id: 'je-ein-kilo', cesta: { karotten: 1, kartoffeln: 1 },
    A0: { de: 'Ein Kilo Karotten und ein Kilo Kartoffeln.', pt: 'Um quilo de cenouras e um quilo de batatas.' },
    B1: { de: 'Je ein Kilo Karotten und Kartoffeln, bitte.', pt: 'Um quilo de cada: cenouras e batatas, por favor.' } },
]

// Fregueses fixos: sempre o mesmo pedido. Depois de dois atendimentos certos, só dizem "o de sempre".
export interface Fregues { id: string; nome: string; cesta: Cesta; jeito: string }
export const FREGUESES: Fregues[] = [
  { id: 'casa-frau-riedle', nome: 'Frau Riedle', cesta: { aepfel: 1, walnuesse: 1 }, jeito: 'aposentada, faz bolo de maçã com nozes todo sábado' },
  { id: 'casa-herr-kaltenbach', nome: 'Herr Kaltenbach', cesta: { kartoffeln: 2, karotten: 0.5 }, jeito: 'cozinheiro de uma Gasthaus, tem pressa' },
  { id: 'casa-gerda-dorn', nome: 'Gerda Dorn', cesta: { orangen: 1, radieschen: 1 }, jeito: 'professora, conversa enquanto escolhe' },
]

export const FREGUES_NPCS = Object.fromEntries(FREGUESES.map(f => [f.id, { nome: f.nome, papel: `freguesa(o) da banca: ${f.jeito}`, lingua: 'de' }]))

const fmtQ = (p: Produto, q: number) => p.unidade === 'kg' ? (q === 0.5 ? 'ein Pfund' : `${String(q).replace('.', ',')} Kilo`) : `${q}`

export function pedidoDoFregues(f: Fregues, nivel: 'A0' | 'B1', habitual: boolean): { de: string; pt: string } {
  if (habitual) return nivel === 'A0'
    ? { de: `Hallo! Wie immer, bitte.`, pt: 'Oi! O de sempre, por favor.' }
    : { de: `Guten Morgen! Das Übliche – Sie wissen ja schon.`, pt: 'Bom dia! O de sempre; você já sabe.' }
  const partes = Object.entries(f.cesta).map(([id, q]) => { const p = PRODUTOS.find(x => x.id === id)!; return `${fmtQ(p, q)} ${p.nome}` })
  return { de: `${partes.join(' und ')}, bitte. Das nehme ich jede Woche.`, pt: `${Object.entries(f.cesta).map(([id, q]) => { const p = PRODUTOS.find(x => x.id === id)!; return `${p.unidade === 'kg' ? `${q} kg de` : `${q} de`} ${p.glosa}` }).join(' e ')}, por favor. Levo isso toda semana.` }
}

export const totalDe = (c: Cesta) => Math.round(Object.entries(c).reduce((s, [id, q]) => s + (PRODUTOS.find(p => p.id === id)?.preco || 0) * q, 0) * 100) / 100
export const mesmaCesta = (a: Cesta, b: Cesta) => {
  const ks = new Set([...Object.keys(a), ...Object.keys(b)].filter(k => (a[k] || 0) > 0 || (b[k] || 0) > 0))
  return [...ks].every(k => Math.abs((a[k] || 0) - (b[k] || 0)) < 1e-9)
}
// O freguês paga com a menor nota que cobre a conta.
export const notaPara = (total: number) => [5, 10, 20, 50].find(n => n >= total) || Math.ceil(total)
export const euroDe = (v: number) => `${v.toFixed(2).replace('.', ',')} €`

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }

// Opções de troco: a certa, uma com 1 € a menos e uma confundindo a conta com o troco.
export function opcoesTroco(total: number): { valores: number[]; certa: number } {
  const nota = notaPara(total), troco = Math.round((nota - total) * 100) / 100
  const erradas = [Math.round((troco - 1) * 100) / 100, total].filter(v => v >= 0 && v !== troco)
  const extra = Math.round((troco + 1) * 100) / 100
  const vals = [troco, ...erradas, extra].filter((v, i, a) => a.indexOf(v) === i).slice(0, 3)
  return { valores: vals, certa: 0 }
}

export interface Cliente { chave: string; fregues?: string; pedido?: string; cesta: Cesta }

export const POR_TURNO = 3

// Quem aparece no turno do dia: um freguês fixo (rodízio) e dois pedidos avulsos. Determinístico.
export function clientesDoDia(dia: string): Cliente[] {
  const h = hash(dia)
  const f = FREGUESES[h % FREGUESES.length]
  const a = PEDIDOS[(h >>> 3) % PEDIDOS.length]
  let b = PEDIDOS[(h >>> 7) % PEDIDOS.length]
  if (b.id === a.id) b = PEDIDOS[(PEDIDOS.indexOf(a) + 1) % PEDIDOS.length]
  return [
    { chave: `${dia}:0`, pedido: a.id, cesta: a.cesta },
    { chave: `${dia}:1`, fregues: f.id, cesta: f.cesta },
    { chave: `${dia}:2`, pedido: b.id, cesta: b.cesta },
  ]
}

export interface BancaState {
  turnos: Record<string, { chave: string; certo: boolean }[]> // dia → atendimentos
  servidos: Record<string, number> // freguês fixo → atendimentos certos
}
export const emptyBanca = (): BancaState => ({ turnos: {}, servidos: {} })

export const habitual = (st: BancaState, fregues: string) => (st.servidos[fregues] || 0) >= 2
export const turnosFeitos = (st: BancaState) => Object.values(st.turnos).filter(t => t.length >= POR_TURNO).length

export const STANDPLATZ = 'casa-standplatz'
export const PRECO_PONTO = 30
export const TURNOS_PARA_COMPRAR = 4
export const STAND_ITEMS: ItemDef[] = [
  { id: STANDPLATZ, kind: 'documento', nome: 'Standplatz auf dem Münstermarkt', glosa: 'o ponto da banca no mercado da Münsterplatz (seu)', origem: 'frau-yilmaz', usos: ['casa'], raridade: 'raro', protegido: true, unico: true },
]

export const eDono = (inv: Inventory) => count(inv, STANDPLATZ) > 0
// Quanto um atendimento certo rende: cobrindo turno, a Frau Yilmaz paga 2 € por freguês; dono, metade da venda.
export const ganhoDe = (inv: Inventory, total: number) => eDono(inv) ? Math.ceil(total / 2) : 2

export type Atendimento = { ok: true; st: BancaState; inv: Inventory; ganho: number } | { ok: false; st: BancaState; inv: Inventory; motivo: string }

// Fecha um atendimento: só conta uma vez por cliente do dia. Certo = cesta igual e troco certo.
export function atender(st: BancaState, inv: Inventory, cat: Catalog, c: Cliente, cesta: Cesta, troco: number): Atendimento {
  const dia = c.chave.split(':')[0]
  const feitos = st.turnos[dia] || []
  if (feitos.some(x => x.chave === c.chave)) return { ok: false, st, inv, motivo: 'esse freguês já foi atendido hoje' }
  const total = totalDe(c.cesta)
  const certo = mesmaCesta(cesta, c.cesta) && Math.abs(troco - (notaPara(total) - total)) < 1e-9
  let inv2 = inv, ganho = 0
  if (certo) {
    ganho = ganhoDe(inv, total)
    const r = applyOp(inv, { id: `casa:banca:${c.chave}`, kind: 'obter', add: { euro: ganho } }, cat)
    if (r.ok === false) return { ok: false, st, inv, motivo: r.motivo }
    inv2 = r.inv
  }
  const servidos = certo && c.fregues ? { ...st.servidos, [c.fregues]: (st.servidos[c.fregues] || 0) + 1 } : st.servidos
  const dias = Object.keys(st.turnos).sort().slice(-59)
  const turnos = Object.fromEntries(dias.map(k => [k, st.turnos[k]]))
  turnos[dia] = [...feitos, { chave: c.chave, certo }]
  return { ok: true, st: { turnos, servidos }, inv: inv2, ganho }
}

export function comprarPonto(st: BancaState, inv: Inventory, cat: Catalog): OpResult {
  if (eDono(inv)) return { ok: true, inv, repetida: true }
  if (turnosFeitos(st) < TURNOS_PARA_COMPRAR) return { ok: false, inv, motivo: `a Frau Yilmaz quer ver você em ${TURNOS_PARA_COMPRAR} turnos completos antes` }
  if (count(inv, 'euro') < PRECO_PONTO) return { ok: false, inv, motivo: `faltam ${PRECO_PONTO - count(inv, 'euro')} €` }
  return applyOp(inv, { id: 'casa:banca:compra', kind: 'comprar', remove: { euro: PRECO_PONTO }, add: { [STANDPLATZ]: 1 } }, cat)
}

// ---------- gravação ----------
export const BANCA_PATH = 'rpg/casa/banca'
export function cleanBanca(x: unknown): BancaState {
  const v = x as BancaState | null
  if (!v || typeof v !== 'object') return emptyBanca()
  const turnos: BancaState['turnos'] = {}
  for (const [k, xs] of Object.entries(v.turnos || {})) if (Array.isArray(xs)) turnos[k] = xs.filter(a => a && typeof a.chave === 'string')
  const servidos: Record<string, number> = {}
  for (const [k, n] of Object.entries(v.servidos || {})) if (typeof n === 'number') servidos[k] = n
  return { turnos, servidos }
}
// Como na casa: o estado em memória vale só enquanto a gravação está pendente (a aba desmonta ao trocar).
let recente: BancaState | null = null
let limpar: ReturnType<typeof setTimeout> | null = null
export const loadBanca = async (): Promise<BancaState> => recente || cleanBanca(await db.get(BANCA_PATH).catch(() => null))
export const saveBanca = (st: BancaState) => {
  recente = st
  db.put(BANCA_PATH, st, 300)
  if (limpar) clearTimeout(limpar)
  limpar = setTimeout(() => { recente = null; limpar = null }, 1500)
}

// Registro no mundo: o ponto (item) e os fregueses fixos (elenco). Não tem história no Diário: joga-se na aba Casa.
export const bancaPack: StoryPack = { id: 'casa-banca', items: STAND_ITEMS, npcs: FREGUES_NPCS, story: () => null }
