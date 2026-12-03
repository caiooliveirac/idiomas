// W16 · I-116: checa produções escritas com um servidor LanguageTool e imprime o pedido `cards.add` para a caixa
// de entrada do app (W12). Roda fora do app, onde há rede (no Mac do Caio, por exemplo):
//   docker run -d -p 8010:8010 erikvl87/languagetool        # servidor local, sem limite e sem mandar texto para fora
//   node scripts/lt/check.ts de produções.txt > pedido.json   # Node 22.18+ (tipos removidos na hora)
//   LT_URL=https://api.languagetool.org node scripts/lt/check.ts de produções.txt   # servidor público: 20 pedidos/min
// Depois grave pedido.json com ArtifactData `set` em data/users/me/l-de/inbox (doc_id único), como em docs/agent-api.md.
import { readFileSync } from 'node:fs'
import { LT_LANG, ltToErrors, ltInboxRequest, type LtMatch } from '../../src/lib/agents/languagetool.ts'

const [lang, file] = process.argv.slice(2)
if (!lang || !file || !LT_LANG[lang]) { console.error(`uso: node scripts/lt/check.ts <idioma> <arquivo.txt>\nidiomas: ${Object.keys(LT_LANG).join(' ')}`); process.exit(2) }
const url = (process.env.LT_URL || 'http://localhost:8010').replace(/\/$/, '') + '/v2/check'
// uma produção por parágrafo (linha em branco separa)
const texts = readFileSync(file, 'utf8').split(/\n\s*\n/).map(t => t.trim()).filter(Boolean)
const errors = []
for (const text of texts) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ text, language: LT_LANG[lang], level: 'picky' }) })
  if (!r.ok) { console.error('LanguageTool respondeu', r.status, await r.text()); process.exit(1) }
  const j = await r.json() as { matches: LtMatch[] }
  errors.push(...ltToErrors(text, j.matches))
}
console.error(`${texts.length} produções, ${errors.length} erros aproveitáveis`)
console.log(JSON.stringify(ltInboxRequest(lang, errors, { now: Date.now(), source: 'lt-' + new Date().toISOString().slice(0, 10) }), null, 2))
