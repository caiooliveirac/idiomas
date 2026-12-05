import { describe, expect, it } from 'vitest'
import { cleanBondWorld, emptyWorld, lembrar, tick } from '../bonds'
import { emptyCasa, expor, reconciliar } from '../casa'
import { emptyInventory, type Inventory } from '../items'
import { revelaAlvo } from '../revisao/avaliar'
import type { Origin, Provenance } from '../provenance'
import { nodeOf, start, step, type Run } from '../quest'
import { cleanRun } from '../save'
import { WORLD_CATALOG } from '../stories'
import {
  ESTRELA_ID, FOTO_ID, LANTERNA_BILHETE, LANTERNA_CAP1, LANTERNA_CAP2, LANTERNA_CENAS, LANTERNA_ID,
  LANTERNA_REENCONTROS, lanternaQuest2,
} from './lanterna'
import { bilheteDaLanterna, cenaDaVolta, memoriaDaSegundaCadeira, origemDaLanterna, temBilheteDaLanterna, visitaDaLanterna } from './lanternaVida'

const data = '2026-12-05'
const hoje = '2027-01-06'
const o: Origin = { quando: data, lugar: 'Uhrenwerkstatt Sommer', regiao: 'de-altstadt', quest: LANTERNA_CAP1, titulo: 'O vidro vermelho', com: 'frau-sommer' }
const original: Inventory = { ...emptyInventory(), items: { [LANTERNA_ID]: 1 } }
const foto: Inventory = { ...emptyInventory(), items: { [FOTO_ID]: 1 }, ops: ['quest:lanterna-1@1:destino-lanterna'] }
const prov1: Provenance = { [LANTERNA_ID]: o }
const prov2: Provenance = { ...prov1, [FOTO_ID]: o }
const semResposta = (text: string) => {
  const m = LANTERNA_REENCONTROS[0]
  expect(revelaAlvo(text, m.aceita, m.lingua)).toBe(false)
}

