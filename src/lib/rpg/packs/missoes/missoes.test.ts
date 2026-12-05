import { describe, expect, it } from 'vitest'
import { bandIx, hasChunk, unitById } from '../../curriculum'
import { emptyInventory } from '../../items'
import { nodeOf, start, step, abandonar, restaurar, ajuda, type Ctx, type QuestDef } from '../../quest'
import { cleanRun, cleanInventory } from '../../save'
import { FATOS_MUNDO, MEMORIA_MUNDO, WORLD_CATALOG, WORLD_NPCS, HISTORIAS, storyOf } from '../../stories'
import { validate } from '../../validate'
import { LUGARES } from '../../routines'
import { MISSOES } from './index'
import { contextos, enumerarCaminhos } from './caminhos'

const cat = WORLD_CATALOG
const json = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
const walk = (def: QuestDef, passagens: string[], ctx: Ctx, inv = emptyInventory(), reload = false, initialRun = start(def)) => {
  let run = initialRun
  for (const [i, passo] of passagens.entries()) {
    const r = step(def, cat, run, inv, passo, ctx)
    if (r.ok === false) throw new Error(`${def.id}/${passo}: ${r.motivo}`)
    run = r.run
    inv = r.inv
    if (reload && i === Math.floor((passagens.length - 1) / 2)) {
      const saved = json({ run, inv })
      expect(cleanRun(def, saved.run)).toEqual(run)
      expect(cleanInventory(saved.inv)).toEqual(inv)
      run = cleanRun(def, saved.run)
      inv = cleanInventory(saved.inv)
    }
  }
  return { run, inv }
}

