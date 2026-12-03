// Importar PDF de texto sem dependência (W18, I-28; variante compatível com a D-17). O pdf.js custa
// ~1,75 MB; aqui ficam ~10 KB: lemos os objetos do arquivo, inflamos os streams com o DecompressionStream
// nativo ('deflate'), seguimos página → /Contents e /Resources → /Font → /ToUnicode, e tiramos o texto
// dos operadores Tj, TJ, ' e ". Cobre o que navegadores, Word, LibreOffice e LaTeX geram (fontes
// simples com WinAnsi, fontes CID com CMap ToUnicode, object streams do PDF 1.5).
// Fica de fora, com mensagem clara: PDF cifrado, PDF escaneado (só imagem: precisaria de OCR, D-01) e
// fonte sem ToUnicode com codificação própria (o texto sai ilegível, e o app avisa em vez de minerar lixo).

import type { Book, Chapter } from './epub'

type Obj = { dict: string; stream?: Uint8Array }

const latin1 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return s }
const bytes = (s: string) => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b }

/** Infla zlib. Streams com lixo depois do fim (comum em PDFs reais) devolvem o que saiu antes do erro. */
export async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const out: Uint8Array[] = []
  try {
    const r = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
    for (;;) { const { done, value } = await r.read(); if (done) break; out.push(value) }
  } catch { /* fica com o parcial */ }
  const n = out.reduce((s, x) => s + x.length, 0), all = new Uint8Array(n); let p = 0
  out.forEach(x => { all.set(x, p); p += x.length })
  return all
}

const ref = (s: string | undefined) => { const m = s?.match(/^\s*(\d+)\s+\d+\s+R/); return m ? +m[1] : undefined }

/** Valor de /Chave no dicionário: referência "n 0 R", nome, número, array [...] ou dicionário <<...>>. */
export function dictGet(dict: string, key: string): string | undefined {
  const re = new RegExp(`/${key}(?![A-Za-z0-9])`, 'g')
  let m: RegExpExecArray | null
  while ((m = re.exec(dict))) {
    // só conta a chave no nível de cima do dicionário
    let depth = 0
    for (let i = 0; i < m.index; i++) {
      if (dict.startsWith('<<', i)) { depth++; i++ } else if (dict.startsWith('>>', i)) { depth--; i++ }
    }
    if (depth !== 1) continue
    let i = m.index + m[0].length
    while (/\s/.test(dict[i] || '')) i++
    if (dict.startsWith('<<', i)) {
      let d = 0, j = i
      for (; j < dict.length; j++) {
        if (dict.startsWith('<<', j)) { d++; j++ } else if (dict.startsWith('>>', j)) { d--; j++; if (!d) break }
      }
      return dict.slice(i, j + 1)
    }
    if (dict[i] === '[') { let d = 0, j = i; for (; j < dict.length; j++) { if (dict[j] === '[') d++; else if (dict[j] === ']' && !--d) break } return dict.slice(i, j + 1) }
    const r = dict.slice(i).match(/^(\d+\s+\d+\s+R|\/[^\s/<>[\]()]+|[-+.\d]+|\((?:[^()\\]|\\.)*\)|true|false)/)
    return r?.[1]
  }
  return undefined
}

/** Lê todos os objetos, inclusive os guardados em object streams (/Type /ObjStm). */
export async function readObjects(b: Uint8Array): Promise<Map<number, Obj>> {
  const s = latin1(b), objs = new Map<number, Obj>()
  const re = /(\d+)\s+(\d+)\s+obj\b/g
  let m: RegExpExecArray | null
  while ((m = re.exec(s))) {
    const start = m.index + m[0].length
    const end = s.indexOf('endobj', start)
    if (end < 0) break
    let body = s.slice(start, end)
    let stream: Uint8Array | undefined
    const si = body.search(/\bstream\r?\n/)
    if (si >= 0) {
      const head = body.slice(0, si)
      const dataStart = start + si + body.slice(si).match(/^stream\r?\n/)![0].length
      const es = s.lastIndexOf('endstream', end)
      let dataEnd = es > dataStart ? es : end
      const len = Number(dictGet(head, 'Length'))
      if (Number.isFinite(len) && len > 0 && dataStart + len <= dataEnd) dataEnd = dataStart + len
      else while (dataEnd > dataStart && (s[dataEnd - 1] === '\n' || s[dataEnd - 1] === '\r')) dataEnd--
      stream = b.subarray(dataStart, dataEnd)
      body = head
    }
    objs.set(+m[1], { dict: body.trim(), stream })
    re.lastIndex = end
  }
  for (const [, o] of [...objs]) {
    if (!o.stream || !/\/Type\s*\/ObjStm/.test(o.dict)) continue
    const data = latin1(await decode(o))
    const n = Number(dictGet(o.dict, 'N')) || 0, first = Number(dictGet(o.dict, 'First')) || 0
    const hdr = data.slice(0, first).trim().split(/\s+/).map(Number)
    for (let k = 0; k < n; k++) {
      const num = hdr[2 * k], off = hdr[2 * k + 1], next = k + 1 < n ? hdr[2 * k + 3] : data.length - first
      if (!objs.has(num)) objs.set(num, { dict: data.slice(first + off, first + next).trim() })
    }
  }
  return objs
}

