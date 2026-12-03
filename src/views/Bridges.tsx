import { useEffect, useMemo, useState } from 'react'
import { app, L, addCards, day, saveDay, bump } from '../state'
import { byCode } from '../lib/languages'
import { bridgePrompt } from '../lib/prompts'
import { bridges, known, langName, riskiest } from '../lib/polyglot'
import * as db from '../lib/store'
import { useAsk, useCaps, Panel, Empty } from '../ui'
import { TapText, Say } from './WordSheet'
import { logEvent } from '../lib/events'

interface Lesson {
  date: string; src: string
  intro?: string
  correspondences?: { rule: string; examples: { src: string; tgt: string; translit?: string; pt: string }[] }[]
  falseFriends?: { tgt: string; translit?: string; looks: string; means: string; trap: string }[]
  grammar?: { ok: boolean; point: string }[]
  text?: { t: string; guess: string[] }
  quiz?: { pt: string; right: string; wrong: string; why: string }[]
}

const shuffle = <T,>(a: T[], seed: number) => a.map((x, i) => ({ x, k: Math.sin(seed + i * 99) })).sort((p, q) => p.k - q.k).map(p => p.x)

/** Quiz intercalado: forma certa no idioma-alvo contra a forma tentadora da língua-ponte. Intercalar categorias parecidas
 *  ensina a discriminá-las (Brunmair e Richter, 2019). */
function Quiz({ items, code, onDone }: { items: NonNullable<Lesson['quiz']>; code: string; onDone: (ok: number) => void }) {
  const [i, setI] = useState(0), [pick, setPick] = useState<string | null>(null), [ok, setOk] = useState(0)
  const it = items[i]
  const opts = useMemo(() => it ? shuffle([it.right, it.wrong], i + it.pt.length) : [], [i, it])
  if (!it) return <p className="font-bold">{ok} de {items.length} certas. {ok / items.length >= .85 ? 'As duas línguas estão bem separadas.' : 'Vale repetir amanhã: a confusão some com contraste repetido.'}</p>
  return (
    <div>
      <p className="text-sm text-muted">{i + 1} de {items.length} · qual é a forma em {byCode(code).pt.toLowerCase()}?</p>
      <p className="font-bold text-[18px] my-2">{it.pt}</p>
      <div className="flex flex-wrap gap-2" lang={code}>{opts.map(o => (
        <button key={o} disabled={!!pick} className={'btn ' + (pick ? (o === it.right ? '' : 'ghost') : 'ghost')}
          style={pick && o === it.right ? { background: 'var(--ok)', borderColor: 'var(--ok)', color: '#fff' } : pick === o ? { borderColor: 'var(--red)', color: 'var(--red)' } : undefined}
          onClick={() => { setPick(o); if (o === it.right) setOk(x => x + 1) }}>{o}</button>))}</div>
      {pick && <div className="mt-2"><p className="text-sm">{pick === it.right ? 'Isso.' : 'Essa é a forma da outra língua.'} {it.why}</p>
        <button className="btn sm mt-2" onClick={() => { setPick(null); if (i + 1 >= items.length) onDone(ok); setI(x => x + 1) }}>Próxima</button></div>}
    </div>
  )
}

