// Peça de profissão sobre o capítulo de 1845 (issue #301, RPG-07/21):
// Investigação efetiva >= 1 (ações na bancada/oficina, carteirinha do arquivo `sk-leserausweis` ou ofício
// de Investigador com a Dr. Lenz) abre o livro de carga de agosto de 1845 (Frachtbuch) no posto de despacho.
// A nova fonte revela que a caixa 72 (○) segue às 16h na diligência postal (Postkutsche) para Basel, além
// do trem da caixa 27 (△) para Offenburg, levando a uma tarefa própria do ofício em alemão A0/B1 e a um
// desfecho distinto (extrato catalogado com procedência própria, memória distinta da Dr. Lenz e linha no Diário).
// Regra da casa: skill abre rota, nunca é a única. Sem a skill, o motivo aparece em português com indicação
// de onde e com quem treinar, e a rota gratuita de observação fecha o capítulo sem euro e sem alemão.
import type { EventInput } from '../../events'
import type { ItemDef } from '../items'
import type { PilotLevel } from '../pilot'
import type { PilotLine } from '../pilotLines'
import type { Provenance } from '../provenance'
import { ASSISTED_FROM, nodeOf, type Edge, type QNode, type QuestDef, type Run } from '../quest'
import { SKILLS, praticar, type SkillLog } from '../skills'
import type { Fala, StoryPack } from '../stories'

const prefixo = 'historia-1845-oficio'
const PASSADO = 'de-freiburg-1845'
const PRESENTE = 'de-altstadt'
const DESPACHO = 'historia-1845-despacho'
const QUEST_ID = 'historia-1845-encomenda'
const REGISTRO = 'historia-1845-registro'
const VOLTOU_TREM = 'historia-1845-voltou-trem'
const VOLTOU_DEPOSITO = 'historia-1845-voltou-deposito'
const SELMA = 'historia-1845-selma-reinacher'

export const SKILL_1845_OFICIO = { id: 'investigacao', nivel: 1 } as const
export const EXTRATO_1845 = `${prefixo}-extrato`
export const LUGAR_ARQUIVO_LENZ = 'Arquivo de Freiburg · mesa da Dr. Lenz'

export const NOS_1845_OFICIO = {
  livro: `${prefixo}-livro`,
  tarefa: `${prefixo}-tarefa`,
  baldeacao: `${prefixo}-baldeacao`,
  voltouBaldeacao: `${prefixo}-voltou-baldeacao`,
} as const

export const PISTAS_1845_OFICIO = {
  livro: `${prefixo}-pista-livro`,
} as const

export const ERRO_1845_OFICIO = `${prefixo}-erro-tarefa`

export const ACOES_1845_OFICIO = {
  abrirLivro: `${prefixo}-livro-abrir`,
  anotarLivro: `${prefixo}-livro-anotar`,
  prepararGuia: `${prefixo}-preparar-guia`,
  encaminhar: `${prefixo}-encaminhar`,
  encaminharAjuda: `${prefixo}-encaminhar-ajuda`,
  voltarPosto: `${prefixo}-voltar-posto`,
  retornarBaldeacao: `${prefixo}-retornar-baldeacao`,
} as const

export const MEMORIA_CHAVES_1845 = {
  baldeacao: `${prefixo}-baldeacao`,
  despacho: `${prefixo}-despacho`,
  deposito: `${prefixo}-deposito`,
} as const

export const FATO_1845_OFICIO = {
  id: 'F1845-06',
  texto: 'Em agosto de 1845, o trem seguia de Freiburg para o norte até Offenburg, enquanto a ligação ao sul até Basel continuava feita por diligência postal (Postkutsche), com três saídas diárias.',
  // A p. 45 do K33 (Landesarchiv) só sustenta a chegada em 1845 (F1845-02). As três diligências diárias para
  // Basel vêm das fontes do F1845-06, secundárias; a folha da Freiburger Zeitung de 01/08/1845 não foi verificada.
  fonte: 'Fonte secundária · Wikipedia DE, „Freiburg (Breisgau) Hauptbahnhof“ (pesquisa #180, F1845-06)',
  url: 'https://de.wikipedia.org/wiki/Freiburg_(Breisgau)_Hauptbahnhof',
} as const

