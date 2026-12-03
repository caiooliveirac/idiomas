// W12: cards que um agente criou pela caixa de entrada ficam aqui até o Caio aprovar, corrigir ou apagar (D-35).
import { useState } from 'react'
import { app, L, approveCard, delCard } from '../state'
import { byCode } from '../lib/languages'
import { boldMarks } from '../lib/text'
import { Panel } from '../ui'

export default function AgentReview() {
  const code = app.global.current, d = L(code), lang = byCode(code)
  const [edit, setEdit] = useState<string | null>(null)
  const [pt, setPt] = useState('')
  const items = (d?.cards || []).filter(c => c.needsReview)
  if (!items.length) return null
  return (
    <Panel title={`Criados por agentes · ${items.length} para revisar`} className="max-w-[720px] mx-auto mb-6">
      <p className="text-sm text-muted mb-3">Só entram na fila depois que você aprova. Confira se a frase é natural e a tradução está certa.</p>
      <ul className="divide-y divide-line">
        {items.slice(0, 30).map(c => (
          <li key={c.id} className="py-3 flex flex-wrap items-start gap-3 justify-between">
            <div className="min-w-0 flex-1">
              <div className="font-read text-[18px]" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} dangerouslySetInnerHTML={{ __html: boldMarks(c.front || '**' + c.lemma + '**') }} />
              {edit === c.id
                ? <input className="input mt-1 w-full" value={pt} onChange={e => setPt(e.target.value)} aria-label="Tradução em português" />
                : <div className="text-sm text-muted">{[c.de, c.pt].filter(Boolean).join(' · ')}{c.source ? ` · ${c.source}` : ''}</div>}
              {c.why && <div className="text-[13px] text-muted italic">{c.why}</div>}
            </div>
            <div className="flex gap-2">
              {edit === c.id
                ? <button className="btn sm y" onClick={() => { approveCard(c.id, { pt: pt.trim() || c.pt }, code); setEdit(null) }}>Salvar e aprovar</button>
                : <>
                    <button className="btn sm y" onClick={() => approveCard(c.id, {}, code)}>Aprovar</button>
                    <button className="btn sm ghost" onClick={() => { setEdit(c.id); setPt(c.pt || '') }}>Corrigir</button>
                    <button className="btn sm ghost" onClick={() => delCard(c.id, code)}>Apagar</button>
                  </>}
            </div>
          </li>
        ))}
      </ul>
      {items.length > 1 && <button className="btn sm mt-3" onClick={() => items.forEach(c => approveCard(c.id, {}, code))}>Aprovar todos ({items.length})</button>}
    </Panel>
  )
}