export default function Bridges() {
  const code = app.global.current, lang = byCode(code), d = L(code), lv = d.prof.level
  const caps = useCaps(), ask = useAsk()
  const opts = known(code).filter(k => k.code !== code)
  const [src, setSrc] = useState(() => bridges(code)[0]?.code || 'pt')
  const [les, setLes] = useState<Lesson | null>(null)
  const [made, setMade] = useState(0)
  const [quizOn, setQuizOn] = useState(false)
  const path = (s: string) => `l-${code}/meta/bridge-${s}`
  useEffect(() => { setSrc(bridges(code)[0]?.code || 'pt') }, [code])
  useEffect(() => { let live = true; setLes(null); setMade(0); setQuizOn(false); db.get<Lesson>(path(src)).then(x => { if (live) setLes(x) }).catch(() => {}); return () => { live = false } }, [code, src])

  const s = opts.find(o => o.code === src) || opts[0]
  const risk = riskiest(code)

  async function make() {
    const j = await ask.run<Lesson>(bridgePrompt(code, lv, { code: s.code, name: s.native, level: String(s.level) }), 'complex')
    if (!j) return
    const l = { ...j, date: new Date().toISOString().slice(0, 10), src: s.code }
    setLes(l); setMade(0); setQuizOn(false); db.put(path(s.code), l)
    const dd = day(); dd.readings++; saveDay(); bump()
    logEvent({ kind: 'read_done', modality: 'read', result: 'done', src: 'pontes', meta: { bridge: s.code } })
  }

  return (
    <div className="gut"><div className="wrap pt-7">
      <h1 className="display text-[clamp(30px,4.2vw,46px)]">Pontes para o {lang.pt.toLowerCase()}</h1>
      <p className="mt-2 max-w-[70ch]">A partir da terceira língua, o cérebro transfere do idioma que acha mais parecido, para o bem e para o mal. Aqui você usa isso de propósito: as correspondências regulares deixam você ler muito antes de estudar (método EuroCom de intercompreensão), e os falsos amigos e as estruturas que não transferem ficam visíveis antes de virarem erro fossilizado.</p>
      <div className="panel mt-6 flex flex-wrap items-end gap-3">
        <label className="field flex-[1_1_240px]">Ponte a partir de<select className="input" value={src} onChange={e => setSrc(e.target.value)}>
          {opts.map(o => <option key={o.code} value={o.code}>{o.pt} ({o.level}) · proximidade {o.prox >= .6 ? 'alta' : o.prox >= .4 ? 'média' : 'baixa'}</option>)}</select></label>
        <button className="btn y" disabled={ask.busy || !caps.ai} onClick={make}>{ask.busy ? 'Montando…' : les ? 'Gerar outra lição' : 'Gerar lição de ponte'}</button>
      </div>
      {ask.node}
      {risk && risk !== src && <p className="text-sm text-muted mt-2 border-l-[3px] border-l-red pl-3">O idioma que mais pode invadir o {lang.pt.toLowerCase()} é o {langName(risk)}. Vale uma lição de ponte a partir dele também, só pelo treino de contraste.</p>}

      {!les && !ask.busy && <div className="mt-6"><Empty title="Nenhuma lição ainda">Escolha a língua-ponte e gere a lição: correspondências, falsos amigos, o que transfere e o que não transfere, um texto para adivinhar e um treino de contraste.</Empty></div>}
      {les && (
        <div className="grid grid-cols-2 max-[860px]:grid-cols-1 gap-6 mt-6" lang={code}>
          {les.intro && <p className="col-span-full text-[17px]">{les.intro} <span className="text-sm text-muted">({les.date})</span></p>}
          {!!les.correspondences?.length && <Panel title="Correspondências regulares">
            {les.correspondences.map((c, i) => <div key={i} className="py-2 border-b border-line"><b className="text-sm">{c.rule}</b>
              <div className="flex flex-wrap gap-1.5 mt-1">{(c.examples || []).map((e, k) => <span key={k} className="chip"><span className="text-muted">{e.src}</span> → <b style={{ fontFamily: lang.font }}>{e.tgt}</b>{e.translit ? ` (${e.translit})` : ''} · {e.pt}</span>)}</div></div>)}
          </Panel>}
          {!!les.falseFriends?.length && <Panel title="Falsos amigos">
            {les.falseFriends.map((f, i) => <div key={i} className="py-2 border-b border-line text-sm"><b className="text-[16px]" style={{ fontFamily: lang.font }}>{f.tgt}</b>{f.translit ? <span className="text-muted"> {f.translit}</span> : ''} <Say text={f.tgt} className="text-muted" /> ≠ <s className="text-red">{f.looks}</s><div>{f.means}. <span className="text-muted">{f.trap}</span></div></div>)}
            <button className="btn sm mt-3" disabled={made > 0} onClick={() => setMade(Math.max(1, addCards(les.falseFriends!.map(f => ({ lemma: f.tgt, front: `**${f.tgt}** (≠ ${f.looks})`, de: f.trap, pt: f.means, translit: f.translit, why: 'falso amigo do ' + langName(les.src) })), 'ponte', 'Pontes')))}>{made ? `${made} cards criados` : 'Transformar em cards'}</button>
          </Panel>}
          {!!les.grammar?.length && <Panel title="O que transfere e o que não">
            {les.grammar.map((g, i) => <p key={i} className="py-1.5 border-b border-line text-sm"><b style={{ color: g.ok ? 'var(--ok)' : 'var(--red)' }}>{g.ok ? '✓ transfere' : '✗ não transfere'}</b> {g.point}</p>)}
          </Panel>}
          {les.text?.t && <Panel title="Leia adivinhando">
            <TapText text={les.text.t} className="read" />
            <div className="flex flex-wrap gap-2 mt-2"><Say text={les.text.t} label="▶ Ouvir" /></div>
            <details className="mt-3"><summary className="cursor-pointer text-sm font-bold">Palavras que dava para adivinhar ({les.text.guess?.length || 0})</summary><div className="flex flex-wrap gap-1.5 mt-2">{(les.text.guess || []).map((w, i) => <span key={i} className="chip">{w}</span>)}</div></details>
          </Panel>}
          {!!les.quiz?.length && <Panel title={`Contraste: ${lang.pt.toLowerCase()} ou ${langName(les.src)}?`} className="col-span-full">
            {quizOn ? <Quiz items={les.quiz} code={code} onDone={() => { const dd = day(); dd.drills = (dd.drills || 0) + les.quiz!.length; saveDay(); logEvent({ kind: 'drill', modality: 'read', result: 'done', n: les.quiz!.length, src: 'pontes', meta: { quiz: 'contraste', bridge: les.src } }, code) }} />
              : <><p className="text-sm text-muted">Alternar as duas línguas no mesmo treino ensina o cérebro a separá-las. É o remédio para a interferência.</p><button className="btn mt-2" onClick={() => setQuizOn(true)}>Começar ({les.quiz.length})</button></>}
          </Panel>}
        </div>
      )}
    </div></div>
  )
}
