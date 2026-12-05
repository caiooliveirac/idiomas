// Contrato do save na mesma API usada pelo Diário; perfil alemão preexistente não muda.
import { describe, expect, it, vi } from 'vitest'
import * as db from '../../../store'
import { flushEvents, readEvents } from '../../../events'
import { xpFor } from '../../../game/economy'
import { LANG_COLS } from '../../../sync'
import { lembrar, lembranca } from '../../bonds'
import { loadAdventure, loadBonds, loadRun, questPath, saveAdventure, saveBonds } from '../../save'
import { start, step } from '../../quest'
import { WORLD_CATALOG, MEMORIA_MUNDO, storyOf } from '../../stories'
import { enumerarCaminhos } from './caminhos'
import { MISSOES } from './index'
import { registrarEvidenciaLocal, respostaIgual } from './evidencia'

describe('save das missões de Saint-Claire', () => {
  it('aceita escrita controlada com caixa, espaços e pontuação; não aceita tempo verbal ou acento errado', () => {
    expect(respostaIgual(' Se  tiendra. ', 'se tiendra')).toBe(true)
    expect(respostaIgual('reste inchangé', 'reste inchangé')).toBe(true)
    expect(respostaIgual('reste inchange', 'reste inchangé')).toBe(false)
    expect(respostaIgual('se tenait', 'se tiendra')).toBe(false)
  })
  it('conclui e retoma as cinco com Runs e eventos no francês, inventário global e memória da rota; nenhuma escrita alemã', async () => {
    const storage = new Map<string, string>()
    const writes: string[] = []
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => { storage.set(k, v); writes.push(k) },
      removeItem: (k: string) => storage.delete(k),
      get length() { return storage.size },
      key: (i: number) => [...storage.keys()][i] ?? null,
    })
    db.S.db = null; db.S.uid = null
    try {
      const alemao = storyOf('ms-entrega', 'A0')!.def
      const anterior = { ...start(alemao), flags: ['alemao-preservado'] }
      await db.setNow(questPath(alemao.id), anterior)
      await db.setNow('l-de', { level: 'B1', marcador: 'intacto' })
      await db.setNow('l-de/rpg/npc/memoria', { v: 1, npcs: {} })
      const deAntes = [...storage].filter(([k]) => k.startsWith('id:local/l-de'))
      writes.length = 0
      for (const [i, m] of MISSOES.filter(m => m.lingua === 'fr').entries()) {
        const s = storyOf(m.id, i % 2 ? 'B1' : 'A0')!
        const path = questPath(m.id)
        expect(path).toBe('l-fr/rpg/quests/' + m.id)
        expect(LANG_COLS).toContain('rpg/quests')
        const inicial = await loadAdventure(s.def)
        expect(inicial.nova).toBe(true)
        let { inv, run } = inicial
        const caminho = enumerarCaminhos(s.def, WORLD_CATALOG, inv, [{}]).find(c => c.nos.some(n => !!m.falhas[n]) && c.run.evidencias.some(e => e.tipo === 'assistida'))!
        expect(caminho).toBeDefined()
        for (const passo of caminho.passagens) {
          const r = step(s.def, WORLD_CATALOG, run, inv, passo)
          if (r.ok === false) throw new Error(r.motivo)
          if (r.evidencia) {
            const linha = s.lineFor(passo)!
            const evento = registrarEvidenciaLocal(m.id, r.evidencia, {
              tentativas: 1, unidades: linha.nivel.A0.ensina, formato: linha.respostaDigitada ? 'digitada' : 'escolha',
            })!
            expect(evento.lang).toBe('fr')
            expect(xpFor(evento)).toBe(0)
            expect(evento.modality).toBe(linha.respostaDigitada ? 'write' : 'read')
          }
          const edge = s.def.nos.flatMap(n => n.saidas).find(e => e.id === passo)!
          if (edge.lembra) {
            const w = lembrar(await loadBonds(), edge.lembra.npc, edge.lembra.fato)
            await saveBonds(w)
            expect(lembranca(await loadBonds(), edge.lembra.npc, MEMORIA_MUNDO[edge.lembra.npc])?.fato).toBe(edge.lembra.fato)
          }
          expect(await saveAdventure(s.def, r.inv, r.run)).toEqual(true)
          inv = r.inv; run = r.run
          expect(await loadRun(s.def)).toEqual(run)
        }
        expect(run.terminada).toBe(true)
        expect(await db.get(path)).toEqual(run)
        expect(await db.get('rpg/inv')).toEqual(inv)
      }
      const modelo = registrarEvidenciaLocal('ms-fr-radio', { edge: 'ms-fr-radio-affiche-ajuda', lingua: 'fr', modalidade: 'escrever', alvo: 'confirmar anúncio', tipo: 'assistida' }, { tentativas: 1, unidades: ['fr.A1.annonce'], formato: 'escolha' })!
      expect(modelo.modality).toBe('read')
      expect(modelo.meta?.tipo).toBe('assistida')
      expect(modelo.hints).toBe(1)
      expect(xpFor(modelo)).toBe(0)
      await flushEvents()
      await db.idle()
      expect((await readEvents('fr', 'roleplay_turn')).length).toBeGreaterThanOrEqual(6)
      expect(await readEvents('de', 'roleplay_turn')).toEqual([])
      expect(writes.some(p => p.startsWith('id:local/l-fr/events/'))).toBe(true)
      expect(writes.filter(p => p.startsWith('id:local/l-de'))).toEqual([])
      expect([...storage].filter(([k]) => k.startsWith('id:local/l-de'))).toEqual(deAntes)
      expect(await loadRun(alemao)).toEqual(anterior)
    } finally {
      await flushEvents()
      await db.idle()
      vi.unstubAllGlobals()
    }
  })
})
