// W12 · Caixa de entrada para agentes (contrato em docs/agent-api.md).
// Sessões do Claude e tarefas agendadas gravam pedidos em data/users/<uid>/l-<lang>/inbox/<id>
// com a ferramenta ArtifactData. O app valida aqui (funções puras, sem db nem React) e só então
// aplica pelas mutações de sempre (D-02: o software é dono do estado; o agente só pede).
import { LANGS, isBeginner, type Level } from './languages'
import { schedule, type Card, type Grade, type SchedOpts } from './fsrs'
import { norm, countWords } from './text'
import { validateMission } from './scenario/validate'
import type { MissionDef } from './scenario/types'
import { layers, prereqsOf, secured, type Graph } from './mastery/prereq'
import { prereqOk } from './mastery/queue'

export const INBOX_V = 1
export const KINDS = ['cards.add', 'review.log', 'note', 'fsrs.params', 'text.add', 'scenario.draft'] as const
export type Kind = typeof KINDS[number]
export const LIMITS = { cards: 50, reviews: 100, note: 280, lemma: 80, front: 400, gloss: 300, why: 300, answer: 600, reviewAgeDays: 7, futureMs: 5 * 60e3, textChars: 20000, paragraphs: 200, title: 160 }
/** Domínios de card que um agente pode pedir; o resto vira "agente". */
export const AGENT_DOMAINS = ['agente', 'serie', 'medicina', 'viagem', 'ia', 'prova', 'estudio']

export type Code =
  | 'bad_doc' | 'bad_version' | 'bad_lang' | 'unknown_kind' | 'bad_payload' | 'too_many' | 'bad_field'
  | 'wrong_script' | 'missing_gloss' | 'duplicate' | 'unknown_card' | 'stale' | 'future' | 'too_old' | 'repeated'
export interface Problem { i?: number; code: Code; msg: string }
export type Status = 'pending' | 'applied' | 'partial' | 'rejected'

export interface InboxDoc {
  id: string; v: number; kind: string; lang: string; created?: number
  from?: { agent?: string; session?: string }; status: Status; payload: any; result?: InboxResult
}
export interface InboxResult { at: number; applied: number; created?: string[]; problems: Problem[] }

export interface Ctx { lang: string; level: Level; now: number; cards: Card[]; seenRids?: Set<string> }

export interface NewCard { lemma: string; word: string; front: string; de: string; pt: string; why?: string; translit?: string }
export interface Review { rid: string; card: string; grade: Grade; at: number; answer?: string; note?: string }
export interface FsrsParams { w: number[]; retention?: number; n_reviews?: number; metrics?: Record<string, number>; date: number }
export type Plan =
  | { kind: 'cards.add'; domain: string; source: string; cards: NewCard[] }
  | { kind: 'review.log'; source: string; reviews: Review[] }
  | { kind: 'note'; source: string; text: string }
  | { kind: 'fsrs.params'; source: string; params: FsrsParams }
  | { kind: 'text.add'; source: string; text: AgentText }
  | { kind: 'scenario.draft'; source: string; mission: MissionDef }

/** Texto que um agente traz (ex.: PDF do Caio): vira item da biblioteca do Ler, marcado para revisão. */
export interface AgentText { title: string; paragraphs: string[]; words: number; url: string; source: string; license: string; topic: string; level: string; summary_pt: string }

export interface Verdict { status: 'ok' | 'partial' | 'rejected'; plan: Plan | null; problems: Problem[] }

// ---------- escrita ----------
// Uma palavra do idioma precisa ter letras da escrita dele (nada de lema em latim num card de japonês).
const SCRIPT: Record<string, RegExp> = {
  latin: /\p{Script=Latin}/u, cyrillic: /\p{Script=Cyrillic}/u, greek: /\p{Script=Greek}/u, arabic: /\p{Script=Arabic}/u,
  hebrew: /\p{Script=Hebrew}/u, han: /\p{Script=Han}/u, kana: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]/u,
  hangul: /[\p{Script=Hangul}\p{Script=Han}]/u, devanagari: /\p{Script=Devanagari}/u, thai: /\p{Script=Thai}/u,
}
// Idiomas que usam mais de uma escrita de verdade (sérvio: latim e cirílico).
const EXTRA_SCRIPTS: Record<string, string[]> = { sr: ['cyrillic'] }

