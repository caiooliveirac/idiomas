// Aba Missões (W06): cenários com objetivos verificáveis, informações ocultas, personagens que voltam
// e debriefing que vira cards. O estado é do motor (src/lib/scenario); o Claude só interpreta e narra (D-02).
import { useSessionHold } from '../lib/sessionGuard'
import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { app, L, day, saveDay, saveProf, addCards, bump, toast } from '../state'
import { byCode, isBeginner, levelIdx } from '../lib/languages'
import { ERROR_CATS, MISSION_PROMPT_V, missionOpenPrompt, missionTurnPrompt, missionDebriefPrompt, type MissionCharCtx } from '../lib/prompts'
import { speak, stopSpeaking, canSpeak } from '../lib/claude'
import { useAsk, useCaps, Panel, Mic } from '../ui'
import { today } from '../lib/text'
import { TapText, Say } from './WordSheet'
import { newRun, step, finish, summary, openObjectives, presentCast, grade, retry, stalled, turnsOf } from '../lib/scenario/engine'
import { VoiceTurn } from '../lib/speech/VoiceTurn'
import { pickTargets } from '../lib/scenario/director'
import { newCharacter, recall, remember, meet, ago, forget } from '../lib/scenario/memory'
import { loadScn, scn, saveRun, saveChar, recordEnd, library, findMission, approveDraft, deleteDraft, type ScnData } from '../lib/scenario/store'
import type { MissionDef, MissionRun, Proposal } from '../lib/scenario/types'
import { toEventInput } from '../lib/scenario/evidence'
import { logEvent } from '../lib/events'

const OUT: Record<string, { pt: string; c: string }> = { success: { pt: 'Missão cumprida', c: 'var(--ok)' }, partial: { pt: 'Em parte', c: 'var(--y)' }, fail: { pt: 'Não deu', c: 'var(--red)' } }
const VOICES = ['glassy', 'buttery']
const tagsOf = (m: MissionDef) => [m.genre, m.id]

function useScn(code: string) {
  const [d, setD] = useState<ScnData | null>(scn(code) || null)
  useEffect(() => { let on = true; loadScn(code).then(x => { if (on) setD(x) }); return () => { on = false } }, [code])
  return d
}

/** Contexto dos personagens para o prompt: nome, traços, relação e as lembranças mais relevantes. */
function charCtx(code: string, m: MissionDef, run?: MissionRun): MissionCharCtx[] {
  const d = scn(code), now = Date.now()
  return m.cast.map(c => {
    const s = d?.chars[c.char]
    return { char: c.char, role: c.role, name: run?.names[c.char] || s?.name, traits: s?.traits, rapport: run ? run.rapport[c.char] : s?.rapport, memories: s ? recall(s, now, tagsOf(m), 5).map(x => x.text) : [], lastSeen: s?.lastSeen ? ago(s.lastSeen, now) : undefined }
  })
}

