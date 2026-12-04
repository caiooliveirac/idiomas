import { useEffect, useRef, useState } from 'react'
import { app, L, saveProf, streak, bump } from '../state'
import { byCode } from '../lib/languages'
import { analysisPrompt } from '../lib/prompts'
import { today } from '../lib/text'
import { useAsk, useCaps, Panel, Stat } from '../ui'
import { VocabBars, vocabNote } from './Train'
import { go } from '../state'
import { langName, bridges } from '../lib/polyglot'
import MasteryPanel from './Mastery'
import { MARKS, totalH, markOf, goalMin, goalCheck } from '../lib/input'
import { AgendaPanel } from './Agenda'
import { applyAgenda } from '../lib/schedule/live'
import EventLogPanel from './EventLog'
import ExportData from './ExportData'
import SyncPanel from './SyncPanel'
import ReminderPanel from './ReminderPanel'
import VoicePicker from './VoicePicker'
import { Competence } from './Lab'

function CoverageChart({ pts }: { pts: { title: string; date: string; coverage: number }[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(500)
  useEffect(() => { const el = ref.current!; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); return () => ro.disconnect() }, [])
  const H = 240, m = { l: 44, r: 14, t: 14, b: 26 }
  if (!pts.length) return <div ref={ref} className="h-[240px] grid place-items-center text-muted font-read italic border-y border-line">Leia o primeiro texto para começar a curva.</div>
  const lo = Math.min(0.9, ...pts.map(p => p.coverage)) - 0.005
  const x = (i: number) => m.l + (pts.length === 1 ? (W - m.l - m.r) / 2 : i * (W - m.l - m.r) / (pts.length - 1))
  const y = (v: number) => m.t + (1 - (v - lo) / (1 - lo)) * (H - m.t - m.b)
  const ticks = [...new Set([+(lo + 0.005).toFixed(2), 0.95, 0.98, 1])].filter(v => v >= lo)
  return (
    <div ref={ref} className="fig relative h-[240px]">
      <svg width={W} height={H} className="absolute inset-0">
        {ticks.map(v => <g key={v}><line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke={v === 0.98 ? 'var(--red)' : 'var(--line)'} strokeWidth={v === 0.98 ? 2 : 1} /><text x={m.l - 6} y={y(v) + 4} textAnchor="end">{Math.round(v * 100)}%</text></g>)}
        <polyline fill="none" stroke="var(--ink)" strokeWidth={2.5} points={pts.map((p, i) => `${x(i)},${y(p.coverage)}`).join(' ')} />
        {pts.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.coverage)} r={4.5} fill={p.coverage >= 0.98 ? 'var(--ok)' : p.coverage < 0.95 ? 'var(--red)' : 'var(--ink)'}><title>{p.title} · {(p.coverage * 100).toFixed(1)}%</title></circle>)}
        <text x={m.l} y={H - 6}>{pts[0].date}</text><text x={W - m.r} y={H - 6} textAnchor="end">{pts[pts.length - 1].date}</text>
      </svg>
    </div>
  )
}

