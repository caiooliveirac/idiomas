import { parseRange } from './range.mjs'

export { parseRange }

const MB = 1024 ** 2
export const SHELL_PREFIX = 'idiomas-shell-'
export const META_CACHE = 'idiomas-meta-v1'
export const buckets = {
  fontes: { name: 'idiomas-fontes-v1', limit: 30 * MB, maxFile: Infinity },
  lang: { name: 'idiomas-lang-v1', limit: 60 * MB, maxFile: Infinity },
  audio: { name: 'idiomas-audio-v1', limit: 60 * MB, maxFile: 2 * MB },
  mundo: { name: 'idiomas-mundo-v1', limit: 150 * MB, maxFile: 30 * MB },
}
export type Bucket = keyof typeof buckets
export type Strategy = Bucket | 'shell' | 'asset' | 'font-css'
export const shellAsset = (path: string) => path === '/manifest.webmanifest' ||
  /^\/(?:icone-[^/]+\.png|apple-touch-icon\.png|atalhos\/[^/]+\.png)$/.test(path)

export function strategy(request: Request, origin: string): Strategy | undefined {
  const url = new URL(request.url)
  const path = url.pathname
  if (request.method !== 'GET' || request.headers.has('Authorization') ||
      /^\/(?:api(?:\/|$)|mcp|health$|sw\.js$)/.test(path)) return
  if (request.referrer) {
    try {
      const ref = new URL(request.referrer)
      if (ref.origin === origin && ref.searchParams.get('sw') === '0') return
    } catch { /* referrer especial como about:client */ }
  }
  if (request.mode === 'navigate') {
    if (url.origin === origin && (path === '/' || path === '/index.html') &&
        !url.searchParams.has('entrar') && url.searchParams.get('sw') !== '0') return 'shell'
    return
  }
  if (url.origin !== origin) {
    if (url.origin === 'https://fonts.googleapis.com') return 'font-css'
    if (url.origin === 'https://fonts.gstatic.com' && path.endsWith('.woff2')) return 'fontes'
    return
  }
  if (shellAsset(path)) return 'asset'
  if (/^\/(?:lang\/[^/]+\.json|audio\/[a-z]{2}\/human\.json)$/.test(path)) return 'lang'
  if (/^\/audio\/.*\.mp3$|^\/media\/corpus\//.test(path)) return 'audio'
  if (path.startsWith('/world/')) return 'mundo'
}

export function hasBuildVersion(html: string, version: string) {
  const head = html.match(/<head(?:\s[^>]*)?>([\s\S]*?)<\/head\s*>/i)?.[1] ?? ''
  const tags = head.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '').matchAll(/<meta\s+([^>]+)>/gi)
  for (const [, attributes] of tags) {
    const fields = new Map([...attributes.matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)]
      .map(([, key, double, single, bare]) => [key.toLowerCase(), double ?? single ?? bare]))
    if (fields.get('name') === 'idiomas-build' && fields.get('content') === version) return true
  }
  return false
}

export function cacheable(response: Response, kind: Strategy, url: string) {
  if (!response.ok || response.status !== 200 || response.redirected ||
      !(response.type === 'basic' || (response.type === 'cors' && ['font-css', 'fontes'].includes(kind)))) return false
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || ''
  switch (kind) {
    case 'shell': return type === 'text/html'
    case 'asset': return new URL(url).pathname === '/manifest.webmanifest'
      ? type === 'application/manifest+json' : type.startsWith('image/')
    case 'font-css': return type === 'text/css'
    case 'fontes': return type === 'font/woff2'
    case 'lang': return type === 'application/json'
    case 'audio': return type.startsWith('audio/') ||
      (type === 'application/octet-stream' && new URL(url).pathname.startsWith('/media/corpus/'))
    case 'mundo': return /^(model\/|image\/)/.test(type) || type === 'application/json'
  }
}

export interface Entry {
  url: string
  cache: string
  bytes: number
  at: number
  version: string
}

export function evictLru(entries: Entry[], limit: number) {
  let bytes = entries.reduce((sum, entry) => sum + entry.bytes, 0)
  const evicted: Entry[] = []
  for (const entry of [...entries].sort((a, b) => a.at - b.at)) {
    if (bytes <= limit) break
    bytes -= entry.bytes
    evicted.push(entry)
  }
  return evicted
}

export const oldShells = (names: string[], version: string) =>
  names.filter(name => name.startsWith(SHELL_PREFIX) && name !== SHELL_PREFIX + version)

export function limitFor(bucket: Bucket, quota = Infinity) {
  const limit = buckets[bucket].limit
  return bucket === 'lang' ? limit : Math.max(10 * MB, limit * Math.min(1, quota / (600 * MB)))
}

export async function sliceRange(response: Response, header: string) {
  const body = await response.blob()
  const headers = new Headers(response.headers)
  headers.delete('content-encoding')
  headers.set('accept-ranges', 'bytes')
  const range = parseRange(header, body.size)
  if (!range) {
    headers.set('content-range', `bytes */${body.size}`)
    headers.set('content-length', '0')
    return new Response(null, { status: 416, headers })
  }
  const { start, end } = range
  headers.set('content-range', `bytes ${start}-${end}/${body.size}`)
  headers.set('content-length', String(end - start + 1))
  return new Response(body.slice(start, end + 1), { status: 206, headers })
}
