import { describe, expect, it } from 'vitest'
import { LUGARES, rotinaDe } from '../../rpg/routines'
import { emptyInventory, type Inventory } from '../../rpg/items'
import { opIdOf, start, step, type Run } from '../../rpg/quest'
import { BONDS, WORLD_CATALOG, WORLD_NPCS, storyOf } from '../../rpg/stories'
import { RE_FATO as F, RE_ITEM as I, ESQUECIDO_BOND, ESQUECIDO_ID, ESQUECIDO_POSTAL_ID } from '../../rpg/packs/relogio-esquecido'
import { worldNow } from '../../rpg/calendar'
import { regionPlants } from '../regionCatalog'
import { RELOGIO_ESQUECIDO_PALCO as P, RELOGIO_LOCAIS as L } from './relogio-esquecido'
import type { StageCondition, StageText } from './types'

const scenes = [...P.cenas, P.coda]
const story = (id: string) => storyOf(id, 'A0')!
const quest = story(P.quest).def
const edges = (id: string) => story(id).def.nos.flatMap(n => n.saidas)
const ops = new Set(scenes.flatMap(s => edges(s.quest).filter(e => e.tomar || e.dar).map(e => opIdOf(story(s.quest).def, e))))

const textOk = (x: StageText) => {
  expect(['de', 'fr']).toContain(x.lingua)
  expect(x.texto.trim().length).toBeGreaterThan(0)
  expect(x.glosa.trim().length).toBeGreaterThan(0)
}
function condOk(x: StageCondition) {
  if (x.quest) {
    const def = story(x.quest).def
    const flags = new Set(def.nos.flatMap(n => n.saidas.flatMap(e => e.marca || [])))
    for (const f of [...(x.flags || []), ...(x.semFlags || [])]) expect(flags.has(f), f).toBe(true)
  } else expect([...(x.flags || []), ...(x.semFlags || [])]).toEqual([])
  for (const op of x.ops || []) expect(ops.has(op), op).toBe(true)
  if (x.capituloFeitoHa) {
    const b = BONDS.find(b => b.id === x.capituloFeitoHa!.bond)!
    expect(b.capitulos.some(c => c.id === x.capituloFeitoHa!.capitulo)).toBe(true)
    expect(b.capitulos.find(c => c.quest === ESQUECIDO_POSTAL_ID)?.depoisDe).toBe(x.capituloFeitoHa.dias)
  }
}

function finish(branch: 'familia' | 'vitrine'): { run: Run; inv: Inventory } {
  let run = start(quest), inv = emptyInventory()
  for (const id of ['re-canhoto', 're-campainha', 're-copia', 're-trem', 're-index', 're-lettre-balcao', 're-carta', 're-escolha-' + branch, 're-retour', 're-caixa-' + branch]) {
    const r = step(quest, WORLD_CATALOG, run, inv, id)
    if (r.ok === false) throw new Error(id + ': ' + r.motivo)
    ;({ run, inv } = r)
  }
  return { run, inv }
}
// Espelha apenas a seleção declarativa para provar a coerência do contrato; o adaptador real é t4/t5.
function applies(c: StageCondition, run: Run, inv: Inventory): boolean {
  if (c.quest && c.quest !== run.quest) return false
  return (c.terminada === undefined || c.terminada === run.terminada)
    && (c.flags || []).every(f => run.flags.includes(f))
    && !(c.semFlags || []).some(f => run.flags.includes(f))
    && (c.ops || []).every(o => inv.ops.includes(o))
    && !c.capituloFeitoHa
}

