import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { forgetHuman, humanCredit, humanUrl, indexHuman, loadHuman, type HumanManifest } from './human'


const clip = { id: 892, file: 'human/892.mp3', user: 'CK', lic: 'CC BY-NC-ND 3.0', audioId: 1277 }

describe('gravação humana (D-77)', () => {
  it('monta a URL pública e o crédito, e recusa caminho fora da pasta', () => {
    expect(humanUrl('de', clip)).toBe('/audio/de/human/892.mp3')
    expect(humanCredit(clip)).toBe('voz: CK (CC BY-NC-ND 3.0)')
    expect(humanUrl('de', { file: '../manifest.json' })).toBeNull()
    expect(humanUrl('deu', clip)).toBeNull()
    expect(humanUrl('de', { file: 'human/nota.mp3' })).toBeNull()
  })

  it('indexa só clipe com licença e caminho válido', () => {
    const m: HumanManifest = {
      v: 1, lang: 'de', source: 'tatoeba', built: '2026-12-03',
      clips: [clip, { ...clip, id: 1, file: 'eleven/01-wohnung.mp3' }, { ...clip, id: 2, lic: '' }],
    }
    const ix = indexHuman(m)
    expect([...ix.keys()]).toEqual([892])
    expect(indexHuman({ ...m, source: 'outro' }).size).toBe(0)
  })

  it('baixa o manifesto uma vez', async () => {
    forgetHuman()
    let calls = 0
    const get = async () => { calls++; return { v: 1, lang: 'de', source: 'tatoeba', built: '2026-12-03', clips: [clip] } }
    expect((await loadHuman('de', get)).get(892)?.user).toBe('CK')
    await loadHuman('de', get)
    expect(calls).toBe(1)
    forgetHuman()
  })
})

const MAN = 'audio/de/human.json'

describe.skipIf(!existsSync(MAN))('mp3 humanos do alemão', () => {
  it('cada frase do manifesto é o arquivo original e existe no pacote', () => {
    const m = JSON.parse(readFileSync(MAN, 'utf8')) as HumanManifest
    const ids = new Set((JSON.parse(readFileSync('src/data/lang/packs/de.json', 'utf8')).tx as [number, string, string, string, number, string][]).map(r => r[4]))
    expect(m.lang).toBe('de')
    expect(m.source).toBe('tatoeba')
    expect(m.clips.length).toBeGreaterThan(20)
    for (const c of m.clips) {
      expect(ids.has(c.id)).toBe(true)
      expect(c.lic.length).toBeGreaterThan(2)
      const buf = readFileSync(`audio/de/${c.file}`)
      expect(createHash('sha256').update(buf).digest('hex')).toBe(c.sha256)
      expect(buf.length).toBe(c.bytes)
      expect(buf[0] === 0x49 || buf[0] === 0xff).toBe(true)
    }
  })
})
