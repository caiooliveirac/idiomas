import { describe, expect, it, vi } from 'vitest'
import { FORNO_PATH, loadForno, saveForno } from './fornoSave'
import { applyOp, count, emptyInventory, type Inventory } from './items'
import { emptyWorld, lembrar, lembranca, tick } from './bonds'
import { FATOS_MUNDO, MEMORIA_MUNDO, WORLD_CATALOG, WORLD_NPCS } from './stories'
import { unitById } from './curriculum'
import { ENCOMENDAS } from './fornoCasos'
import {
  abrirEncomenda, assar, cleanForno, comparar, conferir, confirmarEntrega, CUSTO_REFAZER, emptyForno,
  encomendasDoDia, escolher, entregar, fatoForno, fornadaCerta, lerPedido, nivelAjuda, operacaoForno, pedirAjuda,
  provasDaFornada, recuperar, renovarForno, voltarAoForno, BONUS_AVENTAL, LEMBRANCA_FORNO,
  type Encomenda, type Forno, type Escolha,
} from './forno'

const c = ENCOMENDAS[0]
const novamente = (f: Forno) => cleanForno(JSON.parse(JSON.stringify(f)))
function preparar(f: Forno, caso: Encomenda, escolhas: Escolha[]) {
  let n = lerPedido(abrirEncomenda(f, caso, 'A0'), caso)
  escolhas.forEach((o, i) => { n = escolher(n, caso, i, o) })
  return assar(n, caso)
}
const boas = (caso: Encomenda) => caso.decisoes.map(d => d.certa)
const erradas = (caso: Encomenda) => caso.decisoes.map(d => d.certa === 0 ? 1 : 0) as Escolha[]
const conferirComo = (f: Forno, caso: Encomenda, sim: boolean) => comparar(conferir(f, caso), caso, sim)
const entregarPara = (f: Forno, inv: Inventory = emptyInventory(), caso = c, dia = 1) => {
  const r = entregar(f, inv, WORLD_CATALOG, caso, dia)
  if (r.ok === false) throw new Error(r.motivo)
  return r
}

