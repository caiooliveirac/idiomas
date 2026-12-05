import { lazy } from 'react'
import * as db from '../../store'
import type { EventInput } from '../../events'
import type { ArcDef } from '../arcos'
import { catalog, emptyInventory, type Inventory, type ItemDef } from '../items'
import type { PilotLevel } from '../pilot'
import type { PilotLine } from '../pilotLines'
import { cleanProvenance, registrar, type Provenance } from '../provenance'
import { ASSISTED_FROM, nodeOf, options, start, step, type Ctx, type Edge, type QNode, type QuestDef, type Run } from '../quest'
import { cleanInventory, cleanRun } from '../save'
import { iso } from '../calendar'
import type { Fala, StoryPack } from '../stories'
import {
  ACOES_1845_OFICIO, FINS_1845_OFICIO, FONTES_1845_OFICIO, ITENS_1845_OFICIO,
  SAIDA_EXTENSAO_1845_OFICIO, evento1845Oficio, lineFor1845Oficio, nos1845Oficio,
  resolverAcao1845Oficio, tarefa1845Assistida,
} from './historia-1845-oficio'

const prefixo = 'historia-1845'
export const QUEST_1845 = `${prefixo}-encomenda`
export const NOS_1845 = {
  arquivo: `${prefixo}-arquivo`, despacho: `${prefixo}-despacho`, aviso: `${prefixo}-aviso`,
  porte: `${prefixo}-porte`, testemunho: `${prefixo}-testemunho`, observar: `${prefixo}-observar`,
  decisao: `${prefixo}-decisao`, recusa: `${prefixo}-recusa`, trem: `${prefixo}-trem`,
  deposito: `${prefixo}-deposito`, voltouTrem: `${prefixo}-voltou-trem`, voltouDeposito: `${prefixo}-voltou-deposito`,
} as const
export const PISTAS_1845 = {
  aviso: `${prefixo}-pista-aviso`, porte: `${prefixo}-pista-porte`, testemunho: `${prefixo}-pista-testemunho`,
} as const

// Contrato com a peça de profissão: adicione uma saída com Edge.skill no despacho e inclua o novo
// nó no grafo. FONTES_1845 descreve o texto para a tela, sem abrir passagem. Volte ao despacho para
// cruzar as pistas ou acrescente um desfecho com volta() ao arquivo. Preserve os ids e a observação.
export const EXTENSAO_1845 = NOS_1845.despacho

export const FATO_1845 = {
  id: 'F1845-02',
  texto: 'A ferrovia de Baden chegou a Freiburg em 1845, ligando a cidade a Offenburg.',
  fonte: 'Landesarchiv Baden-Württemberg · K33, Teil 1, p. 45 (pesquisa #180)',
  url: 'https://www.landesarchiv-bw.de/sixcms/media.php/120/K33_175_Jahre_Eisenbahn_am_Oberrhein_Text_Teil1.pdf',
} as const

export const FICCAO_1845 = 'A carta do arquivo, a remessa nº 27, o posto de despacho e seus personagens foram criados para esta visita. As falas e os documentos usam alemão atual.'
const N = NOS_1845
const P = PISTAS_1845
const PRESENTE = 'de-altstadt'
const PASSADO = 'de-freiburg-1845'
const ARQUIVO = 'Arquivo de Freiburg'
const SELMA = `${prefixo}-selma-reinacher`
const TITULO = 'A encomenda de 1845'
const OBSERVOU = `${prefixo}-observou`
export const RECUSA_1845 = `${prefixo}-entrega-recusada`
export const CANHOTO_1845 = `${prefixo}-canhoto`
export const REGISTRO_1845 = `${prefixo}-registro`
export const ACOES_1845 = {
  entrar: `${prefixo}-entrar`, cruzar: `${prefixo}-cruzar`, acompanhar: `${prefixo}-acompanhar`,
  anotarObservacao: `${prefixo}-anotar-observacao`, despachar: `${prefixo}-despachar`,
  guardar: `${prefixo}-guardar`, errar: `${prefixo}-trocar-caixas`,
} as const
const A = ACOES_1845
const AJUDA_ID = `${A.despachar}-ajuda`
const VISUAL_ID = `${A.despachar}-observacao`

