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
import { KISTEN, anuncios, type LootFala, LOOT_COLLECTIONS, MOSAICOS, MOSAICO_ESCONDIDO, POSTAIS, PRECO_VENDA, type Kiste } from './packs/loot'
import type { SkillLog } from './skills'
import { OFERTAS_FREIBURG } from './packs/objetos-freiburg'
import { ENCOMENDAS } from './packs/loot-berthier'
import { COMUNS, ENVELOPE, PRECO_GRABBEL, SONDERSTEMPEL } from './packs/loot-stempel'
import { eventById, inWindow } from './calendar'
import { TROEDEL, TROEDEL_FECHA, TROEDEL_ITEMS, type Troedel } from './packs/loot-troedel'
import { PAPEL, PAPEL_DO_LIVRO, PASSAGEM, PLANTAS, PRECO_PAPEL, fresca, prensada } from './packs/loot-herbario'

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

// ── Herbário (fatia 2): achar a planta pelo guia, prensar com papel por um dia, montar. ──

export const plantaDe = (id: string) => PLANTAS.find(p => p.id === id)

// Passagem de trem de ida e volta: vale para o dia (a volta está garantida, D-RPG "nunca preso").
export const naFranca = (inv: Inventory, dia: string) => inv.ops.includes(`loot:trem:${dia}`)
export const comprarPassagem = (inv: Inventory, dia: string, cat: Catalog) =>
  applyOp(inv, { id: `loot:trem:${dia}`, kind: 'comprar', remove: { euro: PASSAGEM } }, cat)

// Colher uma vez: a planta fresca vai para a bolsa; as francesas só em Saint-Claire (com a passagem do dia).
export function colher(inv: Inventory, id: string, dia: string, cat: Catalog): OpResult {
  const p = plantaDe(id)
  if (!p) return { ok: false, inv, motivo: 'planta desconhecida' }
  if (p.lingua === 'fr' && !naFranca(inv, dia)) return { ok: false, inv, motivo: 'essa planta cresce em Saint-Claire: pegue o trem ou peça pelo correio' }
  if (count(inv, prensada(id)) > 0) return { ok: true, inv, repetida: true }
  return applyOp(inv, { id: `loot:colher:${id}`, kind: 'obter', add: { [fresca(id)]: 1 } }, cat)
}

export const comprarPapel = (inv: Inventory, cat: Catalog) =>
  applyOp(inv, { id: `loot:papel:${inv.ops.length}`, kind: 'comprar', remove: { euro: PRECO_PAPEL }, add: { [PAPEL]: 1 } }, cat)
// Insumo alternativo: as páginas grossas do livro de receitas velho (achado numa caixa da calçada).
export const papelDoLivro = (inv: Inventory, cat: Catalog) =>
  applyOp(inv, { id: `loot:papel-livro:${inv.ops.length}`, kind: 'usar', remove: { 'loot-kochbuch': 1 }, add: { [PAPEL]: PAPEL_DO_LIVRO } }, cat)

// Prensar: consome a planta fresca e uma folha agora; a planta seca fica pronta a partir do dia seguinte.
const prensaOp = (id: string) => `loot:prensar:${id}:`
export function diaPrensado(inv: Inventory, id: string): string | null {
  const op = inv.ops.find(o => o.startsWith(prensaOp(id)))
  return op ? op.slice(prensaOp(id).length) : null
}
export function prensar(inv: Inventory, id: string, dia: string, cat: Catalog): OpResult {
  const ja = diaPrensado(inv, id)
  if (ja) return { ok: true, inv, repetida: true }
  return applyOp(inv, { id: `${prensaOp(id)}${dia}`, kind: 'usar', remove: { [fresca(id)]: 1, [PAPEL]: 1 } }, cat)
}
export const prontaEm = (inv: Inventory, id: string, dia: string) => { const d = diaPrensado(inv, id); return d != null && diaIndex(dia) > diaIndex(d) }
export function retirar(inv: Inventory, id: string, dia: string, cat: Catalog): OpResult {
  if (!diaPrensado(inv, id)) return { ok: false, inv, motivo: 'essa planta não está na prensa' }
  if (!prontaEm(inv, id, dia)) return { ok: false, inv, motivo: 'ainda úmida: volte amanhã' }
  return applyOp(inv, { id: `loot:retirar:${id}`, kind: 'obter', add: { [prensada(id)]: 1 } }, cat)
}
export const naPrensa = (inv: Inventory) => PLANTAS.filter(p => diaPrensado(inv, p.id) && !inv.ops.includes(`loot:retirar:${p.id}`))

// Correio: a Madame Berthier manda uma planta francesa já prensada em troca de um postal repetido da Greta.
export function repetidoDaGreta(inv: Inventory): string | null {
  return POSTAIS.map(p => p.item).find(id => count(inv, id) >= 2) || null
}
export function correio(inv: Inventory, id: string, cat: Catalog): OpResult {
  const p = plantaDe(id)
  if (!p || p.lingua !== 'fr') return { ok: false, inv, motivo: 'pelo correio só vêm as plantas de Saint-Claire' }
  if (count(inv, prensada(id)) > 0) return { ok: true, inv, repetida: true }
  const dup = repetidoDaGreta(inv)
  if (!dup) return { ok: false, inv, motivo: 'a Madame Berthier coleciona postais de Freiburg: você precisa de um postal repetido da Greta' }
  return applyOp(inv, { id: `loot:correio:${id}`, kind: 'trocar', remove: { [dup]: 1 }, add: { [prensada(id)]: 1 } }, cat)
}

