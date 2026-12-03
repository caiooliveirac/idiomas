// I-91 · Importar cards sem lock-in: CSV/TSV (o do próprio app, o "Notas em texto puro" do Anki, planilha de 2 colunas)
// e JSON (backup do próprio app ou lista de objetos). O .apkg continua fora (D-16); o Anki exporta texto puro em
// Arquivo → Exportar → "Notas em texto puro", e esse arquivo entra aqui.
// Nada é gravado direto nos cards: o importador gera pedidos `cards.add` para a caixa de entrada do W12, que valida
// escrita, glosa até o A2, duplicatas e marca tudo para revisão (D-35, D-60).
import { EXPORT_FORMAT } from './exportData'
import { INBOX_V, LIMITS, type InboxDoc } from './agentInbox'

export interface Row { lemma: string; front?: string; gloss?: string; pt?: string; translit?: string; lang?: string }
export interface Parsed { format: 'app-json' | 'json' | 'app-csv' | 'anki-txt' | 'csv'; rows: Row[]; skipped: { line: number; why: string }[] }

/** Tira HTML do Anki (<br>, <b>, entidades), [sound:…] e cloze {{c1::x}}. */
export function clean(s: unknown): string {
  return String(s ?? '')
    .replace(/\[sound:[^\]]*\]/g, ' ').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')
    .replace(/\{\{c\d+::([^}:]*)(::[^}]*)?\}\}/g, '$1')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ').trim()
}

/** Separador pelas primeiras linhas, contando só fora de aspas; ganha o que aparece em mais linhas (consistência). */
export function guessSep(body: string): string {
  const lines = body.split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#')).slice(0, 20)
  const outside = (l: string, c: string) => { let n = 0, q = false; for (const ch of l) { if (ch === '"') q = !q; else if (!q && ch === c) n++ } return n }
  const score = (c: string) => { const ns = lines.map(l => outside(l, c)); return [ns.filter(n => n > 0).length, ns.reduce((a, b) => a + b, 0)] }
  return (['\t', ';', ','] as const).map(c => [c, ...score(c)] as const).sort((a, b) => b[1] - a[1] || b[2] - a[2])[0][0]
}

