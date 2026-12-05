// Laboratório (W13): medir o nível de um texto, avaliar cada habilidade de tempos em tempos
// e rodar experimentos N-of-1 (qual modalidade de estudo rende mais para você, por minuto).
import { useEffect, useMemo, useRef, useState } from 'react'
import { app, L, go, addCards, bump, toast, saveProf } from '../state'
import * as db from '../lib/store'
import { byCode, type Level } from '../lib/languages'
import { today } from '../lib/text'
import { profile } from '../lib/words'
import { useAsk, useCaps, Panel, Stat, Empty, Mic } from '../ui'
import { speak, stopSpeaking, canSpeak } from '../lib/claude'
import { cefrRatePrompt, expItemsPrompt, probePrompt, productionRatePrompt, taskPrompt } from '../lib/prompts'
import { estimateText, blend, fitFor, cefrNum, cefrName, type TextLevel } from '../lib/cefr/estimate'
import { CALIB } from '../lib/cefr/calib'
import { textFeatures } from '../lib/cefr/features'
import { SKILLS, METHODS, CAN_DO, probeLevel, probeLevels, vocabToLevel, dueSkills, latest, gains, studyMinutes, type Assessment, type Skill, type Method } from '../lib/cefr/assess'
import { weekly, weeklyMd, success7 } from '../lib/cefr/report'
import { encounterRows, evalEncounter, type EncEval } from '../lib/cefr/encounter'
import { readEvents, type LearningEvent } from '../lib/events'
import { loadPack, rankOf, type PackIx } from '../data/lang/pack'
import { norm } from '../lib/text'
import BibliotecaCriativa from './BibliotecaCriativa'
import { ARMS, createExperiment, dueTests, nextTestAt, finished, recordTest, results, reportMd, checkAnswer, rng, labInvite, remindersIcs, INVITE_SNOOZE_DAYS, type Arm, type Experiment, type ExpItem, type LabInvite } from '../lib/experiments'

const lp = (c: string, n: string) => `l-${c}/${n}`
const pct = (x: number) => Number.isNaN(x) ? '–' : Math.round(x * 100) + '%'
const fmtLv = (x: number) => Number.isNaN(x) ? '–' : `${cefrName(x)} (${x.toFixed(1).replace('.', ',')})`

// ---------- dados ----------
export const listAssess = (code: string) => db.list<Assessment>(lp(code, 'cefr/assess')).then(a => a.sort((x, y) => x.t - y.t))
function saveAssess(code: string, skill: Skill, method: Method, x: number, detail?: any, at?: { t: number; date: string }): Assessment {
  // id com sufixo aleatório: a autoavaliação grava várias habilidades no mesmo milissegundo
  const t = at?.t ?? Date.now(), date = at?.date ?? today()
  const a: Assessment = { id: 'a' + t.toString(36) + Math.random().toString(36).slice(2, 6), date, t, skill, method, x: +x.toFixed(2), studyMin: Math.round(studyMinutes(L(code).days, date)), detail }
  db.put(lp(code, 'cefr/assess/' + a.id), a); return a
}
export const listExps = (code: string) => db.list<Experiment>(lp(code, 'exp')).then(a => a.sort((x, y) => y.created - x.created))
const saveExp = (e: Experiment, delay = 0) => db.put(lp(e.lang, 'exp/' + e.id), e, delay)

