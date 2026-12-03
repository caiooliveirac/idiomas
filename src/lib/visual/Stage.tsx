// Componentes visuais do W07: cena interativa, imagem com máscaras e o card visual usado na aba Cards.
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react'
import type { Card } from '../fsrs'
import type { Box, LangPack, Mask, OcclSet, Scene } from './types'
import { shapesBox } from './geometry'
import { mnemoSvg, sceneInner, sanitizeMnemo } from './scene'
import { maskStates, type MaskState } from './occlusion'
import { findScene, genScenes, getMnemo, getOccl, loadPack, occlNow, packNow, saveMnemo } from './store'
import { byCode } from '../languages'
import { askJSON, caps, errMsg } from '../claude'
import { mnemoPrompt } from '../prompts'
import { imageEarns, mnemoEarns } from './dual'

export type Tone = 'focus' | 'ok' | 'bad' | 'a' | 'b'
const TONE: Record<Tone, string> = { focus: 'var(--red)', ok: 'var(--ok)', bad: 'var(--red)', a: 'var(--blue)', b: 'var(--red)' }

export function useBoxes(s: Scene | null | undefined) {
  return useMemo(() => Object.fromEntries((s?.objects || []).map(o => [o.k, shapesBox(o.shapes)])) as Record<string, Box>, [s])
}

/**
 * Cena em SVG. O desenho vem de primitivas validadas (nunca de markup cru), então pode ir como innerHTML.
 * Toque: o objeto sob o dedo; se cair no fundo, o objeto mais próximo num raio de 18 unidades (alvos pequenos no celular).
 */
export function SceneView({ scene, marks = {}, labels, onTap, hidden, dim, lang, className = '' }: {
  scene: Scene; marks?: Record<string, Tone>; labels?: Record<string, string>; onTap?: (k: string) => void; hidden?: boolean; dim?: boolean; lang?: string; className?: string
}) {
  const boxes = useBoxes(scene)
  const ref = useRef<SVGSVGElement>(null)
  const inner = useMemo(() => sceneInner(scene), [scene])
  const L = lang ? byCode(lang) : null
  // rótulos legíveis no celular: a fonte cresce quando a cena é desenhada estreita
  const [fs, setFs] = useState(26)
  useEffect(() => {
    const el = ref.current; if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => { const w = el.clientWidth || scene.w; setFs(Math.round(26 * Math.min(2.2, Math.max(1, 560 / w)))) })
    ro.observe(el); return () => ro.disconnect()
  }, [scene.w])
  function tap(e: React.MouseEvent<SVGSVGElement>) {
    if (!onTap || hidden) return
    const hit = (e.target as Element).closest?.('[data-k]')?.getAttribute('data-k')
    if (hit) return onTap(hit)
    const svg = ref.current, m = svg?.getScreenCTM(); if (!svg || !m) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    const near = Object.entries(boxes).filter(([, b]) => p.x >= b.x - 18 && p.x <= b.x + b.w + 18 && p.y >= b.y - 18 && p.y <= b.y + b.h + 18).sort((a, b) => a[1].w * a[1].h - b[1].w * b[1].h)[0]
    if (near) onTap(near[0])
  }
  return (
    <div className={'relative rounded-[12px] overflow-hidden border border-line bg-panel ' + className}>
      <svg ref={ref} viewBox={`0 0 ${scene.w} ${scene.h}`} className={'block w-full h-auto select-none ' + (onTap && !hidden ? 'cursor-pointer' : '')} role="img" aria-label={scene.pt} onClick={tap}>
        <g style={{ opacity: hidden ? 0 : dim ? 0.55 : 1, transition: 'opacity .35s' }} dangerouslySetInnerHTML={{ __html: inner }} />
        {!hidden && Object.entries(marks).map(([k, t]) => { const b = boxes[k]; if (!b) return null; return (
          <rect key={k} x={b.x - 7} y={b.y - 7} width={b.w + 14} height={b.h + 14} rx={12} fill={t === 'ok' ? 'color-mix(in oklab, var(--ok) 14%, transparent)' : 'none'} stroke={TONE[t]} strokeWidth={5} pointerEvents="none" className="vis-mark" />
        ) })}
        {!hidden && labels && Object.entries(labels).map(([k, t]) => { const b = boxes[k]; if (!b || !t) return null
          const y = b.y > fs + 8 ? b.y - 10 : b.y + b.h + fs, x = Math.min(scene.w - 60, Math.max(60, b.x + b.w / 2))
          return <text key={k} x={x} y={y} textAnchor="middle" direction={L?.rtl ? 'rtl' : 'ltr'} pointerEvents="none" style={{ fontFamily: L?.font, fontSize: fs, fontWeight: 600, paintOrder: 'stroke', stroke: '#fbfaf7', strokeWidth: fs / 4, fill: '#1d1d1b' }}>{t}</text>
        })}
      </svg>
      {hidden && <div className="absolute inset-0 grid place-items-center text-muted text-sm">Cena escondida: descreva de memória.</div>}
    </div>
  )
}