describe('encomenda no forno', () => {
  it('a mesma encomenda tem pagamento, item, entrega e memória diferentes conforme o ingrediente', () => {
    const ci = emptyInventory()
    const sim = entregarPara(conferirComo(preparar(emptyForno(), c, boas(c)), c, true), ci)
    const nao = entregarPara(conferirComo(preparar(emptyForno(), c, erradas(c)), c, false), ci)
    expect(sim.resultado).toMatchObject({ desfecho: 'certa', paga: c.paga, evidencia: 'independente' })
    expect(nao.resultado).toMatchObject({ desfecho: 'ruim-entregue', paga: 0, evidencia: 'assistida' })
    expect(count(sim.inv, 'euro')).toBe(c.paga)
    expect(count(nao.inv, 'euro')).toBe(0)
    expect(count(sim.inv, LEMBRANCA_FORNO)).toBe(1)
    expect(count(nao.inv, LEMBRANCA_FORNO)).toBe(0)
    expect(ci).toEqual(emptyInventory())
    const mundo = tick(emptyWorld(), '2026-12-05')
    const memoria = (d: typeof sim) => lembranca(lembrar(mundo, c.cliente, fatoForno(c, d.resultado.desfecho)), c.cliente, MEMORIA_MUNDO[c.cliente])
    expect(memoria(sim)?.fala).toEqual(c.respostas.certa.A0)
    expect(memoria(nao)?.fala).toEqual(c.respostas['ruim-entregue'].A0)
    expect(memoria(sim)?.fala).not.toEqual(memoria(nao)?.fala)
  })

  it.each(ENCOMENDAS)('$id · toda fornada ruim é recuperável com 0 € e sem insumos na bolsa', caso => {
    const vazia = emptyInventory()
    const ruim = conferirComo(preparar(emptyForno(), caso, erradas(caso)), caso, false)
    expect(fornadaCerta(caso, ruim.andamento[caso.id])).toBe(false)
    const reserva = recuperar(ruim, caso)
    expect(reserva.andamento[caso.id]).toMatchObject({ etapa: 'assada', recuperou: true, escolhas: erradas(caso), ajudas: [{ alvo: 'recuperacao', nivel: 3 }] })
    expect(recuperar(reserva, caso)).toBe(reserva)
    expect(provasDaFornada(caso, reserva.andamento[caso.id])).toEqual(caso.decisoes.map(d => d.provas[d.certa].A0))
    const r = entregarPara(conferirComo(reserva, caso, true), vazia, caso)
    expect(vazia).toEqual(emptyInventory())
    expect(r.resultado).toMatchObject({ desfecho: 'recuperada', paga: caso.paga - CUSTO_REFAZER, evidencia: 'assistida' })
    expect(count(r.inv, 'euro')).toBe(caso.paga - CUSTO_REFAZER)
    expect(r.inv.ops).toEqual([operacaoForno(r.f, caso)])
    expect(MEMORIA_MUNDO[caso.cliente][fatoForno(caso, 'recuperada')]).toEqual(caso.respostas.recuperada.A0)
    expect(novamente(r.f)).toEqual(r.f)
  })

  it('sem conferir, até a fornada certa é recusada; não há prêmio por pular etapa', () => {
    const f = preparar(emptyForno(), c, boas(c))
    expect(entregarPara(f).resultado.desfecho).toBe('ruim-entregue')
    expect(entregarPara(conferir(f, c)).resultado.paga).toBe(0)
    expect(novamente(entregarPara(f).f)).toEqual(entregarPara(f).f)
    // Declarar a fornada errada como certa não muda seus ingredientes.
    const mentira = conferirComo(preparar(emptyForno(), c, erradas(c)), c, true)
    expect(entregarPara(mentira).resultado.desfecho).toBe('ruim-entregue')
    // Comparação incorreta, corrigida no feedback: o produto serve, não a evidência independente.
    const f2 = conferirComo(preparar(emptyForno(), c, boas(c)), c, false)
    expect(entregarPara(f2).resultado).toMatchObject({ desfecho: 'certa', evidencia: 'assistida' })
  })

  it('o avental da história aumenta o pagamento efetivo, sem consumir o avental', () => {
    const avental = applyOp(emptyInventory(), { id: 'teste-avental', kind: 'obter', add: { 'pad-schuerze': 1 } }, WORLD_CATALOG)
    const f = conferirComo(preparar(emptyForno(), c, boas(c)), c, true)
    const r = entregarPara(f, avental.inv)
    expect(r.resultado).toMatchObject({ paga: c.paga + BONUS_AVENTAL, avental: true })
    expect(count(r.inv, 'pad-schuerze')).toBe(1)
    expect(entregarPara(preparar(emptyForno(), c, erradas(c)), avental.inv).resultado.paga).toBe(0)
  })

  it('a entrega reaplicada usa a mesma operação: nem clique duplo nem reload duplica dinheiro ou cartão', () => {
    const f = conferirComo(preparar(emptyForno(), c, boas(c)), c, true)
    const r = entregarPara(f)
    expect(r.inv.ops).toEqual([`forno:1:${c.id}:entrega`])
    expect(entregarPara(f, r.inv).inv).toBe(r.inv)
    const final = confirmarEntrega(r.f, c)
    expect(confirmarEntrega(final, c)).toBe(final)
    const n = entregarPara(novamente(final), JSON.parse(JSON.stringify(r.inv)), c, 5)
    expect(n.inv).toEqual(r.inv)
    expect(n.resultado).toMatchObject({ dia: 1, paga: c.paga, confirmada: true })
    // Intenção salva, mas inventário ainda não: retoma exatamente a entrega gravada.
    const pendente = novamente(r.f)
    const novo = entregarPara(pendente, emptyInventory(), c, 6)
    expect(novo.inv).toEqual(r.inv)
    expect(novo.resultado).toEqual(r.resultado)
    // Se o dinheiro foi gasto depois, retomar não restaura o saldo anterior.
    const gasto = applyOp(r.inv, { id: 'gasto', kind: 'usar', remove: { euro: c.paga } }, WORLD_CATALOG)
    expect(entregarPara(final, gasto.inv).inv).toBe(gasto.inv)
  })

  it('registra níveis crescentes de ajuda por decisão e na conferência; pedido de ajuda não consome euro', () => {
    let f = abrirEncomenda(emptyForno(), c, 'B1')
    f = pedirAjuda(f, c, 0, 1)
    expect(nivelAjuda(f.andamento[c.id], 0)).toBe(1)
    const n = pedirAjuda(f, c, 0, 2)
    expect(pedirAjuda(n, c, 0, 1)).toBe(n)
    expect(pedirAjuda(n, c, 0, 2)).toBe(n)
    f = lerPedido(n, c)
    f = pedirAjuda(f, c, 0, 3)
    f = conferir(assar(escolher(f, c, 0, c.decisoes[0].certa), c), c)
    f = pedirAjuda(f, c, 'conferencia', 2)
    f = novamente(f)
    expect(f.andamento[c.id].ajudas).toEqual([{ alvo: 0, nivel: 3 }, { alvo: 'conferencia', nivel: 2 }])
    const r = entregarPara(comparar(f, c, true))
    expect(r.resultado).toMatchObject({ desfecho: 'certa', paga: c.paga, evidencia: 'assistida' })
    expect(r.f.andamento[c.id].ajudas).toEqual(f.andamento[c.id].ajudas)
    expect(novamente(r.f)).toEqual(r.f)
  })

  it('não avança fora de ordem, refazer só após a conferência e clique repetido não salta decisão', () => {
    const caso = ENCOMENDAS[1]
    const f = abrirEncomenda(emptyForno(), caso, 'A0')
    expect(assar(f, caso)).toBe(f)
    expect(conferir(f, caso)).toBe(f)
    expect(comparar(f, caso, true)).toBe(f)
    expect(recuperar(f, caso)).toBe(f)
    expect(escolher(f, caso, 0, 0)).toBe(f)
    expect(entregar(f, emptyInventory(), WORLD_CATALOG, caso, 1)).toMatchObject({ ok: false })
    const primeiro = escolher(lerPedido(f, caso), caso, 0, 0)
    expect(escolher(primeiro, caso, 0, 1)).toBe(primeiro)
    expect(assar(primeiro, caso)).toBe(primeiro)
    const a = novamente(primeiro)
    expect(a).toEqual(primeiro)
    expect(a.andamento[caso.id].etapa).toBe('escolher')
    const b = assar(escolher(a, caso, 1, 1), caso)
    expect(b.andamento[caso.id].etapa).toBe('assada')
    expect(recuperar(b, caso)).toBe(b)
  })

  it('A0 e B1 são a mesma situação e escolhas, com texto e prova adaptados; o nível fica fixo na encomenda', () => {
    for (const caso of ENCOMENDAS) {
      expect(caso.pedido.A0.de).not.toEqual(caso.pedido.B1.de)
      expect(caso.instrucao.A0.de).not.toEqual(caso.instrucao.B1.de)
      const percorre = (nivel: 'A0' | 'B1') => {
        let f = lerPedido(abrirEncomenda(emptyForno(), caso, nivel), caso)
        boas(caso).forEach((o, i) => { f = escolher(f, caso, i, o) })
        f = conferir(assar(f, caso), caso)
        const volta = abrirEncomenda(novamente(voltarAoForno(f)), caso, nivel === 'A0' ? 'B1' : 'A0')
        const a = volta.andamento[caso.id]
        expect(a.nivel).toBe(nivel)
        expect(a.etapa).toBe('conferir')
        return { provas: provasDaFornada(caso, a), resultado: entregarPara(comparar(volta, caso, true), emptyInventory(), caso).resultado }
      }
      const a = percorre('A0'), b = percorre('B1')
      expect(a.provas).not.toEqual(b.provas)
      expect(a.resultado).toEqual(b.resultado)
    }
  })

  it('rodada renova apenas depois de todos os pedidos atendidos e um novo dia jogado, sem expirar trabalho', () => {
    let f = abrirEncomenda(emptyForno(), c, 'A0')
    expect(renovarForno(ENCOMENDAS, f, 100)).toBe(f)
    expect(encomendasDoDia(ENCOMENDAS, 100, f)).toContain(c)
    let inv = emptyInventory()
    for (const caso of ENCOMENDAS) {
      const r = entregarPara(conferirComo(preparar(f, caso, boas(caso)), caso, true), inv, caso)
      expect(renovarForno(ENCOMENDAS, r.f, 2)).toBe(r.f)
      f = confirmarEntrega(r.f, caso)
      inv = r.inv
    }
    expect(renovarForno(ENCOMENDAS, f, 1)).toBe(f)
    expect(encomendasDoDia(ENCOMENDAS, 2, f)).toEqual([...ENCOMENDAS])
    f = renovarForno(ENCOMENDAS, novamente(f), 2)
    expect(f).toEqual({ rodada: 2, ativa: null, andamento: {} })
    const nova = entregarPara(conferirComo(preparar(f, c, boas(c)), c, true), inv, c, 2)
    expect(count(nova.inv, 'euro')).toBe(count(inv, 'euro') + c.paga)
    expect(count(nova.inv, LEMBRANCA_FORNO)).toBe(1)
    expect(nova.inv.ops.at(-1)).toBe(`forno:2:${c.id}:entrega`)
  })

  it('percorre todas as combinações binárias; cada etapa serializada preserva uma saída', () => {
    for (const caso of ENCOMENDAS) for (let mask = 0; mask < 2 ** caso.decisoes.length; mask++) {
      let f = novamente(abrirEncomenda(emptyForno(), caso, 'B1'))
      f = novamente(lerPedido(f, caso))
      const opcoes = caso.decisoes.map((_, i) => ((mask >> i) & 1) as Escolha)
      for (let i = 0; i < opcoes.length; i++) {
        f = novamente(escolher(f, caso, i, opcoes[i]))
      }
      f = novamente(assar(f, caso))
      expect(entregarPara(f, emptyInventory(), caso).resultado.desfecho).toBe('ruim-entregue')
      const certa = opcoes.every((o, i) => o === caso.decisoes[i].certa)
      f = novamente(conferir(f, caso))
      f = novamente(comparar(f, caso, certa))
      expect(entregarPara(f, emptyInventory(), caso).resultado.desfecho).toBe(certa ? 'certa' : 'ruim-entregue')
      if (!certa) {
        f = novamente(recuperar(f, caso))
        f = novamente(conferir(f, caso))
        f = novamente(comparar(f, caso, true))
        expect(entregarPara(f, emptyInventory(), caso).resultado.desfecho).toBe('recuperada')
      }
    }
  })

  it('usa o caminho próprio no store e limpa o documento ao carregar, inclusive durante uma gravação', async () => {
    const docs = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => docs.get(k) ?? null,
      setItem: (k: string, v: string) => { docs.set(k, v) },
    })
    try {
      expect(FORNO_PATH).toBe('rpg/forno/encomendas')
      expect(await loadForno()).toEqual(emptyForno())
      const f = preparar(emptyForno(), c, erradas(c))
      const gravou = saveForno(f)
      expect(await loadForno()).toEqual(f)
      expect(await gravou).toBe(true)
      expect(JSON.parse(docs.get('id:local/rpg/forno/encomendas')!)).toEqual(f)
      docs.set('id:local/rpg/forno/encomendas', JSON.stringify({ rodada: 'antiga', coisa: 'estranha' }))
      expect(await loadForno()).toEqual(emptyForno())
    } finally { vi.unstubAllGlobals() }
  })

  it('limpa dados antigos e corrompidos sem inventar pagamento, sem travar as encomendas', () => {
    expect(cleanForno(null)).toEqual(emptyForno())
    expect(cleanForno({ rodada: Infinity, ativa: 'fantasma', andamento: { fantasma: { etapa: 'assar' }, [c.id]: null } })).toEqual(emptyForno())
    const sujo = cleanForno({ rodada: -4, ativa: c.id, andamento: {
      [c.id]: { nivel: 'Z2', etapa: 'entregue', escolhas: ['1', 0], ajudas: [null, { alvo: 100, nivel: 3 }, { alvo: 0, nivel: 2 }, { alvo: 0, nivel: 1 }, { alvo: 0, nivel: 9 }], recuperou: true, resultado: { paga: 3000 } },
    } })
    expect(sujo).toMatchObject({ rodada: 1, ativa: c.id, andamento: { [c.id]: {
      nivel: 'A0', etapa: 'escolher', escolhas: [], ajudas: [{ alvo: 0, nivel: 2 }], recuperou: false,
    } } })
    expect(sujo.andamento[c.id].resultado).toBeUndefined()
    const r = entregarPara(conferirComo(assar(escolher(sujo, c, 0, c.decisoes[0].certa), c), c, true))
    const adulterado = { ...r.f, andamento: { [c.id]: { ...r.f.andamento[c.id], resultado: { ...r.resultado, paga: 999, evidencia: 'independente' } } } }
    expect(cleanForno(adulterado)).toEqual(r.f)
  })
})

