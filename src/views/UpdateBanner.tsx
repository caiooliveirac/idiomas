// W22 (D-88) · Faixa de nova versão. Nunca recarrega sozinha: a troca só sai do toque do aluno e,
// com sessão em andamento (revisão, ditado, missão, fala), espera a sessão terminar.
import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { applyUpdate, onUpdate, pwaState, setBeforeReload, type PwaState } from '../lib/pwa'
import { busy, onIdle } from '../lib/sessionGuard'
import { createUpdateFlow, type UpdatePhase } from '../lib/updateFlow'
import { flushDelayed, idle } from '../lib/store'
import { flushEvents } from '../lib/events'
import { persistSyncState } from '../lib/sync'

/** Tudo o que esperava atraso vai para a fila de gravação antes de a página recarregar. */
export const prepararRecarga = () => { flushDelayed() }
setBeforeReload(prepararRecarga)

/** Esta aba ficou na versão antiga depois que outra aba atualizou: recarrega gravando tudo antes. */
async function recarregar() {
  prepararRecarga()
  await flushEvents().catch(() => {})
  await idle()
  await persistSyncState()
  location.reload()
}

export type BannerKind = 'nova' | 'ativa' | null
export const bannerKind = (s: PwaState): BannerKind => (s.waiting ? 'nova' : s.controlled && s.nova ? 'ativa' : null)

export default function UpdateBanner() {
  const [st, setSt] = useState<PwaState>({ ...pwaState })
  const [phase, setPhase] = useState<UpdatePhase>('aviso')
  const [hidden, setHidden] = useState('')
  useEffect(() => onUpdate(setSt), [])
  const kind = bannerKind(st)
  const flow = useMemo(() => createUpdateFlow({ busy, onIdle, apply: kind === 'ativa' ? recarregar : applyUpdate, change: setPhase }), [kind])
  useEffect(() => { setPhase('aviso'); return () => flow.reset() }, [flow])
  // se a troca não acontecer (o SW em espera sumiu, por exemplo), a faixa volta ao aviso
  useEffect(() => {
    if (phase !== 'aplicando') return
    const t = setTimeout(() => flow.reset(), 10_000)
    return () => clearTimeout(t)
  }, [phase, flow])
  const id = kind + ':' + st.nova
  const dismissed = !!hidden && (hidden === id || (hidden === kind + ':' && !!st.nova))
  if (!kind || (dismissed && phase === 'aviso')) return null
  const tap = () => { flow.tap().catch(e => console.warn('atualização', e)) }
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} role="status" aria-live="polite" data-update={phase}
      className="flex items-stretch self-center w-max rounded-lg bg-ink text-bg text-sm shadow-[var(--pop)] max-w-[min(92vw,520px)] overflow-hidden">
      {phase === 'aviso' && <>
        <button className="px-4 py-2.5 text-left min-h-11 font-semibold" onClick={tap}>
          {kind === 'nova' ? 'Nova versão disponível. Toque para atualizar.' : 'Versão nova ativa. Toque para recarregar quando terminar.'}
        </button>
        <button className="flex-none px-3 min-h-11 opacity-70 hover:opacity-100 border-l border-white/20" aria-label="Agora não" title="Agora não" onClick={() => setHidden(id)}>✕</button>
      </>}
      {phase === 'adiada' && <>
        <span className="px-4 py-2.5 self-center">Atualizo quando você terminar esta sessão.</span>
        <button className="flex-none px-3 min-h-11 underline opacity-80 hover:opacity-100 border-l border-white/20" onClick={() => flow.undo()}>Cancelar</button>
      </>}
      {phase === 'aplicando' && <span className="px-4 py-2.5">Atualizando…</span>}
    </motion.div>
  )
}