const MASK_STYLE: Record<MaskState, { fill: string; stroke: string; sw: number }> = {
  hidden: { fill: '#f1d68b', stroke: '#8a7440', sw: 1.5 },
  target: { fill: '#e87b74', stroke: '#8f2a22', sw: 2.5 },
  shown: { fill: 'transparent', stroke: 'rgba(120,120,120,.7)', sw: 1.5 },
  revealed: { fill: 'transparent', stroke: 'var(--ok)', sw: 3 },
}
export function MaskShape({ m, state, selected }: { m: Mask; state: MaskState; selected?: boolean }) {
  const st = MASK_STYLE[state]
  const common = { fill: st.fill, stroke: selected ? 'var(--blue)' : st.stroke, strokeWidth: selected ? 3 : st.sw, vectorEffect: 'non-scaling-stroke' as const }
  return m.shape === 'ellipse'
    ? <ellipse cx={m.x + m.w / 2} cy={m.y + m.h / 2} rx={m.w / 2} ry={m.h / 2} {...common} />
    : <rect x={m.x} y={m.y} width={m.w} height={m.h} rx={0.006} {...common} />
}

/** Imagem com máscaras em coordenadas 0–1 (o SVG por cima estica junto com a imagem). */
export function OcclView({ set, states, selected, onPointer, children }: {
  set: Pick<OcclSet, 'img' | 'iw' | 'ih' | 'masks'>; states?: MaskState[]; selected?: string
  onPointer?: { down: (e: RPE<SVGSVGElement>, p: { x: number; y: number }) => void; move: (e: RPE<SVGSVGElement>, p: { x: number; y: number }) => void; up: (e: RPE<SVGSVGElement>) => void }
  children?: React.ReactNode
}) {
  const ref = useRef<SVGSVGElement>(null)
  const pt = (e: RPE<SVGSVGElement>) => { const r = ref.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height } }
  return (
    <div className="relative rounded-[12px] overflow-hidden border border-line bg-panel" style={{ aspectRatio: `${set.iw} / ${set.ih}` }}>
      <img src={set.img} alt="" className="absolute inset-0 w-full h-full object-fill select-none" draggable={false} />
      <svg ref={ref} viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" style={{ touchAction: onPointer ? 'none' : undefined }}
        onPointerDown={onPointer && (e => { ref.current!.setPointerCapture(e.pointerId); onPointer.down(e, pt(e)) })}
        onPointerMove={onPointer && (e => onPointer.move(e, pt(e)))}
        onPointerUp={onPointer && (e => onPointer.up(e))} onPointerCancel={onPointer && (e => onPointer.up(e))}>
        {set.masks.map((m, i) => <MaskShape key={m.id} m={m} state={states?.[i] || 'hidden'} selected={selected === m.id} />)}
        {children}
      </svg>
    </div>
  )
}

