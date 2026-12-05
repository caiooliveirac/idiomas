import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  teclaDoDomino,
  DOMINO_MEMORIA,
  DOMINO_OPONENTE,
  DOMINO_PATH,
  DOMINO_PENDENTE_MS,
  MAO_INICIAL,
  atualizarPersistido,
  cleanDomino,
  definirAbertura,
  embaralhar,
  emptyDomino,
  encerrarNoMeio,
  escolherLanceOponente,
  fatoMemoriaDomino,
  iniciarOuRetomar,
  jogarPedra,
  lancesValidos,
  loadDomino,
  novaPartida,
  passarVez,
  pedraPorId,
  pontas,
  pontasValidasPara,
  precisaEscolherPonta,
  reencontroDomino,
  resetDominoCache,
  revanche,
  saveDomino,
  simularPontas,
  somaPontos,
  todasPedras,
  turnoOponente,
  ultimaPartida,
  type DominoPartida,
  type Pedra,
} from './domino'
import { CASA_PATH, emptyCasa, loadCasa, saveCasa } from './casa'
import { applyOp, emptyInventory } from './items'
import { MEMORIA_MUNDO, WORLD_CATALOG, WORLD_NPCS } from './stories'
import { emptyWorld, lembrar, lembranca } from './bonds'
import { INV_PATH, cleanInventory } from './save'
import * as db from '../store'

const P = (id: string): Pedra => {
  const p = pedraPorId(id)
  if (!p) throw new Error(`pedra inválida: ${id}`)
  return p
}

function makePartida(over: Partial<DominoPartida>): DominoPartida {
  return {
    ...novaPartida('test-base'),
    ...over,
  }
}

it('retém do HUD só as teclas da mesa (1–7, P, E, D); setas e demais letras passam', () => {
  for (const k of ['1', '7', 'p', 'P', 'e', 'D']) expect(teclaDoDomino(k)).toBe(true)
  for (const k of ['8', '0', 'u', 'm', 'Escape', 'ArrowLeft', 'Enter', ' ']) expect(teclaDoDomino(k)).toBe(false)
})

it('revisão #311: a memória do bloqueio não afirma margem apertada nem quem travou (o estado não guarda isso)', () => {
  const falas = Object.values(DOMINO_MEMORIA[DOMINO_OPONENTE]).map(f => f.de).join(' ')
  expect(falas).not.toMatch(/knapp|zugemacht haben/i)
})

