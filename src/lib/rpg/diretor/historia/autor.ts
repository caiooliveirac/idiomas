// Ferramentas de autoria histórica, fora de familias/ (o glob só registra famílias).
// Apenas a camada cultura é fonte de afirmações históricas. Os recados, pessoas, objetos
// e deduções do caso são ficção; os rótulos acompanham inclusive a fala em alemão.
import { buscarFatos, rotulo, type BuscaFatos, type FatoCultural } from '../../cultura'
import { buscarPadroes } from '../../biblioteca'
import { LUGARES } from '../../routines'
import type { Edge, QNode } from '../../quest'
import type { PilotLine, LineVariant } from '../../pilotLines'
import { hasChunk, unitById } from '../../curriculum'
import type { Contexto, Slots, GanchoPendente, Familia, Gancho, Fato, Origem, Consequencia, Roteiro } from '../types'

export const LENZ = 'dr-lenz', BRANDT = 'herr-brandt', SOMMER = 'frau-sommer', YILMAZ = 'frau-yilmaz'
export const REGIAO = 'de-altstadt'
export const FICCAO = rotulo('ficcao')
export const loc = (id: string) => ({ id, nome: LUGARES[id].nome })
export const lugar = (id: string) => LUGARES[id].nome
export const base = { versao: 1, lingua: 'de', regiao: REGIAO, natureza: 'misterio', intensidade: 2, cooldownDias: 1,
  ofertaDias: 3, origem: { padroes: [], fatos: [] } } satisfies Partial<Familia>

export const idFato = (slug: string) => 'fato-fr-' + slug
const chave = (instancia: string, campo: string) => 'historia:' + instancia + ':' + campo
const instancia = (c: Contexto) => c.geracao?.instancia || 'ensaio'
export const dadoCaso = (c: Contexto, g: GanchoPendente | undefined, campo: string) =>
  g && c.fatos[chave(g.instancia, campo)]?.valor
export const semente = (c: Contexto, s: Slots) =>
  [c.geracao?.semente ?? 0, c.dia, s.incidente.id, s.pessoa.id, s.lugar.id, s.objeto.id].join(':')

type Consulta = Pick<BuscaFatos, 'lugar' | 'tema' | 'classe'>
/** Recupera primeiro na camada factual; cartões são só encenação e adaptação linguística
 * revisadas para um subconjunto de fatos. Nenhum cartão pode substituir um fato ausente.
 * Em retomadas, pesquisar as fontes do dia original, não trocar o fato de uma etiqueta.
 * O corte histórico usa o ano da cena; a data original nunca é posterior ao dia atual. */
export function recuperar<T>(c: Contexto, s: Slots, g: GanchoPendente | undefined,
  cartoes: Readonly<Record<string, T>>, consulta: Consulta): { fato: FatoCultural; carta: T } | null {
  if (c.lingua !== 'de' || c.regiao !== REGIAO) return null
  const anterior = dadoCaso(c, g, 'fato')
  const data = dadoCaso(c, g, 'data')
  if (g && (typeof anterior !== 'string' || typeof data !== 'string' || data > c.dia)) return null
  const fatos = buscarFatos({
    lingua: c.lingua, cidade: c.regiao, data: typeof data === 'string' ? data : c.dia,
    anoDaCena: Number(c.dia.slice(0, 4)), seed: semente(c, s), n: 100, ...consulta,
    // As cartas incluem uma versão curta A0 inclusive de enunciados canônicos B1.
    // Não filtramos a fonte pela dificuldade da sua paráfrase original.
  })
  const fato = fatos.find(f => Object.hasOwn(cartoes, f.id) && (!g || f.id === anterior))
  return fato ? { fato, carta: cartoes[fato.id] } : null
}

