import { useEffect, useMemo, useRef, useState } from 'react'
import { useSessionHold } from '../lib/sessionGuard'
import { AnimatePresence, motion } from 'motion/react'
import { app, L, queueFor, day, saveDay, saveCard, delCard, addCards, bump, go } from '../state'
import { byCode, isBeginner } from '../lib/languages'
import { schedule, preview, fmtInterval, fmtNext, isNew, retrievability, type Grade } from '../lib/fsrs'
import { schedOpts, applyAgenda, weightsFor } from '../lib/schedule/live'
import { THEMES, cardsPrompt } from '../lib/prompts'
import { boldMarks, norm } from '../lib/text'
import { speak, canSpeak } from '../lib/claude'
import { useAsk, useCaps, Panel } from '../ui'
import { VisualCard, MnemoBox } from '../lib/visual/Stage'
import { logEvent, reviewEvent } from '../lib/events'
import { MinedCtx } from './MinedCtx'
import { usePack } from './WordSheet'
import { realCardFront, wordInfo, infoLine } from '../data/lang/pack'
import AgentReview from './AgentReview'
import { forgettingCurve } from '../lib/schedule/optimize'
import { encounterR, encountersSince } from '../lib/schedule/history'
import { readEvents, type LearningEvent } from '../lib/events'
import { DAY } from '../lib/fsrs'
import { getSnap } from '../lib/mastery/live'

/** Curva de esquecimento do card (adendo Meta): R desde a última revisão, com hoje e o próximo vencimento. */
function Curve({ S, last, due, w, now }: { S: number; last: number; due?: number; w: number[]; now: number }) {
  const span = Math.max(((due || now) - last) / DAY * 1.6, (now - last) / DAY * 1.3, 7)
  const pts = forgettingCurve(S, w, span, 48), W = 260, H = 64, lo = Math.min(0.5, ...pts.map(p => p.r))
  const x = (t: number) => (t / span) * W, y = (r: number) => 4 + (1 - (r - lo) / (1 - lo)) * (H - 8)
  const tn = (now - last) / DAY, td = due ? (due - last) / DAY : null
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[260px] h-16 mt-2" aria-label="Curva de esquecimento do card">
      <path d={pts.map((p, i) => (i ? 'L' : 'M') + x(p.t).toFixed(1) + ' ' + y(p.r).toFixed(1)).join(' ')} fill="none" stroke="var(--y)" strokeWidth="2" />
      <line x1={x(tn)} x2={x(tn)} y1={0} y2={H} stroke="var(--ink)" strokeDasharray="2 3" />
      {td != null && td <= span && <line x1={x(td)} x2={x(td)} y1={0} y2={H} stroke="var(--line2)" />}
    </svg>
  )
}
import DrillCard, { ctxFor, type DrillResult } from './DrillCard'
import { pickFormat, recordFx, evidenceLine, MODALITY, type Format } from '../lib/formats/rotation'

/** Replaneja a agenda (plantões, prova) uma vez por sessão ao abrir os cards. */
let replanned = false
const GRADES: [Grade, string][] = [[1, 'Errei'], [2, 'Difícil'], [3, 'Bom'], [4, 'Fácil']]

