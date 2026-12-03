// Tipos da mineração 2.0 (W04). Contrato com o FSRS: o card ganha o campo opcional `ctx`.

/** Contexto de uma frase minerada de mídia real (inspirado no CardModel do asbplayer e no miscinfo do mpvacious). */
export interface MineCtx {
  /** sessão do Estúdio de onde veio */
  sess?: string
  /** frase anterior e seguinte (raio de 1 fala, até 10 s, como o asbplayer) */
  prev?: string
  next?: string
  /** início e fim em segundos na mídia; ausente em texto sem tempos */
  a?: number
  b?: number
  /** fonte legível (título), link, autor e licença quando conhecidos */
  src: string
  url?: string
  author?: string
  lic?: string
  /** tradução da frase inteira para o português */
  tr?: string
  /** dificuldade estimada 1 (fácil) a 5 */
  diff?: number
  /** motivos da escolha, em português (mostrados no card) */
  why?: string[]
  /** id do clipe de áudio original no banco (l-<lang>/clips/<id>) */
  clip?: string
  /** W16 (I-23): id do quadro do vídeo no meio da fala (l-<lang>/frames/<id>, SHA-256) */
  img?: string
  /** tema da mídia: ia, medicina, outro */
  topic?: string
}

/** Avaliação de uma palavra pelo Claude (só interpreta; o código decide, D-02). */
export interface WordRating {
  lemma?: string
  /** frequência geral no idioma: 5 = entre as 1000 mais comuns … 1 = rara/técnica de nicho */
  f?: number
  /** relevância para os temas do Caio (tecnologia/IA, medicina): 0, 1 ou 2 */
  rel?: number
  gloss?: string
  pt?: string
  translit?: string
  /** nome próprio, interjeição ou ruído: não vale ensinar */
  skip?: boolean
}

export type Ratings = Record<string, WordRating>
