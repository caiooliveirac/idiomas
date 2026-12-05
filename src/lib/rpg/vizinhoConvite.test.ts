import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as db from '../store'
import { MEM_MAX } from './bonds'
import { INV_PATH } from './save'
import {
  DOMINO_OPONENTE,
  DOMINO_PATH,
  atualizarPersistido,
  emptyDomino,
  encerrarNoMeio,
  fatoMemoriaDomino,
  iniciarOuRetomar,
  resetDominoCache,
  saveDomino,
  ultimaPartida,
  type ResultadoDomino,
  type UltimaPartidaDomino,
} from './domino'
import { RESIDENTES_PATH, criarResidentes, decidirFavor } from './residentes'
import { LUGARES } from './routines'
import {
  CONVITE_CAPITULO_ID,
  VIZINHO_CONVITE_PATH,
  chavePartida,
  cleanVizinhoConvite,
  decidirConvite,
  destinoParaHorario,
  emptyVizinhoConvite,
  fatoDecisaoConvite,
  lembrancasDoVizinho,
  loadVizinhoConvite,
  registrarSegundoEncontro,
  rotinaDoVizinho,
  saveVizinhoConvite,
  visaoEncontro,
  type DecisaoConvite,
} from './vizinhoConvite'

const D = (dia: number, hora = 11, min = 0) => new Date(2026, 11, dia, hora, min)
const RESULTADOS: readonly ResultadoDomino[] = [
  'jogador-bateu',
  'oponente-bateu',
  'bloqueio-jogador',
  'bloqueio-oponente',
  'bloqueio-empate',
  'saiu',
]
const DECISOES: readonly DecisaoConvite[] = ['aceitar', 'adiar', 'recusar']

function partidaFake(
  resultado: ResultadoDomino,
  rodada = 1,
  pontosJogador = 4,
  pontosOponente = 11,
  data = '2026-12-05',
): UltimaPartidaDomino {
  const vencedor =
    resultado === 'jogador-bateu' || resultado === 'bloqueio-jogador'
      ? 'jogador'
      : resultado === 'oponente-bateu' || resultado === 'bloqueio-oponente'
        ? 'oponente'
        : resultado === 'bloqueio-empate'
          ? 'empate'
          : null
  const pj = resultado === 'jogador-bateu' ? 0 : resultado === 'bloqueio-empate' ? 8 : pontosJogador
  const po = resultado === 'oponente-bateu' ? 0 : resultado === 'bloqueio-empate' ? 8 : pontosOponente
  return {
    oponente: DOMINO_OPONENTE,
    resultado,
    vencedor,
    bloqueio: resultado.startsWith('bloqueio-'),
    data,
    pontosJogador: pj,
    pontosOponente: po,
    rodada,
    seed: `domino:${DOMINO_OPONENTE}:${data}:r${rodada}`,
  }
}

let docs: Map<string, string>

beforeEach(() => {
  docs = new Map<string, string>()
  resetDominoCache()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => docs.get(key) ?? null,
    setItem: (key: string, value: string) => { docs.set(key, value) },
    removeItem: (key: string) => { docs.delete(key) },
    get length() { return docs.size },
    key: (i: number) => [...docs.keys()][i] ?? null,
  })
})

afterEach(() => {
  resetDominoCache()
  vi.unstubAllGlobals()
})

describe('save antigo / sem dominó', () => {
  it('sem partida jogada nada aparece, nada grava e nada quebra', async () => {
    const residentes = criarResidentes('bairro', D(5, 11))
    expect(await ultimaPartida()).toBeNull()
    const st = await loadVizinhoConvite()
    expect(st).toEqual(emptyVizinhoConvite())
    expect(visaoEncontro(st, null, residentes, D(5, 11))).toBeNull()
    expect(registrarSegundoEncontro(st, null, D(5, 11))).toBe(st)
    expect(docs.has(`id:local/${VIZINHO_CONVITE_PATH}`)).toBe(false)
  })

  it('recupera de dados corrompidos ou parciais sem lançar erro', () => {
    expect(cleanVizinhoConvite(null)).toEqual(emptyVizinhoConvite())
    expect(cleanVizinhoConvite('invalido')).toEqual(emptyVizinhoConvite())
    expect(cleanVizinhoConvite({ v: 99, vinculos: 'bad', convite: { decisao: 'x' } })).toEqual(emptyVizinhoConvite())
  })
})

