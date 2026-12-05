// D-93: cria ou atualiza o agente ElevenLabs de cada idioma com persona (D-93) e grava os ids em
// $IDIOMAS_MEDIA_DIR/convai/agents.json, que o servidor lê. Roda onde a chave está (magalu). Não imprime a chave.
//
//   node scripts/audio/convai_setup.mjs [de fr] [--env /home/ubuntu/idiomas/.env] [--dry]
//   ELEVENLABS_AGENT_LLM=claude-haiku-4-5 (padrão) · ELEVENLABS_AGENT_TTS=eleven_v4_turbo (padrão)
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { agentSpec, loadPersonas, voiceFor } from '../../server/convai.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const args = process.argv.slice(2)
const envI = args.indexOf('--env')
const envFile = envI >= 0 ? args[envI + 1] : join(root, '.env')
const dry = args.includes('--dry')
const langs = args.filter((a, i) => /^[a-z]{2}$/.test(a) && args[i - 1] !== '--env')

function env(k, file = envFile) {
  if (process.env[k]) return process.env[k]
  try {
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/)
      if (m && m[1] === k) return m[2].replace(/^(['"])(.*)\1$/, '$2')
    }
  } catch { /* sem .env */ }
  return ''
}

const key = env('ELEVENLABS_API_KEY'), media = env('IDIOMAS_MEDIA_DIR')
if (!key && !dry) { console.error('sem ELEVENLABS_API_KEY (ambiente ou --env)'); process.exit(2) }
if (!media && !dry) { console.error('sem IDIOMAS_MEDIA_DIR'); process.exit(2) }
const dir = join(media || '/tmp', 'convai')
const file = join(dir, 'agents.json')
let agents = {}
try { agents = JSON.parse(readFileSync(file, 'utf8')) } catch { /* primeiro uso */ }

const personas = loadPersonas(root)
const todo = langs.length ? langs : Object.keys(personas.langs)
const llm = env('ELEVENLABS_AGENT_LLM') || 'claude-haiku-4-5'
const tts = env('ELEVENLABS_AGENT_TTS') || 'eleven_v4_turbo'

async function call(method, path, body) {
  const r = await fetch(`https://api.elevenlabs.io${path}`, { method, headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const t = await r.text()
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status}: ${t.slice(0, 600)}`)
  return t ? JSON.parse(t) : {}
}

for (const lang of todo) {
  const first = Object.keys(personas.langs[lang]?.npcs ?? {})[0]
  if (!first) { console.log(`${lang}: sem persona, pulei`); continue }
  const spec = agentSpec(lang, { llm, tts, voice: voiceFor(root, lang, first) })
  if (dry) { console.log(lang, JSON.stringify(spec).length, 'bytes de configuração'); continue }
  if (agents[lang]) {
    await call('PATCH', `/v1/convai/agents/${agents[lang]}`, spec)
    console.log(`${lang}: agente ${agents[lang]} atualizado (${llm}, ${tts})`)
  } else {
    const r = await call('POST', '/v1/convai/agents/create', spec)
    agents[lang] = r.agent_id
    console.log(`${lang}: agente ${r.agent_id} criado (${llm}, ${tts})`)
  }
}
if (!dry) {
  mkdirSync(dir, { recursive: true })
  writeFileSync(`${file}.tmp`, JSON.stringify(agents, null, 1))
  renameSync(`${file}.tmp`, file)
  console.log(`gravado ${file}; reinicie o site para o servidor ler`)
}
