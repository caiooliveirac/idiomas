import { useEffect, useState } from 'react'
import { Panel } from '../ui'
import { readEvents, flushEvents, summarize, revlogRows, revlogCsv, type LearningEvent } from '../lib/events'

const KIND_PT: Record<string, string> = {
  review: 'revisões', mark_word: 'palavras marcadas', read_done: 'leituras', listen: 'escutas', output_recast: 'produções', dictation: 'ditados',
  shadowing: 'shadowing', mine: 'frases mineradas', roleplay_turn: 'falas em conversa', drill: 'treinos', card_add: 'cards criados', card_delete: 'cards apagados', encounter: 'encontros com palavras',
}

/** W01: contador do log de aprendizagem e export das revisões para o otimizador FSRS. */
export default function EventLogPanel({ code }: { code: string }) {
  const [evs, setEvs] = useState<LearningEvent[] | null>(null)
  const [msg, setMsg] = useState('')
  const [csv, setCsv] = useState('')
  useEffect(() => { let on = true; flushEvents().catch(() => 0).then(() => readEvents(code)).then(e => { if (on) setEvs(e) }).catch(() => { if (on) setEvs([]) }); return () => { on = false } }, [code])
  if (!evs) return <Panel title="Registro de aprendizagem"><p className="text-muted">Carregando…</p></Panel>
  const s = summarize(evs)
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  function exportCsv() {
    const rows = revlogRows(evs!)
    const text = revlogCsv(rows)
    setCsv(text)
    // Com a capacidade downloads, salva o arquivo (chamado dentro do clique). Sem ela, ou se o leitor recusar: copia e mostra o texto.
    const copy = () => {
      if (!navigator.clipboard) { setMsg('Copie o texto abaixo e salve como revlog.csv.'); return }
      navigator.clipboard.writeText(text).then(() => setMsg(`${rows.length} revisões copiadas. Salve como revlog-${code}.csv.`)).catch(() => setMsg('Copie o texto abaixo e salve como revlog.csv.'))
    }
    const C: any = (globalThis as any).claude
    if (!C?.use) { copy(); return }
    // oxlint-disable-next-line react-hooks/rules-of-hooks -- C.use é a API de capacidades do Artifact, não o hook use() do React
    C.use('downloads').then((dl: any) => dl ? dl.save({ filename: `revlog-${code}.csv`, data: text }).then((r: any) => setMsg(r?.status === 'saved' ? `${rows.length} revisões salvas em revlog-${code}.csv.` : 'Arquivo entregue ao app do Claude.')) : copy()).catch(copy)
  }
  return (
    <Panel title="Registro de aprendizagem">
      <div className="flex flex-wrap items-baseline gap-3"><span className="display num text-[40px]">{s.total.toLocaleString('pt-BR')}</span><span className="text-sm text-muted">eventos{s.first ? ` desde ${new Date(s.first).toLocaleDateString('pt-BR')}` : ''}</span></div>
      {s.total ? <div className="flex flex-wrap gap-1.5 mt-2">{Object.entries(s.by).sort((x, y) => y[1]! - x[1]!).map(([k, v]) => <span key={k} className="chip">{v} {KIND_PT[k] || k}</span>)}</div>
        : <p className="text-muted mt-1">Cada revisão, leitura, escuta e produção a partir de agora fica guardada aqui. É o histórico que o FSRS precisa para ajustar os intervalos a você.</p>}
      <p className="text-sm text-muted mt-3">{s.cards} cards com revisões no registro, {s.completeCards} com histórico completo (desde o primeiro contato). O otimizador pessoal usa só esses; os cards anteriores ao registro entram quando forem reaprendidos.</p>
      <button className="btn sm mt-3" disabled={!s.reviews} onClick={exportCsv}>Exportar revisões (CSV do FSRS)</button>
      {msg && <span className="text-sm text-muted ml-2">{msg}</span>}
      {csv && <><textarea className="input font-mono text-xs mt-2" rows={5} readOnly value={csv} /><p className="text-xs text-muted mt-1">Formato do fsrs-optimizer: card_id, review_time (ms UTC), review_rating 1–4, review_state 0–3, review_duration (ms). Fuso: {tz}.</p></>}
    </Panel>
  )
}
