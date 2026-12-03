// W08 · Chefe semanal (UI). A lógica e as transições ficam em src/lib/game/boss.ts (D-02).
import { useEffect, useState } from 'react'
import { app, L, toast } from '../state'
import * as db from '../lib/store'
import { logEvent, readEvents } from '../lib/events'
import { isNew } from '../lib/fsrs'
import { isBeginner, nonLatin, byCode } from '../lib/languages'
import { bossPrompt } from '../lib/prompts'
import { today } from '../lib/text'
import { weekStart } from '../lib/game/week'
import { newBoss, bossNext, bossView, weekLemmas, seenSentences, isRight, BossError, P1_N, P2_N, type BossRec, type BossItem, type BossAnswer } from '../lib/game/boss'
import { useAsk } from '../ui'

const path = (code: string, week: string) => `l-${code}/game/boss-${week}`
const STATUS: Record<string, string> = { locked: 'Trancado', ready: 'À espera', wounded: 'Ferido', defeated: 'Derrubado', escaped: 'Fugiu' }
const fmtAt = (t: number) => new Date(t).toLocaleString('pt-BR', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

export const BOSS_EVT = 'idiomas:boss'

export default function Boss({ code }: { code: string }) {
  const d = L(code), lv = app.global.langs[code]?.level || 'A0', week = weekStart(today())
  const [rec, setRec] = useState<BossRec | null | undefined>(undefined)
  const [lemmas, setLemmas] = useState<string[]>([])
  const [quiz, setQuiz] = useState<null | { phase: 1 | 2; i: number; answers: BossAnswer[]; typed: string; hint: boolean; shown: null | BossAnswer }>(null)
  const ask = useAsk()

  useEffect(() => {
    let live = true
    setRec(undefined); setQuiz(null)
    Promise.all([db.get<BossRec>(path(code, week)), readEvents(code)]).then(([r, evs]) => {
      if (!live) return
      const cur = r && r.week === week ? r : null
      setRec(cur)
      // fase começada e não terminada (aba trocada, página recarregada): retoma do início com as mesmas frases
      if (cur && cur.state === 'ready' && cur.p1 && !cur.p1.answers) setQuiz({ phase: 1, i: 0, answers: [], typed: '', hint: false, shown: null })
      else if (cur && cur.state === 'wounded' && cur.p2 && !cur.p2.answers) setQuiz({ phase: 2, i: 0, answers: [], typed: '', hint: false, shown: null })
      setLemmas(weekLemmas(evs, d.cards, week))
    }).catch(() => { if (live) setRec(null) })
    return () => { live = false }
  }, [code, week])

  if (rec === undefined || !d) return <p className="text-muted">Lendo o chefe da semana…</p>
  const backlog = d.cards.filter(c => !isNew(c) && (c.due || 0) <= Date.now()).length
  const v = bossView(rec, { week, today: today(), backlog, lemmas: lemmas.length, now: Date.now() })
  // avisa a fera da semana (CampaignRpg), que lê o mesmo documento só ao montar
  const save = (r: BossRec) => { setRec(r); db.put(path(code, week), r); window.dispatchEvent(new CustomEvent(BOSS_EVT, { detail: r })) }

  async function start(phase: 1 | 2) {
    const base = rec || newBoss(code, week, lemmas)
    const avoid = [...(base.old || []), ...(base.p1?.items || []), ...(base.p2?.items || [])].map(i => i.text)
    const n = phase === 1 ? P1_N : P2_N
    const seen = seenSentences(d.cards)
    for (let k = 0; k < 2; k++) {
      const j = await ask.run<{ items: BossItem[] }>(bossPrompt(code, lv, base.lemmas, n + 2, avoid), 'default')
      if (!j) return
      // o código filtra o que não presta e só então tenta a transição
      const ok = (j.items || []).filter(it => it && it.text?.split('___').length === 2 && it.answer && it.lemma)
      try {
        const r = bossNext(base, { type: phase === 1 ? 'start1' : 'start2', items: ok, seen }, Date.now())
        save(r); setQuiz({ phase, i: 0, answers: [], typed: '', hint: false, shown: null }); ask.setMsg(''); return
      } catch (e) {
        if (!(e instanceof BossError)) throw e
        ask.setMsg(`Frases recusadas (${e.message}). Pedindo outras…`)
      }
    }
    toast('Não consegui frases novas válidas. Tente de novo daqui a pouco.')
  }

  if (quiz && rec) {
    const items = (quiz.phase === 1 ? rec.p1 : rec.p2)!.items, it = items[quiz.i]
    const [pre, post] = it.text.split('___')
    const check = () => {
      const a: BossAnswer = { ok: isRight(quiz.typed, it.answer), hint: quiz.hint, given: quiz.typed.slice(0, 80) }
      logEvent({ kind: 'drill', modality: 'write', result: a.ok ? 'ok' : 'fail', hints: a.hint ? 1 : 0, item: it.lemma, src: 'boss', meta: { week, phase: quiz.phase } }, code)
      setQuiz({ ...quiz, shown: a, answers: [...quiz.answers, a] })
    }
    const next = () => {
      if (quiz.i + 1 < items.length) { setQuiz({ ...quiz, i: quiz.i + 1, typed: '', hint: false, shown: null }); return }
      const r = bossNext(rec, { type: quiz.phase === 1 ? 'finish1' : 'finish2', answers: quiz.answers }, Date.now())
      save(r); setQuiz(null)
    }
    return (
      <div className="border-y border-line py-5" lang={code}>
        <div className="text-sm text-muted mb-3">Fase {quiz.phase} · {quiz.i + 1} de {items.length} · sem pista vale, com pista conta como erro</div>
        <p className="font-read text-[22px] leading-snug mb-2" dir={byCode(code).rtl ? 'rtl' : undefined}>{pre}<span className="inline-block min-w-[4ch] border-b-2 border-ink mx-1 text-center">{quiz.shown ? it.answer : quiz.hint ? it.answer[0] + '…' : ' '}</span>{post}</p>
        {nonLatin(byCode(code)) && it.translit && quiz.shown && <p className="text-sm text-muted">{it.translit}</p>}
        {isBeginner(lv) && it.pt && <p className="text-sm text-muted mb-2" lang="pt">{it.pt}</p>}
        {!quiz.shown ? (
          <div className="flex flex-wrap gap-2 mt-3">
            <input className="border-b border-ink bg-transparent px-1 py-1 text-[18px] min-w-[12ch] flex-1" autoFocus value={quiz.typed} onChange={e => setQuiz({ ...quiz, typed: e.target.value })} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && quiz.typed.trim()) check() }} aria-label="Palavra que falta" />
            <button className="btn" disabled={!quiz.typed.trim()} onClick={check}>Conferir</button>
            {!quiz.hint && <button className="btn ghost" onClick={() => setQuiz({ ...quiz, hint: true })}>Primeira letra</button>}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 mt-3">
            <span style={{ color: quiz.shown.ok && !quiz.shown.hint ? 'var(--ok)' : 'var(--red)' }}>{quiz.shown.ok ? (quiz.shown.hint ? 'Certo, mas com pista: conta como erro para o chefe.' : 'Certo.') : `Era: ${it.answer}`}</span>
            <button className="btn" autoFocus onClick={next}>{quiz.i + 1 < items.length ? 'Próxima' : 'Ver resultado'}</button>
          </div>
        )}
      </div>
    )
  }

  const last = rec?.p2?.score ?? rec?.p1?.score
  return (
    <div className="border-y border-line py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3 mb-1">
        <h3 className="font-semibold text-[17px]">Chefe da semana · {STATUS[v.status]}</h3>
        <span className="text-sm text-muted">{lemmas.length} palavras da semana</span>
      </div>
      <p className="text-sm text-muted max-w-[68ch]">{v.why}{v.nextAt ? ` Abre ${fmtAt(v.nextAt)}.` : ''}{last != null && v.status !== 'ready' ? ` Última fase: ${Math.round(last * 100)} %.` : ''}</p>
      <div className="flex gap-2 mt-3">
        {v.canStart1 && <button className="btn" disabled={ask.busy} onClick={() => start(1)}>{rec?.p1 ? 'Tentar a fase 1 de novo' : 'Enfrentar a fase 1'}</button>}
        {v.canStart2 && <button className="btn" disabled={ask.busy} onClick={() => start(2)}>Enfrentar a reavaliação</button>}
      </div>
      {ask.node}
    </div>
  )
}