describe('rotina da Frau Keller e destino na cidade', () => {
  it('tem lugar real e próxima saída válida em todas as 168 horas da semana', () => {
    // 7h e 18h todos os dias: Stadtgarten; sábado 9h–11h: Münstermarkt; demais horários: casa
    expect(rotinaDoVizinho(D(5, 7, 30)).onde.lugar.id).toBe('stadtgarten')
    expect(rotinaDoVizinho(D(5, 7, 30)).emCasa).toBe(false)
    expect(rotinaDoVizinho(D(5, 9, 30)).onde.lugar.id).toBe('muensterplatz') // sábado 05/12/2026
    expect(rotinaDoVizinho(D(5, 18, 15)).onde.lugar.id).toBe('stadtgarten')
    expect(rotinaDoVizinho(D(7, 14, 0)).onde.lugar.id).toBe('casa')
    expect(rotinaDoVizinho(D(7, 14, 0)).emCasa).toBe(true)

    for (let h = 0; h < 7 * 24; h++) {
      const agora = new Date(2026, 11, 5, h, 0)
      const rot = rotinaDoVizinho(agora)
      expect(LUGARES[rot.onde.lugar.id]).toBeTruthy()
      expect(rot.proximaSaida).not.toBeNull()
      expect(rot.proximaSaida!.data.getTime()).toBeGreaterThan(agora.getTime())
      expect(['stadtgarten', 'muensterplatz']).toContain(rot.proximaSaida!.lugar.id)
    }
  })

  it('escolhe Café am Augustinerplatz de dia e Weinstube am Bächle à noite', () => {
    expect(destinoParaHorario(D(5, 9))).toBe('cafe')
    expect(destinoParaHorario(D(5, 15))).toBe('cafe')
    expect(destinoParaHorario(D(5, 19))).toBe('weinstube')
  })
})

describe('matriz completa: 6 resultados do dominó × 3 decisões nos dois encontros', () => {
  const tabela = RESULTADOS.flatMap(resultado => DECISOES.map(decisao => ({ resultado, decisao })))

  it.each(tabela)(
    'resultado=$resultado × decisão=$decisao mantém consistência entre Encontro 1 e Encontro 2',
    ({ resultado, decisao }) => {
      const dia1 = D(5, 18, 15) // sábado 18h15: Frau Keller no Stadtgarten (noite -> Weinstube)
      const dia2 = D(7, 11, 0) // segunda 11h: outro dia jogado, horário de dia
      const residentes = criarResidentes('bairro', dia1)
      const partida = partidaFake(resultado, 1, 3, 12, '2026-12-05')

      // Encontro 1
      const v1 = visaoEncontro(emptyVizinhoConvite(), partida, residentes, dia1)!
      expect(v1.fase).toBe('encontro-1')
      expect(v1.destino).toBe('weinstube')
      expect(v1.rotina.onde.lugar.id).toBe('stadtgarten')
      expect(v1.opcoes).toEqual(['aceitar', 'adiar', 'recusar'])
      expect(v1.fala.de).toContain('Stadtgarten')
      expect(v1.fala.de).toContain('Weinstube am Bächle')
      expect(v1.fala.de).toContain(residentes.moradora.nome)
      expect(v1.fala.pt.length).toBeGreaterThan(20)

      // Verifica que o Encontro 1 cita o resultado real da última partida
      if (resultado === 'jogador-bateu') expect(v1.fala.de).toMatch(/alle Steine losgeworden/i)
      if (resultado === 'oponente-bateu') expect(v1.fala.de).toMatch(/letzten Stein zuerst gelegt/i)
      if (resultado === 'bloqueio-jogador') expect(v1.fala.de).toMatch(/Tisch zu war.*3 gegen 12/i)
      if (resultado === 'bloqueio-oponente') expect(v1.fala.de).toMatch(/Blockade.*12 gegen 3/i)
      if (resultado === 'bloqueio-empate') expect(v1.fala.de).toMatch(/Unentschieden.*8 zu 8/i)
      if (resultado === 'saiu') expect(v1.fala.de).toMatch(/mittendrin abbrechen/i)

      // Jogador decide no Encontro 1
      const { st: st1, resposta } = decidirConvite(emptyVizinhoConvite(), decisao, partida, residentes, dia1, true)
      expect(resposta.de && resposta.pt).toBeTruthy()
      expect(st1.convite?.decisao).toBe(decisao)
      expect(st1.convite?.destino).toBe('weinstube')
      expect(st1.convite?.assistida).toBe(true)
      expect(st1.vinculos.dia).toBe(1)
      expect(lembrancasDoVizinho(st1).map(m => m.fato)).toEqual([
        fatoMemoriaDomino(resultado),
        fatoDecisaoConvite(decisao),
      ])

      // Idempotência: repetir a mesma decisão não duplica estado nem memória
      expect(decidirConvite(st1, decisao, partida, residentes, dia1, true).st).toBe(st1)

      // Encontro 2 (outro dia jogado, horário de dia — destino DEVE continuar 'weinstube' sem contradição!)
      const st2 = registrarSegundoEncontro(st1, partida, dia2)
      expect(st2.vinculos.dia).toBe(2)
      expect(st2.convite?.encontros).toBe(2)
      const v2 = visaoEncontro(st2, partida, residentes, dia2)!
      expect(v2.fase).toBe('encontro-2')
      expect(v2.destino).toBe('weinstube')
      expect(v2.houveNovaPartida).toBe(false)
      expect(v2.decisao).toBe(decisao)
      expect(v2.fala.de).toContain('Weinstube am Bächle')

      // Verifica memória da resposta ao convite
      if (decisao === 'aceitar') {
        expect(v2.fala.de).toContain('Unser kleiner Ausflug')
        expect(v2.fala.de).toContain(residentes.moradora.nome)
        expect(v2.opcoes).toEqual([])
        expect(v2.podeProporPorIniciativa).toBe(false)
      } else if (decisao === 'adiar') {
        expect(v2.fala.de).toContain('erst noch schauen')
        expect(v2.opcoes).toEqual(['aceitar', 'recusar'])
        expect(v2.podeProporPorIniciativa).toBe(false)
      } else {
        // Recusa respeitada: ela lembra, não insiste, sem botão de convite dela
        expect(v2.fala.de).toContain('nicht passte')
        expect(v2.fala.de).toContain('dabei bleibt es natürlich')
        expect(v2.opcoes).toEqual([])
        expect(v2.podeProporPorIniciativa).toBe(true)
      }

      // Verifica memória do resultado real da partida no Encontro 2 (sem contradição)
      if (resultado === 'jogador-bateu') expect(v2.fala.de).toMatch(/sauber geschlagen/i)
      if (resultado === 'oponente-bateu') expect(v2.fala.de).toMatch(/letzten Stein zuerst losgeworden/i)
      if (resultado === 'bloqueio-jogador') expect(v2.fala.de).toMatch(/Tisch zu war.*3 gegen 12 Augen vorn/i)
      if (resultado === 'bloqueio-oponente') expect(v2.fala.de).toMatch(/12 gegen 3 Augen/i)
      if (resultado === 'bloqueio-empate') expect(v2.fala.de).toMatch(/Unentschieden.*8 zu 8/i)
      if (resultado === 'saiu') expect(v2.fala.de).toMatch(/angefangene Domino-Runde/i)
    },
  )
})