function InputHours({ code }: { code: string }) {
  const d = L(code), h = totalH(d), mk = markOf(h), g = goalMin(d), gc = goalCheck(d)
  const setGoal = (n: number) => { d.prof.inputGoal = Math.max(5, Math.min(240, n)); saveProf(code); bump() }
  return (
    <Panel title="Horas de input">
      <div className="flex flex-wrap items-baseline gap-3 mb-3"><span className="display num text-[40px]">{h < 10 ? h.toFixed(1).replace('.', ',') : Math.round(h)} h</span><span className="text-sm text-muted">de escuta e leitura compreensível em {byCode(code).pt.toLowerCase()}</span></div>
      <ol className="list-none m-0 p-0 flex flex-col">{MARKS.map((m, i) => {
        const done = i < mk.done, now = i === mk.done
        return <li key={m.h} className={'grid grid-cols-[4.5em_minmax(0,1fr)] gap-3 py-1.5 border-b border-line text-sm ' + (done ? '' : now ? '' : 'text-muted')}>
          <span className="num font-semibold" style={done ? { color: 'var(--ok)' } : undefined}>{done ? '✓ ' : ''}{m.h} h</span>
          <span><b className={now ? 'font-semibold' : 'font-normal'}>{m.t}</b>{now && <span className="text-muted"> · faltam {Math.ceil(m.h - h)} h</span>}<br /><span className="text-muted text-[13px]">{m.p}</span></span>
        </li>
      })}</ol>
      <div className="flex flex-wrap items-end gap-3 mt-4">
        <label className="field w-36">Meta diária (min)<input className="input" type="number" min={5} max={240} step={5} value={g} onChange={e => setGoal(+e.target.value || 30)} /></label>
        <label className="field w-40">Horas antes do app<input className="input" type="number" min={0} max={20000} step={10} value={d.prof.inputBase || 0} onChange={e => { d.prof.inputBase = Math.max(0, +e.target.value || 0); saveProf(code); bump() }} /></label>
        {gc.suggest && <button className="btn sm ghost" onClick={() => setGoal(gc.suggest!)}>{gc.suggest > g ? 'Subir' : 'Baixar'} para {gc.suggest} min</button>}
      </div>
      <p className="text-sm text-muted mt-2">Meta cumprida em {gc.hit} dos últimos 7 dias. O ideal é acertar quase sempre (6 de 7): meta fácil de cumprir todo dia vence meta heroica que quebra a sequência. Os marcos são ordens de grandeza para quem aprende por input, não promessas.</p>
    </Panel>
  )
}