interface Fonte1845 {
  titulo: string
  pista: string
  abrir: string
  contexto: string
  falas: Record<PilotLevel, Fala>
  npc?: string
  dar?: Record<string, number>
}

// Os textos abaixo são fontes do enigma, todos ficcionais. FATO_1845 é a referência histórica.
export const FONTES_1845: Record<string, Fonte1845> = {
  [N.aviso]: {
    titulo: 'Aviso de despacho', pista: P.aviso, abrir: 'Ler o aviso de despacho',
    contexto: 'O aviso usa as mesmas marcas pintadas nas caixas.',
    falas: {
      A0: { de: 'Die Kisten mit △ kommen zum Zug. Die Kisten mit ○ bleiben hier.', pt: 'As caixas com △ vão para o trem. As caixas com ○ ficam aqui.' },
      B1: { de: 'Bitte bringen Sie die Kisten mit dem Dreieck zum Zug. Die mit dem Kreis bleiben bis zur Abholung hier.', pt: 'Por favor, leve as caixas com triângulo até o trem. As que têm um círculo ficam aqui até a retirada.' },
    },
  },
  [N.porte]: {
    titulo: 'Carta de porte', pista: P.porte, abrir: 'Ler a carta de porte',
    contexto: 'O canto com a marca da caixa se rasgou. O número da remessa ainda está legível.',
    falas: {
      A0: { de: 'Nummer 27. Eine Kiste für Offenburg. Heute.', pt: 'Número 27. Uma caixa para Offenburg. Hoje.' },
      B1: { de: 'Sendung Nr. 27: eine Kiste für Offenburg. Die Kiste soll noch heute auf den Zug.', pt: 'Remessa nº 27: uma caixa para Offenburg. A caixa deve seguir no trem ainda hoje.' },
    },
    dar: { [CANHOTO_1845]: 1 },
  },
  [N.testemunho]: {
    titulo: 'Testemunho de Selma Reinacher', pista: P.testemunho, abrir: 'Consultar Selma Reinacher', npc: SELMA,
    contexto: 'Selma preparou as duas caixas e viu os números antes de as etiquetas se soltarem.',
    falas: {
      A0: { de: 'Die Nummer 27 hat ein Dreieck. Die Nummer 72 hat einen Kreis.', pt: 'O número 27 tem um triângulo. O número 72 tem um círculo.' },
      B1: { de: 'Die 27 habe ich auf der Kiste mit dem Dreieck gefunden. Auf der anderen Kiste, der mit dem Kreis, stand die 72.', pt: 'Encontrei o 27 na caixa com triângulo. Na outra caixa, a que tem um círculo, estava o 72.' },
    },
  },
  ...FONTES_1845_OFICIO,
}
const fontes = [N.aviso, N.porte, N.testemunho].map(id => [id, FONTES_1845[id]] as const)

export const OBSERVACAO_1845 = [
  'Você vira as caixas: sob o △ (triângulo) aparece o número 27. Sob o ○ (círculo), o número 72.',
  'Na mesa de triagem, a ficha 27 está sobre o envelope endereçado a Offenburg.',
  'No carrinho que segue para o trem há uma placa com △. O balcão de retirada traz uma placa com ○.',
]

const ITENS_1845: ItemDef[] = [
  { id: CANHOTO_1845, kind: 'documento', nome: 'Abschnitt des Frachtbriefs', glosa: 'canhoto da carta de porte (ficção)', origem: N.porte, usos: [QUEST_1845], raridade: 'comum', unico: true },
  { id: REGISTRO_1845, kind: 'documento', nome: 'Notiz zur Sendung', glosa: 'registro do desfecho no Diário', origem: N.arquivo, usos: [], raridade: 'comum', unico: true },
]
const CATALOGO_1845 = catalog([...ITENS_1845, ...ITENS_1845_OFICIO])

const pergunta = 'Qual caixa você encaminha e para onde?'
const escolhaTrem = 'Enviar △ (triângulo) no trem para Offenburg'
const escolhaDeposito = 'Guardar as duas caixas no depósito da praça'
const escolhaErrada = 'Enviar ○ (círculo) no trem para Offenburg'
const embarcou = 'A caixa 27 seguiu no trem para Offenburg. A caixa 72 ficou para retirada.'
const guardou = 'As duas caixas ficaram sob guarda. A de Offenburg perdeu este embarque e a outra terá de ser retirada no depósito.'