export const DICA_TREINO_1845 =
  'Treine na aba Ofício: examine indícios na bancada do Herr Brandt, diagnostique bilhetes na oficina da Frau Sommer, compre a carteirinha do arquivo com a Dr. Lenz ou vire aprendiz de Investigador com a Dr. Lenz.'

export interface Fonte1845Oficio {
  titulo: string
  pista: string
  abrir: string
  contexto: string
  falas: Record<PilotLevel, Fala>
  npc?: string
  dar?: Record<string, number>
}

// Fonte ficcional de ofício em alemão moderno (A0 e B1), coerente com F1845-02 e F1845-06 (sem anacronismos).
export const FONTES_1845_OFICIO: Record<string, Fonte1845Oficio> = {
  [NOS_1845_OFICIO.livro]: {
    titulo: 'Livro de carga de 1845 (Frachtbuch)',
    pista: PISTAS_1845_OFICIO.livro,
    abrir: 'Decifrar o livro de carga de 1845 (Investigação 1)',
    contexto: 'Com Investigação 1, você decifra as abreviações apagadas do livro de carga: além do trem para Offenburg, há uma conexão para a segunda caixa.',
    falas: {
      A0: {
        de: 'Buch, August 1845: Nummer 27 (△) geht mit dem Zug nach Offenburg. Nummer 72 (○) bleibt nicht hier: Um vier Uhr holt die Postkutsche nach Basel die Kiste ab.',
        pt: 'Livro, agosto de 1845: número 27 (△) vai de trem para Offenburg. Número 72 (○) não fica aqui: às quatro horas a diligência para Basel busca a caixa.',
      },
      B1: {
        de: 'Frachtbuch, August 1845: Sendung Nr. 27 (Dreieck) fährt heute als Fracht mit dem Zug nach Offenburg. Sendung Nr. 72 (Kreis) darf nicht im Depot liegen bleiben – um vier Uhr übernimmt die Postkutsche nach Basel diese Kiste am Platz.',
        pt: 'Livro de carga, agosto de 1845: remessa nº 27 (triângulo) segue hoje como carga no trem para Offenburg. Remessa nº 72 (círculo) não pode ficar parada no depósito — às quatro horas a diligência para Basel recolhe esta caixa na praça.',
      },
    },
  },
}

