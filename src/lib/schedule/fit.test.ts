import { describe, expect, it } from 'vitest'
import { acceptFit, undoFit, canUndoFit, undoRestoresPrevious, type FitProf, type FitGlobal } from './fit'
import type { FsrsFit } from '../fsrs'

const fit = (tag: number, scope: 'lang' | 'global'): FsrsFit => ({ w: [tag], at: '2026-12-0' + tag, n: 100 * tag, scope, mode: 'full' })

describe('aceitar e desfazer pesos (revisão P4 do #62)', () => {
  it('ajuste global guarda o global anterior e o desfazer o devolve', () => {
    const g1 = fit(1, 'global'), l1 = fit(2, 'lang'), g2 = fit(3, 'global')
    const p: FitProf = { fsrs: l1 }, g: FitGlobal = { fsrs: g1 }
    expect(acceptFit(p, g, g2)).toBe(true)
    expect(g.fsrs).toBe(g2); expect(p.fsrs).toBeUndefined()
    expect(canUndoFit(p, g)).toBe(true); expect(undoRestoresPrevious(p)).toBe(true)
    expect(undoFit(p, g)).toBe(true)
    expect(g.fsrs).toBe(g1); expect(p.fsrs).toBe(l1); expect(p.fsrsUndo).toBeUndefined()
  })
  it('primeiro ajuste global sem anterior: desfazer apaga o global', () => {
    const p: FitProf = {}, g: FitGlobal = {}
    acceptFit(p, g, fit(1, 'global'))
    expect(undoFit(p, g)).toBe(true)
    expect(g.fsrs).toBeUndefined()
  })
  it('ajuste do idioma não mexe no global', () => {
    const g0 = fit(1, 'global'), p: FitProf = {}, g: FitGlobal = { fsrs: g0 }
    expect(acceptFit(p, g, fit(2, 'lang'))).toBe(false)
    expect(undoFit(p, g)).toBe(false)
    expect(p.fsrs).toBeUndefined(); expect(g.fsrs).toBe(g0)
  })
  it('formato antigo (fsrsPrev) continua desfazível', () => {
    const old = fit(1, 'lang'), p: FitProf = { fsrs: fit(2, 'lang'), fsrsPrev: old }, g: FitGlobal = {}
    undoFit(p, g)
    expect(p.fsrs).toBe(old); expect(p.fsrsPrev).toBeUndefined()
  })
  it('sem registro: volta ao padrão, primeiro o do idioma, depois o global', () => {
    const p: FitProf = { fsrs: fit(1, 'lang') }, g: FitGlobal = { fsrs: fit(2, 'global') }
    expect(undoRestoresPrevious(p)).toBe(false)
    expect(undoFit(p, g)).toBe(false); expect(p.fsrs).toBeUndefined()
    expect(undoFit(p, g)).toBe(true); expect(g.fsrs).toBeUndefined()
    expect(canUndoFit(p, g)).toBe(false)
  })
  it('não desfaz um ajuste global mais novo aceito em outro idioma (Codex no #71)', () => {
    const g0 = fit(1, 'global'), gDe = fit(2, 'global'), gJa = fit(3, 'global')
    const de: FitProf = {}, ja: FitProf = {}, g: FitGlobal = { fsrs: g0 }
    acceptFit(de, g, gDe); acceptFit(ja, g, gJa)
    expect(undoFit(de, g)).toBe(false)
    expect(g.fsrs).toBe(gJa)
    expect(undoFit(ja, g)).toBe(true)
    expect(g.fsrs).toBe(gDe)
  })
})
