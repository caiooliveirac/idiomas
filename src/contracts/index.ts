// Contratos de dados compartilhados entre workstreams (D-32). Este arquivo só reexporta.
// Mudar a semântica de um contrato, o significado de uma nota ou o schema do ReviewLog exige
// entrada nova em DECISIONS.md marcada BLOQUEADO POR DECISÃO. O log é append-only: só se
// acrescentam campos opcionais; eventos gravados nunca são editados nem apagados.

export type {
  LearningEvent, EventInput, EventKind, Modality, Result, FsrsState, ReviewInfo, MemSnap, Chunk, RevlogRow,
} from '../lib/events'
export { EVENT_V, EVENT_KINDS, MODALITIES, RESULTS, REVLOG_HEADER, validateEvent } from '../lib/events'
export type { Card, Grade } from '../lib/fsrs'
export type { InboxDoc, FsrsParams } from '../lib/agentInbox'