export const TAREFA_1845_OFICIO: PilotLine = {
  id: ACOES_1845_OFICIO.encaminhar,
  npc: SELMA,
  lingua: 'de',
  modalidade: 'ler',
  cena: 'Selma segura a pena sobre a guia de baldeação enquanto você dita o registro do livro de carga',
  nivel: {
    A0: {
      fala: 'Selma: „Im Buch steht noch etwas zu Nummer 72? Was schreibe ich auf den Zettel?“',
      glosa: 'Selma: "No livro diz mais alguma coisa sobre o número 72? O que eu escrevo no bilhete?"',
      ensina: ['de.A1.instrucoes'],
      pergunta: 'Escolha a guia de baldeação em alemão para encaminhar as duas caixas:',
      opcoes: [
        'Erst Nr. 27 (△) zum Zug nach Offenburg, dann Nr. 72 (○) um vier Uhr zur Postkutsche nach Basel.',
        'Erst Nr. 27 (△) zur Postkutsche nach Basel, dann Nr. 72 (○) zum Zug nach Offenburg.',
        'Nr. 27 (△) und Nr. 72 (○) bleiben heute beide im Lager.',
      ],
      opcoesGlosa: [
        'Primeiro a nº 27 (△) para o trem de Offenburg, depois a nº 72 (○) às quatro horas para a diligência de Basel.',
        'Primeiro a nº 27 (△) para a diligência de Basel, depois a nº 72 (○) para o trem de Offenburg.',
        'A nº 27 (△) e a nº 72 (○) ficam hoje as duas no depósito.',
      ],
      certa: 0,
      porque: [
        'Certo: "Erst … dann …" separa as duas conexões — a 27 (△) vai no trem para Offenburg e a 72 (○) segue às 16h na diligência para Basel.',
        'Os destinos ficaram invertidos: no livro de carga, a 27 vai de trem para Offenburg e a 72 segue de diligência para Basel.',
        'O livro avisa "bleibt nicht hier": a caixa 72 tem baldeação às quatro horas.',
      ],
    },
    B1: {
      fala: 'Selma: „Sie können diese alte Schrift im Frachtbuch wirklich lesen! Soll die 72 also nicht ins Depot – was trage ich auf dem Laufzettel ein?“',
      glosa: 'Selma: "Você consegue mesmo ler essa letra antiga no livro de carga! Então a 72 não vai para o depósito — o que eu anoto na guia de encaminhamento?"',
      ensina: ['de.A2.conselhos'],
      pergunta: 'Escolha a anotação correta para a guia de despacho em alemão:',
      opcoes: [
        'Sendung 27 (Dreieck) mit dem Zug nach Offenburg; die 72 (Kreis) darf nicht im Depot bleiben, sondern geht um vier Uhr an die Postkutsche nach Basel.',
        'Sendung 27 (Kreis) geht um vier Uhr an die Postkutsche nach Basel; die 72 (Dreieck) fährt heute mit dem Zug nach Offenburg.',
        'Beide Sendungen sollten heute im Depot bleiben und erst morgen nach Offenburg weitergeschickt werden.',
      ],
      opcoesGlosa: [
        'Remessa 27 (triângulo) no trem para Offenburg; a 72 (círculo) não pode ficar no depósito, mas segue às quatro horas para a diligência de Basel.',
        'Remessa 27 (círculo) segue às quatro horas para a diligência de Basel; a 72 (triângulo) vai hoje no trem para Offenburg.',
        'As duas remessas deveriam ficar hoje no depósito e só seguir amanhã para Offenburg.',
      ],
      certa: 0,
      porque: [
        'Certo: "darf nicht im Depot bleiben" retoma o alerta do livro de carga e garante o trem de Offenburg para a 27 e a diligência das 16h para a 72.',
        'As marcas e os destinos foram trocados: 27 corresponde ao triângulo (Offenburg) e 72 ao círculo (Basel).',
        'O livro registra despacho imediato hoje para as duas caixas, sem deixar a 72 parada no depósito.',
      ],
    },
  },
}

export const ITENS_1845_OFICIO: ItemDef[] = [
  {
    id: EXTRATO_1845,
    kind: 'documento',
    nome: 'Auszug aus dem Frachtbuch 1845',
    glosa: 'extrato do livro de carga de 1845: conexão trem–diligência (ficção)',
    origem: NOS_1845_OFICIO.livro,
    usos: [],
    raridade: 'incomum',
    unico: true,
  },
]

export const FATOS_1845_OFICIO: Record<string, string> = {
  [PISTAS_1845_OFICIO.livro]: 'decifrar o livro de carga de 1845',
}

export const MEMORIA_1845_OFICIO: Record<string, Record<string, Fala>> = {
  'dr-lenz': {
    [MEMORIA_CHAVES_1845.baldeacao]: {
      de: 'Sie haben das Frachtbuch von 1845 entziffert! Dank Ihnen erreichte auch die Kiste 72 noch die Postkutsche nach Basel – echte Archivarbeit.',
      pt: 'Você decifrou o livro de carga de 1845! Graças a você, a caixa 72 também alcançou a diligência para Basel — verdadeiro trabalho de arquivo.',
    },
    [MEMORIA_CHAVES_1845.despacho]: {
      de: 'Die Kiste 27 kam nach Offenburg – gut gelöst! Was mit der 72 geschah, bleibt offen. Mit etwas Übung im Archiv lesen wir zusammen auch das alte Frachtbuch.',
      pt: 'A caixa 27 seguiu para Offenburg — bem resolvido! O que aconteceu com a 72 fica em aberto. Com um pouco de prática no arquivo, lemos juntos também o livro de carga antigo.',
    },
    [MEMORIA_CHAVES_1845.deposito]: {
      de: 'Beide Kisten blieben sicher im Depot. Wenn Sie das alte Frachtbuch später einmal entziffern, zeigt es sogar den Weg der zweiten Kiste nach Basel.',
      pt: 'As duas caixas ficaram seguras no depósito. Quando você decifrar o livro de carga antigo um dia, ele mostra até o caminho da segunda caixa para Basel.',
    },
  },
}

