// Ponte Artifact ↔ Postgres (D-73). O merge é puro e idempotente: rodar de novo com o mesmo par não muda o resultado.
// Quem aplica é um mensageiro (scripts/bridge/apply.ts): a página do Artifact não tem rede.
//
// Autoridade: o estado do FSRS (reps, last, due, S, D) fica com quem estudou mais. Empate fica com o Artifact.
// Evento e áudio são união por id/hash: nenhum dos dois lados apaga o que o outro tem.
// `gone` nos dois lados some com o card e impede que ele volte.

export interface BridgeCard {
  id: string
  lemma: string
  word?: string
  front?: string
  pt?: string
  de?: string
  state?: string
  due?: number
  S?: number
  D?: number
  reps?: number
  lapses?: number
  last?: number
  needsReview?: boolean
}

export interface BridgeEvent { id: string; t: number; kind: string; body?: unknown }
export interface BridgeAudio { hash: string; text: string; voice: string; at: number; cardId?: string }

export interface BridgeLang {
  cards: BridgeCard[]
  events: BridgeEvent[]
  audio: BridgeAudio[]
  /** ids removidos de propósito; vencem a cópia do outro lado */
  gone?: string[]
}

export interface BridgeSnap { v: 1; at: number; langs: Record<string, BridgeLang> }

export interface InboxCard { lemma: string; front?: string; pt?: string; gloss?: string; why?: string }
export interface InboxDoc {
  v: 1
  kind: 'cards.add'
  lang: string
  created: number
  from: { agent: string }
  status: 'pending'
  payload: { domain: string; cards: InboxCard[] }
}

const empty = (): BridgeLang => ({ cards: [], events: [], audio: [] })
const langOk = (s: string) => /^[a-z]{2}$/.test(s)
const sched = (c: BridgeCard) => (c.reps || 0) * 1e15 + (c.last || 0)

function fill(keep: BridgeCard, other: BridgeCard): BridgeCard {
  const o = { ...keep }
  for (const k of ['word', 'front', 'pt', 'de', 'lemma'] as const) if (!o[k] && other[k]) o[k] = other[k]
  if (num(o.reps) !== '0') delete o.needsReview
  return o
}

/** O card que estudou mais leva o agendamento. O outro só completa campo vazio. */
export function preferCard(artifact: BridgeCard, server: BridgeCard): BridgeCard {
  if (sched(server) > sched(artifact)) return fill(server, artifact)
  return fill(artifact, server)
}

export function mergeSnaps(artifact: BridgeSnap, server: BridgeSnap): BridgeSnap {
  const langs = new Set([...Object.keys(artifact.langs), ...Object.keys(server.langs)].filter(langOk))
  const out: BridgeSnap = { v: 1, at: Math.max(artifact.at || 0, server.at || 0), langs: {} }
  for (const lang of langs) {
    const a = artifact.langs[lang] || empty()
    const b = server.langs[lang] || empty()
    const gone = new Set([...(a.gone || []), ...(b.gone || [])])
    const cards = new Map<string, BridgeCard>()
    for (const c of a.cards) if (c.id && !gone.has(c.id)) cards.set(c.id, c)
    for (const c of b.cards) {
      if (!c.id || gone.has(c.id)) continue
      const prev = cards.get(c.id)
      cards.set(c.id, prev ? preferCard(prev, c) : c)
    }
    const events = new Map<string, BridgeEvent>()
    for (const e of [...a.events, ...b.events]) if (e.id && !events.has(e.id)) events.set(e.id, e)
    const audio = new Map<string, BridgeAudio>()
    for (const x of [...a.audio, ...b.audio]) {
      if (!x.hash) continue
      const prev = audio.get(x.hash)
      if (!prev || x.at >= prev.at) audio.set(x.hash, x)
    }
    out.langs[lang] = {
      cards: [...cards.values()],
      events: [...events.values()],
      audio: [...audio.values()],
      gone: [...gone],
    }
  }
  return out
}

/** Cards que o servidor tem e o Artifact ainda não. O app só cria card pela caixa, em lotes de 50. */
export function inboxDocs(artifact: BridgeSnap, merged: BridgeSnap, now: number): InboxDoc[] {
  const docs: InboxDoc[] = []
  for (const [lang, side] of Object.entries(merged.langs)) {
    const have = new Set((artifact.langs[lang]?.cards || []).map(c => c.id))
    const fresh = side.cards.filter(c => c.id && !have.has(c.id) && c.lemma.trim())
    for (let i = 0; i < fresh.length; i += 50) {
      const slice = fresh.slice(i, i + 50)
      docs.push({
        v: 1, kind: 'cards.add', lang, created: now, status: 'pending',
        from: { agent: 'ponte' },
        payload: {
          domain: 'agente',
          cards: slice.map(c => ({ lemma: c.lemma, front: c.front, pt: c.pt, gloss: c.de, why: 'ponte com o servidor' })),
        },
      })
    }
  }
  return docs
}

