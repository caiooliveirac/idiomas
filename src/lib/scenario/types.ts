// Motor de cenários (W06). Tipos puros: definição de missão (dados, sem texto no idioma-alvo),
// estado da sessão (serializável, versionado) e a proposta que o Claude devolve a cada turno.
// Regra D-02: o Claude só propõe; quem muda estado é engine.ts, depois de validar.
import type { Level } from '../languages'

export type ObjKind = 'elicit' | 'convey' | 'request' | 'decide' | 'social'

/** Condição avaliada só em código. Todas as partes presentes precisam ser verdadeiras. */
export interface Cond {
  all?: string[]                       // objetivos cumpridos
  any?: string[]                       // pelo menos um destes cumprido
  vars?: [string, '>=' | '<=' | '==', number][]
  rapport?: ['>=' | '<=', number]
  minTurn?: number
}

export interface CastRef {
  /** Arquétipo persistente por idioma: o mesmo id reaparece em outras missões (ex.: "colega"). */
  char: string
  /** Papel nesta missão, em inglês, para o prompt. */
  role: string
  pt: string
}

/** Informação que o mundo guarda e o personagem só revela quando a condição em código permite. */
export interface SlotDef { id: string; pt: string; en: string; revealAfter?: string }

/** bad: quanto maior, pior (ex.: nervosismo); a nota de interação inverte. */
export interface VarDef { id: string; pt: string; en: string; min: number; max: number; start: number; maxStep: number; bad?: boolean }

export interface ObjectiveDef {
  id: string
  pt: string          // como aparece na lista do aluno
  en: string          // como o Claude reconhece (prompt)
  kind: ObjKind
  requires?: string[]
  /** Objetivo de eliciação: cumpri-lo revela este slot. */
  slot?: string
  /** A citação do aluno precisa conter o valor deste slot (ex.: acusar o culpado pelo nome). */
  mustMention?: string
  /** Slot com candidatos separados por vírgula (ex.: suspeitos): a citação não pode citar mais de um (evita acusar todos). */
  exclusiveFrom?: string
  optional?: boolean
}

export interface PhaseDef {
  id: string
  pt: string
  objectives: string[]
  /** Sai da fase quando a condição vale. */
  exit: Cond
  next?: string
  /** Personagens presentes; padrão: todo o elenco. */
  cast?: string[]
}

export interface EndingDef { id: string; pt: string; when: Cond; outcome: 'success' | 'partial' | 'fail' }

/** Construção-alvo que o diretor pode plantar. Descrição funcional, válida para qualquer idioma. */
export interface TargetDef { id: string; pt: string; en: string; cats: string[]; minLevel?: Level }

export interface MissionDef {
  id: string
  v: number
  title: string       // PT
  pt: string          // resumo em PT
  genre: string
  minLevel: Level
  learnerRole: string // EN, para o prompt
  learnerRolePt: string
  setting: string     // EN: lugar e situação, cultura do idioma-alvo
  cast: CastRef[]
  slots: SlotDef[]
  vars: VarDef[]
  objectives: ObjectiveDef[]
  phases: PhaseDef[]
  endings: EndingDef[]
  targets: TargetDef[]
  maxTurns: number
  /** Final usado quando os turnos acabam sem outro final. */
  timeout: string
}

// ---------- sessão ----------
export interface Turn { who: 'eu' | string; t: string; pt?: string; recast?: string; note?: string; n: number }
export interface LogEntry { n: number; what: string; why: string }
export interface EvidenceEvent {
  id: string; t: number; lang: string; kind: 'roleplay_turn'; item: string
  modality: 'speak' | 'write'; result: 'objective' | 'target' | 'reveal' | 'end' | 'turn'; detail?: string; src: 'w06'; v: 1
}

export interface MissionRun {
  id: string; v: 1; mission: string; missionV: number; lang: string; level: Level
  started: number; updated: number
  status: 'active' | 'done' | 'abandoned'
  phase: string
  turn: number
  done: Record<string, number>          // objetivo -> turno em que foi aceito
  quotes: Record<string, string>        // objetivo -> citação aceita
  world: Record<string, string>         // slot -> valor (no idioma-alvo), oculto até revelar
  revealed: string[]
  vars: Record<string, number>
  rapport: Record<string, number>       // por personagem, −3..3 nesta sessão (também vai para o personagem)
  names: Record<string, string>         // char -> nome no idioma-alvo
  targets: string[]
  targetUses: Record<string, string[]>  // alvo -> citações
  transcript: Turn[]
  log: LogEntry[]
  events: EvidenceEvent[]
  ending?: string
  outcome?: EndingDef['outcome']
  scene?: string
  hint?: string
  options?: string[]
  debrief?: any
  /** Missão curta (ex.: 8 falas) sobrepõe o maxTurns da definição. */
  /** versão dos prompts de missão que interpretaram esta sessão (D-34: registrar quem interpretou) */
  promptV?: number
  maxTurns?: number
  /** recast: correção implícita na hora; prompt: só uma pista, sem resposta pronta (Lyster e Ranta, 1997), recast no fim */
  feedback?: 'recast' | 'prompt'
  /** quantas vezes o aluno voltou atrás ou recomeçou de um final ruim */
  retries?: number
  /** chave do último turno aplicado: repetir o mesmo turno não duplica nada */
  lastKey?: string
}

/** O que o Claude devolve a cada turno. Tudo opcional: o motor trata ausência como "nada a propor". */
export interface Proposal {
  reply?: string
  reply_pt?: string
  speaker?: string
  recast?: string
  note?: string
  claims?: { objective: string; quote: string }[]
  reveal?: string[]
  vars?: Record<string, number>
  rapport?: number
  memory?: { text: string; importance: number }[]
  targets_used?: { target: string; quote: string }[]
  hint?: string
  /** 2-3 falas possíveis do aluno (nó com escolhas); a UI só mostra depois de 2 tentativas sem avanço ou pedido (D-35) */
  options?: string[]
  end?: boolean
}

// ---------- personagens ----------
export interface MemoryEntry { t: number; text: string; importance: number; mission: string; tags: string[] }
export interface CharacterState {
  id: string; lang: string; name: string; traits: string
  rapport: number; met: number; lastSeen: number; missions: string[]
  memory: MemoryEntry[]
}
