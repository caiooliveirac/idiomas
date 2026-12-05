import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { busy, hold, holders, onIdle, release, resetGuard } from './sessionGuard'
import { createUpdateFlow } from './updateFlow'

beforeEach(() => { vi.useFakeTimers(); resetGuard() })
afterEach(() => { vi.useRealTimers() })

it('fica ocupado enquanto alguma sessão segura e empilha a mesma chave', () => {
  expect(busy()).toBe(false)
  hold('cards'); hold('cards'); hold('missao')
  expect(holders()).toEqual(['cards', 'missao'])
  release('cards')
  expect(busy()).toBe(true)
  release('cards'); release('missao')
  expect(busy()).toBe(false)
  release('missao')
  expect(busy()).toBe(false)
})

it('onIdle espera a pausa entre um card e o próximo antes de avisar', () => {
  const cb = vi.fn()
  hold('cards')
  onIdle(cb, 1000)
  vi.advanceTimersByTime(5000)
  expect(cb).not.toHaveBeenCalled()
  release('cards')
  vi.advanceTimersByTime(600)
  hold('cards')               // outra sessão começou antes de a pausa fechar
  vi.advanceTimersByTime(5000)
  expect(cb).not.toHaveBeenCalled()
  release('cards')
  vi.advanceTimersByTime(999)
  expect(cb).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(cb).toHaveBeenCalledTimes(1)
  hold('cards'); release('cards'); vi.advanceTimersByTime(5000)
  expect(cb).toHaveBeenCalledTimes(1)
})

it('onIdle cancelado não avisa', () => {
  const cb = vi.fn()
  const cancel = onIdle(cb, 100)
  cancel()
  vi.advanceTimersByTime(1000)
  expect(cb).not.toHaveBeenCalled()
})

const flow = (apply = vi.fn(async () => {})) => {
  const change = vi.fn()
  return { apply, change, f: createUpdateFlow({ busy, onIdle: cb => onIdle(cb, 1000), apply, change }) }
}

it('nada é aplicado sem o toque do aluno, com ou sem sessão', () => {
  const { apply, f } = flow()
  hold('cards'); release('cards')
  vi.advanceTimersByTime(60 * 60_000)
  expect(apply).not.toHaveBeenCalled()
  expect(f.phase).toBe('aviso')
})

it('toque fora de sessão aplica na hora, uma vez só', async () => {
  const { apply, f } = flow()
  await f.tap()
  await f.tap()
  expect(apply).toHaveBeenCalledTimes(1)
  expect(f.phase).toBe('aplicando')
})

it('toque no meio da sessão adia até ela terminar', async () => {
  const { apply, change, f } = flow()
  hold('cards')
  await f.tap()
  expect(f.phase).toBe('adiada')
  vi.advanceTimersByTime(10 * 60_000)
  expect(apply).not.toHaveBeenCalled()
  release('cards')
  await vi.advanceTimersByTimeAsync(1000)
  expect(apply).toHaveBeenCalledTimes(1)
  expect(change.mock.calls.map(c => c[0])).toEqual(['adiada', 'aplicando'])
})

it('desistir da troca adiada volta ao aviso e não aplica depois', async () => {
  const { apply, f } = flow()
  hold('cards')
  await f.tap()
  f.undo()
  release('cards')
  await vi.advanceTimersByTimeAsync(5000)
  expect(apply).not.toHaveBeenCalled()
  expect(f.phase).toBe('aviso')
})

it('falha ao aplicar devolve a faixa ao aviso', async () => {
  const { f } = flow(vi.fn(async () => { throw new Error('sem rede') }))
  await expect(f.tap()).rejects.toThrow('sem rede')
  expect(f.phase).toBe('aviso')
})
