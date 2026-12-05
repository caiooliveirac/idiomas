import { describe, expect, it } from 'vitest'
import { emptyInventory, applyOp } from '../items'
import { emptyWorld } from '../bonds'
import { WORLD_CATALOG } from '../stories'
import { validate } from '../validate'
import { FAMILIAS, combinacoes, compilar, contextoEm, contextoComEstado, vazio, sessao, transicao, jogar, reconciliar,
  fatosDe, ganchosPendentes, totalAbertas, ofertasNoDia, somarDias, diasEntre, COOLDOWN, chaveSlots,
  cleanEstado, cleanInstancia, opDiretor, confirmarIntegracao, elegivel, satisfaz } from './index'
import type { EstadoDiretor, Familia, GanchoPendente, Instancia, Recursos, Contexto, Comando } from './types'

const base = (): Recursos => ({ inv: emptyInventory(), bonds: { ...emptyWorld(), dia: 1 }, skills: {}, prov: {} })
const dia0 = '2026-12-05'
const em = (dia = dia0, r = base(), hora = 10) => contextoEm(new Date(`${dia}T${String(hora).padStart(2,'0')}:00:00`), r, 'de', 'A0')
// Os cenários com rotas/nomes fixos são fixtures; a seleção geral abaixo usa o registro completo.
const FAMILIAS_BASE = FAMILIAS.filter(f => ['dir-achados', 'dir-caderno'].includes(f.id))
const seed = (s = 'semente-A') => sessao(vazio(s), em(), 1, FAMILIAS_BASE)
const achar = (w: EstadoDiretor, f = 'dir-achados') => w.instancias.find(i => i.familia === f)!
function mudar(w: EstadoDiretor, i: Instancia, cmd: Comando, dia = dia0): EstadoDiretor {
  const r = transicao(w, i.id, cmd, dia, 1)
  if (r.ok === false) throw new Error(r.motivo)
  return r.estado
}
function agir(w: EstadoDiretor, i: Instancia, edge: string, r = base(), dia = dia0) {
  const cur = w.instancias.find(x => x.id === i.id)!
  const p = jogar(w, i.id, cur.run.no, edge, dia, Date.parse(dia + 'T11:00:00Z'), r, {})
  if (p.ok === false) throw new Error(p.motivo)
  return p.estado
}
const assinatura = (w: EstadoDiretor) => w.instancias.map(i => [i.familia, chaveSlots(i.slots)])
const oferta = () => {
  const w = seed()
  expect(w.instancias).toHaveLength(2)
  return { w, i: achar(w) }
}
describe('Diretor de Mundo: gramática e compilação', () => {
  it('descobre os dois módulos pelo glob, testa todas as combinações válidas em A0/B1, inclusive ganchos', () => {
    expect(FAMILIAS.map(f => f.id)).toContain('dir-achados')
    expect(FAMILIAS.map(f => f.id)).toContain('dir-caderno')
    let combinacoesValidas = 0
    for (const f of FAMILIAS.filter(f => ['dir-achados','dir-caderno'].includes(f.id))) for (const s of combinacoes(f)) {
      for (const nivel of ['A0','B1'] as const) for (const acesso of [false, true]) for (const gancho of [undefined, ...(f.id === 'dir-achados' ? [s.objeto.id] : ['circulo', 'batida', 'losango']).map(objeto => ({ id: 'teste-gancho', instancia: 'teste', familia: f.id, prontoEm: dia0, esperaDias: 1, texto: 'Continuação', objeto } satisfies GanchoPendente))]) {
        const c = { ...em(), nivel, encontros: ['dir-achados','dir-caderno'],
          fatos: acesso ? { 'acesso:balcao-achados': { chave: 'acesso:balcao-achados', valor: true, dia: dia0, instancia: 'teste' } } : {} }
        if (f.id === 'dir-caderno' && gancho) c.fatos = { ...c.fatos,
          ['dir-caderno:' + s.pessoa.id + ':gesto']: { chave: 'dir-caderno:' + s.pessoa.id + ':gesto', valor: gancho.objeto!, instancia: 'teste', dia: dia0 } }
        const roteiro = f.compor(s, c, gancho)
        if (!roteiro) continue // combinação incompatível, não é uma situação proposta pelo autor
        const i = compilar(f, s, c, 'dir-teste-2026-12-05-0', 1, gancho)
        expect(i, f.id + ':' + chaveSlots(s)).not.toBeNull()
        expect(validate(i!.def, WORLD_CATALOG).erros).toEqual([])
        expect(cleanInstancia(JSON.parse(JSON.stringify(i)))).not.toBeNull()
        combinacoesValidas++
      }
    }
    expect(combinacoesValidas).toBeGreaterThan(350)
    console.log(`Diretor: ${combinacoesValidas} combinações nível/gancho validadas.`)
  })
  it('filtra contexto por hora, calendário, presença, lugar, item, skill, fato e encontro', () => {
    const c: Contexto = { ...em(), lugar: 'cafe', eventos: ['teste'], paradeiros: { fulano: 'cafe' }, itens: { euro: 4 },
      skills: { investigacao: 1 }, encontros: ['dir-caderno'], fatos: { 'teste': { chave: 'teste', valor: true, dia: dia0, instancia: 'x' } } }
    const r = { lugares: ['cafe'], horas: { de: 9, ate: 11 }, eventos: ['teste'], presencas: [{ npc: 'fulano', lugar: 'cafe' }],
      itens: { euro: 3 }, skills: { investigacao: 1 }, fatos: [{ chave: 'teste', valor: true }], encontros: ['dir-caderno'] }
    expect(satisfaz(r, c)).toBe(true)
    for (const diff of [{ lugar: 'gerberau' }, { hora: 12 }, { eventos: [] }, { paradeiros: {} }, { itens: {} }, { skills: {} }, { fatos: {} }, { encontros: [] }])
      expect(satisfaz(r, { ...c, ...diff })).toBe(false)
    expect(satisfaz({ horas: { de: 22, ate: 5 } }, { ...c, hora: 1 })).toBe(true)
  })
  it('descarta um roteiro inválido e tenta outras famílias procedurais', () => {
    const f = FAMILIAS.find(f => f.id === 'dir-achados')!
    const ruim: Familia = { ...f, id: 'dir-invalida', compor: (s, c) => {
      const r = f.compor(s, c)
      return r && { ...r, nos: r.nos.map(n => ({ ...n, saidas: n.saidas.map(e => ({ ...e, dar: { euro: 100 } })) })) }
    } }
    expect(sessao(vazio('x'), em(), 1, [ruim]).instancias).toEqual([])
    const w = sessao(vazio('x'), em(), 1, [ruim, ...FAMILIAS])
    expect(w.instancias.length).toBe(2)
    expect(w.instancias.some(i => i.familia === ruim.id)).toBe(false)
  })
})

