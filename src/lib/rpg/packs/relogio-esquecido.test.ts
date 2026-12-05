import { describe, expect, it } from 'vitest'
import { count, emptyInventory, type Inventory } from '../items'
import { abandonar, nodeOf, options, restaurar, start, step, type Ctx, type QuestDef, type Run } from '../quest'
import { validate } from '../validate'
import { cleanInventory, cleanRun } from '../save'
import { cleanBondWorld, concluir, convites, disponiveis, emptyWorld, encontrar, lembrar, lembranca, saudacao, tick, type BondWorld } from '../bonds'
import { registrar, type Provenance } from '../provenance'
import { worldNow } from '../calendar'
import { HISTORIAS, MEMORIA_MUNDO, SAUDACOES, WORLD_CATALOG, storyOf } from '../stories'
import { bandIx, hasChunk, unitById } from '../curriculum'
import { ESQUECIDO_LINES } from './relogio-esquecido-falas'
import { ESQUECIDO_BOND, ESQUECIDO_ID, ESQUECIDO_POSTAL_ID, RE_FATO as F, RE_ITEM as I, esquecidoQuest } from './relogio-esquecido'

const CAT = WORLD_CATALOG
const q = esquecidoQuest()
const d = (h: number, mes = 11, dia = 5) => new Date(2026, mes, dia, h)
const roundTrip = <T>(x: T): T => JSON.parse(JSON.stringify(x))
type Partida = { run: Run; inv: Inventory; w: BondWorld; prov: Provenance }
function nova(def = q): Partida {
  return { run: start(def), inv: emptyInventory(), w: tick(emptyWorld(), '2026-12-05'), prov: {} }
}
function jogar(s: Partida, ids: string[], ctx: Ctx = {}, def: QuestDef = q): Partida {
  for (const id of ids) {
    const no = nodeOf(def, s.run.no)
    const e = no.saidas.find(x => x.id === id)!
    const r = step(def, CAT, s.run, s.inv, id, ctx)
    if (r.ok === false) throw new Error(id + ': ' + r.motivo)
    const prov = registrar(s.prov, s.inv, r.inv, CAT, { quando: '2026-12-05', lugar: no.lugar, regiao: no.regiao, quest: def.id, titulo: def.titulo, com: e.npc, evento: e.evento })
    let w = e.lembra ? lembrar(s.w, e.lembra.npc, e.lembra.fato) : s.w
    if (r.run.terminada) w = concluir(w, ESQUECIDO_BOND, def.id === ESQUECIDO_ID ? 're-encontro' : 're-postal-chegou')
    s = { run: r.run, inv: r.inv, w, prov }
  }
  return s
}
const atePorta = ['re-canhoto', 're-sommer']
const ausentes = ['frau-sommer', 'herr-brandt', 'nadia', 'lucie', 'ines']
const semAjudaExterna: Ctx = { ausentes }
const fallback = ['re-canhoto-ajuda', 're-campainha', 're-copia-ajuda', 're-trem-ajuda', 're-index', 're-lettre-balcao', 're-carta-ajuda']

