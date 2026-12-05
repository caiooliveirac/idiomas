// A bancada do Herr Brandt (frente de skills e classes, direção §8, §12 e §13): atividade repetível em que
// as skills fazem diferença de verdade. Moradores trazem objetos ao antiquário: uns pedem um parecer
// ("é antigo? quanto vale?"), outros querem vender. O jogador escolhe o que examinar (os exames são poucos),
// lê marcas, etiquetas e carimbos, escuta o dono, cruza os indícios e decide: original ou reprodução, e
// quanto vale. Errar não prende ninguém (amanhã chegam outros objetos), mas custa: parecer errado não paga
// e comprar falsificação dá prejuízo.
// Teste da direção: quem já fala alemão ainda acha graça? Sim: é dedução com risco (Obra Dinn, Papers,
// Please, um programa de antiguidades), e a língua é a ferramenta: o indício decisivo está escrito.
// O que cada skill muda aqui (e é testado em bancada.test.ts):
// - Avaliação: repara sozinho em detalhes (indício "percebido", sem gastar exame) e vende melhor ao Brandt.
// - Investigação: mais exames por objeto (dá para ver tudo antes de decidir).
// - Barganha: o vendedor aceita menos; o Brandt paga mais.
// Equipamento soma à skill (skills.ts, EQUIP): a lupa e a carteirinha do arquivo, compradas com euro.
// Puro: nada aqui grava, chama rede ou paga XP (D-84, D-91). O euro é item do inventário.
import { applyOp, count, type Catalog, type Inventory, type ItemDef } from './items'
import { praticarChave, type SkillLog } from './skills'

export type Olhar = 'ler' | 'ouvir' | 'olhar'

export interface Indicio {
  id: string
  onde: string // em português: onde o jogador procura
  modo: Olhar
  de: string // o que está escrito, dito ou visto, na língua do lugar
  pt: string // glosa (pedir a glosa conta como ajuda)
  dono?: boolean // a história do dono: sempre visível, de graça (e nem sempre confiável)
  percebe?: number // só aparece de graça com Avaliação efetiva >= n ("você repara…")
}

export interface Caso {
  id: string
  tipo: 'parecer' | 'venda'
  dono: string // nome do morador (residente ou visitante)
  objeto: { de: string; pt: string }
  pede?: number // na venda: quanto o dono pede, em euro
  indicios: Indicio[]
  verdade: { autentico: boolean; valor: number; porque: string }
}

export const FAIXAS = [
  { id: 0, nome: 'até 15 €', ate: 15 },
  { id: 1, nome: '15 a 40 €', ate: 40 },
  { id: 2, nome: 'mais de 40 €', ate: Infinity },
] as const
export const faixaDe = (valor: number) => FAIXAS.findIndex(f => valor <= f.ate)

export const EXAMES_BASE = 2
export const CASOS_POR_DIA = 2
export const TAXA = 5 // parecer com original/reprodução certo
export const TAXA_FIEL = 8 // depois de 3 pareceres certos, o Brandt manda clientes que pagam mais
export const BONUS_FAIXA = 3 // acertar também a faixa de valor
export const CONFIANCA_FIEL = 3

export interface Aberto { examinados: string[]; traduzidos: string[]; veredito?: Veredito; comprou?: boolean; decidido?: boolean }
export interface Feito { dia: string; acertou: boolean; faixa: boolean; comprou: boolean }
// rodada: quando todos os objetos já passaram pela bancada, eles voltam numa rodada nova (outros donos
// trazendo peças parecidas). A taxa e a compra de cada rodada têm operação própria; as skills não sobem
// de novo pelo mesmo objeto (a chave de prática não leva a rodada). certos guarda a confiança das rodadas antigas.
export interface Bancada { abertos: Record<string, Aberto>; feitos: Record<string, Feito>; rodada?: number; certos?: number }
export interface Veredito { autentico: boolean; faixa: number }

export const emptyBancada = (): Bancada => ({ abertos: {}, feitos: {} })

// ---------- regras ----------

export const examesMax = (sk: Readonly<Record<string, number>>) => EXAMES_BASE + (sk.investigacao || 0)
export const confianca = (b: Bancada) => (b.certos || 0) + Object.values(b.feitos).filter(f => f.acertou).length
export const taxa = (b: Bancada) => (confianca(b) >= CONFIANCA_FIEL ? TAXA_FIEL : TAXA)

// O dono aceita menos a cada nível de Barganha (15 %), nunca abaixo da metade.
export const precoCompra = (c: Caso, sk: Readonly<Record<string, number>>) =>
  Math.max(Math.ceil((c.pede || 0) / 2), Math.round((c.pede || 0) * (1 - 0.15 * (sk.barganha || 0))))
