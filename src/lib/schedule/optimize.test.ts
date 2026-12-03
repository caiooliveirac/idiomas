import { describe, expect, it } from 'vitest'
import { optimize, evaluate, auc, metricsOf, forgettingCurve, type History } from './optimize'
import { FSRS6_W, W_BOUNDS } from '../fsrs'
import { simulate, TRUTH } from './sim.testutil'

describe('métricas', () => {
  it('AUC: perfeito, invertido e empates', () => {
    expect(auc([0.1, 0.2, 0.8, 0.9], [0, 0, 1, 1])).toBe(1)
    expect(auc([0.9, 0.8, 0.2, 0.1], [0, 0, 1, 1])).toBe(0)
    expect(auc([0.5, 0.5], [0, 1])).toBe(0.5)
    expect(auc([0.5], [1])).toBeNull()
  })
  it('log loss à mão e RMSE(bins) zero quando a previsão bate com a média do bin', () => {
    const its = [{ y: 1, t: 3, nrev: 1, lapses: 0 }, { y: 0, t: 3, nrev: 1, lapses: 0 }]
    const m = metricsOf([0.5, 0.5], its)
    expect(m.logLoss).toBeCloseTo(Math.log(2), 10)
    expect(m.rmseBins).toBeCloseTo(0, 10)
    expect(metricsOf([0.9, 0.9], its).rmseBins).toBeCloseTo(0.4, 10)
  })
  it('pesos verdadeiros calibram melhor que os padrão', () => {
    const hs = simulate(TRUTH, 300)
    expect(evaluate(hs, TRUTH).logLoss).toBeLessThan(evaluate(hs, FSRS6_W).logLoss)
  })
  it('curva de esquecimento começa em 1 e passa por 0,9 em S', () => {
    const c = forgettingCurve(10, FSRS6_W, 10, 10)
    expect(c[0].r).toBe(1); expect(c[10].r).toBeCloseTo(0.9, 6)
  })
})

describe('otimizador', () => {
  it('poucos dados: devolve os pesos atuais com aviso', () => {
    const r = optimize(simulate(TRUTH, 1).map(h => h.slice(0, 3)))
    expect(r.accepted).toBe(false); expect(r.mode).toBe('default'); expect(r.warn).toBeTruthy()
    expect(r.w).toEqual([...FSRS6_W])
  })
  it('recupera parte do ganho dos pesos verdadeiros e passa no hold-out', () => {
    const hs = simulate(TRUTH, 400, 7)
    const t0 = performance.now()
    const r = optimize(hs, FSRS6_W)
    const ms = performance.now() - t0
    const def = evaluate(hs, FSRS6_W).logLoss, tru = evaluate(hs, TRUTH).logLoss
    expect(r.mode).toBe('full')
    expect(r.accepted).toBe(true)
    expect(r.holdout!.after.logLoss).toBeLessThan(r.holdout!.before.logLoss)
    // fecha pelo menos metade da distância entre padrão e verdade
    expect(r.after.logLoss).toBeLessThan(def - 0.5 * (def - tru))
    r.w.forEach((x, i) => { expect(x).toBeGreaterThanOrEqual(W_BOUNDS[i][0]); expect(x).toBeLessThanOrEqual(W_BOUNDS[i][1]) })
    expect(ms).toBeLessThan(20000)
    console.log(`otimizador: ${r.reviews} revisões, ${r.n} itens, ${Math.round(ms)} ms; log loss padrão ${def.toFixed(4)} → ${r.after.logLoss.toFixed(4)} (verdade ${tru.toFixed(4)})`)
  }, 60000)
  it('não aceita pesos piores: dados gerados com os pesos atuais', () => {
    const hs = simulate(FSRS6_W, 200, 3)
    const r = optimize(hs, FSRS6_W)
    if (r.accepted) expect(r.holdout!.after.logLoss).toBeLessThan(r.holdout!.before.logLoss)
    else expect(r.w).toEqual([...FSRS6_W])
  }, 60000)
  it('determinístico', () => {
    const hs = simulate(TRUTH, 120, 9)
    expect(optimize(hs, FSRS6_W, { epochs: 2 }).w).toEqual(optimize(hs, FSRS6_W, { epochs: 2 }).w)
  }, 60000)
})
