// Gera o mp3 que ainda não existe e baixa na hora. Roda no Mac, com o MCP da
// ElevenLabs já autorizado no Grok (`grok mcp login elevenlabs`). Não imprime
// token, refresh nem URL assinada. Não chama a API de novo se o arquivo existe.
//
//   node scripts/audio/generate.mjs audio/de/manifest.json
import { createHash } from 'node:crypto'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync, writeSync } from 'node:fs'
import { dirname, join, normalize, sep } from 'node:path'

const MCP = 'https://api.elevenlabs.io/v1/mcp'
const CRED = 'elevenlabs:https://api.elevenlabs.io/v1/mcp'
const MODELS = new Set(['eleven_v4', 'eleven_multilingual_v2'])

function say(s) {
  const t = String(s)
    .replace(/https?:\/\/\S+/g, '[url]')
    .replace(/oobCode=\S+/g, '[redacted]')
    .replace(/Bearer\s+\S+/g, 'Bearer [redacted]')
  console.log(t.slice(0, 400))
}

function loadToken() {
  const home = process.env.HOME
  if (!home) throw new Error('sem HOME')
  const all = JSON.parse(readFileSync(join(home, '.grok/mcp_credentials.json'), 'utf8'))
  const entry = all[CRED]
  const token = entry?.token_response?.access_token
  if (!token) throw new Error('MCP da ElevenLabs sem token. Rode: grok mcp login elevenlabs')
  const age = Date.now() / 1000 - Number(entry.token_received_at || 0)
  const ttl = Number(entry.token_response.expires_in || 0)
  if (!ttl || age > ttl - 120) throw new Error('token do MCP vence em menos de 2 min. Rode: grok mcp login elevenlabs')
  return token
}

function parseEvents(raw) {
  if (!raw.trim()) return []
  if (raw.startsWith('event:') || raw.startsWith('data:') || raw.includes('\ndata:')) {
    const out = []
    for (const block of raw.split('\n\n')) {
      const lines = block.split('\n').filter(ln => ln.startsWith('data:')).map(ln => ln.slice(5))
      if (lines.length) out.push(JSON.parse(lines.join('\n')))
    }
    return out
  }
  return [JSON.parse(raw)]
}

async function post(token, body, session) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  }
  if (session) headers['Mcp-Session-Id'] = session
  let res
  try {
    res = await fetch(MCP, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(180000),
    })
  } catch (err) {
    throw new Error(`mcp inacessível: ${err?.name || 'erro'}`)
  }
  const raw = await res.text()
  if (!res.ok) throw new Error(`http ${res.status}`)
  return { session: res.headers.get('mcp-session-id') || session, events: parseEvents(raw) }
}

function payload(result) {
  if (!result || result.isError) {
    const text = result?.content?.find(c => c.type === 'text')?.text || 'erro da ferramenta'
    throw new Error(text.slice(0, 240))
  }
  if (result.structuredContent) return result.structuredContent
  const text = result.content?.find(c => c.type === 'text')?.text
  if (!text) throw new Error('resposta vazia')
  return JSON.parse(text)
}

function isMp3(buf) {
  if (!buf || buf.length < 1000) return false
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return true
  return buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex')
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms))
}

async function download(url) {
  let last = 'download falhou'
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60000) })
      if (!res.ok) throw new Error(String(res.status))
      const buf = Buffer.from(await res.arrayBuffer())
      if (!isMp3(buf)) throw new Error('não é mp3')
      return buf
    } catch (err) {
      last = err?.message && !/https?:/.test(err.message) ? err.message : 'download falhou'
      await sleep(1000)
    }
  }
  throw new Error(last)
}

function creditOf(data, gid) {
  const costs = data?.credit_costs || data?.results?.[0]?.credit_costs
  const n = costs?.[gid]
  return typeof n === 'number' ? n : null
}