// ── Mural "Gesucht" (fatia 3): um comprador por dia, pagando mais que o antiquário. ──
export function anuncioDoDia(dia: string) {
  const i = diaIndex(dia)
  const lista = anuncios(POSTAIS[(i + 4) % 5])
  return lista[i % lista.length]
}
export const atendeu = (inv: Inventory, dia: string) => inv.ops.includes(`loot:anuncio:${dia}`)
// O que da bolsa serve para o anúncio ("aller Art": qualquer postal antigo serve para o café).
export const servem = (inv: Inventory, dia: string) => (anuncioDoDia(dia).aceita || [anuncioDoDia(dia).item]).filter(id => count(inv, id) > 0)
export function atender(inv: Inventory, dia: string, cat: Catalog, item?: string): OpResult {
  const a = anuncioDoDia(dia)
  const ok = a.aceita || [a.item]
  const it = item ?? ok.find(id => count(inv, id) > 0) ?? a.item
  if (!ok.includes(it)) return { ok: false, inv, motivo: 'o anúncio não pede isso' }
  return applyOp(inv, { id: `loot:anuncio:${dia}`, kind: 'vender', remove: { [it]: 1 }, add: { euro: a.preco } }, cat)
}

// ── Trödelstand (fatia 4): pechinchar em alemão. ──
// Um objeto por dia, preço de turista. Comprar pelo preço pedido sempre dá. Pechinchar são três falas (abrir,
// achar o defeito, oferecer); cada uma acertada de primeira tira um terço da distância entre o pedido e o alvo.
// Com Barganha 1 ou mais e pelo menos dois acertos, ele tira mais um euro. O resultado fica gravado como uma
// operação do dia (sem item): recarregar a página não deixa pechinchar de novo.
const CAT_UNICOS = new Set(TROEDEL_ITEMS.filter(d => d.unico).map(d => d.id))
export function troedelDoDia(dia: string, inv?: Inventory): Troedel {
  const i = diaIndex(dia)
  for (let k = 0; k < TROEDEL.length; k++) {
    const t = TROEDEL[(i + k) % TROEDEL.length]
    // peça única já comprada não volta para a banca: entra a seguinte da rotação
    if (!inv || !CAT_UNICOS.has(t.item) || !inv.ops.some(o => o.startsWith('loot:troedel:') && o.endsWith(`:${t.item}`))) return t
  }
  return TROEDEL[i % TROEDEL.length]
}

export function precoPechinchado(t: Troedel, acertos: number, barganha = 0): number {
  const k = Math.max(0, Math.min(3, Math.floor(acertos)))
  const p = t.preco - Math.round((t.preco - t.alvo) * k / 3)
  return barganha >= 1 && k >= 2 ? p - 1 : p
}
const PECH = (dia: string) => `loot:pechinchar:${dia}:`
const FALA = (dia: string, passo: number) => `loot:pechincha:${dia}:${passo}:`
export function precoCombinado(inv: Inventory, dia: string): number | null {
  const op = inv.ops.find(o => o.startsWith(PECH(dia)))
  return op ? Number(op.slice(PECH(dia).length)) : null
}
// Cada fala grava se saiu de primeira já no primeiro clique: recarregar ou trocar de aba no meio da conversa não
// apaga um erro, e a conversa recomeça de onde parou.
export function responderFala(inv: Inventory, dia: string, passo: number, dePrimeira: boolean, cat: Catalog): OpResult {
  if (inv.ops.some(o => o.startsWith(FALA(dia, passo)))) return { ok: true, inv, repetida: true }
  return applyOp(inv, { id: `${FALA(dia, passo)}${dePrimeira ? 1 : 0}`, kind: 'obter' }, cat)
}
export const falasFeitas = (inv: Inventory, dia: string): boolean[] =>
  [0, 1, 2].map(i => inv.ops.find(o => o.startsWith(FALA(dia, i)))).filter((o): o is string => !!o).map(o => o.endsWith(':1'))