/** Stream decodificado pela cadeia de filtros. Só os filtros de texto (Flate, ASCII85, ASCIIHex):
 *  imagens (DCT, JBIG2, CCITT) e LZW não interessam ao texto e voltam vazias. */
async function decode(o: Obj): Promise<Uint8Array> {
  if (!o.stream) return new Uint8Array()
  const f = dictGet(o.dict, 'Filter') || ''
  let data = o.stream
  for (const m of f.matchAll(/\/(\w+)/g)) {
    if (m[1] === 'FlateDecode' || m[1] === 'Fl') data = await inflate(data)
    else if (m[1] === 'ASCII85Decode' || m[1] === 'A85') data = a85(data)
    else if (m[1] === 'ASCIIHexDecode' || m[1] === 'AHx') data = ahx(data)
    else return new Uint8Array()
  }
  return data
}

export function a85(b: Uint8Array): Uint8Array {
  const s = latin1(b).replace(/^\s*<~/, '').replace(/~>[\s\S]*$/, '').replace(/\s+/g, '')
  const out: number[] = []
  let grp: number[] = []
  const flush = (n: number) => {
    while (grp.length < 5) grp.push(84)
    let v = 0; for (const c of grp) v = v * 85 + c
    for (let k = 3; k >= 4 - n; k--) out.push((v >>> (8 * k)) & 255)
    grp = []
  }
  for (const ch of s) {
    if (ch === 'z' && !grp.length) { out.push(0, 0, 0, 0); continue }
    const c = ch.charCodeAt(0) - 33
    if (c < 0 || c > 84) continue
    grp.push(c)
    if (grp.length === 5) flush(4)
  }
  if (grp.length > 1) flush(grp.length - 1)
  return Uint8Array.from(out)
}

const ahx = (b: Uint8Array) => {
  const h = latin1(b).replace(/>[\s\S]*$/, '').replace(/[^0-9a-fA-F]/g, '')
  const out = new Uint8Array(Math.ceil(h.length / 2))
  for (let k = 0; k < out.length; k++) out[k] = parseInt(h.slice(2 * k, 2 * k + 2).padEnd(2, '0'), 16)
  return out
}

// ---------- CMap ToUnicode ----------
export interface CMap { width: number; map: Map<number, string> }

const hexStr = (h: string) => {
  const t = h.replace(/\s+/g, ''); let out = ''
  for (let i = 0; i < t.length; i += 4) out += String.fromCharCode(parseInt(t.slice(i, i + 4).padEnd(4, '0'), 16))
  return out
}

export function parseCMap(src: string): CMap {
  const map = new Map<number, string>()
  const cs = src.match(/begincodespacerange\s*<([0-9a-fA-F]+)>/)
  let width = cs ? cs[1].length / 2 : 0
  for (const blk of src.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const p of blk[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) {
      if (!width) width = p[1].length / 2
      map.set(parseInt(p[1], 16), hexStr(p[2]))
    }
  }
  for (const blk of src.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const p of blk[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])/g)) {
      if (!width) width = p[1].length / 2
      const lo = parseInt(p[1], 16), hi = parseInt(p[2], 16)
      if (hi - lo > 65535) continue
      if (p[3][0] === '[') {
        const arr = [...p[3].matchAll(/<([0-9a-fA-F]*)>/g)].map(x => hexStr(x[1]))
        for (let c = lo; c <= hi && c - lo < arr.length; c++) map.set(c, arr[c - lo])
      } else {
        const base = hexStr(p[3].slice(1, -1))
        const last = base.charCodeAt(base.length - 1)
        for (let c = lo; c <= hi; c++) map.set(c, base.slice(0, -1) + String.fromCharCode(last + c - lo))
      }
    }
  }
  return { width: width || 1, map }
}