/** true se toda letra do texto pertence às escritas do idioma (dígitos, espaços e pontuação não contam). */
export function scriptOk(text: string, lang: string): boolean {
  const L = LANGS.find(l => l.code === lang)
  if (!L) return false
  const allowed = [L.script, ...(EXTRA_SCRIPTS[lang] || [])].map(s => SCRIPT[s])
  const letters = [...text].filter(ch => /\p{L}/u.test(ch))
  return letters.length > 0 && letters.every(ch => allowed.some(r => r.test(ch)))
}

// ---------- utilitários ----------
const str = (x: unknown, max: number): string | null => {
  if (typeof x !== 'string') return null
  const s = x.replace(/\s+/g, ' ').trim()
  return s && s.length <= max ? s : null
}
const opt = (x: unknown, max: number): string | undefined | null => (x == null || x === '' ? undefined : str(x, max))
const hasMarkup = (s: string) => /[<>]/.test(s)
const GRADE_NAMES: Record<string, Grade> = { again: 1, wrong: 1, hard: 2, good: 3, easy: 4 }
const toGrade = (g: unknown): Grade | null => {
  if (typeof g === 'number' && Number.isInteger(g) && g >= 1 && g <= 4) return g as Grade
  if (typeof g === 'string' && GRADE_NAMES[g.toLowerCase()]) return GRADE_NAMES[g.toLowerCase()]
  return null
}
const verdict = (plan: Plan | null, problems: Problem[], total: number, applied: number): Verdict => ({
  status: !plan || applied === 0 ? 'rejected' : applied < total ? 'partial' : 'ok', plan: applied ? plan : null, problems,
})
const reject = (code: Code, msg: string): Verdict => ({ status: 'rejected', plan: null, problems: [{ code, msg }] })

// ---------- validação ----------
/** Valida um documento da caixa de entrada contra o estado atual do idioma. Não tem efeitos. */
export function validate(doc: unknown, ctx: Ctx): Verdict {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return reject('bad_doc', 'O documento precisa ser um objeto JSON.')
  const d = doc as InboxDoc
  if (d.v !== INBOX_V) return reject('bad_version', `Versão ${String(d.v)} desconhecida; use v: ${INBOX_V}.`)
  if (d.lang !== ctx.lang) return reject('bad_lang', `Pedido em "${String(d.lang)}" gravado na caixa de "${ctx.lang}". Cada idioma tem a sua caixa (l-<lang>/inbox).`)
  if (!KINDS.includes(d.kind as Kind)) return reject('unknown_kind', `Tipo "${String(d.kind)}" desconhecido. Tipos aceitos: ${KINDS.join(', ')}.`)
  if (typeof d.created === 'number' && d.created > ctx.now + LIMITS.futureMs) return reject('future', 'created está no futuro.')
  const p = d.payload
  if (!p || typeof p !== 'object' || Array.isArray(p)) return reject('bad_payload', 'payload precisa ser um objeto.')
  const source = str(d.from?.agent, 60) || 'agente'
  switch (d.kind as Kind) {
    case 'cards.add': return validateCards(p, ctx, source)
    case 'review.log': return validateReviews(p, ctx, source)
    case 'note': {
      const text = str(p.text, LIMITS.note)
      if (!text || hasMarkup(text)) return reject('bad_field', `text precisa ter 1 a ${LIMITS.note} caracteres, sem HTML.`)
      return { status: 'ok', plan: { kind: 'note', source, text }, problems: [] }
    }
    case 'fsrs.params': return validateParams(p, ctx, source)
    case 'text.add': return validateText(p, ctx, source)
    case 'scenario.draft': {
      const m = p.mission
      if (!m || typeof m !== 'object' || Array.isArray(m)) return reject('bad_payload', 'payload.mission precisa ser uma missão no formato do W06 (src/lib/scenario/types.ts).')
      let errs: string[]
      try { errs = validateMission(m as MissionDef) } catch { errs = ['missão malformada'] }
      if (errs.length) return { status: 'rejected', plan: null, problems: errs.slice(0, 20).map(msg => ({ code: 'bad_field' as Code, msg })) }
      return { status: 'ok', plan: { kind: 'scenario.draft', source, mission: m as MissionDef }, problems: [] }
    }
  }
}

