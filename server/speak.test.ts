import { describe, expect, it, beforeEach } from 'vitest'
import { allowSpeak, fileTitles, forvoKey, forvoRequest, licenseOk, parseForvo, parseSpeak, parseTatoeba, parseWikimedia, resetSpeakLimit, safeAudioUrl, speakLookup } from './speak.mjs'

const KEY = 'abc12345xyz'
const wiki = {
  query: { pages: {
    '1': { title: 'File:De-Hund.ogg', imageinfo: [{ user: 'Kampy', url: 'https://upload.wikimedia.org/wikipedia/commons/a/aa/De-Hund.ogg', extmetadata: { LicenseShortName: { value: 'CC BY-SA 3.0' } } }] },
    '2': { title: 'File:Segredo.ogg', missing: '' },
    '3': { title: 'File:Ruim.ogg', imageinfo: [{ user: 'x', url: 'https://evil.example/a.ogg', extmetadata: { LicenseShortName: { value: 'CC BY 4.0' } } }] },
    '4': { title: 'File:Fechado.ogg', imageinfo: [{ user: 'x', url: 'https://upload.wikimedia.org/wikipedia/commons/a/a.ogg', extmetadata: { LicenseShortName: { value: 'All rights reserved' } } }] },
  } },
}

beforeEach(() => resetSpeakLimit())

describe('voz ao vivo', () => {
  it('recusa idioma e palavra que não são uma busca', () => {
    expect(parseSpeak(new URLSearchParams('lang=de&w=Hund')).word).toBe('Hund')
    expect(() => parseSpeak(new URLSearchParams('lang=deu&w=Hund'))).toThrow()
    expect(() => parseSpeak(new URLSearchParams('lang=de&w=https://x'))).toThrow()
    expect(() => parseSpeak(new URLSearchParams('lang=de&w='))).toThrow()
  })
  it('Forvo: a chave não volta, e áudio de outro host fica de fora', () => {
    expect(forvoKey({ FORVO_KEY: KEY })).toBe(KEY)
    expect(forvoKey({ FORVO_KEY: 'curta' })).toBe('')
    expect(forvoKey({})).toBe('')
    const req = forvoRequest(KEY, 'apifree.forvo.com', 'de', 'Hund')
    expect(req).toContain(KEY)
    const items = parseForvo({ items: [
      { pathmp3: 'https://apifree.forvo.com/audio/hund.mp3', username: 'ana' },
      { pathmp3: 'https://evil.example/hund.mp3', username: 'bob' },
      { pathogg: 'http://apifree.forvo.com/audio/x.ogg', username: 'cy' },
    ] }, 'Hund', 'de')
    expect(items).toHaveLength(1)
    expect(items[0].user).toBe('ana')
    expect(JSON.stringify(items)).not.toContain(KEY)
    expect(safeAudioUrl('https://user:senha@apifree.forvo.com/a.mp3', new Set(['apifree.forvo.com']))).toBeNull()
  })
  it('Wikimedia: licença do arquivo e só upload.wikimedia.org', () => {
    expect(licenseOk('CC BY-SA 4.0')).toBe(true)
    expect(licenseOk('Public domain')).toBe(true)
    expect(licenseOk('All rights reserved')).toBe(false)
    expect(licenseOk('')).toBe(false)
    const items = parseWikimedia(wiki)
    expect(items).toHaveLength(1)
    expect(items[0].url).toContain('upload.wikimedia.org')
    expect(items[0].lic).toBe('CC BY-SA 3.0')
    expect(items[0].page).toBe('https://commons.wikimedia.org/wiki/File:De-Hund.ogg')
    expect(fileTitles('de', 'Hund')).toContain('File:De-Hund.ogg')
    expect(fileTitles('en', 'dog').some(t => t.startsWith('File:En-us-'))).toBe(true)
  })
  it('Tatoeba: licença vazia fica de fora e o link é o download público', () => {
    const items = parseTatoeba({ data: [
      { id: 1, text: 'Der Hund knurrte.', audios: [{ id: 230641, author: 'gretelen', license: 'CC BY-NC 4.0' }, { id: 9, author: 'x', license: '' }] },
      { id: 2, text: 'Sem licença.', audios: [{ id: 3, author: 'y', license: '' }] },
      { id: 3, text: 'Outra.', audios: [{ id: 4, author: 'z', license: 'Licensing issue' }] },
      { id: 4, text: 'Mais aberta.', audios: [{ id: 8, author: 'a', license: 'CC BY-NC 4.0' }, { id: 7, author: 'b', license: 'CC BY 4.0' }] },
    ] })
    expect(items.map(i => i.url)).toEqual([
      'https://tatoeba.org/en/audio/download/230641',
      'https://tatoeba.org/en/audio/download/7',
    ])
    expect(items[0].lic).toBe('CC BY-NC 4.0')
    expect(items[0].page).toBe('https://tatoeba.org/sentences/show/1')
    expect(items[1].user).toContain('b')
  })
  it('consulta os dois e omite a chave da resposta', async () => {
    const fetchImpl = async (url: string) => {
      expect(String(url)).not.toMatch(/evil/)
      if (String(url).includes('forvo.com/key/')) {
        return { ok: true, json: async () => ({ items: [{ pathmp3: 'https://apifree.forvo.com/audio/hund.mp3', username: 'ana' }] }) }
      }
      return { ok: true, json: async () => wiki }
    }
    const body = await speakLookup({ lang: 'de', word: 'Hund' }, { FORVO_KEY: KEY }, fetchImpl, undefined)
    expect(body.items.map(i => i.provider).sort()).toEqual(['forvo', 'wikimedia'])
    expect(JSON.stringify(body)).not.toContain(KEY)
    expect(body.providers.find(p => p.id === 'forvo')?.ok).toBe(true)
  })
  it('sem chave o Forvo não é chamado', async () => {
    let n = 0
    const fetchImpl = async (url: string) => { n++; expect(String(url)).not.toContain('forvo'); return { ok: true, json: async () => ({}) } }
    const body = await speakLookup({ lang: 'de', word: 'Hund' }, {}, fetchImpl, undefined)
    expect(n).toBeGreaterThan(0)
    expect(body.providers.find(p => p.id === 'forvo')).toMatchObject({ ok: false, detail: 'sem chave no servidor' })
  })
  it('segura rajada', () => {
    for (let i = 0; i < 40; i++) expect(allowSpeak(1_000)).toBe(true)
    expect(allowSpeak(1_000)).toBe(false)
    expect(allowSpeak(61_001)).toBe(true)
  })
})