const ajudaLivro: QNode['ajuda'] = [
  'Leia no livro de carga o destino da caixa 27 e o da caixa 72.',
  'Compare o trem para Offenburg com a conexão da caixa 72.',
  'Repare no horário em que a diligência recolhe a caixa 72.',
  'Postkutsche = diligência postal; bleibt nicht hier / darf nicht im Depot bleiben = não fica no depósito.',
  'Use o que decifrou para preencher a guia de baldeação com Selma, ou volte ao posto de despacho.',
]

const ajudaTarefa: QNode['ajuda'] = [
  'Confirme na guia de despacho o destino correto de cada caixa segundo o livro de carga.',
  'Se precisar conferir de novo, abra o resumo do livro de carga logo acima.',
  'Cada caixa tem um destino e um transporte próprios; uma delas tem hora marcada.',
  'Zug = trem; Postkutsche = diligência postal; Lager / Depot = depósito; um vier Uhr = às quatro horas.',
  'Caixa 27 (△) segue no trem para Offenburg; caixa 72 (○) vai às quatro horas na diligência para Basel. Escolha essa guia ou volte ao posto.',
]

const ajudaBaldeacao: QNode['ajuda'] = [
  'As duas caixas foram encaminhadas conforme o livro de carga.',
  'Selma separou a segunda via do extrato para você levar ao Arquivo de Freiburg.',
  'Use a opção de retorno para voltar ao presente e registrar o desfecho.',
  'Auszug aus dem Frachtbuch = extrato do livro de carga.',
  'Clique em voltar ao presente para concluir o capítulo.',
]

const resumoBaldeacao =
  'Com o livro de carga de 1845, a caixa 27 (△) seguiu no trem para Offenburg e a caixa 72 (○) alcançou a diligência das 16h para Basel. A Dr. Lenz catalogou o seu extrato no Arquivo de Freiburg.'

export const SAIDA_EXTENSAO_1845_OFICIO: Edge = {
  id: ACOES_1845_OFICIO.abrirLivro,
  acao: 'examinar',
  texto: FONTES_1845_OFICIO[NOS_1845_OFICIO.livro].abrir,
  skill: SKILL_1845_OFICIO,
  para: NOS_1845_OFICIO.livro,
  treina: [SKILL_1845_OFICIO.id],
}

export const FINS_1845_OFICIO = [NOS_1845_OFICIO.voltouBaldeacao] as const

