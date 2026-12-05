import { describe, it, expect, vi } from 'vitest'

const gravado: Record<string, unknown> = {}
let fim: ((ok: boolean) => void)[] = []
vi.mock('../store', () => ({
  get: async (n: string) => gravado[n] ?? null,
  put: (n: string, v: unknown) => new Promise<boolean>(res => { fim.push(ok => { if (ok) gravado[n] = v; res(ok) }) }),
}))

describe('estado em memória até a gravação terminar', () => {
  it('lê o novo enquanto grava (mesmo se demorar), e o gravado depois', async () => {
    const { estadoGravando } = await import('./gravando')
    const m = estadoGravando('x', raw => (raw as { n: number } | null) ?? { n: 0 })
    const p = m.save({ n: 1 })
    await new Promise(r => setTimeout(r, 20))
    expect(await m.load()).toEqual({ n: 1 }) // gravação lenta: ainda não terminou, continua na memória
    gravado.x = { n: 1 }
    fim.shift()!(true); await p
    gravado.x = { n: 9 } // outro aparelho sincronizou
    expect(await m.load()).toEqual({ n: 9 })
  })

  it('a gravação antiga terminando não apaga a memória da mais nova', async () => {
    const { estadoGravando } = await import('./gravando')
    fim = []
    const m = estadoGravando('y', raw => (raw as { n: number } | null) ?? { n: 0 })
    const a = m.save({ n: 1 })
    m.save({ n: 2 })
    fim.shift()!(true); await a
    expect(await m.load()).toEqual({ n: 2 })
  })

  it('gravação que falhou deixa a memória', async () => {
    const { estadoGravando } = await import('./gravando')
    fim = []
    const m = estadoGravando('z', raw => (raw as { n: number } | null) ?? { n: 0 })
    const a = m.save({ n: 3 })
    fim.shift()!(false); await a
    expect(await m.load()).toEqual({ n: 3 })
  })
})
