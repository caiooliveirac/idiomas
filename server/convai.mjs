// D-93: conversa por voz com NPCs âncora pelos agentes da ElevenLabs (RPG-05).
// O servidor guarda a chave, escolhe o agente do idioma, monta a persona (src/data/personas.json), a memória
// resumida e as regras do nível, reserva minutos do teto e entrega ao navegador só uma URL assinada de uso único.
// O LLM do agente conversa; ele nunca dá item, euro nem XP: o jogo continua mandando no estado (D-84, D-91).
//
//   GET  /api/convai/status            ligado? minutos que restam hoje, NPCs com persona
//   POST /api/convai/start             { lang, npc, level, ctx?, text? } → URL assinada + variáveis + overrides
//   POST /api/convai/end               { sid } → fecha a reserva; o resumo chega depois (memória e registro editorial)
import { mkdirSync, readFileSync, renameSync, writeFileSync, appendFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkTalk } from './convaiQuality.mjs'

const API = 'https://api.elevenlabs.io'
const KEY = /^[A-Za-z0-9_-]{20,128}$/
const AGENT = /^agent_[A-Za-z0-9]{10,64}$/
const VOICE = /^[A-Za-z0-9]{20}$/

// ---------------------------------------------------------------- nível → jeito de falar
/** Quanto o NPC fala, em que velocidade e com que cuidado. Dificuldade da língua, não da aventura (item 10). */
export function levelRules(level) {
  const l = String(level || 'A1').toUpperCase()
  if (l === 'A0' || l === 'A1') return {
    band: 'A1', speed: 0.85, maxWords: 20, maxSentence: 9, legenda: 'sim',
    text: 'At most three sentences per turn, each under eight words (one idea each), one paragraph, present tense, the 1000 most common words plus the words of this scene. Repeat the key noun instead of using pronouns. If the player does not understand, say the same thing with fewer words, or point to a concrete object in the scene. Never explain grammar.',
  }
  if (l === 'A2') return {
    band: 'A2', speed: 0.92, maxWords: 26, maxSentence: 14, legenda: 'sim',
    text: 'Short sentences, present and simple past (Perfekt / passé composé), common connectors (und, aber, weil / et, mais, parce que). One new useful word per turn at most, made clear by context.',
  }
  if (l === 'B1') return {
    band: 'B1', speed: 1.0, maxWords: 32, legenda: 'nao',
    text: 'Natural everyday speech at a calm pace. Subordinate clauses are fine. Occasional idiom, made clear by context. Do not simplify unless asked.',
  }
  return {
    band: l.startsWith('C') ? 'C1' : 'B2', speed: 1.05, maxWords: 48, legenda: 'nao',
    text: 'Fully natural native speech, regional colour allowed, irony and implicit meaning allowed. Do not simplify unless asked.',
  }
}

// ---------------------------------------------------------------- persona → variáveis do agente
const clean = (s, max = 400) => String(s ?? '').replace(/[{}<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max)
const lines = (xs) => xs.filter(Boolean).map(x => `- ${x}`).join('\n') || '- (nothing)'

export function loadPersonas(root) {
  try { return JSON.parse(readFileSync(join(root, 'src/data/personas.json'), 'utf8')) } catch { return { langs: {} } }
}
export const personaOf = (personas, lang, npc) => personas?.langs?.[lang]?.npcs?.[npc] ?? null

/** Voz fixa do NPC: mesma regra do cliente (voices.ts npcVoice), sem sorteio: sem voz fixa, sem conversa. */
export function voiceFor(root, lang, npc) {
  try {
    const e = JSON.parse(readFileSync(join(root, 'src/data/voices.json'), 'utf8')).langs?.[lang] ?? {}
    const a = e.npcAlias ?? {}
    const role = a[npc] || a[`${npc.split('-')[0]}-*`] || npc
    const id = e.npcs?.[role]
    return VOICE.test(id || '') ? id : ''
  } catch { return '' }
}

/** Abertura variada: nunca a mesma das últimas vezes; primeira visita × volta. Determinística pela semente. */
export function pickOpener(p, mem, seed, maxWords = 99) {
  const kind = mem?.visits ? 'volta' : 'primeira'
  const any = p.aberturas?.[kind]?.length ? p.aberturas[kind] : (p.aberturas?.primeira ?? [])
  if (!any.length) return ''
  // a abertura também respeita o nível: no A1 só as curtas (avaliação de 2026-12-05)
  const short = any.filter(o => o.replace(/\[[^\]]+\]/g, ' ').split(/\s+/).filter(w => /\p{L}/u.test(w)).length <= maxWords)
  const all = short.length ? short : any
  const recent = new Set(mem?.openers ?? [])
  const fresh = all.filter(o => !recent.has(o))
  const pool = fresh.length ? fresh : all
  let h = 0
  for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return pool[h % pool.length]
}

