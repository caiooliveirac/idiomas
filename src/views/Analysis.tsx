import type React from 'react'
import { useEffect, useState } from 'react'
import { app, L, saveCur } from '../state'
import { byCode } from '../lib/languages'
import { textAnalysisPrompt, deepSentPrompt } from '../lib/prompts'
import { useAsk, useCaps } from '../ui'

const H = ({ children }: { children: React.ReactNode }) => <h4 className="font-bold mt-4 mb-1">{children}</h4>
const Q = ({ children, font }: { children: React.ReactNode; font?: string }) => <span className="font-read font-semibold" style={{ fontFamily: font }}>{children}</span>

/** Análise do texto inteiro (gênero, estrutura, coesão, gramática em uso, campos semânticos, entrelinhas). Sob demanda e guardada na leitura. */
export function TextAnalysis({ title, paragraphs, host, save = () => saveCur() }: { title: string; paragraphs: string[]; host?: any; save?: () => void }) {
  const code = app.global.current, d = L(code), lang = byCode(code), c = host || d.cur
  const caps = useCaps(), ask = useAsk()
  const sig = paragraphs.join(' ').slice(0, 60)
  const cached = c?.analysis?.sig === sig ? c.analysis.x : null
  const [x, setX] = useState<any>(cached)
  const [open, setOpen] = useState(!!cached)
  useEffect(() => { setX(cached) }, [sig])
  async function run() {
    setOpen(true)
    const j = await ask.run<any>(textAnalysisPrompt(code, d.prof.level, title, paragraphs.map((p, i) => `[${i + 1}] ${p}`).join('\n\n')))
    if (!j) return
    setX(j); if (c) { c.analysis = { sig, x: j }; save() }
  }
  if (!x) return <div className="panel mt-5" dir="ltr"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="display text-[21px]">Análise do texto</h2><p className="text-sm text-muted">Gênero e registro, estrutura dos parágrafos, conectivos, referências, gramática em uso, campos semânticos e o que está nas entrelinhas.</p></div><button className="btn sm" disabled={ask.busy || !caps.ai} onClick={run}>{ask.busy ? 'Analisando…' : 'Analisar o texto'}</button></div>{open && ask.node}</div>
  return (
    <div className="panel mt-5" dir="ltr">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="display text-[21px]">Análise do texto</h2><span className="flex gap-2">{x.cefr && <span className="tag">texto {x.cefr}</span>}<button className="btn sm ghost" onClick={() => setOpen(o => !o)}>{open ? 'Recolher' : 'Abrir'}</button></span></div>
      {open && <div className="text-[15px]">
        <p className="mt-2">{x.gist}</p>
        <p className="text-sm text-muted mt-1"><b>Gênero:</b> {x.genre} · <b>Registro:</b> {x.register}</p>
        {x.structure?.length > 0 && <><H>Estrutura</H><ol className="pl-5">{x.structure.map((s: any, i: number) => <li key={i}><span className="text-muted">§{s.p}</span> {s.role}</li>)}</ol></>}
        {x.connectors?.length > 0 && <><H>Conectivos: a lógica do texto</H><div className="flex flex-col gap-1">{x.connectors.map((k: any, i: number) => <div key={i}><Q font={lang.font}>{k.t}</Q> <span className="tag">{k.fn}</span> <span className="text-muted">{k.pt}</span></div>)}</div></>}
        {x.cohesion?.length > 0 && <><H>Quem é quem: referências</H>{x.cohesion.map((k: any, i: number) => <div key={i}><Q font={lang.font}>{k.t}</Q> → {k.ref}</div>)}</>}
        {x.grammar?.length > 0 && <><H>Gramática em uso</H>{x.grammar.map((g: any, i: number) => <div key={i} className="mb-2"><b>{g.name}</b><div className="font-read text-muted" style={{ fontFamily: lang.font }}>“{g.ex}”</div><p className="text-sm">{g.why}</p></div>)}</>}
        {x.fields?.length > 0 && <><H>Campos semânticos</H>{x.fields.map((f: any, i: number) => <div key={i} className="mb-1"><span className="text-muted text-sm font-bold">{f.name}:</span> <span className="font-read" style={{ fontFamily: lang.font }}>{(f.words || []).join(' · ')}</span></div>)}</>}
        {x.between_lines?.length > 0 && <><H>Nas entrelinhas</H><ul className="pl-5 list-disc">{x.between_lines.map((t: string, i: number) => <li key={i}>{t}</li>)}</ul></>}
        {x.for_you && <p className="border-l-[3px] border-l-y pl-3 text-sm mt-4">{x.for_you}</p>}
      </div>}
    </div>
  )
}