describe('Os ecos da lanterna (#368)', () => {
  it('evoca a escolha e a data observada, em vez de exigir que o jogador a conte de novo', () => {
    const w = tick(emptyWorld(), data)
    const casa = cleanBondWorld(JSON.parse(JSON.stringify(lembrar(w, 'frau-sommer', 'lanterna-em-casa', data))))
    const oficina = cleanBondWorld(JSON.parse(JSON.stringify(lembrar(w, 'frau-sommer', 'lanterna-na-oficina', data))))
    for (const level of ['A0', 'B1'] as const) {
      const a = cenaDaVolta(level, original, prov1, casa, hoje)
      expect(a.fala).toContain('Vor 32 Tagen haben Sie die Laterne mit nach Hause genommen.')
      expect(a.fala).toContain('Foto')
      expect(a.glosa).toContain('Há 32 dias você levou')
      const b = cenaDaVolta(level, foto, prov2, oficina, hoje)
      expect(b.fala).toContain('Vor 32 Tagen haben Sie mir die Laterne hiergelassen.')
      expect(b.fala).toContain('Nachbarin')
      expect(b.fala).toContain('Ihr Foto?')
      semResposta(a.fala + a.glosa + b.fala + b.glosa)
      semResposta(LANTERNA_CENAS.pergunta[level].fala + LANTERNA_CENAS.pista[level].fala)
    }
    expect(casa.bonds['frau-sommer'].memoria.at(-1)?.quando).toBe(data)
    // Outras entradas no mundo não reescrevem a data daquele gesto.
    expect(cenaDaVolta('B1', original, prov1, tick(casa, hoje), hoje).fala).toContain('Vor 32 Tagen')
  })

  it('não inventa data ou posse nos saves legados, nem alega ausência de todas as outras histórias', () => {
    const w = lembrar(tick(emptyWorld(), data), 'frau-sommer', 'lanterna-em-casa')
    expect(cenaDaVolta('A0', original, prov1, w, hoje).fala).toContain('Damals')
    expect(cenaDaVolta('B1', original, prov1, w, hoje).fala).not.toContain('32 Tagen')
    const semFoto = cenaDaVolta('B1', { ...foto, items: {} }, prov2, null, hoje)
    expect(semFoto.fala).toContain('hiergelassen')
    expect(semFoto.fala).not.toContain('Ihr Foto?') // vendeu/descartou a foto; a escolha permanece
    expect(cenaDaVolta('A0', emptyInventory(), {}, null, hoje)).toEqual(LANTERNA_CENAS.reencontro.A0)
    const futuro = lembrar(tick(emptyWorld(), hoje), 'frau-sommer', 'lanterna-em-casa', hoje)
    expect(cenaDaVolta('A0', original, prov1, futuro, data).fala).toContain('Damals')
  })

  it('a procedência narra o gesto sem antecipar o segredo nem inventar quem entregou', () => {
    expect(origemDaLanterna(LANTERNA_ID, o)).toContain('Frau Sommer colocou')
    expect(origemDaLanterna(LANTERNA_ID, { ...o, com: undefined })).toContain('separou')
    expect(origemDaLanterna(LANTERNA_ID, o)).not.toContain('Emil')
    expect(origemDaLanterna(FOTO_ID, o)).toContain('Dr. Lenz')
    expect(origemDaLanterna(ESTRELA_ID, { ...o, quest: LANTERNA_CAP2, com: 'toni-wehrle' })).toContain('Weihnachtsmarkt')
    expect(origemDaLanterna(LANTERNA_ID, undefined)).toBeUndefined()
    expect(origemDaLanterna(FOTO_ID, { ...o, quest: 'outra' })).toBeUndefined()
  })

  it.each(['lanterna-abrir-carta', 'lanterna-abrir-carta-juntos'])('o bilhete sobrevive ao reload e à opção de não ficar para o chá: %s', edge => {
    const def = lanternaQuest2()
    const antes: Run = { ...start(def), no: edge.endsWith('-juntos') ? 'anotacao' : 'lembrou' }
    expect(temBilheteDaLanterna(antes)).toBe(false)
    const r = step(def, WORLD_CATALOG, antes, emptyInventory(), edge)
    expect(r.ok).toBe(true)
    if (r.ok === false) throw Error(r.motivo)
    expect(r.run.flags).toContain(LANTERNA_BILHETE)
    expect(r.evidencia).toBeNull()
    expect(r.inv).toEqual(emptyInventory())
    expect(nodeOf(def, antes.no).saidas.find(e => e.id === edge)?.lembra?.fato).toBe('lanterna-segunda-cadeira')
    const fim = step(def, WORLD_CATALOG, r.run, r.inv, 'lanterna-ir-para-casa')
    expect(fim.ok).toBe(true)
    if (fim.ok === false) throw Error(fim.motivo)
    expect(fim.run.terminada).toBe(true)
    expect(temBilheteDaLanterna(cleanRun(def, JSON.parse(JSON.stringify(fim.run))))).toBe(true)
    expect(fim.evidencia).toBeNull()
    expect(fim.inv).toEqual(emptyInventory())
    expect(temBilheteDaLanterna({ ...fim.run, flags: [] })).toBe(true) // save anterior à flag
    semResposta(bilheteDaLanterna('A0').de + bilheteDaLanterna('B1').de)
  })

  it('o comentário de visita segue o que realmente está exposto, nunca vira exercício de procedência', () => {
    const a = expor(emptyCasa(), original, WORLD_CATALOG, 'regal', LANTERNA_ID)
    expect(a.ok).toBe(true)
    const b = expor(emptyCasa(), foto, WORLD_CATALOG, 'regal', FOTO_ID)
    expect(b.ok).toBe(true)
    expect(visitaDaLanterna(a.st, prov1, 'frau-sommer', 'A0')?.fala.de).toContain('rote Laterne')
    expect(visitaDaLanterna(b.st, prov2, 'frau-sommer', 'B1')?.fala.de).toContain('Foto wirklich aufgestellt')
    expect(visitaDaLanterna(emptyCasa(), prov1, 'frau-sommer', 'A0')).toBeUndefined()
    expect(visitaDaLanterna(reconciliar(b.st, emptyInventory()), prov2, 'frau-sommer', 'B1')).toBeUndefined()
    expect(visitaDaLanterna(b.st, {}, 'frau-sommer', 'A0')).toBeUndefined()
    expect(visitaDaLanterna(a.st, prov1, 'toni-wehrle', 'B1')).toBeUndefined()
    const estrela = expor(a.st, { ...original, items: { ...original.items, [ESTRELA_ID]: 1 } }, WORLD_CATALOG, 'regal', ESTRELA_ID)
    expect(estrela.ok).toBe(true)
    expect(visitaDaLanterna(estrela.st, { ...prov1, [ESTRELA_ID]: { ...o, quest: LANTERNA_CAP2, evento: 'weihnachtsmarkt', com: 'toni-wehrle' } }, 'toni-wehrle', 'B1')?.item).toBe(ESTRELA_ID)
    expect(memoriaDaSegundaCadeira(original, prov1, emptyWorld(), 'A0').de).toContain('mitgenommen')
    expect(memoriaDaSegundaCadeira(foto, prov2, emptyWorld(), 'B1').de).toContain('hiergelassen')
  })

  it('a despedida do mercado fica com Toni em vez de teletransportar a conversa para Sommer', () => {
    const q = lanternaQuest2()
    const r = { ...start(q), no: 'mercado' }
    for (const edge of ['lanterna-aceitar-estrela', 'lanterna-mercado-voltar']) {
      const fim = step(q, WORLD_CATALOG, r, emptyInventory(), edge, { eventos: ['weihnachtsmarkt'] })
      expect(fim.ok).toBe(true)
      if (fim.ok) {
        expect(fim.run.no).toBe('fim_mercado')
        expect(fim.run.terminada).toBe(true)
        expect(nodeOf(q, fim.run.no).lugar).toContain('Rathausplatz')
      }
    }
    expect(LANTERNA_CENAS.fim_mercado.B1.npc).toBe('toni-wehrle')
  })
})