describe.each(MISSOES)('$nome ($id)', m => {
  const story = storyOf(m.id, 'A0')!
  const def = story.def
  const all = def.nos.flatMap(n => n.saidas)
  const byId = new Map(all.map(e => [e.id, e]))
  const caminhos = enumerarCaminhos(def, cat)
  const base = caminhos.filter(c => !Object.keys(c.contexto).length)
  const verbs = (ps: string[]) => [...new Set(ps.map(p => byId.get(p)!.acao))].sort().join(',')

  it('está no catálogo, com metadados, finais, fatos, NPCs, falas e lugares consistentes', () => {
    expect(m.id).toMatch(/^ms-/)
    expect(HISTORIAS.some(h => h.id === m.id)).toBe(true)
    expect(def.id).toBe(m.id)
    expect(def.casa).toBe(m.regiao)
    expect(m.regiao.startsWith(m.lingua + '-')).toBe(true)
    expect(Object.keys(m.finais).sort()).toEqual([...def.fins].sort())
    expect(m.caminhos).toEqual(Object.values(m.finais))
    expect(m.recompensas.trim()).not.toBe('')
    for (const n of def.nos) {
      expect(LUGARES[n.lugar], n.lugar).toBeDefined()
      for (const e of n.saidas) {
        if (e.npc) expect(WORLD_NPCS[e.npc], e.id).toBeDefined()
        for (const f of e.marca || []) expect(FATOS_MUNDO[f], e.id).toBeTruthy()
        if (e.lembra) {
          expect(WORLD_NPCS[e.lembra.npc]).toBeDefined()
          const fala = MEMORIA_MUNDO[e.lembra.npc]?.[e.lembra.fato]
          expect(fala?.de.trim(), e.id).toBeTruthy()
          expect(fala?.pt.trim(), e.id).toBeTruthy()
        }
      }
    }
  })

  it.each(['A0', 'B1'] as const)('validador anti-softlock em %s', nivel => {
    expect(validate(storyOf(m.id, nivel)!.def, cat).erros).toEqual([])
  })

  it('tem todos os finais alcançáveis e pelo menos duas rotas/resultados distintos sem extras', () => {
    expect(new Set(caminhos.map(c => c.run.no))).toEqual(new Set(def.fins))
    expect(new Set(base.map(c => c.run.no)).size).toBeGreaterThanOrEqual(2)
    // A escolha não é só a mesma ação em outra faixa de idioma ou o clique de ajuda:
    // compare uma sequência mínima por final, removendo idas desnecessárias ao contratempo.
    const representantes = [...new Set(base.map(c => c.run.no))].map(fim =>
      base.filter(c => c.run.no === fim).sort((a, b) => a.passagens.length - b.passagens.length)[0])
    expect(new Set(representantes.map(c => verbs(c.passagens))).size).toBeGreaterThanOrEqual(2)
    const resultado = (c: typeof caminhos[number]) => JSON.stringify([
      Object.entries(c.inv.items).sort(),
      c.passagens.flatMap(p => byId.get(p)!.lembra ? [byId.get(p)!.lembra] : []),
      byId.get(c.passagens.at(-1)!)!.marca || [],
    ])
    expect(new Set(representantes.map(resultado)).size).toBe(representantes.length)
  })

  it('repara todos os contratempos sem restaurar, abandonar ou exigir contexto extra', () => {
    expect(Object.keys(m.falhas).length).toBeGreaterThan(0)
    for (const [no, detalhe] of Object.entries(m.falhas)) {
      expect(detalhe.aconteceu.trim() && detalhe.reparo.trim()).toBeTruthy()
      expect(def.fins).not.toContain(no)
      const c = base.find(c => c.nos.includes(no))
      expect(c, no).toBeDefined()
      const i = c!.nos.indexOf(no)
      const falha = walk(def, c!.passagens.slice(0, i), c!.contexto)
      expect(falha.run.no).toBe(no)
      const reparada = walk(def, c!.passagens.slice(i), c!.contexto, falha.inv, true, falha.run)
      expect(reparada.run.terminada).toBe(true)
      // Também preserva itens/fatos se o jogador preferir os mecanismos de recuperação do motor.
      const checkpoint = restaurar(falha.run)
      expect(checkpoint.flags).toEqual(falha.run.flags)
      expect(abandonar(def, falha.run).flags).toEqual(falha.run.flags)
    }
  })

  it('cada caminho simples termina, sobrevive ao reload e não duplica as recompensas', () => {
    for (const c of caminhos) {
      const desc = c.passagens.join(' → ')
      const r = walk(def, c.passagens, c.contexto, emptyInventory(), true)
      expect(r.run.terminada, desc).toBe(true)
      expect(r).toEqual({ run: c.run, inv: c.inv })
      const recompensa = byId.get(c.passagens.at(-1)!)!
      expect(Object.keys(recompensa.dar || {}).length || recompensa.lembra || recompensa.marca?.length, desc).toBeTruthy()
      const repetido = step(def, cat, r.run, r.inv, recompensa.id, c.contexto)
      expect(repetido.ok).toBe(false)
      expect(repetido.inv).toEqual(r.inv)
      // Mesmo se o caminho inteiro for reenviado com um Run novo, as ops pagas continuam pagas.
      const replay = walk(def, c.passagens, c.contexto, json(r.inv))
      expect(replay.run.terminada, desc).toBe(true)
      expect(replay.inv, desc).toEqual(r.inv)
      for (const [item, n] of Object.entries(r.inv.items)) {
        expect(cat.get(item)?.origem, item).toBeTruthy()
        if (cat.get(item)?.unico) expect(n, item).toBe(1)
      }
    }
  })

  it('só desafios geram evidência; gêmeas -ajuda têm a mesma ação, operação e recompensa', () => {
    expect(base.some(c => c.run.evidencias.some(e => e.tipo === 'independente'))).toBe(true)
    expect(base.some(c => c.run.evidencias.some(e => e.tipo === 'assistida'))).toBe(true)
    for (const c of caminhos) {
      const evidencias = c.passagens.flatMap(p => {
        const e = byId.get(p)!
        return e.desafio ? [{ edge: p, ...e.desafio, tipo: e.assistida ? 'assistida' : 'independente' }] : []
      })
      expect(c.run.evidencias).toEqual(evidencias)
    }
    for (const e of all.filter(e => e.desafio && !e.assistida)) {
      const twin = byId.get(e.id + '-ajuda')
      expect(twin?.assistida, e.id).toBe(true)
      expect({ ...twin, id: e.id, assistida: undefined, op: twin?.op || twin?.id }).toEqual({ ...e, assistida: undefined, op: e.op || e.id })
      const c = caminhos.find(c => c.passagens.includes(e.id))
      expect(c, e.id).toBeDefined()
      const i = c!.passagens.indexOf(e.id)
      const prefix = walk(def, c!.passagens.slice(0, i), c!.contexto)
      const independente = step(def, cat, prefix.run, prefix.inv, e.id, c!.contexto)
      const assistida = step(def, cat, prefix.run, prefix.inv, twin!.id, c!.contexto)
      expect(independente.ok && independente.evidencia?.tipo).toBe('independente')
      expect(assistida.ok && assistida.evidencia?.tipo).toBe('assistida')
      expect(assistida.inv).toEqual(independente.inv)
      expect(assistida.run.flags).toEqual(independente.run.flags)
      let guiada = prefix.run
      for (let j = 0; j < 4; j++) guiada = ajuda(def, guiada).run
      const comGlosa = step(def, cat, guiada, prefix.inv, e.id, c!.contexto)
      expect(comGlosa.ok && comGlosa.evidencia?.tipo).toBe('assistida')
    }
  })

  it('toda fala tem A0 e B1 com glosa, distratores e chunks do currículo da língua', () => {
    for (const e of all.filter(e => e.desafio)) {
      const line = story.lineFor(e.id)!
      expect(line, e.id).toBeDefined()
      expect(line.lingua).toBe(e.desafio!.lingua)
      expect(line.modalidade).toBe(e.desafio!.modalidade)
      expect(line.npc).toBe(e.npc)
      if (e.npc) expect(WORLD_NPCS[e.npc].lingua).toBe(line.lingua)
      for (const nivel of ['A0', 'B1'] as const) {
        const v = line.nivel[nivel]
        expect(v.fala.trim() && v.glosa.trim() && v.pergunta.trim(), e.id).toBeTruthy()
        expect(v.opcoes.length).toBeGreaterThanOrEqual(3)
        expect(new Set(v.opcoes).size).toBe(v.opcoes.length)
        expect(v.certa).toBeGreaterThanOrEqual(0)
        expect(v.certa).toBeLessThan(v.opcoes.length)
        expect(v.porque.length).toBe(v.opcoes.length)
        expect(v.porque.every(p => p.trim().length > 10)).toBe(true)
        if (line.modalidade === 'falar') expect(v.opcoesGlosa?.length).toBe(v.opcoes.length)
        expect(v.ensina.length).toBeGreaterThan(0)
        for (const uId of v.ensina) {
          const u = unitById(uId)!
          expect(u, uId).toBeDefined()
          expect(u.lingua).toBe(line.lingua)
          expect(bandIx(u.faixa)).toBeLessThanOrEqual(nivel === 'A0' ? 1 : 3)
          expect(u.chunks.some(c => [v.fala, ...v.opcoes].some(t => hasChunk(t, c.t))), `${e.id}/${nivel}/${uId}`).toBe(true)
        }
      }
      expect(line.nivel.B1.fala.length).toBeGreaterThan(line.nivel.A0.fala.length)
    }
  })
})