const TONES = ['#c8102e', '#2448c9', '#137a43', '#7c3aed']

/** Análise profunda de uma frase: hierarquia de orações, papéis semânticos, tema/rema, modalidade e contraste com o português. */
export function DeepSent({ sentence, host, save = () => saveCur() }: { sentence: string; host?: any; save?: () => void }) {
  const code = app.global.current, d = L(code), lang = byCode(code), c = host || d.cur
  const caps = useCaps(), ask = useAsk()
  const key = sentence.slice(0, 120)
  const cached = c?.xray?.d?.[key]
  const [x, setX] = useState<any>(cached || null)
  useEffect(() => { setX(cached || null) }, [key])
  async function run() {
    const paras: string[] = c?.paragraphs || (c?.lines || []).map((l: any) => l.t) || []
    const i = paras.findIndex(p => p.includes(sentence.slice(0, 40)))
    const ctx = i >= 0 ? paras.slice(Math.max(0, i - 1), i + 2).join(' ') : ''
    const j = await ask.run<any>(deepSentPrompt(code, d.prof.level, sentence, ctx))
    if (!j) return
    setX(j)
    if (c) { const cx = (c.xray ||= { w: {}, s: {} }); (cx.d ||= {})[key] = j; save() }
  }
  if (!x) return <div className="mt-3"><button className="btn sm ghost" disabled={ask.busy || !caps.ai} onClick={run}>{ask.busy ? 'Analisando…' : 'Mais fundo: orações, papéis semânticos e sentido'}</button>{ask.node}</div>
  return (
    <div className="mt-4 border-t border-line pt-3">
      <h4 className="font-bold mb-1">Orações</h4>
      <div className="flex flex-col gap-1.5">{(x.clauses || []).map((k: any, i: number) => (
        <div key={i} className="rounded-md px-2.5 py-1.5" style={{ marginInlineStart: `${Math.min(3, k.depth || 0) * 1.25}rem`, borderInlineStart: `3px solid ${TONES[Math.min(3, k.depth || 0)]}`, background: `color-mix(in srgb, ${TONES[Math.min(3, k.depth || 0)]} 8%, transparent)` }}>
          <div className="font-read" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }}>{k.t}</div>
          <div className="text-[13px] text-muted">{k.type}{k.link ? ` · introduzida por “${k.link}”` : ''}{k.verb ? ` · verbo: ${k.verb}` : ''}{k.tam ? ` (${k.tam})` : ''}</div>
        </div>))}</div>
      {x.roles?.length > 0 && <><h4 className="font-bold mt-3 mb-1">Quem faz o quê: papéis semânticos</h4><div className="flex flex-col gap-1">{x.roles.map((r: any, i: number) => <div key={i} className="text-[15px]"><span className="font-read font-semibold" style={{ fontFamily: lang.font }}>{r.t}</span> <span className="tag">{r.role}</span>{r.note && <span className="text-muted text-sm"> {r.note}</span>}</div>)}</div></>}
      {x.theme_rheme && <p className="mt-3 text-[15px]"><b>Tema e rema:</b> {x.theme_rheme}</p>}
      {x.modality && <p className="mt-1.5 text-[15px]"><b>Modalidade:</b> {x.modality}</p>}
      {x.pragmatics && <p className="mt-1.5 text-[15px]"><b>Sentido e intenção:</b> {x.pragmatics}</p>}
      {x.ambiguity && <p className="mt-1.5 text-[15px]"><b>Cuidado:</b> {x.ambiguity}</p>}
      {x.vs_pt && <p className="border-l-[3px] border-l-y pl-3 text-sm mt-3">{x.vs_pt}</p>}
      {x.simple && <p className="mt-2 text-sm"><b>Mais simples:</b> <span className="font-read" style={{ fontFamily: lang.font }}>{x.simple}</span></p>}
    </div>
  )
}