async function main() {
  const manifestPath = process.argv[2]
  if (!manifestPath || !manifestPath.endsWith('manifest.json')) {
    throw new Error('uso: node scripts/audio/generate.mjs audio/<xx>/manifest.json')
  }
  const dir = dirname(manifestPath)
  const lock = manifestPath + '.lock'
  if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs < 10 * 60 * 1000) {
    throw new Error('já tem uma geração em andamento neste manifesto')
  }
  writeFileSync(lock, String(process.pid))
  const unlock = () => { try { unlinkSync(lock) } catch { /* já saiu */ } }
  process.on('exit', unlock)

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  if (!MODELS.has(manifest.model)) throw new Error('modelo fora da lista: eleven_v4 ou eleven_multilingual_v2')
  if (!/^[A-Za-z0-9]{16,32}$/.test(manifest.flow_id || '')) throw new Error('flow_id ausente; não crio fluxo novo daqui')
  const save = () => writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')

  const clipFile = rel => {
    if (typeof rel !== 'string' || !/^[a-z0-9][a-z0-9/-]*\.mp3$/.test(rel)) throw new Error('arquivo de clipe inválido')
    const full = normalize(join(dir, rel))
    const base = normalize(dir)
    if (full !== base && !full.startsWith(base + sep)) throw new Error('clipe fora da pasta')
    return full
  }

  const token = loadToken()
  let session
  const opened = await post(token, {
    jsonrpc: '2.0', id: 1, method: 'initialize',
    params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'idiomas-audio', version: '1' } },
  })
  session = opened.session
  await post(token, { jsonrpc: '2.0', method: 'notifications/initialized' }, session)

  async function tool(name, args) {
    const { events } = await post(token, {
      jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args },
    }, session)
    const result = events[0]?.result
    if (!result) throw new Error(`sem resultado de ${name}`)
    return payload(result)
  }

  const usage = await tool('account_get_usage', {})
  const sayUsage = (label, u) => say(`${label} ${u.tier} ${u.character_count}/${u.character_limit} ${u.status}`)
  sayUsage('conta', usage)

  let spent = 0
  for (const clip of manifest.clips) {
    const voice = manifest.voices?.[clip.voice]
    if (!voice || !/^[A-Za-z0-9]{20}$/.test(voice.id)) throw new Error(`voz inválida em ${clip.id}`)
    const dest = clipFile(clip.file)
    if (existsSync(dest)) {
      const buf = readFileSync(dest)
      if (!isMp3(buf)) throw new Error(`${clip.id} existe e não é mp3`)
      const sha = sha256(buf)
      if (clip.sha256 && clip.sha256 !== sha) throw new Error(`${clip.id} não bate com o sha256 do manifesto`)
      clip.sha256 = sha
      clip.bytes = buf.length
      save()
      say(`já estava ${clip.id} ${buf.length}`)
      continue
    }
    mkdirSync(dirname(dest), { recursive: true })
    let gid = clip.generation_id
    if (!gid) {
      const missing = manifest.clips.filter(c => !existsSync(clipFile(c.file)) && !c.generation_id)
      const need = missing.reduce((n, c) => n + String(c.de || '').length, 0)
      if (Number(usage.character_count) + need > Number(usage.character_limit) - 500) {
        throw new Error(`não cabe: ${usage.character_count}+${need} de ${usage.character_limit}`)
      }
      const data = await tool('creative_generate_speech', {
        voice_id: voice.id,
        model_id: manifest.model,
        flow_id: manifest.flow_id,
        prompt: clip.de,
        generations_count: 1,
      })
      gid = data.pending?.[0]?.generation_id
      if (!gid) throw new Error(`${clip.id} sem generation_id; não vou pedir de novo`)
      clip.generation_id = gid
      clip.credits = creditOf(data, gid)
      save()
      say(`pediu ${clip.id} ${gid}`)
      const wait = Math.max(2, Number(data.poll_after_seconds) || 3)
      await sleep(wait * 1000)
    } else {
      say(`retomo ${clip.id} ${gid}`)
    }

    let url = null
    for (let i = 0; i < 30 && !url; i++) {
      if (i) await sleep(4000)
      const got = await tool('creative_get_generations', { flow_id: manifest.flow_id, generation_ids: [gid] })
      const g = (got.generations || []).find(x => x.generation_id === gid)
      if (!g) continue
      if (g.status === 'failed' || g.status === 'error') throw new Error(`${clip.id} ${g.status}; não gerar de novo`)
      if (g.status === 'completed' && g.full_res_url) url = g.full_res_url
    }
    if (!url) throw new Error(`${clip.id} ainda pendente (${gid}); não pedir outra geração`)
    const buf = await download(url)
    const part = dest + '.part'
    const fd = openSync(part, 'w')
    try { writeSync(fd, buf) }
    finally { closeSync(fd) }
    renameSync(part, dest)
    clip.sha256 = sha256(buf)
    clip.bytes = buf.length
    if (clip.credits) spent += clip.credits
    save()
    say(`pronto ${clip.id} ${buf.length} ${clip.sha256.slice(0, 12)}`)
  }

  try { sayUsage('conta agora', await tool('account_get_usage', {})) }
  catch { say('não li a conta no fim; os arquivos já estão salvos') }
  say(`feito ${manifest.clips.length} créditos-deste-run ${spent}`)
}

main().catch(err => {
  say(err?.message || 'falhou')
  process.exit(1)
})
