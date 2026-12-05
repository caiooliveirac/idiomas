import { useEffect, useRef, useState } from 'react'
import { useSessionHold } from '../lib/sessionGuard'
import { app, L, day, saveDay } from '../state'
import { byCode, isBeginner } from '../lib/languages'
import { taskPrompt } from '../lib/prompts'
import Missions from './Missions'
import { stopSpeaking } from '../lib/claude'
import { useAsk, useCaps, Panel } from '../ui'
import { countWords } from '../lib/text'
import RecastBox from './Recast'
import { TapText, Say } from './WordSheet'
import { ROT } from './Today'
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
  conversa: { pt: 'Conversa com papel', d: 'Vira uma missão: o Claude faz o outro lado (paciente, atendente, investidora), com objetivos que o app confere, personagens que lembram de você e avaliação no fim. Todas as missões estão na aba Missões.' },
  fluencia: { pt: 'Fluência 4/3/2', d: 'Você fala o mesmo conteúdo três vezes com cada vez menos tempo. Repetir sob pressão de tempo aumenta a fluência sem perder precisão (Nation, 1989).' },
}
interface Task { title: string; task: string; points?: string[]; size?: string; phrases?: { t: string; pt: string }[] }

// ---------- Conversa com papel ----------
// Migrada para o motor de missões (W06): o mesmo pedido vira uma missão com objetivos verificáveis,
// personagens que lembram de você e debriefing. As outras situações ficam na aba Missões.
const ROLE_MISSION: Record<string, string> = { consulta: 'consulta', viagem: 'aeroporto', apresentar: 'pitch', falar: 'congresso' }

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
  useSessionHold('fluencia', running)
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
        {f === 'conversa' ? <Missions key={kind} initial={ROLE_MISSION[kind] || 'consulta'} embedded /> : <>
          {taskBox}
          <div className="mt-4">{f === 'fluencia' ? <Fluency key={kind + (task?.title || '')} topic={task ? `${task.title}: ${task.task}` : k.d} /> : <RecastBox key={kind + (task?.title || '')} ctx={task ? `${task.title}: ${task.task}` : k.d} speech={k.speech} draftKey={'produzir-' + kind} />}</div>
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
