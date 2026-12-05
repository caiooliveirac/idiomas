import { describe, expect, it } from 'vitest'
import personas from '../../../data/personas.json'
import voices from '../../../data/voices.json'
import { chapters, concluirCapitulo, fiosSoltos } from '../arcos'
import { emptyWorld, lembrar, lembranca, tick } from '../bonds'
import { emptyCasa, expor, expostosDe, reconciliar } from '../casa'
import { worldNow } from '../calendar'
import { count, emptyInventory, type Inventory } from '../items'
import { registrar, type Provenance } from '../provenance'
import { blocked, nodeOf, start, step, type Ctx, type QuestDef } from '../quest'
import { rotinaDe } from '../routines'
import { cleanInventory, cleanRun } from '../save'
import { HISTORIAS, MEMORIA_MUNDO, PACKS, WORLD_CATALOG, WORLD_NPCS, storyOf } from '../stories'
import { validate } from '../validate'
import {
  ESTRELA_ID, FOTO_ID, LANTERNA_ARCO, LANTERNA_CAP1, LANTERNA_CAP2, LANTERNA_CENAS, LANTERNA_ID,
  LANTERNA_PACK, LANTERNA_REENCONTROS, LANTERNA_TERMOS, lanternaQuest1, lanternaQuest2,
} from './lanterna'

const DIA1 = '2026-12-05'
const NATAL = new Date(2026, 11, 5, 14)
const FORA = new Date(2027, 3, 7, 14)
const serializar = <T>(x: T): T => JSON.parse(JSON.stringify(x))

// Reproduz a aplicação de efeitos do Diário: só step altera a posse; origem e memória
// recebem o nó/passagem reais. Não é outro motor de quest.
function jogar(def: QuestDef, ids: string[], inv: Inventory = emptyInventory(), prov: Provenance = {}, w = tick(emptyWorld(), DIA1), ctx: Ctx = {}) {
  let run = start(def)
  for (const id of ids) {
    const no = nodeOf(def, run.no)
    const e = no.saidas.find(x => x.id === id)!
    expect(e, `${def.id}/${run.no}/${id}`).toBeDefined()
    const r = step(def, WORLD_CATALOG, run, inv, id, ctx)
    if (r.ok === false) throw new Error(`${id}: ${r.motivo}`)
    prov = registrar(prov, inv, r.inv, WORLD_CATALOG, { quando: w.ultimaData!, lugar: no.lugar, regiao: no.regiao, quest: def.id, titulo: def.titulo, evento: e.evento, com: e.npc })
    if (e.lembra) w = lembrar(w, e.lembra.npc, e.lembra.fato)
    expect(r.evidencia, 'leitura da cena/lembrança narrativa não é recuperação independente').toBeNull()
    run = cleanRun(def, serializar(r.run))
    inv = cleanInventory(serializar(r.inv))
  }
  return { run, inv, prov: serializar(prov), w: serializar(w) }
}

const inicio = ['lanterna-entrar', 'lanterna-virar', 'lanterna-recibo', 'lanterna-brandt', 'lanterna-ir-arquivo']
const reencontro = (casa: boolean) => [
  casa ? 'lanterna-reencontro-original' : 'lanterna-reencontro-foto',
  casa ? 'lanterna-original-sentar' : 'lanterna-foto-sentar',
]

