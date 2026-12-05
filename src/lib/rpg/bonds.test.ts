import { describe, it, expect } from 'vitest'
import { acompanhar, cleanBondWorld, concluir, convidar, convites, disponiveis, emptyWorld, encontrar, lembrar, MEM_MAX, responder, saudacao, tick } from './bonds'
import { LUNA_BOND, LUNA_GREETINGS, LUNA_ITEMS, LUNA_LINES, LUNA_NPCS, lunaLineFor, lunaQuests } from './luna'
import { PILOT_ITEMS, PILOT_NPCS } from './pilot'
import { catalog, emptyInventory } from './items'
import { validate } from './validate'
import { start, step } from './quest'
import { UNITS, bandIx, hasChunk, unitById } from './curriculum'

const DEFS = [LUNA_BOND]
const cat = catalog([...PILOT_ITEMS, ...LUNA_ITEMS])
const ids = (w: ReturnType<typeof emptyWorld>) => convites(DEFS, w).map(c => c.capitulo.id)

describe('vínculos: relógio de dias jogados', () => {
  it('um mês fora conta como um dia; abrir duas vezes no mesmo dia não conta', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    w = tick(w, '2026-12-05')
    expect(w.dia).toBe(1)
    w = tick(w, '2027-01-20')
    expect(w.dia).toBe(2)
  })

  it('o NPC convida, um capítulo por vez, e o próximo só depois de dias jogados', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    expect(ids(w)).toEqual(['gassi'])
    w = convidar(w, 'luna', 'gassi')
    w = responder(w, 'luna', 'gassi', 'aceitar')
    expect(ids(w)).toEqual([]) // em andamento: ela não propõe outro
    w = concluir(w, LUNA_BOND, 'gassi')
    expect(ids(w)).toEqual([]) // pfote pede 1 dia jogado
    w = tick(w, '2026-12-09')
    expect(ids(w)).toEqual(['pfote'])
  })

  it('ausência longa não tira nada: capítulos, memória e companhia ficam', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    for (const ch of ['gassi', 'pfote', 'schlossberg']) { w = responder(w, 'luna', ch, 'aceitar'); w = concluir(w, LUNA_BOND, ch); w = tick(w, `2026-12-${10 + w.dia * 3}`) }
    expect(w.bonds.luna.companheiro).toBe(true)
    const antes = JSON.stringify(w.bonds)
    w = tick(w, '2028-06-01')
    expect(JSON.stringify(w.bonds)).toBe(antes)
    w = encontrar(w, 'luna', '2027-01-01')
    expect(saudacao(w, 'luna', '2027-06-01').tipo).toBe('reencontro')
  })
})