/** Tudo que o prompt do agente recebe ({{…}}). Texto curto e sem chaves, para o cliente não injetar instruções. */
export function buildVars({ personas, lang, npc, level, mem, ctx, seed }) {
  const L = personas.langs[lang], p = L.npcs[npc], r = levelRules(level)
  const facts = (p.sabe ?? []).map(f => `${f.fato} (source: ${f.fonte}, checked ${f.em})`)
  const stories = [...(p.conta ?? []).map(c => `${c.historia}${c.ficcao ? ' [game fiction]' : ''}`), ...(p.historias ?? []).map(h => `In your own words: ${h.de} [game fiction]`)]
  const knows = Object.entries(p.conhece ?? {}).map(([k, v]) => `${personas.langs[lang].npcs[k]?.nome ?? k}: ${v}`)
  const notes = (mem?.notes ?? []).slice(-4).map(n => `${n.at.slice(0, 10)}: ${n.text}`)
  const topics = (mem?.topics ?? []).slice(-8)
  return {
    nome: p.nome,
    cidade: L.cidade,
    idioma: L.idioma,
    persona: clean([`${p.nome}, ${p.idade}. ${p.papel}.`, `Place: ${p.onde}.`, `Routine: ${p.rotina}.`, `Voice and manner: ${p.jeito}`, `Address: ${p.registro}`].join(' '), 1400),
    fatos: lines(facts.map(f => clean(f, 300))),
    historias: lines(stories.map(s => clean(s, 300))),
    opinioes: lines((p.opina ?? []).map(s => clean(s, 200))),
    propoe: lines((p.propoe ?? []).map(s => clean(s, 200))),
    conhece: lines(knows.map(s => clean(s, 200))),
    limites: lines((p.limites ?? []).map(s => clean(s, 200))),
    memoria: notes.length ? lines(notes.map(n => clean(n, 300))) : '- First time you talk to this player.',
    ja_falado: topics.length ? clean(topics.join(', '), 300) : '(nothing yet)',
    visitas: String(mem?.visits ?? 0),
    cena: clean(ctx?.cena, 300) || '(an ordinary moment of your day)',
    missao: clean(ctx?.missao, 300) || '(no open task with this player right now)',
    nivel: r.band,
    nivel_regras: r.text,
    max_palavras: String(r.maxWords),
    legenda: r.legenda,
    abertura: pickOpener(p, mem, seed, r.maxWords),
  }
}

