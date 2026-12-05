import { describe, expect, it } from 'vitest'
import { WORLD_CATALOG as catalog } from './stories'
import { FAIR_FOLLOWUP as photo, FAIR_QUEST as fair, fairLine, fairMemory, fairReadingAssisted } from './fair'
import { type Inventory, applyOp, count, emptyInventory } from './items'
import { ajuda, options, start, step, type QuestDef, type Run } from './quest'
import { validate } from './validate'

function play(def: QuestDef, actions: string[], inv = emptyInventory(), run = start(def), ausentes: string[] = []) {
  for (const action of actions) {
    const result = step(def, catalog, run, inv, action, { ausentes })
    if (result.ok === false) throw new Error(action + ': ' + result.motivo)
    run = result.run
    inv = result.inv
  }
  return { run, inv }
}

describe('Feira das descobertas', () => {
  for (const def of [fair, photo]) {
    it(def.titulo + ' passa pelo validador anti-softlock com saldo zero', () => {
      const result = validate(def, catalog)
      expect(result.erros).toEqual([])
      // Mesmos estados enumerados no head auditado, inclusive retorno e abandono.
      expect(result.estados).toBe(def.id === fair.id ? 169 : 10)
    })
  }

  it('sem NPC ou dinheiro, cruza duas fontes em qualquer ordem e pode experimentar os moldes', () => {
    const absent = ['herr-brandt', 'herr-meier']
    const begin = play(fair, ['retirar-estojo'], emptyInventory(), start(fair), absent)
    expect(step(fair, catalog, begin.run, begin.inv, 'abrir-gavetas').ok).toBe(false)
    const notes = ['ver-caderno', 'voltar-caderno', 'ver-ficha', 'voltar-ficha', 'abrir-gavetas']
    const retry = play(fair, [...notes, 'vidro-curvo', 'devolver-curvo'], begin.inv, begin.run, absent)
    expect(retry.run.evidencias).toEqual([])
    expect(fairReadingAssisted(retry.run)).toBe(true)
    const outcome = play(fair, ['separar-vidro-ajuda', 'testar-com-calco', 'soltar-agulha', 'girar-estojo', 'restaurar-bussola', 'guardar-bussola'], retry.inv, retry.run, absent)
    expect(outcome.run.terminada).toBe(true)
    expect(outcome.run.evidencias.map(e => [e.modalidade, e.tipo])).toEqual([['ler', 'assistida']])
    expect(outcome.inv.items).toEqual({ 'broche-feira': 1, 'bussola-b17': 1 })
  })

  it('zero euros, broche perdido e vendedores/visitante ausentes não bloqueiam nenhum dos três destinos', () => {
    const absent = ['herr-brandt', 'herr-meier', 'toni-wehrle']
    const began = play(fair, ['retirar-estojo'], emptyInventory(), start(fair), absent)
    const loss = applyOp(began.inv, { id: 'broche-ja-trocado', kind: 'trocar', remove: { 'broche-feira': 1 } }, catalog)
    if (!loss.ok) throw new Error('broche')
    const after = play(fair, [
      'ver-ficha', 'voltar-ficha', 'ver-caderno', 'voltar-caderno', 'abrir-gavetas',
      'vidro-estreito', 'devolver-estreito', 'vidro-curvo', 'devolver-curvo', 'separar-vidro-ajuda',
      'testar-com-calco', 'soltar-agulha', 'girar-estojo', 'restaurar-bussola',
    ], loss.inv, began.run, absent)
    for (const [action, end] of [['vender-bussola', 'vendida'], ['expor-bussola', 'exposta'], ['guardar-bussola', 'guardada']]) {
      const finished = play(fair, [action], after.inv, after.run, absent)
      expect(finished.run).toMatchObject({ no: end, terminada: true })
      const archived = play(photo, ['abrir-envelope', 'prova-nova', 'devolver-nova', 'prova-invertida', 'devolver-invertida', 'arquivar-prova-ajuda'], finished.inv, start(photo), absent)
      expect(archived.run.terminada).toBe(true)
      expect(archived.inv.items['foto-b17']).toBe(1)
    }
  })

  it('comprar consome euros, trocar consome o broche, investigar conserva ambos', () => {
    const wallet: Inventory = { items: { euro: 4 }, ops: [] }
    const begin = play(fair, ['aceitar-estojo'], wallet)
    const buy = play(fair, ['comprar-vidro'], begin.inv, begin.run)
    const barter = play(fair, ['trocar-broche'], begin.inv, begin.run)
    const investigate = play(fair, ['ver-ficha', 'voltar-ficha', 'ver-caderno', 'voltar-caderno', 'abrir-gavetas', 'separar-vidro'], begin.inv, begin.run)
    expect([buy, barter, investigate].map(({ inv }) => [count(inv, 'euro'), count(inv, 'broche-feira'), count(inv, 'vidro-b17')])).toEqual([[0, 1, 1], [4, 0, 1], [4, 1, 1]])
    expect(investigate.run.evidencias[0]?.tipo).toBe('independente')
  })

  it('só encaixa o visor depois do teste de giro com a agulha livre', () => {
    const bench = play(fair, ['aceitar-estojo', 'trocar-broche'])
    expect(step(fair, catalog, bench.run, bench.inv, 'restaurar-bussola').ok).toBe(false)
    const free = play(fair, ['testar-com-calco', 'soltar-agulha'], bench.inv, bench.run)
    expect(step(fair, catalog, free.run, free.inv, 'restaurar-bussola').ok).toBe(false)
    const checked = play(fair, ['girar-estojo', 'testar-novamente', 'girar-estojo', 'restaurar-bussola'], free.inv, free.run)
    expect(count(checked.inv, 'bussola-b17')).toBe(1)
    expect(checked.run.evidencias).toEqual([])
  })

  it('restauração consome os insumos e os três destinos afetam bolsa, memória e próxima encomenda', () => {
    const bench = play(fair, ['aceitar-estojo', 'trocar-broche', 'retirar-calco', 'girar-estojo', 'restaurar-bussola'])
    expect(bench.inv.items).toEqual({ 'bussola-b17': 1 })
    const memories: string[] = []
    for (const [action, finalBag] of [
      ['vender-bussola', { euro: 8 }], ['expor-bussola', { 'catalogo-b17': 1 }], ['guardar-bussola', { 'bussola-b17': 1 }],
    ] as const) {
      const end = play(fair, [action], bench.inv, bench.run)
      expect(end.inv.items).toEqual(finalBag)
      expect(step(fair, catalog, end.run, end.inv, action).ok).toBe(false)
      const resumed: Run = JSON.parse(JSON.stringify(end.run))
      memories.push(fairMemory(resumed, 'B1')!.de)
      expect(fairMemory(resumed, 'A0')?.npc).toBe('herr-brandt')
      const archived = play(photo, ['abrir-envelope', 'arquivar-prova'], end.inv)
      expect(archived.inv.items).toEqual({ ...finalBag, 'foto-b17': 1 })
      expect(archived.run.evidencias[0]?.modalidade).toBe('ler')
    }
    expect(new Set(memories).size).toBe(3)
    expect(fairMemory(start(fair), 'B1')).toBeUndefined()
  })

  it('ajuda no documento e tentativa errada continuam assistidas ao voltar às respostas', () => {
    const doc = play(fair, ['retirar-estojo', 'ver-ficha'])
    for (let i = 0; i < 4; i++) doc.run = ajuda(fair, doc.run).run
    const back = play(fair, ['voltar-ficha', 'ver-caderno', 'voltar-caderno', 'abrir-gavetas'], doc.inv, doc.run)
    expect(fairReadingAssisted(back.run)).toBe(true)
    const trial = play(photo, ['abrir-envelope', 'prova-invertida', 'devolver-invertida'])
    expect(fairReadingAssisted(trial.run)).toBe(true)
    expect(options(photo, trial.run, trial.inv).find(o => o.edge.id === 'arquivar-prova-ajuda')?.bloqueio).toBeNull()
    expect(play(photo, ['arquivar-prova-ajuda'], trial.inv, trial.run).run.evidencias[0].tipo).toBe('assistida')
    for (const id of ['ficha', 'caderno', 'arquivo']) {
      expect(fairLine(id, 'A0')!.de).not.toBe(fairLine(id, 'B1')!.de)
      expect(fairLine(id, 'A0')!.pt.length).toBeGreaterThan(5)
    }
  })
})
