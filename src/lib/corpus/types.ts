// Corpus Engine (W20, D-78): a frase como entidade reutilizável, independente da fonte.
// Cada tradução e cada gravação têm licença, origem e autor próprios. `kind` separa o que veio da fonte
// (original), o que foi transformado por regra (derived: mp3 a partir do wav) e o que a IA gerou (synthetic).
export type ContentKind = 'original' | 'derived' | 'synthetic'

/** Referência a um item numa fonte. É o que a tela mostra como crédito. */
export interface SourceRef { source: string; item: string; license: string; author?: string; url?: string; kind?: ContentKind }

export interface Translation { lang: string; text: string; license: string; source: string; kind: ContentKind }

export interface AudioRecording {
  id: string                 // sha256 do arquivo servido
  src: string                // /media/corpus/<lang>/<fonte>/<aa>/<sha>.<ext>
  license: string
  author?: string
  source: string
  gender?: string
  duration_ms?: number | null
  url?: string               // página da gravação na fonte
}

export interface CorpusSentence {
  id: string                 // <lang>:<sha1 do texto normalizado>[:16]
  lang: string
  text: string
  n_words: number
  lemmas: string[]
  max_rank: number | null
  grammar: string[]
  cefr: string | null        // estimativa
  difficulty: number | null  // 0..1, estimativa
  register?: string | null
  domain?: string | null
  translations: Translation[]
  recordings: AudioRecording[]
  provenance: SourceRef[]
}

export interface WordRecording { id: string; src: string; license: string; author?: string; speaker?: string; url?: string; source: string }
