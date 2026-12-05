import { describe, it, expect, vi } from 'vitest'
import { CASA_LINES, CASA_MEMORIA, casaLineFor, wohnungQuest } from './packs/casa-wohnung'
import { WORLD_CATALOG as cat, WORLD_NPCS, storyOf } from './stories'
import { validate } from './validate'
import { options, start, step } from './quest'
import { applyOp, emptyInventory, type Inventory } from './items'
import { bandIx, hasChunk, unitById } from './curriculum'
import { MOVEIS, cleanCasa, comprarMovel, dativo, emptyCasa, expor, exponiveis, lugaresDe, montarMovel, moradiasDe, mudar, perguntaDe, precoMovel, reconciliar, responderVisita, visitantes } from './casa'
import type { Provenance } from './provenance'

const q = wohnungQuest()
const play = (path: string[], inv: Inventory = emptyInventory()) => {
  let run = start(q)
  for (const id of path) {
    const r = step(q, cat, run, inv, id)
    if (r.ok === false) throw new Error(`${id}: ${r.motivo}`)
    run = r.run; inv = r.inv
  }
  return { run, inv }
}
const give = (inv: Inventory, items: Record<string, number>) => { const r = applyOp(inv, { id: `t:${JSON.stringify(items)}`, kind: 'obter', add: items }, cat); if (r.ok === false) throw new Error(r.motivo); return r.inv }