// ---------- lista e briefing ----------
export default function Missions({ initial, embedded }: { initial?: string; embedded?: boolean } = {}) {
  const code = app.global.current, lang = byCode(code), d = L(code), data = useScn(code)
  const [pick, setPick] = useState<string | null>(initial || null)
  const [run, setRun] = useState<MissionRun | null>(null)
  useEffect(() => { if (data?.active && (!initial || data.active.mission === initial)) setRun(data.active) }, [data])
  if (!data) return <Shell embedded={embedded}><p className="text-muted">Abrindo suas missões…</p></Shell>
  if (run) { const m = findMission(code, run.mission); if (m) return <Shell embedded={embedded}><Play key={run.id} m={m} initial={run} onExit={() => { setRun(null); setPick(initial || null) }} /></Shell> }
  const m = pick ? findMission(code, pick) : null
  if (m) return <Shell embedded={embedded}><Brief m={m} onStart={setRun} onBack={initial ? undefined : () => setPick(null)} /></Shell>
  const chars = Object.values(data.chars).sort((a, b) => b.lastSeen - a.lastSeen)
  const lvl = d.prof.level
  return (
    <Shell embedded={embedded}>
      {!embedded && <><h1 className="display text-[clamp(30px,4vw,44px)]">Missões em <span style={{ fontFamily: lang.font }}>{lang.native}</span></h1>
        <p className="text-muted max-w-[62ch] mt-1 mb-6">Situações com um objetivo real. Você fala ou escreve livremente; o app confere o que você conseguiu, guarda o que os personagens lembram de você e, no fim, transforma os tropeços em cards.</p></>}
      <div className="grid grid-cols-[minmax(0,1fr)_320px] max-[900px]:grid-cols-1 gap-8 items-start">
        <div className="grid grid-cols-2 max-[640px]:grid-cols-1 gap-3">
          {library(code).map(x => {
            const st = data.stats.missions[x.id], hard = levelIdx(lvl) < levelIdx(x.minLevel)
            return <button key={x.id} className="panel text-left hover:border-ink transition-colors flex flex-col gap-1.5" onClick={() => setPick(x.id)}>
              <span className="flex items-center gap-2"><b className="flex-1">{x.title}</b>{st?.best && <span className="tag" style={{ background: OUT[st.best].c, color: '#fff' }}>{OUT[st.best].pt}</span>}</span>
              <span className="text-sm text-muted">{x.pt}</span>
              <span className="text-xs text-muted mt-auto">{x.learnerRolePt} · {x.cast.map(c => data.chars[c.char]?.name || c.pt).join(', ')}{st ? ` · jogada ${st.n}×` : ''}{hard ? ` · pensada para ${x.minLevel}+` : ''}</span>
            </button>
          })}
        </div>
        <aside className="flex flex-col gap-4">
          {data.drafts.some(x => x.needsReview) && <Panel title="Missões propostas por agentes">
            <p className="text-sm text-muted mb-2">Passaram no validador do app. Só entram na lista depois que você aprovar.</p>
            <ul className="flex flex-col gap-3">{data.drafts.filter(x => x.needsReview).map(x => <li key={x.id}>
              <b>{x.mission.title}</b><div className="text-sm text-muted">{x.mission.pt}</div>
              <div className="text-xs text-muted">{x.mission.objectives.length} objetivos · {x.mission.phases.length} fases · {x.mission.cast.map(c => c.pt).join(', ')}</div>
              <div className="flex gap-2 mt-1"><button className="btn sm" onClick={() => { approveDraft(code, x.id); bump() }}>Aprovar</button><button className="btn sm ghost" onClick={() => { deleteDraft(code, x.id); bump() }}>Apagar</button></div>
            </li>)}</ul>
          </Panel>}
          <Panel title="Quem você já conhece">
            {chars.length ? <ul className="flex flex-col gap-3">{chars.map(c => {
              return <li key={c.id}><div className="flex items-baseline gap-2"><b style={{ fontFamily: lang.font }}>{c.name}</b><span className="text-xs text-muted">{c.traits}</span></div>
                <div className="text-xs text-muted">{c.met ? `${c.met} encontro${c.met === 1 ? '' : 's'} · ${ago(c.lastSeen, Date.now())}` : 'ainda não conversaram'} · relação {c.rapport > 0 ? '+' : ''}{c.rapport}</div>
                {c.memory.length > 0 && <details className="mt-1"><summary className="text-sm cursor-pointer">O que {c.name} lembra ({c.memory.length})</summary>
                  <ul className="flex flex-col gap-1 mt-1">{[...c.memory].reverse().map(x => <li key={x.t + x.text} className="text-sm flex items-start gap-2"><span className="flex-1">“{x.text}”</span>
                    <button className="text-xs text-muted hover:text-ink underline" onClick={() => { saveChar(code, forget(c, x.t, x.text)); bump() }}>esquecer</button></li>)}</ul></details>}</li>
            })}</ul> : <p className="text-sm text-muted">Os personagens que você encontrar ficam aqui e lembram de você nas próximas missões, neste idioma.</p>}
          </Panel>
        </aside>
      </div>
    </Shell>
  )
}