export default function Progress() {
  const code = app.global.current, d = L(code), lang = byCode(code), p = d.prof
  const caps = useCaps(), ask = useAsk()
  const days = Object.values(d.days)
  const last30 = days.filter(x => Date.now() - new Date(x.id).getTime() < 30 * 864e5)
  const rev = last30.reduce((s, x) => s + x.reviews, 0), ag = last30.reduce((s, x) => s + x.again, 0)
  const words = days.reduce((s, x) => s + (x.words || 0), 0)
  const listenMin = d.listen.reduce((s, x) => s + x.minutes, 0)
  const T = d.texts, avg = T.slice(-5).reduce((s, t) => s + t.coverage, 0) / Math.max(1, T.slice(-5).length)
  const G = Object.entries(p.gaps).sort((a, b) => b[1] - a[1]), mx = G[0]?.[1] || 1
  const summary = () => ({
    idioma: code, nivel: p.level, minutos_dia: p.minutes, sequencia: streak(),
    cards: { total: d.cards.length, firmes: d.cards.filter(c => (c.S || 0) >= 21).length, lapsos: d.cards.reduce((s, c) => s + (c.lapses || 0), 0) },
    textos: T.slice(-10).map(t => ({ data: t.date, tema: t.theme, cobertura: t.coverage, palavras: t.words, desconhecidas: t.unknown.slice(0, 15) })),
    escuta: d.listen.slice(-10).map(x => ({ data: x.date, tipo: x.kind, min: x.minutes, acerto: x.score })),
    lacunas: p.gaps, interferencia: p.interf || {}, vocabulario_estimado: p.vocabTests?.at(-1)?.est ?? null, ditados_e_shadowing: days.reduce((s, x) => s + (x.drills || 0), 0), exemplos_erros: p.gapEx.slice(0, 12), palavras_reconhecidas: d.lex.size, horas_input: +totalH(d).toFixed(1), meta_input_min: goalMin(d), frases_mineradas_estudio: d.cards.filter(c => c.domain === 'estudio').length,
    dias: days.sort((a, b) => (a.id < b.id ? -1 : 1)).slice(-30).map(x => ({ d: x.id, rev: x.reviews, erro: x.again, novas: x.newCards, leituras: x.readings, palavras: x.words, escuta_min: Math.round(x.listenSec / 60), output: x.outputs, min_por_aba: Object.fromEntries(Object.entries(x.sec).map(([k, v]) => [k, Math.round(v / 60)])) })),
  })
  const set = (k: 'minutes' | 'newPerDay' | 'examDate' | 'retention', v: any) => { (p as any)[k] = v; saveProf(code); if (k === 'examDate') applyAgenda(); bump() }
  const left = p.examDate ? Math.ceil((new Date(p.examDate).getTime() - Date.now()) / 864e5) : null

  return (
    <div className="gut"><div className="wrap pt-7">
      <h1 className="display text-[clamp(30px,4.2vw,48px)]">{T.length ? `${lang.pt}: cobertura média de ${(avg * 100).toFixed(1).replace('.', ',')}%, meta 98%.` : `Progresso em ${lang.pt.toLowerCase()}`}</h1>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(8em,1fr))] gap-4 my-7">
        <Stat n={streak()} label="dias seguidos" /><Stat n={T.length} label="textos lidos" /><Stat n={words.toLocaleString('pt-BR')} label="palavras lidas" />
        <Stat n={Math.round(listenMin)} label="min de escuta" /><Stat n={`${d.cards.filter(c => (c.S || 0) >= 21).length}/${d.cards.length}`} label="cards firmes (≥21 d)" />
        <Stat n={rev ? Math.round(100 * (1 - ag / rev)) + '%' : '–'} label="acertos em 30 dias" />
      </div>
      <div className="grid grid-cols-2 max-[800px]:grid-cols-1 gap-6">
        <Panel title="Cobertura por texto"><CoverageChart pts={T} /><p className="text-sm text-muted mt-2">Linha vermelha: 98% de palavras conhecidas, o limiar da leitura confortável (Hu e Nation, 2000).</p></Panel>
        <Panel title="Vocabulário estimado">{p.vocabTests?.length ? <>
          <div className="flex flex-wrap items-baseline gap-3 mb-3"><span className="display num text-[40px]">≈ {p.vocabTests.at(-1)!.est.toLocaleString('pt-BR')}</span><span className="text-sm text-muted">das 5.000 mais frequentes{p.vocabTests.length > 1 ? ` · antes ${p.vocabTests.at(-2)!.est.toLocaleString('pt-BR')} (${p.vocabTests.at(-2)!.date})` : ''}</span></div>
          <VocabBars t={p.vocabTests.at(-1)!} /><p className="text-sm text-muted mt-3">{vocabNote(p.vocabTests.at(-1)!.est)}</p></>
          : <><p className="text-muted">Ainda sem medida. O teste leva 3 minutos e mostra quanto falta para assistir sem legenda.</p><button className="btn sm mt-3" onClick={() => go('treinar')}>Fazer o teste</button></>}
        </Panel>
        <InputHours code={code} />
        <EventLogPanel code={code} />
        <Competence code={code} />
        <Panel title="Lacunas: onde estão os erros">
          {G.length ? <>
            <div className="flex flex-col gap-2">{G.map(([k, v]) => <div key={k} className="grid grid-cols-[10em_minmax(0,1fr)_2.5em] max-[600px]:grid-cols-[7.5em_minmax(0,1fr)_2em] gap-2.5 items-center text-sm"><span>{k}</span><span className="h-3.5 bg-c0 rounded overflow-hidden"><b className="block h-full bg-red" style={{ width: `${v / mx * 100}%` }} /></span><span className="num text-right">{v}</span></div>)}</div>
            <h3 className="font-bold mt-5 mb-1">Últimos exemplos</h3>
            {p.gapEx.slice(0, 6).map((e, i) => <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2 border-b border-line"><div className="font-read" style={{ fontFamily: lang.font }}><s className="text-red">{e.orig}</s> → <b className="text-ok">{e.fix}</b></div><span className="tag self-start">{e.cat}</span></div>)}
          </> : <p className="text-muted">Nenhum erro registrado ainda. Faça um recast em Falar e escrever ou nas perguntas da leitura.</p>}
        </Panel>
        <Panel title="Interferência entre idiomas">
          {Object.keys(p.interf || {}).length ? <>
            <p className="text-sm text-muted mb-3">Erros em {lang.pt.toLowerCase()} que vieram de outro idioma. Quanto mais parecidas as línguas, mais elas competem na hora de lembrar a palavra.</p>
            <div className="flex flex-col gap-2">{Object.entries(p.interf!).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k} className="flex justify-between text-sm border-b border-line py-1.5"><span>do {langName(k)}</span><b className="num">{v}</b></div>)}</div>
            <p className="text-sm mt-3">O que ajuda: a aba Pontes, com o treino que alterna as duas línguas para separar uma da outra, e não estudar as duas no mesmo bloco de tempo.</p>
          </> : <p className="text-muted">Nenhuma interferência registrada. Quando um recast achar uma palavra ou estrutura de outro idioma ({bridges(code).map(b => langName(b.code)).join(', ')}), ela aparece aqui.</p>}
        </Panel>
        <Panel title="Análise do Claude">
          {p.analysis ? <>
            <p className="text-sm text-muted">{p.analysis.date} · estimativa: {p.analysis.levelEstimate}</p>
            <p className="my-2">{p.analysis.summary}</p>
            {p.analysis.focus?.length > 0 && <><h3 className="font-bold">Foco agora</h3><ol className="pl-5 list-decimal">{p.analysis.focus.map((f, i) => <li key={i} className="mb-1">{f}</li>)}</ol></>}
            {p.analysis.risk && <p className="border-l-[3px] border-l-y pl-3 text-sm text-muted mt-3">{p.analysis.risk}</p>}
          </> : <p className="text-muted">O Claude lê seus números (cobertura, retenção, lacunas, escuta, tempo por habilidade) e diz onde focar na próxima semana.</p>}
          <button className="btn mt-3" disabled={ask.busy || !caps.ai} onClick={async () => { const j = await ask.run<any>(analysisPrompt(code, p.level, summary()), 'complex'); if (j) { p.analysis = { date: today(), ...j }; saveProf(code); bump() } }}>{ask.busy ? 'Analisando…' : 'Analisar meu progresso'}</button>
          {ask.node}
        </Panel>
        <SyncPanel />
        <ReminderPanel />
        <VoicePicker code={code} />
        <ExportData />
        <Panel title="Ritmo e prova">
          <div className="flex flex-wrap gap-3 items-end">
            <label className="field w-28">Min/dia<input className="input" type="number" min={10} max={180} step={5} value={p.minutes} onChange={e => set('minutes', Math.max(10, Math.min(180, +e.target.value || 30)))} /></label>
            <label className="field w-28">Novos/dia<input className="input" type="number" min={0} max={50} value={p.newPerDay} onChange={e => set('newPerDay', Math.max(0, Math.min(50, +e.target.value || 0)))} /></label>
            <label className="field w-32">Retenção<select className="input" value={p.retention} onChange={e => set('retention', +e.target.value)}>{[0.8, 0.85, 0.88, 0.9, 0.92, 0.95].map(r => <option key={r} value={r}>{Math.round(r * 100)}%</option>)}</select></label>
            <label className="field">Data da prova<input className="input" type="date" value={p.examDate} onChange={e => set('examDate', e.target.value)} /></label>
          </div>
          <p className="text-sm text-muted mt-3">Exame de referência: {lang.exam}. {left != null && left > 0 ? `Faltam ${left} dias: cerca de ${Math.round(left * p.minutes / 60)} horas no ritmo atual e ${Math.round(left * p.newPerDay * 0.85).toLocaleString('pt-BR')} palavras novas retidas.` : 'Retenção de 90% é o padrão recomendado do FSRS; 95% dobra a carga de revisões.'} {p.examDate ? 'Com data de prova, nenhum card vence depois da véspera e a última revisão de cada um cai na semana anterior.' : ''}</p>
        </Panel>
        <AgendaPanel code={code} />
      </div>
      <MasteryPanel code={code} />
      <details className="mt-6"><summary className="cursor-pointer font-bold py-2">Dados para analisar no chat com o Claude</summary>
        <textarea className="input font-mono text-xs" rows={8} readOnly value={JSON.stringify(summary(), null, 1)} />
        <button className="btn sm ghost mt-2" onClick={() => navigator.clipboard?.writeText(JSON.stringify(summary())).catch(() => {})}>Copiar</button>
      </details>
    </div></div>
  )
}
