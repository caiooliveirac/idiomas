// Valida o estimador do app (TS, o mesmo código que roda no navegador) no conjunto de teste rotulado.
// Uso: CEFR_DATA=/caminho/labeled.jsonl npx vitest run --config scripts/cefr/vitest.config.ts validate
import { test, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { indexPack, rankOf } from '../../src/data/lang/pack'
import { estimateText } from '../../src/lib/cefr/estimate'
import { CALIB } from '../../src/lib/cefr/calib'
import { byCode } from '../../src/lib/languages'

test('validate', () => {
  const src = process.env.CEFR_DATA
  if (!src) return
  const rows = readFileSync(src, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(r => r.split === 'test')
  // mesmo traço `rare` do ajuste (pacote W10); CEFR_NO_PACK=1 mede o caso sem pacote (traço neutro)
  const packs: Record<string, any> = {}
  if (!process.env.CEFR_NO_PACK) for (const l of new Set(rows.map(r => r.lang))) { const p = `src/data/lang/packs/${l}.json`; if (existsSync(p)) packs[l] = indexPack(JSON.parse(readFileSync(p, 'utf8'))) }
  const by: Record<string, { y: number; x: number; p: number }[]> = {}
  for (const r of rows) {
    const e = estimateText(r.text, r.lang, { script: byCode(r.lang).script, rank: packs[r.lang] ? (w: string) => rankOf(packs[r.lang], w) : undefined })
    if (Number.isNaN(e.x)) continue
    const c = CALIB[r.lang]
    ;(by[r.lang] ||= []).push({ y: r.level, x: e.x, p: Math.min(c.hi, Math.max(c.lo, Math.round(e.x))) })
  }
  const out: Record<string, any> = {}
  for (const [lang, a] of Object.entries(by)) {
    const exact = a.filter(z => z.p === z.y).length / a.length, adj = a.filter(z => Math.abs(z.p - z.y) <= 1).length / a.length
    const mae = a.reduce((s, z) => s + Math.abs(z.p - z.y), 0) / a.length
    out[lang] = { n: a.length, exact: +exact.toFixed(3), adj: +adj.toFixed(3), mae: +mae.toFixed(3) }
    // a implementação TS precisa reproduzir a do ajuste em Python
    expect(Math.abs(mae - CALIB[lang].test.mae)).toBeLessThan(0.05)
  }
  console.log(JSON.stringify(out))
})
