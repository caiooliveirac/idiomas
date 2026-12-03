import type React from 'react'
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { sentences, tokenize } from '../lib/text'
import { app, L } from '../state'
import { byCode } from '../lib/languages'
import { glossPrompt } from '../lib/prompts'
import { speak, canSpeak } from '../lib/claude'
import { useAsk, useCaps } from '../ui'
import { WordXRay, SentXRay } from './XRay'

export interface Gloss { w: string; lemma?: string; gloss?: string; pt?: string; translit?: string }

/**
 * Painel inferior ao tocar numa palavra (Ler e Ouvir).
 * Ouvir a palavra e a frase não gasta nada. Palavras novas já vêm explicadas (glossário pré-carregado);
 * as demais só chamam o Claude se você pedir: explicação rápida, Raio-X da palavra ou da frase.
 */
export function WordSheet({ w, s, gloss, onClose, onGloss, host, save, children }: {
  w: string; s: string; gloss?: Gloss | null; onClose: () => void; onGloss?: (g: Gloss) => void; host?: any; save?: () => void; children?: React.ReactNode
}) {
  const code = app.global.current, lang = byCode(code), lv = L(code).prof.level
  const caps = useCaps(), gl = useAsk()
  async function explain() {
    const j = await gl.run<any>(glossPrompt(code, lv, [{ w, s }]), 'quick')
    const it = j?.items?.[0]; if (it) onGloss?.({ ...it, w })
  }
  const say = (t: string, r = 0.85) => speak([{ text: t }], code, r)
  return (
    <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: .16 }}
      className="fixed inset-x-0 bottom-0 z-40 bg-raise border-t border-line rounded-t-[16px] shadow-[var(--pop)] gut pt-5 before:absolute before:left-1/2 before:-translate-x-1/2 before:top-2 before:w-10 before:h-1 before:rounded-full before:bg-line2" style={{ paddingBottom: 'calc(16px + env(safe-area-inset-bottom,0px))' }}>
      <div className="max-w-[760px] mx-auto relative max-h-[72vh] overflow-auto pr-1">
        <button className="absolute right-0 -top-2 w-11 h-11 text-2xl text-muted" aria-label="Fechar" onClick={onClose}>×</button>
        <div className="flex flex-wrap items-baseline gap-x-3 pr-12">
          <span className="font-read text-[24px] font-semibold" style={{ fontFamily: lang.font }} lang={code}>{gloss?.lemma || w}</span>
          {gloss?.translit && <span className="text-muted">{gloss.translit}</span>}
        </div>
        {canSpeak() && <div className="flex flex-wrap gap-2 mt-2">
          <button className="btn sm" onClick={() => say(w, 0.8)}>▶ Palavra</button>
          {s && <button className="btn sm" onClick={() => say(s)}>▶ Frase</button>}
          {s && <button className="btn sm ghost" onClick={() => say(s, 0.7)}>▶ Frase devagar</button>}
        </div>}
        {gloss?.gloss || gloss?.pt ? <div className="mt-2">{gloss.gloss && <p className="my-1">{gloss.gloss}</p>}{gloss.pt && <p className="text-sm text-muted">PT: {gloss.pt}</p>}</div>
          : <div className="mt-2"><p className="text-sm text-muted">Sem explicação pronta: pelo seu nível esta palavra provavelmente já é conhecida.</p>
            <button className="btn sm mt-1.5" disabled={gl.busy || !caps.ai} onClick={explain}>{gl.busy ? 'Explicando…' : 'Explicar rápido'}</button>{gl.node}</div>}
        {children}
        <div className="mt-4 pt-3 border-t border-line flex flex-col gap-4">
          <WordXRay word={w} sentence={s} host={host} save={save} />
          {s && <div><div className="text-sm text-muted mb-1 font-read" style={{ fontFamily: lang.font }} lang={code}>“{s}”</div><SentXRay sentence={s} host={host} save={save} /></div>}
        </div>
      </div>
    </motion.div>
  )
}

// ---------- Painel global + texto tocável (usado em Falar e escrever e onde mais precisar) ----------
type SheetReq = { w: string; s: string; gloss?: Gloss | null; host?: any; save?: () => void; onGloss?: (g: Gloss) => void }
let current: SheetReq | null = null
const subs = new Set<() => void>()
export const openSheet = (r: SheetReq | null) => { current = r; subs.forEach(f => f()) }
export function SheetHost() {
  const [, set] = useState(0)
  useEffect(() => { const f = () => set(x => x + 1); subs.add(f); return () => { subs.delete(f) } }, [])
  const v = app.view + app.global.current
  useEffect(() => { if (current) openSheet(null) }, [v])
  return <><AnimatePresence>{current && <WordSheet key={current.w + current.s} {...current} onClose={() => openSheet(null)} onGloss={g => { current?.onGloss?.(g); if (current) openSheet({ ...current, gloss: g }) }} />}</AnimatePresence>{current && <div className="h-[70vh]" />}</>
}

/** Texto no idioma-alvo em que cada palavra abre o painel (ouvir, explicar sob demanda). */
export function TapText({ text, host, save, glossFor, className = '', as: Tag = 'p' }: { text: string; host?: any; save?: () => void; glossFor?: (w: string) => Gloss | undefined; className?: string; as?: any }) {
  const code = app.global.current, lang = byCode(code)
  const ss = useMemo(() => sentences(String(text || ''), code).map(s => ({ s, ts: tokenize(s, code) })), [text, code])
  return <Tag className={'font-read ' + className} dir={lang.rtl ? 'rtl' : 'ltr'} lang={code} style={{ fontFamily: lang.font }}>
    {ss.map(({ s, ts }, si) => <span key={si}>{ts.map((t, k) => t.word
      ? <span key={k} tabIndex={0} className={'w' + (glossFor?.(t.t) ? ' g' : '')} onClick={() => openSheet({ w: t.t, s, host, save, gloss: glossFor?.(t.t) })} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSheet({ w: t.t, s, host, save, gloss: glossFor?.(t.t) }) } }}>{t.t}</span>
      : <span key={k}>{t.t}</span>)}{si < ss.length - 1 ? ' ' : ''}</span>)}
  </Tag>
}

/** Botão ▶ para ouvir um trecho (voz do Claude ou do sistema). */
export function Say({ text, rate = 1, label = '▶', className = 'btn sm ghost' }: { text: string; rate?: number; label?: string; className?: string }) {
  useCaps()
  if (!canSpeak() || !text) return null
  return <button type="button" className={className} aria-label="Ouvir" onClick={() => speak([{ text: text.replace(/\*\*/g, '') }], app.global.current, rate)}>{label}</button>
}