describe('Diretor de Mundo: seleção e continuidade', () => {
  it('mesma semente e estado dão o mesmo snapshot (não depende da ordem de registro)', () => {
    const a = sessao(vazio('semente-A'), em(), 1)
    const b = sessao(vazio('semente-A'), em(), 1, [...FAMILIAS].reverse())
    expect(a).toEqual(b)
    expect(sessao(a, em(), 1)).toBe(a)
    const x = cleanEstado({ semente: a.semente, visita: a.visita }, JSON.parse(JSON.stringify(a.instancias)), 'outra')
    expect(x.instancias.map(i => [i.def, i.falas, i.slots])).toEqual(a.instancias.map(i => [i.def, i.falas, i.slots]))
  })
  it('5 sementes × 7 dias produzem sequências distintas, com teto e cooldown em todas as dimensões', () => {
    const sequencias: string[] = []
    for (let s = 0; s < 5; s++) {
      let w = vazio('save-' + s)
      const dias: unknown[] = []
      for (let d = 0; d < 7; d++) {
        const dia = somarDias(dia0, d)
        w = sessao(w, em(dia), d + 1)
        expect(ofertasNoDia(w, dia)).toBeLessThanOrEqual(2)
        expect(totalAbertas(w)).toBeLessThanOrEqual(3)
        if (ofertasNoDia(w, dia) === 0) {
          // Ofertas de dois dias continuam abertas: não criar uma quarta só por virar o dia.
          expect(totalAbertas(w), `dia quieto: semente ${s}, ${dia}`).toBe(3)
        }
        const novas = w.instancias.filter(i => i.momento.dia === dia)
        for (const i of novas) for (const x of w.instancias.filter(x => x.id !== i.id && x.momento.dia <= dia)) {
          const diff = diasEntre(x.momento.dia, dia)
          // Só o gancho do encontro anterior pode excepcionar o cooldown de pessoa/lugar.
          const prometido = i.ganchoDe?.startsWith(`dir:${x.id}:`)
          if (x.familia === i.familia) expect(diff).toBeGreaterThanOrEqual(Math.max(prometido ? 1 : COOLDOWN.familia, FAMILIAS.find(f => f.id === i.familia)?.cooldownDias || 1))
          if (!prometido && x.slots.pessoa.id === i.slots.pessoa.id) expect(diff).toBeGreaterThanOrEqual(COOLDOWN.pessoa)
          if (!prometido && x.slots.lugar.id === i.slots.lugar.id) expect(diff).toBeGreaterThanOrEqual(COOLDOWN.lugar)
          if (!prometido && x.tom === i.tom) expect(diff).toBeGreaterThanOrEqual(COOLDOWN.tom)
        }
        dias.push(novas.map(i => [i.familia, chaveSlots(i.slots)]))
        // Ofertas antigas se resolvem sozinhas, sem gerar todos os dias que não foram jogados.
        expect(sessao(w, em(dia), d + 1)).toBe(w)
      }
      sequencias.push(JSON.stringify(dias))
    }
    expect(new Set(sequencias).size).toBe(5)
    const a = sessao(vazio('save-0'), em(), 1)
    expect(assinatura(a)).not.toEqual(assinatura(sessao(vazio('save-0'), em(somarDias(dia0, 1)), 1)))
    console.log('Diretor: 5/5 sequências distintas em 7 dias; orçamento/cooldown respeitados.')
  })
  it('cooldown configurável por família também vale entre dias', () => {
    const f = FAMILIAS.find(f => f.id === 'dir-achados')!
    const lenta = { ...f, cooldownDias: 3 }
    const w = sessao(vazio('cd'), em(), 1, [lenta])
    const s = w.instancias[0].slots
    expect(elegivel(w, lenta, s, contextoComEstado(em(somarDias(dia0, 1)), w))).toBe(false)
    const w2 = sessao(w, em(somarDias(dia0, 1)), 2, [lenta])
    expect(ofertasNoDia(w2, somarDias(dia0, 1))).toBe(0)
    const w3 = sessao(w2, em(somarDias(dia0, 3)), 3, [lenta])
    expect(ofertasNoDia(w3, somarDias(dia0, 3))).toBe(1)
  })
  it('conclui capítulo e dá prioridade ao gancho com a mesma pessoa no dia seguinte', () => {
    let w = seed()
    const i = achar(w, 'dir-caderno')
    w = mudar(w, i, 'aceitar')
    w = agir(w, i, 'inventar-ajuda')
    const g = ganchosPendentes(w)[0]
    expect(g.pessoa).toBe(i.slots.pessoa.id)
    expect(g.prontoEm).toBe(somarDias(dia0, 1))
    expect(ganchosPendentes(sessao(w, em(), 1, FAMILIAS_BASE))).toEqual([g])
    w = sessao(w, em(g.prontoEm), 2, FAMILIAS_BASE)
    const j = w.instancias.find(j => j.ganchoDe === g.id)!
    expect(j.slots.pessoa.id).toBe(i.slots.pessoa.id)
    expect(j.slots.incidente.id).toBe('resposta')
    expect(ganchosPendentes(w)).toHaveLength(0)
    expect(w.visita?.novidades).toContain(g.texto)
  })
})