describe('enumerador de caminhos simples', () => {
  // Junção A/B, ciclos com e sem progresso, item consumido, duas fronteiras de skill, evento e companhia.
  const no = (id: string, saidas: QuestDef['nos'][number]['saidas']) => ({ id, regiao: 'de-altstadt', lugar: 'casa', objetivo: id, saidas })
  const def: QuestDef = {
    id: 'ms-teste', version: 1, titulo: 'teste', casa: 'de-altstadt', inicio: 'a', fins: ['fim'],
    nos: [
      no('a', [
        { id: 'a1', acao: 'pegar', texto: '', para: 'b', op: 'credito', dar: { euro: 1 } },
        { id: 'a2', acao: 'pegar', texto: '', para: 'b', op: 'credito', dar: { euro: 1 } },
        { id: 'ciclo-sem-progresso', acao: 'examinar', texto: '', para: 'a' },
      ]),
      no('b', [
        { id: 'volta-com-fato', acao: 'examinar', texto: '', para: 'a', marca: ['pista'], sem: ['pista'] },
        { id: 'bloqueada', acao: 'pegar', texto: '', para: 'fim', tomar: { euro: 2 } },
        { id: 'fim', acao: 'entregar', texto: '', para: 'fim', tomar: { euro: 1 } },
        { id: 'pista-com-skill', acao: 'entregar', texto: '', para: 'fim', flags: ['pista'], skill: { id: 'investigacao', nivel: 1 }, tomar: { euro: 1 } },
        { id: 'evento-com-companhia', acao: 'entregar', texto: '', para: 'fim', skill: { id: 'investigacao', nivel: 2 }, evento: 'feira', com: 'amigo', tomar: { euro: 1 } },
      ]),
      no('fim', []),
    ],
  }
  it('não corta irmãos que chegam ao mesmo estado; repete nó quando flags/ops mudam, não ciclos infinitos', () => {
    const base = enumerarCaminhos(def, cat, emptyInventory(), [{}])
    expect(base.map(c => c.passagens.join('/')).sort()).toEqual([
      'a1/fim', 'a2/fim', 'a1/volta-com-fato/a1/fim', 'a1/volta-com-fato/a2/fim',
      'a2/volta-com-fato/a1/fim', 'a2/volta-com-fato/a2/fim',
    ].sort())
    expect(base.every(c => c.run.terminada && !c.inv.items.euro)).toBe(true)
  })
  it('abre as variantes em todas as combinações de requisitos, sem alterar o contexto base', () => {
    expect(contextos(def)).toHaveLength(12)
    const todos = enumerarCaminhos(def, cat)
    expect(todos.some(c => c.passagens.includes('pista-com-skill'))).toBe(true)
    const extras = todos.filter(c => c.passagens.includes('evento-com-companhia'))
    expect(extras.length).toBeGreaterThan(0)
    expect(extras.every(c => c.contexto.skills?.investigacao === 2 && c.contexto.eventos?.includes('feira') && c.contexto.companheiros?.includes('amigo'))).toBe(true)
  })
})

