// Imóveis do jogador (frente "casa, imóveis e patrimônio", DC-12). O primeiro é o Kleingarten com Laube
// na Kleingartenanlage am Dietenbach (história em packs/casa-kleingarten.ts): você assume o jardim pagando
// a Ablöse ao antigo arrendatário, ou trabalhando por ela. Com a chave, o jardim vira um ciclo de jogo:
// ler o saquinho de sementes (cada uma tem sua época, e no inverno quase nada pega), plantar num canteiro,
// voltar outro dia, colher e levar a colheita para a banca do mercado (banca.ts).
// Plantar fora de época não é proibido: a semente simplesmente não brota, e o saquinho dizia isso.
// Puro e determinístico, exceto load/save no fim (rpg/casa/garten). Euro só por ação (D-91); zero XP (D-84).
import { estadoGravando } from './gravando'
import { applyOp, count, type Catalog, type Inventory, type ItemDef } from './items'

export const GARTEN_SCHLUESSEL = 'casa-garten-schluessel'
export const temGarten = (inv: Inventory) => count(inv, GARTEN_SCHLUESSEL) > 0

export interface Saat {
  id: string
  nome: string // como está no saquinho
  glosa: string
  tuete: string // o que o saquinho diz (o jogador lê para decidir)
  tueteGlosa: string
  meses: number[] // meses (1–12) em que a semente pega ao ar livre em Freiburg
  dias: number // dias de calendário até colher
  preco: number // euro pelo saquinho
  colhe: number // unidades colhidas
  ernte: string // item da colheita
  venda: number // euro por unidade, vendendo na banca como dono do ponto
}

export const SAATEN: Saat[] = [
  { id: 'knoblauch', nome: 'Knoblauch (Steckzehen)', glosa: 'alho (dentes para plantar)', tuete: 'Steckzeit: Oktober bis Dezember. Winterhart. Zehen 5 cm tief stecken.', tueteGlosa: 'Época de plantio: outubro a dezembro. Resiste ao inverno. Enterrar os dentes a 5 cm.', meses: [10, 11, 12], dias: 3, preco: 1, colhe: 3, ernte: 'casa-ernte-knoblauch', venda: 1 },
  { id: 'feldsalat', nome: 'Feldsalat', glosa: 'alface-de-cordeiro', tuete: 'Aussaat: August bis Oktober. Ernte im Winter. Verträgt leichten Frost.', tueteGlosa: 'Semeadura: agosto a outubro. Colheita no inverno. Aguenta geada leve.', meses: [8, 9, 10], dias: 3, preco: 1, colhe: 2, ernte: 'casa-ernte-feldsalat', venda: 1.5 },
  { id: 'radieschen', nome: 'Radieschen', glosa: 'rabanete', tuete: 'Aussaat: März bis September. Ernte nach vier Wochen. Nicht frostfest.', tueteGlosa: 'Semeadura: março a setembro. Colheita em quatro semanas. Não aguenta geada.', meses: [3, 4, 5, 6, 7, 8, 9], dias: 2, preco: 1, colhe: 2, ernte: 'casa-ernte-radieschen', venda: 1 },
  { id: 'karotten', nome: 'Karotten', glosa: 'cenoura', tuete: 'Aussaat: März bis Juli. Lockerer, tiefer Boden.', tueteGlosa: 'Semeadura: março a julho. Solo fofo e profundo.', meses: [3, 4, 5, 6, 7], dias: 4, preco: 1, colhe: 2, ernte: 'casa-ernte-karotten', venda: 1.5 },
]
export const saatById = (id: string) => SAATEN.find(s => s.id === id)

export const ERNTE_ITEMS: ItemDef[] = [
  { id: 'casa-ernte-knoblauch', kind: 'materia', nome: 'Knoblauch aus dem Garten', glosa: 'alho do seu jardim', origem: 'casa-garten', usos: ['casa-banca'], raridade: 'comum' },
  { id: 'casa-ernte-feldsalat', kind: 'materia', nome: 'Feldsalat aus dem Garten', glosa: 'alface-de-cordeiro do seu jardim', origem: 'casa-garten', usos: ['casa-banca'], raridade: 'comum' },
  { id: 'casa-ernte-radieschen', kind: 'materia', nome: 'Radieschen aus dem Garten', glosa: 'rabanetes do seu jardim', origem: 'casa-garten', usos: ['casa-banca'], raridade: 'comum' },
  { id: 'casa-ernte-karotten', kind: 'materia', nome: 'Karotten aus dem Garten', glosa: 'cenouras do seu jardim', origem: 'casa-garten', usos: ['casa-banca'], raridade: 'comum' },
]

