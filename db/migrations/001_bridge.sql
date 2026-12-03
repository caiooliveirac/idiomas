-- Ponte Artifact ↔ Postgres (D-73). Idempotente. Não roda no auto-promote.
CREATE TABLE IF NOT EXISTS bridge_card (
  lang text NOT NULL,
  id text NOT NULL,
  body jsonb NOT NULL,
  reps int NOT NULL DEFAULT 0,
  last_ms bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (lang, id)
);

CREATE TABLE IF NOT EXISTS bridge_event (
  lang text NOT NULL,
  id text NOT NULL,
  t bigint NOT NULL,
  body jsonb NOT NULL,
  PRIMARY KEY (lang, id)
);

CREATE TABLE IF NOT EXISTS bridge_audio (
  hash text PRIMARY KEY,
  lang text NOT NULL,
  card_id text,
  body jsonb NOT NULL,
  at_ms bigint NOT NULL
);

CREATE TABLE IF NOT EXISTS bridge_gone (
  lang text NOT NULL,
  id text NOT NULL,
  at_ms bigint NOT NULL,
  PRIMARY KEY (lang, id)
);

CREATE TABLE IF NOT EXISTS bridge_cursor (
  side text PRIMARY KEY,
  at_ms bigint NOT NULL
);
