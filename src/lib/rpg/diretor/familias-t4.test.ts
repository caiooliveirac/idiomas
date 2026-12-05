// Autoria #363. Exercita a gramática inteira, não apenas os snapshots que uma semente sorteia.
import { describe, expect, it } from 'vitest'
import { emptyInventory } from '../items'
import { emptyWorld } from '../bonds'
import { WORLD_CATALOG, WORLD_NPCS } from '../stories'
import { validate } from '../validate'
import { padraoPorId } from '../biblioteca'
import { fatoPorId } from '../cultura'
import { paradeiro } from '../routines'
import { ROTINA_JORIS } from './familias/recorrente-walz'
import { ROTINA_IRIS } from './familias/recorrente-desenhista'
import {
  FAMILIAS, combinacoes, chaveSlots, compilar, cleanInstancia, contextoEm, contextoComEstado, elegivel,
  sessao, vazio, transicao, jogar, reconciliar, fatosDe, ganchosPendentes, somarDias, diasEntre, COOLDOWN,
  ofertasNoDia, totalAbertas, opDiretor, confirmarIntegracao,
} from './index'
import type { Consequencia, Contexto, EstadoDiretor, Familia, GanchoPendente, Instancia, Recursos, Slots } from './types'

const IDS = ['dir-barquinho', 'dir-balcao', 'dir-mural', 'dir-abrigo', 'dir-oficina', 'dir-walz', 'dir-desenhista', 'dir-vestigios']
const familia = (id: string) => FAMILIAS.find(f => f.id === id)!
const novas = IDS.map(familia)
// As outras partes da #342 acrescentam famílias em paralelo; o roteiro reproduzível desta
// fatia usa todo o catálogo disponível em t4 (sementes de t1 + as oito novas), não impõe estas
// sequências exatas ao catálogo futuro integrado pela t7.
const fatia = FAMILIAS.filter(f => IDS.includes(f.id) || ['dir-achados', 'dir-caderno'].includes(f.id))
const recursos = (): Recursos => ({ inv: emptyInventory(), bonds: { ...emptyWorld(), dia: 1 }, skills: {}, prov: {} })
const dia0 = '2026-12-07'
const em = (dia = dia0, hora = 10, nivel: Contexto['nivel'] = 'A0', extra: Partial<Contexto> = {}, r = recursos()) =>
  contextoEm(new Date(`${dia}T${String(hora).padStart(2, '0')}:00:00`), r, 'de', nivel, extra)
const chaveAgua = 'conhecimento:linha-da-agua'
const comAgua = { [chaveAgua]: { chave: chaveAgua, valor: true, dia: dia0, instancia: 'observacao-teste' } } as const
const fComAgua = (f: Familia) => f.id === 'dir-vestigios' ? comAgua : {}
const estadosIniciais = ['fugiu', 'rachou', 'reserva', 'fila', 'wg', 'convite', 'troca', 'revezar', 'ajuste', 'memoria', 'chegada', 'contorno', 'linha']
// O calendário/rotinas independem do slot. Reaproveita contextos civis na combinação cartesiana.
const contextos = new Map<string, Contexto[]>()
function horaData(base: string) {
  let c = contextos.get(base)
  if (!c) {
    c = Array.from({ length: 7 }, (_, d) => [10, 15, 19].map(hora => em(somarDias(base, d), hora))).flat()
    contextos.set(base, c)
  }
  return c
}