describe('nova partida entre Encontro 1 e Encontro 2 + relações com moradores', () => {
  it('atualiza a memória quando houve nova partida entre os encontros e mantém a decisão do convite', () => {
    const dia1 = D(5, 11) // manhã/tarde -> café
    const dia2 = D(6, 18, 30)
    const residentes = criarResidentes('bairro', dia1)
    const p1 = partidaFake('oponente-bateu', 1, 9, 0, '2026-12-05')
    const p2 = partidaFake('bloqueio-jogador', 2, 2, 14, '2026-12-06')

    const { st: st1 } = decidirConvite(emptyVizinhoConvite(), 'recusar', p1, residentes, dia1, false)
    const st2 = registrarSegundoEncontro(st1, p2, dia2)

    expect(st2.convite?.partidaOriginal.chave).toBe(chavePartida(p1))
    expect(st2.convite?.partidaAtual.chave).toBe(chavePartida(p2))
    expect(lembrancasDoVizinho(st2).map(m => m.fato)).toEqual([
      'domino-oponente-bateu',
      `recusou:${CONVITE_CAPITULO_ID}`,
      'domino-bloqueio-jogador',
    ])

    const v2 = visaoEncontro(st2, p2, residentes, dia2)!
    expect(v2.fase).toBe('encontro-2')
    expect(v2.houveNovaPartida).toBe(true)
    expect(v2.decisao).toBe('recusar')
    expect(v2.destino).toBe('cafe')
    // Lembra da recusa sem insistir E cita a nova vitória por bloqueio (2 × 14)
    expect(v2.fala.de).toContain('Café am Augustinerplatz')
    expect(v2.fala.de).toContain('nicht passte')
    expect(v2.fala.de).toContain('neuen Domino-Runde')
    expect(v2.fala.de).toContain('2 gegen 14')

    // Mesmo após novo encontro sem nova partida (ex.: reload), continua coerente com p2
    const v2Reaberto = visaoEncontro(st2, p2, residentes, D(8, 10))!
    expect(v2Reaberto.houveNovaPartida).toBe(true)
    expect(v2Reaberto.fala.de).toContain('2 gegen 14')
  })

  it('reflete na fala do Encontro 1 se o jogador já ajudou ou recusou a moradora da cidade', () => {
    const agora = D(7, 11)
    const p = partidaFake('jogador-bateu')
    const semFavor = criarResidentes('bairro', agora)
    const fezFavor = decidirFavor(semFavor, 'feito', agora, false)
    const recusouFavor = decidirFavor(semFavor, 'recusado', agora, false)

    const vSem = visaoEncontro(emptyVizinhoConvite(), p, semFavor, agora)!
    const vFez = visaoEncontro(emptyVizinhoConvite(), p, fezFavor, agora)!
    const vRec = visaoEncontro(emptyVizinhoConvite(), p, recusouFavor, agora)!

    expect(vSem.fala.de).toContain('vorstellen')
    expect(vFez.fala.de).toContain('mit dem Rahmen geholfen')
    expect(vRec.fala.de).toContain('ganz entspannt')
    expect(visaoEncontro(emptyVizinhoConvite(), p, null, agora)!.moradoraNome).toBeNull()
  })

  it('adiar permite decidir depois e recusar permite iniciativa do jogador sem insistência da vizinha', () => {
    const dia1 = D(5, 11)
    const dia2 = D(6, 11)
    const residentes = criarResidentes('bairro', dia1)
    const p = partidaFake('saiu')

    // Adiou -> depois aceita
    const { st: adiou } = decidirConvite(emptyVizinhoConvite(), 'adiar', p, residentes, dia1, false)
    expect(visaoEncontro(adiou, p, residentes, dia2)!.opcoes).toEqual(['aceitar', 'recusar'])
    const { st: aceitouDepois } = decidirConvite(adiou, 'aceitar', p, residentes, dia2, false)
    expect(aceitouDepois.convite?.decisao).toBe('aceitar')
    expect(aceitouDepois.vinculos.bonds[DOMINO_OPONENTE].capitulos[CONVITE_CAPITULO_ID]).toBe('aceito')

    // Recusou -> sem opções propostas pela NPC, mas o jogador pode propor depois
    const { st: recusou } = decidirConvite(emptyVizinhoConvite(), 'recusar', p, residentes, dia1, false)
    const vRec = visaoEncontro(recusou, p, residentes, dia2)!
    expect(vRec.opcoes).toEqual([])
    expect(vRec.podeProporPorIniciativa).toBe(true)
    const { st: proposDepois } = decidirConvite(recusou, 'aceitar', p, residentes, dia2, false)
    expect(proposDepois.convite?.decisao).toBe('aceitar')
    expect(proposDepois.vinculos.bonds[DOMINO_OPONENTE].capitulos[CONVITE_CAPITULO_ID]).toBe('aceito')
  })
})

