// Reencontros de revisão em dado (formato revisao/1): portão de forma e prova de que a migração não mudou nada.
import { describe, expect, it } from 'vitest'
import { REVISAO, validarRevisao, type DadosRevisao } from './dados'
import { PERFIS } from './perfis'
import { revelaAlvo } from './avaliar'
import { WORLD_NPCS } from '../stories'
import { LUGARES, rotinaDe } from '../routines'
import antigo from './fixtures/revisao-de-ts.json'
import { encontrosPara } from './adaptador'
import { emptyWorld } from '../bonds'
import { DAY, type Card } from '../../fsrs'

const mundo = { npcs: WORLD_NPCS, temRotina: (n: string) => !!rotinaDe(n), lugares: LUGARES, revela: (s: string, lema: string) => revelaAlvo(s, [lema], 'de') }

describe('reencontros de revisão em dado', () => {
  it.each(Object.values(REVISAO).map(d => [d.lingua, d] as const))('%s: forma sem erros', (_, d) => {
    expect(validarRevisao(d, { ...mundo, revela: (s, lema) => revelaAlvo(s, [lema], d.lingua) })).toEqual([])
  })

  it('alemão em dado é idêntico às tabelas que estavam em código (modelos, dicas, grupos, perfis, agendas)', () => {
    const de = REVISAO.de
    for (const [k, m] of Object.entries(antigo.MODELOS)) {
      const n = de.modelos[k as keyof typeof de.modelos]
      expect({ A0: { de: n.A0.fala, pt: n.A0.pt }, B1: { de: n.B1.fala, pt: n.B1.pt }, acao: n.acao }, k).toEqual(m)
    }
    expect(Object.keys(de.modelos).sort()).toEqual(Object.keys(antigo.MODELOS).sort())
    // Acrescentados depois da migração (vocabulário da Madrugada na padaria); o resto é idêntico.
    const NOVAS = ['salz', 'lauge', 'handschuh', 'schuerze', 'rezept', 'waage']
    expect(Object.fromEntries(Object.entries(de.dicas).filter(([k]) => !NOVAS.includes(k)))).toEqual(antigo.DICAS)
    expect(Object.keys(de.dicas).filter(k => !(k in antigo.DICAS))).toEqual(NOVAS)
    expect(de.grupos).toEqual(antigo.GRUPOS)
    const RAIZES_NOVAS: Record<string, string[]> = { 'frau-hug': ['lauge', 'schürze', 'rezept', 'salz'] }
    expect(PERFIS.de!.map(p => ({ ...p, raizes: p.raizes.filter(r => !RAIZES_NOVAS[p.npc]?.includes(r)) }))).toEqual(antigo.perfis)
    const ag = Object.fromEntries(Object.entries(de.agendas).map(([k, a]) => [k, { ...a, lugar: typeof a.lugar === 'string' ? LUGARES[a.lugar] : a.lugar }]))
    expect(ag).toEqual(antigo.FALTANTES)
  })

  const base = () => structuredClone(REVISAO.de) as DadosRevisao
  const casos: [string, (d: DadosRevisao) => void, RegExp][] = [
    ['dica que entrega a resposta', d => { d.dicas.brot.A0 = 'Das Brot ist frisch.' }, /dica brot: "A0" entrega/],
    ['modelo faltando', d => { delete (d.modelos as any).escuta }, /modelo escuta ausente/],
    ['NPC fora do elenco', d => { d.perfis[0] = { ...d.perfis[0], npc: 'ninguem' } }, /perfil ninguem: NPC fora do elenco/],
    ['perfil sem rotina nem agenda', d => { delete d.agendas['frau-hug'] }, /frau-hug: sem rotina/],
    ['modalidade inventada', d => { (d.perfis[0] as any).modalidades = ['cantar'] }, /modalidades fora/],
    ['agenda em dia 7', d => { d.agendas['frau-hug'].dias = [7] }, /dias de 0/],
    ['grupo curto', d => { d.grupos.push(['a', 'b']) }, /3\+ palavras/],
  ]
  it.each(casos)('reprova: %s', (_, estragar, msg) => {
    const d = base()
    estragar(d)
    expect(validarRevisao(d, mundo).join('\n')).toMatch(msg)
  })

  // Vocabulário da Madrugada na padaria: o card vencido vira um pedido da Frau Hug na Münsterplatz,
  // com a pista de sentido do arquivo e sem o lema em nenhum texto mostrado antes da resposta.
  const NOW = new Date(2026, 11, 5, 11).getTime() // sábado de manhã, Münstermarkt aberto
  const card = (lemma: string, pt: string): Card => ({ id: `c-${lemma}`, lemma, word: lemma, front: `Ich kenne **${lemma}**.`, pt, domain: 'cotidiano', source: 'leitura',
    created: NOW - 10 * DAY, state: 'review', last: NOW - 5 * DAY, due: NOW - DAY, S: 5, D: 4, reps: 3, v: 6 })
  it.each([['die Lauge', 'solução de soda'], ['die Schürze', 'avental'], ['das Rezept', 'receita'], ['das Salz', 'sal']])('%s vira reencontro com a Frau Hug, sem vazar o termo', (lemma, pt) => {
    const e = encontrosPara('de', [card(lemma, pt)], NOW, { nivel: 'B1', bonds: emptyWorld() })[0]
    expect(e?.npc).toBe('frau-hug')
    expect(e.lugarId).toBe('muensterplatz')
    const alvo = lemma.split(' ')[1].toLowerCase().replace('ü', 'ue')
    expect(e.cena.fala).toContain(REVISAO.de.dicas[alvo].B1)
    for (const t of [e.cena.fala, e.cena.motivo, e.cena.pedido, e.cena.pistas[0]]) expect(revelaAlvo(t, e.cena.formas, 'de'), t).toBe(false)
  })
})
