import type React from 'react'
import { useEffect, useState } from 'react'
import { app, L, saveCur, addCards } from '../state'
import { byCode } from '../lib/languages'
import { wordXrayPrompt, sentXrayPrompt } from '../lib/prompts'
import { useAsk, useCaps } from '../ui'
import { DeepSent } from './Analysis'

export const ROLE_COLOR: Record<string, string> = {
  'sujeito': '#2448c9', 'verbo': '#c8102e', 'objeto direto': '#137a43', 'objeto indireto': '#b45309', 'objeto preposicionado': '#7c3aed',
  'predicativo': '#0e7490', 'adjunto': '#6b7280', 'conectivo': '#a16207', 'oração subordinada': '#be185d', 'outro': '#6b7280',
}

const Row = ({ k, children }: { k: string; children: React.ReactNode }) => children ? (
  <div className="grid grid-cols-[8.5em_minmax(0,1fr)] max-[600px]:grid-cols-1 gap-x-3 py-1.5 border-b border-line text-[15px]"><span className="text-muted text-sm font-bold">{k}</span><span>{children}</span></div>
) : null

/** Análise linguística sob demanda (só aparece quando o leitor toca): realce de forma sem poluir a leitura. */
type Host = { host?: any; save?: () => void }
export function WordXRay({ word, sentence, host, save = () => saveCur() }: { word: string; sentence: string } & Host) {
  const code = app.global.current, d = L(code), lang = byCode(code), c = host || d.cur
  const caps = useCaps(), ask = useAsk()
  const key = word + '|' + sentence.slice(0, 80)
  const cached = (c as any)?.xray?.w?.[key]
  const [x, setX] = useState<any>(cached || null)
  const [added, setAdded] = useState(false)
  useEffect(() => { setX(cached || null); setAdded(false) }, [key])
  async function run() {
    const j = await ask.run<any>(wordXrayPrompt(code, d.prof.level, word, sentence))
    if (!j) return
    setX(j)
    if (c) { const cx = ((c as any).xray ||= { w: {}, s: {} }); cx.w[key] = j; save() }
  }
  if (!x) return <div><button className="btn sm" disabled={ask.busy || !caps.ai} onClick={run}>{ask.busy ? 'Analisando…' : 'Raio-X da palavra'}</button>{ask.node}</div>
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-read text-[24px] font-semibold" style={{ fontFamily: lang.font }}>{x.lemma}</span>
        {x.translit && <span className="text-muted">{x.translit}</span>}
        {x.ipa && <span className="text-muted font-mono text-sm">/{String(x.ipa).replace(/^\/|\/$/g, '')}/</span>}
        
      </div>
      <p className="my-1.5">{x.meaning}</p>
      <Row k="Classe">{x.pos}</Row>
      <Row k="Esta forma">{x.morph}</Row>
      <Row k="Função na frase">{x.role}</Row>
      <Row k="Regência">{x.government}</Row>
      <Row k="Formação">{x.parts}</Row>
      <Row k="Frequência"><span className="tag" style={{ background: /1\.000/.test(x.frequency) ? 'var(--y)' : undefined, color: /1\.000/.test(x.frequency) ? 'var(--yk)' : undefined }}>{x.frequency}</span></Row>
      <Row k="Registro">{x.register}</Row>
      <Row k="Colocações">{x.collocations?.length ? <div className="flex flex-wrap gap-1.5">{x.collocations.map((c: any, i: number) => <span key={i} className="chip">{c.t} · <span className="text-muted">{c.pt}</span></span>)}</div> : null}</Row>
      <Row k="Parentes">{x.cognates?.length ? x.cognates.map((c: any, i: number) => <div key={i}><b>{c.w}</b> <span className="text-muted text-sm">({c.lang}{c.note ? ', ' + c.note : ''})</span></div>) : null}</Row>
      <Row k="Família">{x.family?.length ? x.family.join(' · ') : null}</Row>
      <Row k="Uso real">{x.examples?.length ? x.examples.map((e: any, i: number) => <div key={i} className="mb-1"><span className="font-read" style={{ fontFamily: lang.font }}>{e.t}</span> <span className="text-muted text-sm">{e.pt}</span></div>) : null}</Row>
      {x.tip && <p className="border-l-[3px] border-l-y pl-3 text-sm mt-3">{x.tip}</p>}
      <button className="btn sm mt-3" disabled={added} onClick={() => { addCards([{ word: x.lemma, lemma: x.lemma, front: sentence.replace(word, `**${word}**`), de: [x.morph, x.government].filter(Boolean).join(' · '), pt: x.meaning, translit: x.translit }], host ? 'ouvir' : 'leitura', c?.title || 'Raio-X'); setAdded(true) }}>{added ? 'Card criado' : 'Criar card com esta análise'}</button>
    </div>
  )
}