describe('roteiro de palco de #333 — contrato t4/t5', () => {
  it('sete cenas principais, todos os nós e todas as arestas (inclusive assistidas) no lugar certo', () => {
    expect(P.cenas.length).toBe(7)
    expect(P.coda.quest).toBe(ESQUECIDO_POSTAL_ID)
    for (const id of [ESQUECIDO_ID, ESQUECIDO_POSTAL_ID]) {
      const s = story(id)
      const ss = scenes.filter(x => x.quest === id)
      const momentos = ss.flatMap(x => x.momentos)
      expect(momentos.map(b => b.no).sort()).toEqual(s.def.nos.map(n => n.id).sort())
      for (const b of momentos) {
        const n = s.def.nos.find(n => n.id === b.no)!
        expect(P.locais[b.local].regiao).toBe(n.regiao)
        expect(b.interacoes.flatMap(i => i.arestas).sort()).toEqual(n.saidas.map(e => e.id).sort())
        for (const i of b.interacoes) {
          expect(P.locais[i.local].regiao).toBe(n.regiao)
          expect(i.alvo.trim()).not.toBe('')
          for (const eId of i.arestas) {
            const e = n.saidas.find(e => e.id === eId)!
            if (e.desafio) {
              expect(i.fala).toBe(s.lineFor(eId)?.id)
              expect(s.lineFor(eId)?.lingua).toBe(e.desafio.lingua)
              if (e.npc) expect(i.porRotina).toBe(e.npc)
            } else {
              expect(i.texto, eId).toBeDefined()
            }
          }
          if (i.texto) textOk(i.texto)
          if (i.resposta) textOk(i.resposta)
          if (i.retomada) {
            expect(ops.has(i.retomada.op)).toBe(true)
            expect(i.retomada.alvo).not.toBe(i.alvo)
            textOk(i.retomada.texto)
          }
        }
      }
    }
  })

  it('referências a regiões, lugares, lotes franceses existentes e NPCs com rotina; novas âncoras explícitas', () => {
    for (const [key, local] of Object.entries(P.locais)) {
      expect(LUGARES[local.lugar], key).toBeDefined()
      const region = regionPlants.find(r => r.id === local.regiao)!
      expect(region, key).toBeDefined()
      const a = local.ancora
      if (local.planta === 'existente' || (local.regiao === 'fr-saint-claire' && a.tipo === 'lote')) {
        if (a.tipo === 'area') expect(a.id).toBe('muensterplatz')
        else {
          const itens = a.tipo === 'lote' ? region.lots : region.props
          expect(itens.some(x => x.id === a.id), key).toBe(true)
        }
      }
      if (local.interior && local.planta === 'existente') expect(regionPlants.some(r => r.id === `${local.regiao}/${local.interior}`), key).toBe(true)
    }
    for (const s of scenes) for (const p of s.presencas) {
      expect(WORLD_NPCS[p.npc]).toBeDefined()
      expect(rotinaDe(p.npc)?.trabalho).toBe(P.locais[p.localTrabalho].lugar)
      expect(p.resolve).toBe('ondeEsta')
    }
    expect(L['brandt-leseraum'].interior).toBe(P.portas[0].interiorDestino)
    expect(L.haltestelle.lugar).toBe('haltestelle')
  })

  it('porta e viagem referem as condições e transições do próprio grafo, não um calendário paralelo', () => {
    const door = P.portas[0]
    const from = edges(P.quest)
    for (const id of door.arestasEntrada) expect(door.algumEvento).toContain(from.find(e => e.id === id)?.evento)
    expect(door.saidaSempreLivre).toBe(true)
    expect(from.find(e => e.id === 're-livro')?.evento).toBeUndefined()
    for (const id of door.alternativas) expect(from.find(e => e.id === id)?.evento).toBeUndefined()
    // Abertura só pelas horas reais do calendário. Reprise de dia não abre uma porta física de noite.
    expect(door.algumEvento.some(e => worldNow(new Date(2026, 11, 5, 12)).includes(e))).toBe(true)
    expect(door.algumEvento.some(e => worldNow(new Date(2026, 11, 5, 22), ['weihnachtsmarkt']).includes(e))).toBe(false)
    textOk(door.aberta); textOk(door.fechada)
    expect(P.viagens.flatMap(v => v.arestas).sort()).toEqual(from.filter(e => e.viagem).map(e => e.id).sort())
    for (const v of P.viagens) {
      for (const id of v.arestas) {
        const e = from.find(e => e.id === id)!
        expect(e.viagem).toEqual({ de: P.locais[v.de].regiao, para: P.locais[v.para].regiao })
      }
      expect(v.chegada.lingua).toBe(P.locais[v.para].regiao.slice(0, 2))
      expect(v.embarque.lingua).toBe(P.locais[v.de].regiao.slice(0, 2))
      for (const t of [v.painel, v.embarque, v.aBordo, v.chegada]) textOk(t)
    }
  })

  it('as resoluções da quest ativam exatamente uma vitrine e as saudações correspondentes; não há segundo relógio', () => {
    for (const branch of ['familia', 'vitrine'] as const) {
      const { run, inv } = finish(branch)
      const changes = P.mudancas.filter(m => applies(m.quando, run, inv))
      expect(changes.filter(m => m.alvo === 'vitrine-sommer').map(m => m.id)).toEqual([branch === 'familia' ? 're-vitrine-hanna' : 're-vitrine-relogio'])
      expect(changes.filter(m => m.alvo === 'lucie').map(m => m.id)).toEqual(['re-lucie-' + branch])
      expect(changes.filter(m => m.alvo === 'frau-sommer').map(m => m.id)).toEqual(['re-saudar-sommer-' + branch])
      expect(changes.some(m => m.alvo === 'relogio-perto-petrin')).toBe(branch === 'familia')
      expect(changes.some(m => m.id === 're-relogio-sai-gaveta')).toBe(true)
      expect(changes.some(m => m.id === 're-banco-vazio')).toBe(true)
      expect(run.flags).toContain(F.reencontro)
      expect(inv.items[I.relogio]).toBeUndefined()
      const revisit = P.revisitas.filter(v => applies(v.quando, run, inv))
      expect(new Set(revisit.map(v => v.local)).size).toBeGreaterThanOrEqual(2)
    }
  })

  it('mudanças e referências de cena são serializáveis e válidas; pelo menos seis detalhes de rua sem recompensa', () => {
    expect(JSON.parse(JSON.stringify(P))).toBeDefined()
    expect(P.vida.length).toBeGreaterThanOrEqual(6)
    expect(P.vida.length).toBeLessThanOrEqual(10)
    expect(new Set([...P.textos, ...P.vida, ...P.mudancas, ...P.revisitas].map(x => x.id)).size).toBe(P.textos.length + P.vida.length + P.mudancas.length + P.revisitas.length)
    for (const a of [...P.textos, ...P.vida]) {
      expect(P.locais[a.local]).toBeDefined()
      expect(a.textos.length).toBeGreaterThan(0)
      for (const t of a.textos) textOk(t)
      if (a.quando) condOk(a.quando)
      for (const who of a.pessoas || []) expect(rotinaDe(who)).toBeDefined()
    }
    for (const m of P.mudancas) {
      expect(P.locais[m.local]).toBeDefined()
      condOk(m.quando)
      if (m.efeito.tipo === 'saudacao') textOk(m.efeito.fala)
      if (m.efeito.tipo === 'prop' && m.efeito.legenda) textOk(m.efeito.legenda)
    }
    for (const v of P.revisitas) {
      condOk(v.quando)
      expect(P.locais[v.local]).toBeDefined()
      if (v.quest) expect(ESQUECIDO_BOND.capitulos.some(c => c.quest === v.quest)).toBe(true)
      textOk(v.fala)
    }
  })
})
