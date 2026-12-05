// Ronda pela cidade, coleções e comércio (frente "coleções, loot e economia", RPG-06/16/17/19, D-91).
// Regras puras e determinísticas sobre o conteúdo de packs/loot.ts. Nada aqui grava, chama rede ou paga XP:
// cada ação vira uma Op idempotente do inventário único (items.ts), com id que leva o dia quando a ação é
// diária. Então repetir um clique, recarregar ou reenviar não duplica achado, compra, troca nem venda.
//
// O loop: andar pela cidade → achar (caixa do dia, mosaico, objeto perdido) → completar álbum, trocar
// repetida, vender ou devolver → recompensa com utilidade (objeto na estante, lugar novo, dinheiro,
// alguém que lembra) → voltar amanhã para o que mudou. Sem sorteio: o que aparece em cada dia sai de uma
// rotação fixa, e cada peça de coleção tem pelo menos duas formas de conseguir.
import { applyOp, count, type Catalog, type Inventory, type OpResult } from './items'
import { montar, progress } from './collections'
import { KISTEN, LOOT_COLLECTIONS, MOSAICOS, MOSAICO_ESCONDIDO, POSTAIS, PRECO_VENDA, type Kiste } from './packs/loot'
import type { SkillLog } from './skills'
import { OFERTAS_FREIBURG } from './packs/objetos-freiburg'

// Dia do jogo = data local AAAA-MM-DD; o índice é o número de dias desde 1970 (estável e sem fuso).
export function diaIndex(dia: string): number {
  const [y, m, d] = dia.split('-').map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / 864e5)
}

export const kisteDoDia = (dia: string): Kiste => KISTEN[diaIndex(dia) % KISTEN.length]

// A banca da Frau Wössner mostra dois postais da Greta por dia; em 5 dias seguidos passam os cinco.
export function bancaDoDia(dia: string) {
  const i = diaIndex(dia)
  return [POSTAIS[i % 5], POSTAIS[(i + 2) % 5]].map(p => ({ item: p.item, preco: p.preco }))
}

// O Herr Faller tem um postal e quer outro (nunca o mesmo).
export function fallerDoDia(dia: string) {
  const i = diaIndex(dia)
  return { tem: POSTAIS[(i + 1) % 5], quer: POSTAIS[(i + 3) % 5] }
}

const mosaicoDe = (item: string) => [...MOSAICOS, MOSAICO_ESCONDIDO].find(m => m.item === item)

// O mosaico escondido só aparece depois que o caderno dos cinco foi montado.
export const escondidoAberto = (inv: Inventory) => count(inv, 'loot-mosaik-heft') > 0

export function fotografar(inv: Inventory, item: string, cat: Catalog): OpResult {
  const m = mosaicoDe(item)
  if (!m) return { ok: false, inv, motivo: 'não há mosaico assim' }
  if (m === MOSAICO_ESCONDIDO && !escondidoAberto(inv)) return { ok: false, inv, motivo: 'complete antes os mosaicos da calçada' }
  return applyOp(inv, { id: `loot:foto:${item}`, kind: 'obter', add: { [item]: 1 } }, cat)
}

// Caixa da calçada. Pegar só se a placa deixa; deixar quieta também fecha a caixa do dia.
export function pegarKiste(inv: Inventory, dia: string, cat: Catalog): OpResult {
  const k = kisteDoDia(dia)
  if (!k.livre) return { ok: false, inv, motivo: 'a placa diz que não é para levar' }
  return applyOp(inv, { id: `loot:kiste:${dia}`, kind: 'obter', add: k.item ? { [k.item]: 1 } : undefined }, cat)
}
export const deixarKiste = (inv: Inventory, dia: string, cat: Catalog) => applyOp(inv, { id: `loot:kiste:${dia}`, kind: 'obter' }, cat)
export const kisteFeita = (inv: Inventory, dia: string) => inv.ops.includes(`loot:kiste:${dia}`)

// Molho de chaves no Bächle: acha uma vez; devolver na padaria paga o Finderlohn (5 €).
export const FINDERLOHN = 5
export const acharChave = (inv: Inventory, cat: Catalog) => applyOp(inv, { id: 'loot:chave:achar', kind: 'obter', add: { 'loot-schluessel': 1 } }, cat)
export const devolverChave = (inv: Inventory, cat: Catalog) =>
  applyOp(inv, { id: 'loot:chave:devolver', kind: 'usar', remove: { 'loot-schluessel': 1 }, add: { euro: FINDERLOHN } }, cat)