export const LAUBENDACH = 'casa-melhoria-laubendach'
export const BEETE = 4 // máximo; sem o telhado novo da Laube são 3 (melhorias.ts)
export const beetesDe = (inv: Inventory) => count(inv, LAUBENDACH) > 0 ? BEETE : BEETE - 1

export interface Beet { saat: string; dia: string }
export interface GartenState {
  beete: (Beet | null)[]
  plantios: number // contador para ids de operação (idempotência por plantio)
  vendas: number
}
export const emptyGarten = (): GartenState => ({ beete: Array(BEETE).fill(null), plantios: 0, vendas: 0 })

const mesDe = (dia: string) => Number(dia.slice(5, 7))
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000)

export const naEpoca = (s: Saat, dia: string) => s.meses.includes(mesDe(dia))

export type EstadoBeet =
  | { estado: 'livre' }
  | { estado: 'crescendo'; saat: Saat; faltam: number }
  | { estado: 'pronto'; saat: Saat }
  | { estado: 'perdido'; saat: Saat } // plantado fora de época: não brotou

export function estadoBeet(b: Beet | null, hoje: string): EstadoBeet {
  if (!b) return { estado: 'livre' }
  const saat = saatById(b.saat)
  if (!saat) return { estado: 'livre' }
  const passou = diasEntre(b.dia, hoje)
  if (!naEpoca(saat, b.dia)) return passou >= 1 ? { estado: 'perdido', saat } : { estado: 'crescendo', saat, faltam: saat.dias - passou }
  return passou >= saat.dias ? { estado: 'pronto', saat } : { estado: 'crescendo', saat, faltam: saat.dias - passou }
}

export type GartenResult = { ok: true; st: GartenState; inv: Inventory } | { ok: false; motivo: string }

// Plantar paga o saquinho com euro. Fora de época vale (o jogador decide), mas não brota.
export function plantar(st: GartenState, inv: Inventory, cat: Catalog, ix: number, saatId: string, hoje: string): GartenResult {
  if (!temGarten(inv)) return { ok: false, motivo: 'Você ainda não tem um jardim.' }
  const saat = saatById(saatId)
  if (!saat) return { ok: false, motivo: 'Semente desconhecida.' }
  if (ix < 0 || ix >= beetesDe(inv) || st.beete[ix]) return { ok: false, motivo: 'Esse canteiro não está livre.' }
  const r = applyOp(inv, { id: `casa:saat:${ix}:${hoje}:${st.plantios}`, kind: 'comprar', remove: { euro: saat.preco } }, cat)
  if (r.ok === false) return { ok: false, motivo: `O saquinho custa ${saat.preco} €.` }
  const beete = st.beete.slice()
  beete[ix] = { saat: saat.id, dia: hoje }
  return { ok: true, st: { ...st, beete, plantios: st.plantios + 1 }, inv: r.inv }
}

// Colher o que está pronto, ou limpar o canteiro perdido.
export function colher(st: GartenState, inv: Inventory, cat: Catalog, ix: number, hoje: string): GartenResult {
  const b = st.beete[ix] ?? null
  const e = estadoBeet(b, hoje)
  if (e.estado === 'livre' || e.estado === 'crescendo') return { ok: false, motivo: 'Ainda não há o que colher aqui.' }
  const beete = st.beete.slice()
  beete[ix] = null
  if (e.estado === 'perdido') return { ok: true, st: { ...st, beete }, inv }
  const r = applyOp(inv, { id: `casa:ernte:${ix}:${b!.dia}:${b!.saat}`, kind: 'obter', add: { [e.saat.ernte]: e.saat.colhe } }, cat)
  if (r.ok === false) return { ok: false, motivo: r.motivo }
  return { ok: true, st: { ...st, beete }, inv: r.inv }
}

// Levar a colheita para a banca: como dono do ponto, o preço cheio; cobrindo o turno, a Frau Yilmaz
// compra pela metade para revender.
export function valorColheita(inv: Inventory, dono: boolean): number {
  dono = dono || compraColheitaCheia(inv)
  const v = SAATEN.reduce((s, x) => s + count(inv, x.ernte) * x.venda, 0)
  return Math.floor(dono ? v : v / 2)
}

export function venderColheita(st: GartenState, inv: Inventory, cat: Catalog, dono: boolean): GartenResult & { ganho?: number } {
  const remove: Record<string, number> = {}
  for (const s of SAATEN) if (count(inv, s.ernte) > 0) remove[s.ernte] = count(inv, s.ernte)
  if (!Object.keys(remove).length) return { ok: false, motivo: 'Não há colheita para levar.' }
  const ganho = valorColheita(inv, dono)
  const r = applyOp(inv, { id: `casa:verkauf:${st.vendas}`, kind: 'vender', remove, add: ganho > 0 ? { euro: ganho } : undefined }, cat)
  if (r.ok === false) return { ok: false, motivo: r.motivo }
  return { ok: true, st: { ...st, vendas: st.vendas + 1 }, inv: r.inv, ganho }
}

