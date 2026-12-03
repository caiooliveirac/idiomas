// Verso do card minerado (W04): tradução da frase, vizinhas, fonte com tempo, motivo e áudio original.
import { useState } from 'react'
import type { Card } from '../lib/fsrs'
import { byCode } from '../lib/languages'
import { ctxLine } from '../lib/mining/context'
import { playClip } from '../lib/mining/clip'

const TOPIC: Record<string, string> = { ia: 'tecnologia e IA', medicina: 'medicina' }

export function MinedCtx({ c, code }: { c: Card; code: string }) {
  const x = c.ctx, lang = byCode(code)
  const [miss, setMiss] = useState(false)
  if (!x) return null
  const safe = x.url && /^https:\/\//.test(x.url) ? x.url : ''
  return (
    <div className="mt-3 pt-3 border-t border-dashed border-line text-sm flex flex-col gap-1.5" onClick={e => e.stopPropagation()}>
      {x.tr && <p className="m-0"><span className="text-muted">Frase: </span>{x.tr}</p>}
      {(x.prev || x.next) && <div className="font-read text-muted" style={{ fontFamily: lang.font }} lang={code} dir={lang.rtl ? 'rtl' : 'ltr'}>
        {x.prev && <p className="m-0">… {x.prev}</p>}
        <p className="m-0 text-ink">{c.front.replace(/\*\*/g, '')}</p>
        {x.next && <p className="m-0">{x.next} …</p>}
      </div>}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
        <span>{safe ? <a href={safe} target="_blank" rel="noopener noreferrer" className="underline">{ctxLine(x)}</a> : ctxLine(x)}</span>
        {x.lic && <span>· {x.lic}</span>}
        {x.topic && TOPIC[x.topic] && <span>· {TOPIC[x.topic]}</span>}
        {typeof x.diff === 'number' && <span>· nível {x.diff}/5</span>}
      </div>
      {x.why?.length ? <div className="flex flex-wrap gap-1">{x.why.map(w => <span key={w} className="tag">{w}</span>)}</div> : null}
      {x.clip && <button className="btn sm ghost self-start" onClick={async () => setMiss(!(await playClip(code, x.clip!)))}>▶ Áudio original</button>}
      {miss && <span className="text-muted">O clipe não está mais no banco.</span>}
    </div>
  )
}
