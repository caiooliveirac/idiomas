// Importar EPUB sem dependência (W04, FINDINGS I-28). O EPUB é um ZIP: lemos o diretório central,
// inflamos com o DecompressionStream nativo do navegador ('deflate-raw') e seguimos o mesmo caminho do
// epub_source do anki_miner: META-INF/container.xml → OPF → spine → XHTML → parágrafos.
// EPUB com DRM (encryption.xml cifrando conteúdo) é recusado com mensagem clara.

export interface Chapter { title: string; paras: string[] }
export interface Book { title: string; author?: string; chapters: Chapter[] }

const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8)
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0

interface Entry { name: string; method: number; csize: number; off: number }

export function zipEntries(b: Uint8Array): Map<string, Entry> {
  let e = -1
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(b, i) === 0x06054b50) { e = i; break }
  if (e < 0) throw new Error('not_zip')
  const n = u16(b, e + 10)
  let p = u32(b, e + 16)
  const out = new Map<string, Entry>(), dec = new TextDecoder()
  for (let k = 0; k < n; k++) {
    if (u32(b, p) !== 0x02014b50) throw new Error('bad_zip')
    const method = u16(b, p + 10), csize = u32(b, p + 20), nl = u16(b, p + 28), xl = u16(b, p + 30), cl = u16(b, p + 32), off = u32(b, p + 42)
    const name = dec.decode(b.subarray(p + 46, p + 46 + nl))
    out.set(name, { name, method, csize, off })
    p += 46 + nl + xl + cl
  }
  return out
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw')
  const buf = await new Response(new Blob([data as BlobPart]).stream().pipeThrough(ds)).arrayBuffer()
  return new Uint8Array(buf)
}

export async function readEntry(b: Uint8Array, en: Entry): Promise<string> {
  const p = en.off
  if (u32(b, p) !== 0x04034b50) throw new Error('bad_zip')
  const start = p + 30 + u16(b, p + 26) + u16(b, p + 28)
  const raw = b.subarray(start, start + en.csize)
  const data = en.method === 0 ? raw : en.method === 8 ? await inflate(raw) : (() => { throw new Error('zip_method') })()
  return new TextDecoder().decode(data)
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '' }
export const decodeEntities = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, x: string) =>
  x[0] === '#' ? String.fromCodePoint(x[1].toLowerCase() === 'x' ? parseInt(x.slice(2), 16) : +x.slice(1)) : ENT[x.toLowerCase()] ?? m)

/** XHTML → parágrafos de texto. Remove rubi (leitura do japonês), scripts, estilos e notas. */
export function htmlParas(html: string): string[] {
  const body = (html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html)
    .replace(/<(script|style|rt|rp|head)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|section|tr|dd|dt|figcaption)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
  return decodeEntities(body).split(/\n+/).map(x => x.replace(/\s+/g, ' ').trim()).filter(x => x.length > 1)
}

const attr = (tag: string, a: string) => tag.match(new RegExp(`\\b${a}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1]
const dirOf = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '')
function resolve(base: string, href: string) {
  const parts = (dirOf(base) + decodeURIComponent(href.split('#')[0])).split('/'), out: string[] = []
  parts.forEach(x => { if (x === '..') out.pop(); else if (x && x !== '.') out.push(x) })
  return out.join('/')
}

export async function parseEpub(buf: ArrayBuffer | Uint8Array): Promise<Book> {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  const zs = zipEntries(b)
  const txt = async (n: string) => { const e = zs.get(n); return e ? readEntry(b, e) : '' }
  const enc = await txt('META-INF/encryption.xml')
  if (enc && /EncryptedData/i.test(enc) && !/(fonts\/|\.otf|\.ttf|\.woff|obfuscation)/i.test(enc)) throw new Error('drm')
  const container = await txt('META-INF/container.xml')
  const opfPath = attr(container.match(/<rootfile\b[^>]*>/i)?.[0] || '', 'full-path')
  if (!opfPath) throw new Error('no_opf')
  const opf = await txt(opfPath)
  const title = decodeEntities(opf.match(/<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i)?.[1]?.trim() || 'Livro')
  const author = opf.match(/<dc:creator[^>]*>([\s\S]*?)<\/dc:creator>/i)?.[1]?.trim()
  const man = new Map<string, string>()
  for (const m of opf.matchAll(/<item\b[^>]*>/gi)) { const id = attr(m[0], 'id'), href = attr(m[0], 'href'); if (id && href) man.set(id, resolve(opfPath, href)) }
  const chapters: Chapter[] = []
  for (const m of opf.matchAll(/<itemref\b[^>]*>/gi)) {
    if (attr(m[0], 'linear') === 'no') continue
    const path = man.get(attr(m[0], 'idref') || ''); if (!path) continue
    const html = await txt(path); if (!html) continue
    const paras = htmlParas(html)
    const words = paras.join(' ').length
    if (words < 80) continue // capa, sumário, página de direitos
    const t = html.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i)?.[1] || html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || ''
    chapters.push({ title: decodeEntities(t.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim() || `Capítulo ${chapters.length + 1}`, paras })
  }
  return { title, author: author ? decodeEntities(author) : undefined, chapters }
}
