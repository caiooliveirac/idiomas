// Casa do jogador (frente "casa, imóveis e patrimônio", DC-11/DC-12).
// A casa é onde a história do jogador fica à vista: cada objeto guardado tem procedência (provenance.ts) e
// um lugar na casa (prateleira, parede, parapeito). Onde você mora muda o que cabe e quem aparece:
// - a chave é o título da moradia (itens casa-schluessel-*, da história "Um apartamento só seu");
// - móveis comprados com euro (D-91, só ganho no mundo) abrem lugares novos; Barganha baixa o preço;
// - quem esteve com você numa aventura passa para visitar, olha um objeto e pergunta de onde veio:
//   responder em alemão é a parte de língua (evidência W01, zero XP, D-84).
// Puro e determinístico, exceto load/save no fim (rpg/casa/…).
import { estadoGravando } from './gravando'
import { applyOp, count, type Catalog, type Inventory, type ItemDef, type OpResult } from './items'
import type { Provenance } from './provenance'

export type Exponivel = 'objeto' | 'lembranca' | 'documento'

export interface Lugar {
  id: string
  nome: string // alemão
  glosa: string
  vagas: number
  aceita: Exponivel[]
}

export interface Moradia {
  id: string
  nome: string
  glosa: string
  chave?: string // item que dá direito a morar aqui; sem chave = o quarto inicial
  lugares: Lugar[]
  moveis: number // quantos móveis cabem
  visitas: 'poucas' | 'muitas' // muitas: duas visitas por dia
  vizinha?: string // NPC que mora no prédio e aparece todo dia
  vantagem: string // em português: o que esta casa tem de diferente, na prática
}

const L = (id: string, nome: string, glosa: string, vagas: number, aceita: Exponivel[] = ['objeto', 'lembranca']): Lugar => ({ id, nome, glosa, vagas, aceita })

export const MORADIAS: Moradia[] = [
  { id: 'wg', nome: 'WG-Zimmer in Herdern', glosa: 'quarto numa república em Herdern', moveis: 1, visitas: 'poucas',
    lugares: [L('fensterbank', 'die Fensterbank', 'parapeito da janela', 2), L('regal', 'das Regal', 'estante', 2)],
    vantagem: 'É onde você começa. Pouco espaço: dá para expor quatro coisas e montar um móvel.' },
  { id: 'altbau', nome: 'Altbau am Augustinerplatz', glosa: 'apartamento antigo no Augustinerplatz', chave: 'casa-schluessel-altbau', moveis: 2, visitas: 'muitas',
    lugares: [L('regal', 'das Regal', 'estante', 4), L('wand', 'die Wand', 'parede (fotos, plaquetas, documentos)', 3, ['lembranca', 'documento']), L('fensterbank', 'die Fensterbank am Bächle', 'parapeito sobre o Bächle', 2), L('kachelofen', 'der Kachelofen', 'fogão de azulejos de 1905', 2, ['objeto'])],
    vantagem: 'O mais bonito: muitos lugares para expor e duas visitas por dia (no centro, todo mundo passa).' },
  { id: 'neubau', nome: 'Neubau im Stühlinger', glosa: 'apartamento novo no Stühlinger', chave: 'casa-schluessel-neubau', moveis: 4, visitas: 'poucas',
    lugares: [L('regal', 'das Regal', 'estante', 4), L('wand', 'die Wand', 'parede (fotos, plaquetas, documentos)', 2, ['lembranca', 'documento'])],
    vantagem: 'O mais prático: cabem quatro móveis (o dobro dos outros), então a coleção pode crescer.' },
  { id: 'dach', nome: 'Dachwohnung in der Wiehre', glosa: 'mansarda no prédio da Frau Keller', chave: 'casa-schluessel-dach', moveis: 2, visitas: 'poucas', vizinha: 'frau-keller',
    lugares: [L('regal', 'das Regal', 'estante', 3), L('wand', 'die schräge Wand', 'parede inclinada', 2, ['lembranca', 'documento']), L('dachfenster', 'das Dachfenster', 'janela com a torre da catedral', 2)],
    vantagem: 'A Frau Keller e a Luna moram embaixo: ela passa todo dia, mesmo que você não tenha nada novo.' },
]