function Shell({ children, embedded }: { children: React.ReactNode; embedded?: boolean }) {
  return embedded ? <div>{children}</div> : <div className="gut"><div className="wrap pt-7">{children}</div></div>
}

function Brief({ m, onStart, onBack }: { m: MissionDef; onStart: (r: MissionRun) => void; onBack?: () => void }) {
  const code = app.global.current, d = L(code), lv = d.prof.level, data = scn(code)!
  const caps = useCaps(), ask = useAsk()
  const picks = pickTargets(m, lv, d.prof.gaps, data.stats.uses)
  const known = m.cast.filter(c => data.chars[c.char])
  const [short, setShort] = useState(isBeginner(lv))
  async function start() {
    const cs = charCtx(code, m)
    const j = await ask.run<any>(missionOpenPrompt(code, lv, m, cs, picks.map(p => p.target.en)), 'complex')
    if (!j) return
    const now = Date.now()
    m.cast.forEach(c => {
      if (data.chars[c.char]) return
      const name = String(j.names?.[c.char] || '').trim()
      saveChar(code, newCharacter(c.char, code, name || c.pt, String(j.traits?.[c.char] || ''), now))
    })
    const names = Object.fromEntries(m.cast.map(c => [c.char, data.chars[c.char]?.name || j.names?.[c.char] || c.pt]))
    const rapport = Object.fromEntries(m.cast.map(c => [c.char, data.chars[c.char]?.rapport || 0]))
    const r = newRun(m, code, lv, { world: j.world || {}, names, rapport, targets: picks.map(p => p.target.id), scene: j.scene, opening: j.opening, hint: j.hint, promptV: MISSION_PROMPT_V, maxTurns: short ? 8 : undefined, feedback: short ? 'prompt' : 'recast' }, now)
    saveRun(code, r, 0); bump(); onStart(r)
  }
  return <div className="max-w-[720px]">
    {onBack && <button className="btn sm ghost mb-4" onClick={onBack}>← Missões</button>}
    <h2 className="display text-[28px]">{m.title}</h2>
    <p className="mb-4">{m.pt}</p>
    <div className="panel flex flex-col gap-3">
      <div><span className="kicker">Você é</span><div>{m.learnerRolePt}</div></div>
      <div><span className="kicker">Do outro lado</span><div>{m.cast.map(c => <span key={c.char} className="mr-3">{data.chars[c.char]?.name ? <><b>{data.chars[c.char].name}</b> ({c.pt}, já se conhecem)</> : c.pt}</span>)}</div></div>
      <div><span className="kicker">O que você precisa conseguir</span>
        <ol className="pl-5 list-decimal">{m.objectives.map(o => <li key={o.id} className={o.optional ? 'text-muted' : ''}>{o.pt}{o.optional ? ' (extra)' : ''}</li>)}</ol></div>
      <div><span className="kicker">O diretor vai criar chances de usar</span>
        <ul className="pl-0 list-none">{picks.map(p => <li key={p.target.id}><b>{p.target.pt}</b> <span className="text-sm text-muted">· por causa de {p.why}</span></li>)}</ul></div>
      {known.length > 0 && <p className="text-sm text-muted">{known.map(c => data.chars[c.char].name).join(' e ')} lembra{known.length > 1 ? 'm' : ''} de vocês terem se encontrado antes.</p>}
      <p className="text-sm text-muted">Ninguém vai dizer o que perguntar: as informações só aparecem quando você pergunta do jeito certo. Ajuda só depois de tentar: a dica aparece depois da sua primeira fala, e frases prontas depois de duas falas sem avanço.</p>
      <div className="seg flex-wrap" role="group" aria-label="Formato">
        <button aria-pressed={short} className="min-h-9" onClick={() => setShort(true)}>Curta: 8 falas, pistas</button>
        <button aria-pressed={!short} className="min-h-9" onClick={() => setShort(false)}>Completa: até {m.maxTurns} falas, recast</button>
      </div>
      <p className="text-sm text-muted -mt-1">{short ? 'Erros ganham uma pista para você mesmo corrigir, sem a resposta pronta; a correção completa e 2 cards de frase vêm no fim.' : 'Erros são corrigidos na hora de forma implícita, como um nativo faria.'}</p>
    </div>
    <button className="btn y mt-4" disabled={ask.busy || !caps.ai} onClick={start}>{ask.busy ? 'Montando a cena…' : 'Começar a missão'}</button>{ask.node}
    {!caps.ai && <p className="text-sm text-muted mt-2">As missões precisam do Claude: abra a página no claude.ai.</p>}
  </div>
}