// ---------- medir texto ----------
function Measure() {
  const code = app.global.current, d = L(code), lang = byCode(code), caps = useCaps(), ask = useAsk()
  const [txt, setTxt] = useState('')
  const [llm, setLlm] = useState<any>(null)
  const [pack, setPack] = useState<PackIx | null>(null)
  useEffect(() => { let live = true; setPack(null); loadPack(code).then(p => { if (live) setPack(p) }); return () => { live = false } }, [code])
  const rare = useMemo(() => pack && txt.trim() ? textFeatures(txt, code, { script: lang.script, rank: w => rankOf(pack, w) }).rare ?? null : null, [txt, pack])
  const est: TextLevel | null = useMemo(() => txt.trim() ? estimateText(txt, code, { script: lang.script, rank: pack ? (w: string) => rankOf(pack, w) : undefined }) : null, [txt, code, pack])
  const cov = useMemo(() => txt.trim() ? profile(d, txt, code) : null, [txt, code, d.lex.size, d.cards.length])
  useEffect(() => setLlm(null), [txt])
  const x = est ? blend(est, llm ? cefrNum(llm.level) : null) : NaN
  const fit = est ? fitFor(x, d.prof.level, cov?.cov ?? null, d.lex.size) : null
  const cal = CALIB[code]
  const srcs: [string, string][] = []
  if (d.cur) srcs.push(['Texto do Ler', d.cur.paragraphs.join('\n\n')])
  if (d.studio?.cues?.length) srcs.push(['Sessão do Estúdio', d.studio.cues.map(c => c.t).join(' ')])
  if (d.ep) srcs.push(['Episódio do Ouvir', d.ep.lines.map(l => l.t).join(' ')])
  return (
    <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] max-[860px]:grid-cols-1 gap-6">
      <Panel title="Texto">
        <div className="flex flex-wrap gap-2 mb-3">{srcs.map(([n, t]) => <button key={n} className="btn sm ghost" onClick={() => setTxt(t)}>{n}</button>)}</div>
        <textarea className="input font-read min-h-[260px]" lang={code} dir={lang.rtl ? 'rtl' : undefined} style={{ fontFamily: lang.font }} placeholder={`Cole um texto em ${lang.pt.toLowerCase()} (notícia, legenda, capítulo, transcrição de podcast)…`} value={txt} onChange={e => setTxt(e.target.value)} />
        <p className="text-sm text-muted mt-2">{est ? `${est.f.tokens} palavras, ${est.f.sents} frases.` : 'O medidor roda no aparelho, sem internet.'}</p>
      </Panel>
      <Panel title="Nível estimado">
        {!est ? <p className="text-muted">Cole ou escolha um texto. O nível sai de três sinais separados: a forma do texto (frases, subordinação, palavras), o seu vocabulário (cobertura pelo seu mapa) e, se você pedir, a opinião do Claude.</p> : <>
          <div className="flex flex-wrap items-baseline gap-3"><span className="display num text-[44px]">{Number.isNaN(x) ? '–' : cefrName(x)}</span>
            {est.band && <span className="text-sm text-muted">faixa provável {est.band[0]}–{est.band[1]}{llm ? ' · com o Claude' : ''}</span>}</div>
          {fit && <p className="mt-2"><b style={{ color: `var(--${fit.tone === 'muted' ? 'muted' : fit.tone})` }}>{fit.t}.</b> {fit.p}</p>}
          {est.reasons.length > 0 && <><h3 className="font-bold mt-4 mb-1">O que pesa</h3><ul className="pl-5 list-disc text-sm">{est.reasons.map((r, i) => <li key={i}>{r.dir > 0 ? '↑ ' : '↓ '}{r.t}</li>)}</ul></>}
          <p className="text-[13px] text-muted mt-3">{est.kind === 'proprio' ? `Calibrado em textos rotulados de ${lang.pt.toLowerCase()}: no teste, acerta o nível exato em ${pct(cal.test.exact)} e erra no máximo um nível em ${pct(cal.test.adj)} dos textos.`
            : est.kind === 'emprestado' ? `${lang.pt} ainda não tem textos rotulados abertos: uso a calibração de alemão, inglês, francês, russo e árabe juntos. Ordena bem os textos (mais fácil × mais difícil), mas o nível absoluto pode errar em 1–2 níveis. Peça a opinião do Claude.`
            : `Sem calibração para a escrita de ${lang.pt.toLowerCase()} ainda. Use a opinião do Claude.`}{code === 'de' ? ' No alemão o modelo local é fraco (separa A1–A2 de B2–C2, mas não afina): a opinião do Claude pesa 70%.' : ''}</p>
          <button className="btn sm mt-3" disabled={ask.busy || !caps.ai} onClick={async () => { const j = await ask.run<any>(cefrRatePrompt(code, txt), 'quick'); if (j?.level) setLlm(j) }}>{ask.busy ? 'Avaliando…' : 'Opinião do Claude'}</button>
          {ask.node}
          {llm && <div className="text-sm mt-2 border-l-[3px] border-l-y pl-3"><b>Claude: {llm.level}</b> · vocabulário {llm.vocab}, gramática {llm.grammar}, discurso {llm.discourse}. {llm.why}<br /><span className="text-muted">Modelo local: {fmtLv(est.x)}.</span></div>}
          <details className="mt-4 text-sm"><summary className="cursor-pointer text-muted">Medidas</summary>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-2 num">
              <span>Palavras por frase</span><b>{est.f.msl.toFixed(1)}</b><span>Vírgulas por frase</span><b>{est.f.commas.toFixed(2)}</b>
              <span>Letras por palavra</span><b>{est.f.mwl.toFixed(2)}</b><span>Palavras longas</span><b>{pct(est.f.longR)}</b>
              <span>Diversidade (MATTR)</span><b>{est.f.mattr.toFixed(2)}</b>
              {est.f.kanjiR != null && <><span>Kanji</span><b>{pct(est.f.kanjiR)}</b></>}{est.f.kanjiHard != null && <><span>Kanji N2–N1</span><b>{pct(est.f.kanjiHard)}</b></>}
              {cov && <><span>Cobertura pelo seu mapa</span><b>{pct(cov.cov)}</b></>}
              {rare != null && <><span>Fora das 2.000 mais frequentes</span><b>{pct(rare)}</b></>}
            </div></details>
        </>}
      </Panel>
    </div>
  )
}

// ---------- avaliações ----------
function Probe({ skill, onDone }: { skill: 'leitura' | 'escuta'; onDone: () => void }) {
  const [pack, setPack] = useState<PackIx | null>(null)
  useEffect(() => { let live = true; loadPack(app.global.current).then(p => { if (live) setPack(p) }); return () => { live = false } }, [])
  const code = app.global.current, lang = byCode(code), d = L(code), ask = useAsk()
  const [p, setP] = useState<any>(null)
  const [ans, setAns] = useState<Record<string, number>>({})
  const [shown, setShown] = useState<Record<number, boolean>>({})
  const start = async () => {
    const lv = probeLevels(latest(await listAssess(code), skill)?.x ?? cefrNum(d.prof.level))
    const j = await ask.run<any>(probePrompt(code, lv, skill), 'complex')
    if (j?.texts?.length) setP({ ...j, texts: j.texts.map((t: any) => ({ ...t, est: estimateText(t.text, code, { script: lang.script, rank: pack ? (w: string) => rankOf(pack, w) : undefined }).x })) })
  }
  if (!p) return <div><p className="text-sm text-muted mb-3">Três textos curtos, um abaixo, um no e um acima do seu nível, com 3 perguntas cada. {skill === 'escuta' ? 'Você só ouve; o texto fica escondido.' : 'Leia uma vez e responda sem reler muito.'} Leva uns 10 minutos.</p><button className="btn" disabled={ask.busy} onClick={start}>{ask.busy ? 'Preparando…' : 'Começar'}</button>{ask.node}</div>
  const total = p.texts.reduce((s: number, t: any) => s + t.qs.length, 0), answered = Object.keys(ans).length
  const finish = () => {
    const res = p.texts.map((t: any, i: number) => ({ level: cefrNum(t.level), n: t.qs.length, ok: t.qs.filter((q: any, j: number) => ans[i + '.' + j] === q.a).length }))
    const x = probeLevel(res)
    saveAssess(code, skill, 'sonda', x, { res, gen: p.texts.map((t: any) => ({ asked: t.level, measured: Number.isNaN(t.est) ? null : +t.est.toFixed(2) })) })
    toast(`${SKILLS[skill]}: ${fmtLv(x)}`); stopSpeaking(); onDone()
  }
  return (
    <div className="flex flex-col gap-5">
      {p.texts.map((t: any, i: number) => (
        <section key={i} className="panel">
          <div className="flex items-center justify-between gap-2 mb-2"><b>Texto {i + 1}</b><span className="tag">{t.level}</span></div>
          {skill === 'escuta' ? <div className="flex gap-2 mb-3"><button className="btn sm" disabled={!canSpeak()} onClick={() => speak([{ text: t.text }], code, cefrNum(d.prof.level) <= 2 ? 0.85 : 1)}>▶ Ouvir</button><button className="btn sm ghost" onClick={() => setShown(s => ({ ...s, [i]: !s[i] }))}>{shown[i] ? 'Esconder texto' : 'Ver texto (depois de responder)'}</button></div> : null}
          {(skill === 'leitura' || shown[i]) && <p className="font-read mb-3" lang={code} dir={lang.rtl ? 'rtl' : undefined} style={{ fontFamily: lang.font }}>{t.text}</p>}
          {t.qs.map((q: any, j: number) => (
            <fieldset key={j} className="mb-3"><legend className="font-semibold text-sm mb-1" dir="auto">{q.q}</legend>
              <div className="flex flex-col gap-1">{q.opts.map((o: string, k: number) => <label key={k} className="flex gap-2 text-sm items-start" dir="auto"><input type="radio" name={`q${i}.${j}`} checked={ans[i + '.' + j] === k} onChange={() => setAns(a => ({ ...a, [i + '.' + j]: k }))} /> {o}</label>)}</div>
            </fieldset>
          ))}
        </section>
      ))}
      <button className="btn self-start" disabled={answered < total} onClick={finish}>Corrigir e registrar ({answered}/{total})</button>
    </div>
  )
}

