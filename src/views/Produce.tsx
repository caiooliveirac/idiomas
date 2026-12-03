import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { app, L, day, saveDay } from '../state'
import { byCode, isBeginner } from '../lib/languages'
import { taskPrompt, rolePrompt } from '../lib/prompts'
import { speak, stopSpeaking, canSpeak } from '../lib/claude'
import { useAsk, useCaps, Panel, Mic } from '../ui'
import { countWords } from '../lib/text'
import RecastBox from './Recast'
import { TapText, Say } from './WordSheet'
import { ROT } from './Today'
import { VoiceTurn } from '../lib/speech/VoiceTurn'
import { logEvent } from '../lib/events'

const KINDS: Record<string, { pt: string; d: string; speech?: boolean }> = {
  escrever: { pt: 'Texto de prova', d: 'exam-style writing task (forum post, email, opinion)' },
  tech: { pt: 'IA e código', d: 'explain a technical decision, a bug or how you use an AI coding assistant to a colleague' },
  livre: { pt: 'Livre', d: 'free writing or speaking about your day or your project' },
  falar: { pt: 'Dar opinião', d: 'speaking task: give and defend an opinion for 1-2 minutes', speech: true },
  consulta: { pt: 'Consulta médica', d: 'doctor-patient conversation: history taking or explaining a diagnosis/treatment', speech: true },
  viagem: { pt: 'Situação de viagem', d: 'solve a practical problem while travelling (hotel, pharmacy, train, restaurant)', speech: true },
  apresentar: { pt: 'Apresentar o projeto', d: 'pitch or present your digital-health startup idea to an investor, doctor or colleague who speaks this language', speech: true },
}
const FMTS: Record<string, { pt: string; d: string }> = {
  tarefa: { pt: 'Tarefa com recast', d: 'Você produz um texto ou fala inteira e recebe a correção mínima, a versão nativa e os erros categorizados.' },
  conversa: { pt: 'Conversa com papel', d: 'O Claude faz o outro lado (paciente, recepcionista, investidor), responde em voz e corrige sua última fala de forma implícita, como um nativo faria.' },
  fluencia: { pt: 'Fluência 4/3/2', d: 'Você fala o mesmo conteúdo três vezes com cada vez menos tempo. Repetir sob pressão de tempo aumenta a fluência sem perder precisão (Nation, 1989).' },
}
interface Task { title: string; task: string; points?: string[]; size?: string; phrases?: { t: string; pt: string }[] }