/** Conhecimento canônico (recibos de recompensa) e ficção persistem em namespaces distintos. */
export const conhece = (c: Contexto, f: FatoCultural) => c.fatos['conhecimento:' + f.id]?.valor === true
export function origem(c: Contexto, s: Slots, fatos: readonly FatoCultural[], mecanismos: string[], memoria = false): Origem {
  // Cada mecanismo consultado corresponde a uma ação efetivamente implementada no grafo.
  const nomes = [...mecanismos, ...(memoria ? ['bib-conhecimento-e-chave'] : [])]
  return {
    padroes: nomes.flatMap(id => buscarPadroes({ natureza: 'misterio', texto: id, n: 48, seed: semente(c, s) }).filter(p => p.id === id).map(p => p.id)),
    fatos: [...new Set(fatos.map(f => f.id))],
  }
}
export function caso(c: Contexto, g: GanchoPendente | undefined, f: FatoCultural, status: string, mais: Record<string, string | number | boolean> = {}): Fato[] {
  const raiz = String(dadoCaso(c, g, 'raiz') || g?.instancia || instancia(c))
  const dados = { fato: f.id, data: String(dadoCaso(c, g, 'data') || c.dia), raiz, status, ...mais }
  return [
    ...Object.entries(dados).map(([campo, valor]) => ({ chave: chave(instancia(c), campo), valor })),
    // A etiqueta/caderno inicial continua sendo a mesma mesmo após várias revisões.
    ...[...new Set([g?.instancia, raiz])].filter((i): i is string => !!i && i !== instancia(c))
      .map(i => ({ chave: chave(i, 'status'), valor: status })),
  ]
}
export function retorno(familia: string, s: Slots, incidente: string, texto: string, esperaDiasJogados = 1): Gancho {
  return { familia, pessoa: s.pessoa.id, lugar: s.lugar.id, objeto: s.objeto.id, incidente, texto, esperaDias: 1, esperaDiasJogados }
}

export type Bilingue = { de: string; pt: string }
type Pista = {
  curta: Bilingue
  longa: Bilingue
  pergunta: string
  opcoes: [string, string, string]
  porque: [string, string, string]
  unidades?: [string, string]
}
/** Rótulos na apresentação E no áudio, não só em metadados invisíveis. */
const rotuloDe = { documentado: 'Belegt', tradicao: 'Brauch', lenda: 'Sage', hipotese: 'Vermutung', ficcao: 'Erfunden' }
function linha(id: string, classe: keyof typeof rotuloDe, pista: Pista, modalidade: 'ler' | 'ouvir', npc?: string): PilotLine {
  const variante = (b: Bilingue, unidade: string): LineVariant => {
    // Só declarar unidades que realmente aparecem. Quando o enunciado curado usa
    // léxico novo, uma deixa breve e glosada dá suporte ao iniciante sem mudar o fato.
    const candidatas = [unidade, 'de.A1.antigamente', 'de.A1.datas', 'de.A1.guia', 'de.A1.instrucoes',
      'de.A1.favor', 'de.A2.argumentar', 'de.A1.onde', 'de.A0.saudar']
    const alvo = candidatas.find(u => unitById(u)?.chunks.some(ch => hasChunk(b.de, ch.t)))
    const fala = rotuloDe[classe] + ': ' + b.de + (alvo ? '' : modalidade === 'ouvir' ? ' Bitte noch einmal zuhören.' : ' Bitte noch einmal lesen.')
    const glosa = rotulo(classe) + ': ' + b.pt + (alvo ? '' : modalidade === 'ouvir' ? ' Por favor, escute mais uma vez.' : ' Por favor, leia mais uma vez.')
    return { fala, glosa, pergunta: pista.pergunta, opcoes: pista.opcoes, certa: 0, porque: pista.porque, ensina: [alvo || 'de.A0.saudar'] }
  }
  return { id, lingua: 'de', modalidade, npc, cena: rotulo(classe),
    nivel: {
      A0: variante(pista.curta, pista.unidades?.[0] || 'de.A1.onde'),
      B1: variante(pista.longa, pista.unidades?.[1] || 'de.B1.relato'),
    } }
}
export type Questao = Omit<Pista, 'longa'>
export const factual = (id: string, f: FatoCultural, q: Questao, mod: 'ler' | 'ouvir' = 'ler', npc?: string) =>
  linha(id, f.classe, { ...q, longa: { de: f.de, pt: f.pt } }, mod, npc)