describe('um apartamento só seu', () => {
  it('passa no validador, também com 8 € (golpe possível)', () => {
    expect(validate(q, cat).erros).toEqual([])
    expect(validate(q, cat, give(emptyInventory(), { euro: 8 })).erros).toEqual([])
    expect(storyOf('casa-wohnung', 'A0')?.def.id).toBe('casa-wohnung')
  })

  it('três finais, cada um com a sua chave', () => {
    expect(play(['anzeige-neubau', 'zur-neubau', 'mertens-vertrag']).inv.items['casa-schluessel-neubau']).toBe(1)
    expect(play(['anzeige-altbau', 'zur-altbau', 'brunner-fuehrung-ajuda', 'altbau-calado', 'selbstauskunft']).inv.items['casa-schluessel-altbau']).toBe(1)
    // a mansarda só existe se você perguntar à vizinha; e a carta dela vale no Altbau
    const pre = play(['anzeige-altbau'])
    expect(options(q, pre.run, pre.inv).find(o => o.edge.id === 'zur-dach')!.bloqueio).toBeTruthy()
    expect(play(['keller-tipp', 'zur-dach', 'baumann-dach']).inv.items['casa-schluessel-dach']).toBe(1)
    expect(play(['keller-tipp', 'anzeige-altbau', 'zur-altbau', 'brunner-fuehrung', 'brunner-frage', 'empfehlung-keller']).run.terminada).toBe(true)
  })

  it('o golpe custa dinheiro de verdade, ou é desmascarado lendo; e não se repete', () => {
    const caiu = play(['anzeige-traum', 'traum-schreiben', 'traum-zahlen'], give(emptyInventory(), { euro: 10 }))
    expect(caiu.inv.items.euro).toBe(2)
    expect(caiu.run.flags).toContain('casa-caiu-golpe')
    expect(options(q, caiu.run, caiu.inv).find(o => o.edge.id === 'traum-schreiben')!.bloqueio).toBeTruthy()
    const leu = play(['anzeige-traum', 'traum-schreiben', 'traum-mail'], give(emptyInventory(), { euro: 10 }))
    expect(leu.inv.items.euro).toBe(10)
  })

  it('falas: todo desafio tem fala nas duas faixas, unidade no texto e porquê por opção', () => {
    for (const n of q.nos) for (const e of n.saidas) {
      if (e.npc) expect(WORLD_NPCS[e.npc], e.npc).toBeTruthy()
      if (!e.desafio) continue
      const l = casaLineFor(e.id)!
      expect(l, e.id).toBeTruthy()
      expect(l.modalidade).toBe(e.desafio.modalidade)
      if (e.npc) expect(l.npc).toBe(e.npc)
    }
    for (const l of CASA_LINES) for (const [lvl, v] of Object.entries(l.nivel)) {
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
    for (const n of q.nos) for (const e of n.saidas) if (e.lembra) expect(CASA_MEMORIA[e.lembra.npc as 'frau-keller']?.[e.lembra.fato as 'casa-vizinho']).toBeTruthy()
  })
})

describe('casa', () => {
  const prov: Provenance = {
    kuckucksuhr: { quando: '2026-12-05', lugar: 'oficina', regiao: 'de-altstadt', quest: 'feira-relogio', titulo: 'O relógio', com: 'herr-brandt' },
    'foto-stadtgarten': { quando: '2026-12-04', lugar: 'porta', regiao: 'de-altstadt', quest: 'luna-gassi', titulo: 'Luna', com: 'frau-keller' },
  }
  const inv0 = give(emptyInventory(), { kuckucksuhr: 1, 'foto-stadtgarten': 1, 'leine-luna': 1, euro: 30 })

  it('expõe só o que pode, respeita vagas e tipo, e um objeto fica num lugar só', () => {
    const ids = exponiveis(inv0, cat).map(d => d.id)
    expect(ids).toContain('kuckucksuhr')
    expect(ids).not.toContain('leine-luna') // emprestada, de missão
    expect(ids).not.toContain('euro')
    let st = emptyCasa()
    const r = expor(st, inv0, cat, 'regal', 'kuckucksuhr')
    expect(r.ok).toBe(true); st = r.st
    st = (expor(st, inv0, cat, 'fensterbank', 'kuckucksuhr') as { st: typeof st }).st
    expect(st.expostos.regal).toEqual([])
    expect(st.expostos.fensterbank).toEqual(['kuckucksuhr'])
    expect(expor(st, inv0, cat, 'nada', 'kuckucksuhr').ok).toBe(false)
  })

  it('a chave decide onde dá para morar; mudar leva o que cabe', () => {
    expect(moradiasDe(inv0).map(m => m.id)).toEqual(['wg'])
    let st = (expor(emptyCasa(), inv0, cat, 'fensterbank', 'kuckucksuhr') as { st: ReturnType<typeof emptyCasa> }).st
    expect(mudar(st, inv0, 'altbau').ok).toBe(false)
    const inv = give(inv0, { 'casa-schluessel-altbau': 1 })
    const r = mudar(st, inv, 'altbau')
    expect(r.ok).toBe(true); st = r.st
    expect(st.expostos.fensterbank).toEqual(['kuckucksuhr'])
    expect(lugaresDe(st).map(l => l.id)).toContain('kachelofen')
    // sem a chave (algo deu errado no save), volta para o quarto
    expect(reconciliar(st, inv0).moradia).toBe('wg')
  })

  it('móvel: compra com euro uma vez, barganha só onde a etiqueta diz VB, e o espaço limita', () => {
    const vitrine = MOVEIS.find(m => m.item === 'casa-movel-vitrine')!
    const rahmen = MOVEIS.find(m => m.item === 'casa-movel-rahmen')!
    expect(precoMovel(vitrine, 0)).toBe(18)
    expect(precoMovel(vitrine, 1)).toBe(15)
    expect(precoMovel(rahmen, 1)).toBe(3)
    const r = comprarMovel(inv0, cat, vitrine, 1)
    expect(r.ok && r.inv.items.euro).toBe(15)
    if (!r.ok) return
    expect(comprarMovel(r.inv, cat, vitrine, 1).inv.items.euro).toBe(15)
    expect(comprarMovel(emptyInventory(), cat, vitrine, 0).ok).toBe(false)
    const inv = comprarMovel(r.inv, cat, rahmen, 0)
    if (!inv.ok) throw new Error()
    let st = montarMovel(emptyCasa(), inv.inv, vitrine.item).st
    expect(lugaresDe(st).map(l => l.id)).toContain('vitrine')
    expect(montarMovel(st, inv.inv, rahmen.item).ok).toBe(false) // no quarto cabe 1 móvel
    expect(exponiveis(inv.inv, cat).map(d => d.id)).not.toContain(vitrine.item)
  })

  it('visitas: quem esteve com você aparece e pergunta pelo objeto de outra pessoa', () => {
    let st = (expor(emptyCasa(), inv0, cat, 'regal', 'kuckucksuhr') as { st: ReturnType<typeof emptyCasa> }).st
    st = (expor(st, inv0, cat, 'fensterbank', 'foto-stadtgarten') as { st: typeof st }).st
    const quem = visitantes(st, prov, '2026-12-05')
    expect(quem).toHaveLength(1)
    expect(['herr-brandt', 'frau-keller']).toContain(quem[0])
    expect(visitantes(st, prov, '2026-12-05')).toEqual(quem) // estável no dia
    const p = perguntaDe(st, prov, cat, WORLD_NPCS, 'frau-keller', '2026-12-05')!
    expect(p.item).toBe('kuckucksuhr')
    expect(p.opcoes[p.certa].de).toBe('Das habe ich von Herrn Brandt.')
    expect(new Set(p.opcoes.map(o => o.de)).size).toBe(3)
    const st2 = responderVisita(st, '2026-12-05', p, true)
    expect(responderVisita(st2, '2026-12-05', p, false)).toBe(st2)
    // na mansarda, a vizinha vem todo dia
    const dach = mudar(st, give(inv0, { 'casa-schluessel-dach': 1 }), 'dach')
    expect(dach.ok && visitantes(dach.st, prov, '2026-12-06')[0]).toBe('frau-keller')
  })

  it('dativo e limpeza do salvo', () => {
    expect(dativo('Herr Brandt')).toBe('Herrn Brandt')
    expect(dativo('Frau Keller')).toBe('Frau Keller')
    expect(cleanCasa({ moradia: 'xx', moveis: ['casa-movel-vitrine', 'kuckucksuhr', 3], expostos: { regal: ['a', 1] } })).toEqual({ moradia: 'wg', moveis: ['casa-movel-vitrine'], expostos: { regal: ['a'] }, visitas: {} })
    expect(cleanCasa(null)).toEqual(emptyCasa())
  })
})

describe('gravação da casa', () => {
  it('voltar à aba antes da gravação atrasada lê o estado novo', async () => {
    const { loadCasa, saveCasa, CASA_PENDENTE_MS } = await import('./casa')
    const st = { ...emptyCasa(), moradia: 'neubau', visitas: { '2026-12-05': [{ npc: 'herr-brandt', item: 'x', certo: true }] } }
    vi.useFakeTimers()
    saveCasa(st)
    expect(await loadCasa()).toEqual(st)
    // depois da gravação, volta a ler o store (que a sincronização entre aparelhos pode ter atualizado)
    const db = await import('../store')
    vi.advanceTimersByTime(CASA_PENDENTE_MS + 10)
    vi.useRealTimers()
    expect(await loadCasa()).toEqual(cleanCasa(await db.get('rpg/casa/estado').catch(() => null)))
  })
})

describe('sublocar o quarto da WG', () => {
  it('a história passa no validador, com e sem euros', async () => {
    const { untermieteQuest } = await import('./packs/casa-untermiete')
    const uq = untermieteQuest()
    expect(validate(uq, cat).erros).toEqual([])
    expect(validate(uq, cat, give(emptyInventory(), { euro: 10 })).erros).toEqual([])
  })

  it('aluguel: só morando em outro lugar, uma vez por dia; o Timo paga mais e falha um dia em três', async () => {
    const { aluguelDoDia, receberAluguel } = await import('./casa')
    const wg = emptyCasa()
    const fora = { ...emptyCasa(), moradia: 'neubau' }
    const paula = give(emptyInventory(), { 'casa-vertrag-paula': 1 })
    expect(aluguelDoDia(fora, emptyInventory(), '2026-12-05').estado).toBe('sem-inquilino')
    expect(aluguelDoDia(wg, paula, '2026-12-05').estado).toBe('mora-la')
    const r = receberAluguel(fora, paula, cat, '2026-12-05')
    expect(r.ok && r.inv.items.euro).toBe(3)
    if (!r.ok) return
    expect(receberAluguel(fora, r.inv, cat, '2026-12-05').inv.items.euro).toBe(3)
    expect(aluguelDoDia(fora, r.inv, '2026-12-05').estado).toBe('recebido')
    const timo = give(emptyInventory(), { 'casa-vertrag-timo': 1 })
    const dias = ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10']
    const estados = dias.map(d => aluguelDoDia(fora, timo, d).estado)
    expect(estados.filter(e => e === 'faltou')).toHaveLength(2)
    expect(aluguelDoDia(fora, timo, dias[estados.indexOf('a-receber')]).valor).toBe(5)
  })
})
