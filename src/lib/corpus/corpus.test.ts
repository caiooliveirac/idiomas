import { describe, expect, it } from 'vitest'
import { corpusQueryString, dictationScore, liveUrlOk, liveVoices, searchCorpus } from './client'
import { attribution, itemUrl, SOURCES, sourceInfo } from './sources'

const sha = 'a'.repeat(64)
describe('Corpus Engine no cliente', () => {
  it('registro de fontes: Common Voice não é redistribuível; FLORES+ é só avaliação', () => {
    expect(sourceInfo('commonvoice')?.redistribute).toBe(false)
    expect(sourceInfo('forvo')?.redistribute).toBe(false)
    expect(sourceInfo('shtooka')?.redistribute).toBe(false)
    expect(sourceInfo('shtooka')?.status).toBe('ativo')
    expect(sourceInfo('flores_plus')?.role).toBe('eval')
    expect(new Set(SOURCES.map(s => s.id)).size).toBe(SOURCES.length)
    for (const s of SOURCES) expect(s.license).toBeTruthy()
  })
  it('crédito e link sem depender do Tatoeba', () => {
    expect(attribution({ source: 'tatoeba', item: '123', license: 'CC BY 2.0 FR', author: 'ana' })).toBe('Tatoeba #123, ana · CC BY 2.0 FR')
    expect(itemUrl({ source: 'tatoeba', item: '123', license: '' })).toBe('https://tatoeba.org/sentences/show/123')
    expect(attribution({ source: 'fleurs', item: 'de_de/train/9', license: 'CC BY 4.0' })).toBe('FLEURS · CC BY 4.0')
  })
  it('monta a busca e filtra áudio sem licença ou fora de /media', async () => {
    expect(corpusQueryString({ lang: 'de', audio: true, maxWords: 12, lemma: ['abhängen'] })).toBe('lang=de&lemma=abh%C3%A4ngen&audio=1&maxWords=12')
    const items = await searchCorpus({ lang: 'de' }, async () => ({ items: [{ id: 'de:1', text: 'x', translations: [], provenance: [], recordings: [
      { id: sha, src: `/media/corpus/de/fleurs/aa/${sha}.mp3`, license: 'CC BY 4.0', source: 'fleurs' },
      { id: sha, src: 'https://evil/x.mp3', license: 'CC BY 4.0', source: 'fleurs' },
      { id: sha, src: `/media/corpus/de/fleurs/aa/${sha}.mp3`, license: '', source: 'fleurs' }] }] }))
    expect(items[0].recordings).toHaveLength(1)
    expect(await searchCorpus({ lang: 'de' }, async () => { throw new Error('sem rede') })).toEqual([])
  })
  it('voz ao vivo só toca host permitido', async () => {
    expect(liveUrlOk('https://apifree.forvo.com/audio/a.mp3')).toBe(true)
    expect(liveUrlOk('https://upload.wikimedia.org/wikipedia/commons/a/a.ogg')).toBe(true)
    expect(liveUrlOk('https://tatoeba.org/en/audio/download/230641')).toBe(true)
    expect(liveUrlOk('https://s3.eu-central-1.amazonaws.com/openrussian/audio/shtooka/0123456789abcdef0123456789abcdef.mp3')).toBe(true)
    expect(liveUrlOk('https://s3.eu-central-1.amazonaws.com/openrussian/audio/shtooka/0123456789abcdef0123456789abcdef.mp3?X-Amz-Signature=1')).toBe(false)
    expect(liveUrlOk('https://s3.eu-central-1.amazonaws.com/openrussian/audio/other/0123456789abcdef0123456789abcdef.mp3')).toBe(false)
    expect(liveUrlOk('https://api.dictionaryapi.dev/media/pronunciations/en/dog-uk.mp3')).toBe(true)
    expect(liveUrlOk('https://api.dictionaryapi.dev/media/pronunciations/de/hund.mp3')).toBe(false)
    expect(liveUrlOk('https://api.dictionaryapi.dev/media/pronunciations/en/dog-uk.mp3?x=1')).toBe(false)
    expect(liveUrlOk('https://evil.example/a.mp3')).toBe(false)
    expect(liveUrlOk('http://apifree.forvo.com/a.mp3')).toBe(false)
    const j = await liveVoices('de', 'Hund', async () => ({ items: [
      { provider: 'forvo', url: 'https://apifree.forvo.com/audio/a.mp3', user: 'ana', lic: 'Forvo', page: 'https://forvo.com/word/Hund/#de' },
      { provider: 'forvo', url: 'https://evil.example/a.mp3', user: 'x', lic: 'Forvo', page: 'https://forvo.com/word/Hund/' },
      { provider: 'wikimedia', url: 'https://upload.wikimedia.org/wikipedia/commons/a/a.ogg', user: 'k', lic: 'CC BY-SA 4.0', page: 'javascript:alert(1)' },
    ], providers: [{ id: 'forvo', ok: true, detail: '' }] }))
    expect(j.items).toHaveLength(2)
    expect(j.items[1].page).toBe('')
    const shtooka = 'https://s3.eu-central-1.amazonaws.com/openrussian/audio/shtooka/0123456789abcdef0123456789abcdef.mp3'
    const uk = 'https://api.dictionaryapi.dev/media/pronunciations/en/dog-uk.mp3'
    const more = await liveVoices('ru', 'собака', async () => ({ items: [
      { provider: 'shtooka', url: shtooka, user: 'Sakhno', lic: 'CC BY', page: 'https://en.openrussian.org/ru/%D1%81%D0%BE%D0%B1%D0%B0%D0%BA%D0%B0' },
      { provider: 'shtooka', url: 'https://s3.eu-central-1.amazonaws.com/openrussian/audio/tts/abcd.mp3', user: 'x', lic: 'CC BY', page: '' },
      { provider: 'en-audio', url: uk, user: 'Reino Unido', lic: 'CC BY 3.0 US', page: 'https://commons.wikimedia.org/w/index.php?curid=1' },
      { provider: 'outro', url: uk, user: 'x', lic: 'CC BY', page: '' },
    ], providers: [] }))
    expect(more.items.map(i => i.provider)).toEqual(['shtooka', 'en-audio'])
    expect(more.items[0].page).toContain('en.openrussian.org')
  })
  it('nota do ditado por palavra, na ordem', () => {
    expect(dictationScore('Es hängt vom Wetter ab.', 'es hängt vom wetter ab').score).toBe(1)
    const r = dictationScore('Es hängt vom Wetter ab.', 'es hängt wetter')
    expect(r.score).toBeCloseTo(0.6)
    expect(r.missed).toEqual(['vom', 'ab'])
  })
})
