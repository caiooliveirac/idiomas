-- Corpus Engine (W20, D-78). Idempotente. Não roda no auto-promote: rodar à mão com psql.
-- A frase é uma entidade própria, com fonte, licença, tradução e gravação em linhas separadas.
-- O áudio NÃO mora aqui nem no git: `object_key` aponta para o armazenamento de mídia (IDIOMAS_MEDIA_DIR hoje,
-- um bucket depois; a chave é a mesma).

CREATE TABLE IF NOT EXISTS corpus_source (
  id text PRIMARY KEY,                 -- 'tatoeba', 'fleurs', 'lingualibre'…
  name text NOT NULL,
  url text NOT NULL,
  license text NOT NULL,               -- licença padrão da fonte (cada item pode ter a sua)
  redistribute boolean NOT NULL,       -- pode servir o arquivo a partir do nosso servidor?
  terms_note text NOT NULL DEFAULT '', -- ex.: Common Voice via Mozilla Data Collective proíbe re-hospedar
  role text NOT NULL DEFAULT 'study' CHECK (role IN ('study', 'eval', 'both'))
);

-- Uma corrida de importação: versão do dataset, parâmetros e contagens. Rastreabilidade.
CREATE TABLE IF NOT EXISTS corpus_import (
  id text PRIMARY KEY,                 -- <fonte>-<idioma>-<versão>-<hash dos parâmetros>
  source_id text NOT NULL REFERENCES corpus_source(id),
  lang text NOT NULL,
  version text NOT NULL,
  params jsonb NOT NULL DEFAULT '{}',
  counts jsonb NOT NULL DEFAULT '{}',
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

-- Frases de estudo. id estável: <lang>:<sha1(texto normalizado)[:16]>. Dedup natural entre fontes.
CREATE TABLE IF NOT EXISTS corpus_sentence (
  id text PRIMARY KEY,
  lang text NOT NULL,
  text text NOT NULL,
  norm text NOT NULL,
  n_words int NOT NULL,
  lemmas text[] NOT NULL DEFAULT '{}',     -- lemas do pacote (W10) presentes na frase
  max_rank int,                            -- rank do lema mais raro (proxy de cobertura i+1)
  unknown int NOT NULL DEFAULT 0,          -- palavras fora do pacote
  chunks text[] NOT NULL DEFAULT '{}',
  grammar text[] NOT NULL DEFAULT '{}',    -- estruturas detectadas (heurística, marcada como derivada)
  topics text[] NOT NULL DEFAULT '{}',
  cefr text,                               -- estimativa, nunca verdade
  difficulty real,                         -- 0..1
  quality real,                            -- 0..1
  register text,
  dialect text,
  domain text,
  review_status text NOT NULL DEFAULT 'auto' CHECK (review_status IN ('auto', 'ok', 'rejected')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS corpus_sentence_lang ON corpus_sentence (lang, max_rank);
CREATE INDEX IF NOT EXISTS corpus_sentence_lemmas ON corpus_sentence USING gin (lemmas);
CREATE INDEX IF NOT EXISTS corpus_sentence_grammar ON corpus_sentence USING gin (grammar);

-- Conjunto de avaliação: tabela à parte, que a API de estudo não lê (separação física, sem vazamento).
CREATE TABLE IF NOT EXISTS corpus_eval_sentence (
  id text PRIMARY KEY,
  lang text NOT NULL,
  text text NOT NULL,
  norm text NOT NULL,
  source_id text NOT NULL REFERENCES corpus_source(id),
  source_item text NOT NULL,
  license text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS corpus_eval_lang ON corpus_eval_sentence (lang, norm);

-- De onde a frase veio. Uma frase pode ter várias origens (Tatoeba e FLEURS com o mesmo texto).
-- kind: original (texto da fonte), derived (transformado por regra), synthetic (gerado por IA).
CREATE TABLE IF NOT EXISTS corpus_provenance (
  sentence_id text NOT NULL REFERENCES corpus_sentence(id) ON DELETE CASCADE,
  source_id text NOT NULL REFERENCES corpus_source(id),
  source_item text NOT NULL,
  import_id text REFERENCES corpus_import(id),
  license text NOT NULL,
  author text NOT NULL DEFAULT '',
  url text NOT NULL DEFAULT '',
  kind text NOT NULL DEFAULT 'original' CHECK (kind IN ('original', 'derived', 'synthetic')),
  PRIMARY KEY (sentence_id, source_id, source_item)
);

CREATE TABLE IF NOT EXISTS corpus_translation (
  id text PRIMARY KEY,                     -- <sentence_id>><lang>:<sha1(texto)[:12]>
  sentence_id text NOT NULL REFERENCES corpus_sentence(id) ON DELETE CASCADE,
  lang text NOT NULL,
  text text NOT NULL,
  source_id text NOT NULL REFERENCES corpus_source(id),
  source_item text NOT NULL DEFAULT '',
  license text NOT NULL,
  author text NOT NULL DEFAULT '',
  kind text NOT NULL DEFAULT 'original' CHECK (kind IN ('original', 'derived', 'synthetic'))
);
CREATE INDEX IF NOT EXISTS corpus_translation_sentence ON corpus_translation (sentence_id);

-- Gravação: de uma frase (sentence_id) ou de uma palavra (word, Lingua Libre). id = sha256 do arquivo servido.
CREATE TABLE IF NOT EXISTS corpus_recording (
  id text PRIMARY KEY,
  lang text NOT NULL,
  sentence_id text REFERENCES corpus_sentence(id) ON DELETE CASCADE,
  word text,                               -- lema normalizado, para pronúncia de palavra
  source_id text NOT NULL REFERENCES corpus_source(id),
  source_item text NOT NULL,
  import_id text REFERENCES corpus_import(id),
  license text NOT NULL,
  author text NOT NULL DEFAULT '',
  url text NOT NULL DEFAULT '',            -- página da gravação na fonte
  speaker text NOT NULL DEFAULT '',
  gender text NOT NULL DEFAULT '',
  duration_ms int,
  bytes int NOT NULL,
  mime text NOT NULL,
  object_key text NOT NULL,                -- corpus/<lang>/<fonte>/<sha[0:2]>/<sha>.<ext>
  kind text NOT NULL DEFAULT 'original' CHECK (kind IN ('original', 'derived', 'synthetic')),
  CHECK (sentence_id IS NOT NULL OR word IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS corpus_recording_sentence ON corpus_recording (sentence_id);
CREATE INDEX IF NOT EXISTS corpus_recording_word ON corpus_recording (lang, word);