export const chaveDevolvida = (inv: Inventory) => inv.ops.includes('loot:chave:devolver')

export function comprar(inv: Inventory, dia: string, item: string, cat: Catalog, loja?: { id: string }): OpResult {
  // Oferta fixa de estabelecimento: objeto + recibo entram na MESMA operação que paga o euro.
  // O chamador escolhe a oferta (e verifica o calendário), não o preço nem o recibo.
  // Postais conservam a regra diária.
  if (loja) {
    const o = OFERTAS_FREIBURG.find(x => x.item === item)
    if (!o) return { ok: false, inv, motivo: 'essa loja não vende o objeto' }
    if (inv.ops.includes(loja.id)) return { ok: true, inv, repetida: true }
    if (cat.get(item)?.unico && count(inv, item)) return { ok: false, inv, motivo: 'você já possui esta peça única' }
    return applyOp(inv, { id: loja.id, kind: 'comprar', remove: { euro: o.preco }, add: { [item]: 1, [o.recibo]: 1 } }, cat)
  }
  const o = bancaDoDia(dia).find(x => x.item === item)
  if (!o) return { ok: false, inv, motivo: 'a Frau Wössner não tem esse postal hoje' }
  return applyOp(inv, { id: `loot:compra:${dia}:${item}`, kind: 'comprar', remove: { euro: o.preco }, add: { [item]: 1 } }, cat)
}
export const comprado = (inv: Inventory, dia: string, item: string) => inv.ops.includes(`loot:compra:${dia}:${item}`)

// Uma troca por dia com o Herr Faller. Ele avisa se o postal pedido não é repetido (a troca abriria um buraco).
export function trocar(inv: Inventory, dia: string, cat: Catalog): OpResult {
  const { tem, quer } = fallerDoDia(dia)
  return applyOp(inv, { id: `loot:troca:${dia}`, kind: 'trocar', remove: { [quer.item]: 1 }, add: { [tem.item]: 1 } }, cat)
}
export const trocou = (inv: Inventory, dia: string) => inv.ops.includes(`loot:troca:${dia}`)

// Venda ao antiquário. Avaliação 1 ou mais: você recusa a primeira oferta e ele paga 50% a mais.
export function oferta(item: string, avaliacao = 0): number | null {
  const base = PRECO_VENDA[item]
  if (base == null) return null
  return avaliacao >= 1 ? Math.ceil(base * 1.5) : base
}
export function vender(inv: Inventory, item: string, avaliacao: number, cat: Catalog): OpResult {
  const v = oferta(item, avaliacao)
  if (v == null) return { ok: false, inv, motivo: 'o Herr Brandt não compra isso' }
  // id pela contagem de operações: dois cliques no mesmo estado geram a mesma operação, e a segunda não vale
  return applyOp(inv, { id: `loot:venda:${item}:${inv.ops.length}`, kind: 'vender', remove: { [item]: 1 }, add: { euro: v } }, cat)
}
export const vendaveis = (inv: Inventory) => Object.keys(inv.items).filter(id => PRECO_VENDA[id] != null)

export const colecoes = (inv: Inventory) => LOOT_COLLECTIONS.map(c => ({ def: c, ...progress(inv, c) }))
export const montarColecao = (inv: Inventory, id: string, cat: Catalog) => {
  const c = LOOT_COLLECTIONS.find(x => x.id === id)
  return c ? montar(inv, c, cat) : ({ ok: false, inv, motivo: 'coleção inexistente' } as OpResult)
}

// Skills nascem das ações (skills.ts): cada ação distinta conta uma vez. Ler mosaicos treina Investigação,
// vender itens diferentes treina Avaliação, trocar com o colecionador treina Barganha.
export function treinar(log: SkillLog, chave: string, skills: string[]): SkillLog {
  let out = log
  for (const id of skills) {
    const cur = out[id] || []
    if (cur.includes(chave)) continue
    out = { ...out, [id]: [...cur, chave] }
  }
  return out
}