export const ficcional = (id: string, p: Pista, mod: 'ler' | 'ouvir' = 'ler', npc?: string) => linha(id, 'ficcao', p, mod, npc)

export function etiquetar(id: string, opcoes: [Bilingue, Bilingue, Bilingue], porque: [string, string, string], npc: string): PilotLine {
  // Duas formulações guiadas. As alternativas erradas permanecem no contrato de
  // variantes, mas a tarefa de escrita compara texto digitado com o modelo certo.
  const simples: Bilingue = { de: 'Für die Ausstellung. ' + opcoes[0].de, pt: 'Para a exposição. ' + opcoes[0].pt }
  const longa: Bilingue = {
    de: opcoes[0].de.replace('Kein Original.', 'Für die Ausstellung angefertigt, kein historisches Original.'),
    pt: opcoes[0].pt.replace('Não é um original.', 'Feito para a exposição, não é original histórico.'),
  }
  const variante = (modelo: Bilingue, b1: boolean): LineVariant => ({
    fala: 'Erfundene Szene: ' + (b1 ? 'Bitte schreiben Sie eine Beschriftung, die den Zusammenhang erklärt.' : 'Bitte schreiben Sie die Beschriftung.'),
    glosa: FICCAO + ': ' + (b1 ? 'Por favor, escreva uma etiqueta que explique o contexto.' : 'Por favor, escreva a etiqueta.'),
    pergunta: 'Escreva em alemão, nesta ordem: ' + modelo.pt,
    opcoes: [modelo.de, ...opcoes.slice(1).map(o => o.de)], opcoesGlosa: [modelo.pt, ...opcoes.slice(1).map(o => o.pt)],
    certa: 0, porque, ensina: ['de.A1.datas'], // Für + destinatário/propósito da etiqueta
  })
  return { id, npc, lingua: 'de', modalidade: 'escrever', cena: FICCAO + ' · escrever uma legenda', nivel: { A0: variante(simples, false), B1: variante(longa, true) } }
}
export function acao(id: string, texto: string, para: string, acao: Edge['acao'] = 'anotar', extra: Partial<Edge> = {}): Edge {
  return { id, texto, para, acao, ...extra }
}
export function desafio(l: PilotLine, texto: string, para: string, marca?: string[], extra: Partial<Edge> = {}): Edge {
  return acao(l.id, texto, para, l.modalidade === 'falar' ? 'perguntar' : l.modalidade === 'escrever' ? 'anotar' : l.modalidade, {
    marca, desafio: { lingua: 'de', modalidade: l.modalidade, alvo: l.nivel.A0.pergunta }, ...extra,
  })
}
export function no(id: string, lugar: string, objetivo: string, saidas: Edge[], ajuda?: QNode['ajuda'], checkpoint = false): QNode {
  return { id, regiao: REGIAO, lugar, objetivo, saidas, ajuda: saidas.length ? ajuda || [
    'Compare fontes independentes antes de decidir.', 'As duas pistas têm rótulos diferentes.',
    'Separe o que está documentado do que o recado inventado diz.', 'Use a tradução na leitura ou escuta.',
    'Siga a rota do arquivo ou da conversa, sem precisar de equipamento.',
  ] : undefined, checkpoint }
}
export function finais(lugar: string, objetivos: Record<string, string>): QNode[] {
  return Object.entries(objetivos).map(([id, objetivo]) => no(id, lugar, objetivo, []))
}

/** Uma malha de duas pistas cruzadas: fichário → recado, ou depoimento → fonte.
 * Mantemos as duas descobertas no run (inclusive no checkpoint). A bancada exige skill
 * mas só substitui a coleta de uma pista, não a evidência documental. */