function validateCards(p: any, ctx: Ctx, source: string): Verdict {
  if (!Array.isArray(p.cards) || !p.cards.length) return reject('bad_payload', 'payload.cards precisa ser uma lista com pelo menos 1 card.')
  if (p.cards.length > LIMITS.cards) return reject('too_many', `No máximo ${LIMITS.cards} cards por pedido; divida em vários documentos.`)
  const domain = AGENT_DOMAINS.includes(p.domain) ? p.domain : 'agente'
  const needPt = isBeginner(ctx.level)
  const have = new Set(ctx.cards.map(c => norm(c.lemma)))
  const problems: Problem[] = [], cards: NewCard[] = []
  p.cards.forEach((x: any, i: number) => {
    const bad = (code: Code, msg: string) => problems.push({ i, code, msg })
    if (!x || typeof x !== 'object') return bad('bad_field', 'Card precisa ser um objeto.')
    const lemma = str(x.lemma, LIMITS.lemma)
    if (!lemma || hasMarkup(lemma)) return bad('bad_field', `lemma obrigatório, 1 a ${LIMITS.lemma} caracteres, sem HTML.`)
    if (!scriptOk(lemma, ctx.lang)) return bad('wrong_script', `"${lemma}" não está na escrita do idioma ${ctx.lang}.`)
    const front = opt(x.front, LIMITS.front), gloss = opt(x.gloss, LIMITS.gloss), pt = opt(x.pt, LIMITS.gloss)
    const why = opt(x.why, LIMITS.why), translit = opt(x.translit, LIMITS.lemma)
    if ([front, gloss, pt, why, translit].some(v => v === null)) return bad('bad_field', 'front, gloss, pt, why e translit precisam ser texto dentro do limite.')
    if ([front, gloss, pt, why, translit].some(v => v && hasMarkup(v))) return bad('bad_field', 'Sem HTML nos campos; use **palavra** para destacar no front.')
    if (front && !/\*\*[^*]+\*\*/.test(front)) return bad('bad_field', 'front precisa marcar a palavra-alvo com **…**.')
    if (needPt && !pt) return bad('missing_gloss', `Nível ${ctx.level}: o card precisa de pt (glosa em português até o A2).`)
    const key = norm(lemma)
    if (!key || have.has(key)) return bad('duplicate', `Já existe card para "${lemma}".`)
    have.add(key)
    cards.push({ lemma, word: key.slice(0, 40), front: front || `**${lemma}**`, de: gloss || '', pt: pt || '', why: why || undefined, translit: translit || undefined })
  })
  return verdict({ kind: 'cards.add', domain, source, cards }, problems, p.cards.length, cards.length)
}

function validateReviews(p: any, ctx: Ctx, source: string): Verdict {
  if (!Array.isArray(p.reviews) || !p.reviews.length) return reject('bad_payload', 'payload.reviews precisa ser uma lista com pelo menos 1 revisão.')
  if (p.reviews.length > LIMITS.reviews) return reject('too_many', `No máximo ${LIMITS.reviews} revisões por pedido.`)
  const byId = new Map(ctx.cards.map(c => [c.id, c])), byLemma = new Map(ctx.cards.map(c => [norm(c.lemma), c]))
  const seen = new Set(ctx.seenRids || []), last = new Map<string, number>()
  const problems: Problem[] = [], reviews: Review[] = []
  const rows = p.reviews.map((x: any, i: number) => ({ x, i })).sort((a: any, b: any) => (a.x?.at ?? 0) - (b.x?.at ?? 0))
  for (const { x, i } of rows) {
    const bad = (code: Code, msg: string) => problems.push({ i, code, msg })
    if (!x || typeof x !== 'object') { bad('bad_field', 'Revisão precisa ser um objeto.'); continue }
    const rid = str(x.rid, 80)
    if (!rid) { bad('bad_field', 'rid obrigatório: um id único por revisão (evita aplicar duas vezes).'); continue }
    if (seen.has(rid)) { bad('repeated', `rid "${rid}" já foi aplicado.`); continue }
    const card = (typeof x.card === 'string' && byId.get(x.card)) || (typeof x.lemma === 'string' && byLemma.get(norm(x.lemma))) || null
    if (!card) { bad('unknown_card', `Card não encontrado (card: ${String(x.card ?? '')}, lemma: ${String(x.lemma ?? '')}).`); continue }
    const grade = toGrade(x.grade)
    if (!grade) { bad('bad_field', 'grade precisa ser 1–4 ou again/hard/good/easy.'); continue }
    if (typeof x.at !== 'number' || !Number.isFinite(x.at)) { bad('bad_field', 'at precisa ser um timestamp em ms.'); continue }
    if (x.at > ctx.now + LIMITS.futureMs) { bad('future', 'at está no futuro.'); continue }
    if (x.at < ctx.now - LIMITS.reviewAgeDays * 864e5) { bad('too_old', `Revisão com mais de ${LIMITS.reviewAgeDays} dias.`); continue }
    const prev = last.get(card.id) ?? card.last ?? 0
    if (x.at <= prev) { bad('stale', 'Revisão anterior à última revisão do card; a história não é reescrita.'); continue }
    const answer = opt(x.answer, LIMITS.answer), note = opt(x.note, LIMITS.why)
    if (answer === null || note === null) { bad('bad_field', 'answer e note precisam ser texto dentro do limite.'); continue }
    seen.add(rid); last.set(card.id, x.at)
    reviews.push({ rid, card: card.id, grade, at: x.at, answer: answer || undefined, note: note || undefined })
  }
  problems.sort((a, b) => (a.i ?? 0) - (b.i ?? 0))
  return verdict({ kind: 'review.log', source, reviews }, problems, p.reviews.length, reviews.length)
}

