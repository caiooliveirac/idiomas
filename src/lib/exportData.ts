// W12 · Exportação completa em 1 clique (D-36): JSON com tudo e CSV dos cards, para backup e portabilidade.
// Inspirado no formato do Mochi (.mochi: versão no topo, histórico de revisões dentro de cada card) e no export CSV do OpenTutor.
import type { Card } from './fsrs'

export const EXPORT_FORMAT = 'idiomas-export', EXPORT_V = 1

export interface LangDump { [part: string]: unknown }
export function buildExport(global: unknown, langs: Record<string, LangDump>, now = Date.now()) {
  return { format: EXPORT_FORMAT, v: EXPORT_V, exportedAt: new Date(now).toISOString(), global, langs }
}

const CARD_COLS: (keyof Card)[] = ['id', 'lemma', 'word', 'front', 'de', 'pt', 'translit', 'why', 'domain', 'source', 'created', 'state', 'due', 'S', 'D', 'reps', 'lapses', 'last', 'needsReview']

/** Campo CSV (RFC 4180): aspas quando há vírgula, aspas ou quebra de linha; fórmula de planilha neutralizada. */
export function csvCell(v: unknown): string {
  if (v == null) return ''
  let s = typeof v === 'string' ? v : String(v)
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

/** Uma linha por card, com a coluna do idioma; tempos em ms desde 1970 (como no banco). */
export function cardsCsv(byLang: Record<string, Card[]>): string {
  const head = ['lang', ...CARD_COLS].join(',')
  const rows = Object.entries(byLang).flatMap(([lang, cards]) => cards.map(c => [lang, ...CARD_COLS.map(k => c[k])].map(csvCell).join(',')))
  return '﻿' + [head, ...rows].join('\r\n') + '\r\n'
}