export function cruzar(config: {
  local: string; resumo: string; primeiro: PilotLine; recado: PilotLine; depoimento: PilotLine; consulta: PilotLine;
  pontoArquivo: string; pontoConsulta: string; depoisArquivo: string; depoisDepoimento: string;
  textoArquivo: string; textoConversa: string; textoRecado: string; textoConsulta: string;
  conclusao: string; ajudaFinal: QNode['ajuda']; decidir: Edge[];
  bancada?: { linha: PilotLine; texto: string; objetivo: string };
  memoria?: { texto: string; objetivo: string; linha: PilotLine };
  revisao?: { texto: string; linha: PilotLine };
  finais: Record<string, string>;
}): Pick<Roteiro, 'inicio' | 'nos' | 'falas'> {
  const a = config
  const flags = ['base-real', 'pista-ficticia']
  return {
    inicio: 'inicio',
    falas: [a.primeiro, a.recado, a.depoimento, a.consulta, ...(a.bancada ? [a.bancada.linha] : []), ...(a.memoria ? [a.memoria.linha] : []), ...(a.revisao ? [a.revisao.linha] : [])],
    nos: [
      no('inicio', a.local, a.resumo, [
        desafio(a.primeiro, a.textoArquivo, 'arquivo', ['base-real']),
        desafio(a.depoimento, a.textoConversa, 'depoimento', ['pista-ficticia']),
        ...(a.bancada ? [acao('bancada', a.bancada.texto, 'bancada', 'examinar', { skill: { id: 'avaliacao', nivel: 1 }, marca: ['pista-ficticia'] })] : []),
        ...(a.memoria ? [acao('lembrar-fato', a.memoria.texto, 'lembranca', 'anotar', { marca: ['base-real'] })] : []),
        ...(a.revisao ? [desafio(a.revisao.linha, a.revisao.texto, 'depoimento', ['pista-ficticia'])] : []),
      ], undefined, true),
      no('arquivo', a.pontoArquivo, a.depoisArquivo, [desafio(a.recado, a.textoRecado, 'comparar', ['pista-ficticia'])]),
      no('depoimento', a.pontoConsulta, a.depoisDepoimento, [desafio(a.consulta, a.textoConsulta, 'comparar', ['base-real'])]),
      ...(a.bancada ? [no('bancada', lugar('werkstatt'), a.bancada.objetivo, [desafio(a.bancada.linha, 'Conferir a fonte histórica', 'comparar', ['base-real'])])] : []),
      ...(a.memoria ? [no('lembranca', a.local, a.memoria.objetivo, [desafio(a.memoria.linha, 'Comparar a lembrança com o recado deste caso', 'comparar', ['pista-ficticia'])])] : []),
      no('comparar', a.local, a.conclusao, a.decidir.map(e => ({ ...e, flags: [...flags, ...(e.flags || [])] })), a.ajudaFinal, true),
      ...finais(a.local, a.finais),
    ],
  }
}
export function lembrete(c: Contexto, f: FatoCultural, l: PilotLine) {
  if (!conhece(c, f)) return undefined
  return {
    texto: 'Consultar o fato que você já descobriu no Almanaque',
    objetivo: rotulo(f.classe) + ': ' + f.texto + ' Você já conhece este contexto. Falta conferir a pista específica do caso.',
    linha: { ...l, id: 'recado-almanaque' },
  }
}
export function pausa(pessoa: string, objeto: string, extra?: Partial<Consequencia>, memoria?: { npc: string; fato: string }): Pick<Roteiro, 'recusa' | 'abandono' | 'expiracao'> {
  return {
    recusa: { texto: pessoa + ' agradece a sinceridade. ' + objeto + ' fica sob guarda, sem obrigação de voltar.', ...(memoria ? { memorias: [memoria] } : {}) },
    abandono: { texto: pessoa + ' marcou o ponto em que você parou; as pistas ficam no Diário.' },
    expiracao: { texto: pessoa + ' deixou a situação sob guarda: ' + objeto.toLowerCase() + '. Ninguém precisa perder uma tarde por causa de uma etiqueta.', ...extra },
  }
}

/** Lembranças autorais do elenco: o recibo decide a fala, não o último texto do narrador. */
export const memoriasHistoricas = (npcs: readonly string[], falas: Record<string, Bilingue>) =>
  Object.fromEntries(npcs.map(id => [id, falas]))