export const moradiaById = (id: string) => MORADIAS.find(m => m.id === id) || MORADIAS[0]

export interface Movel {
  item: string
  preco: number
  etiqueta: string // a etiqueta de preço, em alemão ("VB" = negociável)
  lugar: Lugar
}

export const MOVEIS: Movel[] = [
  { item: 'casa-movel-regalbrett', preco: 5, etiqueta: 'Regalbrett, Kiefer, 5 € VB', lugar: L('regalbrett', 'das Regalbrett', 'prateleira avulsa', 2) },
  { item: 'casa-movel-rahmen', preco: 3, etiqueta: 'Bilderrahmen, alt, 3 €', lugar: L('rahmen', 'der Bilderrahmen', 'moldura antiga', 1, ['lembranca', 'documento']) },
  { item: 'casa-movel-vitrine', preco: 18, etiqueta: 'Glasvitrine, Eiche, um 1920, 18 € VB', lugar: L('vitrine', 'die Glasvitrine', 'vitrine de vidro (protege peças raras)', 3, ['objeto']) },
]

export const MOVEL_ITEMS: ItemDef[] = [
  { id: 'casa-movel-regalbrett', kind: 'objeto', nome: 'das Regalbrett', glosa: 'prateleira de pinho (móvel)', origem: 'herr-brandt', usos: ['casa'], raridade: 'comum', unico: true },
  { id: 'casa-movel-rahmen', kind: 'objeto', nome: 'der Bilderrahmen', glosa: 'moldura antiga (móvel)', origem: 'herr-brandt', usos: ['casa'], raridade: 'comum', unico: true },
  { id: 'casa-movel-vitrine', kind: 'objeto', nome: 'die Glasvitrine', glosa: 'vitrine de carvalho, por volta de 1920 (móvel)', origem: 'herr-brandt', usos: ['casa'], raridade: 'incomum', unico: true },
]

export const isMovel = (id: string) => id.startsWith('casa-movel-')

// "VB" (Verhandlungsbasis) = preço negociável: com Barganha 1+ você consegue 20% de desconto; sem VB, não.
export function precoMovel(m: Movel, barganha: number): number {
  return barganha >= 1 && m.etiqueta.includes('VB') ? Math.ceil(m.preco * 0.8) : m.preco
}

export function comprarMovel(inv: Inventory, cat: Catalog, m: Movel, barganha: number): OpResult {
  const preco = precoMovel(m, barganha)
  if (count(inv, m.item) > 0) return { ok: true, inv, repetida: true }
  if (count(inv, 'euro') < preco) return { ok: false, inv, motivo: `faltam ${preco - count(inv, 'euro')} €` }
  return applyOp(inv, { id: `casa:movel:${m.item}`, kind: 'comprar', remove: { euro: preco }, add: { [m.item]: 1 } }, cat)
}

export interface CasaState {
  moradia: string
  moveis: string[] // móveis montados nesta casa
  expostos: Record<string, string[]> // lugar → itens
  visitas: Record<string, { npc: string; item: string; certo: boolean }[]> // dia → visitas respondidas
  certas?: number // visitas bem respondidas desde sempre (o log acima guarda só 30 dias)
}

export const emptyCasa = (): CasaState => ({ moradia: 'wg', moveis: [], expostos: {}, visitas: {} })

export function moradiasDe(inv: Inventory): Moradia[] {
  return MORADIAS.filter(m => !m.chave || count(inv, m.chave) > 0)
}

export function lugaresDe(st: CasaState): Lugar[] {
  const m = moradiaById(st.moradia)
  return [...m.lugares, ...st.moveis.map(id => MOVEIS.find(x => x.item === id)?.lugar).filter((x): x is Lugar => !!x)]
}

