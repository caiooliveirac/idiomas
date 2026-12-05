// Cidade viva: calendário real de Freiburg, rotinas, mural, novidades e a gata da Frau Sommer.
import { describe, expect, it } from 'vitest'
import { WORLD_EVENTS, abertoAgora, activeEvents, eventById, eventName, feriadoBW, inWindow, janelaNoAno, momento, pascoa, proximos, worldNow } from './calendar'
import { LUGARES, ROTINAS, ondeEsta, proximaVez, quandoPt } from './routines'
import { AVISOS, AVISOS_EVENTO, AVISO_MINKA, cleanVisto, mural, novidades, semana } from './acontecimentos'
import { MINKA_LINES, minkaLineFor, minkaQuest } from './packs/cidade-minka'
import { FASNET_ID, FASNET_LINES, FASNET_MEMORIA, fasnetQuest } from './packs/festival-fasnet'
import { WICHTEL_ID, WICHTEL_LINES, WICHTEL_MEMORIA, wichtelQuest } from './packs/festival-wichteln'
import { NIKOLAUS_ID, NIKOLAUS_LINES, NIKOLAUS_MEMORIA, nikolausQuest } from './packs/festival-nikolaus'
import { RESIDENTES, ouvidos, paradeiroResidente } from './residentes'
import { PACKS, VISITANTES_MUNDO, WORLD_CATALOG, WORLD_NPCS, storyOf } from './stories'
import { validate } from './validate'
import { options, restaurar, start, step, type Ctx } from './quest'
import { emptyInventory, type Inventory } from './items'
import { bandIx, hasChunk, unitById } from './curriculum'

const D = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min)
const ev = (id: string) => eventById(id)!

