import { describe, it, expect } from 'vitest'
import { applyOp, catalog, count, emptyInventory, type Inventory } from './items'
import { montar, progress } from './collections'
import { abandonar, ajuda, options, restaurar, start, step, type QuestDef, type Run } from './quest'
import { validate } from './validate'
import { MAP_COLLECTION, PILOT_CATALOG, pilotQuest } from './pilot'

const cat = PILOT_CATALOG

// anda pela quest seguindo ids de passagem; falha alto se alguma não estiver disponível
function play(def: QuestDef, path: string[], inv: Inventory = emptyInventory(), run: Run = start(def), ausentes: string[] = []) {
  for (const id of path) {
    const r = step(def, cat, run, inv, id, { ausentes })
    if (r.ok === false) throw new Error(`${id}: ${r.motivo}`)
    run = r.run
    inv = r.inv
  }
  return { run, inv }
}

describe('inventário (RPG-16)', () => {
  it('aplica tudo ou nada e não repete a mesma operação', () => {
    let inv = emptyInventory()
    const a = applyOp(inv, { id: 'o1', kind: 'obter', add: { erdbeeren: 2 } }, cat)
    expect(a.ok).toBe(true)
    inv = a.inv
    const again = applyOp(inv, { id: 'o1', kind: 'obter', add: { erdbeeren: 2 } }, cat)
    expect(again.ok && again.repetida).toBe(true)
    expect(count(again.inv, 'erdbeeren')).toBe(2)
    const bad = applyOp(inv, { id: 'o2', kind: 'trocar', remove: { erdbeeren: 3 }, add: { 'karte-sued': 1 } }, cat)
    expect(bad.ok).toBe(false)
    expect(count(bad.inv, 'karte-sued')).toBe(0)
    expect(count(bad.inv, 'erdbeeren')).toBe(2)
  })
  it('item de missão não se vende nem se descarta, mas se usa', () => {
    const inv = applyOp(emptyInventory(), { id: 'g', kind: 'obter', add: { 'karte-nord': 1 } }, cat).inv
    expect(applyOp(inv, { id: 'v', kind: 'vender', remove: { 'karte-nord': 1 } }, cat).ok).toBe(false)
    expect(applyOp(inv, { id: 'd', kind: 'descartar', remove: { 'karte-nord': 1 } }, cat).ok).toBe(false)
    expect(applyOp(inv, { id: 'u', kind: 'usar', remove: { 'karte-nord': 1 } }, cat).ok).toBe(true)
  })
  it('item único não acumula', () => {
    let inv = applyOp(emptyInventory(), { id: 'a', kind: 'obter', add: { 'karte-nord': 1 } }, cat).inv
    inv = applyOp(inv, { id: 'b', kind: 'obter', add: { 'karte-nord': 1 } }, cat).inv
    expect(count(inv, 'karte-nord')).toBe(1)
  })
  it('catálogo recusa id repetido', () => {
    expect(() => catalog([cat.get('erdbeeren')!, cat.get('erdbeeren')!])).toThrow()
  })
})

describe('coleção (RPG-16/17)', () => {
  it('mostra o que falta com pista e monta uma vez só', () => {
    let inv = applyOp(emptyInventory(), { id: 'a', kind: 'obter', add: { 'karte-nord': 1, 'karte-sued': 1 } }, cat).inv
    const p = progress(inv, MAP_COLLECTION)
    expect(p.faltam.map(f => f.item)).toEqual(['carte-ouest'])
    expect(p.faltam[0].pista).toMatch(/francês/)
    expect(montar(inv, MAP_COLLECTION, cat).ok).toBe(false)
    inv = applyOp(inv, { id: 'b', kind: 'obter', add: { 'carte-ouest': 1 } }, cat).inv
    const m = montar(inv, MAP_COLLECTION, cat)
    expect(m.ok).toBe(true)
    expect(count(m.inv, 'karte-breisgau')).toBe(1)
    expect(count(m.inv, 'karte-nord')).toBe(0)
    expect(progress(m.inv, MAP_COLLECTION).completa).toBe(true)
    const m2 = montar(m.inv, MAP_COLLECTION, cat)
    expect(m2.ok && m2.repetida).toBe(true)
  })
})