// WinAnsi (cp1252) nas posições 0x80–0x9F; o resto do Latin-1 coincide com o Unicode.
const WIN: Record<number, string> = { 0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ' }

interface Font { cmap?: CMap; twoByte: boolean }

export function decodeText(raw: string, f: Font | undefined): string {
  if (f?.cmap) {
    const w = f.cmap.width; let out = ''
    for (let i = 0; i + w <= raw.length; i += w) {
      let c = 0; for (let k = 0; k < w; k++) c = c * 256 + raw.charCodeAt(i + k)
      out += f.cmap.map.get(c) ?? ''
    }
    return out
  }
  if (f?.twoByte) return '' // CID sem ToUnicode: não há como saber o caractere
  let out = ''
  for (const ch of raw) { const c = ch.charCodeAt(0); out += WIN[c] ?? (c >= 32 || c === 9 ? ch : '') }
  return out
}

// ---------- operadores de texto ----------
const ESC: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' }

/** Tokens do content stream: strings literais/hex, números, nomes, operadores, arrays. */
export function* tokens(s: string): Generator<{ t: 'str' | 'num' | 'name' | 'op' | '[' | ']'; v: string }> {
  let i = 0
  while (i < s.length) {
    const c = s[i]
    if (/\s/.test(c)) { i++; continue }
    if (c === '%') { while (i < s.length && s[i] !== '\n' && s[i] !== '\r') i++; continue }
    if (c === '(') {
      let d = 1, out = ''; i++
      while (i < s.length && d) {
        const ch = s[i]
        if (ch === '\\') {
          const n = s[i + 1]
          if (/[0-7]/.test(n)) { const o = s.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)![0]; out += String.fromCharCode(parseInt(o, 8) & 255); i += 1 + o.length; continue }
          if (n === '\r' || n === '\n') { i += n === '\r' && s[i + 2] === '\n' ? 3 : 2; continue }
          out += ESC[n] ?? n; i += 2; continue
        }
        if (ch === '(') d++
        else if (ch === ')' && !--d) { i++; break }
        out += ch; i++
      }
      yield { t: 'str', v: out }; continue
    }
    if (c === '<' && s[i + 1] !== '<') {
      const j = s.indexOf('>', i); const h = s.slice(i + 1, j < 0 ? s.length : j).replace(/\s+/g, '')
      let out = ''; for (let k = 0; k < h.length; k += 2) out += String.fromCharCode(parseInt(h.slice(k, k + 2).padEnd(2, '0'), 16))
      yield { t: 'str', v: out }; i = j < 0 ? s.length : j + 1; continue
    }
    if (c === '<' || c === '>') { i += 2; continue } // dicionários inline (BDC, BI): ignorados
    if (c === '[' || c === ']') { yield { t: c, v: c }; i++; continue }
    if (c === '/') { const m = s.slice(i).match(/^\/[^\s/<>[\]()%{}]*/)![0]; yield { t: 'name', v: m.slice(1) }; i += m.length; continue }
    const m = s.slice(i, i + 64).match(/^[-+]?(\d+\.?\d*|\.\d+)/)
    if (m) { yield { t: 'num', v: m[0] }; i += m[0].length; continue }
    const w = s.slice(i).match(/^[^\s/<>[\]()%{}]+/)
    if (w) {
      if (w[0] === 'BI') { const e = s.indexOf('EI', i); i = e < 0 ? s.length : e + 2; continue } // imagem inline
      yield { t: 'op', v: w[0] }; i += w[0].length; continue
    }
    i++
  }
}

/** Texto de um content stream: linhas, com quebra quando o texto desce e espaço em kerning grande do TJ. */
export function streamText(src: string, fonts: Map<string, Font>): string {
  let font: Font | undefined, out = '', y = 0
  const st: { t: string; v: string }[] = []
  let arr: { t: string; v: string }[] | null = null
  const nl = () => { if (out && !out.endsWith('\n')) out += '\n' }
  const sp = () => { if (out && !/[\s]$/.test(out)) out += ' ' }
  const put = (raw: string) => { out += decodeText(raw, font) }
  for (const tk of tokens(src)) {
    if (tk.t === '[') { arr = []; continue }
    if (tk.t === ']') { st.push({ t: 'arr', v: '' }); (st[st.length - 1] as any).a = arr; arr = null; continue }
    if (arr) { arr.push(tk); continue }
    if (tk.t !== 'op') { st.push(tk); continue }
    const op = tk.v, a = st.splice(0)
    switch (op) {
      case 'Tf': font = fonts.get(a[0]?.v || ''); break
      case 'Td': case 'TD': { const dy = Number(a[1]?.v) || 0; if (Math.abs(dy) > 0.01) { nl(); y += dy } else if (Number(a[0]?.v) > 0) sp(); break }
      case 'Tm': { const ny = Number(a[5]?.v); if (Number.isFinite(ny) && Math.abs(ny - y) > 0.01) { nl(); y = ny } else sp(); break }
      case 'T*': nl(); break
      case 'Tj': if (a[0]?.t === 'str') put(a[0].v); break
      case "'": nl(); if (a[0]?.t === 'str') put(a[0].v); break
      case '"': nl(); if (a[2]?.t === 'str') put(a[2].v); break
      case 'TJ': {
        const xs = ((a[0] as any)?.a || []) as { t: string; v: string }[]
        for (const x of xs) { if (x.t === 'str') put(x.v); else if (x.t === 'num' && Number(x.v) < -180) sp() }
        break
      }
      case 'ET': sp(); break
    }
  }
  return out
}