function Production({ skill, onDone }: { skill: 'escrita' | 'fala'; onDone: () => void }) {
  const code = app.global.current, d = L(code), lang = byCode(code), ask = useAsk()
  const [task, setTask] = useState<any>(null)
  const [txt, setTxt] = useState('')
  const [r, setR] = useState<any>(null)
  if (!task) return <div><p className="text-sm text-muted mb-3">Uma tarefa no formato do {lang.exam}. O Claude avalia por descritores do CEFR (alcance, correção, coerência) e diz o que falta para o próximo nível.</p><button className="btn" disabled={ask.busy} onClick={async () => { const j = await ask.run<any>(taskPrompt(code, d.prof.level as Level, skill === 'fala' ? 'falar' : 'escrever')); if (j) setTask(j) }}>{ask.busy ? 'Preparando…' : 'Receber tarefa'}</button>{ask.node}</div>
  return (
    <div className="flex flex-col gap-3" lang={code}>
      <div className="panel"><b>{task.title}</b><p className="font-read mt-1" dir="auto" style={{ fontFamily: lang.font }}>{task.task}</p>{task.points?.length > 0 && <ul className="pl-5 list-disc text-sm mt-2" dir="auto">{task.points.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>}<p className="text-sm text-muted mt-1">{task.size}</p></div>
      <textarea className="input font-read min-h-[180px]" dir={lang.rtl ? 'rtl' : undefined} style={{ fontFamily: lang.font }} value={txt} onChange={e => setTxt(e.target.value)} placeholder={skill === 'fala' ? 'Toque em Falar e responda em voz alta; a transcrição aparece aqui.' : 'Escreva aqui, sem dicionário.'} />
      <div className="flex gap-2">{skill === 'fala' && <Mic value={txt} onText={setTxt} />}
        <button className="btn" disabled={ask.busy || txt.trim().split(/\s+/).length < 5} onClick={async () => { const j = await ask.run<any>(productionRatePrompt(code, task.task, txt, skill === 'fala'), 'complex'); if (j?.level) { setR(j); saveAssess(code, skill, 'claude', cefrNum(j.level), { ...j, words: txt.split(/\s+/).length }) } }}>{ask.busy ? 'Avaliando…' : 'Avaliar'}</button></div>
      {ask.node}
      {r && <div className="panel"><b className="display text-[28px]">{r.level}</b><p className="text-sm text-muted">alcance {r.range} · correção {r.accuracy} · coerência {r.coherence}</p><p className="mt-2">{r.why}</p><p className="text-sm mt-2 border-l-[3px] border-l-y pl-3">{r.next}</p><button className="btn sm ghost mt-3" onClick={onDone}>Voltar</button></div>}
    </div>
  )
}

function SelfAssess({ onDone }: { onDone: () => void }) {
  const code = app.global.current
  const [pick, setPick] = useState<Record<string, number>>({})
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">Para cada habilidade, marque a frase mais alta que é verdade hoje, sem esforço. É a medida menos confiável, mas a diferença entre o que você acha e o que os testes mostram também é informação.</p>
      {(Object.keys(CAN_DO) as (keyof typeof CAN_DO)[]).map(s => (
        <fieldset key={s} className="panel"><legend className="font-bold px-1">{SKILLS[s]}</legend>
          {CAN_DO[s].map((t, i) => <label key={i} className="flex gap-2 items-start text-sm py-1"><input type="radio" name={'sa-' + s} checked={pick[s] === i} onChange={() => setPick(p => ({ ...p, [s]: i }))} /><span><span className="tag mr-1">{cefrName(i + 1)}</span>{t}</span></label>)}
        </fieldset>
      ))}
      <button className="btn self-start" disabled={!Object.keys(pick).length} onClick={() => { Object.entries(pick).forEach(([s, i]) => saveAssess(code, s as Skill, 'autoavaliacao', i + 1)); toast('Autoavaliação registrada'); onDone() }}>Registrar</button>
    </div>
  )
}

