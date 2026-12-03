// Camada léxica por lema (W18, I-21, D-72): sentidos com glosa PT, colocações e registro. Gerada por
// scripts/data/build_lex.py e publicada como lang/<c>.lex.json ao lado do pacote. Indexada pelo lema na grafia do
// dicionário, então não depende da ordem do pacote. Só é baixada quando a ficha de uma palavra abre.

import { normKey, type PackSource } from './pack'

export type Sense = [pos: string, words: string[], lang: 'pt' | 'en']
export interface Lex {
  v: 1; lang: string; built: string; sources: PackSource[]
  sn?: Record<string, Sense[]>
  co?: Record<string, string[]>
  rg?: Record<string, string>
  lv?: Record<string, number>  // CEFR-J (inglês): 1..6 = A1..C2
}
export interface LexIx { x: Lex; key: Map<string, string> }

export const REG_PT: Record<string, string> = { c: 'coloquial', g: 'gíria', v: 'vulgar', f: 'formal', a: 'datado' }
const POS_PT: Record<string, string> = { N: 'subst.', V: 'verbo', A: 'adj.', D: 'adv.' }

export function validLex(j: any): j is Lex {
  const obj = (o: any) => o === undefined || (!!o && typeof o === 'object' && !Array.isArray(o))
  return !!j && j.v === 1 && typeof j.lang === 'string' && Array.isArray(j.sources) && obj(j.sn) && obj(j.co) && obj(j.rg) && obj(j.lv)
}

export function indexLex(x: Lex): LexIx {
  const key = new Map<string, string>()
  for (const o of [x.sn, x.co, x.rg, x.lv]) for (const l of Object.keys(o || {})) { const k = normKey(l, x.lang); if (!key.has(k)) key.set(k, l) }
  return { x, key }
}

const cache = new Map<string, Promise<LexIx | null>>()
export const lexUrl = (code: string) => `lang/${code}.lex.json`

export function loadLex(code: string, get: (u: string) => Promise<any> = defaultGet): Promise<LexIx | null> {
  if (!cache.has(code)) cache.set(code, get(lexUrl(code)).then(j => (validLex(j) && j.lang === code ? indexLex(j) : null)).catch(() => null))
  return cache.get(code)!
}
export const forgetLex = () => cache.clear()

async function defaultGet(u: string) {
  if (typeof fetch !== 'function') return null
  const r = await fetch(u, { cache: 'force-cache' })
  return r.ok ? r.json() : null
}

export interface LexInfo { lemma: string; senses: Sense[]; colloc: string[]; reg?: string; cefrj?: string }

/** Sentidos, colocações e registro do lema (tenta as chaves na ordem: lema do pacote, forma tocada). */
export function lexInfo(ix: LexIx, ...keys: (string | undefined)[]): LexInfo | null {
  for (const k of keys) {
    if (!k) continue
    const l = ix.x.sn?.[k] || ix.x.co?.[k] || ix.x.rg?.[k] || ix.x.lv?.[k] ? k : ix.key.get(normKey(k, ix.x.lang))
    if (!l) continue
    const senses = ix.x.sn?.[l] || [], colloc = ix.x.co?.[l] || [], rg = ix.x.rg?.[l], lv = Number(ix.x.lv?.[l])
    const cefrj = lv >= 1 && lv <= 6 ? ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'][lv - 1] : undefined
    if (!senses.length && !colloc.length && !rg && !cefrj) continue
    return { lemma: l, senses, colloc, reg: rg ? REG_PT[rg] || rg : undefined, cefrj }
  }
  return null
}

/** "1. subst. banco · 2. subst. margem, beira (EN: shore)". Glosa em inglês vai marcada. */
export function senseLine(s: Sense[]): string {
  const multiPos = new Set(s.map(x => x[0])).size > 1
  return s.map(([p, ws, l], i) => `${s.length > 1 ? `${i + 1}. ` : ''}${multiPos && POS_PT[p] ? POS_PT[p] + ' ' : ''}${l === 'en' ? 'EN: ' : ''}${ws.join(', ')}`).join(' · ')
}
