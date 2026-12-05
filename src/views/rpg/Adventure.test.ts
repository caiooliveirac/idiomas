import { describe, expect, it } from 'vitest'
import { comprarFerramenta } from '../../lib/rpg/bancada'
import { emptyClasse, escolherOrigem, trocarModelo } from '../../lib/rpg/classes'
import { options, start, step } from '../../lib/rpg/quest'
import { relogioQuest } from '../../lib/rpg/relogio'
import { praticar } from '../../lib/rpg/skills'
import { WORLD_CATALOG } from '../../lib/rpg/stories'
import { adventureContext } from './Adventure'

const quest = relogioQuest()

function naBanca() {
  const recebido = step(quest, WORLD_CATALOG, start(quest), { items: { euro: 20 }, ops: [] }, 'brandt-uhr')
  if (recebido.ok === false) throw new Error(recebido.motivo)
  const marca = step(quest, WORLD_CATALOG, recebido.run, recebido.inv, 'marke')
  if (marca.ok === false) throw new Error(marca.motivo)
  const skills = praticar({}, quest.id, quest.nos[1].saidas.find(e => e.id === 'marke')!)
  return { run: marca.run, inv: marca.inv, skills, classe: emptyClasse() }
}

type Jogador = ReturnType<typeof naBanca>
const bloqueio = (st: Jogador, id: string, eventos: string[] = []) =>
  options(quest, st.run, st.inv, adventureContext(st, eventos)).find(o => o.edge.id === id)!.bloqueio
const agir = (st: Jogador, id: string, eventos: string[] = []) =>
  step(quest, WORLD_CATALOG, st.run, st.inv, id, adventureContext(st, eventos))

describe('contexto das quests na Aventura', () => {
  it.each([
    ['sk-leserausweis', 'deduzir-rapido', 'investigacao', 'oficina-wehrle'],
    ['sk-lupe', 'hinterzimmer', 'avaliacao', 'achou-original'],
  ])('a compra de %s abre a rota %s sem treinar a skill', (item, edge, skill, flag) => {
    const inicial = naBanca()
    expect(bloqueio(inicial, edge)).toBe(`precisa de ${skill} 1`)
    expect(agir(inicial, edge).ok).toBe(false)
    const compra = comprarFerramenta(inicial.inv, WORLD_CATALOG, item)
    if (compra.ok === false) throw new Error(compra.motivo)
    const depois = { ...inicial, inv: compra.inv }
    expect(depois.skills).toBe(inicial.skills)
    expect(bloqueio(depois, edge)).toBeNull()
    expect(agir(depois, edge)).toMatchObject({ ok: true, run: { flags: expect.arrayContaining([flag]) } })

    // O bônus depende da bolsa atual, não de uma compra passada (ledger).
    const items = { ...depois.inv.items }
    delete items[item]
    expect(bloqueio({ ...depois, inv: { ...depois.inv, items } }, edge)).toBe(`precisa de ${skill} 1`)
  })

  it('o investigador ganha a dedução rápida só enquanto o ofício dá o bônus', () => {
    const inicial = naBanca()
    expect(bloqueio(inicial, 'deduzir-rapido')).toBe('precisa de investigacao 1')
    const origem = escolherOrigem(inicial.classe, 'investigador')
    if (origem.ok === false) throw new Error(origem.motivo)
    const depois = { ...inicial, classe: origem.c }
    expect(depois.inv).toBe(inicial.inv)
    expect(depois.skills).toBe(inicial.skills)
    expect(bloqueio(depois, 'deduzir-rapido')).toBeNull()
    expect(agir(depois, 'deduzir-rapido')).toMatchObject({ ok: true, run: { flags: expect.arrayContaining(['oficina-wehrle']) } })
    expect(bloqueio({ ...depois, run: { ...depois.run, flags: ['auftrag'] } }, 'deduzir-rapido')).toBe('falta descobrir: spur-marke')
    const semOficio = { ...depois, classe: trocarModelo(depois.classe, 'mestre') }
    expect(bloqueio(semOficio, 'deduzir-rapido')).toBe('precisa de investigacao 1')
    expect(agir(semOficio, 'deduzir-rapido').ok).toBe(false)
  })

  it('soma prática, equipamento e ofício, sem alterar o histórico de prática', () => {
    const st = naBanca()
    const skills = { ...st.skills, investigacao: ['a', 'b'] }
    const ctx = adventureContext({
      ...st, skills, classe: { modelo: 'origem', origem: 'investigador' },
      inv: { ...st.inv, items: { ...st.inv.items, 'sk-leserausweis': 1 } },
    }, [])
    expect(ctx.skills.investigacao).toBe(3)
    expect(skills.investigacao).toEqual(['a', 'b'])
  })

  it('o bônus de Barganha não dispensa visitante, calendário ou saldo', () => {
    const inicial = naBanca()
    const caminho = agir(inicial, 'zum-markt')
    if (caminho.ok === false) throw new Error(caminho.motivo)
    const stand = { ...inicial, run: caminho.run, inv: caminho.inv }
    const eventos = ['weihnachtsmarkt']
    const edge = 'toni-feilschen'
    expect(bloqueio(stand, edge, eventos)).toBe('precisa de barganha 1')
    const comerciante: Jogador = { ...stand, classe: { modelo: 'origem', origem: 'comerciante' } }
    expect(bloqueio(comerciante, edge)).toBe('toni-wehrle não está aqui agora')
    expect(bloqueio({ ...comerciante, inv: { ...stand.inv, items: { ...stand.inv.items, euro: 7 } } }, edge, eventos)).toBe('falta euro')
    expect(bloqueio(comerciante, edge, eventos)).toBeNull()
    expect(agir(comerciante, edge, eventos)).toMatchObject({ ok: true, inv: { items: { euro: 12, 'kuckuck-neu': 1 } } })
  })
})