// O Brandt paga uma fração do valor: mais se você sabe quanto vale (Avaliação) e sabe pedir (Barganha).
export const precoVenda = (c: Caso, sk: Readonly<Record<string, number>>) =>
  Math.max(1, Math.round(c.verdade.valor * Math.min(0.9, 0.5 + 0.1 * (sk.avaliacao || 0) + 0.05 * (sk.barganha || 0))))

export type Estado = 'dono' | 'percebido' | 'examinado' | 'fechado'
export function estados(c: Caso, a: Aberto | undefined, sk: Readonly<Record<string, number>>): { ind: Indicio; estado: Estado }[] {
  return c.indicios.map(ind => ({
    ind,
    estado: ind.dono ? 'dono' : ind.percebe ? ((sk.avaliacao || 0) >= ind.percebe ? 'percebido' : 'fechado') : a?.examinados.includes(ind.id) ? 'examinado' : 'fechado',
  }))
}
// Indícios de percepção não se examinam: sem a skill, o jogador nem sabe que existem (ficam ocultos).
export const visivel = (e: { ind: Indicio; estado: Estado }) => !(e.ind.percebe && e.estado === 'fechado')
export const restam = (c: Caso, a: Aberto | undefined, sk: Readonly<Record<string, number>>) => examesMax(sk) - (a?.examinados.length || 0)

// Dois objetos por dia, sorteados pela data (determinístico): primeiro os que você ainda não viu.
function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
export function casosDoDia(casos: readonly Caso[], dia: string, b: Bancada): Caso[] {
  const ordem = [...casos].sort((x, y) => hash(dia + x.id) - hash(dia + y.id))
  // os que já começaram hoje ficam; depois os novos; os já resolvidos só voltam quando não há nada novo
  const abertos = ordem.filter(c => b.abertos[c.id] && !b.feitos[c.id])
  const novos = ordem.filter(c => !b.abertos[c.id] && !b.feitos[c.id])
  const hoje = ordem.filter(c => b.feitos[c.id]?.dia === dia)
  return [...abertos, ...hoje, ...novos].filter((c, i, a) => a.indexOf(c) === i).slice(0, CASOS_POR_DIA)
}

// Começa uma rodada nova quando todos os objetos foram resolvidos e nenhum hoje (para o jogador ver o
// resultado do dia antes de a mesa mudar).
export function renovar(casos: readonly Caso[], b: Bancada, dia: string): Bancada {
  const feitos = Object.values(b.feitos)
  if (!casos.every(c => b.feitos[c.id]) || feitos.some(f => f.dia === dia)) return b
  return { abertos: {}, feitos: {}, rodada: (b.rodada || 0) + 1, certos: confianca(b) }
}
const opDe = (b: Bancada, c: Caso, o: string) => (b.rodada ? `bancada:r${b.rodada}:${c.id}:${o}` : `bancada:${c.id}:${o}`)

type R = { ok: true; b: Bancada; inv: Inventory; skills: SkillLog; msg: string } | { ok: false; motivo: string }
const abertoDe = (b: Bancada, id: string): Aberto => b.abertos[id] || { examinados: [], traduzidos: [] }
const comAberto = (b: Bancada, id: string, a: Aberto): Bancada => ({ ...b, abertos: { ...b.abertos, [id]: a } })

// Examinar gasta um exame. Ler e ouvir treinam Investigação; olhar o objeto treina Avaliação.
export function examinar(b: Bancada, skills: SkillLog, c: Caso, indId: string, sk: Readonly<Record<string, number>>, inv: Inventory): R {
  const ind = c.indicios.find(i => i.id === indId)
  if (!ind || ind.dono || ind.percebe) return { ok: false, motivo: 'não há o que examinar aí' }
  const a = abertoDe(b, c.id)
  if (a.decidido) return { ok: false, motivo: 'você já deu o parecer' }
  if (a.examinados.includes(indId)) return { ok: true, b, inv, skills, msg: '' }
  if (restam(c, a, sk) <= 0) return { ok: false, motivo: 'sem exames: decida com o que viu (Investigação dá mais exames)' }
  const s2 = praticarChave(skills, `bancada:${c.id}:${indId}`, [ind.modo === 'olhar' ? 'avaliacao' : 'investigacao'])
  return { ok: true, b: comAberto(b, c.id, { ...a, examinados: [...a.examinados, indId] }), inv, skills: s2, msg: '' }
}

// Pedir a glosa não custa exame, mas o parecer sai como leitura assistida.
export function traduzir(b: Bancada, c: Caso, indId: string): Bancada {
  const a = abertoDe(b, c.id)
  return a.traduzidos.includes(indId) ? b : comAberto(b, c.id, { ...a, traduzidos: [...a.traduzidos, indId] })
}