function montar(f: Familia, s: Slots, c: Contexto, g?: GanchoPendente): Instancia | null {
  const r = f.compor(s, c, g)
  if (!r) return null // combinações semanticamente incompatíveis não são ofertas
  const id = `dir-teste-${c.dia}-0`
  const i = compilar(f, s, c, id, 42, g)
  // Se por engano faltou ajuda, falha no curriculum, recompensa ou memória, deve dar a combinação exata.
  if (!i) {
    const def = { id, version: f.versao, titulo: r.titulo, casa: f.regiao, inicio: r.inicio, fins: Object.keys(r.desfechos),
      nos: r.nos.map(n => ({ ...n, saidas: n.saidas.flatMap(e => e.desafio ? [e, { ...e, id: e.id + '-ajuda', assistida: true }] : [e]) })) }
    throw new Error(`${f.id}/${chaveSlots(s)} • ${c.dia} ${c.hora}h: ${validate(def, WORLD_CATALOG).erros.join('; ') || 'snapshot inválido'}`)
  }
  expect(validate(i.def, WORLD_CATALOG).erros).toEqual([])
  expect(i.origem).toEqual(r.origem) // o roteiro devolve a ficha sem mutar o registro
  expect(f.origem).toEqual({ padroes: [], fatos: [] })
  expect(i.origem.padroes.length).toBeGreaterThan(0)
  for (const id of i.origem.padroes) {
    expect(padraoPorId(id)?.natureza).toBe(f.natureza === 'ajuda' ? 'cotidiano' : 'recorrente')
  }
  for (const id of i.origem.fatos) expect(fatoPorId(id, 'de', 'freiburg')).toBeTruthy()
  if (['dir-barquinho', 'dir-walz', 'dir-desenhista'].includes(f.id)) expect(i.origem.fatos.length).toBeGreaterThan(0)
  return i
}

function initial(f: Familia, base = dia0) {
  const ctxs = horaData(base).map(c => ({ ...c, fatos: fComAgua(f) }))
  return combinacoes(f).flatMap(s => {
    if (!estadosIniciais.includes(s.incidente.id)) return []
    const c = ctxs.find(c => elegivel(vazio('x'), f, s, c) && f.compor(s, c))
    return c ? [{ s, c }] : []
  })
}

// Busca uma rota em um grafo sem pré-requisitos de patrimônio. O motor executa todos os passos;
// não se escreve o nó, estado, recibo, prêmio nem fato manualmente no playtest.
function caminho(i: Instancia, fim: string): string[] {
  const fila = [{ no: i.def.inicio, passos: [] as string[] }], vistos = new Set<string>()
  for (let ix = 0; ix < fila.length; ix++) {
    const { no, passos } = fila[ix]
    if (no === fim) return passos
    if (vistos.has(no)) continue
    vistos.add(no)
    for (const e of i.def.nos.find(n => n.id === no)!.saidas.filter(e => !e.assistida)) fila.push({ no: e.para, passos: [...passos, e.id] })
  }
  throw new Error(`Final inalcançável: ${i.familia}/${fim}`)
}
function fechar(w: EstadoDiretor, i: Instancia, fim: string, dia = i.momento.dia, r = recursos()): EstadoDiretor {
  const aceito = transicao(w, i.id, 'aceitar', dia, r.bonds.dia)
  expect(aceito.ok).toBe(true)
  let out = aceito.estado
  for (const edge of caminho(i, fim)) {
    const atual = out.instancias.find(x => x.id === i.id)!
    const linha = atual.falas.find(l => l.id === edge)
    const p = jogar(out, i.id, atual.run.no, edge, dia, Date.parse(dia + 'T10:00:00Z'), r, {}, {
      unidades: linha?.nivel[i.momento.nivel].ensina || [], tentativas: 1,
    })
    if (p.ok === false) throw new Error(p.motivo)
    out = p.estado
  }
  expect(out.instancias.find(x => x.id === i.id)?.run.no).toBe(fim)
  return out
}
const anexar = (i: Instancia): EstadoDiretor => ({ ...vazio('teste'), instancias: [i] })
function recusar(w: EstadoDiretor, i: Instancia) {
  const r = transicao(w, i.id, 'recusar', i.momento.dia, 1)
  expect(r.ok).toBe(true)
  return r.estado
}
function futuro(c: Consequencia, i: Instancia, base: Contexto) {
  const dia = somarDias(i.momento.dia, c.gancho!.esperaDias)
  const g: GanchoPendente = { ...c.gancho!, id: 'teste-gancho', instancia: i.id, prontoEm: dia }
  const fatos = Object.fromEntries([
    ...(c.fatos || []),
    ...(c.recompensa?.conhecimentos || []).map(id => ({ chave: 'conhecimento:' + id, valor: true })),
    ...(c.recompensa?.acessos || []).map(id => ({ chave: 'acesso:' + id, valor: true })),
  ].map(f => [f.chave, { ...f, dia: i.momento.dia, instancia: i.id }]))
  return { g, fatos: { ...base.fatos, ...fatos } }
}

