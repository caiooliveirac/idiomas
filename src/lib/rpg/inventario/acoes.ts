import { applyOp, count, type Inventory, type Catalog, type OpResult } from '../items'
import { comprar, devolverChave, oferta, vender } from '../economia'
import { eventById, inWindow, iso } from '../calendar'
import { expor, exponiveis, lugaresDe, ondeEsta, retirar, type CasaState } from '../casa'
import { OFERTAS_FREIBURG, BREZEL, CANECA, LUPA, RECIBO } from '../packs/objetos-freiburg'
import type { Origin } from '../provenance'
import type { OfertaLocal } from './types'

export type AcaoItem = 'usar' | 'entregar' | 'expor' | 'recolher' | 'vender'
export type AcaoHistorico = AcaoItem | 'obter' | 'comprar' | 'trocar' | 'descartar' | 'recuperar' | 'operacao'
export interface ContextoPosse {
  quando: string
  lugar: string
  regiao?: string
  com?: string
  quest?: string
  titulo?: string
  evento?: string
  acao: AcaoHistorico
  item?: string // objeto de uma ação que não muda quantidade (ex.: expor, usar ferramenta)
  detalhe?: string
}
export interface Efeito {
  resultado: OpResult
  contexto: ContextoPosse
  origem?: Origin
  casa?: CasaState
  lembrar?: { npc: string; fato: string }
  mensagem?: string
}

const falha = (inv: Inventory, motivo: string): OpResult => ({ ok: false, inv, motivo })
export const opDaCompra = (inv: Inventory, item: string, dia: string) => `obj:compra:${dia}:${item}:${inv.ops.length}`
export function emReprise(o: OfertaLocal, agora: Date) {
  const e = o.evento && eventById(o.evento)
  return !!e && !inWindow(e, agora)
}
export function bloqueioCompra(inv: Inventory, cat: Catalog, o: OfertaLocal, agora: Date, reprise: boolean): string | null {
  if (emReprise(o, agora) && !reprise) return 'Fora da temporada. Abra a reprise do mercado de Natal.'
  if (cat.get(o.item)?.unico && count(inv, o.item)) return 'Você já possui esta peça única.'
  if (count(inv, 'euro') < o.preco) return `Faltam € ${o.preco - count(inv, 'euro')}. Ganhe euros nas aventuras ou no antiquário.`
  return null
}
export function comprarObjeto(inv: Inventory, cat: Catalog, id: string, op: string, agora: Date, reprise = false): Efeito {
  const o = OFERTAS_FREIBURG.find(x => x.item === id)
  const quando = iso(agora)
  if (!o) return { resultado: falha(inv, 'Não há essa oferta.'), contexto: { acao: 'comprar', quando, lugar: '' } }
  const ensaio = emReprise(o, agora)
  const titulo = o.evento ? `Mercado de Natal${ensaio ? ' · reprise' : ''}` : 'Lojas de Freiburg'
  const origem: Origin = { quando, lugar: o.lugar, regiao: 'de-altstadt', com: o.npc, quest: 'lojas-freiburg', titulo, evento: o.evento }
  const contexto: ContextoPosse = { ...origem, acao: 'comprar', item: id, detalhe: o.pfand ? `Kinderpunsch + caução da caneca (€ ${o.pfand}). Você ficou com a caneca.` : undefined }
  if (inv.ops.includes(op)) return { resultado: { ok: true, inv, repetida: true }, contexto, origem }
  const motivo = op !== opDaCompra(inv, id, quando) ? 'A bolsa mudou; tente novamente.' : bloqueioCompra(inv, cat, o, agora, reprise)
  const resultado = motivo ? falha(inv, motivo) : comprar(inv, quando, id, cat, { id: op })
  return { resultado, contexto, origem, mensagem: 'Compra concluída. Objeto e recibo na sua bolsa.' }
}

export const LUPA_MARCA = 'obj:lupa:inscricao-tasse'
export const viuInscricao = (inv: Inventory) => inv.ops.includes(LUPA_MARCA)

export const opDaAcao = (inv: Inventory, id: string, acao: AcaoItem) =>
  acao === 'vender' ? `loot:venda:${id}:${inv.ops.length}` :
  id === 'loot-schluessel' && acao === 'entregar' ? 'loot:chave:devolver' :
  id === LUPA && acao === 'usar' ? LUPA_MARCA : `obj:${acao}:${id}:${inv.ops.length}`

export interface OpcaoAcao { acao: AcaoItem; titulo: string; lugar?: string; motivo?: string; detalhe?: string }

