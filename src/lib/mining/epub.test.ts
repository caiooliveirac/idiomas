import { describe, it, expect } from 'vitest'
import { parseEpub, htmlParas, decodeEntities, zipEntries } from './epub'
import { clipMime } from './clip'

// ZIP mínimo: entradas guardadas (method 0) ou comprimidas (method 8, CompressionStream nativo)
async function zip(files: [string, string, boolean?][]) {
  const enc = new TextEncoder(), parts: Uint8Array[] = [], central: Uint8Array[] = []
  let off = 0
  for (const [name, text, deflate] of files) {
    const raw = enc.encode(text)
    const data = deflate ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()) : raw
    const nb = enc.encode(name)
    const h = new DataView(new ArrayBuffer(30))
    h.setUint32(0, 0x04034b50, true); h.setUint16(8, deflate ? 8 : 0, true); h.setUint32(18, data.length, true); h.setUint32(22, raw.length, true); h.setUint16(26, nb.length, true)
    const c = new DataView(new ArrayBuffer(46))
    c.setUint32(0, 0x02014b50, true); c.setUint16(10, deflate ? 8 : 0, true); c.setUint32(20, data.length, true); c.setUint32(24, raw.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true)
    parts.push(new Uint8Array(h.buffer), nb, data); central.push(new Uint8Array(c.buffer), nb)
    off += 30 + nb.length + data.length
  }
  const cdSize = central.reduce((s, x) => s + x.length, 0)
  const e = new DataView(new ArrayBuffer(22))
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cdSize, true); e.setUint32(16, off, true)
  const all = [...parts, ...central, new Uint8Array(e.buffer)]
  const out = new Uint8Array(all.reduce((s, x) => s + x.length, 0)); let p = 0
  all.forEach(x => { out.set(x, p); p += x.length })
  return out
}

const long = (s: string) => Array(14).fill(s).join(' ')
const book = (extra: [string, string, boolean?][] = []) => zip([
  ['mimetype', 'application/epub+zip'],
  ['META-INF/container.xml', '<container><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
  ['OEBPS/content.opf', `<package><metadata><dc:title>Der Fall &amp; die Folgen</dc:title><dc:creator>A. Autor</dc:creator></metadata>
    <manifest><item id="cov" href="cover.xhtml"/><item id="c1" href="text/ch1.xhtml"/><item id="c2" href="text/ch%202.xhtml"/><item id="n" href="notes.xhtml"/></manifest>
    <spine><itemref idref="cov"/><itemref idref="c1"/><itemref idref="c2"/><itemref idref="n" linear="no"/></spine></package>`, true],
  ['OEBPS/cover.xhtml', '<html><body><img src="c.jpg"/></body></html>'],
  ['OEBPS/text/ch1.xhtml', `<html><head><title>x</title><style>p{}</style></head><body><h1>Erstes Kapitel</h1><p>${long('Die Ärztin kommt.')}</p><p>Er sagt:&nbsp;&#8222;Hallo&#8220;.<br/>Zeile zwei.</p></body></html>`, true],
  ['OEBPS/text/ch 2.xhtml', `<html><body><p>${long('東京の<ruby>病院<rt>びょういん</rt></ruby>です。')}</p></body></html>`],
  ['OEBPS/notes.xhtml', `<html><body><p>${long('Anmerkung.')}</p></body></html>`],
  ...extra,
])

describe('epub', () => {
  it('lê título, autor e capítulos pelo spine, pulando capa e linear=no', async () => {
    const b = await parseEpub(await book())
    expect(b.title).toBe('Der Fall & die Folgen')
    expect(b.author).toBe('A. Autor')
    expect(b.chapters.map(c => c.title)).toEqual(['Erstes Kapitel', 'Capítulo 2'])
    expect(b.chapters[0].paras).toContain('Er sagt: „Hallo“.')
    expect(b.chapters[0].paras).toContain('Zeile zwei.')
    expect(b.chapters[1].paras[0]).toMatch(/^東京の病院です。/)
    expect(b.chapters[1].paras[0]).not.toMatch(/びょういん/)
  })
  it('recusa DRM e arquivo que não é zip', async () => {
    await expect(parseEpub(await book([['META-INF/encryption.xml', '<encryption><EncryptedData><CipherReference URI="OEBPS/text/ch1.xhtml"/></EncryptedData></encryption>']]))).rejects.toThrow('drm')
    expect(() => zipEntries(new Uint8Array(100))).toThrow('not_zip')
  })
  it('aceita ofuscação de fonte', async () => {
    const b = await parseEpub(await book([['META-INF/encryption.xml', '<encryption><EncryptedData><CipherReference URI="OEBPS/fonts/a.otf"/></EncryptedData></encryption>']]))
    expect(b.chapters).toHaveLength(2)
  })
  it('htmlParas e entidades', () => {
    expect(htmlParas('<body><div>a<b>b</b></div><script>x</script><p>c &lt;d&gt;</p></body>')).toEqual(['ab', 'c <d>'])
    expect(decodeEntities('&#x41;&#66;&foo;')).toBe('AB&foo;')
  })
})

describe('clipMime', () => {
  it('escolhe o primeiro formato suportado', () => {
    expect(clipMime(m => m.startsWith('audio/ogg'))).toBe('audio/ogg;codecs=opus')
    expect(clipMime(() => false)).toBe(null)
  })
})

describe('clipId', () => {
  it('SHA-256 do conteúdo: igual para o mesmo áudio, diferente para outro', async () => {
    const { clipId } = await import('./clip')
    const a = await clipId(new Blob([new Uint8Array([1, 2, 3])])), b = await clipId(new Blob([new Uint8Array([1, 2, 3])])), c = await clipId(new Blob([new Uint8Array([3])]))
    expect(a).toBe(b); expect(a).not.toBe(c); expect(a).toMatch(/^h[0-9a-f]{24}$/)
  })
})
