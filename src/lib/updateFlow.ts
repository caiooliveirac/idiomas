// W22 (D-88): a atualização do app só acontece pelo toque do aluno e nunca no meio de uma sessão.
// Este fluxo não sabe de service worker: recebe a guarda de sessão e a função que aplica a troca.

export type UpdatePhase = 'aviso' | 'adiada' | 'aplicando'

export interface UpdateFlowDeps {
  busy: () => boolean
  onIdle: (cb: () => void) => () => void
  apply: () => void | Promise<void>
  change?: (phase: UpdatePhase) => void
}

export function createUpdateFlow(deps: UpdateFlowDeps) {
  let phase: UpdatePhase = 'aviso'
  let cancel: (() => void) | undefined
  const set = (p: UpdatePhase) => { phase = p; deps.change?.(p) }

  async function run() {
    cancel = undefined
    set('aplicando')
    try { await deps.apply() }
    catch (error) { set('aviso'); throw error }
  }

  return {
    get phase() { return phase },
    /** O toque do aluno. Com sessão em andamento, a troca fica para quando ela terminar. */
    tap() {
      if (phase !== 'aviso') return Promise.resolve()
      if (!deps.busy()) return run()
      set('adiada')
      cancel = deps.onIdle(() => { void run().catch(() => {}) })
      return Promise.resolve()
    },
    /** A troca não aconteceu (ex.: o SW em espera sumiu): volta ao aviso. */
    reset() {
      cancel?.()
      cancel = undefined
      if (phase !== 'aviso') set('aviso')
    },
    /** Desiste da troca adiada: a faixa volta ao aviso. */
    undo() {
      if (phase !== 'adiada') return
      cancel?.()
      cancel = undefined
      set('aviso')
    },
  }
}