// ---------- páginas ----------
function deref(objs: Map<number, Obj>, v: string | undefined): string | undefined {
  const r = ref(v); return r === undefined ? v : objs.get(r)?.dict
}

async function fontsOf(objs: Map<number, Obj>, res: string | undefined, cache: Map<number, Font>): Promise<Map<string, Font>> {
  const out = new Map<string, Font>()
  const fd = deref(objs, dictGet(res || '', 'Font'))
  if (!fd) return out
  for (const m of fd.matchAll(/\/([^\s/<>[\]()]+)\s+(\d+)\s+\d+\s+R/g)) {
    const num = +m[2]
    let f = cache.get(num)
    if (!f) {
      const d = objs.get(num)?.dict || ''
      const tu = ref(dictGet(d, 'ToUnicode'))
      const cm = tu !== undefined && objs.get(tu) ? parseCMap(latin1(await decode(objs.get(tu)!))) : undefined
      f = { cmap: cm && cm.map.size ? cm : undefined, twoByte: /\/Subtype\s*\/Type0/.test(d) }
      cache.set(num, f)
    }
    out.set(m[1], f)
  }
  return out
}

export interface PdfText { title: string; pages: string[] }

export async function pdfPages(buf: ArrayBuffer | Uint8Array): Promise<PdfText> {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  if (latin1(b.subarray(0, 1024)).indexOf('%PDF') < 0) throw new Error('not_pdf')
  const tail = latin1(b.subarray(Math.max(0, b.length - 4096)))
  const objs = await readObjects(b)
  if (/\/Encrypt\s/.test(tail) || [...objs.values()].some(o => /\/Type\s*\/XRef/.test(o.dict) && /\/Encrypt\s/.test(o.dict))) throw new Error('encrypted')
  // ordem das páginas: árvore /Pages a partir do /Root; sem ela, ordem dos objetos
  const pages: number[] = []
  const rootRef = ref(tail.match(/\/Root\s+(\d+\s+\d+\s+R)/)?.[1]) ?? ref([...objs.values()].find(o => /\/Type\s*\/XRef/.test(o.dict))?.dict.match(/\/Root\s+(\d+\s+\d+\s+R)/)?.[1])
  const walk = (n: number, depth = 0) => {
    const d = objs.get(n)?.dict || ''
    if (depth > 64) return
    if (/\/Type\s*\/Page(?![s\w])/.test(d)) { pages.push(n); return }
    const kids = dictGet(d, 'Kids') || ''
    for (const k of kids.matchAll(/(\d+)\s+\d+\s+R/g)) walk(+k[1], depth + 1)
  }
  const cat = rootRef !== undefined ? objs.get(rootRef)?.dict : undefined
  const pagesRoot = ref(dictGet(cat || '', 'Pages'))
  if (pagesRoot !== undefined) walk(pagesRoot)
  if (!pages.length) for (const [n, o] of objs) if (/\/Type\s*\/Page(?![s\w])/.test(o.dict)) pages.push(n)
  const parentOf = new Map<number, number>()
  for (const [n, o] of objs) { const p = ref(dictGet(o.dict, 'Parent')); if (p !== undefined) parentOf.set(n, p) }
  const cache = new Map<number, Font>(), texts: string[] = []
  for (const n of pages) {
    const d = objs.get(n)!.dict
    let res = deref(objs, dictGet(d, 'Resources')), p = parentOf.get(n), hops = 0
    while (!res && p !== undefined && hops++ < 32) { res = deref(objs, dictGet(objs.get(p)?.dict || '', 'Resources')); p = parentOf.get(p) }
    const fonts = await fontsOf(objs, res, cache)
    const c = dictGet(d, 'Contents') || ''
    let src = ''
    for (const k of c.matchAll(/(\d+)\s+\d+\s+R/g)) {
      const o = objs.get(+k[1]); if (!o) continue
      if (o.stream) src += latin1(await decode(o)) + '\n'
      else for (const kk of (o.dict.match(/^\[[\s\S]*\]$/)?.[0] || '').matchAll(/(\d+)\s+\d+\s+R/g)) { const oo = objs.get(+kk[1]); if (oo) src += latin1(await decode(oo)) + '\n' }
    }
    texts.push(streamText(src, fonts))
  }
  const info = ref(tail.match(/\/Info\s+(\d+\s+\d+\s+R)/)?.[1])
  const t = info !== undefined ? dictGet(objs.get(info)?.dict || '', 'Title') : undefined
  let title = ''
  if (t?.startsWith('(')) { const tk = tokens(t).next().value; title = tk ? (tk.v.startsWith('\xfe\xff') ? utf16(tk.v.slice(2)) : decodeText(tk.v, undefined)) : '' }
  return { title: title.trim(), pages: texts }
}