describe('O relógio que ninguém buscou — #333', () => {
  it('história e coda registradas e válidas nas duas faixas, com ou sem feira', () => {
    expect(HISTORIAS.map(h => h.id)).toContain(ESQUECIDO_ID)
    for (const id of [ESQUECIDO_ID, ESQUECIDO_POSTAL_ID]) for (const lv of ['A0', 'B1'] as const) {
      const s = storyOf(id, lv)!
      const r = validate(s.def, CAT)
      expect(r.erros).toEqual([])
      expect(r.ok).toBe(true)
      expect(r.estados).toBeGreaterThanOrEqual(s.def.nos.length)
    }
  })
  it('falas seguem o arquiteto: expressões presentes, faixa certa, glosas e escolhas de fala traduzidas', () => {
    for (const line of ESQUECIDO_LINES) for (const [level, v] of Object.entries(line.nivel)) {
      expect(v.fala.trim() && v.glosa.trim(), line.id).toBeTruthy()
      expect(v.ensina.length).toBeGreaterThanOrEqual(1)
      expect(v.ensina.length).toBeLessThanOrEqual(2)
      for (const id of v.ensina) {
        const u = unitById(id)!
        expect(u.lingua, line.id + '/' + id).toBe(line.lingua)
        expect(bandIx(u.faixa), line.id + '/' + id).toBeLessThanOrEqual(level === 'A0' ? 1 : 3)
        expect(u.chunks.some(c => [v.fala, ...v.opcoes].some(t => hasChunk(t, c.t))), line.id + '/' + level + '/' + id).toBe(true)
      }
      expect(v.opcoes.length).toBe(3)
      expect(new Set(v.opcoes).size).toBe(v.opcoes.length)
      expect(v.porque.every(x => x.trim().length > 10)).toBe(true)
      if (line.modalidade === 'falar') expect(v.opcoesGlosa?.length).toBe(v.opcoes.length)
      expect(line.nivel.B1.fala.length, line.id).toBeGreaterThan(line.nivel.A0.fala.length)
    }
  })
  it('a porta de Brandt respeita a hora, não apenas o dia de feira: duas aberturas e cópia incondicional', () => {
    const s = jogar(nova(), atePorta)
    const opts = (date: Date) => Object.fromEntries(options(q, s.run, s.inv, { eventos: worldNow(date) }).map(o => [o.edge.id, o.bloqueio]))
    expect(opts(d(12))['re-entrar-muenster']).toBeNull()
    expect(opts(d(12))['re-entrar-natal']).toBeNull()
    expect(opts(d(16))['re-entrar-muenster']).toContain('aberto:muenstermarkt')
    expect(opts(d(16))['re-entrar-natal']).toBeNull()
    expect(opts(d(9, 5, 6))['re-entrar-muenster']).toBeNull() // sábado de junho
    expect(opts(d(9, 5, 6))['re-entrar-natal']).toContain('aberto:weihnachtsmarkt')
    expect(opts(d(22))['re-entrar-muenster']).not.toBeNull()
    expect(opts(d(22))['re-entrar-natal']).not.toBeNull()
    expect(opts(d(22))['re-copia']).toBeNull()
    // A feira pode fechar enquanto o jogador lê o livro: entrada bloqueada, leitura e saída livres.
    const r = step(q, CAT, s.run, s.inv, 're-entrar-natal', { eventos: worldNow(d(22)) })
    expect(r.ok).toBe(false)
    const dentro = jogar(s, ['re-entrar-natal'], { eventos: worldNow(d(16)) })
    expect(jogar(dentro, ['re-livro-ajuda'], {}).run.no).toBe('trem')
    expect(jogar(dentro, ['re-sair-sala'], {}).run.no).toBe('porta')
    expect(jogar(s, ['re-copia'], {}).run.no).toBe('trem')
  })
  it('as duas rotas de feira e Brandt/cópia devolvem o canhoto e entregam exatamente a mesma pista uma vez', () => {
    const antes = jogar(nova(), atePorta)
    const ctx = { eventos: worldNow(d(12)) }
    for (const path of [['re-entrar-muenster', 're-livro'], ['re-entrar-natal', 're-livro'], ['re-brandt'], ['re-copia-ajuda']]) {
      const s = jogar(antes, path, ctx)
      expect(s.run.flags).toContain(F.pista)
      expect(count(s.inv, I.canhoto)).toBe(0)
      expect(count(s.inv, I.registro)).toBe(1)
      const replay = jogar({ ...s, run: abandonar(q, s.run) }, [...atePorta, 're-copia'])
      expect(replay.inv.ops).toEqual(s.inv.ops)
      expect(replay.inv.items).toEqual(s.inv.items)
      expect(replay.prov[I.registro]).toEqual(s.prov[I.registro])
    }
  })
  it('ida de trem, foto opcional e devolução à família: objetos, línguas e memórias têm consequências reais', () => {
    const s = jogar(nova(), ['re-anuncio-ajuda', ...atePorta, 're-gravura-ajuda', 're-entrar-natal', 're-livro', 're-trem',
      're-bibliotheque', 're-album-voltar', 're-bibliotheque', 're-album', 're-nadia', 're-lucie', 're-carta',
      're-escolha-familia', 're-retour', 're-sommer-familia'], { eventos: worldNow(d(16)) })
    expect(s.run.terminada).toBe(true)
    expect(s.run.no).toBe('fim-familia')
    expect(s.run.flags).toEqual(expect.arrayContaining([F.pista, F.segredo, F.familia, F.reencontro]))
    expect(s.run.flags).not.toContain(F.vitrine)
    expect(s.inv.items).toEqual({ [I.registro]: 1, [I.foto]: 1 })
    expect(s.prov[I.foto]).toMatchObject({ regiao: 'fr-saint-claire', quest: ESQUECIDO_ID })
    expect(s.prov[I.registro].lugar).toContain('sala de leitura')
    expect(s.run.flags).toContain(F.natal)
    expect(s.prov[I.relogio].com).toBe('frau-sommer')
    expect(s.prov[I.carta].com).toBe('lucie')
    expect(s.run.evidencias.find(x => x.edge === 're-gravura-ajuda')).toMatchObject({ lingua: 'fr', tipo: 'assistida' })
    expect(s.run.evidencias.find(x => x.edge === 're-trem')).toMatchObject({ lingua: 'de' })
    expect(s.run.evidencias.find(x => x.edge === 're-lucie')).toMatchObject({ lingua: 'fr', modalidade: 'falar' })
    expect(s.run.evidencias.find(x => x.edge === 're-retour')).toMatchObject({ lingua: 'fr' })
    expect(s.run.evidencias.find(x => x.edge === 're-escolha-familia')).toBeUndefined()
    expect(lembranca(s.w, 'ines', MEMORIA_MUNDO.ines)?.fato).toBe('re-foto')
    // Os mesmos dados do save, depois de recarregar a página; a decisão não depende da última fala aberta.
    const run = cleanRun(q, roundTrip(s.run)), w = cleanBondWorld(roundTrip(s.w))
    expect(run.no).toBe('fim-familia')
    expect(cleanInventory(roundTrip(s.inv))).toEqual(s.inv)
    expect(lembranca(w, 'frau-sommer', MEMORIA_MUNDO['frau-sommer'])?.fala.de).toContain('Hannas Bild')
    expect(lembranca(w, 'lucie', MEMORIA_MUNDO.lucie)?.fala.de).toContain('derrière le comptoir')
  })
  it('sem evento e sem nenhum NPC no lugar, a rota de bilhetes termina em empréstimo, sem achar o segredo', () => {
    const s = jogar(nova(), [...fallback, 're-escolha-vitrine', 're-retour-ajuda', 're-caixa-vitrine'], semAjudaExterna)
    expect(s.run.terminada).toBe(true)
    expect(s.run.no).toBe('fim-vitrine')
    expect(s.run.flags).toEqual(expect.arrayContaining([F.vitrine, F.reencontro]))
    expect(s.run.flags).not.toContain(F.familia)
    expect(s.run.flags).not.toContain(F.segredo)
    expect(s.inv.items).toEqual({ [I.registro]: 1 })
    expect(s.run.evidencias.every(e => e.tipo === 'assistida')).toBe(true)
    const w = cleanBondWorld(roundTrip(s.w))
    expect(lembranca(w, 'frau-sommer', MEMORIA_MUNDO['frau-sommer'])?.fala.de).toContain('Élises Uhr im Schaufenster')
    expect(lembranca(w, 'lucie', MEMORIA_MUNDO.lucie)?.fala.de).toContain('Freiburg')
  })
  it.each(['familia', 'vitrine'] as const)('a escolha %s não muda após recomeçar/restaurar e não duplica a peça', destino => {
    const oposto = destino === 'familia' ? 'vitrine' : 'familia'
    const metade = jogar(nova(), [...fallback, 're-escolha-' + destino, 're-retour-ajuda'], semAjudaExterna)
    expect(restaurar(metade.run).no).toBe('reencontro')
    const retoma = jogar({ ...metade, run: abandonar(q, cleanRun(q, roundTrip(metade.run))) }, fallback.slice(0, -1), semAjudaExterna)
    expect(retoma.run.no).toBe('carta')
    const errado = step(q, CAT, retoma.run, retoma.inv, 're-escolha-' + oposto)
    expect(errado.ok).toBe(false)
    const final = jogar(retoma, ['re-escolha-' + destino, 're-retour-ajuda', 're-caixa-' + destino], semAjudaExterna)
    expect(final.run.no).toBe('fim-' + destino)
    expect(final.inv.items).toEqual({ [I.registro]: 1 })
    expect(final.inv.ops.length).toBe(new Set(final.inv.ops).size)
    expect(final.run.flags).not.toContain(F[oposto])
  })
  it('o postal chega depois de dois dias jogados, não por passar um mês fora; guardá-lo é uma coda sem prazo', () => {
    const s = jogar(nova(), [...fallback, 're-escolha-familia', 're-retour-ajuda', 're-caixa-familia'], semAjudaExterna)
    const b = ESQUECIDO_BOND, id = ESQUECIDO_POSTAL_ID
    expect(disponiveis(b, s.w)).toEqual([])
    const w1 = tick(encontrar(s.w, b.id, '2026-12-05'), '2027-01-15')
    expect(convites([b], w1)).toEqual([])
    const w2 = tick(w1, '2027-01-16')
    expect(disponiveis(b, w2).map(c => c.quest)).toContain(id)
    expect(convites([b], w2).map(c => c.capitulo.quest)).toEqual([id])
    expect(SAUDACOES[b.id][saudacao(w2, b.id, '2027-01-16').tipo].de).toContain('wiederzusehen')
    const q2 = storyOf(id, 'B1')!.def
    const fim = jogar({ ...s, w: w2, run: start(q2) }, ['re-postal-ajuda'], {}, q2)
    expect(fim.inv.items[I.postal]).toBe(1)
    expect(fim.prov[I.postal].quest).toBe(id)
    expect(convites([b], fim.w)).toEqual([])
    expect(lembranca(fim.w, 'frau-sommer', MEMORIA_MUNDO['frau-sommer'])?.fato).toBe(F.familia)
  })
})
