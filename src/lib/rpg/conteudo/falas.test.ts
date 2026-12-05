// Relatório de falas e áudio. GRAVAR=1 npm run conteudo regrava docs/conteudo/falas-e-audio.md.
import { describe, expect, it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { PACKS } from '../stories'
import { PACOTES_JSON } from './registro'
import { coberturaAudio, falasDoJogo, semChunk } from './falas'
import de from '../../../../audio/de/npc/script.json'
import fr from '../../../../audio/fr/npc/script.json'

const clips = [...(de as any).clips, ...(fr as any).clips]
const falas = falasDoJogo(PACKS)
const cob = coberturaAudio(falas, clips)
const emDado = new Set(Object.keys(PACOTES_JSON))
const faltaChunk = semChunk(falas)

describe('falas e áudio', () => {
  it('lista as falas do jogo inteiro', () => {
    expect(falas.length).toBeGreaterThan(300)
    expect(new Set(falas.map(f => f.chave)).size).toBe(falas.length)
  })

  it('pacote em dado nunca perde áudio pago: nenhuma fala com mp3 mudou de texto', () => {
    for (const c of cob.filter(x => emDado.has(x.pack))) expect(c.mudou, c.pack).toEqual([])
  })

  it('pacote em dado: toda fala contém um chunk de cada unidade que ensina (regra 2)', () => {
    expect(faltaChunk.filter(x => emDado.has(x.split('/')[0]))).toEqual([])
  })

  it('relatório', () => {
    const tot = cob.reduce((a, c) => ({ t: a.t + c.total, m: a.m + c.comMp3, x: a.x + c.mudou.length }), { t: 0, m: 0, x: 0 })
    const linhas = cob.map(c => `| ${c.pack}${emDado.has(c.pack) ? ' (dado)' : ''} | ${c.total} | ${c.comMp3} | ${c.mudou.length} | ${c.total - c.comMp3 - c.mudou.length} |`)
    const md = [
      '# Falas e áudio do RPG',
      '',
      'Gerado por `GRAVAR=1 npx vitest run src/lib/rpg/conteudo/falas.test.ts` (não edite à mão). O mp3 dirigido é achado pela chave `<pack>/<fala>/<faixa>` (ou `memoria/<npc>/<fato>`) e pelo texto exato em `audio/<lang>/npc/script.json`.',
      '',
      `Total: ${tot.t} falas, ${tot.m} com mp3 que toca, ${tot.x} com mp3 de texto antigo (o áudio pago deixou de tocar), ${tot.t - tot.m - tot.x} sem mp3.`,
      '',
      '| Pacote | Falas | Com mp3 | Texto mudou | Sem mp3 |',
      '|---|---:|---:|---:|---:|',
      ...linhas,
      '',
      '## Áudio pago que deixou de tocar (texto mudou depois do mp3)',
      '',
      ...(cob.flatMap(c => c.mudou).map(k => `- \`${k}\``)),
      ...(cob.some(c => c.mudou.length) ? [] : ['Nenhum.']),
      '',
      `## Falas sem chunk da unidade que dizem ensinar (${faltaChunk.length})`,
      '',
      'Regra 2 de `docs/rpg-arquiteto-falas.md`. Vale como portão só para pacotes em dado; nos pacotes em código é lista de conserto.',
      '',
      ...faltaChunk.map(x => `- ${x}`),
      '',
    ].join('\n')
    if ((globalThis as any).process?.env?.GRAVAR) writeFileSync('docs/conteudo/falas-e-audio.md', md)
    expect(tot.t).toBe(falas.length)
  })
})