describe('A lanterna da segunda cadeira (#332)', () => {
  it('está no Diário, com duas faixas, e o validador aceita o arco sem skills, objetos de outros capítulos ou eventos', () => {
    expect(PACKS).toContain(LANTERNA_PACK)
    expect(HISTORIAS.map(x => x.id)).not.toContain(LANTERNA_CAP2) // a espera não pode ser contornada por outro botão
    for (const lv of ['A0', 'B1'] as const) {
      for (const ch of LANTERNA_ARCO.capitulos) {
        const story = storyOf(ch.quest, lv)!
        expect(story.arco?.arc).toBe(LANTERNA_ARCO)
        expect(validate(story.def, WORLD_CATALOG)).toMatchObject({ ok: true, erros: [] })
        for (const node of story.def.nos) {
          const c = story.sceneFor!(node.id)!
          expect(c.lingua).toBe('de')
          expect(c.fala).toBeTruthy()
          expect(c.glosa).toBeTruthy()
          if (c.npc) expect(WORLD_NPCS[c.npc]?.lingua).toBe('de')
        }
      }
    }
    expect(LANTERNA_CENAS.segredo.B1.fala).not.toBe(LANTERNA_CENAS.segredo.A0.fala)
    expect(LANTERNA_CENAS.pergunta.B1.fala).not.toBe(LANTERNA_CENAS.pergunta.A0.fala)
  })

  it('mostra o fio da carta desde o fim do primeiro capítulo; só abre após 2 novos dias jogados, não por ausência real', () => {
    let w = tick(emptyWorld(), DIA1)
    const feitas = new Set<string>()
    const f = () => fiosSoltos([LANTERNA_ARCO], log, w.dia, feitas, new Set())
    let log = {}
    expect(f()[0]).toMatchObject({ quest: LANTERNA_CAP1, tipo: 'novo' })
    expect(chapters(LANTERNA_ARCO, log, w.dia, feitas)[1].estado).toBe('trancado')
    feitas.add(LANTERNA_CAP1)
    log = concluirCapitulo(log, LANTERNA_CAP1, w.dia)
    expect(f()[0]).toMatchObject({ tipo: 'amanha', texto: expect.stringContaining('Abre daqui a 2 dias jogados.') })
    expect(f()[0].texto).toContain('carta sobre a fotografia')
    expect(f()[0].quest).toBeUndefined()
    w = tick(w, DIA1)
    expect(f()[0].quest).toBeUndefined()
    w = tick(w, '2027-01-05') // um mês fora só conta como um novo dia
    expect(f()[0]).toMatchObject({ tipo: 'amanha', texto: expect.stringContaining('próximo dia em que você jogar') })
    expect(concluirCapitulo(log, LANTERNA_CAP1, w.dia)).toBe(log)
    w = tick(w, '2027-01-06')
    expect(f()[0]).toMatchObject({ quest: LANTERNA_CAP2, tipo: 'novo' })
    feitas.add(LANTERNA_CAP2)
    expect(f()).toEqual([])
  })

  it.each([true, false])('a escolha original=%s muda posse, fala lembrada, procedência e estante, e é retomada no reencontro', casa => {
    const q = lanternaQuest1()
    const a = jogar(q, [...inicio, casa ? 'lanterna-hipotese-cliente' : 'lanterna-hipotese-visita', casa ? 'lanterna-cliente-voltar' : 'lanterna-visita-voltar', casa ? 'lanterna-guardar' : 'lanterna-deixar'])
    expect(a.run.terminada).toBe(true)
    const item = casa ? LANTERNA_ID : FOTO_ID
    const outro = casa ? FOTO_ID : LANTERNA_ID
    expect(count(a.inv, item)).toBe(1)
    expect(count(a.inv, outro)).toBe(0)
    expect(a.prov[item]).toMatchObject({ quest: LANTERNA_CAP1, quando: DIA1, regiao: 'de-altstadt', com: 'frau-sommer', lugar: expect.stringContaining('interior da oficina') })
    expect(lembranca(a.w, 'frau-sommer', MEMORIA_MUNDO['frau-sommer'])).toMatchObject({
      fato: casa ? 'lanterna-em-casa' : 'lanterna-na-oficina',
      fala: { de: expect.stringContaining(casa ? 'Bei Ihnen leuchtet' : 'steht wieder am Fenster') },
    })
    expect(lembranca(a.w, 'herr-brandt', MEMORIA_MUNDO['herr-brandt'])?.fato).toBe('lanterna-recibo-achado')
    expect(lembranca(a.w, 'dr-lenz', MEMORIA_MUNDO['dr-lenz'])?.fato).toBe('lanterna-foto-vista')
    const exp = expor(emptyCasa(), a.inv, WORLD_CATALOG, 'regal', item)
    expect(exp.ok).toBe(true)
    expect(expostosDe(exp.st)).toEqual([item])
    expect(expor(exp.st, a.inv, WORLD_CATALOG, 'regal', outro).ok).toBe(false)
    const w = tick(tick(a.w, '2026-12-06'), '2026-12-07')
    const b = jogar(lanternaQuest2(), [reencontro(casa)[0]], a.inv, a.prov, w)
    expect(b.run.no).toBe(casa ? 'em_casa' : 'na_oficina')
    expect(storyOf(LANTERNA_CAP2, 'B1')!.sceneFor!(b.run.no)!.fala).toContain(casa ? 'neues Zuhause' : 'Nachbarin')
    const q2 = lanternaQuest2()
    expect(validate(q2, WORLD_CATALOG, a.inv)).toMatchObject({ ok: true, erros: [] })
    const contraria = nodeOf(q2, q2.inicio).saidas.find(e => e.id === reencontro(!casa)[0])!
    expect(blocked(q2, start(q2), a.inv, contraria)).not.toBeNull()
  })

  it('a entrega retira inclusive uma lanterna exposta antes da escolha; não há recompensa duplicada', () => {
    const q = lanternaQuest1()
    const a = jogar(q, [...inicio, 'lanterna-voltar'])
    const exp = expor(emptyCasa(), a.inv, WORLD_CATALOG, 'regal', LANTERNA_ID)
    expect(exp.ok).toBe(true)
    const ret = step(q, WORLD_CATALOG, a.run, a.inv, 'lanterna-deixar')
    expect(ret.ok).toBe(true)
    if (!ret.ok) return
    expect(expostosDe(reconciliar(exp.st, ret.inv))).toEqual([])
    expect(step(q, WORLD_CATALOG, ret.run, ret.inv, 'lanterna-deixar').ok).toBe(false)
    const repetir = step(q, WORLD_CATALOG, start(q), ret.inv, 'lanterna-entrar')
    expect(repetir.ok).toBe(true)
    if (!repetir.ok) return
    const receber = step(q, WORLD_CATALOG, repetir.run, repetir.inv, 'lanterna-virar')
    expect(receber.ok).toBe(true)
    expect(count(receber.inv, LANTERNA_ID)).toBe(0)
    expect(count(receber.inv, FOTO_ID)).toBe(1)
  })

  it.each([
    ['lanterna-relembrar', 'lanterna-dizer-convite', 'lanterna-abrir-carta'],
    ['lanterna-relembrar', 'lanterna-dizer-horario', 'lanterna-abrir-carta-juntos'],
    ['lanterna-pedir-pista', 'lanterna-pista-responder', 'lanterna-dizer-convite', 'lanterna-abrir-carta'],
    ['lanterna-pedir-pista', 'lanterna-pista-consultar', 'lanterna-abrir-carta-juntos'],
    ['lanterna-consultar', 'lanterna-abrir-carta-juntos'],
  ].map(rota => [rota]))('a rota %j chega ao mesmo segredo sem avaliação ou posse obrigatória', rota => {
    const def = lanternaQuest2()
    const a = jogar(def, ['lanterna-reencontro-neutro', ...rota])
    expect(a.run.no).toBe('segredo')
    const b = jogar(def, ['lanterna-reencontro-neutro', ...rota, 'lanterna-ficar-cha', 'lanterna-despedir'])
    expect(b.run.terminada).toBe(true)
    expect(b.inv).toEqual(emptyInventory())
    expect(b.run.evidencias).toEqual([])
  })

  it('a estrela é opcional, única, com procedência do evento real ou em reprise; fora do Natal dá para terminar', () => {
    const def = lanternaQuest2()
    const rota = ['lanterna-reencontro-neutro', 'lanterna-consultar', 'lanterna-abrir-carta-juntos', 'lanterna-ficar-cha']
    expect(worldNow(FORA)).not.toContain('weihnachtsmarkt')
    expect(worldNow(NATAL)).toContain('weihnachtsmarkt')
    const a = jogar(def, rota)
    const edge = nodeOf(def, a.run.no).saidas.find(e => e.id === 'lanterna-mercado')!
    expect(blocked(def, a.run, a.inv, edge, { eventos: worldNow(FORA) })).not.toBeNull()
    expect(jogar(def, [...rota, 'lanterna-despedir']).run.terminada).toBe(true)
    for (const eventos of [worldNow(NATAL), worldNow(FORA, ['weihnachtsmarkt'])]) {
      const b = jogar(def, [...rota, 'lanterna-mercado', 'lanterna-aceitar-estrela'], undefined, undefined, undefined, { eventos })
      expect(b.run.terminada).toBe(true)
      expect(count(b.inv, ESTRELA_ID)).toBe(1)
      expect(b.prov[ESTRELA_ID]).toMatchObject({ quest: LANTERNA_CAP2, com: 'toni-wehrle', evento: 'weihnachtsmarkt', lugar: expect.stringContaining('Rathausplatz') })
      expect(step(def, WORLD_CATALOG, b.run, b.inv, 'lanterna-aceitar-estrela', { eventos }).ok).toBe(false)
      const c = jogar(def, [...rota, 'lanterna-mercado'], undefined, undefined, undefined, { eventos })
      expect(step(def, WORLD_CATALOG, c.run, c.inv, 'lanterna-mercado-voltar', { eventos: [], ausentes: ['toni-wehrle'] }).ok).toBe(true)
    }
  })

  it('os termos têm fonte no texto realmente visto, sentido e frase; o convite tem lugar, NPC, gabarito e pista sem resposta', () => {
    for (const t of LANTERNA_TERMOS) {
      expect(t.lingua).toBe('de')
      expect(t.itens.every(id => WORLD_CATALOG.has(id))).toBe(true)
      expect(t.frase).toContain(t.forma)
      const def = storyOf(t.fonte.quest, 'A0')!
      expect(def.def.nos.some(n => n.id === t.fonte.no)).toBe(true)
      expect(def.sceneFor!(t.fonte.no)!.fala).toContain(t.frase)
      expect(def.sceneFor!(t.fonte.no)!.glosa).toContain(t.traducao)
      expect(t.sentido).toBeTruthy()
    }
    const m = LANTERNA_REENCONTROS[0]
    const t = LANTERNA_TERMOS.find(t => t.id === m.termo)!
    expect(m.aceita).toContain(t.forma)
    expect(rotinaDe(m.npc)?.trabalho).toBe(m.lugarId)
    expect(m.aoEsquecer).toContain('mesma carta')
    const def = lanternaQuest2()
    const no = nodeOf(def, m.no)
    expect([no.objetivo, ...no.ajuda!, ...no.saidas.map(e => e.texto)].join(' ').toLowerCase()).not.toContain('lugar livre')
    for (const k of [m.rotas.reconhecimento, m.rotas.pista, m.rotas.esquecimento]) expect(no.saidas.some(e => e.id === k)).toBe(true)
    expect(nodeOf(def, 'resposta').saidas.some(e => e.id === m.rotas.certo && e.para === m.nos.lembrou)).toBe(true)
    for (const level of ['A0', 'B1'] as const) {
      const cena = m.pergunta[level].fala + ' ' + m.pista[level].fala
      for (const r of m.aceita) expect(cena.toLowerCase()).not.toContain(r.toLowerCase())
      expect(cena).not.toContain('Platz') // nem entrega o substantivo da expressão
      expect(m.pergunta[level].glosa.toLowerCase()).not.toContain('lugar livre')
      expect(m.pista[level].glosa.toLowerCase()).not.toContain('lugar livre')
    }
  })

  it('reaproveita as quatro pessoas de Freiburg com persona, rotina e voz fixas', () => {
    for (const id of ['frau-sommer', 'herr-brandt', 'dr-lenz', 'toni-wehrle'] as const) {
      expect(WORLD_NPCS[id]?.lingua).toBe('de')
      expect(rotinaDe(id)).toBeDefined()
      expect(personas.langs.de.npcs[id]).toBeDefined()
      expect(voices.langs.de.npcs[id]).toBeTruthy()
    }
  })
})
