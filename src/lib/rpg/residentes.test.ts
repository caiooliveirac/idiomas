import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DE_WORLD } from '../world/worlds'
import { LUGARES } from './routines'
import { WORLD_NPCS } from './stories'
import {
  RESIDENTES_PATH, VISITANTE, anotarEscuta, criarResidentes, decidirFavor, gerarResidente, lembrancasDe,
  loadResidentes, reencontro, residenteAgora, saveResidentes, visitanteAgora,
} from './residentes'

const segunda = new Date(2026, 11, 7, 11)
const data = (dias: number, hora = 11) => new Date(2026, 11, 7 + dias, hora)
const chave = `id:local/${RESIDENTES_PATH}`

beforeEach(() => {
  const docs = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => docs.get(key) ?? null,
    setItem: (key: string, value: string) => docs.set(key, value),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('moradora de Freiburg', () => {
  it('gera uma identidade estável por seed e varia nome, ofício e endereço', () => {
    expect(criarResidentes('bairro', segunda).moradora).toEqual(criarResidentes('bairro', data(5)).moradora)
    const perfis = Array.from({ length: 60 }, (_, i) => gerarResidente(`bairro-${i}`))
    expect(new Set(perfis.map(p => p.id)).size).toBe(perfis.length)
    for (const campo of ['nome', 'oficio', 'endereco'] as const) {
      expect(new Set(perfis.map(p => p[campo])).size).toBeGreaterThan(1)
    }
    const elenco = [...Object.values(WORLD_NPCS).map(n => n.nome), ...Object.values(DE_WORLD.roleName), ...DE_WORLD.missionNpcs.map(n => n.name)].join(' ')
    for (const pessoa of [...perfis, VISITANTE]) {
      const sobrenome = pessoa.nome.split(' ').at(-1)
      expect(elenco).not.toContain(sobrenome)
      expect(WORLD_NPCS[pessoa.id]).toBeUndefined()
    }
  })

  it('muda de lugar na semana e sempre oferece um próximo horário e um endereço acessível', () => {
    const st = criarResidentes('bairro', segunda)
    const trabalho = residenteAgora(st, segunda)
    expect(trabalho.onde.lugar).toBe(trabalho.trabalho)
    expect(residenteAgora(st, data(1, 23)).onde.lugar.id).toBe('casa')
    expect(residenteAgora(st, data(5)).onde.lugar.id).toBe('cafe')
    expect(residenteAgora(st, data(6, 15)).onde.lugar.id).toBe('stadtgarten')
    for (let hora = 0; hora < 7 * 24; hora++) {
      const agora = data(0, hora)
      const encontro = residenteAgora(st, agora)
      expect(encontro.moradora).toEqual(st.moradora)
      expect(encontro.onde.lugar).toBe(LUGARES[encontro.onde.lugar.id])
      expect(encontro.volta.getTime()).toBeGreaterThan(agora.getTime())
      expect(residenteAgora(st, encontro.volta).onde.lugar).toBe(encontro.trabalho)
    }
  })

  it('mantém o perfil confirmado de uma tabela anterior e deriva um lugar se o ateliê sair do catálogo', async () => {
    const st = criarResidentes('tabela-v1', segunda)
    const moradora = { id: 'cidade-moradora-v1', nome: 'Rita Mock', oficio: 'calígrafa', endereco: 'Gerberau, porta verde', trabalho: 'atelier-v1' }
    expect(gerarResidente(st.seed)).not.toEqual(moradora)
    localStorage.setItem(chave, JSON.stringify({ ...st, moradora }))
    const lido = await loadResidentes(data(9))
    expect(lido.moradora).toEqual(moradora)
    const atual = residenteAgora(lido, data(9))
    expect(atual.onde).toMatchObject({ npc: moradora.id, lugar: LUGARES.gerberau })
    expect(atual.moradora).toEqual(moradora)
  })

  it('lembra dos dois ramos depois de dias sem jogar, com ofertas próprias e ajuda registrada', () => {
    const st = criarResidentes('bairro', segunda)
    const fez = decidirFavor(st, 'feito', segunda, true)
    const recusou = decidirFavor(st, 'recusado', segunda, false)
    expect(reencontro(st)).toBeNull()
    expect(reencontro(fez)).toMatchObject({ rotulo: 'Ver a cópia do mapa', fala: { de: expect.stringContaining('Abzug') } })
    expect(reencontro(recusou)).toMatchObject({ rotulo: 'Conhecer o cantinho dela', fala: { de: expect.stringContaining('Lieblingsplatz') } })
    expect(lembrancasDe(fez, st.moradora.id)).toEqual([{ dia: 1, fato: 'feito:cidade-quadro' }])
    expect(lembrancasDe(recusou, st.moradora.id)).toEqual([{ dia: 1, fato: 'recusou:cidade-quadro' }])
    expect(lembrancasDe(recusou, VISITANTE.id)).toEqual([])
    expect(fez.favor?.assistida).toBe(true)
    expect(residenteAgora(recusou, data(38)).moradora).toEqual(st.moradora)
    expect(decidirFavor(recusou, 'recusado', data(38), true)).toBe(recusou)
    const ajudouDepois = decidirFavor(recusou, 'feito', data(38), true)
    expect(reencontro(ajudouDepois)).toEqual(reencontro(fez))
    expect(lembrancasDe(ajudouDepois, st.moradora.id)).toHaveLength(2)
    expect(decidirFavor(ajudouDepois, 'recusado', data(39), false)).toBe(ajudouDepois)
  })
})

describe('caderno do visitante', () => {
  it('abre por duas datas, volta na quinzena e oferece a mesma anotação pelo recado após longa ausência', () => {
    const st = criarResidentes('bairro', segunda)
    const dataCivil = (dias: number) => data(dias, 0)
    expect(visitanteAgora(st, segunda)).toEqual({ tipo: 'presente', data: dataCivil(1) })
    expect(visitanteAgora(st, data(1, 23)).tipo).toBe('presente')
    expect(visitanteAgora(st, data(2, 0))).toEqual({ tipo: 'recado', data: dataCivil(14) })
    expect(visitanteAgora(st, data(109))).toEqual({ tipo: 'recado', data: dataCivil(112) })
    expect(visitanteAgora(st, data(112)).tipo).toBe('presente')
    expect(visitanteAgora(st, data(-1))).toEqual({ tipo: 'recado', data: dataCivil(0) })
    for (const dia of [0, 2, 14, 109, -1]) {
      const s = criarResidentes('bairro', segunda)
      expect(visitanteAgora(s, data(dia)).data.getTime()).toBeGreaterThanOrEqual(dataCivil(dia).getTime())
      const escrita = anotarEscuta(s, 'baechle', true)
      expect(escrita.visita.anotacao).toEqual({ escuta: 'baechle', assistida: true })
      expect(anotarEscuta(escrita, 'stadtgarten', false)).toBe(escrita)
    }
  })
})

it('cria uma seed uma vez, preserva decisões concorrentes e reabre o save após reload', async () => {
  const [primeiro, segundo] = await Promise.all([loadResidentes(segunda), loadResidentes(data(2))])
  expect(primeiro.seed).toBeTruthy()
  expect(segundo).toEqual(primeiro)
  await Promise.all([
    saveResidentes(data(10), s => decidirFavor(s, 'recusado', data(10), false)),
    saveResidentes(data(10), s => anotarEscuta(s, 'stadtgarten', true)),
  ])

  vi.resetModules()
  const depois = await import('./residentes')
  const lido = await depois.loadResidentes(data(13))
  expect(lido.seed).toBe(primeiro.seed)
  expect(lido.moradora).toEqual(primeiro.moradora)
  expect(lido.visita).toEqual({ inicio: primeiro.visita.inicio, anotacao: { escuta: 'stadtgarten', assistida: true } })
  expect(depois.lembrancasDe(lido, lido.moradora.id)).toEqual([{ fato: 'recusou:cidade-quadro', dia: 1 }])
})
