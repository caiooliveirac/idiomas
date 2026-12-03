// Extrai os traços do conjunto rotulado (scripts/cefr/prepare.py) para ajustar e validar o estimador.
// Uso: CEFR_DATA=/caminho/labeled.jsonl CEFR_OUT=/caminho/features.jsonl npx vitest run --config scripts/cefr/vitest.config.ts dump
import { test } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { textFeatures } from '../../src/lib/cefr/features'
import { byCode } from '../../src/lib/languages'
import { indexPack, rankOf } from '../../src/data/lang/pack'
import { existsSync } from 'node:fs'

test('dump', () => {
  const src = process.env.CEFR_DATA, out = process.env.CEFR_OUT
  if (!src || !out) return
  const rows = readFileSync(src, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
  // pacotes de frequência do W10 (src/data/lang/packs/<lang>.json): traço `rare`
  const packs: Record<string, any> = {}
  for (const l of new Set(rows.map(r => r.lang))) { const p = `src/data/lang/packs/${l}.json`; if (existsSync(p)) packs[l] = indexPack(JSON.parse(readFileSync(p, 'utf8'))) }
  const o = rows.map(r => JSON.stringify({ lang: r.lang, level: r.level, split: r.split, src: r.src, f: textFeatures(r.text, r.lang, { script: byCode(r.lang).script, rank: packs[r.lang] ? (w: string) => rankOf(packs[r.lang], w) : undefined }) }))
  writeFileSync(out, o.join('\n') + '\n')
})