export function cleanGarten(raw: unknown): GartenState {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<GartenState>
  const beete = Array.from({ length: BEETE }, (_, i) => {
    const b = Array.isArray(o.beete) ? o.beete[i] : null
    return b && typeof b === 'object' && typeof b.saat === 'string' && saatById(b.saat) && /^\d{4}-\d{2}-\d{2}$/.test(String(b.dia)) ? { saat: b.saat, dia: b.dia } : null
  })
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0)
  return { beete, plantios: n(o.plantios), vendas: n(o.vendas) }
}

export const GARTEN_PATH = 'rpg/casa/garten'
const mem = estadoGravando(GARTEN_PATH, cleanGarten)
export const loadGarten = mem.load
export const saveGarten = mem.save

// ---------- Loja na Altstadt (packs/casa-laden.ts) ----------
// Um ponto vazio na Konviktstraße, pelo programa de uso temporário da cidade: você não paga aluguel
// (abstrato, como o da moradia), escolhe quem opera e recebe uma parte por dia jogado. Cada lojista muda
// o jogo de um jeito: a torrefação compra a colheita do jardim pelo preço cheio; o encadernador paga
// pouco, mas todo dia; o conserto de celular paga mais e fecha um dia em quatro.
export const LADEN_SCHLUESSEL = 'casa-laden-schluessel'
export const LADEN_THEKE = 'casa-laden-theke'

export interface Lojista { id: string; contrato: string; nome: string; negocio: string; porDia: number; falta?: (diaIx: number) => boolean; desculpa?: string; efeito: string }
export const LOJISTAS: Lojista[] = [
  { id: 'lea', contrato: 'casa-laden-vertrag-lea', nome: 'Lea Wehinger', negocio: 'Kaffeerösterei', porDia: 3, efeito: 'Compra a colheita do seu jardim pelo preço cheio, para o café da casa.' },
  { id: 'sutter', contrato: 'casa-laden-vertrag-sutter', nome: 'Herr Sutter', negocio: 'Buchbinderei', porDia: 2, efeito: 'Paga pouco, mas nunca falha.' },
  { id: 'emre', contrato: 'casa-laden-vertrag-emre', nome: 'Emre', negocio: 'Handyreparatur', porDia: 5, falta: ix => ix % 4 === 0, desculpa: 'Heute zu – die Ersatzteile hängen noch beim Zoll.', efeito: 'Paga mais, mas fecha um dia em quatro.' },
]
export const lojistaDe = (inv: Inventory) => count(inv, LADEN_SCHLUESSEL) > 0 ? LOJISTAS.find(l => count(inv, l.contrato) > 0) : undefined
export const compraColheitaCheia = (inv: Inventory) => lojistaDe(inv)?.id === 'lea'

const diaIx = (dia: string) => Math.floor(Date.parse(`${dia}T00:00:00Z`) / 864e5)

export type RendaLoja = { estado: 'sem-loja' | 'sem-lojista' | 'recebido' | 'fechado' | 'a-receber'; lojista?: Lojista; valor: number }
export function rendaDaLoja(inv: Inventory, dia: string): RendaLoja {
  if (count(inv, LADEN_SCHLUESSEL) === 0) return { estado: 'sem-loja', valor: 0 }
  const l = lojistaDe(inv)
  if (!l) return { estado: 'sem-lojista', valor: 0 }
  const valor = l.porDia + (count(inv, LADEN_THEKE) > 0 ? 1 : 0) // balcão montado: a loja vende mais
  if (inv.ops.includes(`casa:laden:${dia}`)) return { estado: 'recebido', lojista: l, valor }
  if (l.falta?.(diaIx(dia))) return { estado: 'fechado', lojista: l, valor: 0 }
  return { estado: 'a-receber', lojista: l, valor }
}

export function receberDaLoja(inv: Inventory, cat: Catalog, dia: string) {
  const r = rendaDaLoja(inv, dia)
  if (r.estado === 'recebido') return { ok: true as const, inv, repetida: true }
  if (r.estado !== 'a-receber') return { ok: false as const, inv, motivo: r.estado === 'fechado' ? `${r.lojista!.nome} não abriu hoje` : 'a loja ainda não tem quem opere' }
  return applyOp(inv, { id: `casa:laden:${dia}`, kind: 'obter', add: { euro: r.valor } }, cat)
}
