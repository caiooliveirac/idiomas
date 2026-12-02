import { useEffect, useState, type ReactNode } from 'react'
import { askJSON, caps, errMsg, onCaps } from './lib/claude'

export function useCaps() {
  const [, set] = useState(0)
  useEffect(() => onCaps(() => set(x => x + 1)), [])
  return caps
}

/** Chama o Claude e expõe estado legível: ocupado, progresso real (caracteres recebidos) e erro. */
export function useAsk() {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [bad, setBad] = useState(false)
  async function run<T = any>(prompt: string, tier: 'quick' | 'default' | 'complex' = 'default'): Promise<T | null> {
    setBusy(true); setBad(false); setMsg('O Claude está escrevendo…')
    try {
      const r = await askJSON<T>(prompt, { tier, onProgress: n => setMsg(`Recebendo… ${n} caracteres`) })
      setMsg(''); return r
    } catch (e) { setBad(true); setMsg(errMsg(e)); return null }
    finally { setBusy(false) }
  }
  const node = <div className={'status' + (bad ? ' bad' : '')} role="status">{msg}</div>
  return { run, busy, node, setMsg }
}

export const Panel = ({ title, children, className = '' }: { title?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={'panel ' + className}>{title && <h2 className="display text-[21px] mb-3">{title}</h2>}{children}</section>
)

export const Stat = ({ n, label, tone }: { n: ReactNode; label: string; tone?: string }) => (
  <div><div className="display num text-[clamp(28px,3.4vw,40px)]" style={tone ? { color: tone } : undefined}>{n}</div><div className="text-[13px] mt-1 opacity-80">{label}</div></div>
)

export const Empty = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="border-2 border-dashed border-line rounded-xl p-7 text-center text-muted"><h2 className="display text-ink text-[22px] mb-2">{title}</h2>{children}</div>
)

export function Mic({ onText, value }: { onText: (t: string) => void; value: string }) {
  const c = useCaps()
  const [on, setOn] = useState(false)
  const [base, setBase] = useState('')
  useEffect(() => {
    const d = c.dict; if (!d || !on) return
    const u1 = d.onPartial(({ text }: any) => onText((base ? base + ' ' : '') + text))
    const u2 = d.onFinal(({ text }: any) => setBase(b => { const nb = ((b ? b + ' ' : '') + text).trim(); onText(nb); return nb }))
    const u3 = d.onState(({ state }: any) => { if (state === 'idle') setOn(false) })
    return () => { u1?.(); u2?.(); u3?.() }
  }, [c.dict, on, base])
  if (!c.dict) return null
  return (
    <button type="button" className={'btn ' + (on ? '' : 'ghost')} style={on ? { background: 'var(--red)', borderColor: 'var(--red)', color: '#fff' } : undefined}
      onClick={(e) => {
        const d = c.dict
        if (d.active()) { d.stop().catch(() => {}); setOn(false); return }
        setBase(value); setOn(true)
        d.start({ language: (e.currentTarget as HTMLElement).closest('[lang]')?.getAttribute('lang') || undefined }).catch((err: any) => { setOn(false); if (err?.code !== 'dismissed') alertish(err) })
      }}>{on ? '■ Parar' : '● Falar'}</button>
  )
}
const alertish = (e: any) => console.warn('ditado', e)