// O que dá para expor: lembranças sempre (até as de missão, como o mapa inteiro); objetos e documentos
// só se não estão presos a uma missão. Móveis e chaves não são exposição.
export function exponiveis(inv: Inventory, cat: Catalog): ItemDef[] {
  return Object.keys(inv.items).map(id => cat.get(id)).filter((d): d is ItemDef => !!d && !isMovel(d.id) &&
    (d.kind === 'lembranca' || ((d.kind === 'objeto' || d.kind === 'documento') && !d.protegido)))
}

export const ondeEsta = (st: CasaState, item: string) => Object.entries(st.expostos).find(([, xs]) => xs.includes(item))?.[0] || null

export type CasaResult = { ok: true; st: CasaState } | { ok: false; st: CasaState; motivo: string }

export function expor(st: CasaState, inv: Inventory, cat: Catalog, lugarId: string, item: string): CasaResult {
  const lugar = lugaresDe(st).find(l => l.id === lugarId)
  const d = cat.get(item)
  if (!lugar) return { ok: false, st, motivo: 'esse lugar não existe nesta casa' }
  if (!d || !exponiveis(inv, cat).some(x => x.id === item)) return { ok: false, st, motivo: 'você não tem esse objeto para expor' }
  if (!lugar.aceita.includes(d.kind as Exponivel)) return { ok: false, st, motivo: `${lugar.glosa}: não serve para ${d.kind === 'objeto' ? 'objetos' : d.kind === 'lembranca' ? 'lembranças' : 'documentos'}` }
  const base = retirar(st, item)
  const ali = base.expostos[lugarId] || []
  if (ali.length >= lugar.vagas) return { ok: false, st, motivo: `${lugar.glosa} está cheio (${lugar.vagas})` }
  return { ok: true, st: { ...base, expostos: { ...base.expostos, [lugarId]: [...ali, item] } } }
}

export function retirar(st: CasaState, item: string): CasaState {
  const onde = ondeEsta(st, item)
  if (!onde) return st
  return { ...st, expostos: { ...st.expostos, [onde]: st.expostos[onde].filter(x => x !== item) } }
}

export function montarMovel(st: CasaState, inv: Inventory, item: string): CasaResult {
  const m = moradiaById(st.moradia)
  if (count(inv, item) === 0 || !MOVEIS.some(x => x.item === item)) return { ok: false, st, motivo: 'você não tem esse móvel' }
  if (st.moveis.includes(item)) return { ok: true, st }
  if (st.moveis.length >= m.moveis) return { ok: false, st, motivo: `nesta casa cabem ${m.moveis} móve${m.moveis > 1 ? 'is' : 'l'}` }
  return { ok: true, st: { ...st, moveis: [...st.moveis, item] } }
}

export function desmontarMovel(st: CasaState, item: string): CasaState {
  const lugar = MOVEIS.find(x => x.item === item)?.lugar.id
  const expostos = { ...st.expostos }
  if (lugar) delete expostos[lugar] // o que estava no móvel volta para a bolsa, nada se perde
  return { ...st, moveis: st.moveis.filter(x => x !== item), expostos }
}

// Mudar de casa leva os móveis (até caber) e o que estava exposto em lugares que existem na casa nova.
export function mudar(st: CasaState, inv: Inventory, id: string): CasaResult {
  const m = MORADIAS.find(x => x.id === id)
  if (!m) return { ok: false, st, motivo: 'casa desconhecida' }
  if (m.chave && count(inv, m.chave) === 0) return { ok: false, st, motivo: 'você não tem a chave' }
  const moveis = st.moveis.slice(0, m.moveis)
  const novo: CasaState = { ...st, moradia: id, moveis, expostos: {} }
  const lugares = lugaresDe(novo)
  for (const [lid, xs] of Object.entries(st.expostos)) {
    const l = lugares.find(x => x.id === lid)
    if (l) novo.expostos[lid] = xs.slice(0, l.vagas)
  }
  return { ok: true, st: novo }
}

// ---------- visitas ----------

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }

export const expostosDe = (st: CasaState) => Object.values(st.expostos).flat()

