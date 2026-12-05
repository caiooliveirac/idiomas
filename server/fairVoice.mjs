// POST /api/feira/voz. PCM mono s16le, 16 kHz: o número de bytes determina a duração.
// O saldo local é compartilhado pelos jogadores e guarda apenas segundos reservados.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const BYTES_PER_SECOND = 32000
export const MAX_TURN_SECONDS = 12
const MAX_BYTES = MAX_TURN_SECONDS * BYTES_PER_SECOND
const MEDIA_TYPE = 'application/octet-stream'

export function fairVoiceConfig(env) {
  const limit = (key, fallback) => {
    if (env[key] === undefined) return fallback
    const n = Number(env[key])
    return Number.isSafeInteger(n) && n >= 0 ? n : 0
  }
  return {
    key: env.ELEVENLABS_API_KEY?.trim(), dir: env.IDIOMAS_MEDIA_DIR,
    daily: limit('ELEVENLABS_STT_DAILY_SECONDS', 300),
    monthly: limit('ELEVENLABS_STT_MONTHLY_SECONDS', 1800),
    active: false, requests: [],
  }
}

const fail = (status, message) => Object.assign(new Error(message), { status })

function readQuota(cfg, now) {
  const day = now.toISOString().slice(0, 10)
  const month = day.slice(0, 7)
  let ledger = { day, month, daySeconds: 0, monthSeconds: 0 }
  try {
    const saved = JSON.parse(readFileSync(join(cfg.dir, 'feira-voz', 'uso.json'), 'utf8'))
    if (![saved.daySeconds, saved.monthSeconds].every(n => Number.isSafeInteger(n) && n >= 0) ||
        typeof saved.day !== 'string' || typeof saved.month !== 'string') throw new Error('saldo inválido')
    ledger = { day, month, daySeconds: day === saved.day ? saved.daySeconds : 0, monthSeconds: month === saved.month ? saved.monthSeconds : 0 }
  } catch (error) {
    if (error.code !== 'ENOENT') throw fail(503, 'Limite de voz indisponível.')
  }
  return ledger
}

// Single-process como o servidor estático. Reserva atômica antes do fetch, inclusive se a resposta
// se perder. Uma tentativa com falha pode consumir a reserva local; o provedor pode já tê-la faturado.
function reserve(cfg, seconds, now) {
  const ledger = readQuota(cfg, now)
  if (ledger.daySeconds + seconds > cfg.daily || ledger.monthSeconds + seconds > cfg.monthly)
    throw fail(429, 'O limite de voz foi atingido.')
  const dir = join(cfg.dir, 'feira-voz')
  mkdirSync(dir, { recursive: true })
  ledger.daySeconds += seconds
  ledger.monthSeconds += seconds
  const tmp = join(dir, 'uso.tmp')
  writeFileSync(tmp, JSON.stringify(ledger), { mode: 0o600 })
  renameSync(tmp, join(dir, 'uso.json'))
}

function readPcm(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    const finish = error => {
      clearTimeout(timer)
      req.off('data', data); req.off('end', end); req.off('error', broken); req.off('aborted', broken)
      if (error) { req.resume(); reject(error) } else resolve(Buffer.concat(chunks, size))
    }
    const broken = () => finish(fail(400, 'Gravação interrompida.'))
    const end = () => size >= BYTES_PER_SECOND / 10 && size % 2 === 0 ? finish() : finish(fail(400, 'Gravação curta ou incompleta.'))
    const data = chunk => {
      size += chunk.length
      if (size > MAX_BYTES) return finish(fail(413, 'Gravação longa demais.'))
      chunks.push(chunk)
    }
    const timer = setTimeout(() => finish(fail(408, 'Tempo de envio esgotado.')), 8000)
    req.on('data', data); req.once('end', end); req.once('error', broken); req.once('aborted', broken)
  })
}

export async function fairVoiceRoute(req, res, json, cfg, authorized, statusOnly, fetchImpl = fetch) {
  const method = statusOnly ? 'GET' : 'POST'
  if (req.method !== method) return json(res, 405, { error: 'Método indisponível.' })
  if (!authorized) return json(res, 401, { error: 'Conecte este aparelho à sincronização para falar.' })
  const enabled = !!(cfg.key && cfg.dir && cfg.daily && cfg.monthly)
  if (statusOnly) {
    if (!enabled) return json(res, 200, { on: false })
    try {
      const ledger = readQuota(cfg, new Date())
      return json(res, 200, { on: ledger.daySeconds < cfg.daily && ledger.monthSeconds < cfg.monthly })
    } catch { return json(res, 503, { on: false }) }
  }
  if (!enabled) return json(res, 503, { error: 'A transcrição está desligada.' })
  if (req.headers['content-type'] !== MEDIA_TYPE || req.headers['content-encoding']) return json(res, 415, { error: 'Formato de áudio inválido.' })
  if (Number(req.headers['content-length']) > MAX_BYTES) return json(res, 413, { error: 'Gravação longa demais.' })
  const now = new Date()
  cfg.requests = cfg.requests.filter(ts => now.getTime() - ts < 60_000)
  if (cfg.active || cfg.requests.length >= 8) return json(res, 429, { error: 'Aguarde um instante para gravar.' })
  cfg.active = true
  cfg.requests.push(now.getTime())
  try {
    const pcm = await readPcm(req)
    if (res.destroyed) return
    reserve(cfg, Math.ceil(pcm.length / BYTES_PER_SECOND), new Date())
    const body = new FormData()
    body.set('model_id', 'scribe_v2')
    body.set('language_code', 'de')
    body.set('file_format', 'pcm_s16le_16')
    body.set('tag_audio_events', 'false')
    body.set('timestamps_granularity', 'none')
    body.set('file', new Blob([pcm], { type: MEDIA_TYPE }), 'turn.pcm')
    const response = await fetchImpl('https://api.elevenlabs.io/v1/speech-to-text', {
      method: 'POST', headers: { 'xi-api-key': cfg.key }, body, redirect: 'error', signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) throw fail(response.status === 429 ? 429 : 503, 'A transcrição está indisponível.')
    const result = await response.json()
    const transcript = typeof result.text === 'string' && result.text.trim().slice(0, 400)
    if (!transcript) throw fail(422, 'Nenhuma fala reconhecida.')
    json(res, 200, { text: transcript })
  } catch (error) {
    if (!res.destroyed) json(res, error.status || 503, { error: error.status ? error.message : 'A transcrição está indisponível.' })
  } finally { cfg.active = false }
}
