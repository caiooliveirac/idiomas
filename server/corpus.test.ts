import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkRecording, checkSentence, mediaKey, mediaPath, parseQuery, sentencesSql } from './corpus.mjs'
import { loadBundle } from '../scripts/corpus/load.mjs'

const sha = 'ab' + 'c'.repeat(62)
const key = `corpus/de/fleurs/ab/${sha}.mp3`

describe('mídia do corpus', () => {
  it('aceita só a chave canônica, dentro da pasta', () => {
    expect(mediaKey(`/media/${key}`)).toBe(key)
    expect(mediaPath('/srv/m', key)).toBe(`/srv/m/${key}`)
    expect(mediaKey('/media/corpus/de/fleurs/ab/../../x.mp3')).toBeNull()
    expect(mediaKey(`/media/corpus/de/fleurs/zz/${sha}.mp3`)).toBeNull()
    expect(mediaPath('/srv/m', `corpus/de/fleurs/cd/${sha}.mp3`)).toBeNull() // prefixo não bate com o sha
    expect(mediaPath('', key)).toBeNull()
    expect(mediaKey(`/media/${key.replace('.mp3', '.html')}`)).toBeNull()
  })
})

const sent = {
  id: 'de:0123456789abcdef', lang: 'de', text: 'Es hängt vom Wetter ab.', norm: 'es hängt vom wetter ab', n_words: 5,
  lemmas: ['es', 'abhängen'], max_rank: 900, unknown: 0, grammar: [], cefr: 'A2', difficulty: 0.3, quality: 0.9,
  provenance: [{ source_id: 'fleurs', source_item: 'de_de/train/1', license: 'CC BY 4.0', url: '', author: '', kind: 'original' }],
  translations: [{ id: 'de:0123456789abcdef>pt:1', lang: 'pt', text: 'Depende do tempo.', source_id: 'fleurs', source_item: 'pt_br/1', license: 'CC BY 4.0', kind: 'original' }],
}

describe('validação do lote', () => {
  it('frase sem proveniência não entra', () => {
    expect(checkSentence(sent)?.translations).toHaveLength(1)
    expect(checkSentence({ ...sent, provenance: [] })).toBeNull()
    expect(checkSentence({ ...sent, id: 'nl:0123' })).toBeNull()
  })
  it('gravação precisa de licença, chave coerente com o sha e alvo', () => {
    const rec = { id: sha, lang: 'de', sentence_id: sent.id, source_id: 'fleurs', source_item: 'x.wav', license: 'CC BY 4.0', bytes: 10, object_key: key }
    expect(checkRecording(rec)?.mime).toBe('audio/mpeg')
    expect(checkRecording({ ...rec, license: '' })).toBeNull()
    expect(checkRecording({ ...rec, object_key: key.replace('/de/', '/nl/') })).toBeNull()
    expect(checkRecording({ ...rec, sentence_id: null, word: null })).toBeNull()
  })
})

describe('busca pedagógica', () => {
  it('filtra e nunca lê a avaliação', () => {
    const f = parseQuery(new URLSearchParams('lang=de&lemma=abhängen,Wetter&grammar=sub:weil&audio=1&maxRank=3000&limit=99&exclude=de:1,nl:2'))
    expect(f.limit).toBe(50)
    expect(f.exclude).toEqual(['de:1'])
    const { sql, params } = sentencesSql(f)
    expect(sql).not.toMatch(/corpus_eval/)
    expect(sql).toMatch(/lemmas && \$2/)
    expect(params[0]).toBe('de')
    expect(params.at(-1)).toBe(50)
    expect(() => parseQuery(new URLSearchParams('lang=deu'))).toThrow()
  })
})

describe('carregador', () => {
  it('é idempotente, copia a mídia uma vez e tira da avaliação o que vazou', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'bundle-'))
    const media = mkdtempSync(join(tmpdir(), 'media-'))
    const bytes = Buffer.from('ID3 falso')
    const h = createHash('sha256').update(bytes).digest('hex')
    const k = `corpus/de/fleurs/${h.slice(0, 2)}/${h}.mp3`
    mkdirSync(join(dir, 'media', k, '..'), { recursive: true })
    writeFileSync(join(dir, 'media', k), bytes)
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ source: 'fleurs', lang: 'de', version: 't', params: {}, import_id: 'fleurs-de-t-1', counts: {} }))
    writeFileSync(join(dir, 'sentences.jsonl'), JSON.stringify(sent) + '\n')
    writeFileSync(join(dir, 'eval.jsonl'), JSON.stringify({ id: 'de:ffff', lang: 'de', text: 'Andere.', norm: 'andere', source_id: 'fleurs', source_item: 'de_de/test/9', license: 'CC BY 4.0' }) + '\n')
    writeFileSync(join(dir, 'recordings.jsonl'), JSON.stringify({ id: h, lang: 'de', sentence_id: sent.id, source_id: 'fleurs', source_item: 'a.wav', license: 'CC BY 4.0', bytes: bytes.length, object_key: k }) + '\n')
    const calls: string[] = []
    const q = async (sql: string) => { calls.push(sql); return { rowCount: sql.includes('INSERT INTO corpus_recording') ? 1 : 0, rows: [] } }
    const a = await loadBundle(dir, q, media)
    expect(a).toMatchObject({ sentences: 1, eval: 1, translations: 1, recordings: 1, media_copied: 1, rejected: 0 })
    expect(readFileSync(join(media, k))).toEqual(bytes)
    expect(calls.some(s => /DELETE FROM corpus_sentence s USING corpus_eval_sentence/.test(s))).toBe(true)
    expect(calls.every(s => !/INSERT/.test(s) || /ON CONFLICT/.test(s))).toBe(true)
    const b = await loadBundle(dir, q, media)
    expect(b.media_copied).toBe(0)
    expect(existsSync(join(media, k))).toBe(true)
  })
})
