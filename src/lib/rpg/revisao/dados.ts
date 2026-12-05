// Dados dos reencontros de revisão por idioma (formato "revisao/1"), em src/data/rpg/revisao/<lingua>.json.
// Política de conteúdo em dado (docs/conteudo/DECISOES.md, CT-01): quem pede o termo (perfis), quando a
// pessoa está disponível sem rotina na cidade (agendas), as falas de pedido (modelos), a lembrança de onde
// o objeto veio (evocacao), as pistas de sentido por lema (dicas) e os grupos de alternativas (grupos).
// Um idioma sem arquivo não tem reencontro (a revisão segue direta), nunca textos de outro idioma.
// Nada aqui calcula vencimento nem nota: a fila é a do FSRS e a nota sai por rateCard (README).
import type { Lugar } from '../routines'

export const FORMATO_REVISAO = 'revisao/1'
export const MODALIDADES_CENA = ['pedido-falado', 'pedido-escrito', 'identificar', 'descrever', 'compra-entrega', 'escuta'] as const
export type ModalidadeCena = typeof MODALIDADES_CENA[number]

export interface Linha { fala: string; pt: string }
export interface Modelo { A0: Linha; B1: Linha; acao: string }
export interface Dica { A0: string; B1: string; pt: string; contexto: string }
export interface Perfil {
  npc: string
  assuntos: readonly string[]
  raizes: readonly string[]
  trabalho: string
  modalidades: readonly ModalidadeCena[]
  /** Cena de trabalho, sem nomes dos possíveis alvos. */
  motivo: string
  sucesso: string
  reparo: string
}
/** Horário de convite de quem ainda não tem rotina em routines.ts (fictício e conservador). */
export interface Agenda { dias: number[]; de: number; ate: number; lugar: string | Lugar; faz: string; evento?: string }
/** {nome} = nome em português; {nomeLocal} = nome na língua do lugar. */
export interface Evocacao { eventos?: Record<string, Linha>; evento: Linha; lugar: Linha; npc: Linha; generica: Linha }

export interface DadosRevisao {
  formato: typeof FORMATO_REVISAO
  lingua: string
  notas?: string
  modelos: Record<ModalidadeCena, Modelo>
  evocacao: Evocacao
  dicas: Record<string, Dica>
  grupos: string[][]
  perfis: Perfil[]
  agendas: Record<string, Agenda>
}

const arquivos = import.meta.glob<DadosRevisao>('../../../data/rpg/revisao/*.json', { eager: true, import: 'default' })
export const REVISAO: Readonly<Record<string, DadosRevisao>> = Object.fromEntries(Object.entries(arquivos).map(([arq, d]) => {
  const nome = arq.split('/').pop()!.replace(/\.json$/, '')
  if (d.lingua !== nome) throw new Error(`revisao/${nome}.json declara língua "${d.lingua}"`)
  return [d.lingua, d]
}))
export const dadosRevisao = (lang: string): DadosRevisao | undefined => Object.hasOwn(REVISAO, lang) ? REVISAO[lang] : undefined

const texto = (x: unknown) => typeof x === 'string' && x.trim().length > 0
const linha = (l: any, onde: string, err: string[]) => { if (!texto(l?.fala) || !texto(l?.pt)) err.push(`${onde}: fala e pt são obrigatórios`) }

/**
 * Erros de forma. `revela(texto, lema)` diz se um texto entrega o lema (avaliar.revelaAlvo) e `npcs`/`rotina`
 * vêm do mundo; o teste injeta os de verdade para não criar dependência circular aqui.
 */
export function validarRevisao(d: DadosRevisao, mundo: { npcs: Record<string, { lingua: string }>; temRotina: (npc: string) => boolean; lugares: Record<string, Lugar>; revela: (s: string, lema: string) => boolean }): string[] {
  const err: string[] = []
  if (d?.formato !== FORMATO_REVISAO) return [`formato precisa ser "${FORMATO_REVISAO}"`]
  for (const m of MODALIDADES_CENA) {
    const x = d.modelos?.[m]
    if (!x) { err.push(`modelo ${m} ausente`); continue }
    linha(x.A0, `modelo ${m} A0`, err); linha(x.B1, `modelo ${m} B1`, err)
    if (!texto(x.acao)) err.push(`modelo ${m}: acao vazia`)
  }
  for (const k of ['evento', 'lugar', 'npc', 'generica'] as const) linha(d.evocacao?.[k], `evocacao ${k}`, err)
  for (const [ev, l] of Object.entries(d.evocacao?.eventos || {})) linha(l, `evocacao do evento ${ev}`, err)
  for (const [lema, x] of Object.entries(d.dicas || {})) {
    for (const c of ['A0', 'B1', 'pt', 'contexto'] as const) if (!texto(x[c])) err.push(`dica ${lema}: "${c}" vazio`)
    for (const c of ['A0', 'B1', 'contexto'] as const) if (texto(x[c]) && mundo.revela(x[c], lema)) err.push(`dica ${lema}: "${c}" entrega a resposta`)
  }
  for (const g of d.grupos || []) if (g.length < 3 || new Set(g).size !== g.length) err.push(`grupo [${g.join(', ')}]: precisa de 3+ palavras distintas`)
  const vistos = new Set<string>()
  for (const p of d.perfis || []) {
    const w = `perfil ${p.npc}`
    if (vistos.has(p.npc)) err.push(`${w}: duplicado`)
    vistos.add(p.npc)
    const npc = mundo.npcs[p.npc]
    if (!npc) err.push(`${w}: NPC fora do elenco`)
    else if (npc.lingua !== d.lingua) err.push(`${w}: NPC fala ${npc.lingua}, o arquivo é ${d.lingua}`)
    if (!p.modalidades?.length || p.modalidades.some(m => !MODALIDADES_CENA.includes(m))) err.push(`${w}: modalidades fora do vocabulário`)
    if (!p.raizes?.length || !p.assuntos?.length) err.push(`${w}: assuntos e raízes são obrigatórios`)
    for (const c of ['motivo', 'sucesso', 'reparo', 'trabalho'] as const) if (!texto(p[c])) err.push(`${w}: "${c}" vazio`)
    if (!mundo.temRotina(p.npc) && !d.agendas?.[p.npc]) err.push(`${w}: sem rotina na cidade nem agenda neste arquivo (nunca estaria disponível)`)
  }
  for (const [npc, a] of Object.entries(d.agendas || {})) {
    if (!vistos.has(npc)) err.push(`agenda ${npc}: não há perfil com este NPC`)
    if (!a.dias?.length || a.dias.some(x => !Number.isInteger(x) || x < 0 || x > 6)) err.push(`agenda ${npc}: dias de 0 (domingo) a 6`)
    if (!(a.de >= 0 && a.ate <= 24 && a.de < a.ate)) err.push(`agenda ${npc}: horário inválido`)
    if (typeof a.lugar === 'string' ? !mundo.lugares[a.lugar] : !(texto(a.lugar?.id) && texto(a.lugar?.nome) && texto(a.lugar?.de))) err.push(`agenda ${npc}: lugar inexistente ou incompleto`)
  }
  return err
}
