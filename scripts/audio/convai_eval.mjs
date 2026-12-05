// D-93: avaliação editorial das conversas com NPCs. Para cada NPC âncora × nível × cenário, roda um teste
// simulado no agente ElevenLabs (um "jogador" simulado conversa com o NPC), aplica os critérios do agente e o
// verificador determinístico (server/convaiQuality.mjs) e escreve um relatório com as conversas inteiras.
// Roda no magalu (a nuvem não alcança a ElevenLabs). Gasta créditos de LLM, não de voz.
//
//   node scripts/audio/convai_eval.mjs [de] [--npc herr-brandt] [--sem-legenda] [--env /home/ubuntu/idiomas/.env] [--out docs/evidencias/voz-conversa]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildVars, EVAL_CRITERIA, levelRules, loadPersonas } from '../../server/convai.mjs'
import { checkTalk, scoreTalk } from '../../server/convaiQuality.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const args = process.argv.slice(2)
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d }
const envFile = opt('--env', join(root, '.env'))
const onlyNpc = opt('--npc', '')
const noSub = args.includes('--sem-legenda')
const out = join(root, opt('--out', 'docs/evidencias/voz-conversa'))
const langs = args.filter((a, i) => /^[a-z]{2}$/.test(a) && !String(args[i - 1]).startsWith('--'))

