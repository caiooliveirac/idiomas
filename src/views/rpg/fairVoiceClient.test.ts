import { describe, expect, it, vi } from 'vitest'
import { fairVoiceStatus, fairTranscript } from './fairVoiceClient'

const caps = { site: true, microphone: true, decoder: true, token: 'simulado' }
const signal = () => new AbortController().signal
describe('voz da Feira — disponibilidade', () => {
  it.each([
    [{ microphone: false }, 'sem-microfone'],
    [{ site: false }, 'sem-voz'],
    [{ decoder: false }, 'sem-voz'],
    [{ token: null }, 'sem-sessao'],
  ] as const)('sem capacidade %j informa fallback em português e não consulta o servidor', async (change, reason) => {
    const request = vi.fn()
    const status = await fairVoiceStatus({ ...caps, ...change }, signal(), request)
    expect(status).toMatchObject({ on: false, reason, message: expect.stringMatching(/texto|escrever/) })
    expect(request).not.toHaveBeenCalled()
  })
  it.each([200, 401, 429, 503])('status %s desliga STT, mas informa fallback', async code => {
    const request = vi.fn(async () => Response.json({ on: false }, { status: code }))
    expect(await fairVoiceStatus(caps, signal(), request)).toMatchObject({
      on: false, reason: code === 401 || code === 429 ? String(code) : 'sem-voz',
      message: expect.stringMatching(/texto|escrever/),
    })
  })
})

describe('voz da Feira — transcrição sem serviço real', () => {
  const abortedFetch = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
    if (init?.signal?.aborted) reject(new DOMException('aborted', 'AbortError'))
    else init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true })
  }))

  it('encerra a consulta de disponibilidade se a rede não responder', async () => {
    vi.useFakeTimers()
    try {
      const result = fairVoiceStatus(caps, signal(), abortedFetch)
      await vi.advanceTimersByTimeAsync(5000)
      expect(await result).toMatchObject({ on: false, reason: 'timeout', message: expect.stringMatching(/escrever/) })
    } finally { vi.useRealTimers() }
  })

  it.each([401, 429, 503])('POST %s permite voltar ao texto', async code => {
    const request = vi.fn(async () => new Response(null, { status: code }))
    await expect(fairTranscript(new ArrayBuffer(32000), caps.token, signal(), request)).rejects.toMatchObject({
      reason: code === 503 ? 'sem-voz' : String(code), message: expect.stringMatching(/texto|escrever/),
    })
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('POST interrompido por timeout e transcrição vazia não são fala validada', async () => {
    const ac = new AbortController()
    const pending = fairTranscript(new ArrayBuffer(32000), caps.token, ac.signal, abortedFetch)
    ac.abort()
    await expect(pending).rejects.toMatchObject({ reason: 'timeout' })
    await expect(fairTranscript(new ArrayBuffer(32000), caps.token, signal(), async () => Response.json({ text: ' ' }))).rejects.toMatchObject({ reason: 'transcricao' })
    expect(await fairTranscript(new ArrayBuffer(32000), caps.token, signal(), async () => Response.json({ text: 'Welches Glas passt?' }))).toBe('Welches Glas passt?')
  })
})