export default function Cards() {
  const code = app.global.current, d = L(code), lang = byCode(code), lv = d.prof.level
  const caps = useCaps(), ask = useAsk()
  const [flip, setFlip] = useState(false)
  const [dom, setDom] = useState(isBeginner(lv) ? 'viagem' : 'prova')
  const [n, setN] = useState(10)
  const [q, setQ] = useState('')
  const [sure, setSure] = useState('')
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 30000); return () => clearInterval(t) }, [])
  useEffect(() => { if (!replanned) { replanned = true; applyAgenda() } }, [])

  const queue = queueFor(code), c = queue[0], now = Date.now()
  // W22: da primeira resposta até a fila acabar (ou o aluno sair da aba), a atualização do app espera
  // `drill`: resposta em andamento num formato digitado (ditado, produção, peças), antes de qualquer nota
  const [began, setBegan] = useState(false)
  const [drill, setDrill] = useState(false)
  useSessionHold('cards', !!c && (began || flip || drill))
  // W05: o formato é escolhido na hora, pela evidência do item; o agendamento continua só no rate()
  const [fmtOn, setFmtOn] = useState(true)
  const [res, setRes] = useState<DrillResult | null>(null)
  const fctx = useMemo(() => ctxFor(code, lv, d.cards, d.prof.gapEx, { interf: d.prof.interf, snap: getSnap(code) }), [code, lv, d.cards.length, d.prof.gapEx?.length, caps.ai])
  // cards visuais (W07) têm formato próprio: ficam em frente e verso
  const pick = useMemo(() => c ? (fmtOn && !c.vis ? pickFormat(c, fctx) : { format: 'flip' as Format, reason: '' }) : null, [c?.id, c?.reps, fmtOn, fctx])
  const fmt: Format = pick?.format || 'flip'
  const mature = d.cards.filter(x => (x.S || 0) >= 21).length, fresh = d.cards.filter(isNew).length

  // W01: tempo desde que o card apareceu até a nota (review_duration do FSRS), limitado a 20 min
  const shown = useRef({ id: '', t: 0 })
  if (c && shown.current.id !== c.id) shown.current = { id: c.id, t: Date.now() }
  function rate(g: Grade) {
    if (!c) return
    const dd = day(code); if (isNew(c)) dd.newCards++; dd.reviews++; if (g === 1) dd.again++; saveDay(code)
    const t = Date.now(), o = schedOpts(code), before = { ...c }, after = schedule(c, g, t, o)
    const ok = fmt === 'flip' ? g >= 3 : res?.verdict === 'ok'
    const fm = fmt === 'flip' ? {} : { format: fmt, verdict: res?.verdict || 'none', tries: res?.tries || 0 }
    logEvent(reviewEvent(before, after, g, t, o.ret ?? d.prof.retention, { ms: Math.min(12e5, t - shown.current.t), modality: MODALITY[fmt], ...(res?.hints ? { hints: res.hints } : {}), meta: { flipped: flip, model: 6, ...fm } }), code)
    after.fx = recordFx(c.fx, fmt, ok, t)
    Object.assign(c, after); saveCard(c, code); setFlip(false); setRes(null); setBegan(true); shown.current = { id: '', t: 0 }; bump()
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches('input,textarea,select') || !c) return
      if (fmt !== 'flip' && !flip) return
      if (flip && res && e.key === 'Enter') { e.preventDefault(); rate(res.grade); return }
      if (!flip && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); setFlip(true) }
      else if (flip && /^[1-4]$/.test(e.key)) rate(+e.key as Grade)
    }
    addEventListener('keydown', h); return () => removeEventListener('keydown', h)
  })
  const packIx = usePack(code)
  async function gen() {
    const j = await ask.run<any>(cardsPrompt(code, lv, dom, n, d.cards.map(x => x.lemma)))
    if (!j?.cards) return
    // I-96: frase real (Tatoeba, pacote W10) com tradução antes da frase gerada pelo Claude
    const k = addCards(j.cards.map((x: any) => {
      const r = packIx && !x.translit ? realCardFront(packIx, String(x.lemma || '')) : null
      return r ? { lemma: x.lemma, front: r.front, de: x.gloss, pt: r.ctx.tr, why: x.why, ctx: r.ctx }
        : { lemma: x.lemma, front: x.front, de: x.gloss, pt: x.pt, why: x.why, translit: x.translit }
    }), dom, 'Vocabulário')
    ask.setMsg(`${k} cards novos.`)
  }
  const pv = c && flip ? preview(c, now, schedOpts(code)) : null
  const [enc, setEnc] = useState<LearningEvent[] | null>(null)
  const encOn = !!(d.prof as any).encounterR
  useEffect(() => { if (encOn) readEvents(code, 'encounter').then(setEnc).catch(() => setEnc([])); else setEnc(null) }, [code, encOn])
  const R0 = c ? retrievability(c, now, weightsFor(code)) : null
  const encN = c && enc && c.last ? encountersSince(enc, norm(c.lemma), c.last) : 0
  const R = R0 != null && encN ? encounterR(R0, encN) : R0
  const leeches = d.cards.filter(x => x.suspended)
  const next = d.cards.filter(x => !isNew(x)).sort((a, b) => (a.due || 0) - (b.due || 0))[0]
  const listed = d.cards.filter(x => !q || norm(x.lemma + ' ' + (x.pt || '')).includes(norm(q))).sort((a, b) => b.created - a.created).slice(0, 150)

  return (
    <div className="gut"><div className="wrap pt-7">
      <div className="max-w-[720px] mx-auto flex flex-wrap justify-between items-center gap-3 mb-4">
        <h1 className="display text-[clamp(28px,3.4vw,38px)]">Cards · <span style={{ fontFamily: lang.font }}>{lang.native}</span></h1>
        <div className="text-sm text-muted flex flex-wrap gap-x-2"><b className="text-ink">{queue.length} agora</b><span>· {fresh} novos</span><span>· {mature}/{d.cards.length} firmes</span><span>· hoje {day(code).reviews}</span></div>
      </div>
      <AgentReview />
      {c && <div className="max-w-[720px] mx-auto -mt-2 mb-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
        <span className="flex flex-wrap gap-x-2" title="Degraus de evidência deste item: o formato sobe quando o anterior foi provado">{evidenceLine(c, fctx).map(x => <span key={x.pt} className={x.ok ? 'text-ink' : ''}>{x.ok ? '✓' : x.seen ? '✗' : '·'} {x.pt}</span>)}</span>
        <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={fmtOn} onChange={e => { setFmtOn(e.target.checked); setFlip(false); setRes(null) }} /> formatos variados</label>
      </div>}
      <AnimatePresence mode="wait">
        {!c ? (
          <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="relative overflow-hidden max-w-[720px] mx-auto min-h-[300px] border border-line rounded-[14px] bg-raise shadow-[var(--pop)] p-8 pt-10 flex flex-col items-center justify-center text-center gap-3 before:absolute before:inset-x-0 before:top-0 before:h-[5px] before:bg-y">
            <div className="display text-[52px] font-medium italic">{d.cards.length ? 'Pronto.' : 'Vazio.'}</div>
            <p className="text-muted max-w-[34em]">{d.cards.length ? (next ? `Próximo card em ${fmtInterval((next.due || 0) - now)}.` : '') + (fresh ? ` ${fresh} novos esperando o limite de amanhã.` : '') : 'Os cards nascem das palavras que você marca ao ler, do vocabulário dos episódios e dos erros do recast. Ou gere abaixo.'}</p>
            <button className="btn y" onClick={() => go('ler')}>Ler um texto</button>
          </motion.div>
        ) : (
          <motion.div key={c.id + (c.reps || 0) + (fmt === 'flip' ? String(flip) : fmt)} initial={{ opacity: 0, rotateX: flip ? -8 : 0, y: flip ? 0 : 10 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} transition={{ duration: .18 }}>
            {fmt !== 'flip' ? (
              <div className="relative overflow-hidden max-w-[720px] mx-auto min-h-[320px] border border-line rounded-[14px] bg-raise shadow-[var(--pop)] px-[clamp(18px,4vw,40px)] pt-8 pb-6 flex flex-col gap-3.5 before:absolute before:inset-x-0 before:top-0 before:h-[5px] before:bg-y">
                <DrillCard card={c} format={fmt} reason={pick!.reason} code={code} level={lv} ctx={fctx} seed={(c.reps || 0) % 5} onResult={r => { setRes(r); setFlip(true) }} onBusy={setDrill} />
                {c.ctx && res && <MinedCtx c={c} code={code} />}
              </div>
            ) : <div role="button" tabIndex={0} onClick={() => !flip && setFlip(true)} className="relative overflow-hidden max-w-[720px] mx-auto min-h-[320px] border border-line rounded-[14px] bg-raise shadow-[var(--pop)] px-[clamp(18px,4vw,40px)] pt-8 pb-6 flex flex-col gap-3.5 cursor-pointer before:absolute before:inset-x-0 before:top-0 before:h-[5px] before:bg-y">
              <div className="flex justify-between gap-3 text-[13px] text-muted"><span>{THEMES[c.domain || '']?.pt || c.domain}{c.source ? ' · ' + c.source : ''}</span><span>{isNew(c) ? 'novo' : c.state === 'review' ? `estabilidade ${(c.S || 0).toFixed(1)} d${R != null ? ` · lembrança ${Math.round(R * 100)}%` : ''}` : 'aprendendo'}</span></div>
              {c.vis ? <VisualCard card={c} flip={flip} code={code} /> : <div className="sent font-read text-[clamp(21px,2.6vw,28px)] leading-snug" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} dangerouslySetInnerHTML={{ __html: boldMarks(c.front || '**' + c.lemma + '**') }} />}
              {flip ? (
                <div className="border-t border-dashed border-line pt-3.5">
                  <div className="font-read text-[22px] font-semibold" style={{ fontFamily: lang.font }}>{c.lemma}</div>
                  {packIx && (() => { const i = wordInfo(packIx, c.word) || wordInfo(packIx, c.lemma); return i ? <div className="text-sm text-muted font-read" style={{ fontFamily: lang.font }}>{infoLine(i, code)}</div> : null })()}
                  {c.translit && <div className="text-sm text-muted">{c.translit}</div>}
                  {c.de && <p className="my-1">{c.de}</p>}
                  {c.pt && <p className="text-muted">PT: {c.pt}</p>}
                  {c.why && <p className="text-sm text-muted mt-1">{c.why}</p>}
                  {c.ctx && <MinedCtx c={c} code={code} />}
                  <MnemoBox card={c} code={code} />
                  {c.state === 'review' && c.S && c.last && <><Curve S={c.S} last={c.last} due={c.due} w={weightsFor(code)} now={now} /><p className="text-xs text-muted">Curva de esquecimento: linha tracejada é agora{encN ? `; vista ${encN}× lendo ou ouvindo desde a última revisão (experimental)` : ''}.</p></>}
                </div>
              ) : !c.vis && <p className="text-sm text-muted mt-auto">O que significa a palavra marcada? Lembre antes de virar (espaço).{pick?.reason && fmtOn ? <span className="block text-[13px] mt-1"><span className="tag mr-1.5">frente e verso</span>{pick.reason}</span> : null}</p>}
              <div className="flex justify-between mt-auto">
                {canSpeak() && (!c.vis || flip) ? <button className="btn sm ghost" onClick={e => { e.stopPropagation(); speak([{ text: (c.vis ? c.lemma : c.front || c.lemma).replace(/\*\*/g, '') }], code).catch(() => {}) }}>▶ Ouvir</button> : <span />}
                {!flip && <button className="btn sm">Virar</button>}
              </div>
            </div>}
            {flip && res && <p id="sug" className="max-w-[720px] mx-auto mt-3 text-sm text-muted">Nota sugerida pela correção: <b className="text-ink">{GRADES.find(x => x[0] === res.grade)?.[1]}</b> (Enter). A nota é sua: troque se discordar.</p>}
            {flip && <div className="grid grid-cols-4 gap-2 max-w-[720px] mx-auto mt-4">
              {GRADES.map(([g, l]) => (
                <button key={g} onClick={() => rate(g)} aria-describedby={res?.grade === g ? 'sug' : undefined} className={'min-h-[60px] rounded-[10px] border font-semibold flex flex-col items-center justify-center gap-0.5 leading-tight transition-colors active:translate-y-px ' + (res?.grade === g ? 'ring-2 ring-offset-2 ring-[var(--y)] ring-offset-[var(--bg)] ' : '') + (g === 1 ? 'border-[color-mix(in_oklab,var(--red)_45%,var(--bg))] text-red hover:bg-[color-mix(in_oklab,var(--red)_8%,var(--bg))]' : g === 3 ? 'bg-ink text-bg border-ink hover:opacity-90' : 'border-line2 bg-raise hover:border-ink')}>
                  {l}<small className="font-normal text-xs opacity-70 num">{g} · {pv ? fmtNext(pv[g], now) : ''}</small></button>))}
            </div>}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-2 max-[700px]:grid-cols-1 gap-6 mt-11">
        <Panel title="Palavras novas">
          <p className="text-sm text-muted mb-3">O Claude escolhe as palavras mais úteis para o seu nível ({lv}), frequentes no {lang.exam} e no domínio, sempre dentro de uma frase.</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="field flex-[1_1_180px]">Domínio<select className="input" value={dom} onChange={e => setDom(e.target.value)}>{Object.entries(THEMES).filter(([k]) => k !== 'serie').map(([k, v]) => <option key={k} value={k}>{v.pt}</option>)}</select></label>
            <label className="field w-24">Quantos<select className="input" value={n} onChange={e => setN(+e.target.value)}>{[5, 10, 15, 20].map(x => <option key={x}>{x}</option>)}</select></label>
            <button className="btn" disabled={ask.busy || !caps.ai} onClick={gen}>{ask.busy ? 'Gerando…' : 'Gerar'}</button>
          </div>
          {ask.node}
        </Panel>
        {leeches.length > 0 && <Panel title="Cards que não fixam">
          <p className="text-sm text-muted mb-2">Três erros seguidos em revisão tiram o card da fila. Repetir do mesmo jeito raramente resolve: divida em cards menores (só a palavra, a frase curta, o par que você confunde) ou reescreva com outro contexto.</p>
          {leeches.map(x => <div key={x.id} className="flex items-start justify-between gap-3 py-2 border-b border-line text-sm">
            <div><b style={{ fontFamily: lang.font }}>{x.lemma}</b><div className="text-muted">{x.pt} · {x.suspended!.why}</div></div>
            <button className="btn sm ghost" onClick={() => { delete x.suspended; x.lapseRun = 0; saveCard(x, code); bump() }}>Reativar</button>
          </div>)}
        </Panel>}
        <Panel title="Baralho">
          <input className="input" type="search" placeholder="Buscar…" value={q} onChange={e => setQ(e.target.value)} />
          <div className="mt-2.5 max-h-[340px] overflow-auto">
            {listed.map(x => (
              <div key={x.id} className="flex items-start justify-between gap-3 py-2 border-b border-line text-sm">
                <div><b style={{ fontFamily: lang.font }}>{x.lemma}</b><div className="text-muted">{x.pt}</div></div>
                <div className="flex items-center gap-2"><span className="text-muted num">{isNew(x) ? 'novo' : fmtInterval(Math.max(0, (x.due || 0) - now))}</span>
                  <button className="btn sm ghost" onClick={() => { if (sure === x.id) { delCard(x.id, code); setSure('') } else setSure(x.id) }}>{sure === x.id ? 'Apagar?' : '×'}</button></div>
              </div>))}
            {!listed.length && <p className="text-sm text-muted">Nenhum card.</p>}
          </div>
        </Panel>
      </div>
    </div></div>
  )
}