export const acertosDoDia = (inv: Inventory, dia: string) => falasFeitas(inv, dia).filter(Boolean).length
export function pechinchar(inv: Inventory, dia: string, barganha: number, cat: Catalog): OpResult {
  if (precoCombinado(inv, dia) != null) return { ok: true, inv, repetida: true }
  if (falasFeitas(inv, dia).length < 3) return { ok: false, inv, motivo: 'a conversa ainda não acabou' }
  return applyOp(inv, { id: `${PECH(dia)}${precoPechinchado(troedelDoDia(dia, inv), acertosDoDia(inv, dia), barganha)}`, kind: 'obter' }, cat)
}
export const comprouTroedel = (inv: Inventory, dia: string) => inv.ops.some(o => o.startsWith(`loot:troedel:${dia}:`))
export function comprarTroedel(inv: Inventory, dia: string, cat: Catalog): OpResult {
  const t = troedelDoDia(dia, inv)
  if (comprouTroedel(inv, dia)) return { ok: true, inv, repetida: true }
  const preco = precoCombinado(inv, dia) ?? t.preco
  return applyOp(inv, { id: `loot:troedel:${dia}:${t.item}`, kind: 'comprar', remove: { euro: preco }, add: { [t.item]: 1 } }, cat)
}
export function falaDoFecho(t: Troedel, acertos: number, barganha = 0) {
  const p = precoPechinchado(t, acertos) // antes do euro da Barganha
  const base = acertos >= 3 ? TROEDEL_FECHA.todos(p) : acertos >= 1 ? TROEDEL_FECHA.meio(p) : TROEDEL_FECHA.nada(p)
  const extra = precoPechinchado(t, acertos, barganha) < p
  return extra ? { de: `${base.de} ${TROEDEL_FECHA.barganha.de}`, pt: `${base.pt} ${TROEDEL_FECHA.barganha.pt}` } : base
}

// ── Encomendas da Madame Berthier (fatia 5): só no Weihnachtsmarkt. ──
// A barraca existe na janela real do mercado de Natal (calendar.ts). Cada linha da lista se entrega uma vez;
// a lista completa rende a forma de kougelhopf. Ler a linha em francês é o que diz qual objeto serve.
export function berthierNaFeira(dia: string): boolean {
  const ev = eventById('weihnachtsmarkt')
  return !!ev && inWindow(ev, new Date(`${dia}T12:00:00`))
}
export const encomendaEntregue = (inv: Inventory, item: string) => inv.ops.includes(`loot:encomenda:${item}`)
export function entregarEncomenda(inv: Inventory, dia: string, item: string, cat: Catalog): OpResult {
  if (!berthierNaFeira(dia)) return { ok: false, inv, motivo: 'a Madame Berthier só vem a Freiburg no mercado de Natal' }
  const e = ENCOMENDAS.find(x => x.item === item)
  if (!e) return { ok: false, inv, motivo: 'isso não está na lista dela' }
  const r = applyOp(inv, { id: `loot:encomenda:${item}`, kind: 'vender', remove: { [item]: 1 }, add: { euro: e.paga } }, cat)
  // a última linha entregue já traz o presente
  if (r.ok && !r.repetida && encomendaCompleta(r.inv)) { const p = receberPresente(r.inv, cat); if (p.ok) return { ...p, repetida: false } }
  return r
}
export const encomendaCompleta = (inv: Inventory) => ENCOMENDAS.every(e => encomendaEntregue(inv, e.item))
export function receberPresente(inv: Inventory, cat: Catalog): OpResult {
  if (!encomendaCompleta(inv)) return { ok: false, inv, motivo: 'ainda faltam coisas da lista' }
  return applyOp(inv, { id: 'loot:encomenda:fim', kind: 'obter', add: { 'loot-kougelhopf-form': 1 } }, cat)
}

// ── Caixa de envelopes da Frau Wössner (fatia 6): raridade por descoberta. ──
// Três envelopes por dia, um com carimbo especial (rotação fixa). Escolher é uma vez por dia e custa 1 €; o que
// decide é ler o carimbo. Com Avaliação 1 ou mais, um dos comuns aparece riscado (você nota que é só data e hora).
export function grabbelDoDia(dia: string) {
  const i = diaIndex(dia)
  const especial = SONDERSTEMPEL[i % SONDERSTEMPEL.length]
  const comuns = [COMUNS[i % COMUNS.length], COMUNS[(i + 1) % COMUNS.length]]
  const fala: LootFala = {
    fala: 'Drei alte Briefe, ein Euro pro Griff. Einer hat einen Sonderstempel – aber welcher?',
    glosa: 'Três cartas velhas, um euro por tentativa. Uma tem carimbo especial, mas qual?',
    pergunta: 'Qual envelope você tira?',
    opcoes: [especial.texto, ...comuns.map(c => c.texto)], certa: 0,
    porque: [especial.porque, ...comuns.map(c => c.porque)], npc: 'loot-frau-woessner',
  }
  return { especial, fala }
}
export const descartavelPorAvaliacao = (avaliacao: number): number | null => (avaliacao >= 1 ? 1 : null)
export const grabbelFeito = (inv: Inventory, dia: string) => inv.ops.includes(`loot:grabbel:${dia}`)
export function grabbeln(inv: Inventory, dia: string, escolha: number, cat: Catalog): OpResult {
  const { especial, fala } = grabbelDoDia(dia)
  if (!(escolha >= 0 && escolha < fala.opcoes.length)) return { ok: false, inv, motivo: 'envelope inexistente' }
  const item = escolha === fala.certa ? especial.item : ENVELOPE
  return applyOp(inv, { id: `loot:grabbel:${dia}`, kind: 'comprar', remove: { euro: PRECO_GRABBEL }, add: { [item]: 1 } }, cat)
}