describe('Diretor de Mundo: comandos, efeitos e save', () => {
  it('transições válidas, inválidas, arquivamento e retomada preservam o nó', () => {
    let { w, i } = oferta()
    expect(transicao(w, i.id, 'retomar', dia0, 1).ok).toBe(false)
    expect(transicao(w, i.id, 'abandonar', dia0, 1).ok).toBe(false)
    expect(jogar(w, i.id, i.run.no, 'pista', dia0, Date.parse(dia0), base(), {}).ok).toBe(false)
    w = mudar(w, i, 'aceitar')
    expect(transicao(w, i.id, 'aceitar', dia0, 1).ok).toBe(false)
    expect(transicao(w, i.id, 'recusar', dia0, 1).ok).toBe(false)
    w = agir(w, i, 'pista-ajuda')
    expect(achar(w).run.no).toBe('confirmar')
    expect(jogar(w, i.id, i.run.no, 'pista', dia0, Date.parse(dia0), base(), {}).ok).toBe(false)
    w = mudar(w, i, 'arquivar')
    expect(achar(w).estado).toBe('arquivada')
    w = mudar(w, i, 'retomar')
    expect(achar(w).run.no).toBe('confirmar')
    w = mudar(w, i, 'abandonar')
    expect(achar(w).estado).toBe('abandonada')
    expect(ultima(w, i)?.chave).toBe('abandono')
    w = mudar(w, i, 'retomar')
    w = agir(w, i, 'devolver')
    expect(achar(w).estado).toBe('concluida')
    expect(transicao(w, i.id, 'retomar', dia0, 1).ok).toBe(false)
    expect(cleanInstancia(JSON.parse(JSON.stringify(achar(w))))?.estado).toBe('concluida')
  })
  it('dois saves jogam rotas diferentes; replay, reload e recibo de sync não duplicam recompensa', () => {
    const a = oferta(), b = { w: seed('outro-save'), i: achar(seed('outro-save')) }
    let wa = mudar(a.w, a.i, 'aceitar')
    wa = agir(wa, a.i, 'pista')
    wa = agir(wa, a.i, 'devolver')
    let wb = mudar(b.w, b.i, 'aceitar')
    wb = agir(wb, b.i, 'aviso-ajuda')
    const ra = reconciliar(wa, base()), rb = reconciliar(wb, base())
    expect(ra.inv.items.euro).toBe(2)
    expect(rb.inv.items.euro).toBe(1)
    expect(rb.inv.items['dir-cartao-achados']).toBe(1)
    expect(ra.skills.investigacao).toHaveLength(1)
    expect(ra.inv.ops).toEqual([opDiretor(a.i, 'recompensa')])
    expect(reconciliar(wa, ra)).toEqual(ra)
    const salvo = confirmarIntegracao(wa, new Set(achar(wa).evidencias.map(e => e.id)))
    const x = cleanEstado({ semente: salvo.semente, visita: salvo.visita }, JSON.parse(JSON.stringify(salvo.instancias)), 'outra')
    expect(achar(x).recibos[0].integrado).toBe(true)
    expect(reconciliar(x, ra)).toEqual(ra)
    const recuperado = reconciliar(x, base())
    expect(recuperado.inv).toEqual(ra.inv)
    expect(recuperado.skills).toEqual(ra.skills)
    expect(Object.values(fatosDe(x)).some(f => f.valor === 'com-dono')).toBe(true)
    expect(Object.values(fatosDe(wb)).some(f => f.valor === 'aviso-no-balcao')).toBe(true)
    expect(achar(wb).evidencias[0].evidencia.tipo).toBe('assistida')
  })
  it('recusa e falha dão fatos e memória, sem retirar nenhum patrimônio', () => {
    let { w, i } = oferta()
    const r = base()
    const ganho = applyOp(r.inv, { id: 'patrimonio', kind: 'obter', add: { euro: 25, 'dir-cartao-achados': 1 } }, WORLD_CATALOG)
    if (ganho.ok === false) throw Error(ganho.motivo)
    r.inv = ganho.inv
    w = mudar(w, i, 'recusar')
    expect(achar(w).estado).toBe('recusada')
    expect(transicao(w, i.id, 'aceitar', dia0, 1).ok).toBe(false)
    const j = achar(w, 'dir-caderno')
    w = mudar(w, j, 'aceitar')
    w = agir(w, j, 'risada')
    expect(achar(w, 'dir-caderno').estado).toBe('falhou')
    expect(reconciliar(w, r).inv).toEqual(r.inv)
    expect(Object.values(fatosDe(w)).some(f => f.valor === 'gesto-imprevisto')).toBe(true)
    expect(reconciliar(w, r).bonds.bonds[i.slots.pessoa.id].memoria.length).toBeGreaterThan(0)
    expect(ganchosPendentes(w)).toHaveLength(1)
  })
  it('30 dias ausente: só resolve a oferta antiga, a aceita fica, sem estoque/skill/XP perdido', () => {
    let { w, i } = oferta()
    w = mudar(w, i, 'aceitar')
    w = agir(w, i, 'pista')
    const r = base()
    r.inv = { items: { euro: 19 }, ops: ['antes'] }
    r.skills = { avaliacao: ['antes'] }
    const dia = somarDias(dia0, 30)
    const w2 = sessao(w, em(dia, r, 18), 2, FAMILIAS_BASE)
    expect(achar(w2).estado).toBe('aceita')
    expect(achar(w2).run.no).toBe('confirmar')
    expect(w2.instancias.find(x => x.id === achar(w, 'dir-caderno').id)?.estado).toBe('falhou')
    expect(w2.instancias.length - w.instancias.length).toBeLessThanOrEqual(2)
    expect(w2.instancias.every(x => [dia0, dia].includes(x.momento.dia))).toBe(true)
    expect(reconciliar(w2, r).inv).toEqual(r.inv)
    expect(reconciliar(w2, r).skills).toEqual(r.skills)
    expect(reconciliar(w2, r).bonds).toEqual(r.bonds)
    expect(w2.visita?.novidades.length).toBeGreaterThan(0)
  })
  it('limpa dados corrompidos e reconstrói o progresso pelo histórico', () => {
    const { w, i } = oferta()
    let a = mudar(w, i, 'aceitar')
    a = agir(a, i, 'pista')
    const real = achar(a)
    const raw = JSON.parse(JSON.stringify(real))
    raw.run = { no: 'inexistente', terminada: true, flags: 'ruim', ajuda: { ruim: 66 } }
    raw.estado = 'concluida'
    expect(cleanInstancia(raw)?.run.no).toBe('confirmar')
    expect(cleanInstancia(raw)?.estado).toBe('aceita')
    expect(cleanInstancia({ ...real, def: null })).toBeNull()
    expect(cleanInstancia({ ...real, historico: [{ dia: dia0, marco: 'oferta' }, { dia: dia0, marco: 'passo', edge: 'devolver' }] })).toBeNull()
    expect(cleanEstado(null, [null, arrayMalformado(), real], 'nova').instancias).toHaveLength(1)
  })
})
const ultima = (w: EstadoDiretor, i: Instancia) => w.instancias.find(x => x.id === i.id)?.recibos.at(-1)
const arrayMalformado = () => ({ id: [], slots: null })