/** Frente/verso do card visual na aba Cards. */
export function VisualCard({ card, flip, code }: { card: Card; flip: boolean; code: string }) {
  const v = card.vis!
  const [, setT] = useState(0)
  useEffect(() => {
    let live = true
    const done = () => live && setT(x => x + 1)
    if (v.k === 'scene') { (findScene(v.s) ? Promise.resolve() : genScenes().then(() => {})).then(() => loadPack(code, v.s)).then(done) }
    else getOccl(code, v.s).then(done)
    return () => { live = false }
  }, [v.k, v.s, code])
  if (v.k === 'scene') {
    const s = findScene(v.s), p = packNow(code, v.s)
    if (!s) return <p className="text-sm text-muted">Carregando a cena…</p>
    return (<div>
      <SceneView scene={s} marks={{ [v.o]: flip ? 'ok' : 'focus' }} labels={flip && p ? { [v.o]: p.items[v.o]?.w } : undefined} lang={code} />
      {!flip && <p className="text-sm text-muted mt-2">Diga ou escreva o nome do objeto destacado antes de virar.</p>}
    </div>)
  }
  const set = occlNow(code, v.s)
  if (set === undefined) return <p className="text-sm text-muted">Carregando a imagem…</p>
  if (!set) return <p className="text-sm text-muted">A imagem deste card foi apagada.</p>
  return (<div>
    <div className="max-w-[560px] mx-auto"><OcclView set={set} states={maskStates(set.masks, v.g, set.mode, flip)} /></div>
    {!flip && <p className="text-sm text-muted mt-2">O que está sob a máscara vermelha? {set.title}</p>}
  </div>)
}

/** Mnemônico visual no verso de um card: mostra se existe; se não, oferece gerar com o Claude. */
export function MnemoBox({ card, code }: { card: Card; code: string }) {
  const [m, setM] = useState<ReturnType<typeof sanitizeMnemo> | undefined>(undefined)
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState('')
  useEffect(() => { let live = true; setM(undefined); getMnemo(code, card.id).then(x => live && setM(x)); return () => { live = false } }, [card.id, code])
  async function make(e: React.MouseEvent) {
    e.stopPropagation(); setBusy(true); setMsg('O Claude está desenhando…')
    try {
      const j = await askJSON(mnemoPrompt(code, card.lemma, card.pt || ''), { tier: 'default' })
      const x = sanitizeMnemo(j)
      const ok = x && mnemoEarns(x)
      if (!x || !ok?.ok) { setMsg('O mnemônico veio fraco (' + (ok?.why || 'desenho inválido') + '). Tente de novo.'); return }
      saveMnemo(code, card.id, x); setM(x); setMsg('')
    } catch (err) { setMsg(errMsg(err)) } finally { setBusy(false) }
  }
  if (m === undefined) return null
  if (m) return (
    <figure className="mt-3 flex gap-3 items-center max-[520px]:flex-col max-[520px]:items-start" onClick={e => e.stopPropagation()}>
      <div className="w-[180px] flex-none rounded-lg border border-line bg-panel overflow-hidden [&>svg]:block [&>svg]:w-full [&>svg]:h-auto" dangerouslySetInnerHTML={{ __html: mnemoSvg(m) }} />
      <figcaption className="text-sm text-muted">{m.keyword && <div className="text-ink font-semibold">Palavra-chave: {m.keyword}</div>}{m.caption}</figcaption>
    </figure>
  )
  // Sem a imagem o card fica mais fraco? Só oferecemos depois de um esquecimento (D-35: nada de imagem decorativa).
  if (!caps.ai || card.vis || !imageEarns(card).ok) return null
  return <div className="mt-2 flex items-center gap-2 flex-wrap"><button className="btn sm ghost" disabled={busy} onClick={make} title="Método da palavra-chave: uma palavra em português com som parecido, ligada ao significado numa imagem">{busy ? 'Desenhando…' : '✎ Palavra-chave com imagem'}</button><span className="status text-sm">{msg}</span></div>
}

export type { LangPack }