export function SentXRay({ sentence, host, save = () => saveCur() }: { sentence: string } & Host) {
  const code = app.global.current, d = L(code), lang = byCode(code), c = host || d.cur
  const caps = useCaps(), ask = useAsk()
  const key = sentence.slice(0, 120)
  const cached = (c as any)?.xray?.s?.[key]
  const [x, setX] = useState<any>(cached || null)
  useEffect(() => { setX(cached || null) }, [key])
  async function run() {
    const j = await ask.run<any>(sentXrayPrompt(code, d.prof.level, sentence))
    if (!j) return
    setX(j)
    if (c) { const cx = ((c as any).xray ||= { w: {}, s: {} }); cx.s[key] = j; save() }
  }
  if (!x) return <div><button className="btn sm ghost" disabled={ask.busy || !caps.ai} onClick={run}>{ask.busy ? 'Analisando…' : 'Raio-X da frase'}</button>{ask.node}</div>
  const roles = [...new Set<string>((x.parts || []).map((p: any) => p.role))]
  return (
    <div>
      <p className="font-read text-[20px] leading-[2.1]" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }}>
        {(x.parts || []).map((p: any, i: number) => (
          <span key={i} title={[p.role, p.case, p.note].filter(Boolean).join(' · ')} className="rounded px-1 mx-[1px]" style={{ background: `color-mix(in srgb, ${ROLE_COLOR[p.role] || '#6b7280'} 16%, transparent)`, boxShadow: `inset 0 -3px 0 ${ROLE_COLOR[p.role] || '#6b7280'}` }}>
            {p.t}{p.case && <sub className="font-sans text-[11px] font-bold ml-0.5" style={{ color: ROLE_COLOR[p.role] }}>{p.case.slice(0, 3).toUpperCase()}</sub>}
          </span>))}
      </p>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] mt-1">{roles.map(r => <span key={r} className="flex items-center gap-1"><i className="inline-block w-3 h-3 rounded-sm" style={{ background: ROLE_COLOR[r] || '#6b7280' }} />{r}</span>)}</div>
      {x.fields && <div className="scroll-x mt-3"><table className="text-sm border-collapse min-w-full"><thead><tr>{['Vorfeld', 'linke Klammer', 'Mittelfeld', 'rechte Klammer', 'Nachfeld'].map(h => <th key={h} className="text-left text-muted font-bold px-2 py-1 border-b border-line whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody><tr>{['vorfeld', 'linke_klammer', 'mittelfeld', 'rechte_klammer', 'nachfeld'].map(k => <td key={k} className={'px-2 py-1.5 align-top font-read ' + (k.includes('klammer') ? 'text-red font-semibold' : '')}>{x.fields[k] || '—'}</td>)}</tr></tbody></table></div>}
      {x.interlinear?.length > 0 && <div className="scroll-x mt-4"><div className="flex gap-3 w-max" dir={lang.rtl ? 'rtl' : 'ltr'}>{x.interlinear.map((w: any, i: number) => <div key={i} className="flex flex-col"><span className="font-read" style={{ fontFamily: lang.font }}>{w.w}</span><span className="text-[12px] text-muted whitespace-nowrap">{w.g}</span></div>)}</div></div>}
      <p className="mt-3"><b>Tradução:</b> {x.natural}</p>
      {x.structures?.map((s: any, i: number) => <div key={i} className="mt-2"><b>{s.name}</b><p className="text-sm text-muted">{s.why}</p></div>)}
      {x.variation?.t && <p className="mt-2 text-sm"><b>Dito de outro jeito:</b> <span className="font-read" style={{ fontFamily: lang.font }}>{x.variation.t}</span> <span className="text-muted">{x.variation.pt}</span></p>}
      <DeepSent sentence={sentence} host={host} save={save} />
    </div>
  )
}