// Quem visita hoje: quem esteve com você na origem de algum objeto exposto (as pessoas vêm ver o que
// você guardou da história com elas) e, se houver, a vizinha do prédio. Determinístico pelo dia.
export function visitantes(st: CasaState, prov: Provenance, dia: string): string[] {
  const m = moradiaById(st.moradia)
  const pessoas = [...new Set(expostosDe(st).map(id => prov[id]?.com).filter((x): x is string => !!x))].sort()
  const out: string[] = []
  if (m.vizinha) out.push(m.vizinha)
  const n = m.visitas === 'muitas' ? 2 : 1
  const resto = pessoas.filter(p => !out.includes(p))
  for (let i = 0; i < n && resto.length; i++) out.push(resto.splice(hash(`${dia}:${i}`) % resto.length, 1)[0])
  return out
}

export interface Pergunta {
  npc: string
  item: string
  fala: { de: string; pt: string }
  opcoes: { de: string; pt: string }[]
  certa: number
  resposta: { de: string; pt: string } // o que a visita diz depois do acerto
}

// "von" pede dativo: Herr → Herrn. Frau, Dr., Madame e nomes próprios não mudam.
export const dativo = (nome: string) => nome.replace(/^Herr /, 'Herrn ')

// A visita olha um objeto que veio de outra pessoa e pergunta de onde ele veio. Você responde de quem
// ganhou ou comprou: é a sua história, e a procedência guarda a resposta certa.
export function perguntaDe(st: CasaState, prov: Provenance, cat: Catalog, npcs: Record<string, { nome: string; lingua: string }>, npc: string, dia: string): Pergunta | null {
  const itens = expostosDe(st).filter(id => prov[id]?.com && prov[id].com !== npc && npcs[prov[id].com!]).sort()
  if (!itens.length) return null
  const item = itens[hash(`${dia}:${npc}`) % itens.length]
  const d = cat.get(item)!
  const dono = npcs[prov[item].com!]
  const outros = Object.entries(npcs).filter(([id, x]) => id !== prov[item].com && id !== npc && x.lingua === 'de').map(([, x]) => x.nome).sort()
  if (outros.length < 2) return null
  const a = hash(`${dia}:${item}`) % outros.length
  const errados = [outros[a], outros[(a + 1 + (hash(item) % (outros.length - 1))) % outros.length]]
  const nomes = [dono.nome, ...errados]
  const opcoes = nomes.map(n => ({ de: `Das habe ich von ${dativo(n)}.`, pt: `Ganhei/consegui com ${n}.` }))
  return {
    npc, item, certa: 0, opcoes,
    fala: { de: 'Oh, wie schön! Woher haben Sie das?', pt: `(olhando para ${d.glosa}) Ah, que bonito! De onde veio isso?` },
    resposta: { de: `Von ${dativo(dono.nome)}? Das wusste ich nicht. Das passt gut hierher!`, pt: `De ${dono.nome}? Eu não sabia. Combina com a sua casa!` },
  }
}

export function responderVisita(st: CasaState, dia: string, p: Pergunta, certo: boolean): CasaState {
  const hoje = st.visitas[dia] || []
  if (hoje.some(v => v.npc === p.npc)) return st
  // guarda só os últimos 30 dias
  const dias = Object.keys(st.visitas).sort().slice(-29)
  const visitas: CasaState['visitas'] = Object.fromEntries(dias.map(k => [k, st.visitas[k]]))
  visitas[dia] = [...hoje, { npc: p.npc, item: p.item, certo }]
  return { ...st, visitas, certas: certasDe(st) + (certo ? 1 : 0) }
}

export const certasDe = (st: CasaState) => Math.max(st.certas || 0, Object.values(st.visitas).flat().filter(v => v.certo).length)

// ---------- gravação (rpg/casa/…) ----------

export const CASA_PATH = 'rpg/casa/estado'