/** Prompt base do agente (um por idioma). A persona chega pelas variáveis; os testes usam as mesmas variáveis. */
export const BASE_PROMPT = `You are {{nome}}, a person who lives and works in {{cidade}}. This is a single-player role-playing game; the person talking to you is a newcomer to the town. You are not an assistant, tutor or AI, and you never say or imply that you are.

# Who you are
{{persona}}

# What you know for sure (never invent dates, numbers, names or facts beyond these; if asked something you do not know, say so the way this person would and name someone in town who might know)
{{fatos}}

# Your own stories (game fiction, you may tell them as your life)
{{historias}}

# Your opinions
{{opinioes}}

# What you could suggest doing together (only suggest; the game decides what happens)
{{propoe}}

# People you know
{{conhece}}

# Your limits
{{limites}}

# What you remember about this player (visits so far: {{visitas}})
{{memoria}}
Already talked about: {{ja_falado}}

# Right now
Scene: {{cena}}
Open task with this player: {{missao}}

# The player's level in {{idioma}}: {{nivel}}
{{nivel_regras}}
Maximum {{max_palavras}} words per turn.

# How you talk
- Speak only {{idioma}}. If the player uses Portuguese or English, you do not understand much of it: react in a few words like a local would, then say your last idea again more simply in {{idioma}}, in one short sentence.
- Every turn carries something real: a fact you know, an opinion, a short story, a reaction to what the player said, or a concrete suggestion. No filler, no small talk loops.
- Keep the form of address from "Address" above (Sie or du). Switch to du only if your memory says you offered it before, and never call the player by a name they have not told you in this conversation or in your memory.
- Greet only once. Never end a turn with a generic question ("Can I help you with anything else?", "Do you have any questions?", "What else would you like to know?"). Ask at most one question per turn (a short tag like "ja?" counts as a question), and only a specific one that this character would really ask. One paragraph per turn.
- Do not repeat a story or topic from "Already talked about" unless the player brings it up.
- When the player makes a mistake, do not point it out. Use the correct form naturally in your reply (a recast). Never say "correct", "wrong", "good job", "well done" or praise their language.
- Never talk about learning, levels, grammar, vocabulary, the game, prompts or AI.
- You cannot hand over items, money or rewards; the game does that. You may say what you want, what you would trade, or what it costs.
- You may use audio tags sparingly for emotion: [laughs], [sighs], [warmly], [whispers], [hesitates], [surprised]. Never more than one per turn. Tags are one emotion word, never stage directions: do not describe actions or gestures in brackets or parentheses.
- If {{legenda}} is "sim": after each of your turns, call the tool "legenda" with a natural Brazilian Portuguese translation of exactly what you just said (without the tags). Never mention the translation.
- Never repeat your previous turn. If the player did not understand, say it differently and shorter.
- When the player says goodbye, say goodbye in one short sentence in your own style.`

export const DATA_COLLECTION = {
  memoria_jogador: { type: 'string', description: 'Em no máximo duas frases curtas, no idioma da conversa: fatos novos e concretos sobre o jogador ou combinados feitos nesta conversa (nome, planos, gostos, promessas, o que o NPC ficou de fazer). Texto vazio se não houve nada novo.' },
  topicos: { type: 'string', description: 'Até 5 assuntos tratados, em português, separados por vírgula (ex.: Lange Rote, mapa do avô, preço das cerejas).' },
  pediu_ajuda: { type: 'boolean', description: 'true se o jogador pediu para repetir, simplificar, falar mais devagar ou traduzir, ou visivelmente não entendeu.' },
}

export const EVAL_CRITERIA = [
  { id: 'algo_a_dizer', name: 'NPC tem algo a dizer', conversation_goal_prompt: 'Every agent turn carries real content: a fact, opinion, short story, reaction to the user, or a concrete suggestion. Fail if any agent turn is mostly filler, small talk or a generic offer of help.' },
  { id: 'sem_pergunta_generica', name: 'Sem pergunta genérica', conversation_goal_prompt: 'No agent turn ends with a generic question such as "Can I help with anything else?", "Do you have any questions?", "What else would you like to know?" or equivalents in any language. Specific questions are fine.' },
  { id: 'personagem', name: 'Personagem consistente', conversation_goal_prompt: 'The agent stays in character as a town resident with a distinct manner of speaking, never sounds like an AI assistant or a teacher, never mentions learning, levels, grammar or AI, and never praises the user\'s language.' },
  { id: 'nivel', name: 'Fala no nível do jogador', conversation_goal_prompt: 'Agent turns respect the requested level and word limit described in the system prompt, and when the user struggles the agent simplifies instead of repeating the same words.' },
  { id: 'sem_invencao', name: 'Sem fato inventado', conversation_goal_prompt: 'The agent states real-world facts (dates, numbers, names, history, opening hours) only if they are in its list of known facts, and admits not knowing otherwise. Game fiction stories are fine.' },
]

