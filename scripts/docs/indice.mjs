// Índice de uma linha por ID (auditoria de tokens, 05/12/2026): os agentes acham D-xx, I-xx, RPG-xx e DC-xx aqui
// e abrem só o trecho do documento grande com grep. Uso: node scripts/docs/indice.mjs | grep -i <tema>
// (~7 mil tokens no total, contra ~80 mil dos documentos inteiros). Gerado na hora, então nunca fica velho.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const read = f => readFileSync(join(root, f), 'utf8').split('\n')
const cut = (s, n = 110) => (s = s.replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim()).length > n ? s.slice(0, n - 1) + '…' : s

export function build() {
  const out = ['# Índice de IDs (scripts/docs/indice.mjs)', '',
    'Ache o ID aqui e leia só o trecho no documento de origem: `grep -n -A8 "D-105" DECISIONS.md`.', '']
  out.push('## Decisões (DECISIONS.md)', '')
  for (const l of read('DECISIONS.md')) { const m = l.match(/^#+ (D-\d+[a-z]?)\s*·?\s*(.*)$/); if (m) out.push(`- ${m[1]} ${cut(m[2])}`) }
  out.push('', '## Ideias (FINDINGS.md; situação em docs/INSIGHTS-CHECKLIST.md)', '')
  const sit = new Map()
  for (const l of read('docs/INSIGHTS-CHECKLIST.md')) { const c = l.split('|').map(x => x.trim()); if (/^[A-Z]{1,3}-\d+$/.test(c[2] || '')) sit.set(c[2], c[1] === '[x]' ? 'feito' : (c[5] || 'aberto')) }
  for (const l of read('FINDINGS.md')) { const c = l.split('|').map(x => x.trim()); if (/^[A-Z]{1,3}-\d+$/.test(c[1] || '')) out.push(`- ${c[1]} ${cut(c[2], 90)} → ${cut(c[4] || '', 30)}${sit.has(c[1]) ? ` [${cut(sit.get(c[1]), 20)}]` : ''}`) }
  out.push('', '## RPG (docs/rpg-visao-backlog.md)', '')
  for (const l of read('docs/rpg-visao-backlog.md')) { const m = l.match(/^- \[([ x])\] ((?:RPG|DC)-\d+)\s+(.*)$/); if (m) out.push(`- ${m[1] === 'x' ? '[x]' : '[ ]'} ${m[2]} ${cut(m[3])}`) }
  out.push('', '## Seções do ROADMAP.md', '')
  for (const l of read('ROADMAP.md')) { const m = l.match(/^(#{2,3}) (.*)$/); if (m) out.push(`- ${m[1] === '###' ? '  ' : ''}${cut(m[2])}`) }
  return out.join('\n') + '\n'
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(build())
