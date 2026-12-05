import { expect, it, vi } from 'vitest'
import { abrirEstudar, conferirLembrete, type LembreteDeps } from './lembrete'
import { AGENDA_PATH, PREFS_PATH, diaLocal } from '../lib/lembrete'

const agora = new Date(2026, 11, 4, 20, 0).getTime()
function deps(over: Partial<{ prefs: unknown; agenda: unknown; permission: string }> = {}) {
  const files: Record<string, unknown> = {
    [PREFS_PATH]: 'prefs' in over ? over.prefs : { on: true, hora: '19:00', ultimo: '' },
    [AGENDA_PATH]: 'agenda' in over ? over.agenda : { v: 1, at: agora, langs: { de: [agora - 1, agora - 2, agora + 9e9], ja: [agora - 5], ar: [agora + 9e9] } },
  }
  const show = vi.fn(async () => {})
  const d: LembreteDeps = {
    read: async p => files[p] ?? null,
    write: async (p, j) => { files[p] = j },
    permission: () => over.permission ?? 'granted',
    show, now: () => agora,
  }
  return { d, show, files }
}

it('notifica uma vez por dia com o texto por idioma e grava o dia', async () => {
  const { d, show, files } = deps()
  expect(await conferirLembrete(d)).toBe('ok')
  expect(show).toHaveBeenCalledTimes(1)
  expect(show.mock.calls[0]).toMatchObject(['Hora de estudar', { body: '3 revisões esperando · alemão 2, japonês 1', tag: 'idiomas-lembrete', data: { url: '/?aba=estudar' } }])
  expect(files[PREFS_PATH]).toEqual({ on: true, hora: '19:00', ultimo: diaLocal(agora) })
  expect(await conferirLembrete(d)).toBe('ja-hoje')
  expect(show).toHaveBeenCalledTimes(1)
})

it.each([
  ['sem permissão', { permission: 'default' }, 'sem-permissao'],
  ['desligado', { prefs: { on: false, hora: '19:00', ultimo: '' } }, 'desligado'],
  ['sem preferência gravada', { prefs: null }, 'desligado'],
  ['antes da hora', { prefs: { on: true, hora: '21:00', ultimo: '' } }, 'cedo'],
  ['sem revisão vencida', { agenda: { v: 1, at: agora, langs: { de: [agora + 1] } } }, 'sem-vencidos'],
  ['sem agenda', { agenda: null }, 'sem-vencidos'],
])('fica calado: %s', async (_nome, over, motivo) => {
  const { d, show } = deps(over)
  expect(await conferirLembrete(d)).toBe(motivo)
  expect(show).not.toHaveBeenCalled()
})

it('o toque foca a janela aberta sem navegar, ou abre Estudar agora', async () => {
  const client = { url: 'https://idiomas.example/#ler', focus: vi.fn(async () => {}), postMessage: vi.fn() }
  const openWindow = vi.fn(async () => {})
  expect(await abrirEstudar({ matchAll: async () => [client], openWindow }, 'https://idiomas.example')).toBe('foco')
  expect(client.postMessage).toHaveBeenCalledWith({ type: 'lembrete-abrir', aba: 'estudar' })
  expect(client.focus).toHaveBeenCalled()
  expect(openWindow).not.toHaveBeenCalled()
  expect(await abrirEstudar({ matchAll: async () => [], openWindow }, 'https://idiomas.example')).toBe('nova')
  expect(openWindow).toHaveBeenCalledWith('/?aba=estudar')
})
