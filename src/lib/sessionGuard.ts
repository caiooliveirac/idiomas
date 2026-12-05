// W22 (D-88): quem está no meio de uma sessão (revisão, ditado, missão, fala) segura a atualização do app.
// A faixa de nova versão só troca o service worker quando ninguém segura há alguns instantes.
import { useEffect } from 'react'

const held = new Map<string, number>()
const waiters = new Set<{ cb: () => void; ms: number; timer?: ReturnType<typeof setTimeout> }>()

function settle() {
  for (const w of waiters) {
    clearTimeout(w.timer)
    w.timer = undefined
    if (held.size) continue
    // espera um pouco: entre um card e o próximo a sessão não acabou
    w.timer = setTimeout(() => {
      if (held.size || !waiters.delete(w)) return
      w.cb()
    }, w.ms)
  }
}

/** Marca uma sessão em andamento. Chamadas repetidas com a mesma chave empilham. */
export function hold(key: string) {
  held.set(key, (held.get(key) || 0) + 1)
  settle()
}

export function release(key: string) {
  const n = (held.get(key) || 0) - 1
  if (n > 0) held.set(key, n)
  else held.delete(key)
  settle()
}

export const busy = () => held.size > 0
export const holders = () => [...held.keys()]

/** Chama `cb` uma vez, quando não houver sessão em andamento por `ms` seguidos. Devolve o cancelamento. */
export function onIdle(cb: () => void, ms = 1200) {
  const w = { cb, ms } as { cb: () => void; ms: number; timer?: ReturnType<typeof setTimeout> }
  waiters.add(w)
  settle()
  return () => { clearTimeout(w.timer); waiters.delete(w) }
}

/** Segura enquanto `active` for verdadeiro e o componente estiver montado. */
export function useSessionHold(key: string, active: boolean) {
  useEffect(() => {
    if (!active) return
    hold(key)
    return () => release(key)
  }, [key, active])
}

/** Só para testes. */
export function resetGuard() {
  held.clear()
  for (const w of waiters) clearTimeout(w.timer)
  waiters.clear()
}