describe('missão-piloto: o mapa da feirante', () => {
  for (const level of ['A0', 'B1'] as const) {
    it(`${level}: o validador não acha softlock, NPC insubstituível nem duplicação`, () => {
      const r = validate(pilotQuest(level), cat)
      expect(r.erros).toEqual([])
      expect(r.ok).toBe(true)
      expect(r.estados).toBeGreaterThan(20)
    })
  }

  it('rota por troca: Freiburg → França → casa, evidência na língua de cada lugar', () => {
    const def = pilotQuest('B1')
    const { run, inv } = play(def, ['ouvir-pedido', 'ir-antiquario', 'troca-sued', 'bilhete', 'viajar-fr', 'laurent', 'troca-ouest', 'volta', 'montar'])
    expect(run.terminada).toBe(true)
    expect(count(inv, 'karte-breisgau')).toBe(1)
    expect(count(inv, 'erdbeeren')).toBe(0)
    expect(run.evidencias.map(e => `${e.lingua}:${e.modalidade}:${e.tipo}`)).toEqual([
      'de:ouvir:independente', 'de:falar:independente', 'fr:ler:independente', 'fr:falar:independente',
    ])
  })

  it('rota por compra (D-91): trabalhar na banca paga 8 €, a peça custa 6 €, e o trabalho paga uma vez só', () => {
    const def = pilotQuest('B1')
    let { run, inv } = play(def, ['ouvir-pedido', 'ir-antiquario'])
    expect(options(def, run, inv).find(o => o.edge.id === 'compra-sued')!.bloqueio).toMatch(/falta euro/)
    run = abandonar(def, run)
    ;({ run, inv } = play(def, ['ouvir-pedido', 'banca', 'banca-ajuda', 'ir-antiquario', 'compra-sued'], inv, run))
    expect(count(inv, 'euro')).toBe(2)
    expect(count(inv, 'karte-sued')).toBe(1)
    expect(count(inv, 'erdbeeren')).toBe(2)
  })

  it('rota assistida chega ao mesmo prêmio, e a evidência fica marcada como assistida', () => {
    const def = pilotQuest('A0')
    const { run, inv } = play(def, ['ouvir-pedido-ajuda', 'ir-antiquario', 'aviso-ajuda', 'fundkiste', 'bilhete-ajuda', 'viajar-fr', 'theo-ajuda', 'volta', 'montar'])
    expect(run.terminada).toBe(true)
    expect(count(inv, 'karte-breisgau')).toBe(1)
    expect(run.evidencias.every(e => e.tipo === 'assistida')).toBe(true)
  })

  it('pedir ajuda até a tradução torna a evidência assistida sem tirar a recompensa', () => {
    const def = pilotQuest('B1')
    let run = start(def)
    const textos: string[] = []
    for (let i = 0; i < 5; i++) {
      const h = ajuda(def, run)
      run = h.run
      textos.push(h.texto)
    }
    expect(new Set(textos).size).toBe(5)
    expect(ajuda(def, run).nivel).toBe(5)
    const r = step(def, cat, run, emptyInventory(), 'ouvir-pedido')
    expect(r.ok && r.evidencia?.tipo).toBe('assistida')
    expect(r.ok && count(r.inv, 'karte-nord')).toBe(1)
  })

  it('sem a Madame Laurent, o Théo resolve; sem o Herr Brandt, o aviso da porta resolve', () => {
    const def = pilotQuest('B1')
    const { run } = play(def, ['vizinho', 'ir-antiquario', 'aviso', 'fundkiste', 'bilhete', 'viajar-fr', 'theo', 'volta', 'montar'], emptyInventory(), start(def), ['mme-laurent', 'herr-brandt', 'frau-yilmaz'])
    expect(run.terminada).toBe(true)
  })

  it('NPC ausente aparece como motivo, não como erro silencioso', () => {
    const def = pilotQuest('B1')
    const { run, inv } = play(def, ['ouvir-pedido', 'ir-antiquario'])
    const ops = options(def, run, inv, { ausentes: ['herr-brandt'] })
    expect(ops.find(o => o.edge.id === 'troca-sued')!.bloqueio).toMatch(/não está aqui/)
    expect(ops.find(o => o.edge.id === 'aviso')!.bloqueio).toBeNull()
  })

  it('voltar ao checkpoint, abandonar e repetir não duplicam peça nem morango', () => {
    const def = pilotQuest('B1')
    let { run, inv } = play(def, ['ouvir-pedido', 'ir-antiquario', 'favor-sued'])
    run = abandonar(def, run)
    ;({ run, inv } = play(def, ['ouvir-pedido', 'ir-antiquario', 'troca-sued'], inv, run))
    expect(count(inv, 'erdbeeren')).toBe(2) // a troca já tinha sido paga pela rota do favor
    expect(count(inv, 'karte-sued')).toBe(1)
    ;({ run, inv } = play(def, ['bilhete', 'viajar-fr'], inv, run))
    run = restaurar(run)
    expect(run.no).toBe('fr-praca')
    ;({ run, inv } = play(def, ['voltar-cedo', 'viajar-fr', 'theo', 'volta', 'montar'], inv, run))
    expect(run.terminada).toBe(true)
    expect(count(inv, 'karte-breisgau')).toBe(1)
  })
})

