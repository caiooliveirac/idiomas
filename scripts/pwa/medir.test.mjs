import { describe, expect, it } from 'vitest'
import { Rede, resumirRede, estatistica } from './medir.mjs'

const registro = (extras = {}) => ({ alvo: 'page', fim: 'completa', encodedDataLength: 100, ...extras })

describe('contabilização CDP (#370)', () => {
  it('não duplica bytes do SW devolvidos à página; conta o fetch do worker e separa caches', () => {
    const r = resumirRede([
      registro(), registro({ sw: true, fonteSW: 'network', encodedDataLength: 500 }),
      registro({ alvo: 'service_worker', encodedDataLength: 500 }),
      registro({ sw: true, fonteSW: 'cache-storage', disco: true, encodedDataLength: 0 }),
      registro({ disco: true, encodedDataLength: 0 }),
      registro({ memoria: true, encodedDataLength: 0 }),
      registro({ disco: true, encodedDataLength: 250 }), // cabeçalhos de revalidação
      registro({ fim: 'falhou', encodedDataLength: null }),
      registro({ fim: 'redirect', encodedDataLength: null }),
    ])
    expect(r).toMatchObject({ requisicoes: 9, requisicoesRede: 3, bytesTransferidos: 850, falhas: 1, redirects: 1 })
    expect(r.porFonte['pagina-via-sw:network']).toMatchObject({ requisicoes: 1, bytesCDP: 500, bytesTransferidos: 0 })
    expect(r.porFonte['pagina-via-sw:cache-storage'].requisicoes).toBe(1)
    expect(r.porFonte['page:disco'].bytesTransferidos).toBe(250)
  })

  it('IDs repetidos entre sessões são independentes; sem início e data URLs não viram transferência', () => {
    const r = new Rede()
    r.iniciar()
    const start = (session, alvo, url) => r.evento(session, alvo, 'Network.requestWillBeSent',
      { requestId: '1', request: { url, method: 'GET' } })
    const finish = (session, alvo, bytes) => r.evento(session, alvo, 'Network.loadingFinished',
      { requestId: '1', encodedDataLength: bytes })
    start('page', 'page', 'http://localhost/')
    start('sw', 'service_worker', 'http://localhost/')
    start('data', 'page', 'data:foo')
    finish('data', 'page', 1000)
    finish('sw', 'service_worker', 200)
    finish('page', 'page', 300)
    finish('sem-inicio', 'service_worker', 77)
    expect(r.terminar()).toMatchObject({ requisicoes: 2, bytesTransferidos: 500,
      semInicio: [{ alvo: 'service_worker', encodedDataLength: 77 }] })
    r.iniciar()
    expect(r.terminar()).toMatchObject({ requisicoes: 0, bytesTransferidos: 0, semInicio: [] })
  })

  it('registra erro HTTP sem loadingFinished, sem confundir parcial com transferência concluída', async () => {
    const r = new Rede()
    r.iniciar()
    r.evento('p', 'page', 'Network.requestWillBeSent',
      { requestId: '1', request: { url: 'http://localhost/api/corpus', method: 'GET' } })
    r.evento('p', 'page', 'Network.responseReceived',
      { requestId: '1', response: { status: 503, encodedDataLength: 250 } })
    r.evento('p', 'page', 'Network.dataReceived', { requestId: '1', encodedDataLength: 10 })
    r.ultimo = performance.now() - 2000
    await r.estabilizar()
    expect(r.terminar()).toMatchObject({ requisicoes: 1, bytesTransferidos: 0, httpErros: 1,
      semFim: 1, bytesParciaisForaDoTotal: 260 })
  })

  it('mediana e pior usam exatamente 3 rodadas, não o primeiro valor ou média', () => {
    expect(estatistica([300, 200, 750])).toEqual({ mediana: 300, pior: 750 })
    expect(() => estatistica([200, 300])).toThrow()
  })
})
