// W12 · botão de exportação completa (D-36). Usa a capacidade `downloads`; sem ela, cai no download do navegador.
import { useState } from 'react'
import { app, loadLang } from '../state'
import * as db from '../lib/store'
import { LANGS } from '../lib/languages'
import { buildExport, cardsCsv } from '../lib/exportData'
import type { Card } from '../lib/fsrs'
import { today } from '../lib/text'
import { Panel } from '../ui'

const C: any = (globalThis as any).claude
// Coleções que não ficam em memória mas fazem parte dos dados (biblioteca, caixa de entrada, eventos do W01, cenários do W06).
const EXTRA = ['library', 'library-req', 'inbox', 'events', 'scn/runs', 'scn/chars', 'scn/drafts']
const EXTRA_DOCS = ['agent/summary', 'scn/active', 'meta/episode', 'meta/studio', 'meta/current']

async function save(filename: string, data: string, type: string) {
  try {
    const dl = C?.use ? await C.use('downloads') : null
    if (dl) { await dl.save({ filename, data: new Blob([data], { type }) }); return 'ok' }
  } catch (e: any) { if (e?.code === 'declined') return 'declined'; if (e?.code && e.code !== 'unavailable') return 'erro: ' + e.code }
  try {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = filename
    document.body.appendChild(a); a.click(); a.remove(); return 'ok'
  } catch { return 'erro' }
}

export default function ExportData() {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const used = LANGS.filter(l => app.global.langs[l.code]?.status !== 'later' || app.data[l.code]?.cards.length).map(l => l.code)

  async function run(kind: 'json' | 'csv') {
    setBusy(true); setMsg('Juntando os dados…')
    try {
      await Promise.all(used.map(loadLang))
      const byLang: Record<string, Card[]> = Object.fromEntries(used.map(c => [c, app.data[c]?.cards || []]))
      if (kind === 'csv') {
        const r = await save(`idiomas-cards-${today()}.csv`, cardsCsv(byLang), 'text/csv')
        setMsg(r === 'ok' ? `CSV com ${Object.values(byLang).flat().length} cards pronto.` : r === 'declined' ? 'Download cancelado.' : 'Não consegui salvar o arquivo (' + r + ').')
        return
      }
      const langs: Record<string, Record<string, unknown>> = {}
      for (const c of used) {
        const d = app.data[c]
        const lp = (n: string) => `l-${c}/${n}`
        const extra = await Promise.all(EXTRA.map(n => db.list(lp(n)).catch(() => [])))
        const docs = await Promise.all(EXTRA_DOCS.map(n => db.get(lp(n)).catch(() => null)))
        langs[c] = {
          prof: d.prof, cards: d.cards, days: Object.values(d.days), texts: d.texts, listen: d.listen, lexicon: [...d.lex], lexStates: d.lx || {},
          ...Object.fromEntries(EXTRA.map((n, i) => [n, extra[i]])), ...Object.fromEntries(EXTRA_DOCS.map((n, i) => [n, docs[i]])),
        }
      }
      const json = JSON.stringify(buildExport(app.global, langs), null, 1)
      const r = await save(`idiomas-backup-${today()}.json`, json, 'application/json')
      setMsg(r === 'ok' ? `Backup de ${used.length} idioma(s) pronto (${Math.round(json.length / 1024)} KB).` : r === 'declined' ? 'Download cancelado.' : 'Não consegui salvar o arquivo (' + r + ').')
    } catch { setMsg('Não consegui juntar os dados. Tente de novo.') } finally { setBusy(false) }
  }

  return (
    <Panel title="Exportar meus dados">
      <p className="text-sm text-muted mb-3">Tudo o que o app guarda, de todos os idiomas em uso: perfil, cards com o estado do FSRS, dias, textos, léxico, biblioteca, eventos e cenários. Serve de backup e para levar a outro programa.</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn sm y" disabled={busy} onClick={() => run('json')}>Baixar tudo (JSON)</button>
        <button className="btn sm" disabled={busy} onClick={() => run('csv')}>Baixar cards (CSV)</button>
      </div>
      {msg && <div className="status mt-2" role="status">{msg}</div>}
    </Panel>
  )
}