export function nos1845Oficio(): QNode[] {
  const encaminhar: Edge = {
    id: ACOES_1845_OFICIO.encaminhar,
    acao: 'anotar',
    texto: 'Confirmar a guia de baldeação (Offenburg e Basel)',
    para: NOS_1845_OFICIO.baldeacao,
    treina: [SKILL_1845_OFICIO.id],
    desafio: { lingua: 'de', modalidade: 'ler', alvo: 'confirmar na guia de despacho o trem para Offenburg e a diligência das 16h para Basel' },
  }
  return [
    {
      id: NOS_1845_OFICIO.livro,
      regiao: PASSADO,
      lugar: 'Livro de carga · agosto de 1845',
      objetivo: FONTES_1845_OFICIO[NOS_1845_OFICIO.livro].contexto,
      ajuda: ajudaLivro,
      saidas: [
        {
          id: ACOES_1845_OFICIO.prepararGuia,
          acao: 'combinar',
          texto: 'Preparar a guia de baldeação com Selma Reinacher',
          para: NOS_1845_OFICIO.tarefa,
          marca: [PISTAS_1845_OFICIO.livro],
          treina: [],
        },
        {
          id: ACOES_1845_OFICIO.anotarLivro,
          acao: 'anotar',
          texto: 'Anotar no caderno e voltar ao posto de despacho',
          para: DESPACHO,
          marca: [PISTAS_1845_OFICIO.livro],
        },
      ],
    },
    {
      id: NOS_1845_OFICIO.tarefa,
      regiao: PASSADO,
      lugar: 'Guia de baldeação · ofício de Investigador',
      objetivo: 'Selma precisa da anotação em alemão para separar a caixa 72 antes que ela fique retida no depósito.',
      ajuda: ajudaTarefa,
      saidas: [
        encaminhar,
        { ...encaminhar, id: ACOES_1845_OFICIO.encaminharAjuda, assistida: true },
        {
          id: ACOES_1845_OFICIO.voltarPosto,
          acao: 'examinar',
          texto: 'Voltar ao posto de despacho',
          para: DESPACHO,
        },
      ],
    },
    {
      id: NOS_1845_OFICIO.baldeacao,
      regiao: PASSADO,
      lugar: 'Baldeação confirmada',
      objetivo: 'A caixa 27 (△) seguiu no trem para Offenburg e a caixa 72 (○) foi reservada com guia própria para a diligência das 16h rumo a Basel. Selma entrega a você uma cópia do extrato do livro de carga.',
      ajuda: ajudaBaldeacao,
      saidas: [
        {
          id: ACOES_1845_OFICIO.retornarBaldeacao,
          acao: 'viajar',
          texto: 'Voltar ao presente com o extrato do livro de carga',
          para: NOS_1845_OFICIO.voltouBaldeacao,
          viagem: { de: PASSADO, para: PRESENTE },
          // Compartilha a chave `op: REGISTRO` com os retornos base para nunca pagar recompensa duas vezes.
          dar: { [REGISTRO]: 1, [EXTRATO_1845]: 1 },
          op: REGISTRO,
          lembra: { npc: 'dr-lenz', fato: MEMORIA_CHAVES_1845.baldeacao },
        },
      ],
    },
    {
      id: NOS_1845_OFICIO.voltouBaldeacao,
      regiao: PRESENTE,
      lugar: LUGAR_ARQUIVO_LENZ,
      objetivo: resumoBaldeacao,
      saidas: [],
    },
  ]
}

export function lineFor1845Oficio(edgeId: string): PilotLine | undefined {
  return edgeId === ACOES_1845_OFICIO.encaminhar || edgeId === ACOES_1845_OFICIO.encaminharAjuda
    ? TAREFA_1845_OFICIO
    : undefined
}

export function evento1845Oficio(run: Run, level: PilotLevel, retornoEm: number): EventInput | null {
  const e = run.evidencias[0]
  if (!run.terminada || !e) return null
  if (e.edge !== ACOES_1845_OFICIO.encaminhar && e.edge !== ACOES_1845_OFICIO.encaminharAjuda) return null
  return {
    id: `rpg-${QUEST_ID}-oficio-baldeacao`,
    t: retornoEm,
    lang: 'de',
    kind: 'roleplay_turn',
    item: `${QUEST_ID}/${ACOES_1845_OFICIO.encaminhar}`,
    src: 'rpg',
    modality: 'read',
    result: 'done',
    hints: e.tipo === 'assistida' ? 1 : 0,
    meta: { rpg: QUEST_ID, tipo: e.tipo, unidades: TAREFA_1845_OFICIO.nivel[level].ensina.join(',') },
  }
}

export function motivoSkill1845(edge: Edge, bloqueio: string | null): string | null {
  if (!bloqueio || !edge.skill) return bloqueio
  const nome = SKILLS.find(s => s.id === edge.skill!.id)?.nome || edge.skill.id
  return `Precisa de ${nome} ${edge.skill.nivel} · treine na aba Ofício (Herr Brandt, Frau Sommer ou Dr. Lenz)`
}

// A triagem observada e a recusa explicam em português qual caixa é a 27 e para onde vai; quem passou por elas
// já chega à guia com parte da resposta (as mesmas flags tiram a evidência independente do despacho base).
const JA_VIU_EM_PORTUGUES = ['historia-1845-observou', 'historia-1845-entrega-recusada']