describe('conteúdo do forno e catálogo', () => {
  it('há quatro pedidos, cada cliente, memória, item e unidade já existe; todo porquê cita o cartão na própria faixa', () => {
    expect(ENCOMENDAS.length).toBeGreaterThanOrEqual(4)
    expect(new Set(ENCOMENDAS.map(x => x.id)).size).toBe(ENCOMENDAS.length)
    expect(WORLD_CATALOG.get(LEMBRANCA_FORNO)).toMatchObject({ origem: 'frau-hug', unico: true })
    for (const caso of ENCOMENDAS) {
      expect(caso.id.startsWith('forno-')).toBe(true)
      expect(WORLD_NPCS[caso.cliente]?.lingua).toBe('de')
      expect(caso.decisoes.length).toBeGreaterThan(0)
      for (const u of caso.unidades) expect(unitById(u)?.lingua).toBe('de')
      for (const desfecho of ['certa', 'ruim-entregue', 'recuperada'] as const) {
        expect(FATOS_MUNDO[fatoForno(caso, desfecho)]).toBeTruthy()
        expect(MEMORIA_MUNDO[caso.cliente][fatoForno(caso, desfecho)]).toEqual(caso.respostas[desfecho].A0)
      }
      expect(new Set(Object.values(caso.respostas).map(r => r.A0.de)).size).toBe(3)
      for (const d of caso.decisoes) {
        expect(d.opcoes.length).toBe(2)
        for (const nivel of ['A0', 'B1'] as const) {
          expect(caso.instrucao[nivel].de).toContain(d.porque[nivel].de)
          expect(d.porque[nivel].pt).toBeTruthy()
          expect(d.provas[0][nivel].de).not.toEqual(d.provas[1][nivel].de)
        }
      }
    }
  })
})
