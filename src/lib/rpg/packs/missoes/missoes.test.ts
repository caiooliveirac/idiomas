import { describe, expect, it } from 'vitest'
import { bandIx, hasChunk, unitById } from '../../curriculum'
import { applyOp, emptyInventory } from '../../items'
import { cleanBondWorld, emptyWorld, lembrar, lembranca } from '../../bonds'
import { nodeOf, start, step, abandonar, restaurar, ajuda, type Ctx, type QuestDef } from '../../quest'
import { cleanRun, cleanInventory } from '../../save'
import { FATOS_MUNDO, MEMORIA_MUNDO, WORLD_CATALOG, WORLD_NPCS, HISTORIAS, storyOf } from '../../stories'
import { validate } from '../../validate'
import { LUGARES } from '../../routines'
import { MISSOES } from './index'
import { LUGARES_SAINT_CLAIRE } from './tipos'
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
      expect(LUGARES[n.lugar] || (m.lingua === 'fr' ? LUGARES_SAINT_CLAIRE[n.lugar] : undefined), n.lugar).toBeDefined()
      if (n.saidas.length) expect(n.ajuda, n.id).toHaveLength(5)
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
    expect(storyOf(m.id, 'B1')!.def).toEqual(def)
    expect(new Set(caminhos.flatMap(c => c.nos))).toEqual(new Set(def.nos.map(n => n.id)))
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
      expect(Object.keys(recompensa.dar || {}).length || recompensa.lembra, desc).toBeTruthy()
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
      const desc = c.passagens.join(' → ')
      const evidencias = c.passagens.flatMap(p => {
        const e = byId.get(p)!
        return e.desafio ? [{ edge: p, ...e.desafio, tipo: e.assistida ? 'assistida' : 'independente' }] : []
      })
      expect(c.run.evidencias).toEqual(evidencias)
      // Nenhuma recompensa (item ou euro) sai sem ato linguístico, em nenhum contexto (inclusive skills).
      const deuEuro = c.passagens.some(p => (byId.get(p)!.dar?.euro || 0) > 0)
      if (Object.keys(c.inv.items).length > 0 || deuEuro)
        expect(c.run.evidencias.length, `${m.id}: recompensa sem ato linguístico em ${desc}`).toBeGreaterThan(0)
      let prefRun = start(def), prefInv = emptyInventory()
      for (const p of c.passagens) {
        const r = step(def, cat, prefRun, prefInv, p, c.contexto)
        if (r.ok === false) throw new Error(`${m.id}/${p}: ${r.motivo}`)
        prefRun = r.run; prefInv = r.inv
        if (prefRun.evidencias.length === 0) {
          expect(prefInv.items.euro || 0, `${m.id}: euro sem ato linguístico após ${p}`).toBe(0)
          for (const itemId of Object.keys(prefInv.items))
            expect(cat.get(itemId)?.kind, `${m.id}: lembrança sem ato linguístico após ${p}`).not.toBe('lembranca')
        }
      }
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