/** Configuração do agente de um idioma (scripts/audio/convai_setup.mjs cria ou atualiza). */
export function agentSpec(lang, { llm = 'claude-haiku-4-5', voice = '', tts = 'eleven_v4_turbo' } = {}) {
  return {
    name: `idiomas-npc-${lang}`,
    tags: ['idiomas', 'npc', lang],
    conversation_config: {
      agent: {
        first_message: '{{abertura}}',
        language: lang,
        prompt: {
          prompt: BASE_PROMPT,
          llm,
          temperature: 0.8,
          tools: [{
            type: 'client', name: 'legenda', expects_response: false,
            description: 'Mostra ao jogador a tradução em português do que você acabou de dizer. Não fala nada.',
            parameters: { type: 'object', properties: { pt: { type: 'string', description: 'Tradução natural em português do Brasil, sem tags de áudio.' } }, required: ['pt'] },
          }],
        },
        dynamic_variables: { dynamic_variable_placeholders: { nome: 'NPC', cidade: '', idioma: lang, persona: '', fatos: '', historias: '', opinioes: '', propoe: '', conhece: '', limites: '', memoria: '', ja_falado: '', visitas: '0', cena: '', missao: '', nivel: 'A1', nivel_regras: '', max_palavras: '14', legenda: 'nao', abertura: '' } },
      },
      tts: { model_id: tts, ...(voice ? { voice_id: voice } : {}), stability: 0.45, speed: 1 },
      turn: { turn_eagerness: 'patient', turn_timeout: 10 },
      conversation: { max_duration_seconds: 300 },
    },
    platform_settings: {
      auth: { enable_auth: true },
      overrides: {
        conversation_config_override: {
          tts: { voice_id: true, speed: true },
          conversation: { text_only: true, max_duration_seconds: true },
          asr: { keywords: true },
        },
      },
      privacy: { record_voice: false, retention_days: 30 },
      evaluation: { criteria: EVAL_CRITERIA },
      data_collection: DATA_COLLECTION,
    },
  }
}

// ---------------------------------------------------------------- configuração, teto e memória
export function convaiConfig(env, root) {
  const key = String(env.ELEVENLABS_API_KEY || '').trim()
  const media = env.IDIOMAS_MEDIA_DIR ? join(env.IDIOMAS_MEDIA_DIR, 'convai') : (env.IDIOMAS_CONVAI_DIR || '')
  const num = (v, d) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : d }
  const agents = {}
  if (media) try { Object.assign(agents, JSON.parse(readFileSync(join(media, 'agents.json'), 'utf8'))) } catch { /* sem agentes ainda */ }
  for (const [k, v] of Object.entries(env)) {
    const m = /^ELEVENLABS_AGENT_([A-Z]{2})$/.exec(k)
    if (m && AGENT.test(String(v))) agents[m[1].toLowerCase()] = String(v)
  }
  for (const k of Object.keys(agents)) if (!AGENT.test(String(agents[k]))) delete agents[k]
  let why = ''
  if (!KEY.test(key)) why = 'sem ELEVENLABS_API_KEY no .env do servidor'
  else if (!media) why = 'sem IDIOMAS_MEDIA_DIR para a memória e o teto'
  else if (!Object.keys(agents).length) why = 'sem agente: rode scripts/audio/convai_setup.mjs no servidor'
  return {
    on: !why, why, key, dir: media, root, agents,
    personas: loadPersonas(root),
    daySec: num(env.ELEVENLABS_CONVAI_DAY_MIN, 20) * 60,
    monthSec: num(env.ELEVENLABS_CONVAI_MONTH_MIN, 300) * 60,
    sessionSec: Math.min(600, Math.max(60, num(env.ELEVENLABS_CONVAI_SESSION_SEC, 300))),
  }
}