describe('contratos de economia das cinco primeiras missões', () => {
  it('as três origens da encomenda têm custo e recompensa corretos; adiantamento não duplica', () => {
    const def = storyOf('ms-encomenda', 'A0')!.def
    for (const c of enumerarCaminhos(def, cat)) {
      const comprado = c.run.no === 'ms-encomenda-fim-novo'
      expect(c.inv.items.euro || 0).toBe(comprado ? 0 : 4)
      expect(c.inv.items['ms-encomenda-peso']).toBeUndefined()
    }
    const aceitou = walk(def, ['ms-encomenda-aceitar'], {})
    expect(aceitou.inv.items.euro).toBe(4)
    const retomou = walk(def, ['ms-encomenda-aceitar'], {}, aceitou.inv, false, abandonar(def, aceitou.run))
    expect(retomou.inv.items.euro).toBe(4)
    // Se o dinheiro da verba foi gasto em outra atividade, a doação continua jogável.
    const semSaldo = { ...retomou.inv, items: {} }
    expect(step(def, cat, retomou.run, semSaldo, 'ms-encomenda-comprar').ok).toBe(false)
    expect(walk(def, ['ms-encomenda-visitar-doacoes', 'ms-encomenda-aviso-ajuda', 'ms-encomenda-recolher-usado', 'ms-encomenda-entregar-usado'], {}, semSaldo, true, retomou.run).run.terminada).toBe(true)
  })

  it('entrega e cadeia de troca consomem apenas o que entrou; cada turno paga exatamente 8 €', () => {
    for (const id of ['ms-entrega', 'ms-troca', 'ms-emprego']) {
      const def = storyOf(id, 'A0')!.def
      for (const c of enumerarCaminhos(def, cat)) {
        expect(c.inv.items['ms-entrega-pacote']).toBeUndefined()
        expect(c.inv.items['ms-troca-bobina']).toBeUndefined()
        expect(c.inv.items['ms-troca-tecido']).toBeUndefined()
        expect(c.inv.items.euro || 0).toBe(id === 'ms-emprego' ? 8 : 0)
        if (id === 'ms-emprego') expect(c.inv.ops.filter(op => op.endsWith(':ms-emprego-salario'))).toHaveLength(1)
      }
    }
  })
})
