import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { allowedVoices, cacheKey, canSpend, elevenRequest, parseTts, readLedger, resetTtsLimit, synth, ttsConfig } from './tts.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const DE = 'Seca2SXp7hIZ3wdrjhWc'
const KEY = 'sk_' + 'a'.repeat(40)
let dir = ''
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'tts-')); resetTtsLimit() })
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const mp3 = () => new Response(new Uint8Array(1000).fill(7), { status: 200 })
function counting() {
  const calls: any[] = []
  const f = async (url: string, init: any) => { calls.push({ url, init }); return mp3() }
  return { calls, f }
}

describe('voz ElevenLabs no servidor (D-90)', () => {
  it('fica desligada sem chave ou sem pasta de cache, e diz por quê', () => {
    expect(ttsConfig({}, root).on).toBe(false)
    expect(ttsConfig({ ELEVENLABS_API_KEY: KEY }, root).why).toMatch(/IDIOMAS_MEDIA_DIR/)
    const c = ttsConfig({ ELEVENLABS_API_KEY: KEY, IDIOMAS_MEDIA_DIR: dir }, root)
    expect(c.on).toBe(true)
    expect(c.dir).toBe(join(dir, 'tts'))
    expect(c.model).toBe('eleven_v4')
    expect(ttsConfig({ ELEVENLABS_API_KEY: KEY, IDIOMAS_MEDIA_DIR: dir, ELEVENLABS_MODEL: 'outro' }, root).model).toBe('eleven_v4')
  })

  it('só aceita idioma do app, voz do catálogo daquele idioma e frase curta', () => {
    const v = allowedVoices(root)
    expect(v.get('de')!.has(DE)).toBe(true)
    expect(v.get('de')!.has('otF9rqKzRHFgfwf6serQ')).toBe(true) // elenco
    expect(parseTts(new URLSearchParams(`lang=de&v=${DE}&t=Guten  Morgen`), v).text).toBe('Guten Morgen')
    expect(() => parseTts(new URLSearchParams(`lang=xx&v=${DE}&t=Hallo`), v)).toThrow()
    expect(() => parseTts(new URLSearchParams(`lang=es&v=${DE}&t=Hola`), v)).toThrow('voz')
    expect(() => parseTts(new URLSearchParams(`lang=de&v=${DE}&t=${'a'.repeat(401)}`), v)).toThrow('texto')
    expect(() => parseTts(new URLSearchParams(`lang=de&v=${DE}&t=123`), v)).toThrow('texto')
  })

  it('a chave do cache muda com modelo e voz, não com a ordem dos parâmetros', () => {
    const a = cacheKey({ model: 'eleven_v4', voice: DE, lang: 'de', text: 'Hallo' })
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(cacheKey({ model: 'eleven_multilingual_v2', voice: DE, lang: 'de', text: 'Hallo' })).not.toBe(a)
    expect(cacheKey({ lang: 'de', text: 'Hallo', voice: DE, model: 'eleven_v4' } as any)).toBe(a)
  })

  it('manda a chave no cabeçalho, nunca na URL; language_code só onde o modelo aceita', () => {
    const c = ttsConfig({ ELEVENLABS_API_KEY: KEY, IDIOMAS_MEDIA_DIR: dir }, root)
    const r = elevenRequest(c, { voice: DE, lang: 'de', text: 'Hallo' })
    expect(r.url).not.toContain(KEY)
    expect(r.init.headers['xi-api-key']).toBe(KEY)
    expect(JSON.parse(r.init.body).language_code).toBe('de')
    const v2 = elevenRequest({ ...c, model: 'eleven_multilingual_v2' }, { voice: DE, lang: 'de', text: 'Hallo' })
    expect(JSON.parse(v2.init.body).language_code).toBeUndefined()
  })

  it('paga a frase uma vez: a segunda vem do disco e não conta no teto', async () => {
    const c = ttsConfig({ ELEVENLABS_API_KEY: KEY, IDIOMAS_MEDIA_DIR: dir }, root)
    const { calls, f } = counting()
    const q = { voice: DE, lang: 'de', text: 'Guten Morgen' }
    const a = await synth(c, q, f as any)
    const b = await synth(c, q, f as any)
    expect(a.hit).toBe(false); expect(b.hit).toBe(true)
    expect(calls.length).toBe(1)
    expect(readFileSync(a.path).length).toBe(1000)
    expect(readLedger(c.dir).chars).toBe(12)
  })

  it('duas chamadas ao mesmo tempo geram uma vez só', async () => {
    const c = ttsConfig({ ELEVENLABS_API_KEY: KEY, IDIOMAS_MEDIA_DIR: dir }, root)
    const { calls, f } = counting()
    const q = { voice: DE, lang: 'de', text: 'Zweimal' }
    await Promise.all([synth(c, q, f as any), synth(c, q, f as any)])
    expect(calls.length).toBe(1)
  })

  it('para no teto diário antes de chamar a ElevenLabs', async () => {
    const c = { ...ttsConfig({ ELEVENLABS_API_KEY: KEY, IDIOMAS_MEDIA_DIR: dir, ELEVENLABS_DAILY_CHARS: '10' }, root) }
    const { calls, f } = counting()
    await expect(synth(c, { voice: DE, lang: 'de', text: 'Eine lange Frase' }, f as any)).rejects.toMatchObject({ status: 429 })
    expect(calls.length).toBe(0)
    expect(canSpend({ chars: 5, mchars: 5 } as any, 5, c)).toBe(true)
    expect(canSpend({ chars: 5, mchars: 5 } as any, 6, c)).toBe(false)
  })

  it('o teto vira no dia seguinte', () => {
    const c = ttsConfig({ ELEVENLABS_API_KEY: KEY, IDIOMAS_MEDIA_DIR: dir }, root)
    const l = readLedger(c.dir, new Date('2026-12-04T10:00:00Z'))
    expect(l.day).toBe('2026-12-04'); expect(l.month).toBe('2026-12')
  })

  it('erro da ElevenLabs não grava arquivo nem conta caractere', async () => {
    const c = ttsConfig({ ELEVENLABS_API_KEY: KEY, IDIOMAS_MEDIA_DIR: dir }, root)
    const f = async () => new Response(JSON.stringify({ detail: { status: 'voice_not_found' } }), { status: 404 })
    await expect(synth(c, { voice: DE, lang: 'de', text: 'Hallo' }, f as any)).rejects.toMatchObject({ msg: expect.stringContaining('voice_not_found') })
    expect(readLedger(c.dir).chars).toBe(0)
    const ok = await synth(c, { voice: DE, lang: 'de', text: 'Hallo' }, counting().f as any)
    expect(ok.hit).toBe(false)
  })

  it('frases diferentes ao mesmo tempo não passam juntas do teto', async () => {
    const c = ttsConfig({ ELEVENLABS_API_KEY: KEY, IDIOMAS_MEDIA_DIR: dir, ELEVENLABS_DAILY_CHARS: '10' }, root)
    const { calls, f } = counting()
    const r = await Promise.allSettled([synth(c, { voice: DE, lang: 'de', text: 'Zehn Zeich' }, f as any), synth(c, { voice: DE, lang: 'de', text: 'Andere zeh' }, f as any)])
    expect(r.map(x => x.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(calls.length).toBe(1)
    expect(readLedger(c.dir).chars).toBe(10)
  })
})