describe('calendário de Freiburg', () => {
  it('Páscoa e Fasnet: 2027 cai de 04 a 09/02, como no calendário da Narrenzunft', () => {
    expect(pascoa(2027).toDateString()).toBe(D(2027, 3, 28).toDateString())
    expect(pascoa(2026).toDateString()).toBe(D(2026, 4, 5).toDateString())
    const [ini, fim] = janelaNoAno(ev('fasnet'), 2027)!
    expect([ini.getDate(), ini.getMonth() + 1, fim.getDate(), fim.getMonth() + 1]).toEqual([4, 2, 9, 2])
    expect(ini.getDay()).toBe(4) // Schmutziger Dunschdig é quinta
  })

  it('Weinfest: 6 dias a partir da 1ª quinta de julho (2027: 01–06/07)', () => {
    const [ini, fim] = janelaNoAno(ev('weinfest'), 2027)!
    expect([ini.getDate(), fim.getDate(), ini.getDay()]).toEqual([1, 6, 4])
    expect(abertoAgora(ev('weinfest'), D(2027, 7, 2, 20))).toBe(true)
    expect(abertoAgora(ev('weinfest'), D(2027, 7, 2, 11))).toBe(false)
  })

  it('Münstermarkt: seg–sáb de manhã, fecha domingo, feriado e 15/08; 24/12 até 14h', () => {
    const m = ev('muenstermarkt')
    expect(abertoAgora(m, D(2026, 12, 5, 9))).toBe(true) // sábado
    expect(abertoAgora(m, D(2026, 12, 5, 14, 30))).toBe(false)
    expect(inWindow(m, D(2026, 12, 6))).toBe(false) // domingo
    expect(inWindow(m, D(2026, 12, 25))).toBe(false) // Natal
    expect(feriadoBW(D(2027, 3, 26))).toBe(true) // Sexta-Feira Santa
    expect(inWindow(m, D(2026, 8, 15))).toBe(false)
    expect(abertoAgora(m, D(2026, 12, 24, 13, 50))).toBe(true)
    expect(abertoAgora(m, D(2026, 12, 24, 14, 10))).toBe(false)
  })

  it('mercado de Natal vira o dia com reprise; o Nikolaus é só em 6/12', () => {
    expect(activeEvents(D(2026, 12, 6))).toEqual(expect.arrayContaining(['weihnachtsmarkt', 'nikolaus']))
    expect(activeEvents(D(2026, 12, 7))).not.toContain('nikolaus')
    expect(activeEvents(D(2026, 7, 20), ['fasnet'])).toContain('fasnet')
  })

  it('worldNow junta eventos do dia, momento do dia e o que está aberto', () => {
    const w = worldNow(D(2026, 12, 5, 9))
    expect(w).toEqual(expect.arrayContaining(['weihnachtsmarkt', 'manha', 'aberto:muenstermarkt']))
    expect(worldNow(D(2026, 12, 5, 22))).toContain('noite')
    expect([momento(D(2026, 1, 1, 6)), momento(D(2026, 1, 1, 12)), momento(D(2026, 1, 1, 5))]).toEqual(['manha', 'tarde', 'noite'])
    expect(eventName('aberto:muenstermarkt')).toMatch(/Münstermarkt/)
    expect(eventName('noite')).toMatch(/noite/)
  })

  it('o que vem aí: em 05/12 o próximo é o Nikolaus amanhã; rotina semanal não entra', () => {
    const p = proximos(D(2026, 12, 5), 'de-altstadt')
    expect(p[0].ev.id).toBe('nikolaus')
    expect(p[0].dias).toBe(1)
    expect(p.some(x => x.ev.id === 'muenstermarkt')).toBe(false)
  })

  it('todo evento tem fonte, lugar e o que muda; Oktoberfest não existe em Freiburg', () => {
    for (const e of WORLD_EVENTS) {
      expect(e.fonte, e.id).toMatch(/^https:\/\//)
      expect(e.muda.length, e.id).toBeGreaterThan(0)
      expect(e.lugar, e.id).toBeTruthy()
    }
    expect(WORLD_EVENTS.some(e => /oktoberfest/i.test(e.id + e.de))).toBe(false)
  })
})

describe('rotinas', () => {
  it('cada pessoa sempre está em algum lugar conhecido (nunca some do mundo)', () => {
    for (const r of ROTINAS) {
      expect(WORLD_NPCS[r.npc], r.npc).toBeTruthy()
      for (let h = 0; h < 24; h++) for (const dia of [5, 6, 7, 8]) {
        const p = ondeEsta(r.npc, D(2026, 12, dia, h))!
        expect(LUGARES[p.lugar.id], `${r.npc} ${dia} ${h}h`).toBeTruthy()
      }
      for (const b of r.blocos) expect(LUGARES[b.lugar], `${r.npc}: ${b.lugar}`).toBeTruthy()
    }
  })

  it('a feirante está na banca de manhã e não no domingo; o antiquário fecha às segundas', () => {
    expect(ondeEsta('frau-yilmaz', D(2026, 12, 5, 9))!.lugar.id).toBe('muensterplatz')
    expect(ondeEsta('frau-yilmaz', D(2026, 12, 6, 9))!.lugar.id).not.toBe('muensterplatz')
    expect(ondeEsta('herr-brandt', D(2026, 12, 7, 11))!.lugar.id).not.toBe('antiquariat')
    expect(ondeEsta('herr-brandt', D(2026, 12, 8, 11))!.lugar.id).toBe('antiquariat')
    expect(ondeEsta('frau-keller', D(2026, 12, 5, 18, 30))!.lugar.id).toBe('stadtgarten')
  })

  it('o visitante só fica na banca enquanto o mercado de Natal está aberto', () => {
    expect(ondeEsta('toni-wehrle', D(2026, 12, 5, 15))!.trabalhando).toBe(true)
    expect(ondeEsta('toni-wehrle', D(2026, 12, 5, 22))!.trabalhando).toBe(false)
    expect(ondeEsta('toni-wehrle', D(2027, 3, 3, 15))!.trabalhando).toBe(false)
  })

  it('próxima vez: de sábado à noite, a feirante volta segunda às 6h', () => {
    const agora = D(2026, 12, 5, 20)
    const t = proximaVez('frau-yilmaz', 'muensterplatz', agora)!
    expect([t.getDay(), t.getHours()]).toEqual([1, 6])
    expect(quandoPt(t, agora)).toBe('segunda às 6h')
    expect(quandoPt(D(2026, 12, 6, 9, 30), agora)).toBe('amanhã às 9h30')
  })
})

describe('mural e novidades', () => {
  it('o mural é o mesmo na mesma semana e troca na seguinte; eventos põem aviso 10 dias antes', () => {
    const seg = mural(D(2026, 12, 7)), sex = mural(D(2026, 12, 11))
    expect(seg.map(a => a.id)).toEqual(sex.map(a => a.id))
    expect(semana(D(2026, 12, 7))).toBe('2026-W50')
    expect(mural(D(2026, 12, 5)).map(a => a.id)).toEqual(expect.arrayContaining(['cidade-ev-weihnachtsmarkt', 'cidade-ev-nikolaus', 'cidade-av-minka']))
    expect(mural(D(2027, 1, 28)).map(a => a.id)).toContain('cidade-ev-fasnet')
    expect(mural(D(2026, 12, 5), { minkaFeita: true }).map(a => a.id)).not.toContain('cidade-av-minka')
    const ids = [...AVISOS, ...AVISOS_EVENTO, AVISO_MINKA].map(a => a.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const a of AVISOS_EVENTO) expect(eventById(a.evento!), a.id).toBeTruthy()
  })

  it('volta depois de um mês: o que começou, o que acabou e quem chegou, sem cobrança', () => {
    const hoje = D(2026, 12, 5)
    const n = novidades({ data: '2026-11-01', avisos: [] }, hoje, mural(hoje), VISITANTES_MUNDO, WORLD_NPCS)
    const t = n.map(x => x.texto).join(' | ')
    expect(t).toMatch(/Começou: Weihnachtsmarkt/)
    expect(t).toMatch(/fora teve Narrenbier/)
    expect(t).toMatch(/Toni Wehrle chegou/)
    expect(t).not.toMatch(/perdeu|perdido/i)
    expect(novidades(null, hoje, mural(hoje), VISITANTES_MUNDO, WORLD_NPCS)).toEqual([])
    // no mesmo dia, só avisos ainda não vistos
    const vistos = mural(hoje).map(a => a.id)
    expect(novidades({ data: '2026-12-05', avisos: vistos }, hoje, mural(hoje), VISITANTES_MUNDO, WORLD_NPCS)).toEqual([])
    expect(cleanVisto({ data: 'x' })).toBeNull()
    expect(cleanVisto({ data: '2026-12-05', avisos: ['a', 3] })).toEqual({ data: '2026-12-05', avisos: ['a'] })
  })
})

describe('a gata da Frau Sommer', () => {
  const q = minkaQuest(), cat = WORLD_CATALOG
  const play = (path: string[], ctx: Ctx = {}, inv: Inventory = emptyInventory()) => {
    let run = start(q)
    for (const id of path) { const r = step(q, cat, run, inv, id, ctx); if (r.ok === false) throw new Error(`${id}: ${r.motivo}`); run = r.run; inv = r.inv }
    return { run, inv }
  }

  it('passa no validador: sem NPC, sem hora certa, e a feira fechar no meio não prende', () => {
    expect(validate(q, cat).erros).toEqual([])
    expect(storyOf('cidade-minka', 'A0')?.def.id).toBe('cidade-minka')
  })

  it('conhecer a rotina da cidade abre atalho na hora certa', () => {
    // de manhã com a feira aberta: uma pista basta
    const manha = { eventos: worldNow(D(2026, 12, 5, 9)) }
    const r = play(['cidade-aushang', 'cidade-marktzettel', 'cidade-fischstand', 'cidade-locken', 'cidade-erzaehlen'], manha)
    expect(r.run.terminada).toBe(true)
    expect(r.inv.items['cidade-gutschein']).toBe(1)
    // à noite a feira está fechada: a pista da manhã não serve, a do Bächle sim
    const noite = { eventos: worldNow(D(2026, 12, 5, 21)) }
    const r2 = play(['cidade-aushang', 'cidade-marktzettel'], noite)
    expect(options(q, r2.run, r2.inv, noite).find(o => o.edge.id === 'cidade-fischstand')!.bloqueio).toMatch(/aberto:muenstermarkt/)
    expect(play(['cidade-aushang', 'cidade-pfoten', 'cidade-abend', 'cidade-karton', 'cidade-zettel'], noite).run.terminada).toBe(true)
  })

  it('a qualquer hora, juntar as duas pistas resolve; sem conversa nenhuma também', () => {
    const r = play(['cidade-aushang', 'cidade-marktzettel', 'cidade-pfoten', 'cidade-weg', 'cidade-karton', 'cidade-zettel'])
    expect(r.run.terminada).toBe(true)
    expect(r.inv.items['cidade-foto-minka']).toBe(1)
    expect(r.inv.items['cidade-gutschein']).toBeUndefined()
  })

  it('falas: todo desafio tem fala, unidades no texto, i+1 e porquê por opção', () => {
    for (const n of q.nos) for (const e of n.saidas) {
      if (e.npc) expect(WORLD_NPCS[e.npc], e.npc).toBeTruthy()
      if (!e.desafio) continue
      const l = minkaLineFor(e.id)!
      expect(l, e.id).toBeTruthy()
      expect(l.modalidade).toBe(e.desafio.modalidade)
      if (e.npc) expect(l.npc).toBe(e.npc)
    }
    for (const l of MINKA_LINES) for (const [lvl, v] of Object.entries(l.nivel)) {
      expect(new Set(v.opcoes).size).toBe(v.opcoes.length)
      expect(v.porque.length, l.id).toBe(v.opcoes.length)
      if (l.modalidade === 'falar') expect(v.opcoesGlosa?.length, l.id).toBe(v.opcoes.length)
      for (const id of v.ensina) {
        const u = unitById(id)!
        expect(u, id).toBeTruthy()
        expect(u.chunks.some(c => [v.fala, ...v.opcoes].some(t => hasChunk(t, c.t))), `${l.id}/${lvl}: ${id}`).toBe(true)
        expect(bandIx(u.faixa)).toBeLessThanOrEqual(lvl === 'A0' ? 1 : 3)
      }
    }
  })
})

describe('Fasnet nas Beizen', () => {
  const q = fasnetQuest(), cat = WORLD_CATALOG
  const play = (path: string[], ctx: Ctx = {}) => {
    let run = start(q), inv: Inventory = emptyInventory()
    for (const id of path) { const r = step(q, cat, run, inv, id, ctx); if (r.ok === false) throw new Error(`${id}: ${r.motivo}`); run = r.run; inv = r.inv }
    return { run, inv }
  }

  it('passa no validador e está no diário', () => {
    expect(validate(q, cat).erros).toEqual([])
    expect(storyOf(FASNET_ID, 'B1')?.def.id).toBe(FASNET_ID)
  })

  it('na Fasnet (ou reprise) é a Beize; fora dela, o ensaio na Zunftstube', () => {
    expect(options(q, start(q), emptyInventory()).find(o => o.edge.id === 'festival-beize')!.bloqueio).toMatch(/fasnet/)
    expect(options(q, start(q), emptyInventory(), { eventos: worldNow(D(2027, 2, 5, 21)) }).find(o => o.edge.id === 'festival-beize')!.bloqueio).toBeNull()
  })

  it('três Larven reconhecidas: três Orden, o convite e a plaqueta; cada Narr lembra de você', () => {
    const r = play(['festival-zunftstube', 'festival-narr1', 'festival-orden1', 'festival-narr2-ajuda', 'festival-orden2', 'festival-narr3', 'festival-orden3', 'festival-narro', 'festival-mitlaufen'])
    expect(r.run.terminada).toBe(true)
    expect(r.inv.items['festival-orden']).toBe(3)
    expect(r.inv.items['festival-plakette']).toBe(1)
    for (const n of q.nos) for (const e of n.saidas) if (e.lembra) expect(FASNET_MEMORIA[e.lembra.npc]?.[e.lembra.fato], e.id).toBeTruthy()
  })

  it('voltar ao ponto seguro antes de aceitar o Orden não perde o Narr (Codex)', () => {
    const r = play(['festival-zunftstube', 'festival-narr1'])
    const volta = restaurar(r.run)
    expect(volta.no).toBe('beize')
    expect(options(q, volta, r.inv).find(o => o.edge.id === 'festival-narr1')!.bloqueio).toBeNull()
  })

  it('sem acertar ninguém, a meia-noite termina a noite (nunca preso)', () => {
    const r = play(['festival-zunftstube', 'festival-mitternacht'])
    expect(r.run.terminada).toBe(true)
    expect(r.inv.items['festival-kuechli']).toBe(1)
  })

  it('falas: unidades no texto, i+1, porquê por opção; o hábito de cada Narr bate com a rotina dele', () => {
    for (const l of FASNET_LINES) for (const [lvl, v] of Object.entries(l.nivel)) {
      expect(v.porque.length, l.id).toBe(v.opcoes.length)
      if (l.modalidade === 'falar') expect(v.opcoesGlosa?.length, l.id).toBe(v.opcoes.length)
      for (const id of v.ensina) {
        const u = unitById(id)!
        expect(u.chunks.some(c => [v.fala, ...v.opcoes].some(t => hasChunk(t, c.t))), `${l.id}/${lvl}: ${id}`).toBe(true)
        expect(bandIx(u.faixa)).toBeLessThanOrEqual(lvl === 'A0' ? 1 : 3)
      }
    }
    // a rotina confirma a pista: feirante na banca de manhã, antiquário fora da loja na segunda, vizinha no Stadtgarten às 7h
    expect(ondeEsta('frau-yilmaz', D(2026, 12, 5, 7))!.lugar.id).toBe('muensterplatz')
    expect(ondeEsta('herr-brandt', D(2026, 12, 7, 11))!.lugar.id).not.toBe('antiquariat')
    expect(ondeEsta('frau-keller', D(2026, 12, 5, 7, 15))!.lugar.id).toBe('stadtgarten')
  })
})

describe('Wichteln no Advento', () => {
  const q = wichtelQuest(), cat = WORLD_CATALOG
  const advento: Ctx = { eventos: worldNow(D(2026, 12, 12, 17)) }
  const play = (path: string[], ctx: Ctx = {}, euro = 0) => {
    let run = start(q), inv: Inventory = emptyInventory()
    if (euro) inv = { ...inv, items: { ...inv.items, euro } }
    for (const id of path) { const r = step(q, cat, run, inv, id, ctx); if (r.ok === false) throw new Error(`${id}: ${r.motivo}`); run = r.run; inv = r.inv }
    return { run, inv }
  }

  it('passa no validador e está no diário', () => {
    expect(validate(q, cat).erros).toEqual([])
    expect(storyOf(WICHTEL_ID, 'B1')?.def.id).toBe(WICHTEL_ID)
  })

  it('sem dinheiro, sem mercado e sem a Frau Keller: estrela de palha e etiqueta terminam (nunca preso)', () => {
    const r = play(['festival-aushang', 'festival-stern', 'festival-karte-kurz', 'festival-schenken-stern', 'festival-danken'])
    expect(r.run.terminada).toBe(true)
    expect(r.inv.items['festival-zahnrad-keks']).toBe(1)
    expect(r.inv.items['festival-strohstern'] || 0).toBe(0)
  })

  it('comprar Springerle exige a pista e o mercado aberto (ou reprise)', () => {
    const r = play(['festival-regeln'])
    const op = (ctx: Ctx, run = r.run) => options(q, run, { ...r.inv, items: { ...r.inv.items, euro: 20 } }, ctx).find(o => o.edge.id === 'festival-springerle-kaufen')!.bloqueio
    expect(op(advento)).not.toBeNull()
    const comPista = play(['festival-regeln', 'festival-schaufenster']).run
    expect(op({}, comPista)).not.toBeNull()
    expect(op(advento, comPista)).toBeNull()
  })

  it('o presente certo fica na memória do Herr Brandt; adivinhar o Wichtel, na da Frau Sommer', () => {
    const r = play(['festival-regeln', 'festival-tipp-sommer-ajuda', 'festival-backen', 'festival-karte', 'festival-schenken-springerle', 'festival-raten'])
    expect(r.run.terminada).toBe(true)
    const c = play(['festival-regeln', 'festival-schaufenster', 'festival-springerle-kaufen', 'festival-karte', 'festival-schenken-springerle'], advento, 10)
    expect(c.inv.items.euro).toBe(2)
    for (const n of q.nos) for (const e of n.saidas) if (e.lembra) expect(WICHTEL_MEMORIA[e.lembra.npc]?.[e.lembra.fato], e.id).toBeTruthy()
  })

  it('um presente só: depois de conseguir um, os outros fecham', () => {
    const r = play(['festival-regeln', 'festival-stern'])
    expect(r.run.no).toBe('karte')
  })

  it('falas: unidades no texto, i+1, porquê por opção', () => {
    for (const l of WICHTEL_LINES) for (const [lvl, v] of Object.entries(l.nivel)) {
      expect(v.porque.length, l.id).toBe(v.opcoes.length)
      if (l.modalidade === 'falar') expect(v.opcoesGlosa?.length, l.id).toBe(v.opcoes.length)
      for (const id of v.ensina) {
        const u = unitById(id)!
        expect(u.chunks.some(c => [v.fala, ...v.opcoes].some(t => hasChunk(t, c.t))), `${l.id}/${lvl}: ${id}`).toBe(true)
        expect(bandIx(u.faixa)).toBeLessThanOrEqual(lvl === 'A0' ? 1 : 3)
      }
    }
  })
})

describe('Nikolaus: a bota da Mia', () => {
  const q = nikolausQuest(), cat = WORLD_CATALOG
  const play = (path: string[], ctx: Ctx = {}) => {
    let run = start(q), inv: Inventory = emptyInventory()
    for (const id of path) { const r = step(q, cat, run, inv, id, ctx); if (r.ok === false) throw new Error(`${id}: ${r.motivo}`); run = r.run; inv = r.inv }
    return { run, inv }
  }

  it('passa no validador e está no diário', () => {
    expect(validate(q, cat).erros).toEqual([])
    expect(storyOf(NIKOLAUS_ID, 'B1')?.def.id).toBe(NIKOLAUS_ID)
  })

  it('sem o Jonas, sem a Mia e fora do dia 6: bilhete, caderno e escada terminam (nunca preso)', () => {
    const r = play(['festival-nik-zettel', 'festival-nik-fuellen', 'festival-nik-heft-ajuda', 'festival-nik-treppe'])
    expect(r.run.terminada).toBe(true)
    expect(r.inv.items['festival-dambedei']).toBe(1)
    expect(r.inv.items['festival-nikolaustuete'] || 0).toBe(0)
  })

  it('o mapa do céu exige ler o desejo; o Nikolaus do Rathausplatz só no dia 6 (ou reprise)', () => {
    const r = play(['festival-nik-jonas'])
    expect(options(q, r.run, r.inv).find(o => o.edge.id === 'festival-nik-sternkarte')!.bloqueio).not.toBeNull()
    const v = play(['festival-nik-jonas', 'festival-nik-wunsch', 'festival-nik-sternkarte', 'festival-nik-vers'])
    expect(options(q, v.run, v.inv, { eventos: worldNow(D(2026, 12, 8, 17)) }).find(o => o.edge.id === 'festival-nik-rathausplatz')!.bloqueio).not.toBeNull()
    const dia6: Ctx = { eventos: worldNow(D(2026, 12, 6, 17)) }
    const f = play(['festival-nik-jonas', 'festival-nik-wunsch', 'festival-nik-sternkarte', 'festival-nik-vers', 'festival-nik-rathausplatz'], dia6)
    expect(f.run.terminada).toBe(true)
    for (const n of q.nos) for (const e of n.saidas) if (e.lembra) expect(NIKOLAUS_MEMORIA[e.lembra.npc]?.[e.lembra.fato], e.id).toBeTruthy()
  })

  it('falas: unidades no texto, i+1, porquê por opção', () => {
    for (const l of NIKOLAUS_LINES) for (const [lvl, v] of Object.entries(l.nivel)) {
      expect(v.porque.length, l.id).toBe(v.opcoes.length)
      if (l.modalidade === 'falar') expect(v.opcoesGlosa?.length, l.id).toBe(v.opcoes.length)
      for (const id of v.ensina) {
        const u = unitById(id)!
        expect(u.chunks.some(c => [v.fala, ...v.opcoes].some(t => hasChunk(t, c.t))), `${l.id}/${lvl}: ${id}`).toBe(true)
        expect(bandIx(u.faixa)).toBeLessThanOrEqual(lvl === 'A0' ? 1 : 3)
      }
    }
  })
})

describe('residentes da cidade', () => {
  it('têm id próprio, rotina em lugares conhecidos e nunca somem', () => {
    for (const r of RESIDENTES) {
      expect(r.id.startsWith('cidade-res-'), r.id).toBe(true)
      // DC-5: continuam residentes (não ganham história fixa), mas o Diretor pode propor
      // encontros ocasionais com eles. O elenco precisa usar o MESMO id e identidade.
      if (WORLD_NPCS[r.id]) {
        expect(WORLD_NPCS[r.id], r.id).toEqual({ nome: r.nome, papel: r.papel, lingua: 'de' })
        expect(PACKS.filter(p => p.npcs[r.id]).map(p => p.id), r.id).toEqual(['diretor'])
      }
      expect(r.rotina.npc).toBe(r.id)
      for (const b of r.rotina.blocos) expect(LUGARES[b.lugar], `${r.id}: ${b.lugar}`).toBeTruthy()
      for (let h = 0; h < 24; h++) expect(LUGARES[paradeiroResidente(r.id, D(2026, 12, 5, h))!.lugar.id]).toBeTruthy()
      expect(r.falas.filter(f => !f.evento).length, r.id).toBeGreaterThanOrEqual(2)
      for (const f of r.falas) { expect(f.de && f.pt, r.id).toBeTruthy(); if (f.evento) expect(eventById(f.evento), f.evento).toBeTruthy() }
    }
  })

  it('sábado de manhã a florista está na feira; de madrugada ninguém está na rua', () => {
    const manha = ouvidos(D(2026, 12, 5, 9))
    expect(manha.find(o => o.res.id === 'cidade-res-maurer')!.onde.lugar.id).toBe('muensterplatz')
    expect(ouvidos(D(2026, 12, 5, 3))).toEqual([])
  })

  it('a frase é a mesma na mesma hora e, em festival, é a do festival', () => {
    const t = D(2026, 12, 5, 9, 10)
    expect(ouvidos(t).map(o => o.fala.de)).toEqual(ouvidos(D(2026, 12, 5, 9, 50)).map(o => o.fala.de))
    expect(ouvidos(t).find(o => o.res.id === 'cidade-res-maurer')!.fala.evento).toBe('weihnachtsmarkt')
    expect(ouvidos(D(2027, 3, 6, 9)).find(o => o.res.id === 'cidade-res-maurer')!.fala.evento).toBeUndefined()
  })
})
