// Gancho de ditado para treinos de fala: acumula o texto final, mostra o parcial, mede a duração da fala
// (de "listening" até o último trecho) e entrega o resultado uma vez quando o ditado volta a "idle".
import { useEffect, useRef, useState } from 'react'
import { caps, stopSpeaking } from '../claude'
import { useCaps } from '../../ui'

export interface Heard { text: string; ms: number }

const REASON: Record<string, string> = {
  not_granted: 'O ditado está desligado para esta página (Permissões do artefato).',
  unavailable: 'O ditado não está disponível para este idioma ou nesta janela.',
  rate_limited: 'O microfone está ocupado. Tente de novo em instantes.',
  upstream_error: 'O reconhecedor falhou. Tente de novo.',
  no_gesture: 'Toque de novo no botão para começar.',
}

export function useListen(code: string, onDone: (h: Heard) => void) {
  const c = useCaps()
  const [on, setOn] = useState(false)
  const [partial, setPartial] = useState('')
  const [err, setErr] = useState('')
  const acc = useRef(''), t0 = useRef(0), t1 = useRef(0), cb = useRef(onDone)
  cb.current = onDone
  useEffect(() => {
    const d = c.dict; if (!d || !on) return
    const u1 = d.onPartial?.(({ text }: any) => { t1.current = performance.now(); setPartial((acc.current + ' ' + text).trim()) })
    const u2 = d.onFinal?.(({ text }: any) => { t1.current = performance.now(); acc.current = (acc.current + ' ' + text).trim(); setPartial(acc.current) })
    const u3 = d.onState?.(({ state, reason }: any) => {
      if (state === 'listening' && !t0.current) t0.current = performance.now()
      if (state === 'idle') {
        setOn(false)
        if (reason && REASON[reason]) setErr(REASON[reason])
        if (acc.current) cb.current({ text: acc.current, ms: t0.current && t1.current > t0.current ? t1.current - t0.current : 0 })
      }
    })
    return () => { u1?.(); u2?.(); u3?.() }
  }, [c.dict, on])
  /** Chamar direto do clique, sem await antes (exigência do ditado). */
  function start() {
    const d = caps.dict; if (!d) return
    acc.current = ''; t0.current = 0; t1.current = 0; setPartial(''); setErr(''); setOn(true)
    stopSpeaking()
    d.start({ language: code }).then(() => { if (!t0.current) t0.current = performance.now() }).catch((e: any) => { setOn(false); if (e?.code !== 'dismissed' && e?.code !== 'stopped') setErr(REASON[e?.code] || 'Não consegui ouvir (' + (e?.code || 'erro') + ').') })
  }
  const stop = () => caps.dict?.stop?.().catch(() => {})
  return { available: !!c.dict, on, partial, err, start, stop, toggle: () => (on ? stop() : start()) }
}
