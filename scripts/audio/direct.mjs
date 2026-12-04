// Gera as falas dirigidas dos moradores (D-90) pela API da ElevenLabs e grava o mp3 ao lado do roteiro.
// Roda onde a chave está (magalu): lê ELEVENLABS_API_KEY do ambiente ou do .env da raiz. Não imprime a chave.
// Clipe com sha256 no roteiro não é gerado de novo. Correção = id novo (o nome do arquivo é o cache, D-76).
//
//   node scripts/audio/direct.mjs audio/de/npc/script.json [--dry] [--max 6000]
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { voiceSettings } from '../../server/tts.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const args = process.argv.slice(2)
const file = args.find(a => !a.startsWith('--'))
const dry = args.includes('--dry')
const maxI = args.indexOf('--max')
const max = maxI >= 0 ? Number(args[maxI + 1]) : 6000
if (!file) { console.error('uso: node scripts/audio/direct.mjs audio/de/npc/script.json [--dry] [--max N]'); process.exit(2) }

function env(k) {
  if (process.env[k]) return process.env[k]
  try {
    for (const line of readFileSync(join(root, '.env'), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/)
      if (m && m[1] === k) return m[2].replace(/^(['"])(.*)\1$/, '$2')
    }
  } catch { /* sem .env */ }
  return ''
}

const path = join(root, file)
const script = JSON.parse(readFileSync(path, 'utf8'))
const voices = JSON.parse(readFileSync(join(root, 'src/data/voices.json'), 'utf8')).langs[script.lang]
const pool = new Map([...(voices.candidates || []), ...(voices.cast || [])].map(v => [v.id, v]))
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
function voiceOf(npc) {
  const a = voices.npcAlias || {}
  npc = a[npc] || a[`${npc.split('-')[0]}-*`] || npc
  const fixed = voices.npcs?.[npc]
  if (fixed && pool.has(fixed)) return fixed
  const base = voices.cast?.length ? voices.cast : voices.candidates
  return base[hash(`${script.lang}:${npc}`) % base.length].id
}

const todo = script.clips.filter(c => !c.sha256)
const chars = todo.reduce((n, c) => n + c.say.length, 0)
console.log(`roteiro ${file}: ${script.clips.length} falas, ${todo.length} por gerar, ${chars} caracteres (teto desta corrida ${max})`)
for (const c of todo) console.log(`  ${c.id.padEnd(20)} ${pool.get(voiceOf(c.npc))?.name.padEnd(18)} ${c.say.slice(0, 70)}`)
if (dry) process.exit(0)
if (chars > max) { console.error(`passa do teto (${chars} > ${max}); use --max`); process.exit(3) }
const key = env('ELEVENLABS_API_KEY')
if (!/^[A-Za-z0-9_-]{20,128}$/.test(key)) { console.error('sem ELEVENLABS_API_KEY no ambiente ou no .env'); process.exit(2) }

let spent = 0, fail = 0
for (const c of todo) {
  const voice = voiceOf(c.npc)
  const out = join(dirname(path), c.file)
  if (existsSync(out)) { console.log(`  ${c.id}: arquivo já existe, só registro`) }
  else {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({ text: c.say, model_id: script.model, language_code: script.lang, voice_settings: voiceSettings(script.model) }),
    })
    if (!r.ok) {
      let d = ''; try { const j = await r.json(); d = j?.detail?.status || j?.detail?.message || JSON.stringify(j).slice(0, 160) } catch { /* não é JSON */ }
      console.error(`  ${c.id}: ElevenLabs ${r.status} ${d}`); fail++
      if (r.status === 401 || r.status === 429) break
      continue
    }
    const buf = Buffer.from(await r.arrayBuffer())
    writeFileSync(`${out}.tmp`, buf); renameSync(`${out}.tmp`, out)
    spent += c.say.length
  }
  const buf = readFileSync(out)
  c.voice = voice
  c.bytes = buf.length
  c.sha256 = createHash('sha256').update(buf).digest('hex')
  writeFileSync(path, JSON.stringify(script, null, 1) + '\n')
  console.log(`  ${c.id}: ok (${buf.length} bytes)`)
}
console.log(`caracteres pagos nesta corrida: ${spent}; falhas: ${fail}`)
process.exit(fail ? 1 : 0)
