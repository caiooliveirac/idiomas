import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { parsePdf, pdfPages, parseCMap, streamText, dictGet, pageParas, readable, dropRunning } from './pdf'

// PDF mínimo montado à mão: objetos, xref aproximada (o leitor não depende dela) e trailer.
function pdf(objs: (string | { dict: string; data: Uint8Array })[], trailer = '', nums?: number[]) {
  const enc = new TextEncoder(), parts: Uint8Array[] = [enc.encode('%PDF-1.4\n')]
  objs.forEach((o, i) => {
    if (typeof o === 'string') parts.push(enc.encode(`${nums?.[i] ?? i + 1} 0 obj\n${o}\nendobj\n`))
    else parts.push(enc.encode(`${nums?.[i] ?? i + 1} 0 obj\n${o.dict.replace('LEN', String(o.data.length))}\nstream\n`), o.data, enc.encode('\nendstream\nendobj\n'))
  })
  parts.push(enc.encode(`trailer\n<< /Root 1 0 R ${trailer} >>\n%%EOF\n`))
  const out = new Uint8Array(parts.reduce((s, x) => s + x.length, 0)); let p = 0
  parts.forEach(x => { out.set(x, p); p += x.length })
  return out
}
const latin = (s: string) => Uint8Array.from(s, c => c.charCodeAt(0))
const z = async (s: string | Uint8Array) => new Uint8Array(await new Response(new Blob([(typeof s === 'string' ? latin(s) : s) as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())

describe('PDF sem dependência (I-28)', () => {
  it('PDF real do Chrome (fontes CID com ToUnicode, streams comprimidos): texto alemão e japonês intactos', async () => {
    const b = readFileSync(new URL('./fixtures/arztbesuch.pdf', import.meta.url))
    const { pages } = await pdfPages(new Uint8Array(b))
    expect(pages.length).toBeGreaterThanOrEqual(2)
    const all = pages.join('\n')
    expect(all).toContain('Die Ärztin untersucht den Patienten im Krankenhaus.')
    expect(all).toContain('„Mir tut der Kopf weh.“')
    expect(all).toContain('東京の病院で働いています。')
    const book = await parsePdf(new Uint8Array(b), 'arztbesuch.pdf')
    expect(book.title).toBe('Arztbesuch')
    expect(book.chapters.length).toBeGreaterThanOrEqual(1)
    expect(book.chapters[0].paras.join(' ')).toMatch(/Rezept für die Apotheke/)
  })

  it('fonte simples WinAnsi, stream Flate, TJ com kerning e páginas na ordem da árvore', async () => {
    const c1 = latin('BT /F1 12 Tf 72 700 Td (Gr\\374\\337e aus) Tj 0 -14 Td [(K) 20 (\\366ln) -250 (\\223Dom\\224)] TJ ET')
    const c2 = 'BT /F1 12 Tf 72 700 Td (Zweite Seite.) Tj T* (Kran-) Tj T* (kenhaus) Tj ET'
    const b = pdf([
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [4 0 R 3 0 R] /Count 2 /Resources << /Font << /F1 5 0 R >> >> >>',
      '<< /Type /Page /Parent 2 0 R /Contents 7 0 R >>',
      '<< /Type /Page /Parent 2 0 R /Contents 6 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      { dict: '<< /Length LEN /Filter /FlateDecode >>', data: await z(c1) },
      { dict: '<< /Length LEN >>', data: latin(c2) },
    ])
    const { pages } = await pdfPages(b)
    expect(pages[0]).toBe('Grüße aus\nKöln “Dom” ')
    expect(pageParas(pages[1])).toEqual(['Zweite Seite. Krankenhaus'])
  })

  it('object stream (PDF 1.5) guarda página e fonte; CMap com bfrange em array', async () => {
    const cmap = `/CIDInit /ProcSet findresource begin 12 dict begin begincmap
1 begincodespacerange <0000> <FFFF> endcodespacerange
2 beginbfchar <0001> <0048> <0002> <00E4> endbfchar
1 beginbfrange <0003> <0004> [<006C> <006F>] endbfrange
endcmap end end`
    const inner = ['<< /Type /Page /Parent 2 0 R /Resources << /Font << /F9 4 0 R >> >> /Contents 6 0 R >>', '<< /Type /Font /Subtype /Type0 /ToUnicode 5 0 R >>']
    let hdr = '', body = '', off = 0
    inner.forEach((s, k) => { hdr += `${k + 3} ${off} `; body += s + '\n'; off += s.length + 1 })
    const objstm = hdr + body
    // objetos 3 (página) e 4 (fonte) só existem dentro do object stream 7
    const b = pdf([
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      { dict: '<< /Length LEN /Filter /FlateDecode >>', data: await z(cmap) },
      { dict: '<< /Length LEN >>', data: latin('BT /F9 10 Tf <0001000200030003> Tj <0004> Tj ET') },
      { dict: `<< /Type /ObjStm /N 2 /First ${hdr.length} /Length LEN /Filter /FlateDecode >>`, data: await z(objstm) },
    ], '', [1, 2, 5, 6, 7])
    const { pages } = await pdfPages(b)
    expect(pages[0].trim()).toBe('Hällo')
  })

  it('recusa PDF cifrado, escaneado e com codificação própria', async () => {
    const page = (content: string, font = '<< /Type /Font /Subtype /Type1 >>', trailer = '') => pdf([
      '<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', font,
      { dict: '<< /Length LEN >>', data: latin(content) },
    ], trailer)
    await expect(parsePdf(page('BT /F1 9 Tf (x) Tj ET', undefined, '/Encrypt 9 0 R'))).rejects.toThrow('encrypted')
    await expect(parsePdf(page('q 600 0 0 800 0 0 cm /Im1 Do Q'))).rejects.toThrow('sem_texto')
    const junk = '(' + Array.from({ length: 80 }, (_, i) => String.fromCharCode(1 + (i % 20))).join('') + ')'
    await expect(parsePdf(page(`BT /F1 9 Tf ${junk} Tj ET`, '<< /Type /Font /Subtype /Type0 >>'))).rejects.toThrow()
    expect(readable('Grüße aus Köln')).toBe(1)
  })

  it('peças: dictGet só no nível de cima, CMap bfrange incremental, Tm e aspas', () => {
    expect(dictGet('<< /A << /Length 3 >> /Length 9 0 R >>', 'Length')).toBe('9 0 R')
    expect(dictGet('<< /Kids [1 0 R 2 0 R] >>', 'Kids')).toBe('[1 0 R 2 0 R]')
    const cm = parseCMap('begincodespacerange <00> <FF> endcodespacerange 1 beginbfrange <41> <43> <0061> endbfrange')
    expect(cm.width).toBe(1)
    expect([...cm.map.values()].join('')).toBe('abc')
    expect(streamText("BT 1 0 0 1 72 700 Tm (Eins) Tj 1 0 0 1 72 686 Tm (Zwei) Tj (Drei) ' ET", new Map())).toBe('Eins\nZwei\nDrei ')
  })
})

describe('cabeçalho e rodapé corridos', () => {
  it('saem quando se repetem em metade ou mais das páginas; texto igual no meio da página fica', () => {
    const pg = (n: number, body: string) => `Der Arztbrief\n${body}\nDer Arztbrief\nSeite ${n} von 9`
    const out = dropRunning([pg(1, 'Erster Absatz.'), pg(2, 'Zweiter Absatz.'), pg(3, 'Dritter.\nmitte\nDer Arztbrief steht hier.\nletzte')])
    expect(out[0]).toBe('Erster Absatz.')
    expect(out[2]).toContain('Der Arztbrief steht hier.')
    expect(dropRunning(['a', 'b'])).toEqual(['a', 'b'])
  })
})

describe('filtros ASCII', () => {
  it('ASCII85 (ReportLab usa [/ASCII85Decode /FlateDecode])', async () => {
    const { a85 } = await import('./pdf')
    expect(new TextDecoder().decode(a85(new TextEncoder().encode('<~87cURD]i,"Ebo80~>')))).toBe('Hello World!')
    expect([...a85(new TextEncoder().encode('z~>'))]).toEqual([0, 0, 0, 0])
  })
})