describe('dominó de bloqueio — motor puro', () => {
  it('gera conjunto duplo-seis com 28 pedras únicas e soma 168; distribui 7 para cada lado sem compra', () => {
    const todas = todasPedras()
    expect(todas).toHaveLength(28)
    expect(new Set(todas.map(p => p.id)).size).toBe(28)
    expect(somaPontos(todas)).toBe(168)

    const st = novaPartida('seed-distribuicao')
    expect(st.maoJogador).toHaveLength(MAO_INICIAL)
    expect(st.maoOponente).toHaveLength(MAO_INICIAL)
    expect(st.mesa).toHaveLength(0)
    const ids = [...st.maoJogador.map(p => p.id), ...st.maoOponente.map(p => p.id)]
    expect(new Set(ids).size).toBe(14)
    expect(WORLD_NPCS[DOMINO_OPONENTE]).toBeDefined()
  })

  it('é determinístico por seed (mesma seed produz mãos e partida completa idênticas)', () => {
    expect(embaralhar('freiburg-2026')).toEqual(embaralhar('freiburg-2026'))
    expect(embaralhar('freiburg-2026').map(p => p.id)).not.toEqual(embaralhar('freiburg-2027').map(p => p.id))

    const rodar = (seed: string) => {
      let st = novaPartida(seed)
      let guard = 0
      while (st.fase === 'jogando' && guard++ < 60) {
        if (st.vez === 'oponente') {
          st = turnoOponente(st)
        } else {
          const validos = lancesValidos(st, 'jogador')
          st = validos.length ? jogarPedra(st, validos[0].pedra.id, validos[0].ponta).st : passarVez(st).st
        }
      }
      return st
    }

    const a = rodar('seed-determinismo-1')
    const b = rodar('seed-determinismo-1')
    expect(a).toEqual(b)
    expect(a.fase).toBe('encerrada')
    expect(a.resultado).not.toBeNull()
  })

  it('mantém invariantes de cadeia e contagem de pedras em 60 partidas completas (com batidas e bloqueios)', () => {
    const resultados = new Set<string>()
    for (let s = 1; s <= 60; s++) {
      let st = novaPartida(`invariante-${s}`)
      let guard = 0
      while (st.fase === 'jogando' && guard++ < 60) {
        if (st.vez === 'oponente') {
          st = turnoOponente(st)
        } else {
          const validos = lancesValidos(st, 'jogador')
          const r = validos.length ? jogarPedra(st, validos[0].pedra.id, validos[0].ponta) : passarVez(st)
          expect(r.ok).toBe(true)
          st = r.st
        }
        // Adjacência da cadeia: toda pedra encosta no mesmo número da próxima
        for (let i = 0; i + 1 < st.mesa.length; i++) {
          expect(st.mesa[i].dir).toBe(st.mesa[i + 1].esq)
        }
        // Conservação das 14 pedras em jogo (7 + 7, sem compra)
        const ids = [...st.maoJogador.map(p => p.id), ...st.maoOponente.map(p => p.id), ...st.mesa.map(p => p.id)]
        expect(ids).toHaveLength(14)
        expect(new Set(ids).size).toBe(14)
      }
      expect(st.fase).toBe('encerrada')
      expect(st.resultado).not.toBeNull()
      resultados.add(st.resultado!)
    }
    // Em 60 partidas devem ocorrer tanto vitórias por bater quanto bloqueios
    expect([...resultados].some(r => r.endsWith('-bateu'))).toBe(true)
    expect([...resultados].some(r => r.startsWith('bloqueio-'))).toBe(true)
  })

  it('define quem abre pela maior dupla e, sem dupla, pela pedra mais pesada', () => {
    const ab1 = definirAbertura([P('5-5'), P('0-1')], [P('6-6'), P('2-3')])
    expect(ab1).toEqual({ quemAbre: 'oponente', pedra: P('6-6') })

    const ab2 = definirAbertura([P('0-0'), P('1-2')], [P('5-6'), P('4-6')])
    expect(ab2).toEqual({ quemAbre: 'jogador', pedra: P('0-0') })

    const ab3 = definirAbertura([P('4-5'), P('1-2')], [P('3-6'), P('0-1')])
    // ambas somam 9; desempate pelo lado maior (6 > 5)
    expect(ab3).toEqual({ quemAbre: 'oponente', pedra: P('3-6') })
  })

  it('valida lances na abertura e nas duas pontas da cadeia', () => {
    const st0 = makePartida({
      vez: 'jogador',
      quemAbre: 'jogador',
      pedraAbertura: '5-5',
      maoJogador: [P('5-5'), P('2-3')],
      maoOponente: [P('2-5'), P('1-4')],
      mesa: [],
    })
    expect(lancesValidos(st0).map(l => l.pedra.id)).toEqual(['5-5'])
    expect(jogarPedra(st0, '2-3', 'dir').ok).toBe(false)

    const r1 = jogarPedra(st0, '5-5', 'dir')
    expect(r1.ok).toBe(true)
    expect(pontas(r1.st.mesa)).toEqual({ esq: 5, dir: 5 })
    expect(r1.st.vez).toBe('oponente')

    // pedra fora da mão é rejeitada
    expect(jogarPedra(r1.st, '6-6', 'dir').ok).toBe(false)
    // pedra que não encaixa é rejeitada
    expect(jogarPedra(r1.st, '1-4', 'dir').ok).toBe(false)
  })

  it('permite escolher a ponta quando a pedra serve nas duas e orienta a cadeia corretamente', () => {
    const st = makePartida({
      vez: 'jogador',
      maoJogador: [P('2-5'), P('1-1')],
      maoOponente: [P('0-3'), P('4-6')],
      mesa: [
        { id: '2-4', esq: 2, dir: 4, por: 'jogador' },
        { id: '4-5', esq: 4, dir: 5, por: 'oponente' },
      ],
    })
    expect(pontas(st.mesa)).toEqual({ esq: 2, dir: 5 })
    expect(pontasValidasPara(st, '2-5', 'jogador')).toEqual(['esq', 'dir'])
    expect(precisaEscolherPonta(st, '2-5')).toBe(true)
    expect(simularPontas(st.mesa, P('2-5'), 'esq')).toEqual({ esq: 5, dir: 5 })
    expect(simularPontas(st.mesa, P('2-5'), 'dir')).toEqual({ esq: 2, dir: 2 })

    // Jogando na ponta esquerda (cobre 2): ficam pontas 5 e 5
    const rEsq = jogarPedra(st, '2-5', 'esq')
    expect(rEsq.ok).toBe(true)
    expect(pontas(rEsq.st.mesa)).toEqual({ esq: 5, dir: 5 })
    expect(rEsq.st.mesa[0]).toEqual({ id: '2-5', esq: 5, dir: 2, por: 'jogador' })

    // Jogando na ponta direita (cobre 5): ficam pontas 2 e 2
    const rDir = jogarPedra(st, '2-5', 'dir')
    expect(rDir.ok).toBe(true)
    expect(pontas(rDir.st.mesa)).toEqual({ esq: 2, dir: 2 })
    expect(rDir.st.mesa[rDir.st.mesa.length - 1]).toEqual({ id: '2-5', esq: 5, dir: 2, por: 'jogador' })
  })

  it('exige passe obrigatório apenas sem lance válido e registra os naipes passados', () => {
    const comLance = makePartida({
      vez: 'jogador',
      maoJogador: [P('2-6')],
      maoOponente: [P('0-1')],
      mesa: [{ id: '2-3', esq: 2, dir: 3, por: 'oponente' }],
    })
    expect(passarVez(comLance).ok).toBe(false)

    const semLance = makePartida({
      vez: 'jogador',
      maoJogador: [P('0-4'), P('1-5')],
      maoOponente: [P('2-6'), P('0-1')],
      mesa: [{ id: '2-3', esq: 2, dir: 3, por: 'oponente' }],
    })
    const r = passarVez(semLance)
    expect(r.ok).toBe(true)
    expect(r.st.vez).toBe('oponente')
    expect(r.st.passesSeguidos).toBe(1)
    expect(r.st.passouEm.jogador).toEqual([2, 3])
    expect(r.st.ultimoEvento).toEqual({ tipo: 'passou', por: 'jogador', pontas: [2, 3] })
  })

  it('encerra por bloqueio após dois passes seguidos: menor soma vence e empate é tratado', () => {
    const base = {
      vez: 'jogador' as const,
      mesa: [{ id: '6-6', esq: 6, dir: 6, por: 'oponente' as const }],
      passesSeguidos: 0,
    }

    // 1) Jogador tem menos pontos (2 < 9) -> bloqueio-jogador
    const jVence = makePartida({ ...base, maoJogador: [P('0-2')], maoOponente: [P('4-5')] })
    const p1 = passarVez(jVence)
    expect(p1.ok && p1.st.fase).toBe('jogando')
    const p2 = passarVez(p1.st)
    expect(p2.ok).toBe(true)
    expect(p2.st.fase).toBe('encerrada')
    expect(p2.st.resultado).toBe('bloqueio-jogador')
    expect(p2.st.ultimoEvento).toEqual({ tipo: 'fim', resultado: 'bloqueio-jogador', pontosJogador: 2, pontosOponente: 9 })

    // 2) Oponente tem menos pontos (3 < 8) -> bloqueio-oponente
    const oVence = makePartida({ ...base, maoJogador: [P('3-5')], maoOponente: [P('1-2')] })
    const o2 = passarVez(passarVez(oVence).st)
    expect(o2.st.fase).toBe('encerrada')
    expect(o2.st.resultado).toBe('bloqueio-oponente')

    // 3) Mesma soma de pontos (5 === 5) -> bloqueio-empate
    const empate = makePartida({ ...base, maoJogador: [P('2-3')], maoOponente: [P('1-4')] })
    const e2 = passarVez(passarVez(empate).st)
    expect(e2.st.fase).toBe('encerrada')
    expect(e2.st.resultado).toBe('bloqueio-empate')
  })

  it('encerra por bater quando um lado joga a última pedra e atualiza o placar uma só vez', () => {
    const st = makePartida({
      seed: 'seed-bater',
      rodada: 1,
      vez: 'jogador',
      maoJogador: [P('3-6')],
      maoOponente: [P('1-2'), P('4-5')],
      mesa: [{ id: '3-3', esq: 3, dir: 3, por: 'oponente' }],
    })
    const r = jogarPedra(st, '3-6', 'dir')
    expect(r.ok).toBe(true)
    expect(r.st.fase).toBe('encerrada')
    expect(r.st.resultado).toBe('jogador-bateu')

    let pers = atualizarPersistido(emptyDomino(), r.st, '2026-12-05')
    expect(pers.placar).toEqual({ jogador: 1, oponente: 0, empates: 0, partidas: 1 })
    expect(pers.ultima).toMatchObject({
      oponente: DOMINO_OPONENTE,
      resultado: 'jogador-bateu',
      vencedor: 'jogador',
      bloqueio: false,
      data: '2026-12-05',
      pontosJogador: 0,
      pontosOponente: 12,
    })
    // Idempotente: gravar a mesma partida encerrada de novo não duplica o placar
    pers = atualizarPersistido(pers, r.st, '2026-12-05')
    expect(pers.placar.jogador).toBe(1)
  })

  it('oponente determinístico solta pedras pesadas e prefere travar o naipe em que o jogador passou', () => {
    // Caso 1: jogador já passou em 4 -> oponente prefere lance que deixa 4 aberto em vez de cobrir 4
    const stTrava = makePartida({
      vez: 'oponente',
      maoJogador: [P('0-1'), P('0-2'), P('1-3')],
      maoOponente: [P('1-4'), P('2-4'), P('0-2')],
      mesa: [{ id: '4-2', esq: 4, dir: 2, por: 'jogador' }],
      passouEm: { jogador: [4], oponente: [] },
    })
    const lance = escolherLanceOponente(stTrava)!
    expect(lance).not.toBeNull()
    const pontasDepois = simularPontas(stTrava.mesa, lance.pedra, lance.ponta)!
    expect([pontasDepois.esq, pontasDepois.dir]).toContain(4)
    // Jogar 2-4 na direita fecha o 2 e deixa 4 e 4 (trava dupla!)
    expect(lance.pedra.id).toBe('2-4')
    expect(lance.ponta).toBe('dir')
    expect(pontasDepois).toEqual({ esq: 4, dir: 4 })

    // Caso 2: sem histórico de passe, prefere soltar pedra mais pesada
    const stPesada = makePartida({
      vez: 'oponente',
      maoJogador: [P('0-1'), P('1-2'), P('2-3')],
      maoOponente: [P('3-6'), P('0-3'), P('4-5')],
      mesa: [{ id: '3-3', esq: 3, dir: 3, por: 'jogador' }],
      passouEm: { jogador: [], oponente: [] },
    })
    expect(escolherLanceOponente(stPesada)?.pedra.id).toBe('3-6')
  })

  it('tem fala de reencontro para todos os desfechos (ganhou, perdeu, travou, saiu no meio)', () => {
    const casos = [
      'jogador-bateu',
      'oponente-bateu',
      'bloqueio-jogador',
      'bloqueio-oponente',
      'bloqueio-empate',
      'saiu',
    ] as const
    for (const res of casos) {
      const fato = fatoMemoriaDomino(res)
      const fala = DOMINO_MEMORIA[DOMINO_OPONENTE]?.[fato]
      expect(fala, res).toBeTruthy()
      expect(fala!.de.length).toBeGreaterThan(10)
      expect(fala!.pt.length).toBeGreaterThan(10)
      expect(reencontroDomino({
        oponente: DOMINO_OPONENTE,
        resultado: res,
        vencedor: null,
        bloqueio: res.startsWith('bloqueio-'),
        data: '2026-12-05',
        pontosJogador: 0,
        pontosOponente: 0,
        rodada: 1,
        seed: 's',
      })).toEqual(fala)
      // Confirma integração com MEMORIA_MUNDO e bonds.ts (aba Pessoas, "Quem lembra de você")
      const w = lembrar(emptyWorld(), DOMINO_OPONENTE, fato)
      expect(lembranca(w, DOMINO_OPONENTE, MEMORIA_MUNDO[DOMINO_OPONENTE])?.fala).toEqual(fala)
    }
  })
})