const leitura: PilotLine = {
  id: A.despachar, lingua: 'de', modalidade: 'ler',
  nivel: { A0: leituraDe('A0'), B1: leituraDe('B1') },
}

function leituraDe(level: PilotLevel): PilotLine['nivel'][PilotLevel] {
  return {
    fala: fontes.map(([, f]) => f.falas[level].de).join(' '),
    glosa: fontes.map(([, f]) => f.falas[level].pt).join(' '),
    ensina: [level === 'A0' ? 'de.A1.instrucoes' : 'de.B1.relato'],
    pergunta, opcoes: [escolhaErrada, escolhaTrem, escolhaDeposito], certa: 1,
    porque: ['A caixa com círculo traz o número 72.', 'O número 27 corresponde ao triângulo e a carta de porte indica Offenburg.', 'O depósito mantém as caixas sob guarda, mas a encomenda perde o embarque.'],
  }
}

const ajudaPistas: QNode['ajuda'] = [
  'Descubra qual das duas caixas corresponde à remessa para Offenburg.',
  'Compare o aviso, a carta de porte e o que Selma viu. Você também pode observar a triagem.',
  'Procure um número na carta e o mesmo número no relato de Selma.',
  'Dreieck quer dizer triângulo. Kreis quer dizer círculo. Zum Zug quer dizer para o trem.',
  'A remessa 27 é a do triângulo. Envie-a a Offenburg ou deixe-a sob guarda no depósito.',
]

const abrirFonte = (id: string, f: Fonte1845): Edge => ({ id: `${id}-abrir`, acao: 'examinar', texto: f.abrir, para: id, npc: f.npc })
const noDeFonte = (id: string, f: Fonte1845): QNode => ({
  id, regiao: PASSADO, lugar: 'Posto de despacho da praça', objetivo: f.contexto, ajuda: ajudaPistas,
  saidas: [{ id: `${id}-anotar`, acao: 'anotar', texto: 'Anotar no caderno de pistas', para: EXTENSAO_1845, marca: [f.pista], dar: f.dar }],
})

function volta(id: string, para: string): Edge {
  return { id, acao: 'viajar', texto: 'Voltar ao presente e registrar no Diário', para,
    viagem: { de: PASSADO, para: PRESENTE }, dar: { [REGISTRO_1845]: 1 }, op: REGISTRO_1845 }
}