function Assess() {
  const code = app.global.current, d = L(code), caps = useCaps()
  const [list, setList] = useState<Assessment[] | null>(null)
  const [mode, setMode] = useState<null | Skill | 'auto'>(null)
  const reload = () => listAssess(code).then(setList)
  useEffect(() => { reload() }, [code])
  if (!list) return <p className="text-muted">Carregando…</p>
  const back = () => { setMode(null); reload() }
  if (mode === 'leitura' || mode === 'escuta') return <><button className="btn sm ghost mb-4" onClick={() => setMode(null)}>← Avaliações</button><Probe skill={mode} onDone={back} /></>
  if (mode === 'escrita' || mode === 'fala') return <><button className="btn sm ghost mb-4" onClick={() => setMode(null)}>← Avaliações</button><Production skill={mode} onDone={back} /></>
  if (mode === 'auto') return <><button className="btn sm ghost mb-4" onClick={() => setMode(null)}>← Avaliações</button><SelfAssess onDone={back} /></>
  const due = dueSkills(list), vt = d.prof.vocabTests?.at(-1)
  return (
    <div className="flex flex-col gap-6">
      <Panel title="Por habilidade">
        <div className="flex flex-col">{(Object.keys(SKILLS) as Skill[]).map(s => {
          const a = latest(list, s), self = latest(list.filter(x => x.method === 'autoavaliacao'), s, false)
          return <div key={s} className="grid grid-cols-[7em_minmax(0,1fr)_auto] max-[600px]:grid-cols-[minmax(0,1fr)_auto] gap-3 items-center py-2.5 border-b border-line">
            <b>{SKILLS[s]}</b>
            <span className="text-sm max-[600px]:col-start-1">{a ? <><b className="num">{fmtLv(a.x)}</b> <span className="text-muted">· {METHODS[a.method]} · {a.date}</span></> : <span className="text-muted">sem medida</span>}{self && <span className="text-muted"> · você acha: {cefrName(self.x)}</span>}{due.includes(s) && <span className="tag ml-2" style={{ background: 'var(--y)', color: 'var(--yk)' }}>{a ? 'refazer' : 'fazer'}</span>}</span>
            <span className="max-[600px]:row-start-1 max-[600px]:col-start-2">{s === 'vocabulario'
              ? (vt ? (list.some(x => x.method === 'simnao' && x.detail?.date === vt.date) ? <button className="btn sm ghost" onClick={() => go('treinar')}>Novo teste</button>
                : <button className="btn sm ghost" onClick={() => { saveAssess(code, 'vocabulario', 'simnao', vocabToLevel(vt.est), { est: vt.est, date: vt.date }, { t: new Date(vt.date + 'T12:00:00').getTime(), date: vt.date }); reload() }}>Registrar teste de {vt.date}</button>) : <button className="btn sm ghost" onClick={() => go('treinar')}>Fazer teste</button>)
              : <button className="btn sm" disabled={!caps.ai} onClick={() => setMode(s)}>Avaliar</button>}</span>
          </div>
        })}</div>
        <div className="flex flex-wrap gap-2 mt-4"><button className="btn sm ghost" onClick={() => setMode('auto')}>Autoavaliação (2 min)</button></div>
        <p className="text-sm text-muted mt-3">Refaça cada habilidade a cada 4 semanas. Vocabulário vem do teste Sim/Não do Treinar, convertido em nível pela relação de Milton (2010) entre tamanho de vocabulário e CEFR. As sondas são geradas pelo Claude e o medidor confere se cada texto saiu no nível pedido.</p>
      </Panel>
      {list.length > 0 && <Panel title="Histórico">
        <div className="flex flex-col text-sm">{[...list].reverse().slice(0, 30).map(a => <div key={a.id} className="grid grid-cols-[6.5em_7em_minmax(0,1fr)_5em] max-[600px]:grid-cols-[6em_minmax(0,1fr)_4.5em] gap-2 py-1.5 border-b border-line"><span className="text-muted">{a.date}</span><span className="max-[600px]:hidden">{SKILLS[a.skill]}</span><span className="text-muted"><span className="min-[601px]:hidden">{SKILLS[a.skill]} · </span>{METHODS[a.method]}</span><b className="num text-right">{fmtLv(a.x)}</b></div>)}</div>
        <GenCheck list={list} />
      </Panel>}
    </div>
  )
}

/** O gerador de textos do Claude acerta o nível pedido? Compara pedido × medido nas sondas (calibração dos textos gerados). */
function GenCheck({ list }: { list: Assessment[] }) {
  const g = list.flatMap(a => (a.detail?.gen || []) as { asked: string; measured: number | null }[]).filter(x => x.measured != null)
  if (g.length < 3) return null
  const diff = g.map(x => x.measured! - cefrNum(x.asked)), m = diff.reduce((s, x) => s + x, 0) / diff.length
  return <p className="text-sm text-muted mt-3">Textos gerados pelo Claude nas sondas ({g.length}): o medidor os põe, em média, {Math.abs(m) < 0.25 ? 'no nível pedido' : `${Math.abs(m).toFixed(1).replace('.', ',')} nível ${m > 0 ? 'acima' : 'abaixo'} do pedido`}.</p>
}

// ---------- experimentos ----------
type Step = { it: ExpItem; kind: 'view' | 'recall' | 'write' }
function plan(e: Experiment): Step[] {
  const r = rng(e.seed + 1), shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  const its = [...e.items]   // plano fixo pela semente; o progresso fica em e.pos
  const second = (it: ExpItem): Step['kind'] => it.arm === 'restudy' ? 'view' : it.arm === 'output' ? 'write' : 'recall'
  return [
    ...shuffle(its.map(it => ({ it, kind: 'view' as const }))),
    ...shuffle(its.map(it => ({ it, kind: second(it) }))),
    ...shuffle(its.filter(it => it.arm !== 'output').map(it => ({ it, kind: second(it) }))),
  ]
}

function Study({ e, onDone }: { e: Experiment; onDone: () => void }) {
  const code = e.lang, lang = byCode(code)
  const steps = useMemo(() => plan(e), [e.id])
  const [i, setI] = useState(Math.min(e.pos || 0, Math.max(0, steps.length - 1)))
  const [ans, setAns] = useState('')
  const [fb, setFb] = useState<null | boolean>(null)
  const t0 = useRef(Date.now())
  useEffect(() => { t0.current = Date.now(); setAns(''); setFb(null) }, [i])
  const s = steps[i]
  const next = () => {
    s.it.studyMs += Math.min(120000, Date.now() - t0.current)
    const last = !steps.slice(i + 1).some(x => x.it.id === s.it.id)
    if (last) s.it.done = true
    if (i + 1 >= steps.length) { e.studiedAt = Date.now(); saveExp(e); onDone(); return }
    e.pos = i + 1; saveExp(e, 800); setI(i + 1)
  }
  if (!s) return null
  const W = <b className="font-read text-[28px]" style={{ fontFamily: lang.font }} lang={code}>{s.it.w}</b>
  return (
    <div className="panel max-w-[640px]">
      <div className="flex justify-between text-sm text-muted mb-4"><span>Estudo · passo {i + 1} de {steps.length}</span><span className="tag">{ARMS[s.it.arm].pt}</span></div>
      {s.kind === 'view' && <>{W}<p className="mt-1">{s.it.pt}</p><p className="font-read mt-3" lang={code} dir="auto" style={{ fontFamily: lang.font }}>{s.it.ex.replace('___', s.it.w)}</p>{s.it.exPt && <p className="text-sm text-muted">{s.it.exPt}</p>}<button className="btn mt-4" onClick={next}>Próximo</button></>}
      {s.kind === 'recall' && <>
        <p className="text-muted text-sm">Como se diz:</p><p className="text-[20px] font-semibold">{s.it.pt}</p><p className="font-read mt-2" lang={code} dir="auto" style={{ fontFamily: lang.font }}>{s.it.ex}</p>
        <form className="flex gap-2 mt-3" onSubmit={ev => { ev.preventDefault(); if (fb == null) setFb(checkAnswer(ans, s.it.w)); else next() }}>
          <input className="input" lang={code} dir="auto" autoFocus value={ans} onChange={ev => setAns(ev.target.value)} disabled={fb != null} autoCapitalize="off" autoComplete="off" spellCheck={false} />
          <button className="btn">{fb == null ? 'Conferir' : 'Próximo'}</button></form>
        {fb != null && <p className="mt-2"><b style={{ color: fb ? 'var(--ok)' : 'var(--red)' }}>{fb ? 'Certo.' : 'Era:'}</b> {W}</p>}
      </>}
      {s.kind === 'write' && <>{W}<p className="mt-1">{s.it.pt}</p><p className="text-sm text-muted mt-3">Escreva uma frase sua, verdadeira para você, usando a palavra.</p>
        <textarea className="input font-read mt-2" lang={code} dir="auto" rows={3} value={ans} onChange={ev => setAns(ev.target.value)} />
        <button className="btn mt-3" disabled={ans.trim().length < 6} onClick={() => { s.it.out = ans.trim(); next() }}>Próximo</button></>}
    </div>
  )
}