describe('t4: autoria composicional', () => {
  it('registra oito famílias, cinco ajudas e três encontros, com itens e identidades no catálogo único', () => {
    expect(novas.every(Boolean)).toBe(true)
    expect(novas.filter(f => f.natureza === 'ajuda')).toHaveLength(5)
    expect(novas.filter(f => f.natureza === 'encontro')).toHaveLength(3)
    const modalidades = new Set(novas.flatMap(f => [f.modalidade, ...f.slots.incidentes.map(s => s.modalidade)]))
    for (const modalidade of ['conversa', 'audio', 'observacao', 'busca', 'negociacao', 'producao']) expect(modalidades.has(modalidade as Familia['modalidade'])).toBe(true)
    for (const r of [ROTINA_JORIS, ROTINA_IRIS]) {
      expect(WORLD_NPCS[r.npc].lingua).toBe('de')
      expect(new Set(horaData(dia0).map(c => paradeiro(r, new Date(`${c.dia}T${String(c.hora).padStart(2, '0')}:00:00`)).lugar.id)).size).toBeGreaterThan(1)
    }
    for (const f of novas) {
      expect(f.cooldownDias).toBeGreaterThan(0)
      for (const item of f.items || []) expect(WORLD_CATALOG.get(item.id)).toEqual(item)
    }
  })
  it.each(IDS)('%s: combinações iniciais A0/B1 em duas épocas e todas as variantes de gancho', id => {
    const f = familia(id)
    let total = 0, retornos = 0
    const origens = new Set<string>(), combinadas = new Set<string>(), testados = new Map<string, boolean>()
    for (const base of [dia0, '2026-06-01']) for (const { s, c } of initial(f, base)) for (const nivel of ['A0', 'B1'] as const) {
      const cx = { ...c, nivel }
      const i = montar(f, s, cx)!
      expect(i).toBeTruthy()
      total++
      combinadas.add(chaveSlots(s))
      origens.add(i.origem.padroes.join(','))
      // Todos os desfechos que podem produzir uma continuação, inclusive recusa/expiração.
      for (const con of [...Object.values(i.desfechos), i.recusa, i.expiracao]) {
        if (!con.gancho) continue
        const { g, fatos } = futuro(con, i, cx)
        const alvo = familia(g.familia)
        expect(alvo, g.familia).toBeTruthy()
        const slots = combinacoes(alvo).filter(s => (!g.incidente || g.incidente === s.incidente.id) &&
          (!g.objeto || g.objeto === s.objeto.id) && (!g.pessoa || g.pessoa === s.pessoa.id) && (!g.lugar || g.lugar === s.lugar.id))
        let compativeis = 0
        for (const s2 of slots) {
          // Só fatos que o destinatário consome alteram seu grafo. Encontros da mesma família
          // dependem da memória anterior, enquanto os cruzados usam o convite e eventual acesso.
          const memoria = Object.values(fatos).filter(f => f.chave.startsWith(alvo.id + ':') || /^(acesso|conhecimento):/.test(f.chave)).map(f => [f.chave, f.valor])
          const k = JSON.stringify([alvo.id, chaveSlots(s2), nivel, base, g.texto, memoria])
          if (testados.has(k)) { if (testados.get(k)) compativeis++; continue }
          const contexto = horaData(g.prontoEm).map(c => ({ ...c, fatos, nivel })).find(c => alvo.compor(s2, c, g))
          testados.set(k, !!contexto)
          if (!contexto) continue
          compativeis++
          expect(montar(alvo, s2, contexto, g)).not.toBeNull()
          retornos++
        }
        expect(compativeis, `${id}/${chaveSlots(s)} → ${g.familia}:${g.incidente}`).toBeGreaterThan(0)
      }
    }
    expect(total).toBeGreaterThan(0)
    expect(combinadas.size).toBeGreaterThan(1)
    expect(retornos).toBeGreaterThan(0)
    console.log(`${id}: ${combinadas.size} slots iniciais; ${total} snapshots A0/B1-calendário, ${retornos} continuidades, ${origens.size} origens.`)
  }, 30_000)

  it('variações de bilhete que só surgem de capítulos e acesso conquistado; repete consulta sem alterar snapshot antigo', () => {
    const f = familia('dir-mural')
    let total = 0
    for (const s of combinacoes(f).filter(s => ['regata', 'mostra', 'versos', 'amostras'].includes(s.objeto.id))) {
      const g: GanchoPendente = { id: 'gancho-teste', instancia: 'anterior', familia: f.id, incidente: 'convite', objeto: s.objeto.id, prontoEm: dia0, esperaDias: 2, texto: 'O próximo convite' }
      for (const nivel of ['A0', 'B1'] as const) for (const acesso of [false, true]) {
        const c = em(dia0, 10, nivel, { fatos: acesso ? { 'acesso:mural-de-vizinhos': { chave: 'acesso:mural-de-vizinhos', valor: true, dia: dia0, instancia: 'teste' } } : {} })
        const i = montar(f, s, c, g)
        if (!i) continue
        total++
        expect(i.alternativas.includes('dupla')).toBe(acesso)
        const origem = JSON.stringify(i.origem)
        expect(montar(f, s, c, g)?.origem).toEqual(i.origem)
        expect(JSON.stringify(i.origem)).toBe(origem)
        expect(f.compor(s, c)).toBeNull()
      }
    }
    expect(total).toBeGreaterThan(50)
    console.log(`bilhetes de continuação: ${total} snapshots distintos por acesso/CEFR.`)
  })

  it('proveniência da biblioteca é recuperada por composição e congelada no snapshot', () => {
    const f = familia('dir-mural'), [primeiro, ...outros] = initial(f)
    const a = montar(f, primeiro.s, primeiro.c)!
    const guardado = JSON.stringify(a.origem)
    const diferiu = outros.some(({ s, c }) => JSON.stringify(montar(f, s, c)!.origem) !== guardado)
    expect(diferiu).toBe(true)
    expect(JSON.stringify(a.origem)).toBe(guardado)
    expect(cleanInstancia(JSON.parse(JSON.stringify(a)))?.origem).toEqual(a.origem)
  })

  it.each(IDS)('%s: percorre as rotas de sucesso e a falha; não repete recompensa, memória ou prática', id => {
    const f = familia(id), { s, c } = initial(f)[0]
    const i = montar(f, s, c)!
    expect(cleanInstancia(JSON.parse(JSON.stringify(i)))).toEqual(i)
    for (const [final, con] of Object.entries(i.desfechos)) {
      const w = fechar(anexar(i), i, final)
      const r = reconciliar(w, recursos()), confirmado = confirmarIntegracao(w, new Set(w.instancias[0].evidencias.map(e => e.id)))
      expect(w.instancias[0].estado).toBe(con.estado)
      expect(cleanInstancia(JSON.parse(JSON.stringify(w.instancias[0])))?.run).toEqual(w.instancias[0].run)
      expect(r.inv.items).toEqual(con.recompensa?.itens || {})
      expect(r.inv.ops).toEqual(con.recompensa?.itens ? [opDiretor(i, 'recompensa')] : [])
      for (const skill of con.recompensa?.skills || []) expect(r.skills[skill]).toEqual([opDiretor(i, 'recompensa')])
      expect(reconciliar(w, r)).toEqual(r)
      expect(reconciliar(confirmado, r)).toEqual(r)
      expect(jogar(w, i.id, final, 'qualquer', c.dia, Date.parse(c.dia), r, {}).ok).toBe(false)
    }
  })
})

