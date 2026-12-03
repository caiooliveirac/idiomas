-- Fonte única do progresso (W19, D-75). Idempotente. Não roda no auto-promote: rodar à mão com psql.
-- Cada linha é um documento do app pelo mesmo caminho relativo do db do Artifact (sem data/users/<uid>/):
-- global, l-de, l-de/cards/<id>, l-de/events/<mês>~<disp>~<parte>, visual/scenes/<id>…
-- `rev` cresce a cada gravação e serve de cursor para "o que mudou desde".
CREATE SEQUENCE IF NOT EXISTS sync_rev;

CREATE TABLE IF NOT EXISTS sync_doc (
  path text PRIMARY KEY,
  data jsonb,
  deleted boolean NOT NULL DEFAULT false,
  rev bigint NOT NULL,
  at_ms bigint NOT NULL,
  device text NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS sync_doc_rev ON sync_doc (rev);