/** CSV/TSV com aspas (RFC 4180). Separador: o do cabeçalho do Anki, senão o mais frequente na 1ª linha (tab, ;, ,). */
export function splitRows(text: string, sep?: string): string[][] {
  const body = text.replace(/^﻿/, '')
  const s = sep || guessSep(body)
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]
    if (q) { if (ch === '"') { if (body[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += ch; continue }
    if (ch === '"' && cell === '') q = true
    else if (ch === s) { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && body[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += ch
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows
}

/** Marca a palavra-alvo na frase com **…** (sem diferenciar maiúsculas); sem a palavra na frase, a frente é só a palavra. */
export function markFront(lemma: string, front?: string): string {
  if (!front || front === lemma) return `**${lemma}**`
  if (/\*\*[^*]+\*\*/.test(front)) return front
  const k = front.toLowerCase().indexOf(lemma.toLowerCase())
  return k < 0 ? `**${lemma}**` : front.slice(0, k) + '**' + front.slice(k, k + lemma.length) + '**' + front.slice(k + lemma.length)
}

const HEAD: Record<string, keyof Row> = {
  lemma: 'lemma', word: 'lemma', palavra: 'lemma', front: 'front', frente: 'front', frase: 'front', sentence: 'front',
  back: 'pt', verso: 'pt', pt: 'pt', 'português': 'pt', portugues: 'pt', traducao: 'pt', 'tradução': 'pt', translation: 'pt',
  de: 'gloss', gloss: 'gloss', glosa: 'gloss', definicao: 'gloss', 'definição': 'gloss', meaning: 'gloss', translit: 'translit', lang: 'lang',
  // campos do note type do Lector (heuwels/lector, anki-addon/lector/notetypes.py): Word, Sentence, Translation, Meaning; Text no cloze
  text: 'front',
}

function fromTable(rows: string[][], start: number, cols: (keyof Row | null)[], skipped: Parsed['skipped']): Row[] {
  const out: Row[] = []
  rows.slice(start).forEach((r, k) => {
    if (r.every(c => !c.trim())) return
    const o: Partial<Row> = {}
    cols.forEach((c, i) => { if (c && r[i] != null && !o[c]) o[c] = clean(r[i]) || undefined })
    const row = finish(o)
    if (typeof row === 'string') skipped.push({ line: start + k + 1, why: row }); else out.push(row)
  })
  return out
}

/** Linha → card: se só veio frase longa, não há palavra-alvo e a linha fica de fora (a caixa exige **alvo**). */
function finish(o: Partial<Row>): Row | string {
  let lemma = (o.lemma || '').trim()
  if (!lemma && o.front) {
    const m = /\*\*([^*]+)\*\*/.exec(o.front)
    lemma = m ? m[1].trim() : o.front.length <= LIMITS.lemma ? o.front : ''
  }
  if (!lemma) return 'sem palavra-alvo (frase longa sem **marca**)'
  if (lemma.length > LIMITS.lemma) return `palavra-alvo com mais de ${LIMITS.lemma} caracteres`
  const front = o.front && o.front !== lemma ? o.front : undefined
  return { lemma, front, gloss: o.gloss, pt: o.pt, translit: o.translit, lang: o.lang }
}

/** Reconhece o formato e devolve as linhas. `name` só ajuda a desempatar (.json). */
export function parseDeck(text: string, name = ''): Parsed {
  const t = text.replace(/^﻿/, '').trim(), skipped: Parsed['skipped'] = []
  if (/\.json$/i.test(name) || t.startsWith('{') || t.startsWith('[')) {
    const j = JSON.parse(t)
    if (j && j.format === EXPORT_FORMAT && j.langs) {
      const rows: Row[] = []
      for (const [lang, d] of Object.entries<any>(j.langs)) for (const c of (d?.cards || []) as any[]) {
        const r = finish({ lemma: clean(c.lemma), front: clean(c.front) || undefined, gloss: clean(c.de) || undefined, pt: clean(c.pt) || undefined, translit: clean(c.translit) || undefined, lang })
        if (typeof r === 'string') skipped.push({ line: rows.length + skipped.length + 1, why: r }); else rows.push(r)
      }
      return { format: 'app-json', rows, skipped }
    }
    const list: any[] = Array.isArray(j) ? j : Array.isArray(j?.cards) ? j.cards : []
    const rows: Row[] = []
    list.forEach((c, i) => {
      if (!c || typeof c !== 'object') { skipped.push({ line: i + 1, why: 'não é objeto' }); return }
      const o: Partial<Row> = {}
      for (const [k, v] of Object.entries(c)) { const f = HEAD[k.toLowerCase()]; if (f && !o[f] && v != null) o[f] = clean(v) || undefined }
      const r = finish(o)
      if (typeof r === 'string') skipped.push({ line: i + 1, why: r }); else rows.push(r)
    })
    return { format: 'json', rows, skipped }
  }
  // Anki "Notas em texto puro": cabeçalho #separator:tab, #html:true, #columns:Front\tBack…
  const lines = t.split(/\r?\n/), meta: Record<string, string> = {}
  for (const l of lines) { const m = /^#([a-z ]+):(.*)$/i.exec(l); if (!m) break; meta[m[1].trim().toLowerCase()] = m[2].trim() }
  if (Object.keys(meta).length) {
    const SEP: Record<string, string> = { tab: '\t', comma: ',', semicolon: ';', space: ' ', pipe: '|', colon: ':' }
    const body = lines.filter(l => !l.startsWith('#')).join('\n')
    const rows = splitRows(body, SEP[meta.separator?.toLowerCase()] || meta.separator || '\t')
    const named = meta.columns ? meta.columns.split(/\t|,|;/).map(c => HEAD[c.trim().toLowerCase()] ?? null) : []
    // sem nomes reconhecidos: 1ª coluna = idioma-alvo, 2ª = português (ordem do Anki: frente, verso)
    const cols: (keyof Row | null)[] = named.some(Boolean) ? named : ['lemma', 'pt']
    if (meta['guid column']) cols.splice(Number(meta['guid column']) - 1, 0, null)
    return { format: 'anki-txt', rows: fromTable(rows, 0, cols, skipped), skipped }
  }
  const rows = splitRows(t)
  const head = (rows[0] || []).map(c => c.trim().toLowerCase())
  const isApp = head[0] === 'lang' && head.includes('lemma') && head.includes('front')
  const cols = head.map(h => HEAD[h] ?? null)
  if (cols.filter(Boolean).length >= 2) return { format: isApp ? 'app-csv' : 'csv', rows: fromTable(rows, 1, cols, skipped), skipped }
  return { format: 'csv', rows: fromTable(rows, 0, ['lemma', 'pt', 'gloss'], skipped), skipped }
}

/**
 * Pedidos `cards.add` para a caixa do idioma, em lotes do limite da caixa. Linhas com `lang` de outro idioma ficam
 * de fora (nunca misturar idiomas); a validação da caixa recusa as que não estão na escrita do idioma.
 */
export function toInboxDocs(rows: Row[], lang: string, now = Date.now(), file = 'arquivo'): { docs: InboxDoc[]; other: number } {
  const mine = rows.filter(r => !r.lang || r.lang === lang), docs: InboxDoc[] = []
  for (let i = 0; i < mine.length; i += LIMITS.cards) {
    const part = mine.slice(i, i + LIMITS.cards)
    docs.push({
      id: `imp-${now.toString(36)}-${(i / LIMITS.cards).toString().padStart(3, '0')}`, v: INBOX_V, kind: 'cards.add', lang, created: now, status: 'pending',
      from: { agent: 'importacao', session: file.slice(0, 60) },
      payload: { domain: 'agente', cards: part.map(r => ({ lemma: r.lemma, front: markFront(r.lemma, r.front), gloss: r.gloss, pt: r.pt, translit: r.translit, why: `importado de ${file.slice(0, 60)}` })) },
    })
  }
  return { docs, other: rows.length - mine.length }
}