const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
function validateText(p: any, ctx: Ctx, source: string): Verdict {
  const title = str(p.title, LIMITS.title)
  if (!title || hasMarkup(title)) return reject('bad_field', `title obrigatório, até ${LIMITS.title} caracteres, sem HTML.`)
  const raw: unknown[] = Array.isArray(p.paragraphs) ? p.paragraphs : typeof p.text === 'string' ? p.text.split(/\n\s*\n/) : []
  const paragraphs = raw.filter((x): x is string => typeof x === 'string').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean)
  if (!paragraphs.length) return reject('bad_payload', 'Mande text (parágrafos separados por linha em branco) ou paragraphs[].')
  if (paragraphs.length > LIMITS.paragraphs || paragraphs.join('').length > LIMITS.textChars) return reject('too_many', `Texto grande demais (até ${LIMITS.textChars} caracteres e ${LIMITS.paragraphs} parágrafos); divida em partes.`)
  if (paragraphs.some(hasMarkup)) return reject('bad_field', 'Sem HTML no texto.')
  // A maioria das letras precisa ser da escrita do idioma (nomes próprios e siglas em latim passam).
  const letters = [...paragraphs.join(' ')].filter(ch => /\p{L}/u.test(ch))
  const inScript = letters.filter(ch => scriptOk(ch, ctx.lang)).length
  if (!letters.length || inScript / letters.length < 0.7) return reject('wrong_script', `O texto não parece estar em ${ctx.lang}.`)
  const url = typeof p.url === 'string' && /^https:\/\//.test(p.url) ? p.url.slice(0, 500) : ''
  const level = CEFR.includes(p.level) ? p.level : ''
  return { status: 'ok', problems: [], plan: { kind: 'text.add', source, text: {
    title, paragraphs, words: countWords(paragraphs.join(' '), ctx.lang), url,
    source: str(p.source, 80) || source, license: str(p.license, 120) || 'uso pessoal', topic: str(p.topic, 40) || 'agente', level,
    summary_pt: str(p.summary_pt, 400) || '',
  } } }
}

function validateParams(p: any, ctx: Ctx, source: string): Verdict {
  const w = p.w
  if (!Array.isArray(w) || ![19, 21].includes(w.length) || !w.every((n: unknown) => typeof n === 'number' && Number.isFinite(n)))
    return reject('bad_field', 'w precisa ter 19 (FSRS-5) ou 21 (FSRS-6) números finitos.')
  if (p.retention != null && !(typeof p.retention === 'number' && p.retention >= 0.7 && p.retention <= 0.97))
    return reject('bad_field', 'retention precisa estar entre 0,7 e 0,97.')
  const metrics = p.metrics && typeof p.metrics === 'object' && !Array.isArray(p.metrics)
    ? Object.fromEntries(Object.entries(p.metrics).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)).slice(0, 12)) as Record<string, number>
    : undefined
  const n = Number.isInteger(p.n_reviews) && p.n_reviews >= 0 ? p.n_reviews : undefined
  return { status: 'ok', plan: { kind: 'fsrs.params', source, params: { w: [...w], retention: p.retention ?? undefined, n_reviews: n, metrics, date: ctx.now } }, problems: [] }
}

