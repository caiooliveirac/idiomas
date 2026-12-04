import { describe, expect, it, beforeEach } from 'vitest'
import { allowSpeak, enLicense, fileTitles, forvoKey, forvoRequest, licenseOk, parseEnAudio, parseForvo, parseShtookaId3, parseSpeak, parseTatoeba, parseWikimedia, resetSpeakLimit, safeAudioUrl, shtookaAudioUrl, shtookaLicense, speakLookup, wiktAudioTitles } from './speak.mjs'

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
    expect(licenseOk('CC BY 2.0 fr')).toBe(true)
  })
  it('Wiktionary: outra gravação da palavra entra; frase e outro idioma ficam de fora', () => {
    expect(wiktAudioTitles('de', 'Hund', { items: [
      { type: 'image', title: 'Datei:Dog_retrieving_stick.jpg' },
      { type: 'audio', title: 'Medium:De-Hund.ogg' },
      { type: 'audio', title: 'Medium:De-Hund2.ogg' },
      { type: 'audio', title: 'Medium:De-at-Hund.ogg' },
      { type: 'audio', title: 'Medium:De-gelehriger_Hund.ogg' },
      { type: 'audio', title: 'Medium:Sv-hund.ogg' },
    ] })).toEqual(['File:De-Hund.ogg', 'File:De-Hund2.ogg', 'File:De-at-Hund.ogg'])
    expect(wiktAudioTitles('en', 'dog', { items: [
      { type: 'audio', title: 'File:En-uk-dog.ogg' },
      { type: 'audio', title: 'File:En-us-ne-dog.ogg' },
      { type: 'audio', title: 'File:en-us-dog.ogg' },
      { type: 'audio', title: 'File:Nl-dog.ogg' },
      { type: 'audio', title: 'File:LL-Q1860_(eng)-Back_ache-dog.wav' },
    ] })).toEqual(['File:En-uk-dog.ogg', 'File:En-us-ne-dog.ogg', 'File:en-us-dog.ogg'])
    expect(wiktAudioTitles('fr', 'chien', { items: [
      { type: 'audio', title: 'Fichier:Fr-chien.ogg' },
      { type: 'audio', title: 'Fichier:LL-Q150_(fra)-Guilhelma-chien.wav' },
    ] })).toEqual(['File:Fr-chien.ogg'])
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
  it('busca no Commons a gravação que só o Wiktionary lista', async () => {
    const urls: string[] = []
    const fetchImpl = async (url: string) => {
      urls.push(String(url))
      const u = String(url)
      if (u.includes('wiktionary.org')) {
        return { ok: true, json: async () => ({ items: [
          { type: 'audio', title: 'Medium:De-Hund2.ogg' },
          { type: 'audio', title: 'Medium:De-gelehriger_Hund.ogg' },
        ] }) }
      }
      if (u.includes('De-Hund2.ogg')) {
        return { ok: true, json: async () => ({ query: { pages: { '9': {
          title: 'File:De-Hund2.ogg',
          imageinfo: [{ user: 'Jeuwre', url: 'https://upload.wikimedia.org/wikipedia/commons/7/73/De-Hund2.ogg', extmetadata: { LicenseShortName: { value: 'CC BY-SA 4.0' } } }],
        } } } }) }
      }
      return { ok: true, json: async () => ({}) }
    }
    const body = await speakLookup({ lang: 'de', word: 'Hund' }, {}, fetchImpl, undefined)
    const clip = body.items.find(i => i.url.includes('De-Hund2.ogg'))
    expect(clip?.lic).toBe('CC BY-SA 4.0')
    expect(clip?.user).toBe('Jeuwre')
    expect(body.items.some(i => i.url.includes('gelehriger'))).toBe(false)
    expect(urls.some(u => u.includes('gelehriger'))).toBe(false)
    expect(urls.some(u => u.includes('forvo'))).toBe(false)
  })
  it('Lingua Libre continua depois que a palavra já preencheu três arquivos', async () => {
    const fetchImpl = async (url: string) => {
      const u = String(url)
      if (u.includes('wiktionary.org')) {
        return { ok: true, json: async () => ({ items: [
          { type: 'audio', title: 'Medium:De-Hund2.ogg' },
          { type: 'audio', title: 'Medium:De-at-Hund.ogg' },
        ] }) }
      }
      if (u.includes('generator=search')) {
        return { ok: true, json: async () => ({ query: { pages: { '8': {
          title: 'File:LL-Q188_(deu)-Natschoba-Hund.wav',
          imageinfo: [{ user: 'Natschoba', url: 'https://upload.wikimedia.org/wikipedia/commons/8/8/LL-Hund.wav', extmetadata: { LicenseShortName: { value: 'CC BY-SA 4.0' } } }],
        } } } }) }
      }
      if (u.includes('De-Hund2.ogg')) {
        return { ok: true, json: async () => ({ query: { pages: {
          '1': { title: 'File:De-Hund.ogg', imageinfo: [{ user: 'Kampy', url: 'https://upload.wikimedia.org/wikipedia/commons/a/aa/De-Hund.ogg', extmetadata: { LicenseShortName: { value: 'CC BY-SA 3.0' } } }] },
          '2': { title: 'File:De-Hund2.ogg', imageinfo: [{ user: 'Jeuwre', url: 'https://upload.wikimedia.org/wikipedia/commons/7/73/De-Hund2.ogg', extmetadata: { LicenseShortName: { value: 'CC BY-SA 4.0' } } }] },
          '3': { title: 'File:De-at-Hund.ogg', imageinfo: [{ user: 'DerbethBot', url: 'https://upload.wikimedia.org/wikipedia/commons/a/a7/De-at-Hund.ogg', extmetadata: { LicenseShortName: { value: 'CC BY 2.0 fr' } } }] },
        } } }) }
      }
      return { ok: true, json: async () => ({ query: { pages: { '1': {
        title: 'File:De-Hund.ogg',
        imageinfo: [{ user: 'Kampy', url: 'https://upload.wikimedia.org/wikipedia/commons/a/aa/De-Hund.ogg', extmetadata: { LicenseShortName: { value: 'CC BY-SA 3.0' } } }],
      } } } }) }
    }
    const body = await speakLookup({ lang: 'de', word: 'Hund' }, {}, fetchImpl, undefined)
    const names = body.items.filter(i => i.provider === 'wikimedia').map(i => i.url)
    expect(names.some(u => u.includes('De-Hund.ogg'))).toBe(true)
    expect(names.some(u => u.includes('De-Hund2.ogg'))).toBe(true)
    expect(names.some(u => u.includes('De-at-Hund.ogg'))).toBe(true)
    expect(names.some(u => u.includes('LL-Hund.wav'))).toBe(true)
  })
  it('consulta os provedores e omite a chave da resposta', async () => {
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
  it('alemão não espera Shtooka nem o dicionário inglês', async () => {
    const urls: string[] = []
    const fetchImpl = async (url: string) => { urls.push(String(url)); return { ok: true, json: async () => ({}) } }
    const body = await speakLookup({ lang: 'de', word: 'Hund' }, {}, fetchImpl, undefined)
    expect(urls.some(u => u.includes('openrussian') || u.includes('dictionaryapi'))).toBe(false)
    expect(body.providers.some(p => p.id === 'shtooka' || p.id === 'en-audio')).toBe(false)
  })
  it('russo só toca o mp3 do Shtooka quando o redirect e a licença batem', async () => {
    const audio = 'https://s3.eu-central-1.amazonaws.com/openrussian/audio/shtooka/0123456789abcdef0123456789abcdef.mp3'
    expect(shtookaAudioUrl(302, audio)).toBe(audio)
    expect(shtookaAudioUrl(200, audio)).toBeNull()
    expect(shtookaAudioUrl(302, `${audio}?X-Amz-Signature=1`)).toBeNull()
    expect(shtookaAudioUrl(302, 'https://tts.example/voz.mp3')).toBeNull()
    expect(shtookaLicense('Creative Commons BY')).toBe('CC BY')
    expect(shtookaLicense('Creative Commons BY-NC-SA')).toBe('CC BY-NC-SA')
    expect(shtookaLicense('todos os direitos')).toBe('')
    const mp3 = id3v23([
      txxx('LICENSE', 'Creative Commons BY', false),
      txxx('SWAC_SPEAK_NAME', 'Sergueï Sakhno', true),
    ])
    expect(parseShtookaId3(mp3)).toEqual({ lic: 'CC BY', user: 'Sergueï Sakhno' })
    expect(parseShtookaId3(id3v23([txxx('SWAC_SPEAK_NAME', 'Ana', false)]))).toBeNull()
    const fetchImpl = async (url: string) => {
      const u = String(url)
      if (u.includes('api.openrussian.org/read/ru/')) {
        return { status: 302, ok: false, headers: { get: (n: string) => n.toLowerCase() === 'location' ? audio : '' } }
      }
      if (u.includes('/openrussian/audio/shtooka/')) return { ok: true, status: 206, arrayBuffer: async () => mp3.slice().buffer }
      return { ok: true, json: async () => ({}) }
    }
    const body = await speakLookup({ lang: 'ru', word: 'собака' }, {}, fetchImpl, undefined)
    const clip = body.items.find(i => i.provider === 'shtooka')
    expect(clip?.lic).toBe('CC BY')
    expect(clip?.user).toBe('Sergueï Sakhno')
    expect(clip?.url).toBe(audio)
    expect(clip?.page).toBe('https://en.openrussian.org/ru/%D1%81%D0%BE%D0%B1%D0%B0%D0%BA%D0%B0')
    expect(body.providers.find(p => p.id === 'en-audio')).toBeUndefined()
    const yandex = async (url: string) => {
      if (String(url).includes('openrussian.org')) return { status: 302, ok: false, headers: { get: () => 'https://tts.example/voz.mp3' } }
      return { ok: true, json: async () => ({}) }
    }
    const dropped = await speakLookup({ lang: 'ru', word: 'дом' }, {}, yandex, undefined)
    expect(dropped.items.some(i => i.provider === 'shtooka')).toBe(false)
    expect(dropped.providers.find(p => p.id === 'shtooka')?.detail).toBe('sem gravação')
  })
  it('inglês UK/US entra com a licença do registro', async () => {
    expect(enLicense('BY 3.0 US')).toBe('CC BY 3.0 US')
    expect(enLicense('BY-SA 3.0')).toBe('CC BY-SA 3.0')
    expect(enLicense('All rights reserved')).toBe('')
    const rows = [{ phonetics: [
      { audio: 'https://api.dictionaryapi.dev/media/pronunciations/en/dog-uk.mp3', license: { name: 'BY 3.0 US' }, sourceUrl: 'https://commons.wikimedia.org/w/index.php?curid=1' },
      { audio: 'https://api.dictionaryapi.dev/media/pronunciations/en/dog-us.mp3', license: { name: 'BY-SA 3.0' }, sourceUrl: 'https://commons.wikimedia.org/w/index.php?curid=2' },
      { audio: 'https://evil.example/x.mp3', license: { name: 'BY 4.0' }, sourceUrl: 'https://commons.wikimedia.org/wiki/File:X' },
      { audio: 'https://api.dictionaryapi.dev/media/pronunciations/en/nope.mp3', license: { name: '' } },
    ] }]
    const parsed = parseEnAudio(rows)
    expect(parsed.map(i => i.user)).toEqual(['Reino Unido', 'Estados Unidos'])
    expect(parsed.map(i => i.lic)).toEqual(['CC BY 3.0 US', 'CC BY-SA 3.0'])
    const fetchImpl = async (url: string) => {
      if (String(url).includes('dictionaryapi.dev')) return { ok: true, status: 200, json: async () => rows }
      return { ok: true, json: async () => ({}) }
    }
    const body = await speakLookup({ lang: 'en', word: 'dog' }, {}, fetchImpl, undefined)
    expect(body.items.filter(i => i.provider === 'en-audio')).toHaveLength(2)
    expect(body.providers.find(p => p.id === 'shtooka')).toBeUndefined()
    const missing = async (url: string) => {
      if (String(url).includes('dictionaryapi.dev')) return { ok: false, status: 404, json: async () => ({}) }
      return { ok: true, json: async () => ({}) }
    }
    const none = await speakLookup({ lang: 'en', word: 'dog' }, {}, missing, undefined)
    expect(none.providers.find(p => p.id === 'en-audio')).toMatchObject({ ok: false, detail: 'sem gravação' })
  })
  it('segura rajada', () => {
    for (let i = 0; i < 40; i++) expect(allowSpeak(1_000)).toBe(true)
    expect(allowSpeak(1_000)).toBe(false)
    expect(allowSpeak(61_001)).toBe(true)
  })
})

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let o = 0
  for (const p of parts) { out.set(p, o); o += p.length }
  return out
}

function frame(id: string, body: Uint8Array): Uint8Array {
  const size = new Uint8Array(4)
  new DataView(size.buffer).setUint32(0, body.length)
  const name = new Uint8Array(4)
  for (let i = 0; i < 4; i++) name[i] = id.charCodeAt(i)
  return concat([name, size, new Uint8Array(2), body])
}

function txxx(desc: string, value: string, utf16: boolean): Uint8Array {
  const s = `${desc}\0${value}`
  if (!utf16) {
    const text = new Uint8Array(s.length)
    for (let i = 0; i < s.length; i++) text[i] = s.charCodeAt(i) & 0xff
    return frame('TXXX', concat([new Uint8Array([0]), text]))
  }
  const units = new Uint8Array(2 + s.length * 2)
  units[0] = 0xFF
  units[1] = 0xFE
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    units[2 + i * 2] = c & 0xff
    units[3 + i * 2] = (c >> 8) & 0xff
  }
  return frame('TXXX', concat([new Uint8Array([1]), units]))
}

function id3v23(frames: Uint8Array[]): Uint8Array {
  const payload = concat(frames)
  const n = payload.length
  const size = new Uint8Array([(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127])
  return concat([new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0]), size, payload])
}
