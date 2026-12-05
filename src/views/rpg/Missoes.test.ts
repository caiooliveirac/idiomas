import { describe, expect, it } from 'vitest'
import { LANGS } from '../../lib/languages'
import { emptyInventory } from '../../lib/rpg/items'
import { MISSOES } from '../../lib/rpg/packs/missoes'
import { enumerarCaminhos } from '../../lib/rpg/packs/missoes/caminhos'
import { abandonar, start, step } from '../../lib/rpg/quest'
import { cleanRun } from '../../lib/rpg/save'
import { storyOf, WORLD_CATALOG } from '../../lib/rpg/stories'
import { ESTADO_LABEL, edgeAssisted, edgeErrors, estadoMissao, markEdgeAssisted, markEdgeError, missoesPara, resolveChallengeEdge, tituloMissoes } from './Missoes'

describe('cartões das missões', () => {
  it('limita as missões à língua/região de estudo, inclusive nos 25 cadernos', () => {
    for (const { code } of LANGS) {
      const visiveis = missoesPara(code)
      expect(visiveis).toEqual(MISSOES.filter(m => m.lingua === code && m.regiao.startsWith(code + '-')))
    }
    expect(missoesPara('fr')).toHaveLength(5)
    expect(missoesPara('fr').every(m => m.id.startsWith('ms-fr-'))).toBe(true)
    expect(missoesPara('de')).toHaveLength(10)
    expect(tituloMissoes('fr')).toBe('Missões de Saint-Claire')
    expect(tituloMissoes('de')).toBe('Missões de Freiburg')
  })

  it('organiza as dez missões em dois grupos de cinco, sem perder cartões nem misturar cadernos', () => {
    const afazeres = missoesPara('de', 'Afazeres e ofícios')
    const conversa = missoesPara('de', 'Gente e conversa')
    expect(afazeres).toHaveLength(5)
    expect(conversa.map(m => m.id)).toEqual(['ms-vizinho', 'ms-malentendido', 'ms-perdido', 'ms-festa', 'ms-segredo'])
    expect(new Set([...afazeres, ...conversa])).toEqual(new Set(missoesPara('de')))
    expect(missoesPara('de')).toHaveLength(10)
    for (const { code } of LANGS.filter(l => l.code !== 'de' && l.code !== 'fr')) {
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

  it('formata o rótulo dos estados em português sem capitalizar a segunda palavra', () => {
    expect(ESTADO_LABEL.nova).toBe('Nova')
    expect(ESTADO_LABEL['em andamento']).toBe('Em andamento')
    expect(ESTADO_LABEL['concluída']).toBe('Concluída')
  })

  it('persiste ajuda e erros por passagem para impedir evidência independente após voltar, recarregar ou errar', () => {
    const def = storyOf('ms-entrega', 'A0')!.def
    const inv = emptyInventory()
    const recolheu = step(def, WORLD_CATALOG, start(def), inv, 'ms-entrega-recolher')
    expect(recolheu.ok).toBe(true)
    if (!recolheu.ok) return

    // 1) Sem ajuda e de primeira → passagem normal → evidência independente.
    expect(edgeAssisted(recolheu.run, 'ms-entrega-etiqueta')).toBe(false)
    expect(edgeErrors(recolheu.run, 'ms-entrega-etiqueta')).toBe(0)
    const idIndep = resolveChallengeEdge('ms-entrega-etiqueta', false, 1, true)
    expect(idIndep).toBe('ms-entrega-etiqueta')
    const rIndep = step(def, WORLD_CATALOG, recolheu.run, recolheu.inv, idIndep)
    expect(rIndep.ok && rIndep.evidencia?.tipo).toBe('independente')

    // 2) Pediu ajuda (tradução/texto/palavra), voltou e recarregou → continua assistida nesta passagem, sem contaminar a outra.
    const comAjudaSalva = cleanRun(def, JSON.parse(JSON.stringify(markEdgeAssisted(recolheu.run, 'ms-entrega-etiqueta'))))
    expect(edgeAssisted(comAjudaSalva, 'ms-entrega-etiqueta')).toBe(true)
    expect(edgeAssisted(comAjudaSalva, 'ms-entrega-confirmar')).toBe(false)
    const idAssist = resolveChallengeEdge('ms-entrega-etiqueta', edgeAssisted(comAjudaSalva, 'ms-entrega-etiqueta'), 1, true)
    expect(idAssist).toBe('ms-entrega-etiqueta-ajuda')
    const rAssist = step(def, WORLD_CATALOG, comAjudaSalva, recolheu.inv, idAssist)
    expect(rAssist.ok && rAssist.evidencia?.tipo).toBe('assistida')

    // 3) Errou antes de acertar (mesmo sem pedir tradução e mesmo após voltar/recarregar) → sempre assistida.
    const comErroSalvo = cleanRun(def, JSON.parse(JSON.stringify(markEdgeError(recolheu.run, 'ms-entrega-confirmar'))))
    expect(edgeErrors(comErroSalvo, 'ms-entrega-confirmar')).toBe(1)
    const idAposErro = resolveChallengeEdge('ms-entrega-confirmar', false, edgeErrors(comErroSalvo, 'ms-entrega-confirmar') + 1, true)
    expect(idAposErro).toBe('ms-entrega-confirmar-ajuda')
    const rErro = step(def, WORLD_CATALOG, comErroSalvo, recolheu.inv, idAposErro)
    expect(rErro.ok && rErro.evidencia?.tipo).toBe('assistida')
  })
})