describe('Diretor de Mundo: limites em um elenco maior', () => {
  it('não ultrapassa três abertas, mesmo com famílias adicionais e retomadas', () => {
    const a = FAMILIAS.find(f => f.id === 'dir-achados')!
    // Simula autoria posterior sem editar o registro/catálogo. O roteiro usa os mesmos itens estáticos.
    const novas: Familia[] = ['dir-tres','dir-quatro'].map(id => ({ ...a, id, natureza: 'misterio' }))
    let w = seed()
    for (const i of w.instancias) w = mudar(w, i, 'aceitar')
    const dia1 = somarDias(dia0, 1)
    w = sessao(w, em(dia1), 2, [...FAMILIAS_BASE, ...novas])
    expect(totalAbertas(w)).toBe(3)
    expect(ofertasNoDia(w, dia1)).toBe(1)
    const original = achar(w)
    for (const i of w.instancias.filter(i => i.estado === 'oferecida')) w = mudar(w, i, 'aceitar', dia1)
    w = mudar(w, original, 'arquivar', dia1)
    // Espera os cooldowns das pessoas e lugares (dois dias) sem cancelar nada aceito.
    const dia3 = somarDias(dia1, 2)
    w = sessao(w, em(dia3), 4, [...FAMILIAS_BASE, ...novas])
    for (const i of w.instancias.filter(i => i.estado === 'oferecida')) w = mudar(w, i, 'aceitar', dia3)
    expect(totalAbertas(w)).toBe(3)
    expect(transicao(w, original.id, 'retomar', dia3, 4).ok).toBe(false)
    const outra = w.instancias.find(i => i.estado === 'aceita' && i.id !== original.id && i.familia !== original.familia)!
    w = mudar(w, outra, 'arquivar', dia3)
    expect(transicao(w, original.id, 'retomar', dia3, 4).ok).toBe(true)
  })
  it('atualiza o paradeiro numa nova sessão no mesmo dia, sem reofertar nem mexer no snapshot', () => {
    const w = seed()
    const c = em(dia0, base(), 22)
    const x = sessao(w, c, 1)
    expect(ofertasNoDia(x, dia0)).toBe(2)
    expect(x.instancias).toEqual(w.instancias)
    expect(x.visita?.paradeiros).toEqual(c.paradeiros)
    expect(sessao(x, c, 1)).toBe(x)
  })
  it('atrasar o relógio não reabre orçamento nem corrompe um run aceito', () => {
    let { w, i } = oferta()
    w = mudar(w, i, 'aceitar')
    const ontem = somarDias(dia0, -1)
    w = sessao(w, em(ontem), 2)
    expect(ofertasNoDia(w, ontem)).toBe(0)
    w = agir(w, i, 'pista', base(), ontem)
    expect(cleanInstancia(achar(w))?.run.no).toBe('confirmar')
  })
})

