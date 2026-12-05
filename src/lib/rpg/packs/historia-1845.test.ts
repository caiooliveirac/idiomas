import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeEvent } from '../../events'
import { xpFor } from '../../game/economy'
import * as db from '../../store'
import { applyOp, count, emptyInventory } from '../items'
import { ajuda, restaurar } from '../quest'
import { BONDS_PATH, INV_PATH, PROV_PATH, SKILLS_PATH, questPath } from '../save'
import { PILOT_ID, WORLD_CATALOG, storyOf } from '../stories'
import { validate } from '../validate'
import {
  ACOES_1845 as A, CANHOTO_1845, FATO_1845, FONTES_1845, NOS_1845 as N, PISTAS_1845,
  QUEST_1845, REGISTRO_1845, VISITA_1845_PATH, acaoVisita1845, evento1845, loadVisita1845,
  novaVisita1845, opcoes1845, quest1845, saveVisita1845, type Visita1845,
} from './historia-1845'

const docs = vi.hoisted(() => new Map<string, unknown>())
vi.mock('../../store', () => ({
  get: vi.fn(async (path: string) => structuredClone(docs.get(path) ?? null)),
  setNow: vi.fn(async (path: string, data: unknown) => { docs.set(path, structuredClone(data)) }),
}))

const def = quest1845()
const agora = Date.parse('2026-12-04T23:30:00Z')
const acao = (v: Visita1845, id: string) => acaoVisita1845(def, v, id, {}, agora)
const entra = (level: Visita1845['level'] = 'A0') => acao(novaVisita1845(def, level), A.entrar)
const anota = (v: Visita1845, fonte: string) => acao(acao(v, `${fonte}-abrir`), `${fonte}-anotar`)
const lerFontes = (v: Visita1845) => [N.aviso, N.porte, N.testemunho].reduce(anota, v)
const decide = (v: Visita1845) => acao(lerFontes(v), A.cruzar)
const observa = (v: Visita1845) => acao(acao(v, A.acompanhar), A.anotarObservacao)
const voltar = (v: Visita1845) => {
  const [opcao] = opcoes1845(def, v)
  expect(opcao!.edge.viagem?.para).toBe(def.casa)
  return acao(v, opcao!.edge.id)
}
const despacharObservando = (v: Visita1845) => {
  const opcao = opcoes1845(def, v).find(o => o.edge.para === N.trem && !o.bloqueio)
  expect(opcao).toBeDefined()
  return acao(v, opcao!.edge.id)
}

beforeEach(() => { docs.clear(); vi.clearAllMocks() })

