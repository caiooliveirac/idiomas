// Recuperação local, sem IA, rede, relógio, estado do jogador ou recompensas.
// O Diretor monta a consulta de acordo com contexto e guarda apenas os ids.
import { validarEntradas, type Padrao } from './schema'
export * from './schema'

const arquivos = import.meta.glob('../../../data/rpg/biblioteca/*.json', { eager: true, import: 'default' })
const entradas = Object.entries(arquivos).flatMap(([arq, dado]) => {
  if (!Array.isArray(dado)) throw new Error(`Biblioteca: ${arq} não contém uma lista`)
  return dado
}) as Padrao[]

const comparar = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0
function congelar<T>(x: T): T {
  if (x && typeof x === 'object') {
    Object.values(x).forEach(congelar)
    Object.freeze(x)
  }
  return x
}
export const CATALOGO: readonly Padrao[] = congelar(entradas.sort((a, b) => comparar(a.id, b.id)))
const porId = new Map(CATALOGO.map(p => [p.id, p]))
export const padraoPorId = (id: string): Padrao | undefined => porId.get(id)
export const validarCatalogo = (dados: unknown = CATALOGO): string[] => validarEntradas(dados)

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
const palavras = (s: string) => normalizar(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
const tagNormalizada = (s: string) => normalizar(s).replace(/[\s_]+/g, '-')
const campoTexto = (x: unknown): string => typeof x === 'string' || typeof x === 'number' ? String(x) :
  x && typeof x === 'object' ? Object.values(x).map(campoTexto).join(' ') : ''
const indice = CATALOGO.map(p => ({
  p,
  tags: new Set([p.natureza, p.tom, p.duracao, p.ritmo, ...p.modalidade, ...p.payoff,
    ...p.requisito, ...p.tipoEscolha, ...p.tags, ...p.aprendizagem.cefr].map(tagNormalizada)),
  texto: palavras(campoTexto({ ...p, fontes: p.fontes.map(({ tipo, nota, acesso }) => ({ tipo, nota, acesso })) })),
  destaque: palavras(p.nome + ' ' + p.id + ' ' + p.referencias.map(r => r.obra + ' ' + r.ano).join(' ')),
}))

type Filtro = string | readonly string[]
export interface ConsultaPadroes {
  natureza?: Filtro
  tom?: Filtro
  modalidade?: Filtro
  duracao?: Filtro
  tags?: readonly string[]
  texto?: string
  excluir?: readonly string[]
  n?: number
  seed?: string | number
}

const valores = (f?: Filtro) => (typeof f === 'string' ? [f] : f || []).map(tagNormalizada).filter(Boolean)
const combina = (quer: readonly string[], tem: readonly string[]) =>
  !quer.length || quer.some(v => tem.some(t => tagNormalizada(t) === v))

// FNV-1a de seed + id, com mistura final. Não usa Math.random nem localeCompare.
function desempate(seed: string | number, id: string): number {
  let h = 2166136261
  for (const c of `${seed}\0${id}`) h = Math.imul(h ^ c.codePointAt(0)!, 16777619)
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

/** Facetas explícitas são restrições (AND entre facetas, OR dentro de uma).
 * Texto exige todos os termos, sem acentos, e privilegia nome/obra.
 * Tags são intenção contextual: ao menos uma sobreposição, mais acertos = maior
 * relevância. Excluir ids recentes permite ao Diretor controlar repetição.
 * Semente só ordena empates; não promove candidato irrelevante.
 */
export function buscarPadroes(consulta: ConsultaPadroes = {}): Padrao[] {
  const { n = 10, seed = 0 } = consulta
  const limite = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0
  if (!limite) return []
  const natureza = valores(consulta.natureza), tom = valores(consulta.tom)
  const modalidade = valores(consulta.modalidade), duracao = valores(consulta.duracao)
  const termos = [...new Set(palavras(consulta.texto || ''))]
  const tags = [...new Set(valores(consulta.tags))]
  const excluir = new Set(consulta.excluir)
  return indice.flatMap(({ p, tags: indexadas, texto, destaque }) => {
    if (excluir.has(p.id) || !combina(natureza, [p.natureza]) || !combina(tom, [p.tom]) ||
        !combina(modalidade, p.modalidade) || !combina(duracao, [p.duracao])) return []
    const sobreposicao = tags.filter(t => indexadas.has(t)).length
    if (tags.length && !sobreposicao) return []
    if (!termos.every(t => texto.some(w => w.includes(t)))) return []
    const relevancia = sobreposicao * 4 + termos.filter(t => destaque.some(w => w.includes(t))).length * 2
    return [{ p, relevancia, desempate: desempate(seed, p.id) }]
  }).sort((a, b) => b.relevancia - a.relevancia || a.desempate - b.desempate || comparar(a.p.id, b.p.id))
    .slice(0, limite).map(x => x.p)
}

/** Seções editoriais do mesmo catálogo, sem ids inventados nem entradas duplicadas. */
export const ANTIPADROES = Object.freeze(CATALOGO.map(p => Object.freeze({ id: p.id, nome: p.nome, antipadrao: p.antipadrao })))
export const HOMENAGENS_SEGURAS = Object.freeze(CATALOGO.flatMap(p => p.homenagem ? [p] : []))