function Test({ e, onDone }: { e: Experiment; onDone: () => void }) {
  const code = e.lang, lang = byCode(code)
  const due = useMemo(() => dueTests(e), [e.id])
  const order = useMemo(() => { if (!due) return []; const r = rng(e.seed + due.delay); const a = [...due.items]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }, [e.id])
  const [i, setI] = useState(0)
  const [ans, setAns] = useState('')
  const [res, setRes] = useState<null | boolean>(null)
  const t0 = useRef(Date.now())
  useEffect(() => { t0.current = Date.now(); setAns(''); setRes(null) }, [i])
  if (!due) return null
  const it = order[i]
  const go2 = () => { if (i + 1 >= order.length) { saveExp(e); onDone() } else { saveExp(e, 800); setI(i + 1) } }
  return (
    <div className="panel max-w-[640px]">
      <div className="flex justify-between text-sm text-muted mb-4"><span>Teste de {due.delay} {due.delay === 1 ? 'dia' : 'dias'} · {i + 1} de {order.length}</span><span>sem dica do braço</span></div>
      <p className="text-[20px] font-semibold">{it.pt}</p><p className="font-read mt-2" lang={code} dir="auto" style={{ fontFamily: lang.font }}>{it.ex}</p>
      <form className="flex gap-2 mt-3" onSubmit={ev => { ev.preventDefault(); if (res == null) { const t = recordTest(e, it.id, due.delay, ans, Date.now() - t0.current); setRes(t.ok) } else go2() }}>
        <input className="input" lang={code} dir="auto" autoFocus value={ans} onChange={ev => setAns(ev.target.value)} disabled={res != null} autoCapitalize="off" autoComplete="off" spellCheck={false} placeholder="Digite a palavra (em branco = não lembro)" />
        <button className="btn">{res == null ? 'Conferir' : 'Próximo'}</button></form>
      {res != null && <div className="mt-2 flex flex-wrap items-center gap-3"><span><b style={{ color: res ? 'var(--ok)' : 'var(--red)' }}>{res ? 'Certo' : 'Resposta'}:</b> <b className="font-read" style={{ fontFamily: lang.font }}>{it.w}</b></span>
        {!res && ans.trim() && <button className="btn sm ghost" onClick={() => { recordTest(e, it.id, due.delay, ans, Date.now() - t0.current, Date.now(), true); setRes(true) }}>Eu sabia: foi erro de digitação</button>}</div>}
    </div>
  )
}

function ExpCard({ e, onOpen }: { e: Experiment; onOpen: (m: 'study' | 'test' | 'view') => void }) {
  const due = dueTests(e), nx = nextTestAt(e), fin = finished(e), studied = e.items.filter(x => x.done).length
  return (
    <div className="panel flex flex-col gap-2">
      <div className="flex justify-between gap-2"><b>{e.title}</b><span className="tag">{e.items.length} itens</span></div>
      <p className="text-sm text-muted">{e.arms.map(a => ARMS[a].pt).join(' × ')} · {new Date(e.created).toLocaleDateString('pt-BR')}</p>
      <p className="text-sm">{!e.studiedAt ? `Estudo do dia 0: ${studied}/${e.items.length} itens.` : fin ? 'Terminado.' : due ? `Teste de ${due.delay} ${due.delay === 1 ? 'dia' : 'dias'} disponível agora.` : nx ? `Próximo teste: ${new Date(nx).toLocaleDateString('pt-BR')}.` : ''}</p>
      <div className="flex flex-wrap gap-2">
        {!e.studiedAt && <button className="btn sm" onClick={() => onOpen('study')}>{studied || e.pos ? 'Continuar estudo' : 'Estudar (10–15 min)'}</button>}
        {due && <button className="btn sm y" onClick={() => onOpen('test')}>Fazer o teste</button>}
        {e.studiedAt && <button className="btn sm ghost" onClick={() => onOpen('view')}>Resultado</button>}
        {e.studiedAt && !fin && <Reminders e={e} />}
      </div>
    </div>
  )
}