describe('A encomenda de 1845', () => {
  it('faz as três fontes convergirem e valida o grafo sem condições externas', () => {
    expect(validate(def, WORLD_CATALOG).erros).toEqual([])
    expect(FATO_1845).toMatchObject({ id: 'F1845-02', fonte: expect.stringContaining('#180') })
    for (const f of Object.values(FONTES_1845)) {
      expect(f.falas.A0.de.length).toBeLessThan(f.falas.B1.de.length)
      expect(f.falas.A0.pt).not.toBe(f.falas.A0.de)
    }
    expect(() => acao(anota(entra(), N.porte), A.cruzar)).toThrow('falta descobrir')
    const v = decide(entra('B1'))
    expect(v.run.flags).toEqual([PISTAS_1845.aviso, PISTAS_1845.porte, PISTAS_1845.testemunho])
    expect(v.run.checkpoint).toBe(N.despacho)
    expect(v.run.evidencias).toEqual([])
  })

  it('revisão #311: a procedência guarda a data local do aparelho, não a UTC', () => {
    const tarde = new Date(2026, 11, 5, 23, 30).getTime() // 23h30 locais: em UTC-3 a data UTC já é dia 6
    const v = acaoVisita1845(def, acaoVisita1845(def, decide(entra('A0')), A.despachar, {}, tarde), 'historia-1845-retornar-trem', {}, tarde).prov
    expect(v[REGISTRO_1845].quando).toBe('2026-12-05')
  })

  it.each(['A0', 'B1'] as const)('despacha por leitura %s e só registra compreensão após o retorno, sem XP', level => {
    const v = acao(decide(entra(level)), A.despachar)
    expect(v.run.no).toBe(N.trem)
    expect(v.run.evidencias).toMatchObject([{ tipo: 'independente' }])
    expect(evento1845(v)).toBeNull()
    const resultado = voltar(v)
    expect(resultado.run).toMatchObject({ no: N.voltouTrem, terminada: true })
    expect(resultado.prov[REGISTRO_1845]).toMatchObject({ lugar: 'Arquivo de Freiburg', quest: QUEST_1845 })
    expect(count(resultado.inv, REGISTRO_1845)).toBe(1)
    const e = evento1845(resultado)!
    expect(e).toMatchObject({ lang: 'de', t: agora, hints: 0, meta: { tipo: 'independente' } })
    expect(xpFor(makeEvent(e, 'de', agora))).toBe(0)
  })

  it('mantém as caixas no depósito, com consequência distinta e sem alegar leitura avaliada', () => {
    const fim = voltar(acao(decide(entra()), A.guardar))
    expect(fim.run.no).toBe(N.voltouDeposito)
    expect(def.nos.find(n => n.id === fim.run.no)?.objetivo).toContain('perdeu este embarque')
    expect(fim.prov[REGISTRO_1845]).toBeDefined()
    expect(evento1845(fim)).toBeNull()
  })

  it('conclui por observação a partir de A0, saldo zero e sem itens, skills ou diálogo', () => {
    const v = entra()
    expect(v.inv).toEqual(emptyInventory())
    const ausentes = Object.values(FONTES_1845).flatMap(f => f.npc ? [f.npc] : [])
    const triagem = acaoVisita1845(def, v, A.acompanhar, { ausentes })
    const visto = acao(triagem, A.anotarObservacao)
    expect(visto.run.flags).not.toContain(PISTAS_1845.testemunho)
    const fim = voltar(despacharObservando(visto))
    expect(fim.run).toMatchObject({ no: N.voltouTrem, terminada: true })
    expect(evento1845(fim)).toBeNull()
    expect(count(fim.inv, 'euro')).toBe(0)
    expect(count(fim.inv, CANHOTO_1845)).toBe(0)
  })

  it('recupera a entrega recusada no checkpoint, mesmo se o canhoto for perdido', () => {
    const v = decide(entra())
    const perdeu = applyOp(v.inv, { id: 'teste-perda', kind: 'descartar', remove: { [CANHOTO_1845]: 1 } }, WORLD_CATALOG)
    expect(perdeu.ok).toBe(true)
    if (perdeu.ok === false) throw new Error(perdeu.motivo)
    const recusada = acao({ ...v, inv: perdeu.inv }, A.errar)
    expect(recusada.run).toMatchObject({ no: N.recusa, terminada: false })
    const [recuperar] = opcoes1845(def, recusada)
    const retoma = acao(recusada, recuperar!.edge.id)
    expect(retoma.run).toEqual(restaurar(recusada.run))
    const fim = voltar(acao(acao(retoma, A.cruzar), A.despachar))
    expect(fim.run.no).toBe(N.voltouTrem)
    expect(count(fim.inv, CANHOTO_1845)).toBe(0)
    expect(evento1845(fim)?.meta?.tipo).toBe('assistida')
  })

  it('preserva os cinco degraus de ajuda e classifica como assistida a leitura com glosa em outro nó', () => {
    let v = entra()
    for (let n = 1; n <= 5; n++) {
      const h = ajuda(def, v.run)
      expect(h.nivel).toBe(n)
      v = { ...v, run: h.run }
      expect(v.run.evidencias).toEqual([])
    }
    const fim = voltar(acao(decide(v), A.despachar))
    const e = evento1845(fim)!
    expect(e).toMatchObject({ hints: 1, meta: { tipo: 'assistida' } })
    expect(xpFor(makeEvent(e, 'de', agora))).toBe(0)
  })

  it('retoma do mesmo nó após fechar, conserva o presente e reabre o resultado com a mesma procedência', async () => {
    const presente = new Map<string, unknown>([
      [INV_PATH, { items: { euro: 19, 'pao-form': 1 }, ops: ['pao:obter'] }],
      [BONDS_PATH, { dia: 7, bonds: { luna: { companheiro: true } }, memorias: { keller: ['agradeceu'] } }],
      [questPath(PILOT_ID), { no: 'banca', flags: ['viu-o-mapa'] }],
      [PROV_PATH, { 'pao-form': { quando: '2026-12-03', quest: 'pao-3' } }],
      [SKILLS_PATH, { investigacao: ['pao:pesar'] }],
    ])
    for (const [path, data] of presente) docs.set(path, data)
    const naFonte = acao(anota(entra(), N.aviso), `${N.porte}-abrir`)
    const { visita: salvo } = await saveVisita1845(def, naFonte)
    const reaberto = await loadVisita1845(def)
    expect(reaberto).toEqual(salvo)
    expect(reaberto?.run.no).toBe(N.porte)
    expect(await storyOf(QUEST_1845, 'B1')?.visita?.loadRun()).toEqual(salvo.run)
    const naMesa = acao(reaberto!, `${N.porte}-anotar`)
    const fim = voltar(acao(acao(anota(naMesa, N.testemunho), A.cruzar), A.despachar))
    await saveVisita1845(def, fim)
    const retorno = (await loadVisita1845(def))!
    expect(retorno.run.no).toBe(N.voltouTrem)
    expect(retorno.level).toBe('A0')
    expect(evento1845(retorno)).toEqual(evento1845(fim))
    expect(retorno.prov[REGISTRO_1845]).toEqual(fim.prov[REGISTRO_1845])
    expect(vi.mocked(db.setNow).mock.calls.map(([path]) => path)).toEqual([VISITA_1845_PATH, VISITA_1845_PATH])
    for (const [path, data] of presente) expect(docs.get(path)).toEqual(data)
  })

  it('mantém o passo durável em erro de gravação e rejeita a repetição obsoleta', async () => {
    const { visita } = await saveVisita1845(def, entra())
    const fim = voltar(despacharObservando(observa(visita)))
    vi.mocked(db.setNow).mockRejectedValueOnce(new Error('gravação indisponível'))
    await expect(saveVisita1845(def, fim)).rejects.toThrow('gravação indisponível')
    expect(await loadVisita1845(def)).toEqual(visita)
    const { visita: salva, atualizada } = await saveVisita1845(def, fim)
    expect(atualizada).toBe(true)
    expect(await saveVisita1845(def, fim)).toEqual({ visita: salva, atualizada: false })
    expect(count(salva.inv, REGISTRO_1845)).toBe(1)
  })
})