describe('regras próprias das missões de gente e conversa', () => {
  it('o carrinho é emprestado uma só vez; se sumir, ainda dá para fazer o favor', () => {
    const def = storyOf('ms-vizinho', 'A0')!.def
    const buscou = walk(def, ['ms-vizinho-buscar-carrinho'], {})
    expect(buscou.inv.items['ms-vizinho-carrinho']).toBe(1)
    const emprestou = walk(def, ['ms-vizinho-emprestar'], {}, buscou.inv, true, buscou.run)
    expect(emprestou.run.no).toBe('ms-vizinho-fim-emprestimo')
    expect(emprestou.inv.items['ms-vizinho-carrinho']).toBeUndefined() // emprestou; volta ao armário, não à Bolsa
    expect(emprestou.inv.items['ms-vizinho-plaquinha']).toBe(1)
    const perdeu = applyOp(buscou.inv, { id: 'teste-perda-carrinho', kind: 'descartar', remove: { 'ms-vizinho-carrinho': 1 } }, cat)
    expect(perdeu.ok).toBe(true)
    expect(step(def, cat, buscou.run, perdeu.inv, 'ms-vizinho-emprestar').ok).toBe(false)
    const ajudou = walk(def, ['ms-vizinho-guardar-carrinho', 'ms-vizinho-local-ajuda', 'ms-vizinho-levar'], {}, perdeu.inv, true, buscou.run)
    expect(ajudou.run.no).toBe('ms-vizinho-fim-proprio')
    expect(ajudou.inv.items['ms-vizinho-hortela']).toBe(1)
  })

  it('Tasse é xícara e Tasche é bolsa: nenhuma solução pula o ato de desfazer a confusão', () => {
    const s = storyOf('ms-malentendido', 'A0')!
    const falha = walk(s.def, ['ms-malentendido-confundir'], {})
    expect(falha.run.no).toBe('ms-malentendido-falha')
    expect(falha.run.evidencias).toEqual([])
    expect(falha.inv).toEqual(emptyInventory())
    for (const c of enumerarCaminhos(s.def, cat)) {
      expect(c.nos).toContain(falha.run.no)
      expect(c.run.evidencias.length).toBeGreaterThan(0)
      expect(c.run.evidencias.every(e => e.alvo.includes('die Tasse (xícara)') && e.alvo.includes('die Tasche (bolsa)'))).toBe(true)
    }
    for (const id of ['ms-malentendido-confirmar', 'ms-malentendido-rotulos']) {
      for (const nivel of ['A0', 'B1'] as const) {
        const v = s.lineFor(id)!.nivel[nivel]
        const explicacao = v.porque[v.certa]
        expect(v.glosa).toContain('xícara')
        expect(v.glosa).toContain('bolsa')
        expect(explicacao).toMatch(/Tasse[^.]*xícara|Tasse[^.]*chá/)
        expect(explicacao).toMatch(/Tasche[^.]*bolsa|Tasche[^.]*livro/)
      }
    }
  })

  it('o erro de caminho é a Augustinerplatz; a volta é pela Gerberau e o encontro é no Münster', () => {
    const def = storyOf('ms-perdido', 'A0')!.def
    const falha = walk(def, ['ms-perdido-atalho-errado'], {})
    expect(nodeOf(def, falha.run.no).lugar).toBe('cafe') // café da Augustinerplatz no catálogo
    const volta = walk(def, ['ms-perdido-retornar'], {}, falha.inv, true, falha.run)
    expect(nodeOf(def, volta.run.no).lugar).toBe('gerberau')
    for (const c of enumerarCaminhos(def, cat))
      expect(nodeOf(def, c.run.no).lugar).toBe('muensterplatz')
  })

  it('a contribuição para o Hoffest decide quem vem e qual presente sai, sem evento ativo', () => {
    const def = storyOf('ms-festa', 'A0')!.def
    const plano = ['ms-festa-som-alto', 'ms-festa-baixar']
    const casos = [
      { meio: 'ms-festa-copos-ajuda', fim: 'ms-festa-receber-dina', npc: 'ms-festa-dina', item: 'ms-festa-vidro', outro: 'ms-festa-adivinhas' },
      { meio: 'ms-festa-combinar', fim: 'ms-festa-receber-milo', npc: 'ms-festa-milo', item: 'ms-festa-adivinhas', outro: 'ms-festa-vidro' },
    ]
    for (const { meio, fim, npc, item, outro } of casos) {
      const r = walk(def, [...plano, meio, fim], { eventos: [] }, emptyInventory(), true)
      const final = def.nos.flatMap(n => n.saidas).find(e => e.id === fim)!
      expect(r.run.terminada).toBe(true)
      expect(r.inv.items[item]).toBe(1)
      expect(r.inv.items[outro]).toBeUndefined()
      expect(final.lembra?.npc).toBe(npc)
    }
  })

  it('contar, guardar e devolver são três finais com memórias exclusivas e caixa devolvida', () => {
    const def = storyOf('ms-segredo', 'A0')!.def
    const recolheu = walk(def, ['ms-segredo-recolher'], {})
    expect(recolheu.inv.items['ms-segredo-caixinha']).toBe(1)
    expect(cat.get('ms-segredo-caixinha')?.protegido).toBe(true)
    expect(step(def, cat, recolheu.run, recolheu.inv, 'ms-segredo-contar').ok).toBe(false)
    const casos = [
      { passos: ['ms-segredo-permissao', 'ms-segredo-contar'], fim: 'contar', npc: 'ms-segredo-ida', fato: 'ms-segredo-contou-com-cuidado', lingua: 1, figura: 0 },
      { passos: ['ms-segredo-condicao-ajuda', 'ms-segredo-guardar'], fim: 'guardar', npc: 'ms-segredo-elke', fato: 'ms-segredo-guardou', lingua: 1, figura: 1 },
      { passos: ['ms-segredo-devolver'], fim: 'devolver', npc: 'ms-segredo-elke', fato: 'ms-segredo-devolveu', lingua: 0, figura: 0 },
    ]
    const arestas = def.nos.flatMap(n => n.saidas)
    for (const { passos, fim, npc, fato, lingua, figura } of casos) {
      const r = walk(def, passos, {}, recolheu.inv, true, recolheu.run)
      expect(r.run.no).toBe('ms-segredo-fim-' + fim)
      expect(r.inv.items['ms-segredo-caixinha']).toBeUndefined()
      expect(r.inv.items['ms-segredo-raposa'] || 0).toBe(figura)
      expect(r.run.evidencias).toHaveLength(lingua)
      expect(r.run.flags.includes('ms-segredo-consentimento')).toBe(fim === 'contar')
      expect(r.inv.ops.filter(op => op.endsWith(':ms-segredo-fecho'))).toHaveLength(1)
      let w = emptyWorld()
      for (const p of passos) {
        const m = arestas.find(e => e.id === p)!.lembra
        if (m) w = lembrar(w, m.npc, m.fato)
      }
      const salvo = cleanBondWorld(json(w))
      expect(salvo.bonds[npc]?.memoria).toEqual(w.bonds[npc]?.memoria)
      expect(cleanBondWorld(json(salvo))).toEqual(salvo)
      expect(Object.keys(salvo.bonds)).toEqual([npc])
      expect(lembranca(salvo, npc, MEMORIA_MUNDO[npc])?.fato).toBe(fato)
      expect(lembrar(salvo, npc, fato)).toEqual(salvo)
    }
  })

  it('contratos da revisão #415: cesto da troca, atalho de Investigação 1, verba da encomenda e lembrança do emprego', () => {
    // 1) ms-troca-cesto exige desafio de leitura mesmo com Mara ausente.
    const troca = storyOf('ms-troca', 'A0')!
    const bobina = walk(troca.def, ['ms-troca-bobina-pegar'], { ausentes: ['ms-troca-mara'] })
    const cesto = step(troca.def, cat, bobina.run, bobina.inv, 'ms-troca-cesto', { ausentes: ['ms-troca-mara'] })
    expect(cesto.ok && cesto.evidencia?.tipo).toBe('independente')
    expect(troca.lineFor('ms-troca-cesto')?.modalidade).toBe('ler')
    const cestoAjuda = step(troca.def, cat, bobina.run, bobina.inv, 'ms-troca-cesto-ajuda', { ausentes: ['ms-troca-mara'] })
    expect(cestoAjuda.ok && cestoAjuda.evidencia?.tipo).toBe('assistida')

    // 2) Atalho Investigação 1 economiza a ida ao mural, mas continua exigindo leitura em alemão.
    const invDef = storyOf('ms-investigacao', 'B1')!.def
    const atalho = walk(invDef, ['ms-investigacao-atalho', 'ms-investigacao-conferir'], { skills: { investigacao: 1 } })
    expect(atalho.run.terminada).toBe(true)
    expect(atalho.inv.items['ms-investigacao-desenho']).toBe(1)
    expect(atalho.run.evidencias).toHaveLength(1)
    expect(atalho.run.evidencias[0].tipo).toBe('independente')

    // 3) Verba de 4 € da encomenda só entra após desafio linguístico de leitura (e sem duplicar).
    const encDef = storyOf('ms-encomenda', 'A0')!.def
    const aceitou = walk(encDef, ['ms-encomenda-aceitar'], {})
    expect(aceitou.inv.items.euro).toBe(4)
    expect(aceitou.run.evidencias).toHaveLength(1)

    // 4) Cartão de agradecimento do emprego tem alemão fiel à Garderobe e é lembrança exponível na Casa inicial.
    const elogio = cat.get('ms-emprego-elogio')!
    expect(elogio.kind).toBe('lembranca')
    expect(elogio.nome).toContain('Garderobe')
  })
})