function Result({ e }: { e: Experiment }) {
  const r = results(e), lang = byCode(e.lang)
  const [sent, setSent] = useState(false)
  return (
    <div className="flex flex-col gap-4">
      <h2 className="display text-[24px]">{e.title}</h2>
      <div className="overflow-x-auto"><table className="text-sm w-full num"><thead><tr className="text-left text-muted"><th className="py-1 pr-3">Braço</th><th className="pr-3">Estudo</th>{e.delays.map(d => <th key={d} className="pr-3">{d} d</th>)}<th>Retidos/min</th></tr></thead>
        <tbody>{r.arms.map(a => <tr key={a.arm} className="border-t border-line"><td className="py-1.5 pr-3 font-semibold">{ARMS[a.arm].pt} <span className="text-muted font-normal">({a.n})</span></td><td className="pr-3">{a.studyMin.toFixed(1)} min</td>{a.byDelay.map(b => <td key={b.delay} className="pr-3">{b.n ? <>{pct(b.p)} <span className="text-muted text-[12px]">{pct(b.ci[0])}–{pct(b.ci[1])}</span></> : '–'}</td>)}<td>{a.perMin == null ? '–' : a.perMin.toFixed(2).replace('.', ',')}</td></tr>)}</tbody></table></div>
      <p>{r.verdict}</p>
      <p className="text-sm text-muted">Intervalos de 95% (Wilson) e teste exato de Fisher. Com poucos itens, a pergunta honesta é "a diferença é grande o bastante para mudar o que eu faço?". Repetir o protocolo com itens novos (replicação) vale mais que um p pequeno.</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn sm ghost" onClick={() => navigator.clipboard?.writeText(reportMd(e, lang.pt)).then(() => toast('Relatório copiado em Markdown')).catch(() => {})}>Copiar relatório</button>
        {finished(e) && <button className="btn sm ghost" disabled={sent} onClick={() => { const n = addCards(e.items.map(it => ({ lemma: it.w, word: it.w, front: it.ex.replace('___', `**${it.w}**`), pt: it.pt })), 'experimento', e.title, e.lang); setSent(true); toast(`${n} itens foram para os Cards`) }}>Mandar os itens para os Cards</button>}
      </div>
    </div>
  )
}

function Experiments() {
  const code = app.global.current, d = L(code), lang = byCode(code), caps = useCaps(), ask = useAsk()
  const [list, setList] = useState<Experiment[] | null>(null)
  const [open, setOpen] = useState<{ e: Experiment; m: 'study' | 'test' | 'view' } | null>(null)
  const [n, setN] = useState(20)
  const [out, setOut] = useState(false)
  const reload = () => listExps(code).then(setList)
  useEffect(() => { reload() }, [code])
  // W16 (I-16): o convite do Hoje cria o E01 com itens sorteados e abre o estudo direto
  const auto = useRef(!!(app as any).labAutoCreate)
  useEffect(() => { (app as any).labAutoCreate = undefined }, [])
  useEffect(() => { if (auto.current && list && caps.ai && !ask.busy) { auto.current = false; create().then(e => { if (e) setOpen({ e, m: 'study' }) }) } }, [list, caps.ai])
  if (!list) return <p className="text-muted">Carregando…</p>
  if (open) {
    const back = () => { setOpen(null); reload(); bump() }
    return <><button className="btn sm ghost mb-4" onClick={() => setOpen(null)}>← Experimentos</button>
      {open.m === 'study' ? <Study e={open.e} onDone={() => { toast('Estudo concluído. O primeiro teste abre amanhã. Salve os lembretes no calendário.'); setOpen({ e: open.e, m: 'view' }) }} /> : open.m === 'test' ? <Test e={open.e} onDone={() => setOpen({ e: open.e, m: 'view' })} /> : <Result e={open.e} />}</>
  }
  const create = async (): Promise<Experiment | null> => {
    const arms: Arm[] = out ? ['retrieval', 'restudy', 'output'] : ['retrieval', 'restudy']
    const known = new Set([...d.cards.map(c => c.lemma.toLocaleLowerCase()), ...list.flatMap(x => x.items.map(i => i.w.toLocaleLowerCase()))])
    const cands = [...new Set(d.texts.slice(-15).flatMap(t => t.unknown))].filter(w => !known.has(w.toLocaleLowerCase()))
    const j = await ask.run<any>(expItemsPrompt(code, d.prof.level as Level, n + 4, [...known], cands), 'complex')
    const items = (j?.items || []).filter((x: any) => x.w && x.pt && x.ex?.includes('___') && !known.has(String(x.w).toLocaleLowerCase())).slice(0, n)
    if (items.length < arms.length * 4) { toast('Poucos itens válidos; tente de novo.'); return null }
    const e = createExperiment({ lang: code, title: `${out ? 'Recuperação × releitura × produção' : 'Recuperação × releitura'} (${lang.pt.toLowerCase()}, ${today()})`, arms, items })
    saveExp(e); setList([e, ...(list || [])]); return e
  }
  return (
    <div className="flex flex-col gap-6">
      <Panel title="Novo experimento">
        <p className="mb-3">Pergunta: <b>para você, lembrar ativamente rende mais que reler?</b> Palavras novas equivalentes são sorteadas entre os braços, estudadas hoje e testadas a 1, 7 e 30 dias. O app mede acertos e minutos gastos em cada braço.</p>
        <ul className="pl-5 list-disc text-sm mb-3">{(Object.keys(ARMS) as Arm[]).filter(a => out || a !== 'output').map(a => <li key={a}><b>{ARMS[a].pt}:</b> {ARMS[a].how} <span className="text-muted">({ARMS[a].base})</span></li>)}</ul>
        <div className="flex flex-wrap items-end gap-3">
          <label className="field w-28">Itens<select className="input" value={n} onChange={ev => setN(+ev.target.value)}>{[12, 20, 30].map(x => <option key={x} value={x}>{x}</option>)}</select></label>
          <label className="flex items-center gap-2 text-sm min-h-11"><input type="checkbox" checked={out} onChange={ev => setOut(ev.target.checked)} /> Incluir braço de produção</label>
          <button className="btn" disabled={ask.busy || !caps.ai} onClick={() => { create() }}>{ask.busy ? 'Escolhendo palavras…' : 'Criar'}</button>
        </div>
        {ask.node}
        <p className="text-sm text-muted mt-3">Regras para valer: não procure as palavras fora do app até o teste de 30 dias, não as estude em outro lugar e faça os testes na janela (o de 1 dia fica aberto até o dia 4, o de 7 até o dia 18, o de 30 até o dia 45). Os itens só vão para os Cards no fim. Protocolo completo em docs/experiments/ no repositório.</p>
      </Panel>
      {list.length ? <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">{list.map(e => <ExpCard key={e.id} e={e} onOpen={m => setOpen({ e, m })} />)}</div>
        : <Empty title="Nenhum experimento ainda">O primeiro leva 15 minutos hoje e 3 minutos em cada teste.</Empty>}
    </div>
  )
}