describe('o validador reprova quest ruim', () => {
  const base = (): QuestDef => pilotQuest('B1')

  it('peça só com um NPC, sem alternativa', () => {
    const def = base()
    const n = def.nos.find(x => x.id === 'fr-praca')!
    n.saidas = n.saidas.filter(e => !e.id.startsWith('theo'))
    const r = validate(def, cat)
    expect(r.ok).toBe(false)
    expect(r.erros.join('\n')).toMatch(/sem mme-laurent/)
  })

  it('desafio sem versão assistida', () => {
    const def = base()
    const n = def.nos.find(x => x.id === 'pedido2')!
    n.saidas = n.saidas.filter(e => e.id !== 'bilhete-ajuda')
    expect(validate(def, cat).erros.join('\n')).toMatch(/sem passagem assistida/)
  })

  it('viagem sem volta e desafio na língua errada', () => {
    const def = base()
    def.fins = ['fr-com']
    def.nos.find(x => x.id === 'fr-com')!.saidas = []
    def.nos.find(x => x.id === 'fr-praca')!.saidas[0].desafio!.lingua = 'de'
    const e = validate(def, cat).erros.join('\n')
    expect(e).toMatch(/fora de casa/)
    expect(e).toMatch(/desafio em de numa região de outra língua/)
  })

  it('item consumível como única rota vira softlock quando se perde', () => {
    const def = base()
    const n = def.nos.find(x => x.id === 'fr-padaria')!
    n.saidas = n.saidas.filter(e => !e.id.startsWith('receita'))
    def.nos.find(x => x.id === 'fr-praca')!.saidas = def.nos.find(x => x.id === 'fr-praca')!.saidas.filter(e => !e.id.startsWith('theo'))
    const e = validate(def, cat).erros.join('\n')
    expect(e).toMatch(/perder um item não protegido/)
  })

  it('recompensa sem chave compartilhada entre rotas permite duplicar', () => {
    const def = base()
    for (const e of def.nos.find(x => x.id === 'markt')!.saidas) delete e.op
    expect(validate(def, cat).erros.join('\n')).toMatch(/pagam duas vezes/)
  })

  it('fato pedido que nada revela e item fora do catálogo', () => {
    const def = base()
    def.nos.find(x => x.id === 'pedido2')!.saidas[2].flags = ['segredo']
    def.nos.find(x => x.id === 'markt')!.saidas[0].dar = { ouro: 1 }
    const e = validate(def, cat).erros.join('\n')
    expect(e).toMatch(/segredo/)
    expect(e).toMatch(/ouro não está no catálogo/)
  })

  it('evento que fecha a rota normal reprova quando o evento acaba', () => {
    const def: QuestDef = {
      id: 'ev-trap', version: 1, titulo: 'armadilha de evento', casa: 'de-altstadt', inicio: 'a', fins: ['fim'],
      nos: [
        {
          id: 'a', regiao: 'de-altstadt', lugar: 'praça', objetivo: 'terminar',
          ajuda: ['1', '2', '3', '4', '5'],
          saidas: [
            { id: 'normal', acao: 'examinar', texto: 'normal', para: 'fim', sem: ['preso'] },
            { id: 'com-evento', acao: 'examinar', texto: 'evento', para: 'a', evento: 'natal', marca: ['preso'] },
            { id: 'saida-evento', acao: 'examinar', texto: 'fim evento', para: 'fim', evento: 'natal', flags: ['preso'] },
          ],
        },
        { id: 'fim', regiao: 'de-altstadt', lugar: 'praça', objetivo: 'ok', saidas: [] },
      ],
    }
    const r = validate(def, cat)
    expect(r.ok).toBe(false)
    expect(r.erros.join('\n')).toMatch(/quando o evento acaba, o jogador fica preso em a/)
  })
})