export function acoesDoItem(inv: Inventory, cat: Catalog, id: string, casa: CasaState, avaliacao: number): OpcaoAcao[] {
  const d = cat.get(id)
  if (!d || !count(inv, id) || id === 'euro') return []
  const onde = ondeEsta(casa, id)
  const exposto = onde ? 'Recolha a peça da exposição antes.' : undefined
  const naoConsumir = d.protegido ? 'Item protegido; use-o na missão correspondente.' : 'Este objeto não é consumível nem tem uso direto aqui.'
  const uso = id === BREZEL ? undefined : id === LUPA ? viuInscricao(inv) ? 'Você já descobriu a inscrição.' : count(inv, CANECA) ? undefined : 'Você precisa ter a caneca do Weihnachtsmarkt.' : naoConsumir
  const entrega = id === BREZEL || id === 'loot-schluessel' ? undefined : 'Não há entrega livre; siga a história no Diário se o objeto for de missão.'
  const o: OpcaoAcao[] = [
    { acao: 'usar', titulo: id === BREZEL ? 'Compartilhar a brezel no Stadtgarten' : id === LUPA ? 'Examinar a caneca com a lupa' : 'Usar', motivo: uso || exposto },
    { acao: 'entregar', titulo: id === BREZEL ? 'Oferecer à Frau Keller' : id === 'loot-schluessel' ? 'Devolver à Frau Pfaff' : 'Entregar', motivo: entrega || exposto },
  ]
  if (onde) o.push({ acao: 'recolher', titulo: 'Recolher da exposição', detalhe: 'O objeto volta à bolsa, sem mudar a quantidade.' })
  else {
    const locais = id !== BREZEL && exponiveis(inv, cat).some(x => x.id === id) ? lugaresDe(casa).filter(l => l.aceita.includes(d.kind as never)) : []
    if (!locais.length) o.push({ acao: 'expor', titulo: 'Guardar / expor em casa', motivo: id === RECIBO ? 'Monte uma moldura na Casa para expor documentos.' : 'Não é uma peça de exposição ou não cabe na sua casa.' })
    else for (const l of locais) o.push({ acao: 'expor', titulo: `Expor: ${l.glosa}`, lugar: l.id, motivo: (casa.expostos[l.id] || []).length >= l.vagas ? 'Lugar cheio.' : undefined, detalhe: 'Continua sendo seu; a peça fica à vista para receber visitas.' })
  }
  const preco = oferta(id, avaliacao)
  o.push({ acao: 'vender', titulo: preco == null ? 'Vender' : `Vender ao Herr Brandt · € ${preco}`, motivo: d.protegido ? 'Item protegido: não se vende nem se descarta.' : preco == null ? 'O antiquário não compra este objeto.' : exposto })
  return o
}

/** Todas as mudanças de posse passam por applyOp (inclusive economia.vender / devolverChave).
 * Expor/recolher não muda quantidade: casa.ts é a única fonte da posição da peça.
 * A operação sem delta registra a ação concreta de casa, não cria item ou moeda. */
export function agir(inv: Inventory, cat: Catalog, casa: CasaState, id: string, opcao: OpcaoAcao, op: string, agora: Date, avaliacao = 0): Efeito {
  const contexto: ContextoPosse = { quando: iso(agora), lugar: 'Freiburg', regiao: 'de-altstadt', acao: opcao.acao, item: id }
  if (inv.ops.includes(op) || (id === LUPA && opcao.acao === 'usar' && viuInscricao(inv))) return { resultado: { ok: true, inv, repetida: true }, contexto }
  if (op !== opDaAcao(inv, id, opcao.acao)) return { resultado: falha(inv, 'A bolsa mudou; tente novamente.'), contexto }
  const real = acoesDoItem(inv, cat, id, casa, avaliacao).find(x => x.acao === opcao.acao && x.lugar === opcao.lugar)
  if (!real || real.motivo) return { resultado: falha(inv, real?.motivo || 'Ação indisponível.'), contexto }
  if (opcao.acao === 'expor' || opcao.acao === 'recolher') {
    const r = opcao.acao === 'expor' ? expor(casa, inv, cat, opcao.lugar!, id) : { ok: true as const, st: retirar(casa, id) }
    if (r.ok === false) return { resultado: falha(inv, r.motivo), contexto }
    contexto.lugar = 'Em casa · ' + (lugaresDe(casa).find(l => l.id === (opcao.lugar || ondeEsta(casa, id)))?.glosa || 'bolsa')
    return { resultado: applyOp(inv, { id: op, kind: 'usar' }, cat), contexto, casa: r.st, mensagem: opcao.acao === 'expor' ? 'Peça exposta na sua casa.' : 'Peça recolhida para a bolsa.' }
  }
  if (opcao.acao === 'vender') {
    contexto.lugar = 'Antiquariat Brandt'; contexto.com = 'herr-brandt'
    return { resultado: vender(inv, id, avaliacao, cat), contexto, mensagem: 'Venda concluída.' }
  }
  if (opcao.acao === 'entregar' && id === 'loot-schluessel') {
    contexto.lugar = 'Bäckerei Pfaff'; contexto.com = 'loot-frau-pfaff'
    return { resultado: devolverChave(inv, cat), contexto, lembrar: { npc: 'loot-frau-pfaff', fato: 'loot-chaves' }, mensagem: 'As chaves voltaram à dona. Ela pagou o Finderlohn.' }
  }
  if (id === LUPA) {
    contexto.lugar = 'Antiquariat Brandt'; contexto.com = 'herr-brandt'
    contexto.detalhe = 'Descoberta no fundo da caneca: “Freiburg · Rathausplatz”.'
    return { resultado: applyOp(inv, { id: LUPA_MARCA, kind: 'usar' }, cat), contexto, lembrar: { npc: 'herr-brandt', fato: 'freiburg-tasse-inschrift' }, mensagem: 'Inscrição descoberta! Veja a ficha da caneca.' }
  }
  const presente = opcao.acao === 'entregar'
  contexto.lugar = 'Stadtgarten'; contexto.com = 'frau-keller'
  return {
    resultado: applyOp(inv, { id: op, kind: 'usar', remove: { [id]: 1 } }, cat), contexto,
    lembrar: { npc: 'frau-keller', fato: presente ? 'freiburg-brezel-presente' : 'freiburg-brezel-lanche' },
    mensagem: presente ? '„Danke für die Brezel!“ Ela vai lembrar do passeio.' : 'Você dividiu a brezel com a Frau Keller durante o passeio. Ela vai lembrar disso.',
  }
}