export function quest1845(): QuestDef {
  const trem: Edge = { id: A.despachar, acao: 'entregar', texto: escolhaTrem, para: N.trem, sem: [OBSERVOU],
    desafio: { lingua: 'de', modalidade: 'ler', alvo: 'identificar a remessa e seu destino cruzando as fontes' } }
  return {
    id: QUEST_1845, version: 1, titulo: TITULO, casa: PRESENTE, inicio: N.arquivo, fins: [N.voltouTrem, N.voltouDeposito, ...FINS_1845_OFICIO],
    nos: [
      { id: N.arquivo, regiao: PRESENTE, lugar: ARQUIVO, objetivo: 'Confirme a visita a Freiburg de 1845.', ajuda: ajudaPistas,
        saidas: [{ id: A.entrar, acao: 'viajar', texto: 'Entrar em Freiburg de 1845', para: EXTENSAO_1845, viagem: { de: PRESENTE, para: PASSADO } }] },
      { id: EXTENSAO_1845, regiao: PASSADO, lugar: 'Posto de despacho da praça', checkpoint: true, ajuda: ajudaPistas,
        objetivo: 'As etiquetas de duas caixas se soltaram. Descubra qual delas deve ir para Offenburg.',
        saidas: [
          ...fontes.map(([id, f]) => abrirFonte(id, f)),
          SAIDA_EXTENSAO_1845_OFICIO,
          { id: A.acompanhar, acao: 'examinar', texto: 'Observar a triagem (grátis, sem precisar de alemão)', para: N.observar },
          { id: A.cruzar, acao: 'combinar', texto: 'Cruzar as pistas e escolher um destino', para: N.decisao, flags: fontes.map(([, f]) => f.pista) },
        ] },
      ...fontes.map(([id, f]) => noDeFonte(id, f)),
      ...nos1845Oficio(),
      { id: N.observar, regiao: PASSADO, lugar: 'Triagem da praça', objetivo: 'Acompanhe as caixas da mesa de triagem até o carrinho.', ajuda: ajudaPistas,
        saidas: [{ id: A.anotarObservacao, acao: 'anotar', texto: 'Usar o que observei e escolher um destino', para: N.decisao, marca: [OBSERVOU], assistida: true }] },
      { id: N.decisao, regiao: PASSADO, lugar: 'Mesa de despacho', objetivo: pergunta, ajuda: ajudaPistas,
        saidas: [
          { id: A.errar, acao: 'entregar', texto: escolhaErrada, para: N.recusa, marca: [RECUSA_1845] },
          trem,
          { ...trem, id: AJUDA_ID, assistida: true },
          { id: VISUAL_ID, acao: 'entregar', texto: escolhaTrem, para: N.trem, flags: [OBSERVOU] },
          { id: A.guardar, acao: 'entregar', texto: escolhaDeposito, para: N.deposito },
          { id: `${prefixo}-rever`, acao: 'examinar', texto: 'Voltar ao posto de despacho', para: EXTENSAO_1845 },
        ] },
      { id: N.recusa, regiao: PASSADO, lugar: 'A carga foi recusada', ajuda: ajudaPistas,
        objetivo: 'O número sob o círculo é 72. O carregador devolve a caixa porque a carta de porte pede a 27. As duas caixas estão de volta à mesa.',
        saidas: [{ id: `${prefixo}-recuperar`, acao: 'examinar', texto: 'Voltar ao último ponto seguro', para: EXTENSAO_1845 }] },
      { id: N.trem, regiao: PASSADO, lugar: 'Remessa despachada', objetivo: embarcou, ajuda: ajudaPistas,
        saidas: [volta(`${prefixo}-retornar-trem`, N.voltouTrem)] },
      { id: N.deposito, regiao: PASSADO, lugar: 'Remessa sob guarda', objetivo: guardou, ajuda: ajudaPistas,
        saidas: [volta(`${prefixo}-retornar-deposito`, N.voltouDeposito)] },
      { id: N.voltouTrem, regiao: PRESENTE, lugar: ARQUIVO, objetivo: embarcou, saidas: [] },
      { id: N.voltouDeposito, regiao: PRESENTE, lugar: ARQUIVO, objetivo: guardou, saidas: [] },
    ],
  }
}

export interface Visita1845 {
  run: Run
  level: PilotLevel
  inv: Inventory
  prov: Provenance
  revisao: number
  retornoEm?: number
}

export const VISITA_1845_PATH = 'rpg/historias/1845'
export const novaVisita1845 = (def: QuestDef, level: PilotLevel): Visita1845 => ({
  run: start(def), level, inv: emptyInventory(), prov: {}, revisao: 0,
})

/** Visita nova depois de um desfecho: recomeça o passo e a bolsa local (o documento volta a ser ganho uma vez só),
 *  mantendo a revisão do save. Serve a quem fechou pela rota gratuita e depois treinou o ofício. */
export const revisitar1845 = (def: QuestDef, visita: Visita1845, level: PilotLevel): Visita1845 =>
  visita.run.terminada ? { ...novaVisita1845(def, level), revisao: visita.revisao } : visita

export const opcoes1845 = (def: QuestDef, visita: Visita1845, ctx: Ctx = {}) =>
  options(def, visita.run, visita.inv, ctx).filter(({ edge }) => edge.id !== AJUDA_ID && edge.id !== ACOES_1845_OFICIO.encaminharAjuda)

export async function loadVisita1845(def: QuestDef): Promise<Visita1845 | null> {
  const raw = await db.get<Visita1845>(VISITA_1845_PATH)
  if (!raw || raw.run?.quest !== def.id || raw.run.version !== def.version) return null
  const run = cleanRun(def, raw.run)
  return { run: { ...run, terminada: def.fins.includes(run.no) }, level: raw.level === 'B1' ? 'B1' : 'A0',
    inv: cleanInventory(raw.inv), prov: cleanProvenance(raw.prov), revisao: raw.revisao || 0, retornoEm: raw.retornoEm }
}

