// W16 · I-23: imagem do momento na frase minerada. O desenho no canvas só roda no navegador (testado no
// Playwright); aqui ficam o instante, o tamanho, o id por SHA-256 (D-36) e o caminho por idioma.
import { describe, it, expect } from 'vitest'
import { frameTime, fitSize, mediaId, saveFrame, framePath, FRAME_MAX_BYTES } from './frame'
import { clipId } from './clip'

describe('quadro do vídeo na frase minerada', () => {
  it('instante: meio da fala, nunca negativo', () => {
    expect(frameTime(10, 14)).toBe(12)
    expect(frameTime(10, 10.2)).toBeCloseTo(10.1)
    expect(frameTime(5, 5)).toBe(5)
    expect(frameTime(-1, 2)).toBeCloseTo(0.5)
    expect(frameTime(-3, -1)).toBe(0)
  })
  it('tamanho: largura máxima 480, proporção mantida, pares; vídeo vertical também', () => {
    expect(fitSize(1920, 1080)).toEqual({ w: 480, h: 270 })
    expect(fitSize(1080, 1920)).toEqual({ w: 480, h: 854 })
    expect(fitSize(320, 240)).toEqual({ w: 320, h: 240 })
    expect(fitSize(0, 0)).toEqual({ w: 0, h: 0 })
  })
  it('id pelo conteúdo: igual ao do clipe para os mesmos bytes; bytes diferentes, id diferente', async () => {
    const a = new Uint8Array([1, 2, 3, 4]).buffer, b = new Uint8Array([1, 2, 3, 5]).buffer
    const ia = await mediaId(a)
    expect(ia).toMatch(/^h[0-9a-f]{24}$/)
    expect(await mediaId(a)).toBe(ia)
    expect(await mediaId(b)).not.toBe(ia)
    expect(await clipId(new Blob([new Uint8Array([1, 2, 3, 4])]))).toBe(ia)
  })
  it('guarda em l-<lang>/frames/<id>, e o mesmo quadro duas vezes vira um documento só', async () => {
    const writes: [string, any][] = []
    const blob = new Blob([new Uint8Array(2000).fill(7)], { type: 'image/webp' })
    const id1 = await saveFrame('ja', blob, (p, v) => writes.push([p, v]))
    const id2 = await saveFrame('ja', blob, (p, v) => writes.push([p, v]))
    expect(id1).toBe(id2); expect(writes[0][0]).toBe(framePath('ja', id1!)); expect(writes[0][0]).toBe(writes[1][0])
    expect(writes[0][1]).toMatchObject({ mime: 'image/webp', bytes: 2000 }); expect(writes[0][1].data).toMatch(/^data:image\/webp;base64,/)
    expect(framePath('ar', 'h1')).toBe('l-ar/frames/h1')
  })
  it('recusa quadro grande demais (não estoura o documento do banco)', async () => {
    const big = new Blob([new Uint8Array(FRAME_MAX_BYTES + 1)], { type: 'image/jpeg' })
    expect(await saveFrame('de', big, () => { throw new Error('não deveria gravar') })).toBeNull()
  })
})