// ---------- Conversa com papel ----------
type Turn = { who: 'eu' | 'ele'; t: string; pt?: string; recast?: string; note?: string }
function Conversation({ kind }: { kind: string }) {
  const code = app.global.current, lang = byCode(code), lv = L(code).prof.level
  const caps = useCaps(), ask = useAsk()
  const [sc, setSc] = useState<any>(null)
  const [turns, setTurns] = useState<Turn[]>([])
  const [hint, setHint] = useState('')
  const [showHint, setShowHint] = useState(false)
  const [txt, setTxt] = useState('')
  const [voice, setVoice] = useState(true)
  const [done, setDone] = useState(false)
  const [review, setReview] = useState(false)
  const [handsFree, setHandsFree] = useState(false) // W11: modo conversa por voz
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [turns.length])
  useEffect(() => () => { stopSpeaking() }, [])
  async function step(hist: Turn[]) {
    const j = await ask.run<any>(rolePrompt(code, lv, KINDS[kind].d, hist.map(h => ({ who: h.who, t: h.t }))))
    if (!j?.reply) return
    if (j.scenario) setSc(j.scenario)
    const h = [...hist]
    const last = h[h.length - 1]
    if (last?.who === 'eu' && j.recast && j.recast.trim() !== last.t.trim()) h[h.length - 1] = { ...last, recast: j.recast, note: j.note }
    h.push({ who: 'ele', t: j.reply, pt: j.reply_pt })
    setTurns(h); setHint(j.hint || ''); setShowHint(false); if (j.done) setDone(true)
    if (voice && canSpeak()) speak([{ text: j.reply, voice: 'glassy' }], code)
  }
  function send(spoken?: string) {
    const t = (spoken ?? txt).trim(); if (!t || ask.busy) return
    setTxt(''); stopSpeaking()
    const h: Turn[] = [...turns, { who: 'eu', t }]
    setTurns(h); day().outputs++; saveDay(); step(h)
    logEvent({ kind: 'roleplay_turn', modality: 'write', result: 'done', n: t.split(/\s+/).length, src: 'falar', meta: { turn: h.filter(x => x.who === 'eu').length } }, code)
  }
  const mine = turns.filter(t => t.who === 'eu')
  if (!turns.length) return <div className="panel">
    <p className="mb-3">{FMTS.conversa.d}</p>
    <label className="flex items-center gap-2 text-sm mb-3"><input type="checkbox" checked={voice} onChange={e => setVoice(e.target.checked)} /> o Claude responde em voz alta</label>
    {caps.dict && <label className="flex items-center gap-2 text-sm mb-3"><input type="checkbox" checked={handsFree} onChange={e => { setHandsFree(e.target.checked); if (e.target.checked) setVoice(true) }} /> modo voz: um botão para falar, a fala vai sozinha</label>}
    <button className="btn y" disabled={ask.busy || !caps.ai} onClick={() => step([])}>{ask.busy ? 'Montando a cena…' : 'Começar a conversa'}</button>{ask.node}
  </div>
  return <div className="flex flex-col gap-4">
    {sc && <div className="panel !py-3 text-sm"><b>{sc.title}</b><div>Você: {sc.you} · Do outro lado: {sc.partner}</div><div className="text-muted">Objetivo: {sc.goal}</div></div>}
    <div className="flex flex-col gap-3">
      {turns.map((t, i) => t.who === 'ele'
        ? <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="self-start max-w-[88%] rounded-2xl rounded-bl-sm bg-panel border border-line px-4 py-3">
            <div className="flex items-start gap-2"><TapText text={t.t} className="m-0 text-[18px] flex-1" /><Say text={t.t} /></div>
            {t.pt && <p className="text-sm text-muted mt-1">{t.pt}</p>}
          </motion.div>
        : <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="self-end max-w-[88%] rounded-2xl rounded-br-sm bg-ink text-bg px-4 py-3">
            <p className="font-read text-[17px] m-0" lang={code} style={{ fontFamily: lang.font }}>{t.t}</p>
            {t.recast && <div className="mt-2 pt-2 border-t border-[color-mix(in_srgb,var(--bg)_25%,transparent)] text-[15px]"><span className="text-y font-bold font-sans text-xs uppercase tracking-wide">Melhor assim</span> <span className="font-read" style={{ fontFamily: lang.font }}>{t.recast}</span>{t.note && <div className="text-xs opacity-75 font-sans">{t.note}</div>}</div>}
          </motion.div>)}
      <div ref={end} />
    </div>
    {ask.node}
    {!done && handsFree && caps.dict ? <div className="panel !p-3">
      <VoiceTurn code={code} disabled={ask.busy} onSend={t => send(t)} />
      <div className="flex flex-wrap items-center gap-2 mt-1">
        {hint && <button className="btn sm ghost" onClick={() => setShowHint(s => !s)}>{showHint ? hint : 'Dica'}</button>}
        <button className="btn sm ghost" onClick={() => setHandsFree(false)}>Escrever</button>
        <button className="btn sm ghost ml-auto" disabled={!mine.length} onClick={() => { setDone(true); stopSpeaking() }}>Encerrar</button>
      </div>
    </div> : !done ? <div className="panel !p-3">
      <textarea className="input" rows={2} lang={code} dir={lang.rtl ? 'rtl' : 'ltr'} value={txt} onChange={e => setTxt(e.target.value)} placeholder="Responda falando ou escrevendo…" onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
      <div className="flex flex-wrap items-center gap-2 mt-2">
        <Mic value={txt} onText={setTxt} />
        <button className="btn" disabled={!txt.trim() || ask.busy} onClick={() => send()}>{ask.busy ? 'Ouvindo…' : 'Enviar'}</button>
        {hint && <button className="btn sm ghost" onClick={() => setShowHint(s => !s)}>{showHint ? hint : 'Dica'}</button>}
        <button className="btn sm ghost ml-auto" disabled={!mine.length} onClick={() => { setDone(true); stopSpeaking() }}>Encerrar</button>
      </div>
    </div> : <div className="panel">
      <h3 className="font-bold">Conversa encerrada: {mine.length} falas suas, {mine.filter(t => t.recast).length} corrigidas no caminho.</h3>
      <p className="text-sm text-muted mb-3">Agora um recast completo de tudo o que você disse: os erros entram em Lacunas e podem virar cards.</p>
      {!review ? <button className="btn" onClick={() => setReview(true)}>Corrigir tudo</button>
        : <RecastBox ctx={`Role-play (${sc?.title || KINDS[kind].pt}). Learner turns from a spoken conversation; partner said: ${turns.filter(t => t.who === 'ele').map(t => t.t).join(' / ').slice(0, 1500)}`} speech initial={mine.map(t => t.t).join('\n')} />}
      <button className="btn ghost mt-3" onClick={() => { setTurns([]); setSc(null); setDone(false); setReview(false) }}>Nova conversa</button>
    </div>}
  </div>
}

