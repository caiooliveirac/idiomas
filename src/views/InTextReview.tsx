// W15 · Pergunta de revisão no fim do parágrafo (Orbit, I-88). Lógica em src/lib/schedule/intext.ts; aqui só a
// tela e a nota, que segue o mesmo caminho da aba Cards: schedule + agenda (schedOpts), evento de revisão, contadores do dia.
import { useRef, useState } from 'react'
import { L, day, saveDay, saveCard, bump } from '../state'
import { schedule, type Card, type Grade } from '../lib/fsrs'
import { schedOpts } from '../lib/schedule/live'
import { logEvent, reviewEvent } from '../lib/events'
import { byCode } from '../lib/languages'

const GRADES: [Grade, string][] = [[1, 'Errei'], [2, 'Difícil'], [3, 'Bom'], [4, 'Fácil']]

export function rateInText(code: string, c: Card, g: Grade, ms: number) {
  const dd = day(code); dd.reviews++; if (g === 1) dd.again++; saveDay(code)
  const t = Date.now(), o = schedOpts(code), before = { ...c }, after = schedule(c, g, t, o)
  logEvent(reviewEvent(before, after, g, t, o.ret ?? L(code).prof.retention, { ms: Math.min(12e5, ms), modality: 'read', src: 'leitura', meta: { via: 'texto', model: 6 } }), code)
  Object.assign(c, after); saveCard(c, code); bump()
}

export default function InTextReview({ card, code }: { card: Card; code: string }) {
  const lang = byCode(code), [open, setOpen] = useState(false), [done, setDone] = useState<Grade | null>(null)
  const t0 = useRef(Date.now())
  const word = String(card.lemma || card.word)
  if (done) return <p className="text-[13px] text-muted font-sans mt-2" dir="ltr">Revisado no texto: <b className="font-semibold text-ink" style={{ fontFamily: lang.font }}>{word}</b> · {GRADES.find(x => x[0] === done)![1].toLowerCase()}.</p>
  return (
    <div className="mt-2 border-l-2 border-y pl-3 py-1.5 font-sans text-[15px]" dir="ltr" role="group" aria-label={`Revisão de ${word}`}>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="kicker">Revisão no texto</span>
        <span>Lembra o que é <b className="font-semibold" style={{ fontFamily: lang.font }} lang={code}>{word}</b>?</span>
        {!open && <button className="btn sm ghost" onClick={() => setOpen(true)}>Mostrar</button>}
      </div>
      {open && <>
        <p className="m-0 mt-1 text-muted">{card.pt || card.de || '—'}{card.pt && card.de ? <span> · <span lang={code} style={{ fontFamily: lang.font }}>{card.de}</span></span> : null}</p>
        <div className="flex flex-wrap gap-1.5 mt-1.5">{GRADES.map(([g, t]) => <button key={g} className="btn sm" onClick={() => { rateInText(code, card, g, Date.now() - t0.current); setDone(g) }}>{t}</button>)}</div>
      </>}
    </div>
  )
}