describe('t4: cidade e memória do jogador', () => {
  it.each(['dir-walz', 'dir-desenhista', 'dir-vestigios'])('%s: capítulo 2 é exclusivo do gancho maduro; recusar 1 muda o reencontro', id => {
    const f = familia(id), { s, c } = initial(f)[0], i = montar(f, s, c)!
    const primeiro = anexar(i)
    const encerradas = [fechar(primeiro, i, i.alternativas[0]), recusar(primeiro, i)]
    const resumos: string[] = []
    for (const w of encerradas) {
      const [g] = ganchosPendentes(w)
      expect(g.pessoa).toBe(i.slots.pessoa.id)
      const antes = em(somarDias(g.prontoEm, -1), 10, c.nivel, { fatos: fComAgua(f) })
      expect(sessao(w, antes, 1, [f]).instancias.some(x => x.ganchoDe === g.id)).toBe(false)
      const maduro = em(g.prontoEm, 10, c.nivel, { fatos: fComAgua(f) })
      const semGancho = contextoComEstado(maduro, w)
      for (const s2 of combinacoes(f).filter(s => s.incidente.id === g.incidente)) expect(f.compor(s2, semGancho)).toBeNull()
      const w2 = sessao(w, maduro, 2, [f])
      const j = w2.instancias.find(x => x.ganchoDe === g.id)!
      expect(j, id).toBeTruthy()
      expect(j.slots.pessoa.id).toBe(i.slots.pessoa.id)
      expect(j.slots.lugar.id).not.toBe(i.slots.lugar.id)
      expect(j.momento.dia).not.toBe(i.momento.dia)
      resumos.push(j.resumo)
      const concluida = fechar(w2, j, j.alternativas[0], j.momento.dia, reconciliar(w, recursos()))
      const r = reconciliar(concluida, recursos())
      expect(reconciliar(concluida, r)).toEqual(r)
      expect(ganchosPendentes(concluida).some(x => x.id === g.id)).toBe(false)
    }
    expect(resumos[0]).not.toEqual(resumos[1])
    expect(resumos[1]).toMatch(/Da outra vez|Letztes Mal|Da outra vez|Hoje só ler|Heute nur lesen|Da outra vez|Damals keine Zeit|não precisa ajudar/)
  })

  it('prática na oficina abre uma ação de ensino no rito, sem item obrigatório', () => {
    const oficina = familia('dir-oficina'), inicial = initial(oficina)[0], i = montar(oficina, inicial.s, inicial.c)!
    let w = fechar(anexar(i), i, 'ajustado')
    const walz = familia('dir-walz'), s = initial(walz)[0].s
    const d = somarDias(i.momento.dia, 2)
    const c = horaData(d).find(c => walz.compor(s, c))!
    const j = compilar(walz, s, contextoComEstado(c, w), `dir-teste-${c.dia}-1`, 10)!
    expect(j).toBeTruthy()
    w = fechar({ ...w, instancias: [...w.instancias, j] }, j, j.alternativas[0])
    const g = ganchosPendentes(w).find(g => g.familia === walz.id)!
    const volta = sessao(w, em(g.prontoEm), 3, [walz]).instancias.find(i => i.ganchoDe === g.id)!
    expect(volta.alternativas).toContain('orientou')
    expect(fechar({ ...w, instancias: [...w.instancias, volta] }, volta, 'orientou').instancias.at(-1)?.estado).toBe('concluida')
  })

  it('barquinho: três rotas reais; falha abre regata em outro dia, consertado nas mãos de um novo conhecido', () => {
    const f = familia('dir-barquinho'), { s, c } = initial(f).find(({ s }) => s.incidente.id === 'fugiu')!
    const i = montar(f, s, c)!
    expect(i.alternativas).toEqual(['resgate', 'ferramenta', 'observado'])
    const w = fechar(anexar(i), i, 'sumiu')
    const g = ganchosPendentes(w)[0]
    expect(g.prontoEm).toBe(somarDias(c.dia, 2))
    expect(sessao(w, em(somarDias(c.dia, 1)), 2, [f]).instancias.length).toBe(1)
    const volta = sessao(w, em(g.prontoEm), 3, [f])
    const j = volta.instancias.find(i => i.ganchoDe === g.id)!
    expect(j.resumo).toContain('trouxe consertado')
    expect(j.resumo).toContain('Joris Beck')
    expect(j.slots.objeto.id).toBe(i.slots.objeto.id)
    expect(j.slots.pessoa.id).not.toBe(i.slots.pessoa.id)
  })

  it('só conhecimento de uma aventura abre os vestígios; dinheiro e itens não são chave', () => {
    const f = familia('dir-vestigios'), c = em()
    expect(sessao(vazio('sem-chave'), { ...c, itens: { euro: 100, 'dir-barco-desde-a-ponte': 1 }, skills: { investigacao: 99 } }, 1, [f]).instancias).toHaveLength(0)
    const barco = familia('dir-barquinho'), { s, c: cb } = initial(barco).find(({ s }) => s.incidente.id === 'fugiu')!
    const i = montar(barco, s, cb)!
    const w = fechar(anexar(i), i, 'observado'), r = reconciliar(w, recursos())
    expect(r.inv.items).toEqual({})
    expect(fatosDe(w)[chaveAgua]?.valor).toBe(true)
    const w2 = sessao(w, em(somarDias(cb.dia, 2), 10, 'A0', {}, r), 2, [f])
    const segredo = w2.instancias.find(i => i.familia === f.id)!
    expect(segredo).toBeTruthy()
    expect(segredo.slots.incidente.id).toBe('linha')
  })

  it('Iris continua o projeto durante a ausência, sem perder dinheiro, prática ou exigir presença', () => {
    const f = familia('dir-desenhista'), { s, c } = initial(f)[0], i = montar(f, s, c)!
    const w = recusar(anexar(i), i), antes = reconciliar(w, recursos())
    const depois = sessao(w, em(somarDias(c.dia, 8), 10, 'A0', {}, antes), 2, [f])
    const g = ganchosPendentes(w)[0]
    const j = depois.instancias.find(i => i.ganchoDe === g.id)!
    expect(j.resumo).toContain('8 novos esboços feitos')
    expect(j.resumo).toContain('não precisa ajudar')
    expect(reconciliar(depois, antes)).toEqual(antes)
  })

  it('o registro expandido funciona fora do roteiro de evidência e não oferece cenas alemãs em francês', () => {
    const w = sessao(vazio('registro-integrado'), em(), 1)
    expect(w.instancias.length).toBeGreaterThan(0)
    expect(w.instancias.length).toBeLessThanOrEqual(2)
    expect(w.instancias.every(i => validate(i.def, WORLD_CATALOG).ok)).toBe(true)
    expect(sessao(vazio('outro-idioma'), { ...em(), lingua: 'fr', regiao: 'fr' }, 1, novas).instancias).toEqual([])
  })

  it('3 sementes × 14 dias, catálogo t1+t4: novidade, orçamento, cooldown e ganchos, com jogo ao longo da semana', () => {
    const assinaturas: string[] = [], vistas = new Set<string>(), padroes = new Set<string>(), continuidades = new Set<string>()
    const rotas = new Map<string, Set<string>>()
    for (const seed of ['ruas-2', 'ruas-157', 'ruas-29']) {
      let w = vazio(seed), r = recursos()
      for (let d = 0; d < 14; d++) {
        const dia = somarDias('2026-12-05', d)
        const c = em(dia, 10, seed === 'ruas-157' ? 'B1' : 'A0', {}, r)
        w = sessao(w, c, d + 1, fatia)
        if (d === 0) expect(w).toEqual(sessao(vazio(seed), c, d + 1, [...fatia].reverse()))
        expect(ofertasNoDia(w, dia)).toBeGreaterThan(0)
        expect(ofertasNoDia(w, dia)).toBeLessThanOrEqual(2)
        expect(totalAbertas(w)).toBeLessThanOrEqual(3)
        const ofertas = w.instancias.filter(i => i.momento.dia === dia)
        for (const i of ofertas) {
          for (const x of w.instancias.filter(x => x.id !== i.id && x.momento.dia <= dia)) {
            const idade = diasEntre(x.momento.dia, dia), prometido = i.ganchoDe?.startsWith(`dir:${x.id}:`)
            if (x.familia === i.familia) expect(idade).toBeGreaterThanOrEqual(Math.max(1, familia(i.familia).cooldownDias || 1))
            if (!prometido && x.slots.pessoa.id === i.slots.pessoa.id) expect(idade).toBeGreaterThanOrEqual(COOLDOWN.pessoa)
            if (!prometido && x.slots.lugar.id === i.slots.lugar.id) expect(idade).toBeGreaterThanOrEqual(COOLDOWN.lugar)
            if (!prometido && x.tom === i.tom) expect(idade).toBeGreaterThanOrEqual(COOLDOWN.tom)
          }
          if (IDS.includes(i.familia)) {
            vistas.add(i.familia)
            i.origem.padroes.forEach(p => padroes.add(p))
            if (i.natureza === 'encontro' && i.ganchoDe) continuidades.add(i.familia)
          }
          const alterna = seed === 'ruas-157'
          const fim = i.familia === 'dir-walz' && i.slots.incidente.id === 'chegada' && !alterna ? 'recusa' :
            i.familia === 'dir-barquinho' && i.slots.incidente.id !== 'corrida' ? (alterna ? 'sumiu' : 'observado') :
            i.familia === 'dir-desenhista' && i.slots.incidente.id === 'contorno' ? 'observado' :
            i.alternativas[alterna && IDS.includes(i.familia) && i.natureza === 'ajuda' ? 1 : 0]
          const finais = rotas.get(i.familia) || new Set<string>()
          finais.add(fim); rotas.set(i.familia, finais)
          w = fim === 'recusa' ? recusar(w, i) : fechar(w, i, fim, dia, r)
          r = reconciliar(w, r)
        }
      }
      for (let k = 1; k < w.instancias.length; k++) {
        const a = w.instancias[k - 1], b = w.instancias[k]
        if (diasEntre(a.momento.dia, b.momento.dia) >= 2) continue
        if (a.tom === b.tom || a.slots.pessoa.id === b.slots.pessoa.id || a.slots.lugar.id === b.slots.lugar.id)
          expect(b.ganchoDe?.startsWith(`dir:${a.id}:`)).toBe(true) // só reencontro explicitamente prometido
      }
      const seq = w.instancias.map(i => [i.momento.dia, i.familia, i.slots.incidente.id, i.slots.pessoa.nome, i.slots.lugar.id, i.tom, i.run.no, i.estado])
      assinaturas.push(JSON.stringify(seq))
      console.log(seed, JSON.stringify(seq))
    }
    expect(new Set(assinaturas).size).toBe(3)
    expect([...vistas].sort()).toEqual([...IDS].sort())
    expect(padroes.size).toBeGreaterThan(8)
    expect([...continuidades].sort()).toEqual(['dir-desenhista', 'dir-vestigios', 'dir-walz'])
    expect(rotas.get('dir-balcao')).toEqual(new Set(['horario', 'reserva']))
    expect(rotas.get('dir-oficina')).toEqual(new Set(['ajustado', 'modelo']))
  })
})
