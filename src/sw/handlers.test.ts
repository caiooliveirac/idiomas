import { expect, it, vi } from 'vitest'
import { createHandlers } from './handlers'
import type { Entry, Strategy } from './policy'

const origin = 'https://idiomas.example'
function response(body: BodyInit, type: string, status = 200) {
  const value = new Response(body, { status, headers: { 'content-type': type } })
  Object.defineProperty(value, 'type', { value: 'basic', configurable: true })
  return value
}

function harness() {
  const caches = new Map<string, Map<string, Response>>()
  const entries = new Map<string, Entry>()
  const online = vi.fn(async (_request: Request): Promise<Response> => { throw new TypeError('offline') })
  const deps = {
    origin,
    fetch: online,
    quota: async () => 1,
    caches: {
      keys: async () => [...caches.keys()],
      delete: async name => caches.delete(name),
      match: async (url, options) => caches.get(options.cacheName)?.get(url)?.clone(),
      open: async name => {
        if (!caches.has(name)) caches.set(name, new Map())
        const cache = caches.get(name)
        return {
          match: async url => cache.get(url)?.clone(),
          put: async (url, value) => { cache.set(url, value.clone()) },
          delete: async url => cache.delete(url),
        }
      },
    } as CacheStorage,
    index: {
      get: async url => entries.get(url),
      list: async cache => [...entries.values()].filter(entry => entry.cache === cache),
      put: async entry => { entries.set(entry.url, entry) },
      delete: async url => { entries.delete(url) },
    },
  }
  function worker(version = 'v1') {
    const handlers = createHandlers({ ...deps, version })
    return {
      ...handlers,
      async get(path: string, kind: Strategy, init?: RequestInit) {
        const tasks: Promise<unknown>[] = []
        const result = await handlers.handle(new Request(origin + path, init), kind, task => tasks.push(task))
        for (const task of tasks) await task
        return result
      },
    }
  }
  return { caches, entries, online, worker }
}

it('instala só o shell do build, abre offline e limpa apenas versões antigas', async () => {
  const { worker, caches, online } = harness()
  online.mockResolvedValueOnce(response('<html>Login</html>', 'text/html'))
  await expect(worker().install()).rejects.toThrow('versão')
  expect(caches.size).toBe(0)
  online.mockImplementation(async request => {
    if (request.url === origin + '/') return response("<head><meta content='v1' name=idiomas-build></head>", 'text/html')
    if (request.url.endsWith('.webmanifest')) return response('{"icons":[{"src":"/icone-192.png"}]}', 'application/manifest+json')
    return response('png', 'image/png')
  })
  await worker().install()
  caches.set('idiomas-shell-velho', new Map())
  caches.set('idiomas-lang-v1', new Map())
  caches.set('externo', new Map())
  await worker().activate()
  online.mockRejectedValue(new TypeError('offline'))
  expect(await (await worker().get('/?aba=estudar', 'shell')).text()).toContain('v1')
  expect(await (await worker().get('/icone-192.png', 'asset')).text()).toBe('png')
  expect([...caches.keys()]).toEqual(['idiomas-shell-v1', 'idiomas-lang-v1', 'externo'])
})

it('renova o pacote na primeira leitura da nova versão e usa a cópia antiga offline', async () => {
  const { worker, online, entries } = harness()
  online.mockResolvedValueOnce(response('antigo', 'application/json'))
  expect(await (await worker().get('/lang/de.json', 'lang')).text()).toBe('antigo')
  online.mockRejectedValueOnce(new TypeError('offline'))
  expect(await (await worker('v2').get('/lang/de.json', 'lang')).text()).toBe('antigo')
  online.mockResolvedValueOnce(response('novo', 'application/json'))
  expect(await (await worker('v2').get('/lang/de.json', 'lang')).text()).toBe('novo')
  expect(online.mock.lastCall[0].cache).toBe('reload')
  expect(entries.get(origin + '/lang/de.json').version).toBe('v2')
  online.mockClear()
  expect(await (await worker('v2').get('/lang/de.json', 'lang')).text()).toBe('novo')
  expect(online).not.toHaveBeenCalled()
})