// Parecer: paga a taxa se acertar original × reprodução, e o bônus se acertar também a faixa.
// Na venda, o veredito é seu e não paga nada: é o que você usa para decidir se compra.
export function decidir(b: Bancada, skills: SkillLog, inv: Inventory, cat: Catalog, c: Caso, v: Veredito, dia: string): R {
  const a = abertoDe(b, c.id)
  if (a.decidido || b.feitos[c.id]) return { ok: false, motivo: 'você já deu o parecer' }
  const acertou = v.autentico === c.verdade.autentico
  const faixa = v.faixa === faixaDe(c.verdade.valor)
  let inv2 = inv, msg = ''
  if (c.tipo === 'parecer') {
    const paga = acertou ? taxa(b) + (faixa ? BONUS_FAIXA : 0) : 0
    if (paga) {
      const r = applyOp(inv, { id: opDe(b, c, 'taxa'), kind: 'obter', add: { euro: paga } }, cat)
      if (r.ok === false) return { ok: false, motivo: r.motivo }
      inv2 = r.inv
    }
    msg = acertou ? `${c.dono} paga ${paga} € pelo parecer.` : `${c.dono} sai desconfiado: o Herr Brandt refaz o parecer e não cobra.`
  }
  const s2 = acertou ? praticarChave(skills, `bancada:${c.id}:veredito`, ['avaliacao']) : skills
  const a2: Aberto = { ...a, veredito: v, decidido: true }
  const b2 = comAberto(b, c.id, a2)
  // a venda só termina quando você compra ou dispensa; o parecer termina aqui
  const b3 = c.tipo === 'parecer' ? { ...b2, feitos: { ...b2.feitos, [c.id]: { dia, acertou, faixa, comprou: false } } } : b2
  return { ok: true, b: b3, inv: inv2, skills: s2, msg }
}

export const itemDe = (c: Caso) => `sk-bancada-${c.id}`

// Comprar (pelo preço com Barganha) ou dispensar. Depois da compra, o Brandt revela o que é de verdade.
export function comprar(b: Bancada, skills: SkillLog, inv: Inventory, cat: Catalog, c: Caso, sk: Readonly<Record<string, number>>, dia: string): R {
  const a = abertoDe(b, c.id)
  if (c.tipo !== 'venda' || !a.decidido || b.feitos[c.id]) return { ok: false, motivo: 'não está à venda agora' }
  const preco = precoCompra(c, sk)
  if (count(inv, itemDe(c)) > 0) return { ok: false, motivo: 'você já tem um desses' }
  if (count(inv, 'euro') < preco) return { ok: false, motivo: `dinheiro insuficiente (${preco} €)` }
  const r = applyOp(inv, { id: opDe(b, c, 'compra'), kind: 'comprar', remove: { euro: preco }, add: { [itemDe(c)]: 1 } }, cat)
  if (r.ok === false) return { ok: false, motivo: r.motivo }
  const desconto = preco < (c.pede || 0)
  const s2 = desconto ? praticarChave(skills, `bancada:${c.id}:compra`, ['barganha']) : skills
  const acertou = a.veredito!.autentico === c.verdade.autentico
  return {
    ok: true, inv: r.inv, skills: s2,
    b: { ...comAberto(b, c.id, { ...a, comprou: true }), feitos: { ...b.feitos, [c.id]: { dia, acertou, faixa: a.veredito!.faixa === faixaDe(c.verdade.valor), comprou: true } } },
    msg: `Você pagou ${preco} €${desconto ? ` (pedia ${c.pede})` : ''}. O Herr Brandt olha: ${c.verdade.autentico ? 'é original' : 'é reprodução'}. ${c.verdade.porque}`,
  }
}

export function dispensar(b: Bancada, c: Caso, dia: string): Bancada {
  const a = abertoDe(b, c.id)
  if (c.tipo !== 'venda' || !a.decidido || b.feitos[c.id]) return b
  return { ...b, feitos: { ...b.feitos, [c.id]: { dia, acertou: a.veredito!.autentico === c.verdade.autentico, faixa: a.veredito!.faixa === faixaDe(c.verdade.valor), comprou: false } } }
}