describe('vínculos: consentimento e memória', () => {
  it('recusar é respeitado: ela não insiste, e o jogador pode pedir depois', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    w = encontrar(w, 'luna', '2026-12-05')
    w = convidar(w, 'luna', 'gassi')
    w = responder(w, 'luna', 'gassi', 'recusar')
    expect(ids(w)).toEqual([])
    w = tick(w, '2026-12-06'); w = tick(w, '2026-12-07')
    expect(ids(w)).toEqual([]) // nem dias depois
    expect(saudacao(w, 'luna', '2026-12-06')).toEqual({ tipo: 'depois-recusa', capitulo: 'gassi' })
    expect(disponiveis(LUNA_BOND, w).map(c => c.id)).toEqual(['gassi'])
    w = responder(w, 'luna', 'gassi', 'aceitar')
    expect(w.bonds.luna.capitulos.gassi).toBe('aceito')
  })

  it('repetir uma resposta ou concluir duas vezes não muda nada (idempotente)', () => {
    let w = responder(tick(emptyWorld(), '2026-12-05'), 'luna', 'gassi', 'aceitar')
    expect(responder(w, 'luna', 'gassi', 'aceitar')).toBe(w)
    w = concluir(w, LUNA_BOND, 'gassi')
    expect(concluir(w, LUNA_BOND, 'gassi')).toBe(w)
    expect(responder(w, 'luna', 'gassi', 'recusar')).toBe(w)
  })

  it('memória limitada, marcos para sempre', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    w = concluir(w, LUNA_BOND, 'gassi')
    for (let i = 0; i < 20; i++) w = lembrar(tick(w, `2027-01-${String(i + 1).padStart(2, '0')}`), 'luna', `viu-${i}`)
    expect(w.bonds.luna.memoria.length).toBe(MEM_MAX)
    expect(w.bonds.luna.capitulos.gassi).toBe('feito')
  })

  it('companhia só depois do capítulo que a libera, e o jogador desliga quando quiser', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    expect(acompanhar(w, LUNA_BOND, true)).toBe(w)
    w = concluir(concluir(concluir(w, LUNA_BOND, 'gassi'), LUNA_BOND, 'pfote'), LUNA_BOND, 'schlossberg')
    expect(w.bonds.luna.companheiro).toBe(true)
    w = acompanhar(w, LUNA_BOND, false)
    expect(w.bonds.luna.companheiro).toBe(false)
    expect(w.bonds.luna.capitulos.schlossberg).toBe('feito')
  })

  it('dado estranho volta a um mundo vazio sem quebrar', () => {
    expect(cleanBondWorld(null)).toEqual(emptyWorld())
    const w = cleanBondWorld({ dia: 3.7, ultimaData: '2026-12-05', bonds: { luna: { capitulos: { gassi: 'feito' }, memoria: [{ dia: 1, fato: 'x' }, 2] }, x: null } })
    expect(w.dia).toBe(3)
    expect(w.bonds.luna.memoria).toEqual([{ dia: 1, fato: 'x' }])
    expect(w.bonds.x).toBeUndefined()
  })

  it('primeira vez, rotina e o dia do capítulo', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    expect(saudacao(w, 'luna', '2026-12-05').tipo).toBe('primeira')
    w = encontrar(w, 'luna', '2026-12-05')
    expect(saudacao(w, 'luna', '2026-12-06').tipo).toBe('rotina')
    w = concluir(w, LUNA_BOND, 'gassi')
    expect(saudacao(w, 'luna', '2026-12-05').tipo).toBe('depois-capitulo')
    for (const g of Object.values(LUNA_GREETINGS)) expect(g.de && g.pt).toBeTruthy()
  })
})

describe('arco da Luna', () => {
  const quests = lunaQuests()

  it('todo capítulo aponta para uma quest, e toda quest passa no validador (sem euros também)', () => {
    for (const ch of LUNA_BOND.capitulos) expect(quests.some(q => q.id === ch.quest), ch.id).toBe(true)
    for (const q of quests) {
      const r = validate(q, cat)
      expect(r.erros, q.id).toEqual([])
      expect(r.ok).toBe(true)
    }
  })

  it('a veterinária é imediata: o primeiro passo do capítulo da pata não exige desafio', () => {
    const q = quests.find(x => x.id === 'luna-pfote')!
    const r = step(q, cat, start(q), emptyInventory(), 'direto-praxis')
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.run.no).toBe('praxis')
  })

  it('todo desafio tem fala na mesma língua e modalidade, com NPC conhecido', () => {
    const npcs = { ...PILOT_NPCS, ...LUNA_NPCS }
    for (const q of quests) for (const n of q.nos) for (const e of n.saidas) {
      if (e.npc) expect(npcs[e.npc], e.npc).toBeTruthy()
      if (!e.desafio) continue
      const l = lunaLineFor(e.id)
      expect(l, e.id).toBeTruthy()
      expect(l!.modalidade).toBe(e.desafio.modalidade)
      if (e.npc) expect(l!.npc).toBe(e.npc)
    }
  })

  it('arquiteto das falas: unidades presentes no texto, i+1, opções com porquê', () => {
    for (const l of LUNA_LINES) for (const [lvl, v] of Object.entries(l.nivel)) {
      expect(v.opcoes.length).toBeGreaterThanOrEqual(3)
      expect(new Set(v.opcoes).size).toBe(v.opcoes.length)
      expect(v.porque.length, l.id).toBe(v.opcoes.length)
      if (l.modalidade === 'falar') expect(v.opcoesGlosa?.length, l.id).toBe(v.opcoes.length)
      for (const id of v.ensina) {
        const u = unitById(id)!
        expect(u, id).toBeTruthy()
        expect(u.chunks.some(c => [v.fala, ...v.opcoes].some(t => hasChunk(t, c.t))), `${l.id}/${lvl}: ${id}`).toBe(true)
        expect(bandIx(u.faixa), `${l.id}/${lvl}: ${id}`).toBeLessThanOrEqual(lvl === 'A0' ? 1 : 3)
      }
    }
    expect(new Set(LUNA_LINES.map(l => l.id)).size).toBe(LUNA_LINES.length)
    expect(UNITS.filter(u => u.id.startsWith('de.')).length).toBeGreaterThan(10)
  })
})