describe('persistência, reload e integridade com dominó, moradores e inventário', () => {
  it('integra com domino.ts real, sobrevive a reload e preserva euros, dominó e moradores', async () => {
    const dia1 = D(5, 10)
    const dia2 = D(8, 18, 15)
    const invOriginal = JSON.stringify({ items: { euro: 15, kuckucksuhr: 1 }, ops: ['op-1'] })
    docs.set(`id:local/${INV_PATH}`, invOriginal)
    const resOriginal = criarResidentes('bairro', dia1)
    docs.set(`id:local/${RESIDENTES_PATH}`, JSON.stringify(resOriginal))

    // Joga uma partida real em domino.ts e encerra no meio
    let d0 = iniciarOuRetomar(emptyDomino(), '2026-12-05', 'seed-teste-t5')
    const encerrada = encerrarNoMeio(d0.atual!)
    d0 = atualizarPersistido(d0, encerrada, '2026-12-05')
    saveDomino(d0)
    await db.idle()
    const domSnapshot = docs.get(`id:local/${DOMINO_PATH}`)
    expect(domSnapshot).toBeTruthy()

    const ultima1 = await ultimaPartida()
    expect(ultima1?.resultado).toBe('saiu')

    // Encontro 1: aceita convite e persiste
    await saveVizinhoConvite(st => decidirConvite(st, 'aceitar', ultima1!, resOriginal, dia1, false).st)

    // Simula reload completo do app
    resetDominoCache()
    vi.resetModules()
    const modDepois = await import('./vizinhoConvite')
    const domDepois = await import('./domino')

    const ultimaReload = await domDepois.ultimaPartida()
    expect(ultimaReload).toEqual(ultima1)

    const salvoReload = await modDepois.loadVizinhoConvite()
    expect(salvoReload.convite?.decisao).toBe('aceitar')
    expect(salvoReload.convite?.destino).toBe('cafe')

    const st2 = await modDepois.saveVizinhoConvite(st =>
      modDepois.registrarSegundoEncontro(st, ultimaReload, dia2),
    )
    const v2 = modDepois.visaoEncontro(st2, ultimaReload, resOriginal, dia2)!
    expect(v2.fase).toBe('encontro-2')
    expect(v2.decisao).toBe('aceitar')
    expect(v2.fala.de).toContain('Café am Augustinerplatz')
    expect(v2.fala.de).toContain('angefangene Domino-Runde')

    // Patrimônio, dominó e moradores continuam 100% intactos
    expect(docs.get(`id:local/${INV_PATH}`)).toBe(invOriginal)
    expect(docs.get(`id:local/${DOMINO_PATH}`)).toBe(domSnapshot)
    expect(docs.get(`id:local/${RESIDENTES_PATH}`)).toBe(JSON.stringify(resOriginal))
  })

  it('respeita memória limitada (MEM_MAX) após várias partidas e vários dias jogados', () => {
    const residentes = criarResidentes('bairro', D(5, 11))
    const p1 = partidaFake('jogador-bateu', 1, 0, 10, '2026-12-05')
    let st = decidirConvite(emptyVizinhoConvite(), 'aceitar', p1, residentes, D(5, 11), false).st

    for (let i = 2; i <= 15; i++) {
      const resultado = RESULTADOS[i % RESULTADOS.length]
      const dataStr = `2026-12-${String(5 + i).padStart(2, '0')}`
      const p = partidaFake(resultado, i, 4, 9, dataStr)
      st = registrarSegundoEncontro(st, p, new Date(2026, 11, 5 + i, 11))
    }

    expect(lembrancasDoVizinho(st).length).toBeLessThanOrEqual(MEM_MAX)
    expect(st.convite?.decisao).toBe('aceitar')
    expect(st.convite?.partidaAtual.rodada).toBe(15)
    expect(st.vinculos.dia).toBe(15)
  })
})