// Vender ao Brandt o que você comprou (ou guardar na estante: o objeto já tem procedência).
export function vender(skills: SkillLog, inv: Inventory, cat: Catalog, c: Caso, sk: Readonly<Record<string, number>>): R | { ok: false; motivo: string } {
  if (count(inv, itemDe(c)) < 1) return { ok: false, motivo: 'você não tem esse objeto' }
  const preco = precoVenda(c, sk)
  const n = inv.ops.filter(o => o.startsWith(`bancada:venda:${c.id}:`)).length
  const r = applyOp(inv, { id: `bancada:venda:${c.id}:${n}`, kind: 'vender', remove: { [itemDe(c)]: 1 }, add: { euro: preco } }, cat)
  if (r.ok === false) return { ok: false, motivo: r.motivo }
  return { ok: true, b: emptyBancada(), inv: r.inv, skills: praticarChave(skills, `bancada:${c.id}:venda`, ['barganha']), msg: `O Herr Brandt paga ${preco} €.` }
}

// ---------- ferramentas (equipamento) ----------

export const LOJA = [
  { item: 'sk-lupe', preco: 15, quem: 'Herr Brandt', fala: { de: 'Eine gute Lupe? Fünfzehn Euro. Damit sehen Sie, was andere übersehen.', pt: 'Uma boa lupa? Quinze euros. Com ela você vê o que os outros não veem.' } },
  { item: 'sk-werkzeugkasten', preco: 20, quem: 'Frau Sommer', fala: { de: 'Mein alter Werkzeugkasten. Zwanzig Euro, und er gehört Ihnen. Gutes Werkzeug ist die halbe Arbeit.', pt: 'Minha caixa de ferramentas antiga. Vinte euros, e ela é sua. Ferramenta boa é meio trabalho feito.' } },
  { item: 'sk-leserausweis', preco: 5, quem: 'Dr. Lenz', fala: { de: 'Mit dem Leserausweis können Sie im Archiv nachschlagen. Fünf Euro im Jahr.', pt: 'Com a carteirinha de leitor você pode consultar o arquivo. Cinco euros por ano.' } },
]
export function comprarFerramenta(inv: Inventory, cat: Catalog, item: string): { ok: true; inv: Inventory } | { ok: false; motivo: string } {
  const l = LOJA.find(x => x.item === item)
  if (!l) return { ok: false, motivo: 'não vende isso' }
  if (count(inv, item) > 0) return { ok: false, motivo: 'você já tem' }
  if (count(inv, 'euro') < l.preco) return { ok: false, motivo: `dinheiro insuficiente (${l.preco} €)` }
  const r = applyOp(inv, { id: `loja:${item}`, kind: 'comprar', remove: { euro: l.preco }, add: { [item]: 1 } }, cat)
  if (r.ok === false) return { ok: false, motivo: r.motivo }
  return { ok: true, inv: r.inv }
}

export function cleanBancada(x: unknown): Bancada {
  const v = x as Bancada | null
  if (!v || typeof v !== 'object') return emptyBancada()
  const abertos: Record<string, Aberto> = {}
  for (const [k, a] of Object.entries(v.abertos || {})) if (a && Array.isArray(a.examinados)) abertos[k] = { ...a, examinados: a.examinados.filter(s => typeof s === 'string'), traduzidos: Array.isArray(a.traduzidos) ? a.traduzidos : [] }
  const feitos: Record<string, Feito> = {}
  for (const [k, f] of Object.entries(v.feitos || {})) if (f && typeof f.dia === 'string') feitos[k] = { dia: f.dia, acertou: !!f.acertou, faixa: !!f.faixa, comprou: !!f.comprou }
  return { abertos, feitos, rodada: typeof v.rodada === 'number' ? v.rodada : 0, certos: typeof v.certos === 'number' ? v.certos : 0 }
}

// Itens: as ferramentas e os objetos que dá para comprar na bancada (entram no catálogo único do mundo).
export function bancadaItems(casos: readonly Caso[]): ItemDef[] {
  return [
    { id: 'sk-lupe', kind: 'objeto', nome: 'die Lupe', glosa: 'lupa de antiquário (Avaliação +1)', origem: 'herr-brandt', usos: ['bancada'], raridade: 'comum', unico: true },
    { id: 'sk-leserausweis', kind: 'documento', nome: 'der Leserausweis', glosa: 'carteirinha de leitor do arquivo (Investigação +1)', origem: 'dr-lenz', usos: ['bancada'], raridade: 'comum', unico: true },
    ...casos.filter(c => c.tipo === 'venda').map((c): ItemDef => ({
      id: itemDe(c), kind: 'objeto', nome: c.objeto.de, glosa: c.objeto.pt + (c.verdade.autentico ? '' : ' (reprodução)'), origem: 'herr-brandt', usos: ['casa'],
      raridade: !c.verdade.autentico ? 'comum' : c.verdade.valor > 40 ? 'raro' : 'incomum', unico: true,
    })),
  ]
}
