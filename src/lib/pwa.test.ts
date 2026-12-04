import { expect, it, vi } from 'vitest'
import { canRegisterPwa } from './pwa'

const site = {
  dev: false, artifact: false, kit: false, topLevel: true,
  secure: true, url: new URL('https://idiomas.example'), serviceWorker: true,
}

it('permite o site seguro e o servidor local do build', () => {
  expect(canRegisterPwa(site)).toBe(true)
  for (const host of ['localhost', '127.0.0.1']) {
    expect(canRegisterPwa({ ...site, url: new URL(`http://${host}:3160`) })).toBe(true)
  }
})

it.each([
  { artifact: true }, { kit: true }, { topLevel: false }, { secure: false },
  { dev: true }, { serviceWorker: false }, { url: new URL('http://idiomas.example') },
  { url: new URL('file:///dist/artifact.html') }, { url: new URL('https://idiomas.example/?sw=0') },
])('bloqueia o registro com %j', change => {
  expect(canRegisterPwa({ ...site, ...change })).toBe(false)
})

it('anuncia waiting e recarrega só após o pedido explícito e a troca de controlador', async () => {
  vi.useFakeTimers()
  vi.stubEnv('DEV', false)
  const active = { postMessage: vi.fn((_message, ports) => ports[0].postMessage('v1')) }
  const waiting = { postMessage: vi.fn((message, ports) => {
    if (message.type === 'VERSION') ports[0].postMessage('v2')
  }) }
  const registration = Object.assign(new EventTarget(), { waiting, update: vi.fn(async () => {}) })
  const serviceWorker = Object.assign(new EventTarget(), {
    controller: active,
    register: vi.fn(async () => registration),
  })
  const window = new EventTarget()
  const reload = vi.fn()
  const session = new Map<string, string>()
  vi.stubGlobal('window', Object.assign(window, { top: window }))
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal('location', { href: site.url.href, reload })
  vi.stubGlobal('navigator', { serviceWorker })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => session.get(key) ?? null,
    setItem: (key: string, value: string) => session.set(key, value),
    removeItem: (key: string) => session.delete(key),
  })
  vi.stubGlobal('document', Object.assign(new EventTarget(), {
    readyState: 'complete',
    visibilityState: 'visible',
    querySelector: () => ({ content: 'v1' }),
  }))
  try {
    const { aplicarAtualizacao, onUpdate, registerPwa, setBeforeReload } = await import('./pwa')
    const updates = vi.fn()
    const prepare = vi.fn(async () => {})
    const unsubscribe = onUpdate(updates)
    setBeforeReload(prepare)
    await registerPwa()
    await vi.waitFor(() => expect(updates).toHaveBeenLastCalledWith({ waiting: true, controlled: true, atual: 'v1', nova: 'v2' }))
    expect(waiting.postMessage.mock.calls.map(([message]) => message.type)).toEqual(['VERSION'])
    expect(reload).not.toHaveBeenCalled()
    await aplicarAtualizacao()
    expect(prepare).toHaveBeenCalledOnce()
    expect(waiting.postMessage).toHaveBeenLastCalledWith({ type: 'SKIP_WAITING' })
    expect(reload).not.toHaveBeenCalled()
    serviceWorker.controller = waiting
    registration.waiting = null
    serviceWorker.dispatchEvent(new Event('controllerchange'))
    expect(reload).toHaveBeenCalledOnce()
    unsubscribe()
  } finally {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  }
})
