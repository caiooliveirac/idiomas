import { describe, expect, it } from 'vitest'
import { buckets, cacheable, evictLru, limitFor, oldShells, parseRange, sliceRange, strategy } from './policy'

const origin = 'https://idiomas.example'
function request(path: string, init?: RequestInit) {
  return new Request(new URL(path, origin), init)
}

describe('política do service worker', () => {
  it.each([
    ['/manifest.webmanifest', 'asset'], ['/icone-32.png', 'asset'],
    ['/apple-touch-icon.png', 'asset'], ['/atalhos/mundo-96.png', 'asset'],
    ['/lang/de.json', 'lang'], ['/lang/de.lex.json', 'lang'], ['/audio/de/human.json', 'lang'],
    ['/audio/de/human/a.mp3', 'audio'], ['/media/corpus/a.ogg', 'audio'],
    ['/world/kit/a.glb', 'mundo'], ['https://fonts.googleapis.com/css2', 'font-css'],
    ['https://fonts.gstatic.com/font.woff2', 'fontes'], ['https://externo.test/a.mp3', undefined],
    ['/api', undefined], ['/api/sync', undefined], ['/api/speak', undefined],
    ['/mcp', undefined], ['/mcp/a', undefined], ['/mcpx', undefined], ['/health', undefined],
    ['/sw.js', undefined], ['/audio/de/', undefined], ['/audio/de/manifest.json', undefined],
  ])('classifica %s', (path, expected) => {
    expect(strategy(request(path), origin)).toBe(expected)
  })

  it.each([
    ['/?aba=estudar', 'shell'], ['/index.html', 'shell'], ['/?entrar', undefined],
    ['/?sw=0', undefined], ['/audio/de/', undefined], ['/artifact.html', undefined],
  ])('trata a navegação para %s', (path, expected) => {
    const navigation = request(path)
    Object.defineProperty(navigation, 'mode', { value: 'navigate' })
    expect(strategy(navigation, origin)).toBe(expected)
  })

  it('ignora POST de sync, demais métodos de escrita e pedidos autenticados', () => {
    expect(strategy(request('/api/sync', { method: 'POST' }), origin)).toBeUndefined()
    expect(strategy(request('/world/a.glb', { method: 'PUT' }), origin)).toBeUndefined()
    expect(strategy(request('/lang/de.json', { headers: { Authorization: 'Bearer teste' } }), origin)).toBeUndefined()
    expect(strategy(request('/lang/de.json', { referrer: origin + '/?sw=0' }), origin)).toBeUndefined()
  })

  it('remove só os shells antigos e reduz tetos conforme a cota', () => {
    expect(oldShells(['idiomas-shell-a', 'idiomas-shell-b', 'idiomas-lang-v1', 'outro'], 'b')).toEqual(['idiomas-shell-a'])
    const mb = 1024 ** 2
    expect(limitFor('audio', 300 * mb)).toBe(30 * mb)
    expect(limitFor('mundo', 5 * mb)).toBe(10 * mb)
    expect(limitFor('lang', 5 * mb)).toBe(buckets.lang.limit)
    const entries = [4, 2, 3].map((at, i) => ({ url: String(i), bytes: 4, at, cache: 'a', version: '1' }))
    expect(evictLru(entries, 7).map(entry => entry.url)).toEqual(['1', '2'])
  })

  it.each([
    ['bytes=0-1', { start: 0, end: 1 }], ['bytes=1-', { start: 1, end: 3 }],
    ['bytes=-2', { start: 2, end: 3 }], ['bytes=0-99', { start: 0, end: 3 }],
    ['bytes=-99', { start: 0, end: 3 }], ['bytes=4-', null],
    ['bytes=3-2', null], ['bytes=-0', null], ['bytes=0-1,2-3', null],
  ])('interpreta %s', (header, result) => {
    expect(parseRange(header, 4)).toEqual(result)
  })

  it('recorta o corpo e informa intervalo e tamanho, inclusive no 416', async () => {
    const response = await sliceRange(new Response('abcd'), 'bytes=-2')
    expect(response.status).toBe(206)
    expect(response.headers.get('content-range')).toBe('bytes 2-3/4')
    expect(response.headers.get('content-length')).toBe('2')
    expect(await response.text()).toBe('cd')
    const invalid = await sliceRange(new Response('abcd'), 'bytes=4-')
    expect(invalid.status).toBe(416)
    expect(invalid.headers.get('content-range')).toBe('bytes */4')
  })

  it('recusa resposta opaca e MIME inesperado', () => {
    const response = new Response('{}', { headers: { 'content-type': 'application/json' } })
    Object.defineProperty(response, 'type', { value: 'opaque', configurable: true })
    expect(cacheable(response, 'lang', origin)).toBe(false)
    Object.defineProperty(response, 'type', { value: 'basic' })
    expect(cacheable(response, 'lang', origin)).toBe(true)
    expect(cacheable(response, 'audio', origin)).toBe(false)
  })
})
