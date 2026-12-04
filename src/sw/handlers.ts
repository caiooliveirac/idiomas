import type { CacheIndex } from './index'
import { buckets, cacheable, evictLru, hasBuildVersion, limitFor, oldShells, SHELL_PREFIX, sliceRange } from './policy'
import type { Bucket, Strategy } from './policy'

interface Dependencies {
  origin: string
  version: string
  caches: CacheStorage
  fetch(request: Request): Promise<Response>
  index: CacheIndex
  quota?(): Promise<number | undefined>
  lock?<T>(bucket: Bucket, action: () => Promise<T>): Promise<T>
}

// Para corpos comprimidos ou sem tamanho declarado, interrompe a medição no teto.
async function measure(response: Response, cap: number) {
  const reader = response.clone().body?.getReader()
  if (!reader) return 0
  let bytes = 0
  while (bytes <= cap) {
    const { done, value } = await reader.read()
    if (done) return bytes
    bytes += value.byteLength
  }
  void reader.cancel().catch(() => {})
  return bytes
}

export function createHandlers(d: Dependencies) {
  const root = new URL('/', d.origin).href
  const shell = SHELL_PREFIX + d.version
  const limits = new Map<Bucket, number>()
  const pending = new Map<Bucket, Promise<unknown>>()
  let lastAt = 0

  function serialize<T>(bucket: Bucket, action: () => Promise<T>): Promise<T> {
    const task = (pending.get(bucket) ?? Promise.resolve()).catch(() => {}).then(
      () => d.lock ? d.lock(bucket, action) : action(),
    )
    pending.set(bucket, task)
    return task.finally(() => { if (pending.get(bucket) === task) pending.delete(bucket) })
  }

  async function install() {
    const response = await d.fetch(new Request(root, { cache: 'reload' }))
    if (!cacheable(response, 'shell', root) ||
        !hasBuildVersion(await response.clone().text(), d.version)) {
      throw new Error('O shell servido não corresponde à versão do service worker.')
    }
    const manifestUrl = new URL('/manifest.webmanifest', root).href
    const manifest = await d.fetch(new Request(manifestUrl, { cache: 'reload' }))
    if (!cacheable(manifest, 'asset', manifestUrl)) throw new Error('Manifest inválido.')
    const { icons = [], shortcuts = [] } = await manifest.clone().json()
    const paths = ['/apple-touch-icon.png', '/icone-32.png',
      ...icons.map(icon => icon.src), ...shortcuts.flatMap(shortcut => (shortcut.icons ?? []).map(icon => icon.src))]
    const assets = await Promise.all([...new Set(paths)].map(async path => {
      const url = new URL(path, root)
      if (url.origin !== d.origin) throw new Error('Ícone fora da origem do app.')
      const icon = await d.fetch(new Request(url, { cache: 'reload' }))
      if (!cacheable(icon, 'asset', url.href)) throw new Error(`Ícone inválido: ${url.pathname}`)
      return [url.href, icon] as const
    }))
    const cache = await d.caches.open(shell)
    const entries: ReadonlyArray<readonly [string, Response]> = [[root, response], [manifestUrl, manifest], ...assets]
    await Promise.all(entries.map(
      ([url, asset]) => cache.put(url, asset),
    ))
  }

  async function activate() {
    await Promise.all(oldShells(await d.caches.keys(), d.version).map(name => d.caches.delete(name)))
  }

  async function trim(cache: Cache, name: string, limit: number) {
    for (const entry of evictLru(await d.index.list(name), limit)) {
      await cache.delete(entry.url)
      await d.index.delete(entry.url)
    }
  }

  async function store(cache: Cache, bucket: Bucket, url: string, response: Response) {
    const { name, maxFile } = buckets[bucket]
    const declared = response.headers.get('content-length')
    const limit = limits.get(bucket) ?? limitFor(bucket, await d.quota?.().catch(() => undefined))
    const cap = Math.min(limit, maxFile)
    try {
      const bytes = declared !== null && !response.headers.has('content-encoding')
        ? Number(declared) : await measure(response, cap)
      if (!Number.isSafeInteger(bytes) || bytes < 0 || bytes > cap) return
      await serialize(bucket, async () => {
        const currentLimit = limits.get(bucket) ?? limit
        if (bytes > currentLimit) return
        const previous = await d.index.get(url)
        try {
          await cache.put(url, response)
        } catch (error) {
          if (error?.name === 'QuotaExceededError') {
            limits.set(bucket, currentLimit / 2)
            await trim(cache, name, currentLimit / 2)
          }
          return
        }
        const at = Math.max(Date.now(), lastAt + 1)
        lastAt = at
        try {
          await d.index.put({ url, cache: name, bytes, at, version: d.version })
        } catch {
          if (!previous) await cache.delete(url).catch(() => {})
          return
        }
        await trim(cache, name, currentLimit)
      })
    } finally {
      if (!response.bodyUsed) void response.body?.cancel().catch(() => {})
    }
  }

  async function handle(request: Request, kind: Strategy, background: (task: Promise<unknown>) => void) {
    if (kind === 'shell' || kind === 'asset') {
      const key = kind === 'shell' ? root : new URL(new URL(request.url).pathname, root).href
      const cached = await d.caches.match(key, { cacheName: shell }).catch(() => undefined)
      return cached ?? d.fetch(request)
    }

    const bucket = kind === 'font-css' ? 'fontes' : kind
    if (bucket === 'audio' && request.headers.has('if-range')) return d.fetch(request)
    const range = bucket === 'audio' ? request.headers.get('range') : null
    const respond = (response: Response) => range && response.status === 200
      ? sliceRange(response, range) : response
    const cache = await d.caches.open(buckets[bucket].name).catch(() => undefined)
    const url = request.url
    const { cached, entry } = cache ? await serialize(bucket, async () => ({
      cached: await cache.match(url),
      entry: await d.index.get(url).catch(() => undefined),
    })).catch(() => ({ cached: undefined, entry: undefined })) : {}

    if (cached && entry && Date.now() - entry.at >= 600_000) {
      background(serialize(bucket, async () => {
        const latest = await d.index.get(url)
        if (latest && Date.now() - latest.at >= 600_000) {
          await d.index.put({ ...latest, at: Date.now() })
        }
      }).catch(() => {}))
    }

    async function network() {
      const headers = new Headers(request.headers)
      if (range) headers.delete('range')
      const options: RequestInit = { headers }
      if (bucket === 'fontes') Object.assign(options, { mode: 'cors', credentials: 'omit' })
      if (bucket === 'lang' && entry?.version !== d.version) options.cache = 'reload'
      const response = await d.fetch(new Request(request, options))
      const valid = cacheable(response, kind, url)
      if (cache && valid) background(store(cache, bucket, url, response.clone()).catch(() => {}))
      return { response, valid }
    }

    if (cached && kind === 'font-css') {
      background(network().then(({ response }) => response.body?.cancel()).catch(() => {}))
      return cached
    }
    if (cached && (bucket !== 'lang' || entry?.version === d.version)) return respond(cached)
    try {
      const { response, valid } = await network()
      if (valid) return respond(response)
      if (cached || range) {
        void response.body?.cancel().catch(() => {})
        return cached ?? d.fetch(request)
      }
      return response
    } catch (error) {
      if (cached) return respond(cached)
      if (range || bucket === 'fontes') return d.fetch(request)
      throw error
    }
  }

  return { install, activate, handle }
}