// ---------- sessão ----------
function Play({ m, initial, onExit }: { m: MissionDef; initial: MissionRun; onExit: () => void }) {
  const code = app.global.current, lang = byCode(code), lv = L(code).prof.level
  const ask = useAsk()
  const [run, setRun] = useState(initial)
  const [txt, setTxt] = useState('')
  const [voice, setVoice] = useState(true)
  const [showHint, setShowHint] = useState(false)
  const [showOpts, setShowOpts] = useState(false)
  const [handsFree, setHandsFree] = useState(false)
  const [back, setBack] = useState<MissionRun[]>([])
  useSessionHold('missao', true)
  const caps = useCaps()
  const end = useRef<HTMLDivElement>(null)
  const spoke = useRef(false)
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [run.transcript.length])
  useEffect(() => () => { stopSpeaking() }, [])
  const castIdx = (who: string) => Math.max(0, m.cast.findIndex(c => c.char === who))
  const sayLine = (who: string, t: string) => { if (voice && canSpeak()) speak([{ text: t, voice: VOICES[castIdx(who) % 2] }], code) }

  function closeRun(r: MissionRun) {
    const data = scn(code)!, now = Date.now()
    m.cast.forEach(c => { const s = data.chars[c.char]; if (s && r.transcript.some(t => t.who === c.char)) saveChar(code, meet(s, m.id, (r.rapport[c.char] ?? 0) - s.rapport, now)) })
    recordEnd(code, r, now)
  }
  async function send(said?: string) {
    const t = (said ?? txt).trim(); if (!t || ask.busy || run.status !== 'active') return
    stopSpeaking(); spoke.current = true
    const picks = run.targets.map(id => m.targets.find(x => x.id === id)!).filter(Boolean)
    const p = await ask.run<Proposal>(missionTurnPrompt(code, lv, m, run, charCtx(code, m, run), picks, t))
    if (!p) return
    const res = step(m, run, t, p, Date.now(), said != null ? 'speak' : 'write')
    res.events.forEach(e => logEvent(toEventInput(e, run.promptV), code))
    if (res.rejected.length) console.info('[missão] recusado pelo motor', res.rejected)
    const data = scn(code)!
    res.memory.forEach(x => { const s = data.chars[x.char]; if (s) saveChar(code, remember(s, [x], m.id, tagsOf(m), Date.now())) })
    setBack(b => [...b, run].slice(-6)); setTxt(''); setShowHint(false); setShowOpts(false); setRun(res.run); saveRun(code, res.run)
    day().outputs++; saveDay()
    const last = res.run.transcript.at(-1)
    if (last && last.who !== 'eu') sayLine(last.who, last.t)
    if (res.ended) closeRun(res.run)
  }
  function stop() { stopSpeaking(); const r = finish(m, run); r.events.slice(run.events.length).forEach(e => logEvent(toEventInput(e, run.promptV), code)); setRun(r); saveRun(code, r, 0); closeRun(r) }
  /** Caminho de volta: desfaz a última fala (o estado anterior é imutável, então basta restaurá-lo). */
  function undo() { const prev = back.at(-1); if (!prev) return; stopSpeaking(); setBack(b => b.slice(0, -1)); const r = { ...prev, retries: (prev.retries || 0) + 1, updated: Date.now() }; setRun(r); saveRun(code, r, 0) }
  function again() { const r = retry(m, run); setRun(r); saveRun(code, r, 0); setBack([]) }
  const hidden = run.feedback === 'prompt' && run.status === 'active'
  const mineN = run.transcript.filter(t => t.who === 'eu').length
  useEffect(() => { const f = run.transcript[0]; if (!spoke.current && run.turn === 0 && f && f.who !== 'eu') { spoke.current = true; sayLine(f.who, f.t) } }, [])

  const phaseI = m.phases.findIndex(p => p.id === run.phase)
  const open = new Set(openObjectives(m, run).map(o => o.id))
  const here = presentCast(m, run)
  return <div className="grid grid-cols-[minmax(0,1fr)_300px] max-[900px]:grid-cols-1 gap-6 items-start">
    <div className="flex flex-col gap-4 min-w-0">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="display text-[26px]">{m.title}</h2>
        <span className="text-sm text-muted">{run.scene}</span>
      </div>
      <ol className="flex flex-wrap gap-1.5 text-sm" aria-label="Fases">{m.phases.map((p, i) => <li key={p.id} className="chip" style={i === phaseI && run.status === 'active' ? { background: 'var(--ink)', color: 'var(--bg)' } : i < phaseI || run.status !== 'active' ? { opacity: .6 } : undefined}>{i < phaseI ? '✓ ' : ''}{p.pt}</li>)}</ol>
      <div className="flex flex-col gap-3">
        {run.transcript.map((t, i) => t.who !== 'eu'
          ? <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="self-start max-w-[88%] rounded-2xl rounded-bl-sm bg-panel border border-line px-4 py-3">
              <div className="text-xs font-semibold text-muted mb-0.5" style={{ fontFamily: lang.font }}>{run.names[t.who] || t.who}</div>
              <div className="flex items-start gap-2"><TapText text={t.t} className="m-0 text-[18px] flex-1" /><Say text={t.t} /></div>
              {t.pt && <p className="text-sm text-muted mt-1">{t.pt}</p>}
            </motion.div>
          : <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="self-end max-w-[88%] rounded-2xl rounded-br-sm bg-ink text-bg px-4 py-3">
              <p className="font-read text-[17px] m-0" lang={code} dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }}>{t.t}</p>
              {hidden ? t.note && <div className="mt-2 pt-2 border-t border-[color-mix(in_srgb,var(--bg)_25%,transparent)] text-[14px] font-sans"><span className="text-y font-bold text-xs uppercase tracking-wide">Pista</span> {t.note}</div>
                : t.recast && <div className="mt-2 pt-2 border-t border-[color-mix(in_srgb,var(--bg)_25%,transparent)] text-[15px]"><span className="text-y font-bold font-sans text-xs uppercase tracking-wide">Melhor assim</span> <span className="font-read" lang={code} style={{ fontFamily: lang.font }}>{t.recast}</span>{t.note && <div className="text-xs opacity-75 font-sans">{t.note}</div>}</div>}
            </motion.div>)}
        <div ref={end} />
      </div>
      {ask.node}
      {run.status === 'active' ? <div className="panel !p-3">
        {caps.dict && <label className="flex items-center gap-2 text-sm mb-2"><input type="checkbox" checked={handsFree} onChange={e => { setHandsFree(e.target.checked); if (e.target.checked) setVoice(true) }} /> modo voz: um botão para falar, a fala vai sozinha</label>}
        {handsFree && <VoiceTurn code={code} disabled={ask.busy} onSend={t => send(t)} />}
        <textarea className="input" rows={2} lang={code} dir={lang.rtl ? 'rtl' : 'ltr'} value={txt} onChange={e => setTxt(e.target.value)} placeholder={`Fale com ${here.map(c => run.names[c]).join(' e ')}…`} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <Mic value={txt} onText={setTxt} />
          <button className="btn" disabled={!txt.trim() || ask.busy} onClick={() => send()}>{ask.busy ? 'Ouvindo…' : 'Enviar'}</button>
          {run.hint && mineN >= 1 && <button className="btn sm ghost" onClick={() => setShowHint(s => !s)}>{showHint ? run.hint : 'Dica'}</button>}
          {!!run.options?.length && stalled(run) >= 2 && <button className="btn sm ghost" onClick={() => setShowOpts(s => !s)}>{showOpts ? 'Esconder frases' : 'Ver frases possíveis'}</button>}
          {back.length > 0 && <button className="btn sm ghost" disabled={ask.busy} onClick={undo} title="Desfaz sua última fala e a resposta">↶ Voltar uma fala</button>}
          <label className="flex items-center gap-1.5 text-sm text-muted"><input type="checkbox" checked={voice} onChange={e => setVoice(e.target.checked)} /> voz</label>
          <span className="text-xs text-muted num ml-auto">{run.turn}/{turnsOf(m, run)}</span>
          <button className="btn sm ghost" disabled={ask.busy} onClick={stop}>Encerrar</button>
        </div>
        {showOpts && <ul className="mt-2 flex flex-col gap-1">{run.options!.map((o, i) => <li key={i}><button className="text-left font-read hover:underline" lang={code} dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} onClick={() => { setTxt(o); setShowOpts(false) }}>{o}</button></li>)}
          <li className="text-xs text-muted">Escolha uma, adapte e envie. Nem todas são igualmente boas para a missão.</li></ul>}
      </div> : <Debrief m={m} run={run} onSave={r => { setRun(r); saveRun(code, r, 0) }} onExit={onExit} onRetry={run.outcome !== 'success' ? again : undefined} />}
    </div>
    <aside className="flex flex-col gap-4">
      <Panel title="Objetivos">
        <ul className="flex flex-col gap-1.5 text-[15px]">{m.objectives.map(o => {
          const done = run.done[o.id] != null
          return <li key={o.id} className="flex gap-2" style={done ? undefined : open.has(o.id) ? undefined : { opacity: .45 }}>
            <span aria-hidden className="w-4 flex-none">{done ? '✓' : open.has(o.id) ? '○' : '·'}</span>
            <span>{o.pt}{o.optional ? <span className="text-muted"> (extra)</span> : null}</span></li>
        })}</ul>
      </Panel>
      <Panel title="O que você já descobriu">
        {run.revealed.length ? <dl className="flex flex-col gap-1.5">{run.revealed.map(id => { const s = m.slots.find(x => x.id === id)!; return <div key={id}><dt className="text-xs text-muted">{s.pt}</dt><dd className="font-read" lang={code} style={{ fontFamily: lang.font }}>{run.world[id]}</dd></div> })}</dl>
          : <p className="text-sm text-muted">Nada ainda. Pergunte.</p>}
      </Panel>
      {m.vars.length > 0 && <Panel title="Clima">{m.vars.map(v => <div key={v.id} className="text-sm"><div className="flex justify-between"><span>{v.pt}</span><span className="num">{run.vars[v.id]}/{v.max}</span></div><div className="h-1.5 rounded bg-c0 mt-1"><div className="h-1.5 rounded bg-ink" style={{ width: `${100 * (run.vars[v.id] - v.min) / (v.max - v.min)}%` }} /></div></div>)}</Panel>}
    </aside>
  </div>
}

