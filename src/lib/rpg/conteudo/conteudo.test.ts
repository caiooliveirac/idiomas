// Portão do pipeline de conteúdo: todo JSON em src/data/rpg/historias/ passa aqui sem teste novo.
// Rodar só este portão: npm run conteudo
import { describe, expect, it } from 'vitest'
import { PACKS, WORLD_CATALOG, WORLD_NPCS } from '../stories'
import { unitById } from '../curriculum'
import { PACOTES_JSON, pacoteJson } from './registro'
import { compilarPacote, compilarQuest } from './compilar'
import { exportarPacote } from './exportar'
import { validarForma, validarPacote } from './validar'
import type { PacoteJson } from './formato'
import padariaTs from './fixtures/padaria-ts.json'
import paoTs from './fixtures/misterio-pao-ts.json'

const pacotes = Object.values(PACOTES_JSON)
const mundo = [...WORLD_CATALOG.values()]

describe('pipeline de conteúdo (historia/1)', () => {
  it('há pacotes em dado e todos estão no jogo', () => {
    expect(pacotes.length).toBeGreaterThan(0)
    for (const p of pacotes) expect(PACKS.map(x => x.id)).toContain(p.pack)
  })

  it.each(pacotes.map(p => [p.pack, p] as const))('%s: forma + anti-softlock sem erros', (_, p) => {
    expect(validarPacote(p, mundo)).toEqual([])
  }, 30_000)

  it.each(pacotes.map(p => [p.pack, p] as const))('%s: NPCs citados existem no elenco e unidades no currículo', (_, p) => {
    for (const h of p.historias) {
      for (const n of h.quest.nos) for (const s of n.saidas) {
        if (s.npc) expect(WORLD_NPCS[s.npc], `${h.id}/${s.id}: npc ${s.npc}`).toBeDefined()
        if (s.lembra) expect(WORLD_NPCS[s.lembra.npc], `${h.id}/${s.id}: lembra ${s.lembra.npc}`).toBeDefined()
      }
      for (const f of h.falas) {
        if (f.npc) expect(WORLD_NPCS[f.npc], `${h.id}: fala de ${f.npc}`).toBeDefined()
        for (const v of [f.nivel.A0, f.nivel.B1]) for (const u of v.ensina) expect(unitById(u), `${f.id}: unidade ${u}`).toBeDefined()
      }
    }
  })

  it.each(pacotes.map(p => [p.pack, p] as const))('%s: ida e volta exportar(compilar(json)) devolve o mesmo JSON', (_, p) => {
    const pack = compilarPacote(p)
    const volta = exportarPacote({
      pack: p.pack, lingua: p.lingua, notas: p.notas, npcs: pack.npcs, itens: pack.items, fatos: pack.fatos, memoria: pack.memoria, arcos: pack.arcos,
      historias: p.historias.map(h => {
        const s = pack.story(h.id, 'A0')!
        const falas = h.falas.map(f => s.lineFor(f.id)!)
        return { def: s.def, diario: h.diario, fim: s.fim, falas }
      }),
    })
    expect(volta).toEqual(p)
  })

  it('padaria em dado é idêntica à versão em código de antes da migração (falas, passos, itens, memórias)', () => {
    const pack = pacoteJson('padaria')
    const s = pack.story('pad-madrugada', 'B1')!
    expect(s.def).toEqual(padariaTs.quest)
    // "ensina" foi corrigido depois da migração (regra 2: a fala precisa conter um chunk da unidade;
    // docs/conteudo/PASSAGEM.md, fatia 2). Textos, opções e porquês continuam idênticos (o áudio bate).
    const semEnsina = (l: any) => l && { ...l, nivel: Object.fromEntries(Object.entries(l.nivel).map(([k, v]: any) => [k, { ...v, ensina: undefined }])) }
    expect(padariaTs.falas.map(f => semEnsina(s.lineFor(f.id)))).toEqual(padariaTs.falas.map(semEnsina))
    expect(s.lineFor('hug-teig-ajuda')).toEqual(s.lineFor('hug-teig'))
    const tirados = padariaTs.falas.flatMap(f => (['A0', 'B1'] as const).flatMap(n => f.nivel[n].ensina.filter(u => !s.lineFor(f.id)!.nivel[n].ensina.includes(u)).map(u => `${f.id}/${n}:${u}`)))
    expect(tirados).toEqual(['rezept-wand/A0:de.A1.peso', 'rezept-wand/B1:de.A1.peso', 'gruber-kauf/A0:de.A1.lojas', 'gruber-kauf/B1:de.A1.lojas'])
    expect(pack.items).toEqual(padariaTs.items)
    expect(pack.npcs).toEqual(padariaTs.npcs)
    expect(pack.fatos).toEqual(padariaTs.fatos)
    expect(pack.memoria).toEqual(padariaTs.memoria)
    expect(pack.diario).toEqual(padariaTs.diario)
    expect(s.fim).toEqual(padariaTs.fim)
  })
})

