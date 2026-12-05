// Contrato de autoria do Diretor de Mundo (#342). Um arquivo por família; sem estado, relógio,
// React, rede nem sorteio no autor. O seletor resolve os slots, o autor compõe o roteiro.
// O snapshot compilado (inclusive falas e desfechos) é o que se joga e persiste.
import type { ItemDef, Inventory } from '../items'
import type { QNode, QuestDef, Run, Evidence } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { PilotLevel } from '../pilot'
import type { Npc } from '../stories'
import type { BondWorld } from '../bonds'
import type { SkillLog } from '../skills'
import type { Provenance } from '../provenance'
import type { PlanoPedagogico } from './pedagogia'
import type { Narrativa } from './narrador'

export type Natureza = 'ajuda' | 'misterio' | 'encontro'
export type Tom = 'cotidiano' | 'afeto' | 'humor' | 'misterio' | 'descoberta' | 'dilema' | 'ciencia' | 'cultura' | 'nostalgia'
export type Interacao = 'conversa' | 'audio' | 'observacao' | 'investigacao' | 'busca' | 'negociacao' | 'producao'
export type Duracao = 'curta' | 'capitulos' | 'sazonal'
export type Intensidade = 1 | 2 | 3
export interface Origem { padroes: string[]; fatos: string[] }
export type ValorFato = string | number | boolean

/** Afirmações sobre o mundo fictício (não são fatos históricos da camada cultura). */
export interface Fato { chave: string; valor: ValorFato }
export interface FatoCanonico extends Fato { instancia: string; dia: string }
export interface Requisitos {
  lugares?: string[] // lugar atual do jogador, se a família depende dele
  horas?: { de: number; ate: number } // [de, ate), atravessa meia-noite se de > ate
  eventos?: string[] // todos precisam estar ativos (worldNow)
  presencas?: { npc: string; lugar: string }[]
  pessoaNoLugar?: boolean // vincula os slots pessoa × lugar à rotina
  itens?: Record<string, number>
  skills?: Record<string, number>
  fatos?: Fato[]
  encontros?: string[] // famílias já encerradas pelo jogador
}
export interface Slot {
  id: string
  nome: string
  requer?: Requisitos
}
export interface Incidente extends Slot { necessidade: string; tom?: Tom; intensidade?: Intensidade; modalidade?: Interacao }
export interface Pessoa extends Slot { motivacao: string } // id é o do NPC, nome vem do elenco
export interface LugarSlot extends Slot {} // id é o de LUGARES (ou lugar novo da família)
export interface Objeto extends Slot { pista: string }
export interface Gramatica {
  incidentes: Incidente[]
  pessoas: Pessoa[]
  lugares: LugarSlot[]
  objetos: Objeto[]
}
export interface Slots {
  incidente: Incidente
  pessoa: Pessoa
  lugar: LugarSlot
  objeto: Objeto
}
export interface Contexto {
  dia: string
  hora: number // 0..23, hora local do calendário existente
  lingua: string
  nivel: PilotLevel
  regiao: string
  lugar?: string
  eventos: readonly string[]
  paradeiros: Readonly<Record<string, string>> // npc → id de lugar agora
  itens: Readonly<Record<string, number>>
  skills: Readonly<Record<string, number>>
  fatos: Readonly<Record<string, FatoCanonico>>
  encontros: readonly string[]
  preferencias?: readonly (Natureza | Tom | Interacao)[]
  /** Preenchido pelo compilador para a recuperação determinística de slots externos. */
  geracao?: { semente: number; instancia: string }
  diaJogado?: number
}
export interface Momento {
  dia: string
  hora: number
  eventos: string[]
  nivel: PilotLevel
  paradeiro?: string
}
export interface Gancho {
  familia: string
  esperaDias: number // dias de calendário até a próxima oferta, não expira por ausência
  esperaDiasJogados?: number // quando a continuidade depende de uma nova sessão jogada
  texto: string
  /** Filtros opcionais dos slots da próxima situação. O autor também recebe o gancho. */
  pessoa?: string
  incidente?: string
  lugar?: string
  objeto?: string
}
export interface GanchoPendente extends Gancho { id: string; instancia: string; prontoEm: string; prontoNoDiaJogado?: number }
export interface Recompensa {
  itens?: Record<string, number> // euro faz parte do catálogo estático
  skills?: string[] // prática, não XP/CEFR
  conhecimentos?: string[] // ids de conhecimento, passíveis de uso em requisitos
  acessos?: string[] // ids de acesso, idem
}
export interface Consequencia {
  texto: string // resultado visível no diário; ficção, não afirmação histórico-cultural
  fatos?: Fato[]
  memorias?: { npc: string; fato: string }[]
  recompensa?: Recompensa
  gancho?: Gancho
}
export interface Desfecho extends Consequencia { estado: 'concluida' | 'falhou' }