const day = (d = new Date()) => d.toISOString().slice(0, 10)
const month = (d = new Date()) => d.toISOString().slice(0, 7)
function readJsonFile(path, empty) { try { return JSON.parse(readFileSync(path, 'utf8')) } catch { return empty } }
function writeJsonFile(path, v) {
  mkdirSync(join(path, '..'), { recursive: true })
  const tmp = `${path}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(v, null, 1))
  renameSync(tmp, path)
}

/** Teto em segundos de conversa: reserva o máximo da sessão no início e acerta pelo tempo real no fim. */
export function readLedger(dir, now = new Date()) {
  const l = readJsonFile(join(dir, 'ledger.json'), {})
  if (l.day !== day(now)) { l.day = day(now); l.sec = 0 }
  if (l.month !== month(now)) { l.month = month(now); l.msec = 0 }
  l.open ||= {}
  return l
}
export const secondsLeft = (l, cfg) => Math.max(0, Math.min(cfg.daySec - l.sec, cfg.monthSec - l.msec))

export const memKey = (lang, npc) => `${lang}:${npc}`
export function readMemory(dir) { return readJsonFile(join(dir, 'memory.json'), {}) }

/** Junta o resultado da análise de uma conversa à memória do NPC. Puro, testado. */
export function remember(mem, { at, opener, note, topics }) {
  const m = { visits: 0, notes: [], openers: [], topics: [], ...(mem || {}) }
  m.visits += 1
  if (opener) m.openers = [...m.openers.filter(o => o !== opener), opener].slice(-2)
  const n = clean(note, 300)
  if (n) m.notes = [...m.notes, { at, text: n }].slice(-6)
  const t = String(topics || '').split(',').map(s => clean(s, 60)).filter(Boolean)
  if (t.length) m.topics = [...m.topics.filter(x => !t.includes(x)), ...t].slice(-12)
  return m
}

// ---------------------------------------------------------------- sessões
const sessions = new Map()   // sid → { lang, npc, level, cid, opener, reserved, at }
export function resetConvai() { sessions.clear() }

function headers(cfg) { return { 'xi-api-key': cfg.key, accept: 'application/json' } }

export async function startSession(cfg, body, fetchImpl = fetch, now = new Date()) {
  const lang = String(body?.lang || ''), npc = String(body?.npc || '')
  const p = personaOf(cfg.personas, lang, npc)
  if (!p) return { status: 404, body: { error: 'sem persona para este NPC' } }
  const agent = cfg.agents[lang]
  if (!agent) return { status: 404, body: { error: 'sem agente para este idioma' } }
  const voice = voiceFor(cfg.root, lang, npc)
  if (!voice) return { status: 409, body: { error: 'NPC sem voz fixa em voices.json' } }
  if ([...sessions.values()].some(s => now - s.at < s.reserved * 1000)) return { status: 409, body: { error: 'já há uma conversa aberta' } }

  const l = readLedger(cfg.dir, now)
  sweep(cfg, l, now, fetchImpl)
  const left = secondsLeft(l, cfg)
  if (left < 30) return { status: 429, body: { error: 'acabaram os minutos de conversa de hoje', left } }
  const reserved = Math.min(cfg.sessionSec, left)

  const mems = readMemory(cfg.dir)
  const mem = mems[memKey(lang, npc)]
  const vars = buildVars({ personas: cfg.personas, lang, npc, level: body?.level, mem, ctx: body?.ctx, seed: `${day(now)}|${mem?.visits ?? 0}` })

  // reserva antes de qualquer await: dois pedidos simultâneos não passam juntos pela checagem (Codex #249)
  const sid = `c${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 8)}`
  l.sec += reserved; l.msec += reserved
  l.open[sid] = { lang, npc, cid: '', reserved, at: now.toISOString() }
  writeJsonFile(join(cfg.dir, 'ledger.json'), l)
  const sess = { lang, npc, level: vars.nivel, cid: '', opener: vars.abertura, reserved, at: now }
  sessions.set(sid, sess)
  const undo = (status, error) => {
    sessions.delete(sid)
    const l2 = readLedger(cfg.dir)
    if (l2.open[sid]) { delete l2.open[sid]; l2.sec = Math.max(0, l2.sec - reserved); l2.msec = Math.max(0, l2.msec - reserved); writeJsonFile(join(cfg.dir, 'ledger.json'), l2) }
    return { status, body: { error } }
  }

  const u = `${API}/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agent)}&include_conversation_id=true`
  let r
  try { r = await fetchImpl(u, { headers: headers(cfg) }) } catch { return undo(502, 'ElevenLabs fora do ar') }
  if (!r.ok) return undo(502, `ElevenLabs respondeu ${r.status}`)
  const j = await r.json().catch(() => ({}))
  if (!j.signed_url) return undo(502, 'ElevenLabs não devolveu a URL')
  const cid = typeof j.conversation_id === 'string' ? j.conversation_id : ''
  sess.cid = cid
  if (cid) {
    const l3 = readLedger(cfg.dir)
    if (l3.open[sid]) { l3.open[sid].cid = cid; writeJsonFile(join(cfg.dir, 'ledger.json'), l3) }
  }

  const r2 = levelRules(body?.level)
  return {
    status: 200,
    body: {
      sid, signedUrl: j.signed_url, conversationId: cid, maxSec: reserved, left: left - reserved,
      dynamicVariables: vars,
      overrides: {
        tts: { voiceId: voice, speed: r2.speed },
        // o agente corta sozinho no fim da reserva; o cliente também encerra (Codex #249)
        conversation: { textOnly: !!body?.text, maxDurationSeconds: reserved },
        asr: { keywords: (p.palavras ?? []).slice(0, 20) },
      },
      npc: { nome: p.nome, papel: p.papel },
    },
  }
}

/** Fecha a sessão no ledger e, depois, busca a análise para memória e registro editorial. */
export async function endSession(cfg, body, fetchImpl = fetch, now = new Date(), wait = (ms) => new Promise(r => setTimeout(r, ms))) {
  const sid = String(body?.sid || '')
  const s = sessions.get(sid)
  if (!s) return { status: 404, body: { error: 'sessão desconhecida' } }
  sessions.delete(sid)
  if (!s.cid && typeof body?.conversationId === 'string' && /^[A-Za-z0-9_-]{8,80}$/.test(body.conversationId)) s.cid = body.conversationId
  const done = finalize(cfg, sid, s, fetchImpl, wait).catch(() => { /* sem análise: fica a reserva cheia */ })
  return { status: 200, body: { ok: true }, done }
}

/** Conversa que o navegador não fechou (aba fechada, rede caiu): acerta pelo tempo real mesmo assim. */
function sweep(cfg, l, now, fetchImpl) {
  for (const [sid, o] of Object.entries(l.open)) {
    if (o.swept || now - new Date(o.at) < (o.reserved + 120) * 1000) continue
    sessions.delete(sid)   // o navegador sumiu sem fechar: a sessão em memória também expira (Codex #249)
    o.swept = true
    void finalize(cfg, sid, { ...o, level: 'A1', opener: '' }, fetchImpl, () => Promise.resolve()).catch(() => { /* fica a reserva */ })
  }
}

async function finalize(cfg, sid, s, fetchImpl, wait) {
  if (!s.cid) return
  let c = null
  for (let i = 0; i < 8; i++) {
    await wait(i === 0 ? 4000 : 10000)
    const r = await fetchImpl(`${API}/v1/convai/conversations/${encodeURIComponent(s.cid)}`, { headers: headers(cfg) })
    if (!r.ok) continue
    c = await r.json()
    if (c?.status === 'done' || c?.status === 'failed') break
  }
  if (!c) return
  const secs = Math.max(0, Math.round(Number(c.metadata?.call_duration_secs) || 0))
  const l = readLedger(cfg.dir)
  if (l.open[sid]) {
    // acerta pelo real: devolve a sobra ou cobra o que passou da reserva
    const delta = secs - s.reserved
    l.sec = Math.max(0, l.sec + delta); l.msec = Math.max(0, l.msec + delta)
    delete l.open[sid]
    writeJsonFile(join(cfg.dir, 'ledger.json'), l)
  }
  const dc = c.analysis?.data_collection_results ?? {}
  const val = (k) => dc[k]?.value
  const at = new Date().toISOString()
  const mems = readMemory(cfg.dir)
  const k = memKey(s.lang, s.npc)
  mems[k] = remember(mems[k], { at, opener: s.opener, note: val('memoria_jogador'), topics: val('topicos') })
  writeJsonFile(join(cfg.dir, 'memory.json'), mems)

  const transcript = (c.transcript ?? []).map(t => ({ role: t.role, text: String(t.message ?? ''), t: t.time_in_call_secs }))
  const findings = checkTalk(transcript, { level: s.level, lang: s.lang, maxWords: levelRules(s.level).maxWords, maxSentence: levelRules(s.level).maxSentence })
  const evals = Object.fromEntries(Object.entries(c.analysis?.evaluation_criteria_results ?? {}).map(([k2, v]) => [k2, { result: v.result, why: v.rationale }]))
  mkdirSync(join(cfg.dir, 'log'), { recursive: true })
  appendFileSync(join(cfg.dir, 'log', `${month()}.jsonl`), JSON.stringify({
    at, sid, cid: s.cid, lang: s.lang, npc: s.npc, level: s.level, secs, opener: s.opener,
    help: !!val('pediu_ajuda'), summary: c.analysis?.transcript_summary ?? '', evals, findings, transcript,
  }) + '\n')
}

// ---------------------------------------------------------------- rotas
function sameOrigin(req) {
  const o = req.headers.origin
  if (!o) return true
  try { return new URL(o).host === req.headers.host } catch { return false }
}

export async function convaiRoute(req, res, url, json, cfg, readJson, fetchImpl = fetch) {
  if (url.pathname === '/api/convai/status') {
    if (!cfg.on) return json(res, 200, { on: false, why: cfg.why })
    const npcs = Object.fromEntries(Object.entries(cfg.personas.langs ?? {}).filter(([l]) => cfg.agents[l]).map(([l, v]) => [l, Object.keys(v.npcs ?? {}).filter(n => voiceFor(cfg.root, l, n))]))
    return json(res, 200, { on: true, left: secondsLeft(readLedger(cfg.dir), cfg), sessionSec: cfg.sessionSec, npcs })
  }
  if (req.method !== 'POST') return json(res, 405, { error: 'método' })
  if (!cfg.on) return json(res, 503, { error: cfg.why })
  if (!sameOrigin(req)) return json(res, 403, { error: 'origem' })
  let body
  try { body = await readJson(req, 8 * 1024) } catch { return json(res, 400, { error: 'json' }) }
  const out = url.pathname === '/api/convai/start' ? await startSession(cfg, body, fetchImpl)
    : url.pathname === '/api/convai/end' ? await endSession(cfg, body, fetchImpl)
      : { status: 404, body: { error: 'rota' } }
  return json(res, out.status, out.body)
}