/** Lembretes de 1/7/30 dias no calendário do aparelho (.ics), pela capacidade `downloads` ou download do navegador. */
export function Reminders({ e, big }: { e: Experiment; big?: boolean }) {
  const [msg, setMsg] = useState('')
  async function save() {
    const ics = remindersIcs(e, byCode(e.lang).pt.toLowerCase())
    if (!ics) { setMsg('Não há testes pela frente.'); return }
    const filename = `lembretes-${e.lang}-${e.id}.ics`, C: any = (globalThis as any).claude
    try {
      // oxlint-disable-next-line react-hooks/rules-of-hooks -- C.use é a API de capacidades do Artifact, não o hook use() do React
      const dl = C?.use ? await C.use('downloads') : null
      if (dl) { await dl.save({ filename, data: new Blob([ics], { type: 'text/calendar' }) }); setMsg('Abra o arquivo para pôr os testes no calendário.'); return }
    } catch (x: any) { if (x?.code === 'declined') { setMsg('Download recusado.'); return } }
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setMsg('Abra o arquivo para pôr os testes no calendário.') } catch { setMsg('Não deu para baixar.') }
  }
  return <span className="inline-flex flex-col gap-1"><button className={'btn sm ' + (big ? 'y' : 'ghost')} onClick={save}>Lembretes no calendário</button>{msg && <span className="text-xs text-muted">{msg}</span>}</span>
}

/** Hoje (W16, I-16): o E01 se oferece sozinho, pede o estudo pendente, avisa o teste do dia e mostra o próximo. */
export function LabDue() {
  const code = app.global.current, d = L(code), caps = useCaps()
  const [inv, setInv] = useState<LabInvite | null>(null)
  const [, setTick] = useState(0)
  useEffect(() => {
    let live = true
    listExps(code).then(xs => { if (live) setInv(labInvite(xs, { cards: d.cards.length, snoozedUntil: d.prof.labSnooze, ai: !!caps.ai })) }).catch(() => {})
    return () => { live = false }
  }, [code, caps.ai, d.prof.labSnooze])
  if (!inv) return null
  const open = (auto = false) => { (app as any).labTab = 'exp'; if (auto) (app as any).labAutoCreate = true; go('lab') }
  const snooze = () => { d.prof.labSnooze = Date.now() + INVITE_SNOOZE_DAYS * 864e5; saveProf(code); setInv(null); setTick(x => x + 1) }
  const row = (text: React.ReactNode, action: React.ReactNode) => <div className="w-full panel flex flex-wrap items-center justify-between gap-3 mb-4"><span>{text}</span><span className="flex gap-2 items-center">{action}</span></div>
  const when = (t: number) => { const n = Math.ceil((t - Date.now()) / 864e5); return n <= 1 ? 'amanhã' : `em ${n} dias (${new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })})` }
  switch (inv.kind) {
    case 'test': return row(<>Teste de {inv.delay} {inv.delay === 1 ? 'dia' : 'dias'} do experimento: {inv.n} palavras, uns 3 minutos.</>, <button className="btn sm y" onClick={() => open()}>Fazer agora</button>)
    case 'study': return row('O experimento foi criado e falta o estudo do dia 0 (10–15 min).', <button className="btn sm" onClick={() => open()}>Estudar</button>)
    case 'start': return row(<><b>Experimento E01:</b> para você, lembrar ativamente rende mais que reler? 15 min hoje e 3 min em 1, 7 e 30 dias. O app sorteia as palavras e marca os testes.</>,
      <><button className="btn sm y" onClick={() => open(true)}>Começar</button><button className="btn sm ghost" onClick={snooze}>Daqui a {INVITE_SNOOZE_DAYS} dias</button></>)
    case 'next': return row(<span className="text-sm text-muted">Próximo teste do experimento {when(inv.at)}.</span>, <Reminders e={inv.e} />)
  }
}

/** Painel de Progresso: competência por minuto (D-03), com definições explícitas. */
export function Competence({ code }: { code: string }) {
  const d = L(code)
  const [as, setAs] = useState<Assessment[]>([]), [xs, setXs] = useState<Experiment[]>([])
  useEffect(() => { listAssess(code).then(setAs).catch(() => {}); listExps(code).then(setXs).catch(() => {}) }, [code])
  const min = studyMinutes(d.days), cardMin = Object.values(d.days).reduce((s, x) => s + (x.sec?.cards || 0), 0) / 60
  const firm = d.cards.filter(c => (c.S || 0) >= 21).length
  const G = gains(as)
  const arms = xs.filter(e => e.studiedAt).flatMap(e => results(e).arms.filter(a => a.perMin != null).map(a => ({ e: e.title, ...a })))
  return (
    <Panel title="Competência por minuto">
      <div className="grid grid-cols-3 max-[520px]:grid-cols-2 gap-4 mb-4">
        <Stat n={Math.round(min / 60 * 10) / 10 + ' h'} label="de estudo ativo medido" />
        <Stat n={cardMin >= 10 ? (firm / (cardMin / 60)).toFixed(0) : '–'} label="cards firmes por hora de Cards" />
        <Stat n={G.length ? G.filter(g => g.per10h != null).map(g => (g.per10h! >= 0 ? '+' : '') + g.per10h!.toFixed(2).replace('.', ',')).slice(0, 1)[0] || '–' : '–'} label="níveis por 10 h (1ª habilidade)" />
      </div>
      {G.length > 0 && <div className="flex flex-col text-sm mb-3">{G.map(g => <div key={g.skill} className="flex justify-between border-b border-line py-1.5"><span>{SKILLS[g.skill]}: {fmtLv(g.from)} → {fmtLv(g.to)} em {g.days} d</span><b className="num">{g.per10h == null ? 'menos de 1 h' : `${g.per10h >= 0 ? '+' : ''}${g.per10h.toFixed(2).replace('.', ',')} / 10 h`}</b></div>)}</div>}
      {arms.length > 0 && <div className="flex flex-col text-sm mb-3">{arms.map((a, i) => <div key={i} className="flex justify-between border-b border-line py-1.5"><span>{ARMS[a.arm].pt} <span className="text-muted">· {a.e}</span></span><b className="num">{a.perMin!.toFixed(2).replace('.', ',')} itens retidos/min</b></div>)}</div>}
      <p className="text-sm text-muted">Minutos e sequência motivam; competência é o que fica. Aqui: ganho de nível entre avaliações por 10 h de estudo, cards que passaram de 21 dias de estabilidade por hora em Cards, e itens lembrados no último teste por minuto de estudo em cada braço dos experimentos. {G.length ? '' : 'Faça duas avaliações da mesma habilidade, com algumas horas de estudo entre elas, para ver o ganho.'}</p>
      <button className="btn sm ghost mt-2" onClick={() => go('lab')}>Abrir o Laboratório</button>
    </Panel>
  )
}