it('acesso conquistado nos Achados abre uma terceira rota no próximo Caderno, sem reescrever ofertas antigas', () => {
  let w = seed()
  const a = achar(w), c = achar(w, 'dir-caderno')
  expect(c.def.nos.flatMap(n => n.saidas).some(e => e.id === 'mural-gestos')).toBe(false)
  w = mudar(w, a, 'aceitar')
  w = agir(w, a, 'aviso')
  expect(fatosDe(w)['acesso:balcao-achados']?.valor).toBe(true)
  expect(achar(w, 'dir-caderno').def).toEqual(c.def)
  w = mudar(w, c, 'aceitar')
  w = agir(w, c, 'risada')
  expect(achar(w, 'dir-caderno').estado).toBe('falhou')
  const amanha = somarDias(dia0, 1)
  w = sessao(w, em(amanha, reconciliar(w, base())), 2, FAMILIAS_BASE)
  const novo = w.instancias.find(i => i.familia === c.familia && i.momento.dia === amanha)!
  expect(novo.ganchoDe).toBeTruthy()
  expect(novo.alternativas).toContain('mural-gestos')
  w = mudar(w, novo, 'aceitar', amanha)
  w = agir(w, novo, 'mural-gestos', base(), amanha)
  expect(fatosDe(w)['conhecimento:sinal-no-mural']?.valor).toBe(true)
})