describe('mistério do pão em dado (arco em 3 capítulos)', () => {
  it('idêntico à versão em código: arco, 3 quests, falas, itens, memórias e fins', () => {
    const pack = pacoteJson('misterio-pao')
    expect(pack.arcos).toEqual(paoTs.arcos)
    expect(pack.diario).toBeUndefined()
    const ids = ['pao-1', 'pao-2', 'pao-3']
    ids.forEach((id, i) => {
      const s = pack.story(id, 'B1')!
      expect(s.def, id).toEqual(paoTs.quests[i])
      expect(s.fim).toBe(paoTs.fins[i])
      expect(s.arco).toEqual({ arc: pack.arcos![0], capitulo: id })
    })
    const linha = (id: string) => ids.map(q => pack.story(q, 'A0')!.lineFor(id)).find(Boolean)
    expect(paoTs.falas.map(f => linha(f.id))).toEqual(paoTs.falas)
    expect(pack.items).toEqual(paoTs.items)
    expect(pack.npcs).toEqual(paoTs.npcs)
    expect(pack.fatos).toEqual(paoTs.fatos)
    expect(pack.memoria).toEqual(paoTs.memoria)
  })

  it('validador de arco reprova capítulo inexistente, gancho faltando e história solta', () => {
    const base = () => structuredClone(PACOTES_JSON['misterio-pao']) as PacoteJson
    let p = base(); p.arcos![0].capitulos[1].quest = 'pao-9'
    expect(validarForma(p).join('\n')).toMatch(/pao-9 não é história/)
    p = base(); delete p.arcos![0].capitulos[2].gancho
    expect(validarForma(p).join('\n')).toMatch(/pao-3 sem gancho/)
    p = base(); p.arcos![0].capitulos.pop()
    expect(validarForma(p).join('\n')).toMatch(/pao-3: precisa de "diario" ou ser capítulo/)
  })
})

// O validador precisa REPROVAR: cada caso estraga uma cópia da padaria de um jeito diferente.
describe('validador reprova JSON estragado', () => {
  const base = () => structuredClone(PACOTES_JSON.padaria) as PacoteJson
  const casos: [string, (p: PacoteJson) => void, RegExp][] = [
    ['formato errado', p => { (p as any).formato = 'historia/0' }, /formato/],
    ['ação fora do vocabulário', p => { (p.historias[0].quest.nos[0].saidas[0] as any).acao = 'voar' }, /ação "voar"/],
    ['fala sem passagem', p => { p.historias[0].falas.push({ ...p.historias[0].falas[0], id: 'fantasma' }) }, /fantasma não corresponde/],
    ['desafio sem fala', p => { p.historias[0].falas.shift() }, /hug-teig tem desafio e não tem fala/],
    ['porquê faltando', p => { p.historias[0].falas[0].nivel.A0.porque.pop() }, /um texto por opção/],
    ['certa fora das opções', p => { p.historias[0].falas[0].nivel.B1.certa = 9 }, /certa/],
    ['item com raridade inventada', p => { (p.itens[0] as any).raridade = 'lendario' }, /raridade/],
    ['memória sem passagem que lembre', p => { p.memoria!['frau-hug']['inventado'] = { de: 'x', pt: 'y' } }, /frau-hug\/inventado/],
    ['fato que ninguém revela', p => { p.fatos!['nunca'] = 'nunca' }, /fato "nunca"/],
    ['passagem duplicada', p => { const n = p.historias[0].quest.nos[0]; n.saidas.push({ ...n.saidas[2] }) }, /duplicada/],
  ]
  it.each(casos)('%s', (_, estragar, msg) => {
    const p = base()
    estragar(p)
    expect(validarForma(p).join('\n')).toMatch(msg)
  })

  it('softlock: a loja passa a exigir um fato que nenhuma rota revela', () => {
    const p = base()
    const zum = p.historias[0].quest.nos[0].saidas.find(s => s.id === 'zum-laden')!
    zum.flags = [...zum.flags!, 'pad-impossivel']
    expect(validarPacote(p, mundo).join('\n')).toMatch(/pad-impossivel/)
  })

  it('softlock: tirar todas as rotas assistidas reprova o desafio sem ajuda', () => {
    const p = base()
    for (const n of p.historias[0].quest.nos) for (const s of n.saidas) delete s.comAjuda
    expect(validarPacote(p, mundo).join('\n')).toMatch(/sem passagem assistida/)
  })

  it('compilador expande os açúcares', () => {
    const def = compilarQuest(base().historias[0], 'de')
    const e = def.nos[0].saidas
    expect(e.find(x => x.id === 'hug-teig')).toMatchObject({ marca: ['pad-teig'], sem: ['pad-teig'], desafio: { lingua: 'de' } })
    expect(e.find(x => x.id === 'hug-teig-ajuda')).toMatchObject({ assistida: true, texto: 'Ouvir a Frau Hug, com legenda' })
  })
})
