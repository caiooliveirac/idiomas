import { useState } from 'react'
import { app, L } from '../state'
import { byCode } from '../lib/languages'
import { taskPrompt } from '../lib/prompts'
import { useAsk, useCaps, Panel } from '../ui'
import RecastBox from './Recast'
import { ROT } from './Today'

const KINDS: Record<string, { pt: string; d: string; speech?: boolean }> = {
  escrever: { pt: 'Texto de prova', d: 'exam-style writing task (forum post, email, opinion)' },
  falar: { pt: 'Falar: dar opinião', d: 'speaking task: give and defend an opinion for 1-2 minutes', speech: true },
  consulta: { pt: 'Consulta médica', d: 'doctor-patient conversation: history taking or explaining a diagnosis/treatment', speech: true },
  tech: { pt: 'IA e código', d: 'explain a technical decision, a bug or how you use an AI coding assistant to a colleague' },
  viagem: { pt: 'Situação de viagem', d: 'solve a practical problem while travelling (hotel, pharmacy, train, restaurant)', speech: true },
  livre: { pt: 'Livre', d: 'free writing or speaking about your day or your project' },
}
interface Task { title: string; task: string; points?: string[]; size?: string; phrases?: { t: string; pt: string }[] }

export default function Produce() {
  const code = app.global.current, d = L(code), lang = byCode(code)
  const caps = useCaps(), ask = useAsk()
  const r = ROT[new Date().getDay()]
  const [kind, setKind] = useState(r.o === 'falar' ? 'falar' : r.o === 'escrever' ? 'escrever' : 'livre')
  const [task, setTask] = useState<Task | null>(null)
  const k = KINDS[kind]
  const gaps = Object.entries(d.prof.gaps).sort((a, b) => b[1] - a[1]).slice(0, 5)
  return (
    <div className="gut"><div className="wrap pt-7 grid grid-cols-[minmax(0,1fr)_340px] max-[900px]:grid-cols-1 gap-8 items-start">
      <div>
        <h1 className="display text-[clamp(30px,4vw,44px)]">{k.speech ? 'Falar' : 'Escrever'} em <span style={{ fontFamily: lang.font }}>{lang.native}</span></h1>
        <div className="flex flex-wrap gap-1.5 my-4">{Object.entries(KINDS).map(([key, v]) => <button key={key} className={'chip ' + (key === kind ? 'mark' : '')} onClick={() => { setKind(key); setTask(null) }}>{v.pt}</button>)}</div>
        <div className="panel">
          {task ? <>
            <h3 className="font-bold">{task.title}</h3>
            <p className="font-read" style={{ fontFamily: lang.font }}>{task.task}</p>
            {task.points?.length ? <ul className="pl-5 list-disc my-2">{task.points.map((p, i) => <li key={i}>{p}</li>)}</ul> : null}
            <p className="text-sm text-muted">{task.size}</p>
          </> : <>
            <p className="mb-3">{k.pt}. {k.speech ? 'Toque em Falar e responda em voz alta; o texto aparece sozinho.' : 'Escreva e receba um recast.'}</p>
            <button className="btn sm" disabled={ask.busy || !caps.ai} onClick={async () => { const j = await ask.run<Task>(taskPrompt(code, d.prof.level, kind === 'falar' || k.speech ? 'falar' : 'escrever') + `\nTask type: ${k.d}`); if (j) setTask(j) }}>{ask.busy ? 'Criando…' : 'Criar tarefa'}</button>
            {ask.node}
          </>}
        </div>
        <div className="mt-4"><RecastBox key={kind + (task?.title || '')} ctx={task ? `${task.title}: ${task.task}` : k.d} speech={k.speech} /></div>
      </div>
      <aside className="flex flex-col gap-4">
        <Panel title="Frases úteis">
          {task?.phrases?.length ? <ul className="pl-4 list-disc">{task.phrases.map((p, i) => <li key={i} className="mb-1"><span className="font-read" style={{ fontFamily: lang.font }}>{p.t}</span> <span className="text-sm text-muted">{p.pt}</span></li>)}</ul>
            : <p className="text-sm text-muted">Aparecem aqui junto com a tarefa.</p>}
        </Panel>
        <Panel title="Seus erros mais comuns">
          {gaps.length ? <div className="flex flex-wrap gap-1.5">{gaps.map(([g, n]) => <span key={g} className="chip">{g} · {n}</span>)}</div> : <p className="text-sm text-muted">Ainda sem dados. Cada recast alimenta esta lista.</p>}
        </Panel>
      </aside>
    </div></div>
  )
}