const q = (s: string) => "'" + String(s).replace(/'/g, "''") + "'"
const jb = (v: unknown) => q(JSON.stringify(v)) + '::jsonb'
const num = (v: unknown) => {
  const x = typeof v === 'number' ? v : NaN
  return Number.isFinite(x) ? String(Math.trunc(x)) : '0'
}

/** SQL idempotente do snapshot já fundido. Não apaga idioma ausente do snapshot. */
export function upsertSql(snap: BridgeSnap): string {
  const lines = ['BEGIN;']
  for (const [lang, side] of Object.entries(snap.langs)) {
    if (!langOk(lang)) continue
    for (const id of side.gone || []) {
      lines.push(`DELETE FROM bridge_card WHERE lang = ${q(lang)} AND id = ${q(id)};`)
      lines.push(`INSERT INTO bridge_gone (lang, id, at_ms) VALUES (${q(lang)}, ${q(id)}, ${num(snap.at)}) ON CONFLICT (lang, id) DO UPDATE SET at_ms = EXCLUDED.at_ms;`)
    }
    for (const c of side.cards) {
      if (!c.id || (side.gone || []).includes(c.id)) continue
      lines.push(
        `INSERT INTO bridge_card (lang, id, body, reps, last_ms) VALUES (${q(lang)}, ${q(c.id)}, ${jb(c)}, ${num(c.reps)}, ${num(c.last)}) ` +
        `ON CONFLICT (lang, id) DO UPDATE SET body = EXCLUDED.body, reps = EXCLUDED.reps, last_ms = EXCLUDED.last_ms ` +
        `WHERE bridge_card.reps < EXCLUDED.reps OR (bridge_card.reps = EXCLUDED.reps AND bridge_card.last_ms <= EXCLUDED.last_ms);`,
      )
    }
    for (const e of side.events) {
      if (!e.id) continue
      lines.push(`INSERT INTO bridge_event (lang, id, t, body) VALUES (${q(lang)}, ${q(e.id)}, ${num(e.t)}, ${jb(e)}) ON CONFLICT (lang, id) DO NOTHING;`)
    }
    for (const a of side.audio) {
      if (!a.hash) continue
      lines.push(
        `INSERT INTO bridge_audio (hash, lang, card_id, body, at_ms) VALUES (${q(a.hash)}, ${q(lang)}, ${a.cardId ? q(a.cardId) : 'NULL'}, ${jb(a)}, ${num(a.at)}) ` +
        `ON CONFLICT (hash) DO UPDATE SET body = EXCLUDED.body, at_ms = EXCLUDED.at_ms, card_id = COALESCE(EXCLUDED.card_id, bridge_audio.card_id) WHERE bridge_audio.at_ms <= EXCLUDED.at_ms;`,
      )
    }
  }
  lines.push(`INSERT INTO bridge_cursor (side, at_ms) VALUES ('merged', ${num(snap.at)}) ON CONFLICT (side) DO UPDATE SET at_ms = GREATEST(bridge_cursor.at_ms, EXCLUDED.at_ms);`)
  lines.push('COMMIT;')
  return lines.join('\n')
}

function asEvent(e: unknown): BridgeEvent | null {
  if (!e || typeof e !== 'object') return null
  const x = e as BridgeEvent
  if (typeof x.id !== 'string' || !x.id) return null
  return { ...x, t: typeof x.t === 'number' ? x.t : 0, kind: typeof x.kind === 'string' ? x.kind : '' }
}

/** O backup do app (`idiomas-export`) ou um BridgeSnap v1. Eventos podem vir soltos ou em lotes `{ events: [...] }`. */
export function snapFrom(raw: unknown, now = Date.now()): BridgeSnap {
  if (!raw || typeof raw !== 'object') throw new Error('snapshot vazio')
  const o = raw as { v?: unknown; format?: unknown; exportedAt?: unknown; langs?: unknown; at?: unknown }
  if (!o.langs || typeof o.langs !== 'object') throw new Error('snapshot sem langs')
  if (o.v === 1 && o.format !== 'idiomas-export') return o as BridgeSnap
  if (o.format !== 'idiomas-export') throw new Error('esperado BridgeSnap v1 ou idiomas-export')
  const at = typeof o.exportedAt === 'string' ? Date.parse(o.exportedAt) : now
  const langs: Record<string, BridgeLang> = {}
  for (const [lang, side] of Object.entries(o.langs as Record<string, { cards?: unknown; events?: unknown }>)) {
    if (!langOk(lang) || !side || typeof side !== 'object') continue
    const cards = Array.isArray(side.cards)
      ? side.cards.filter((c): c is BridgeCard => !!c && typeof c === 'object' && typeof (c as BridgeCard).id === 'string' && typeof (c as BridgeCard).lemma === 'string')
      : []
    const events: BridgeEvent[] = []
    if (Array.isArray(side.events)) {
      for (const item of side.events) {
        if (item && typeof item === 'object' && Array.isArray((item as { events?: unknown }).events)) {
          for (const e of (item as { events: unknown[] }).events) { const ev = asEvent(e); if (ev) events.push(ev) }
        } else { const ev = asEvent(item); if (ev) events.push(ev) }
      }
    }
    langs[lang] = { cards, events, audio: [] }
  }
  return { v: 1, at: Number.isFinite(at) ? at : now, langs }
}