/** Retorna se a tarefa de ofício já conta como assistida (por ajuda/tradução ou erro prévio persistido). */
export function tarefa1845Assistida(run: Run): boolean {
  return run.flags.includes(ERRO_1845_OFICIO) || JA_VIU_EM_PORTUGUES.some(f => run.flags.includes(f)) || Object.values(run.ajuda).some(n => n >= ASSISTED_FROM)
}

/** Resolve a passagem efetivamente executada na tarefa de ofício, forçando a versão assistida quando cabível. */
export function resolverAcao1845Oficio(run: Run, edgeId: string): string {
  return edgeId === ACOES_1845_OFICIO.encaminhar && tarefa1845Assistida(run)
    ? ACOES_1845_OFICIO.encaminharAjuda
    : edgeId
}

/** Marca na visita que houve tentativa errada na tarefa de ofício (idempotente), preservando a classificação assistida entre pausas e recargas. */
export function marcarErroTarefa1845(run: Run): Run {
  return run.flags.includes(ERRO_1845_OFICIO) ? run : { ...run, flags: [...run.flags, ERRO_1845_OFICIO] }
}

/** Devolve a passagem executada na visita quando ela declara treino explícito de skill (`Edge.treina`). */
export function passagemTreino1845(def: QuestDef, run: Run, edgeId: string): Edge | null {
  const id = resolverAcao1845Oficio(run, edgeId)
  const edge = nodeOf(def, run.no).saidas.find(e => e.id === id)
  return edge?.treina?.length ? edge : null
}

/** Aplica o treino de skill de uma ação bem-sucedida da visita, preservando as chaves idempotentes de `praticar`. */
export function praticarVisita1845(def: QuestDef, run: Run, edgeId: string, log: SkillLog): SkillLog {
  const edge = passagemTreino1845(def, run, edgeId)
  return edge ? praticar(log, def.id, edge) : log
}

export interface Consequencia1845 {
  rotaOficio: boolean
  cabecalho: string
  documento: {
    id: string
    nome: string
    glosa: string
    raridade: ItemDef['raridade']
    procedencia?: Provenance[string]
  }
  memoria: {
    npc: 'dr-lenz'
    fato: string
    fala: Fala
  } | null
}

export function memoriaDesfecho1845(noId: string): Consequencia1845['memoria'] {
  const lenz = MEMORIA_1845_OFICIO['dr-lenz']
  if (noId === NOS_1845_OFICIO.voltouBaldeacao) return { npc: 'dr-lenz', fato: MEMORIA_CHAVES_1845.baldeacao, fala: lenz[MEMORIA_CHAVES_1845.baldeacao] }
  if (noId === VOLTOU_TREM) return { npc: 'dr-lenz', fato: MEMORIA_CHAVES_1845.despacho, fala: lenz[MEMORIA_CHAVES_1845.despacho] }
  if (noId === VOLTOU_DEPOSITO) return { npc: 'dr-lenz', fato: MEMORIA_CHAVES_1845.deposito, fala: lenz[MEMORIA_CHAVES_1845.deposito] }
  return null
}

export function consequencia1845(noId: string, prov: Provenance): Consequencia1845 {
  const rotaOficio = noId === NOS_1845_OFICIO.voltouBaldeacao
  const extrato = ITENS_1845_OFICIO[0]
  return {
    rotaOficio,
    cabecalho: rotaOficio ? 'Registro do Diário · rota de Investigação · ficção' : 'Registro do Diário · ficção',
    documento: rotaOficio
      ? { id: extrato.id, nome: extrato.nome, glosa: extrato.glosa, raridade: extrato.raridade, procedencia: prov[EXTRATO_1845] || prov[REGISTRO] }
      : { id: REGISTRO, nome: 'Notiz zur Sendung', glosa: 'registro do desfecho no Diário', raridade: 'comum', procedencia: prov[REGISTRO] },
    memoria: memoriaDesfecho1845(noId),
  }
}

export const HISTORIA_1845_OFICIO_PACK: StoryPack = {
  id: prefixo,
  items: ITENS_1845_OFICIO,
  npcs: {},
  fatos: FATOS_1845_OFICIO,
  memoria: MEMORIA_1845_OFICIO,
  story: () => null,
}