/** I-88: o EncounterLog (ler/ouvir a palavra fora dos cards) melhora a previsão de lembrar? */
function EncounterCheck() {
  const code = app.global.current, d = L(code)
  const [r, setR] = useState<EncEval | null>(null)
  useEffect(() => {
    let live = true
    readEvents(code).then(ev => {
      const forms = new Map(d.cards.map(c => [c.id, [...new Set([norm(c.word || ''), ...String(c.lemma || '').split(/[\s,;/()]+/).map(norm)].filter(w => w.length > 1))]]))
      if (live) setR(evalEncounter(encounterRows(ev, forms)))
    }).catch(() => {})
    return () => { live = false }
  }, [code])
  return (
    <Panel title="Ler a palavra conta como revisão?">
      <p className="text-sm mb-2">Teste com o seu próprio log: quando você reencontra uma palavra de card lendo ou ouvindo, o FSRS acerta mais se contar esse encontro como revisão parcial?</p>
      {!r ? <p className="text-muted text-sm">Lendo o log…</p> : <>
        <p>{r.verdict}</p>
        {r.enough && <p className="text-sm text-muted mt-1 num">{r.n} revisões, {r.withEnc} com encontro antes · melhor peso no treino: {r.w} · z = {r.z.toFixed(1).replace('.', ',')}</p>}
      </>}
      <p className="text-[13px] text-muted mt-2">Escolhe o peso nas primeiras 75% das revisões e mede nas últimas 25%. Não muda a agenda: se der sinal, vira proposta para o agendador.</p>
    </Panel>
  )
}

/** Semana: critério de sucesso dos 7 dias (I-107) e relatório semanal em Markdown (I-103). */
function Week() {
  const code = app.global.current, d = L(code), lang = byCode(code)
  const [xs, setXs] = useState<Experiment[]>([])
  useEffect(() => { listExps(code).then(setXs).catch(() => {}) }, [code])
  const [talk, setTalk] = useState<LearningEvent[] | undefined>()
  useEffect(() => { setTalk(undefined); readEvents(code, 'roleplay_turn').then(setTalk).catch(() => {}) }, [code])
  const s = success7({ ...d, events: talk } as any, xs), w = weekly(d as any), md = weeklyMd(w, lang.pt)
  return (
    <div className="grid grid-cols-2 max-[860px]:grid-cols-1 gap-6">
      <Panel title="Critério dos 7 dias">
        <div className="flex flex-col">{s.parts.map(p => <div key={p.k} className="grid grid-cols-[1.5em_minmax(0,1fr)_auto] gap-2 py-2 border-b border-line items-baseline"><b style={{ color: p.ok ? 'var(--ok)' : 'var(--muted)' }}>{p.ok ? '✓' : '○'}</b><span>{p.t}<br /><span className="text-[13px] text-muted">{p.src}</span></span><b className="num">{p.v}</b></div>)}</div>
        <p className="text-sm text-muted mt-3">{s.ok ? 'Semana completa: leitura real, frases i+1, produção diária e retenção.' : 'O objetivo da semana: ler um texto real, minerar frases i+1, conversar todo dia e lembrar 80% das palavras uma semana depois.'}</p>
      </Panel>
      <Panel title={`Relatório: ${w.from} a ${w.to}`}>
        <h3 className="font-bold mb-1">Tópicos que mais caíram</h3>
        {w.fell.length ? <ul className="pl-5 list-disc text-sm">{w.fell.map(f => <li key={f.cat}>{f.cat}: {f.now} erros (antes {f.before})</li>)}</ul> : <p className="text-sm text-muted">Nenhum piorou.</p>}
        <h3 className="font-bold mt-3 mb-1">Confusões</h3>
        {w.confusions.length ? <ul className="pl-5 list-none text-sm font-read" lang={code} style={{ fontFamily: lang.font }}>{w.confusions.map((c, i) => <li key={i} dir="auto"><s className="text-red">{c.orig}</s> → <b className="text-ok">{c.fix}</b>{c.n > 1 ? ` · ${c.n}×` : ''}</li>)}</ul> : <p className="text-sm text-muted">Nenhuma registrada.</p>}
        <h3 className="font-bold mt-3 mb-1">Frases que mais erram</h3>
        {w.hardest.length ? <ul className="pl-5 list-disc text-sm">{w.hardest.map(h => <li key={h.lemma} dir="auto">{h.lemma} · {h.lapses} lapso(s)</li>)}</ul> : <p className="text-sm text-muted">Nenhuma.</p>}
        <button className="btn sm ghost mt-3" onClick={() => navigator.clipboard?.writeText(md).then(() => toast('Relatório copiado em Markdown')).catch(() => {})}>Copiar relatório</button>
      </Panel>
      <EncounterCheck />
    </div>
  )
}

export default function Lab() {
  const lang = byCode(app.global.current)
  const [tab, setTab] = useState<'medir' | 'avaliar' | 'exp' | 'semana' | 'biblioteca'>((app as any).labTab || 'medir')
  useEffect(() => { (app as any).labTab = undefined }, [])
  return (
    <div className="gut"><div className="wrap pt-7">
      <h1 className="display text-[clamp(30px,4.2vw,48px)]">Laboratório de {lang.pt.toLowerCase()}</h1>
      <p className="text-muted mt-1 max-w-[70ch]">Medir antes de acreditar: o nível dos textos, o seu nível em cada habilidade e o que funciona para você, por minuto de estudo.</p>
      <div className="seg flex-wrap my-6" role="group" aria-label="Seções do laboratório">{([['medir', 'Medir texto'], ['avaliar', 'Avaliações'], ['exp', 'Experimentos'], ['semana', 'Semana'], ['biblioteca', 'Biblioteca criativa do RPG']] as const).map(([k, t]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{t}</button>)}</div>
      {tab === 'medir' ? <Measure /> : tab === 'avaliar' ? <Assess /> : tab === 'semana' ? <Week /> : tab === 'biblioteca' ? <BibliotecaCriativa /> : <Experiments />}
    </div></div>
  )
}