// ---------- aplicação pura ----------
/** Cada revisão com o card antes e depois, em ordem de tempo (para o log de eventos do W01). */
export function reviewTrail(cards: Card[], reviews: Review[], retention: number | SchedOpts = 0.9): { r: Review; before: Card; after: Card }[] {
  const cur = new Map(cards.map(c => [c.id, c])), out: { r: Review; before: Card; after: Card }[] = []
  for (const r of [...reviews].sort((a, b) => a.at - b.at)) {
    const before = cur.get(r.card)
    if (!before) continue
    const after = schedule(before, r.grade, r.at, retention)
    cur.set(r.card, after); out.push({ r, before, after })
  }
  return out
}
/** Aplica revisões validadas ao FSRS do app, em ordem de tempo. Devolve só os cards alterados. */
export function applyReviews(cards: Card[], reviews: Review[], retention: number | SchedOpts = 0.9): Card[] {
  const out = new Map<string, Card>()
  for (const x of reviewTrail(cards, reviews, retention)) out.set(x.r.card, x.after)
  return [...out.values()]
}
/** Id de evento estável por rid: o mesmo pedido processado em dois aparelhos gera o mesmo evento (merge por união, D-36). */
export const agentEventId = (rid: string) => 'ea:' + rid

/** Só documentos pendentes, mais antigos primeiro, e no máximo `max` por carga (o resto fica para a próxima). */
export function pendingFirst<T extends { status?: string; created?: number; id: string }>(docs: T[], max = 20): T[] {
  return docs.filter(d => d.status === 'pending').sort((a, b) => (a.created ?? 0) - (b.created ?? 0) || (a.id < b.id ? -1 : 1)).slice(0, max)
}

/** Resumo em português para o aviso do app. */
export function describe(plan: Plan | null, status: Verdict['status'], problems: Problem[]): string {
  const who = plan?.source || 'Um agente'
  const extra = problems.length ? ` (${problems.length} recusado${problems.length > 1 ? 's' : ''})` : ''
  if (!plan) return `${who}: pedido recusado (${problems[0]?.code || 'erro'}).`
  switch (plan.kind) {
    case 'cards.add': return `${who} criou ${plan.cards.length} card${plan.cards.length > 1 ? 's' : ''} para revisar${extra}.`
    case 'review.log': return `${who} registrou ${plan.reviews.length} revis${plan.reviews.length > 1 ? 'ões' : 'ão'} conversada${plan.reviews.length > 1 ? 's' : ''}${extra}.`
    case 'note': return `${who}: ${plan.text}`
    case 'fsrs.params': return `${who} enviou novos parâmetros do FSRS${status === 'ok' ? '' : extra}.`
    case 'text.add': return `${who} pôs na biblioteca o texto "${plan.text.title}" (revise antes de ler).`
    case 'scenario.draft': return `${who} propôs a missão "${plan.mission.title}" (rascunho para revisar).`
  }
}

// ---------- processamento (com dependências injetadas, para testar sem db) ----------
export interface Deps {
  ctx: (code: string) => Ctx
  addCards: (cards: NewCard[], domain: string, source: string) => string[]   // devolve os ids criados
  saveReviewed: (cards: Card[], reviews: Review[]) => void
  saveParams: (p: FsrsParams) => void
  saveText: (id: string, t: AgentText) => void
  saveScenario: (id: string, m: MissionDef) => void
  write: (doc: InboxDoc) => void
  notify: (msg: string) => void
}
const STATUS: Record<Verdict['status'], Status> = { ok: 'applied', partial: 'partial', rejected: 'rejected' }

/** rids já aplicados, lidos dos próprios documentos processados (idempotência sem depender de outro log). */
export const appliedRids = (docs: InboxDoc[]) =>
  new Set(docs.filter(d => d.kind === 'review.log' && d.status !== 'pending').flatMap(d => d.result?.created || []))

/** Processa os pedidos pendentes de um idioma: valida, aplica, grava o resultado no próprio documento e avisa. */
export function processInbox(code: string, docs: InboxDoc[], deps: Deps, retention: number | SchedOpts = 0.9, max = 20): InboxDoc[] {
  const seen = appliedRids(docs), done: InboxDoc[] = [], msgs: string[] = []
  for (const doc of pendingFirst(docs, max)) {
    const c = deps.ctx(code)
    const v = validate(doc, { ...c, seenRids: seen })
    let created: string[] = []
    const p = v.plan
    if (p?.kind === 'cards.add') created = deps.addCards(p.cards, p.domain, p.source)
    else if (p?.kind === 'review.log') { deps.saveReviewed(applyReviews(c.cards, p.reviews, retention), p.reviews); created = p.reviews.map(r => r.rid); created.forEach(r => seen.add(r)) }
    else if (p?.kind === 'fsrs.params') deps.saveParams(p.params)
    else if (p?.kind === 'text.add') { deps.saveText(doc.id, p.text); created = [doc.id] }
    else if (p?.kind === 'scenario.draft') { deps.saveScenario(doc.id, p.mission); created = [doc.id] }
    const out: InboxDoc = { ...doc, status: STATUS[v.status], result: { at: c.now, applied: created.length || (p ? 1 : 0), created, problems: v.problems.slice(0, 60) } }
    deps.write(out); msgs.push(describe(p, v.status, v.problems)); done.push(out)
  }
  // Muitos pedidos de uma vez viram um aviso só (não inundar a tela ao abrir o app).
  if (msgs.length > 3) deps.notify(`${msgs.length} pedidos de agentes processados: ${done.filter(d => d.status !== 'rejected').length} aplicados, ${done.filter(d => d.status === 'rejected').length} recusados.`)
  else msgs.forEach(deps.notify)
  return done
}