it('não grava redirecionamento, login, resposta opaca ou resposta parcial', async () => {
  const { worker, online, entries } = harness()
  const redirect = response('{}', 'application/json')
  Object.defineProperty(redirect, 'redirected', { value: true })
  const opaque = response('{}', 'application/json')
  Object.defineProperty(opaque, 'type', { value: 'opaque' })
  for (const invalid of [redirect, opaque, response('login', 'text/html'), response('ab', 'application/json', 206)]) {
    online.mockResolvedValueOnce(invalid)
    await worker().get('/lang/de.json', 'lang')
  }
  expect(entries.size).toBe(0)
})

it('baixa áudio completo uma vez e atende Range offline', async () => {
  const { worker, online } = harness()
  const service = worker()
  online.mockResolvedValueOnce(response('abcde', 'audio/mpeg'))
  const part = await service.get('/audio/de/a.mp3', 'audio', { headers: { Range: 'bytes=0-1' } })
  expect(part.status).toBe(206)
  expect(await part.text()).toBe('ab')
  expect(online.mock.lastCall[0].headers.has('Range')).toBe(false)
  const suffix = await service.get('/audio/de/a.mp3', 'audio', { headers: { Range: 'bytes=-2' } })
  expect(await suffix.text()).toBe('de')
  expect(online).toHaveBeenCalledTimes(1)
})

it('respeita o teto em bytes com gravações concorrentes e recusa arquivos grandes', async () => {
  const { worker, online, entries, caches } = harness()
  const service = worker()
  const mb = 1024 ** 2
  online.mockImplementation(async () => response(new Uint8Array(2 * mb), 'audio/mpeg'))
  await service.get('/audio/de/antigo.mp3', 'audio')
  entries.get(origin + '/audio/de/antigo.mp3').at = 0
  await Promise.all(Array.from({ length: 5 }, (_, i) => service.get(`/audio/de/${i}.mp3`, 'audio')))
  expect(entries.has(origin + '/audio/de/antigo.mp3')).toBe(false)
  expect([...entries.values()].reduce((sum, entry) => sum + entry.bytes, 0)).toBe(10 * mb)
  expect(caches.get('idiomas-audio-v1').size).toBe(5)
  online.mockResolvedValueOnce(response(new Uint8Array(2 * mb + 1), 'audio/mpeg'))
  expect((await service.get('/audio/de/grande.mp3', 'audio')).ok).toBe(true)
  expect(entries.has(origin + '/audio/de/grande.mp3')).toBe(false)
})

it('busca CSS em CORS e revalida sem atrasar a resposta do cache', async () => {
  const { worker, online } = harness()
  const url = 'https://fonts.googleapis.com/css2'
  const corsCss = (content: string) => {
    const value = response(content, 'text/css')
    Object.defineProperty(value, 'type', { value: 'cors' })
    return value
  }
  const { handle } = worker()
  const pending: Promise<unknown>[] = []
  const getCss = () => handle(new Request(url, { mode: 'no-cors' }), 'font-css', task => pending.push(task))
  online.mockResolvedValueOnce(corsCss('antigo'))
  expect(await (await getCss()).text()).toBe('antigo')
  for (const task of pending.splice(0)) await task
  expect(online.mock.lastCall[0].mode).toBe('cors')
  expect(online.mock.lastCall[0].credentials).toBe('omit')
  online.mockResolvedValueOnce(corsCss('novo'))
  expect(await (await getCss()).text()).toBe('antigo')
  for (const task of pending) await task
  expect(await (await getCss()).text()).toBe('novo')
})

it('mantém a entrada recém-gravada mesmo com Date.now() empatado e grava no cache antes do índice', async () => {
  const { worker, online, entries, caches } = harness()
  const mb = 1024 ** 2
  const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(1700000000000)
  try {
    online.mockImplementation(async () => response(new Uint8Array(2 * mb), 'audio/mpeg'))
    const service = worker()
    for (let i = 0; i < 6; i++) await service.get(`/audio/de/m-${i}.mp3`, 'audio')
    expect(entries.has(origin + '/audio/de/m-0.mp3')).toBe(false)
    expect(entries.has(origin + '/audio/de/m-5.mp3')).toBe(true)
    expect(caches.get('idiomas-audio-v1')!.has(origin + '/audio/de/m-5.mp3')).toBe(true)
  } finally {
    nowSpy.mockRestore()
  }
})