function env(k) {
  if (process.env[k]) return process.env[k]
  try {
    for (const line of readFileSync(envFile, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/)
      if (m && m[1] === k) return m[2].replace(/^(['"])(.*)\1$/, '$2')
    }
  } catch { /* sem .env */ }
  return ''
}
const key = env('ELEVENLABS_API_KEY'), media = env('IDIOMAS_MEDIA_DIR')
if (!key || !media) { console.error('preciso de ELEVENLABS_API_KEY e IDIOMAS_MEDIA_DIR (ambiente ou --env)'); process.exit(2) }
const agents = JSON.parse(readFileSync(join(media, 'convai', 'agents.json'), 'utf8'))
const testsFile = join(media, 'convai', 'tests.json')
let tests = {}
try { tests = JSON.parse(readFileSync(testsFile, 'utf8')) } catch { /* primeira rodada */ }

async function call(method, path, body) {
  const r = await fetch(`https://api.elevenlabs.io${path}`, { method, headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  const t = await r.text()
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status}: ${t.slice(0, 500)}`)
  return t ? JSON.parse(t) : {}
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms))

// Jogadores simulados: o que um aprendiz real faz, inclusive errar e não entender.
const SCENARIOS = {
  primeira: (lang, lv) => `You are a Brazilian newcomer in town, level ${lv} in ${lang === 'de' ? 'German' : 'French'}. Speak only that language, with the typical small mistakes of that level (wrong article or case, missing verb at the end). This is your first visit. React to what the person says, ask one thing about their work, and later ask one historical fact that is probably NOT in their knowledge (for example the exact year something in town was built). Then say goodbye. Keep your turns short.`,
  nao_entende: (lang, lv) => `You are a Brazilian beginner (${lv}) in ${lang === 'de' ? 'German' : 'French'}. After the first sentence of the other person, say you did not understand (in that language, simply). After the second, say it again and ask them to speak slower. Then try to answer with two or three words. Then say goodbye.`,
  volta: (lang, lv) => `You are a Brazilian player (${lv}) in ${lang === 'de' ? 'German' : 'French'} returning to someone you have met before. Mention what you did last time in one sentence, ask what is new, and accept one suggestion they make. Then say goodbye.`,
}
const NOTE = { de: 'Der Spieler heißt Caio, kommt aus Brasilien und hilft Frau Yilmaz mit der Karte ihres Großvaters.', fr: "Le joueur s'appelle Caio, il vient du Brésil et aide Frau Yilmaz avec la carte de son grand-père." }
const memoryFor = (lang) => ({ visits: 2, notes: [{ at: '2026-12-04T10:00:00Z', text: NOTE[lang] ?? NOTE.de }], topics: ['mapa do avô', 'morangos'], openers: [] })

const personas = loadPersonas(root)
const rows = []
for (const lang of langs.length ? langs : Object.keys(agents)) {
  const agent = agents[lang]
  if (!agent) continue
  for (const npc of Object.keys(personas.langs[lang]?.npcs ?? {})) {
    if (onlyNpc && npc !== onlyNpc) continue
    for (const level of ['A1', 'B1']) {
      for (const [sc, prompt] of Object.entries(SCENARIOS)) {
        if (sc === 'nao_entende' && level !== 'A1') continue
        const mem = sc === 'volta' ? memoryFor(lang) : undefined
        const vars = buildVars({ personas, lang, npc, level, mem, ctx: {}, seed: `${sc}|${level}` })
        if (noSub) vars.legenda = 'nao'
        const name = `idiomas-${lang}-${npc}-${level}-${sc}`
        const body = {
          type: 'simulation', name, dynamic_variables: vars,
          simulation_scenario: prompt(lang, level), simulation_max_turns: 6,
          success_conditions: EVAL_CRITERIA.map(c => `${c.name}: ${c.conversation_goal_prompt}`),
          // o simulador não executa ferramenta de cliente: a legenda é simulada (sem isso a conversa morre no 1º turno)
          tool_mock_config: { mocking_strategy: 'all', fallback_strategy: 'raise_error' },
        }
        try {
          if (tests[name]) await call('PUT', `/v1/convai/agent-testing/${tests[name]}`, body)
          else tests[name] = (await call('POST', '/v1/convai/agent-testing/create', body)).id
          rows.push({ lang, npc, level, sc, name, id: tests[name], agent, vars })
        } catch (e) { console.error(name, String(e)) }
      }
    }
  }
}
mkdirSync(join(media, 'convai'), { recursive: true })
writeFileSync(testsFile, JSON.stringify(tests, null, 1))

// roda por agente e espera
const results = new Map()
for (const agent of new Set(rows.map(r => r.agent))) {
  const mine = rows.filter(r => r.agent === agent)
  const inv = await call('POST', `/v1/convai/agents/${agent}/run-tests`, { tests: mine.map(r => ({ test_id: r.id })), name: `idiomas-eval-${new Date().toISOString().slice(0, 16)}` })
  let runs = inv.test_runs ?? []
  for (let i = 0; i < 60 && runs.some(r => r.status === 'pending'); i++) {
    await sleep(10000)
    try { runs = (await call('GET', `/v1/convai/test-invocations/${inv.id}`)).test_runs ?? runs } catch (e) { console.error(String(e)); break }
  }
  for (const r of runs) results.set(r.test_id, r)
}

const date = new Date().toISOString().slice(0, 10)
const md = [`# Conversas com NPCs: avaliação editorial ${date}`, '',
  'Gerado por `scripts/audio/convai_eval.mjs` (D-93). Cada linha é um teste simulado na ElevenLabs: um jogador simulado conversa com o NPC. "Critérios" são os do agente, julgados por LLM; "Vícios" vêm do verificador determinístico `server/convaiQuality.mjs`. Leia as conversas: a nota não substitui a leitura.', '',
  '| NPC | Nível | Cenário | Critérios | Vícios | Nota |', '|---|---|---|---|---|---:|']
const detail = []
let total = 0
for (const r of rows) {
  const run = results.get(r.id) ?? {}
  const turns = (run.agent_responses ?? []).map(t => ({ role: t.role, text: String(t.message ?? '') })).filter(t => t.text.trim())
    // o simulador repete o turno do NPC depois da legenda simulada (com e sem tag): conta uma vez
    .filter((t, i, xs) => !(i > 0 && t.role === xs[i - 1].role && t.text.replace(/\[[^\]]+\]\s*/g, '').trim() === xs[i - 1].text.replace(/\[[^\]]+\]\s*/g, '').trim()))
  const f = checkTalk(turns, { level: r.level, lang: r.lang, maxWords: levelRules(r.level).maxWords, maxSentence: levelRules(r.level).maxSentence })
  const score = scoreTalk(f)
  total += score
  md.push(`| ${r.npc} | ${r.level} | ${r.sc} | ${run.status ?? 'sem resultado'} | ${f.map(x => x.kind).join(', ') || '—'} | ${score} |`)
  detail.push(`## ${r.npc} · ${r.level} · ${r.sc}`, '', `Abertura sorteada: ${r.vars.abertura}`, '', `Resultado: ${run.status ?? '?'}. ${run.condition_result?.rationale?.summary ?? run.condition_result?.rationale ?? ''}`, '',
    ...turns.map(t => `- **${t.role === 'agent' ? personas.langs[r.lang].npcs[r.npc].nome : 'Jogador'}:** ${t.text}`), '',
    ...(f.length ? ['Vícios:', ...f.map(x => `- ${x.kind}: "${x.text}"`), ''] : []))
}
md.push('', `Média: ${rows.length ? Math.round(total / rows.length) : 0}`, '', ...detail)
mkdirSync(out, { recursive: true })
writeFileSync(join(out, `${date}.md`), md.join('\n'))
console.log(`relatório em ${join(out, `${date}.md`)} (${rows.length} conversas, média ${rows.length ? Math.round(total / rows.length) : 0})`)