const utf16 = (s: string) => { let o = ''; for (let i = 0; i + 1 < s.length; i += 2) o += String.fromCharCode((s.charCodeAt(i) << 8) | s.charCodeAt(i + 1)); return o }

/** Linhas da página → parágrafos: junta linhas quebradas, desfaz hifenização ("Kran-\nkenhaus"), tira cabeçalho/número de página. */
export function pageParas(text: string): string[] {
  const lines = text.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(l => l && !/^\d{1,4}$/.test(l))
  const paras: string[] = []
  let cur = ''
  for (const l of lines) {
    if (!cur) { cur = l; continue }
    if (/[\p{L}]-$/u.test(cur) && /^\p{Ll}/u.test(l)) cur = cur.slice(0, -1) + l
    else cur += ' ' + l
    if (/[.!?。！？…:"”»]$/.test(l) && cur.length > 200) { paras.push(cur); cur = '' }
  }
  if (cur) paras.push(cur)
  return paras
}

/** Cabeçalho e rodapé corridos (título do livro, nome do capítulo, "Seite 12"): linhas das 2 primeiras ou
 *  2 últimas posições que se repetem, com os números trocados por #, em metade ou mais das páginas (≥ 3). */
export function dropRunning(pages: string[]): string[] {
  if (pages.length < 3) return pages
  const key = (l: string) => l.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim()
  const edge = (p: string) => { const ls = p.split('\n').map(key).filter(Boolean); return new Set([...ls.slice(0, 2), ...ls.slice(-2)]) }
  const n = new Map<string, number>()
  for (const p of pages) for (const k of edge(p)) n.set(k, (n.get(k) || 0) + 1)
  const run = new Set([...n].filter(([k, c]) => c >= pages.length / 2 && k.length < 120).map(([k]) => k))
  if (!run.size) return pages
  return pages.map(p => {
    const ls = p.split('\n'), idx = ls.map((l, i) => [i, key(l)] as const).filter(([, k]) => k)
    const edges = new Set([...idx.slice(0, 2), ...idx.slice(-2)].filter(([, k]) => run.has(k)).map(([i]) => i))
    return ls.filter((_, i) => !edges.has(i)).join('\n')
  })
}

/** Proporção de letras "normais": abaixo disso o PDF usa codificação própria sem ToUnicode. */
export const readable = (s: string) => {
  const t = s.replace(/\s+/g, '')
  if (!t.length) return 0
  return (t.match(/[\p{L}\p{N}\p{P}]/gu)?.length || 0) / t.length
}

/** PDF → livro no mesmo formato do EPUB: blocos de páginas com ~1.500 palavras viram "capítulos". */
export async function parsePdf(buf: ArrayBuffer | Uint8Array, name = 'PDF'): Promise<Book> {
  const { title, pages } = await pdfPages(buf)
  const all = pages.join('\n')
  if (all.replace(/\s+/g, '').length < 40) throw new Error('sem_texto')
  if (readable(all) < 0.85) throw new Error('codificacao')
  const clean = dropRunning(pages)
  const chapters: Chapter[] = []
  let paras: string[] = [], from = 1, words = 0
  clean.forEach((p, k) => {
    const ps = pageParas(p)
    paras.push(...ps); words += ps.join(' ').split(/\s+/).length
    const last = k === pages.length - 1
    if (words >= 1500 || last) {
      if (paras.join(' ').length >= 80) chapters.push({ title: from === k + 1 ? `Página ${from}` : `Páginas ${from}–${k + 1}`, paras })
      paras = []; words = 0; from = k + 2
    }
  })
  return { title: title || name.replace(/\.pdf$/i, ''), chapters }
}

export const _test = { bytes, latin1 }
