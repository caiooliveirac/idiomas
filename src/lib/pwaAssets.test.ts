// W22 (D-88): o index.html, o manifest e os PNG de public/ contam a mesma história.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { lerAtalho } from './atalho'

const root = new URL('../../', import.meta.url)
const html = readFileSync(new URL('index.html', root), 'utf8')
const manifest = JSON.parse(readFileSync(new URL('public/manifest.webmanifest', root), 'utf8'))
const png = (rel: string) => {
  const b = new Uint8Array(readFileSync(new URL('public' + rel, root)) as unknown as ArrayBufferLike)
  expect(String.fromCharCode(b[1], b[2], b[3])).toBe('PNG')
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  return { w: v.getUint32(16), h: v.getUint32(20), bytes: b.length }
}

describe('iPhone', () => {
  it('metas de app instalado e barra de status default', () => {
    expect(html).toContain('<meta name="mobile-web-app-capable" content="yes">')
    expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes">')
    expect(html).toContain('<meta name="apple-mobile-web-app-status-bar-style" content="default">')
    expect(html).toMatch(/<link\s+rel="stylesheet"\s+href="https:\/\/fonts\.googleapis\.com\/[^"]+"\s+crossorigin>/)
  })

  it('22 telas de abertura: o index.html é o que o script gera, e cada PNG tem o tamanho da media query', async () => {
    const { tags, TELAS } = await import('../../scripts/pwa/splash.mjs' as string)
    const links = html.match(/<link rel="apple-touch-startup-image"[^>]*>/g) || []
    expect(TELAS).toHaveLength(11)
    expect(links).toEqual(tags())
    expect(links).toHaveLength(22)
    let total = 0
    for (const tag of links) {
      const href = tag.match(/href="([^"]+)"/)![1]
      const [, w, h, r, scheme] = tag.match(/device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\) and \(orientation: portrait\) and \(prefers-color-scheme: (light|dark)\)/)!
      const img = png(href)
      expect([img.w, img.h], href).toEqual([+w * +r, +h * +r])
      expect(href.endsWith(scheme === 'light' ? '-claro.png' : '-escuro.png')).toBe(true)
      expect(img.bytes, href).toBeLessThan(60_000)
      total += img.bytes
    }
    expect(total).toBeLessThan(1_000_000)
  })
})

describe('manifest', () => {
  it('atalhos Estudar agora, Campanha e Mundo com URL que o app entende e ícones que existem', () => {
    expect(manifest.shortcuts.map((s: any) => [s.name, s.url])).toEqual([
      ['Estudar agora', '/?aba=estudar'], ['Campanha', '/?aba=campanha'], ['Mundo 3D', '/?aba=mundo'],
    ])
    for (const s of manifest.shortcuts) {
      const u = new URL(s.url, 'https://idiomas.example')
      expect(u.pathname.startsWith(manifest.scope)).toBe(true)
      expect(lerAtalho(u.search)).not.toBeNull()
      expect(s.icons.some((i: any) => i.sizes === '96x96')).toBe(true)
      for (const i of s.icons) {
        const [w, h] = i.sizes.split('x').map(Number)
        expect(png(i.src), i.src).toMatchObject({ w, h })
        expect(i.type).toBe('image/png')
      }
    }
  })

  it('ícones do app existem', () => {
    for (const i of manifest.icons) expect(png(i.src).bytes).toBeGreaterThan(0)
  })
})
