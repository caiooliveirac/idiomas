import { describe, expect, it } from 'vitest'
import { LANGS } from '../../lib/languages'
import { emptyInventory } from '../../lib/rpg/items'
import { MISSOES } from '../../lib/rpg/packs/missoes'
import { enumerarCaminhos } from '../../lib/rpg/packs/missoes/caminhos'
import { abandonar, start, step } from '../../lib/rpg/quest'
import { cleanRun } from '../../lib/rpg/save'
import { storyOf, WORLD_CATALOG } from '../../lib/rpg/stories'
import { estadoMissao, missoesPara } from './Missoes'

describe('cartões das missões', () => {
  it('limita as missões à língua/região de estudo, inclusive nos 25 cadernos', () => {
    for (const { code } of LANGS) {
      const visiveis = missoesPara(code)
      expect(visiveis).toEqual(MISSOES.filter(m => m.lingua === code && m.regiao.startsWith(code + '-')))
    }
    expect(missoesPara('fr')).toEqual([])
  })

  it('organiza as dez missões em dois grupos de cinco, sem perder cartões nem misturar cadernos', () => {
    const afazeres = missoesPara('de', 'Afazeres e ofícios')
    const conversa = missoesPara('de', 'Gente e conversa')
    expect(afazeres).toHaveLength(5)
    expect(conversa.map(m => m.id)).toEqual(['ms-vizinho', 'ms-malentendido', 'ms-perdido', 'ms-festa', 'ms-segredo'])
    expect(new Set([...afazeres, ...conversa])).toEqual(new Set(missoesPara('de')))
    expect(missoesPara('de')).toHaveLength(10)
    for (const { code } of LANGS.filter(l => l.code !== 'de')) {
      expect(missoesPara(code, 'Afazeres e ofícios')).toEqual([])
      expect(missoesPara(code, 'Gente e conversa')).toEqual([])
    }
  })

  it.each(MISSOES)('$id indica nova, em andamento, concluída e a rota salva', m => {
    const def = storyOf(m.id, 'A0')!.def
    const inv = emptyInventory()
    expect(estadoMissao(m, start(def), inv)).toBe('nova')
    const paths = enumerarCaminhos(def, WORLD_CATALOG, inv, [{}])
    const caminho = paths.find(c => c.passagens.length >= 2)!
    const first = step(def, WORLD_CATALOG, start(def), inv, caminho.passagens[0])
    expect(first.ok).toBe(true)
    expect(estadoMissao(m, first.run, first.inv)).toBe('em andamento')
    if (first.inv.ops.length || first.run.flags.length || first.run.evidencias.length)
      expect(estadoMissao(m, abandonar(def, first.run), first.inv)).toBe('em andamento')
    for (const c of paths) {
      const run = cleanRun(def, JSON.parse(JSON.stringify(c.run)))
      expect(estadoMissao(m, run, c.inv)).toBe('concluída')
      expect(m.finais[run.no]).toBeTruthy()
    }
  })
})