describe('Saint-Claire (#426)', () => {
  it('cinco histórias usam os dez moradores e os dez lugares do elenco acordado, sem misturar falas', () => {
    const francesas = MISSOES.filter(m => m.lingua === 'fr')
    expect(francesas).toHaveLength(5)
    const npcs = new Set<string>(), lugares = new Set<string>()
    for (const m of francesas) {
      expect(m.id).toMatch(/^ms-fr-/)
      expect(m.regiao).toBe('fr-saint-claire')
      const def = storyOf(m.id, 'B1')!.def
      for (const n of def.nos) {
        expect(n.regiao).toBe(m.regiao)
        lugares.add(n.lugar)
        for (const e of n.saidas) {
          if (e.npc) npcs.add(e.npc)
          if (e.lembra) npcs.add(e.lembra.npc)
          if (e.desafio) expect(e.desafio.lingua).toBe('fr')
          for (const item of Object.keys(e.dar || {})) {
            const origem = cat.get(item)?.origem
            if (origem && WORLD_NPCS[origem]) npcs.add(origem)
          }
        }
      }
      for (const c of enumerarCaminhos(def, cat)) {
        // O final incorpora recompensa concreta e uma memória específica da rota.
        const final = def.nos.flatMap(n => n.saidas).find(e => e.id === c.passagens.at(-1))!
        expect(Object.keys(final.dar || {})).not.toHaveLength(0)
        expect(final.lembra).toBeDefined()
        expect(final.op).toBe(m.id + '-fecho')
        expect(c.run.evidencias.some(e => e.lingua === 'fr')).toBe(true)
      }
    }
    expect(lugares).toEqual(new Set(Object.keys(LUGARES_SAINT_CLAIRE)))
    expect(npcs).toEqual(new Set(['nadia', 'ines', 'lucie', 'sc-marcel', 'sc-odile', 'sc-bastien', 'sc-colette', 'sc-theo', 'sc-yasmine', 'sc-gaspard']))
  })

  it('o recado da rádio exige leitura e escrita controlada (ou modelo assistido) em todos os finais', () => {
    const s = storyOf('ms-fr-radio', 'A0')!
    for (const c of enumerarCaminhos(s.def, cat)) {
      expect(c.run.evidencias.some(e => e.modalidade === 'ler')).toBe(true)
      const escrita = c.run.evidencias.find(e => e.modalidade === 'escrever')!
      expect(escrita).toBeDefined()
      expect(s.lineFor(escrita.edge)?.respostaDigitada).toBe(true)
    }
  })
})