// ---------- resumo para agentes (l-<lang>/agent/summary) ----------
export interface SummaryInput {
  lang: string; level: Level; now: number; cards: Card[]; due: number; newLeft: number
  gaps: Record<string, number>; gapEx: { cat: string; orig: string; fix: string; date: string }[]
  interf?: Record<string, number>; focus?: string[]; lexSize: number
  days: { id: string; reviews: number; again: number; minutes: number }[]
  /** W15: grafo de pré-requisitos das construções (W09) e o domínio de cada nó. */
  graph?: Graph; node?: (n: string) => { label: string; p: number; n: number } | undefined
}

/** Grafo para agentes (`getGraph`, I-105): nós com camada, pré-requisitos, domínio (BKT, nível "produz") e se estão liberados. */
export function graphView(g: Graph, node: (n: string) => { label: string; p: number; n: number } | undefined) {
  const layer = new Map<string, number>(); layers(g).forEach((l, i) => l.forEach(n => layer.set(n, i)))
  return {
    nodes: g.nodes.map(id => {
      const s = node(id), pre = prereqsOf(g, id)
      const ok = prereqOk(g, id, n => node(n))
      return { id, layer: layer.get(id) ?? 0, pre, label: s?.label || 'sem_evidencia', p: s ? +s.p.toFixed(2) : null, n: s?.n || 0, secured: !!s && s.n > 0 && secured({ mastery: s.p }), unlocked: ok.ok, missing: ok.missing }
    }),
    edges: g.edges.map(e => [e.pre, e.dep] as [string, string]),
  }
}
/** O que um agente precisa para ajudar sem baixar o banco inteiro: pontos fracos e ids para revisar. */
export function buildSummary(s: SummaryInput) {
  const learned = s.cards.filter(c => c.state && c.state !== 'new')
  const leeches = learned.filter(c => (c.lapses || 0) >= 2).sort((a, b) => (b.lapses || 0) - (a.lapses || 0) || (b.D || 0) - (a.D || 0)).slice(0, 20)
  const hard = learned.filter(c => (c.D || 0) >= 7 && !leeches.includes(c)).sort((a, b) => (b.D || 0) - (a.D || 0)).slice(0, 20)
  const pick = (c: Card) => ({ id: c.id, lemma: c.lemma, pt: c.pt || undefined, lapses: c.lapses || 0, D: c.D ? +c.D.toFixed(2) : undefined, S: c.S ? +c.S.toFixed(1) : undefined, due: c.due })
  const top = (r: Record<string, number> = {}) => Object.entries(r).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => ({ k, n }))
  return {
    v: INBOX_V, lang: s.lang, level: s.level, at: s.now,
    cards: { total: s.cards.length, learned: learned.length, due: s.due, newLeft: s.newLeft },
    leeches: leeches.map(pick), hard: hard.map(pick),
    gaps: top(s.gaps), recentErrors: s.gapEx.slice(0, 12), interference: top(s.interf), focus: s.focus || [],
    lexSize: s.lexSize, last7: s.days.slice(-7),
    dueList: s.cards.filter(c => c.state && c.state !== 'new' && !c.needsReview && (c.due || 0) <= s.now).sort((a, b) => (a.due || 0) - (b.due || 0)).slice(0, 30).map(c => ({ id: c.id, lemma: c.lemma, pt: c.pt || undefined, due: c.due })),
    needsReview: s.cards.filter(c => c.needsReview).length,
    graph: s.graph && s.node ? graphView(s.graph, s.node) : undefined,
    domains: Object.entries(s.cards.reduce((m, c) => { const k = c.domain || 'outro'; m[k] = (m[k] || 0) + 1; return m }, {} as Record<string, number>)).map(([k, n]) => ({ k, n })),
  }
}
