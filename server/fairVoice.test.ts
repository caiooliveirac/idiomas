import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { fairVoiceConfig, fairVoiceRoute } from './fairVoice.mjs'

describe('voz do antiquário', () => {
  let dir: string
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'feira-voz-')) })
  afterEach(() => { rmSync(dir, { recursive: true, force: true }) })
  const config = () => fairVoiceConfig({ ELEVENLABS_API_KEY: 'chave-simulada', IDIOMAS_MEDIA_DIR: dir, ELEVENLABS_STT_DAILY_SECONDS: 3, ELEVENLABS_STT_MONTHLY_SECONDS: 4 })
  const upstream = () => vi.fn(async (_url: string, _init: RequestInit) => Response.json({ text: 'Welches Glas passt?' }))
  async function call(cfg: ReturnType<typeof config>, api = upstream(), opts: { seconds?: number; mime?: string; authorized?: boolean; status?: boolean } = {}) {
    const req = Object.assign(Readable.from([Buffer.alloc((opts.seconds ?? 1) * 32000)]), {
      method: opts.status ? 'GET' : 'POST', headers: { 'content-type': opts.mime ?? 'application/octet-stream' },
    })
    const json = vi.fn()
    await fairVoiceRoute(req, {}, json, cfg, opts.authorized !== false, !!opts.status, api)
    return json.mock.calls[0]?.slice(1)
  }

  it('sem chave, status desliga a voz e POST não consulta o provedor', async () => {
    const cfg = fairVoiceConfig({ IDIOMAS_MEDIA_DIR: dir }), api = upstream()
    expect(await call(cfg, api, { status: true })).toEqual([200, { on: false }])
    expect(await call(cfg, api)).toEqual([503, { error: 'A transcrição está desligada.' }])
    expect(api).not.toHaveBeenCalled()
  })

  it.each([429, 'timeout'] as const)('falha simulada do provedor (%s) volta ao cliente sem reenviar', async failure => {
    const cfg = config(), api = upstream()
    if (failure === 'timeout') api.mockRejectedValueOnce(new DOMException('timeout', 'TimeoutError'))
    else api.mockResolvedValueOnce(new Response(null, { status: failure }))
    expect((await call(cfg, api))[0]).toBe(failure === 429 ? 429 : 503)
    expect(api).toHaveBeenCalledTimes(1)
    expect(cfg.active).toBe(false)
  })

  it('verifica sessão, formato e duração antes de chamar o provedor', async () => {
    const cfg = config(), api = upstream()
    expect((await call(cfg, api, { authorized: false }))[0]).toBe(401)
    expect((await call(cfg, api, { seconds: 0.05 }))[0]).toBe(400)
    expect((await call(cfg, api, { seconds: 13 }))[0]).toBe(413)
    expect((await call(cfg, api, { mime: 'text/plain' }))[0]).toBe(415)
    expect(api).not.toHaveBeenCalled()
  })

  it('encaminha somente o turno, sem armazenar áudio nem texto no ledger; respeita o teto após reiniciar', async () => {
    const cfg = config(), api = upstream()
    expect(await call(cfg, api, { status: true })).toEqual([200, { on: true }])
    expect(await call(cfg, api, { seconds: 3 })).toEqual([200, { text: 'Welches Glas passt?' }])
    const [url, init] = api.mock.calls[0]
    const form = init.body as FormData
    expect(url).toBe('https://api.elevenlabs.io/v1/speech-to-text')
    expect(form.get('model_id')).toBe('scribe_v2')
    expect(form.get('file_format')).toBe('pcm_s16le_16')
    expect(form.get('language_code')).toBe('de')
    expect((form.get('file') as Blob).size).toBe(96000)
    expect(Object.keys(JSON.parse(readFileSync(join(dir, 'feira-voz', 'uso.json'), 'utf8'))).sort()).toEqual(['day', 'daySeconds', 'month', 'monthSeconds'])
    expect(await call(config(), api, { status: true })).toEqual([200, { on: false }])
    expect((await call(config(), api))[0]).toBe(429)
    expect(api).toHaveBeenCalledTimes(1)
  })

  it('não reenvia quando o provedor falha e não ignora ledger danificado', async () => {
    const cfg = config(), api = upstream()
    api.mockResolvedValueOnce(new Response(null, { status: 401 }))
    expect((await call(cfg, api))[0]).toBe(503)
    writeFileSync(join(dir, 'feira-voz', 'uso.json'), '{')
    expect((await call(cfg, api))[0]).toBe(503)
    expect(api).toHaveBeenCalledTimes(1)
  })

  it('duas chamadas simultâneas compartilham a reserva e o teto mensal independe do diário', async () => {
    const cfg = config(), api = upstream()
    cfg.monthly = 1
    const result = await Promise.all([call(cfg, api), call(cfg, api)])
    expect(result.map(r => r[0]).sort()).toEqual([200, 429])
    expect((await call(cfg, api))[0]).toBe(429)
    expect(api).toHaveBeenCalledTimes(1)
  })
})