describe('dominó — persistência, retomada idêntica, revanche e integridade do save', () => {
  const mem = new Map<string, string>()

  beforeEach(() => {
    resetDominoCache()
    mem.clear()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => { mem.set(k, v) },
      removeItem: (k: string) => { mem.delete(k) },
      key: (i: number) => [...mem.keys()][i] ?? null,
      get length() { return mem.size },
    })
  })

  it('salva no meio da partida e retoma exatamente a mesma posição e vez (incluindo após limpar cache)', async () => {
    let pers = iniciarOuRetomar(emptyDomino(), '2026-12-05', 'seed-retomar')
    let p = pers.atual!
    // Avança alguns lances determinísticos no meio da partida
    for (let i = 0; i < 4 && p.fase === 'jogando'; i++) {
      if (p.vez === 'oponente') p = turnoOponente(p)
      else {
        const ls = lancesValidos(p, 'jogador')
        p = ls.length ? jogarPedra(p, ls[0].pedra.id, ls[0].ponta).st : passarVez(p).st
      }
    }
    expect(p.fase).toBe('jogando')
    expect(p.mesa.length).toBeGreaterThan(0)
    pers = atualizarPersistido(pers, p, '2026-12-05')

    saveDomino(pers)
    await db.idle()

    // Leitura imediata (cache pendente)
    expect(await loadDomino()).toEqual(pers)

    // Simula recarregamento real da página (zera cache em memória e lê do store)
    resetDominoCache()
    const recarregado = await loadDomino()
    expect(recarregado).toEqual(pers)
    expect(recarregado.atual?.mesa).toEqual(p.mesa)
    expect(recarregado.atual?.maoJogador).toEqual(p.maoJogador)
    expect(recarregado.atual?.maoOponente).toEqual(p.maoOponente)
    expect(recarregado.atual?.vez).toBe(p.vez)
    expect(recarregado.atual?.turno).toBe(p.turno)

    // iniciarOuRetomar mantém a partida em andamento sem reiniciar
    expect(iniciarOuRetomar(recarregado, '2026-12-05')).toEqual(recarregado)
  })

  it('expõe ultimaPartida() para encerramento normal e saída no meio', async () => {
    expect(await ultimaPartida()).toBeNull()

    let pers = iniciarOuRetomar(emptyDomino(), '2026-12-05', 'seed-saiu')
    const saiu = encerrarNoMeio(pers.atual!)
    pers = atualizarPersistido(pers, saiu, '2026-12-05')
    saveDomino(pers)
    await db.idle()
    resetDominoCache()

    const u = await ultimaPartida()
    expect(u).not.toBeNull()
    expect(u!.oponente).toBe(DOMINO_OPONENTE)
    expect(u!.resultado).toBe('saiu')
    expect(u!.vencedor).toBeNull()
    expect(u!.data).toBe('2026-12-05')
    expect(pers.placar.partidas).toBe(0) // sair no meio não altera placar de vitórias/derrotas
  })

  it('revanche é gratuita e preserva inventário, euros e save anterior da Casa intactos', async () => {
    // Prepara save anterior de inventário (euros + itens) e da Casa
    const inv0 = applyOp(emptyInventory(), { id: 'setup', kind: 'obter', add: { euro: 17, kuckucksuhr: 1 } }, WORLD_CATALOG)
    if (inv0.ok === false) throw new Error(inv0.motivo)
    await db.setNow(INV_PATH, inv0.inv)
    const casa0 = { ...emptyCasa(), moradia: 'wg', expostos: { regal: ['kuckucksuhr'] } }
    saveCasa(casa0)
    await db.setNow(CASA_PATH, casa0)

    // Joga uma partida até o fim e pede revanche duas vezes
    let pers = iniciarOuRetomar(emptyDomino(), '2026-12-05', 'seed-r1')
    let p = pers.atual!
    let guard = 0
    while (p.fase === 'jogando' && guard++ < 60) {
      if (p.vez === 'oponente') p = turnoOponente(p)
      else {
        const ls = lancesValidos(p, 'jogador')
        p = ls.length ? jogarPedra(p, ls[0].pedra.id, ls[0].ponta).st : passarVez(p).st
      }
    }
    pers = atualizarPersistido(pers, p, '2026-12-05')
    saveDomino(pers)
    await db.idle()

    const rev1 = revanche(pers, '2026-12-05')
    expect(rev1.rodadas).toBe(2)
    expect(rev1.atual?.seed).not.toBe(pers.atual?.seed)
    expect(rev1.placar).toEqual(pers.placar)
    expect(rev1.ultima).toEqual(pers.ultima)
    saveDomino(rev1)
    await db.idle()

    const rev2 = revanche(rev1, '2026-12-05')
    expect(rev2.rodadas).toBe(3)
    saveDomino(rev2)
    await db.idle()

    // Confere que o inventário (euros + itens) e a Casa permanecem idênticos
    const invDepois = cleanInventory(await db.get(INV_PATH))
    expect(invDepois).toEqual(inv0.inv)
    expect(invDepois.items.euro).toBe(17)
    expect(invDepois.items.kuckucksuhr).toBe(1)
    expect(await loadCasa()).toEqual(casa0)

    // Confere que apenas o caminho de dominó foi gravado para esta frente
    expect(await db.get(DOMINO_PATH)).toBeTruthy()
  })

  it('recupera com segurança de dados corrompidos ou cache expirado', async () => {
    expect(cleanDomino(null)).toEqual(emptyDomino())
    expect(cleanDomino({ v: 1, atual: { seed: 'x', maoJogador: [{ id: '6-6' }], maoOponente: [{ id: '6-6' }], mesa: [] } }).atual).toBeNull()

    // Revisão #311: save parcial vira partida nova em vez de travar a vez ou quebrar a tela.
    const boa = iniciarOuRetomar(emptyDomino(), '2026-12-05', 'seed-parcial').atual!
    const lida = (atual: unknown) => cleanDomino(JSON.parse(JSON.stringify({ v: 1, atual }))).atual
    expect(lida(boa)).toEqual(boa)
    expect(lida({ ...boa, vez: undefined })).toBeNull()
    expect(lida({ ...boa, vez: boa.quemAbre === 'jogador' ? 'oponente' : 'jogador' })).toBeNull()
    expect(lida({ ...boa, pedraAbertura: (boa.quemAbre === 'jogador' ? boa.maoOponente : boa.maoJogador)[0].id })).toBeNull()
    expect(lida({ ...boa, maoJogador: [...boa.maoJogador.slice(1), { id: '9-9' }] })).toBeNull()
    expect(lida({ ...boa, maoOponente: boa.maoOponente.slice(1) })).toBeNull()
    // cadeia: 6|6 + 6|0 encaixa; 6|6 + 0|0 não
    const ids = (l: string[]) => l.map(id => ({ id }))
    const meio = { ...boa, vez: 'jogador', turno: 2, maoJogador: ids(['1-1', '1-2', '1-3', '1-4', '1-5', '1-6']), maoOponente: ids(['2-2', '2-3', '2-4', '2-5', '2-6', '3-3']) }
    expect(lida({ ...meio, mesa: [{ id: '6-6', esq: 6, dir: 6, por: 'jogador' }, { id: '0-6', esq: 6, dir: 0, por: 'oponente' }] })!.mesa).toHaveLength(2)
    expect(lida({ ...meio, mesa: [{ id: '6-6', esq: 6, dir: 6, por: 'jogador' }, { id: '0-0', esq: 0, dir: 0, por: 'oponente' }] })).toBeNull()
    expect(lida({ ...boa, ultimoEvento: { tipo: 'passou' } })!.ultimoEvento.tipo).toBe('inicio')
    expect(lida({ ...boa, ultimoEvento: { tipo: 'fim', resultado: 'nada' } })!.ultimoEvento.tipo).toBe('inicio')

    vi.useFakeTimers()
    const pers = iniciarOuRetomar(emptyDomino(), '2026-12-05', 'seed-cache')
    saveDomino(pers)
    expect(await loadDomino()).toEqual(pers)
    vi.advanceTimersByTime(DOMINO_PENDENTE_MS + 10)
    vi.useRealTimers()
    await db.idle()
    expect(await loadDomino()).toEqual(pers)
  })
})
