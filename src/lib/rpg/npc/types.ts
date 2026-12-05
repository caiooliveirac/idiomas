// Contratos puros do núcleo de vida dos moradores (RPG-03, RPG-28, RPG-29).
// Sem rede, sem IA e sem XP (D-84). Compõe por cima de routines.ts, residentes.ts, stories.ts e calendar.ts.
import type { Momento } from '../calendar'
import type { Paradeiro, Rotina } from '../routines'

export type CategoriaNpc = 'ancora' | 'residente' | 'visitante'
export type TratamentoNpc = 'du' | 'Sie'

export type RelacaoTipo =
  | 'vizinho'
  | 'colega'
  | 'amigo'
  | 'familia'
  | 'rival'
  | 'parceiro'
  | 'cliente'
  | 'fornecedor'
  | 'conhecido'
  | 'ex-aluno'

export interface RelacaoNpc {
  /** Id estável do outro morador no mesmo elenco. */
  com: string
  tipo: RelacaoTipo
  /** Descrição curta em português da relação (ex.: "colega de banca na Münsterplatz"). */
  nota: string
}

export interface FalaNpc {
  /** Fala no idioma-alvo (A1–A2 no piloto de alemão). */
  de: string
  /** Glosa ou resumo em português. */
  pt: string
  /** Opcional: id de evento em calendar.ts quando a fala é própria de um festival. */
  evento?: string
  /** Opcional: momento do dia em que a fala faz mais sentido. */
  momento?: Momento
}

export interface Morador {
  id: string
  nome: string
  categoria: CategoriaNpc
  lingua: string
  regiao: string
  profissao: string
  tratamento: TratamentoNpc
  rotina: Rotina
  /** 2–3 traços de personalidade em português. */
  personalidade: readonly string[]
  /** 2–3 objetivos concretos em português. */
  objetivos: readonly string[]
  /** Relações com outros moradores do elenco. */
  relacoes: readonly RelacaoNpc[]
  /** 3 ou mais falas A1–A2 no idioma-alvo com glosa em português. */
  falas: readonly FalaNpc[]
  /** Itens ou temas que o morador gosta de ganhar. */
  preferencias: readonly string[]
  /** Quando é visitante sazonal, id do evento em calendar.ts (ex.: 'weihnachtsmarkt'). */
  visitanteEvento?: string
}

export interface ComplementoAncora {
  id: string
  tratamento: TratamentoNpc
  personalidade: readonly string[]
  objetivos: readonly string[]
  relacoes: readonly RelacaoNpc[]
  falas: readonly FalaNpc[]
  preferencias: readonly string[]
}

export interface ComplementoResidente {
  id: string
  tratamento: TratamentoNpc
  personalidade: readonly string[]
  objetivos: readonly string[]
  relacoes: readonly RelacaoNpc[]
  preferencias: readonly string[]
  falasExtras?: readonly FalaNpc[]
  /** Ajustes editoriais de fala sazonal do residente (sem alterar o pacote anterior). */
  falasPorEvento?: Readonly<Record<string, FalaNpc>>
}

export interface RelacaoResolvida extends RelacaoNpc {
  alvo: Morador
}

export interface RelogioEstado {
  /** Avanço persistido em minutos inteiros somado à hora real do aparelho. */
  avancoMin: number
}

export type AlvoHorario = Momento | string

export interface PresencaNpc extends Paradeiro {
  morador: Morador
  /** Visitantes sazonais só estão "na cidade" durante o evento; moradores fixos são sempre true. */
  naCidade: boolean
}

export type UltimoEventoMemoria = 'apresentacao' | 'conversa' | 'favor' | 'presente'

export interface RegistroFavor {
  id: string
  descricao: string
  /** Dia do jogo em formato ISO 'AAAA-MM-DD'. */
  dia: string
}

export interface RegistroPresente {
  item: string
  rotulo?: string
  gostou: boolean
  /** Dia do jogo em formato ISO 'AAAA-MM-DD'. */
  dia: string
}

export interface UltimaConversa {
  /** Dia do jogo em formato ISO 'AAAA-MM-DD'. */
  dia: string
  assunto: string
}

export interface MemoriaNpc {
  nomeJogador?: string
  favores: RegistroFavor[]
  presentes: RegistroPresente[]
  ultimaConversa?: UltimaConversa
  encontros: number
  ultimoEvento?: UltimoEventoMemoria
}

export interface MemoriaMundo {
  v: 1
  npcs: Record<string, MemoriaNpc>
}

export type MotivoSaudacao = 'primeira-vez' | 'favor' | 'presente' | 'nome' | 'conhecido'

export interface SaudacaoNpc {
  de: string
  pt: string
  motivo: MotivoSaudacao
}

export interface ComentarioRelacao {
  sobreNpc: string
  sobreNome: string
  relacao: RelacaoTipo
  motivo: 'favor' | 'presente'
  de: string
  pt: string
}

/** Encontros opcionais de estudo, conteúdo separado do motor e da rotina. */
export interface AssuntoNpc {
  id: string
  tituloPt: string
  falaJogadorDe: string
  falaJogadorPt: string
  respostaDe: string
  respostaPt: string
}
export interface FavorNpc {
  id: string
  lugar: string
  objetivoIdx: number
  tituloPt: string
  pedidoDe: string
  pedidoPt: string
  acaoJogadorDe: string
  acaoJogadorPt: string
  agradecimentoDe: string
  agradecimentoPt: string
}
export interface EncontroNpc {
  assuntos: AssuntoNpc[]
  favor: FavorNpc
}