// ---------- debriefing ----------
const DIMS: [keyof ReturnType<typeof grade>, string][] = [['tarefa', 'Tarefa'], ['interacao', 'Interação'], ['precisao', 'Precisão'], ['alvos', 'Construções']]
function Debrief({ m, run, onSave, onExit, onRetry }: { m: MissionDef; run: MissionRun; onSave: (r: MissionRun) => void; onExit: () => void; onRetry?: () => void }) {
  const code = app.global.current, d = L(code), lang = byCode(code)
  const ask = useAsk()
  const [made, setMade] = useState(0)
  const sm = summary(m, run), g = grade(m, run), end = m.endings.find(e => e.id === run.ending), deb = run.debrief
  const mine = run.transcript.filter(t => t.who === 'eu').length
  async function evaluate() {
    const j = await ask.run<any>(missionDebriefPrompt(code, d.prof.level, m, run), 'complex')
    if (!j) return
    const p = d.prof
    ;(j.errors || []).forEach((e: any) => {
      const c = ERROR_CATS.includes(e.cat) ? e.cat : 'Outro'
      p.gaps[c] = (p.gaps[c] || 0) + 1
      const src = String(e.src || '').toLowerCase().slice(0, 3)
      if (c === 'Interferência de outra língua' && src && src !== code) { p.interf = p.interf || {}; p.interf[src] = (p.interf[src] || 0) + 1 }
      p.gapEx.unshift({ cat: c, orig: e.orig, fix: e.fix, date: today() })
    })
    p.gapEx = p.gapEx.slice(0, 50); saveProf(code)
    onSave({ ...run, debrief: j }); bump()
  }
  function toCards() {
    const n = addCards((deb?.cards || []).map((c: any) => ({ lemma: c.lemma, front: c.front, de: c.gloss, pt: c.pt, why: c.why, translit: c.translit })), 'missao', `missão: ${m.title}`, code)
    setMade(n); toast(n ? `${n} card${n > 1 ? 's' : ''} novo${n > 1 ? 's' : ''} da missão.` : 'Esses cards já existiam.')
  }
  return <div className="panel flex flex-col gap-4">
    <div>
      <span className="tag" style={{ background: OUT[run.outcome || 'partial'].c, color: '#fff' }}>{OUT[run.outcome || 'partial'].pt}</span>
      <h3 className="display text-[24px] mt-2">{end?.pt}</h3>
      <p className="text-sm text-muted">{mine} falas suas · {sm.requiredDone} de {sm.required} objetivos principais · {sm.recasts} com correção{run.retries ? ` · ${run.retries} volta${run.retries > 1 ? 's' : ''} atrás` : ''}</p>
    </div>
    <div className="grid grid-cols-4 max-[520px]:grid-cols-2 gap-3" aria-label="Nota por dimensão, calculada pelo app a partir do que foi conferido">
      {DIMS.map(([k, n]) => <div key={k}><div className="display num text-[26px]">{g[k]}</div><div className="text-xs text-muted">{n}</div><div className="h-1 rounded bg-c0 mt-1"><div className="h-1 rounded bg-ink" style={{ width: g[k] + '%' }} /></div></div>)}
    </div>
    {run.feedback === 'prompt' && sm.recasts > 0 && <div><span className="kicker">Suas falas corrigidas</span>
      <ul className="flex flex-col gap-1 mt-1">{run.transcript.filter(t => t.who === 'eu' && t.recast).map((t, i) => <li key={i} className="font-read text-[15px]" lang={code}><span className="text-muted">{t.t}</span> → <b>{t.recast}</b></li>)}</ul></div>}
    <div className="grid grid-cols-2 max-[640px]:grid-cols-1 gap-4">
      <div><span className="kicker">Conseguiu</span>
        <ul className="text-sm flex flex-col gap-1 mt-1">{sm.done.map(o => <li key={o.id}>✓ {o.pt}{o.quote && <div className="font-read text-muted" dir="auto" lang={code} style={{ fontFamily: lang.font }}>“{o.quote}”</div>}</li>)}{!sm.done.length && <li className="text-muted">Nada desta vez.</li>}</ul></div>
      <div><span className="kicker">Faltou</span>
        <ul className="text-sm flex flex-col gap-1 mt-1">{sm.missed.map(o => <li key={o.id} className={o.optional ? 'text-muted' : ''}>○ {o.pt}{o.optional ? ' (extra)' : ''}</li>)}{!sm.missed.length && <li className="text-muted">Nada. Completo.</li>}</ul></div>
    </div>
    <div><span className="kicker">Construções do diretor</span>
      <ul className="text-sm mt-1">{sm.targets.map(t => <li key={t.id}>{t.uses.length ? '✓' : '○'} {t.pt}{t.uses.length ? <span className="font-read text-muted" dir="auto" lang={code}> · “{t.uses[0]}”</span> : <span className="text-muted"> · ainda não apareceu na sua fala</span>}</li>)}</ul></div>
    {!deb ? <div><button className="btn" disabled={ask.busy || !mine} onClick={evaluate}>{ask.busy ? 'Avaliando…' : 'Avaliar a conversa inteira'}</button>{ask.node}
      <p className="text-sm text-muted mt-2">Erros gramaticais e pragmáticos de todas as suas falas; eles entram nas suas lacunas e podem virar cards.</p></div>
      : <div className="flex flex-col gap-4">
        {deb.praise && <p><b>Bom:</b> {deb.praise}</p>}
        {deb.errors?.length > 0 && <div><span className="kicker">Gramática e vocabulário</span>
          <ul className="flex flex-col gap-1.5 mt-1">{deb.errors.map((e: any, i: number) => <li key={i} className="text-[15px]"><span className="font-read" lang={code}><s className="text-red">{e.orig}</s> → <b className="text-ok">{e.fix}</b></span> <span className="text-sm text-muted">· {e.cat}: {e.hint}</span></li>)}</ul></div>}
        {deb.pragmatics?.length > 0 && <div><span className="kicker">Como um nativo diria nessa situação</span>
          <ul className="flex flex-col gap-2 mt-1">{deb.pragmatics.map((e: any, i: number) => <li key={i} className="text-[15px]"><div className="font-read" lang={code}><span className="text-muted">{e.orig}</span> → <b>{e.better}</b> <Say text={e.better} /></div><div className="text-sm text-muted">{e.why}</div></li>)}</ul></div>}
        {deb.lines?.length > 0 && <div><span className="kicker">Versões naturais</span>
          <ul className="flex flex-col gap-1.5 mt-1">{deb.lines.map((e: any, i: number) => <li key={i} className="font-read" lang={code}><TapText as="span" text={e.natural} /> <Say text={e.natural} /></li>)}</ul></div>}
        {deb.focus && <p className="text-sm"><b>Próxima vez:</b> {deb.focus}{deb.cefr ? ` · nível estimado das suas falas: ${deb.cefr}` : ''}</p>}
        {deb.cards?.length > 0 && <div className="flex flex-wrap items-center gap-2">
          <button className="btn y" disabled={made > 0} onClick={toCards}>{made ? `${made} card${made > 1 ? 's' : ''} criado${made > 1 ? 's' : ''}` : `Transformar em ${deb.cards.length} card${deb.cards.length > 1 ? 's' : ''}`}</button>
          <span className="text-sm text-muted">{deb.cards.map((c: any) => c.lemma).join(' · ')}</span></div>}
      </div>}
    <div className="flex flex-wrap gap-2">{onRetry && <button className="btn" onClick={onRetry}>Tentar de novo daqui</button>}<button className="btn ghost" onClick={onExit}>{isBeginner(d.prof.level) ? 'Outra missão' : 'Voltar às missões'}</button></div>
  </div>
}