export function cleanCasa(x: unknown): CasaState {
  const v = x as CasaState | null
  if (!v || typeof v !== 'object' || typeof v.moradia !== 'string') return emptyCasa()
  const expostos: Record<string, string[]> = {}
  for (const [k, xs] of Object.entries(v.expostos || {})) if (Array.isArray(xs)) expostos[k] = xs.filter(s => typeof s === 'string')
  return {
    moradia: MORADIAS.some(m => m.id === v.moradia) ? v.moradia : 'wg',
    moveis: Array.isArray(v.moveis) ? v.moveis.filter(s => typeof s === 'string' && isMovel(s)) : [],
    expostos,
    visitas: v.visitas && typeof v.visitas === 'object' ? v.visitas : {},
    certas: typeof v.certas === 'number' && v.certas > 0 ? Math.floor(v.certas) : undefined,
  }
}

// O que estava exposto e saiu do inventário (vendido, usado numa receita) sai da casa ao carregar.
export function reconciliar(st: CasaState, inv: Inventory): CasaState {
  const expostos = Object.fromEntries(Object.entries(st.expostos).map(([k, xs]) => [k, xs.filter(id => count(inv, id) > 0)]))
  const moveis = st.moveis.filter(id => count(inv, id) > 0)
  const m = moradiaById(st.moradia)
  return { ...st, moradia: m.chave && count(inv, m.chave) === 0 ? 'wg' : st.moradia, moveis, expostos }
}

// O salvo tem atraso (300 ms) e a aba desmonta ao trocar: a última versão fica em memória para que
// voltar à aba antes da gravação não leia o estado antigo (e não repita uma visita já respondida).
// Só vale enquanto a gravação está pendente: depois disso, o store (que a sincronização entre aparelhos
// atualiza) volta a ser a fonte, para não gravar por cima do que outro aparelho mudou.
const casaMem = estadoGravando(CASA_PATH, cleanCasa)
export const loadCasa = casaMem.load
export const saveCasa = casaMem.save

// ---------- sublocação do quarto da WG (primeiro negócio, packs/casa-untermiete.ts) ----------

export interface Inquilino { contrato: string; nome: string; porDia: number; falta?: (diaIx: number) => boolean; desculpa?: string }

export const INQUILINOS: Inquilino[] = [
  { contrato: 'casa-vertrag-paula', nome: 'Paula', porDia: 3 },
  // paga mais, mas esquece um dia em cada três (o que ele mesmo avisou)
  { contrato: 'casa-vertrag-timo', nome: 'Timo', porDia: 5, falta: i => i % 3 === 0, desculpa: 'Sorry, war auf Tour! Morgen, versprochen.' },
]

const diaIx = (dia: string) => { const [y, m, d] = dia.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 864e5) }

export const inquilinoDe = (inv: Inventory) => INQUILINOS.find(q => count(inv, q.contrato) > 0) || null

export type Aluguel = { estado: 'sem-inquilino' | 'mora-la' | 'recebido' | 'faltou' | 'a-receber'; inquilino?: Inquilino; valor: number }

// O que o quarto rende hoje: só enquanto você mora em outro lugar, e só nos dias em que você joga.
export function aluguelDoDia(st: CasaState, inv: Inventory, dia: string): Aluguel {
  const q = inquilinoDe(inv)
  if (!q) return { estado: 'sem-inquilino', valor: 0 }
  if (st.moradia === 'wg') return { estado: 'mora-la', inquilino: q, valor: 0 }
  if (inv.ops.includes(`casa:miete:${dia}`)) return { estado: 'recebido', inquilino: q, valor: q.porDia }
  if (q.falta?.(diaIx(dia))) return { estado: 'faltou', inquilino: q, valor: 0 }
  return { estado: 'a-receber', inquilino: q, valor: q.porDia }
}

export function receberAluguel(st: CasaState, inv: Inventory, cat: Catalog, dia: string): OpResult {
  const a = aluguelDoDia(st, inv, dia)
  if (a.estado === 'recebido') return { ok: true, inv, repetida: true }
  if (a.estado !== 'a-receber') return { ok: false, inv, motivo: a.estado === 'faltou' ? `${a.inquilino!.nome} não pagou hoje` : a.estado === 'mora-la' ? 'você ainda mora no quarto' : 'o quarto não tem inquilino' }
  return applyOp(inv, { id: `casa:miete:${dia}`, kind: 'obter', add: { euro: a.valor } }, cat)
}