// ---------- Fluência 4/3/2 ----------
function Fluency({ topic }: { topic: string }) {
  const caps = useCaps(), code = app.global.current, lv = L(code).prof.level
  const secs = isBeginner(lv) ? [90, 60, 45] : [120, 90, 60]
  const [round, setRound] = useState(0)
  const [left, setLeft] = useState(0)
  const [live, setLive] = useState('')
  const [outs, setOuts] = useState<{ t: string; s: number }[]>([])
  const acc = useRef(''), t0 = useRef(0), timer = useRef<any>(null)
  const running = left > 0
  function finish() {
    clearInterval(timer.current); setLeft(0)
    const used = Math.max(1, Math.round((Date.now() - t0.current) / 1000))
    const d = caps.dict; if (d?.active?.()) d.stop().catch(() => {})
    setTimeout(() => { setOuts(o => [...o, { t: acc.current.trim(), s: used }]); setRound(r => r + 1); day().outputs++; saveDay(); logEvent({ kind: 'output_recast', modality: 'speak', result: 'done', n: used, src: 'falar', meta: { mode: 'fluencia', round, words: acc.current.trim().split(/\s+/).filter(Boolean).length } }, code) }, d ? 700 : 0)
  }
  function start() {
    acc.current = ''; setLive(''); t0.current = Date.now(); setLeft(secs[round])
    const d = caps.dict
    if (d) {
      d.start({ language: code }).catch(() => {})
      const u1 = d.onPartial(({ text }: any) => setLive((acc.current + ' ' + text).trim()))
      const u2 = d.onFinal(({ text }: any) => { acc.current = (acc.current + ' ' + text).trim(); setLive(acc.current) })
      const u3 = d.onState(({ state }: any) => { if (state === 'idle') { u1?.(); u2?.(); u3?.() } })
    }
    clearInterval(timer.current)
    timer.current = setInterval(() => setLeft(l => { if (l <= 1) { finish(); return 0 } return l - 1 }), 1000)
  }
  useEffect(() => () => clearInterval(timer.current), [])
  const wpm = (o: { t: string; s: number }) => Math.round(countWords(o.t, code) / (o.s / 60))
  return <div className="panel">
    <p className="mb-2">{FMTS.fluencia.d}</p>
    <p className="text-sm mb-3"><b>Tema:</b> {topic}</p>
    <div className="flex gap-2 mb-4">{secs.map((s, i) => <div key={i} className={'flex-1 rounded-lg border p-2 text-center transition-colors ' + (i === round && round < 3 ? 'border-ink bg-raise shadow-[var(--shadow)]' : 'border-line')}>
      <div className="text-xs text-muted">Rodada {i + 1}</div><div className="display num text-[22px]">{i === round && running ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`}</div>
      {outs[i] && <div className="text-xs">{caps.dict ? `${countWords(outs[i].t, code)} palavras · ${wpm(outs[i])}/min` : 'feito'}</div>}
    </div>)}</div>
    {round < 3 ? <div className="flex flex-wrap gap-2 items-center">
      {!running ? <button className="btn y" onClick={start}>{round === 0 ? 'Começar a falar' : `Rodada ${round + 1}: o mesmo, mais rápido`}</button> : <button className="btn" style={{ background: 'var(--red)', borderColor: 'var(--red)', color: '#fff' }} onClick={finish}>■ Terminei</button>}
      {!caps.dict && <span className="text-sm text-muted">Sem microfone aqui: fale em voz alta, o cronômetro guia as rodadas.</span>}
    </div> : <div>
      <p className="font-bold">{caps.dict && outs.length === 3 ? `Velocidade: ${outs.map(wpm).join(' → ')} palavras por minuto.` : 'Três rodadas feitas.'}</p>
      <p className="text-sm text-muted mb-3">O normal é a velocidade subir e as hesitações caírem a cada rodada. Agora corrija a última versão, que é a mais fluente.</p>
      {outs[2]?.t ? <RecastBox ctx={`4/3/2 fluency task, third and shortest round. Topic: ${topic}`} speech initial={outs[2].t} /> : null}
      <button className="btn ghost mt-3" onClick={() => { setOuts([]); setRound(0) }}>Recomeçar</button>
    </div>}
    {running && live && <p className="font-read text-muted mt-3" lang={code}>{live}</p>}
  </div>
}

export default function Produce() {
  const code = app.global.current, d = L(code), lang = byCode(code)
  const caps = useCaps(), ask = useAsk()
  const r = ROT[new Date().getDay()]
  const [kind, setKind] = useState(r.o === 'falar' ? 'falar' : r.o === 'escrever' ? 'escrever' : 'livre')
  const [fmt, setFmt] = useState('tarefa')
  const [task, setTask] = useState<Task | null>(null)
  const k = KINDS[kind]
  const f = k.speech ? fmt : 'tarefa'
  const gaps = Object.entries(d.prof.gaps).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const chips = (speech: boolean) => Object.entries(KINDS).filter(([, v]) => !!v.speech === speech).map(([key, v]) => <button key={key} className={'chip ' + (key === kind ? 'on' : '')} onClick={() => { setKind(key); setTask(null) }}>{v.pt}</button>)
  const taskBox = <div className="panel">
    {task ? <>
      <div className="flex items-start gap-2"><h3 className="font-bold flex-1">{task.title}</h3><Say text={task.task} label="▶ Ouvir a tarefa" /></div>
      <TapText text={task.task} />
      {task.points?.length ? <ul className="pl-5 list-disc my-2">{task.points.map((p, i) => <li key={i}><TapText as="span" text={p} /></li>)}</ul> : null}
      <p className="text-sm text-muted">{task.size}</p>
    </> : <>
      <p className="mb-3">{k.pt}. {f === 'fluencia' ? 'Crie uma tarefa para ter um tema, ou fale sobre o tema livre.' : k.speech ? 'Toque em Falar e responda em voz alta; o texto aparece sozinho.' : 'Escreva e receba um recast.'}</p>
      <button className="btn sm" disabled={ask.busy || !caps.ai} onClick={async () => { const j = await ask.run<Task>(taskPrompt(code, d.prof.level, k.speech ? 'falar' : 'escrever') + `\nTask type: ${k.d}`); if (j) setTask(j) }}>{ask.busy ? 'Criando…' : 'Criar tarefa'}</button>
      {ask.node}
    </>}
  </div>
  return (
    <div className="gut"><div className="wrap pt-7 grid grid-cols-[minmax(0,1fr)_340px] max-[900px]:grid-cols-1 gap-8 items-start">
      <div>
        <h1 className="display text-[clamp(30px,4vw,44px)]">{k.speech ? 'Falar' : 'Escrever'} em <span style={{ fontFamily: lang.font }}>{lang.native}</span></h1>
        <div className="my-4 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5"><span className="text-sm text-muted w-16">Escrever</span>{chips(false)}</div>
          <div className="flex flex-wrap items-center gap-1.5"><span className="text-sm text-muted w-16">Falar</span>{chips(true)}</div>
        </div>
        {k.speech && <div className="mb-4">
          <div className="seg flex-wrap" role="group">{Object.entries(FMTS).map(([key, v]) => <button key={key} aria-pressed={fmt === key} className="min-h-9" onClick={() => { stopSpeaking(); setFmt(key) }}>{v.pt}</button>)}</div>
          <p className="text-sm text-muted mt-2">{FMTS[fmt].d}</p>
        </div>}
        {f === 'conversa' ? <Conversation key={kind} kind={kind} /> : <>
          {taskBox}
          <div className="mt-4">{f === 'fluencia' ? <Fluency key={kind + (task?.title || '')} topic={task ? `${task.title}: ${task.task}` : k.d} /> : <RecastBox key={kind + (task?.title || '')} ctx={task ? `${task.title}: ${task.task}` : k.d} speech={k.speech} />}</div>
        </>}
      </div>
      <aside className="flex flex-col gap-4">
        <Panel title="Frases úteis">
          {task?.phrases?.length ? <ul className="pl-0 list-none">{task.phrases.map((p, i) => <li key={i} className="mb-2 flex items-start gap-1.5"><Say text={p.t} className="text-muted text-sm mt-0.5" /><div><TapText as="span" text={p.t} /> <span className="text-sm text-muted">{p.pt}</span></div></li>)}</ul>
            : <p className="text-sm text-muted">Aparecem aqui junto com a tarefa. Toque para ouvir ou entender.</p>}
        </Panel>
        <Panel title="Seus erros mais comuns">
          {gaps.length ? <div className="flex flex-wrap gap-1.5">{gaps.map(([g, n]) => <span key={g} className="chip">{g} · {n}</span>)}</div> : <p className="text-sm text-muted">Ainda sem dados. Cada recast alimenta esta lista.</p>}
          {d.prof.gapEx.length > 0 && <div className="mt-3 flex flex-col gap-1.5">{d.prof.gapEx.slice(0, 4).map((e, i) => <div key={i} className="text-sm font-read"><s className="text-red">{e.orig}</s> → <b className="text-ok">{e.fix}</b></div>)}</div>}
        </Panel>
      </aside>
    </div></div>
  )
}