// Persiste o passo, a bolsa da visita e a procedência em uma gravação, inclusive no retorno.
export async function saveVisita1845(def: QuestDef, visita: Visita1845) {
  const gravar = async () => {
    const atual = await loadVisita1845(def)
    if ((atual?.revisao ?? 0) !== visita.revisao) return { visita: atual ?? novaVisita1845(def, visita.level), atualizada: false }
    const nova = { ...visita, revisao: visita.revisao + 1 }
    await db.setNow(VISITA_1845_PATH, nova)
    return { visita: nova, atualizada: true }
  }
  const locks = globalThis.navigator?.locks
  return locks ? locks.request(VISITA_1845_PATH, gravar) : gravar()
}

export function acaoVisita1845(def: QuestDef, visita: Visita1845, id: string, ctx: Ctx = {}, em = Date.now()): Visita1845 {
  const { run, inv } = visita
  if (id === A.despachar && (run.flags.includes(RECUSA_1845) || tarefa1845Assistida(run))) id = AJUDA_ID
  id = resolverAcao1845Oficio(run, id)
  const r = step(def, CATALOGO_1845, run, inv, id, ctx)
  if (r.ok === false) throw new Error(r.motivo)
  const destino = nodeOf(def, r.run.no)
  const quando = iso(new Date(em)) // data local, como o resto do RPG (a UTC virava o dia às 21h de Brasília)
  const prov = registrar(visita.prov, inv, r.inv, CATALOGO_1845, { quando, lugar: destino.lugar, regiao: destino.regiao, quest: def.id, titulo: def.titulo })
  return { ...visita, run: r.run, inv: r.inv, prov, retornoEm: r.run.terminada ? em : visita.retornoEm }
}

// Só uma decisão avaliada por leitura chega ao W01, após o retorno. O id e o horário são estáveis
// para a reabertura do Diário ou reenvio da fila. A triagem observada só conclui a história.
export function evento1845(visita: Visita1845): EventInput | null {
  const e = visita.run.evidencias[0]
  if (!visita.run.terminada || !visita.retornoEm || !e) return null
  const oficio = evento1845Oficio(visita.run, visita.level, visita.retornoEm)
  if (oficio) return oficio
  return {
    id: `rpg-${QUEST_1845}-despacho`, t: visita.retornoEm, lang: 'de', kind: 'roleplay_turn',
    item: `${QUEST_1845}/${A.despachar}`, src: 'rpg', modality: 'read', result: 'done', hints: e.tipo === 'assistida' ? 1 : 0,
    meta: { rpg: QUEST_1845, tipo: e.tipo, unidades: leitura.nivel[visita.level].ensina.join(',') },
  }
}

const View = lazy(() => import('../../../views/rpg/Historia1845'))
const arco: ArcDef = {
  id: prefixo, titulo: 'Freiburg, 1845', tipo: 'historia', lugar: ARQUIVO,
  capitulos: [{ quest: QUEST_1845, titulo: 'A encomenda da ferrovia', gancho: 'No arquivo, uma carta de porte liga duas caixas sem etiqueta ao trem de Offenburg.' }],
}

export const HISTORIA_1845_PACK: StoryPack = {
  id: prefixo, items: ITENS_1845, npcs: { [SELMA]: { nome: 'Selma Reinacher', papel: 'ajudante do despacho (ficção)', lingua: 'de' } },
  diario: [{ id: QUEST_1845, nome: TITULO }], arcos: [arco],
  story: id => {
    if (id !== QUEST_1845) return null
    const def = quest1845()
    return {
      id, def, lineFor: edge => edge === A.despachar || edge === AJUDA_ID ? leitura : lineFor1845Oficio(edge),
      fim: 'O desfecho ficou registrado no Diário.', arco: { arc: arco, capitulo: id },
      visita: { View, loadRun: async () => (await loadVisita1845(def))?.run || null },
    }
  },
}