export interface Roteiro {
  /** Se a proveniência depende dos slots recuperados, substitui a origem estática da família. */
  origem?: Origem
  titulo: string
  resumo: string
  objetivos: string[]
  /** Pelo menos duas rotas de resolução distintas (ids dos desfechos bem-sucedidos). */
  alternativas: string[]
  inicio: string
  nos: QNode[]
  falas: PilotLine[] // compilador cria as passagens assistidas -ajuda
  desfechos: Record<string, Desfecho> // chave = id do nó final
  recusa: Consequencia
  abandono: Consequencia
  expiracao: Consequencia // a cidade resolveu sem o jogador
}
export interface Familia {
  id: string
  versao: number
  lingua: string
  regiao: string
  natureza: Natureza
  tom: Tom
  modalidade: Interacao
  intensidade: Intensidade
  duracao: Duracao
  minutos: number
  origem: Origem
  slots: Gramatica
  requer?: Requisitos
  /** Intervalo mínimo entre ofertas desta família, em dias (padrão 1). */
  cooldownDias?: number
  /** Não gera espontaneamente: só a partir de um gancho. */
  somenteGancho?: boolean
  /** Oferta não aceita se resolve sozinha depois destes dias (padrão 1). */
  ofertaDias?: number
  /** Arquivadas/abandonadas só expiram se a situação tiver prazo explícito. Aceitas nunca expiram. */
  retomadaDias?: number
  items?: readonly ItemDef[]
  npcs?: Record<string, Npc> // somente NPCs novos (ou residentes ainda fora do catálogo)
  memoria?: Record<string, Record<string, { de: string; pt: string }>>
  /** Retorne null se esta combinação não faz sentido. Tudo o que retorna é validado antes de ser ofertado. */
  compor: (slots: Slots, ctx: Contexto, gancho?: GanchoPendente) => Roteiro | null
}

export type EstadoInstancia = 'oferecida' | 'aceita' | 'recusada' | 'arquivada' | 'abandonada' | 'concluida' | 'falhou'
export type Comando = 'aceitar' | 'recusar' | 'arquivar' | 'retomar' | 'abandonar'
export type Marco = 'oferta' | Comando | 'passo' | 'ajuda' | 'restaurar' | 'expiracao'
export interface Registro {
  dia: string
  marco: Marco
  estado: EstadoInstancia
  edge?: string
  texto?: string
  diaJogado?: number
  integrado?: boolean
}
/** Evidência com identidade/data congeladas, para reenviar pela fila existente do W01. */
export interface EvidenciaPendente {
  id: string
  t: number
  evidencia: Evidence
  tentativas: number
  unidades: string[]
  integrada?: boolean
  /** Exposição contextual, não uma nota FSRS nem uma medida isolada de domínio. */
  termo?: { chave: string; card: string }
}
/** Recibo narrativo: deriva do roteiro (não da UI). Uma chave de recompensa por instância,
 * mesmo se houver duas rotas. O ledger e praticarChave são as autoridades sobre recursos. */
export interface Recibo {
  chave: 'recusa' | 'abandono' | 'expiracao' | 'final'
  dia: string
  diaJogado: number
  ordem: number
  final?: string // qual desfecho do snapshot; não se persiste um prêmio editável separado
  integrado?: boolean
}
export interface Instancia {
  id: string
  familia: string
  versao: number
  semente: number
  lingua: string
  natureza: Natureza
  tom: Tom
  modalidade: Interacao
  intensidade: Intensidade
  duracao: Duracao
  minutos: number
  origem: Origem
  slots: Slots
  momento: Momento
  venceOferta: string
  venceRetomada?: string
  ganchoDe?: string
  estado: EstadoInstancia
  resumo: string
  /** Snapshots anteriores à t6 são lidos como texto de bolso. */
  texto?: 'narrador' | 'bolso'
  narrativa?: Narrativa
  /** A abertura original é mantida para revalidar/reverter o adorno no load. */
  aberturaBolso?: { resumo: string; objetivo: string }
  pedagogia?: PlanoPedagogico
  /** Contexto de memória congelado na composição, nunca uma saída do modelo. */
  memoriaNarrativa?: Fato[]
  objetivos: string[]
  alternativas: string[]
  def: QuestDef
  falas: PilotLine[]
  desfechos: Record<string, Desfecho>
  recusa: Consequencia
  abandono: Consequencia
  expiracao: Consequencia
  run: Run
  historico: Registro[]
  recibos: Recibo[]
  evidencias: EvidenciaPendente[]
}
export interface Visita {
  dia: string
  diaJogado?: number
  paradeiros: Record<string, string>
  novidades: string[]
}
export interface EstadoDiretor {
  v: 1
  semente: string
  visita: Visita | null
  instancias: Instancia[]
}
export interface Recursos {
  inv: Inventory
  skills: SkillLog
  bonds: BondWorld
  prov: Provenance
}