describe('revisão #311: o segundo encontro só narra o passeio em outro dia', () => {
  const partida = { oponente: 'frau-keller', resultado: 'oponente-bateu', vencedor: 'oponente', bloqueio: false, data: '2026-12-05', pontosJogador: 9, pontosOponente: 0, rodada: 1, seed: 's-311' } as const
  it('no dia em que aceitou, ela confirma o combinado e reabrir a conversa não conta como segundo encontro', () => {
    const hoje = new Date(2026, 11, 5, 11)
    const { st } = decidirConvite(emptyVizinhoConvite(), 'aceitar', partida, null, hoje, false)
    const mesmoDia = visaoEncontro(st, partida, null, new Date(2026, 11, 5, 11, 1))!
    expect(mesmoDia.fase).toBe('encontro-2')
    expect(mesmoDia.fala.de).toContain('Es bleibt dabei')
    expect(mesmoDia.fala.de).not.toMatch(/war wirklich nett/)
    expect(registrarSegundoEncontro(st, partida, new Date(2026, 11, 5, 11, 1)).convite!.encontros).toBe(st.convite!.encontros)
    const depois = new Date(2026, 11, 7, 11)
    expect(visaoEncontro(st, partida, null, depois)!.fala.de).toMatch(/Unser kleiner Ausflug.*war wirklich nett/)
    expect(registrarSegundoEncontro(st, partida, depois).convite!.encontros).toBe(2)
  })
  it('o convite pede "auf eine Revanche … zu kommen" (ordem natural) e não diz "knapp" sem saber a margem', () => {
    const v = visaoEncontro(emptyVizinhoConvite(), { ...partida, resultado: 'bloqueio-oponente', bloqueio: true, pontosJogador: 30, pontosOponente: 4 }, null, new Date(2026, 11, 5, 11))!
    expect(v.fala.de).toMatch(/auf .*Revanche mit mir ins Café am Augustinerplatz zu kommen/)
    expect(v.fala.de).not.toMatch(/knapp/i)
  })
})
