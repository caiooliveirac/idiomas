// Calibração e otimizador pessoal do FSRS-6 (W02), dentro do painel de agenda no Progresso.
import { useState } from 'react'
import { app, L, saveProf, saveGlobal, bump, useApp } from '../state'
import { readEvents } from '../lib/events'
import { FSRS6_W, checkW, type FsrsFit, type Metrics } from '../lib/fsrs'
import { optimize, evaluate, RECOMMENDED, type OptResult } from '../lib/schedule/optimize'
import { historiesFromEvents } from '../lib/schedule/history'
import { simulateLoad, combineSims, type SimResult } from '../lib/schedule/simulate'
import { loadSentences } from '../lib/analytics'
import { benchmark, type BenchRow } from '../lib/benchmark'
import { acceptFit, undoFit, canUndoFit, undoRestoresPrevious, type FitProf } from '../lib/schedule/fit'
import { weightsFor, applyAgenda } from '../lib/schedule/live'
import { LANGS } from '../lib/languages'

const f3 = (x: number | null | undefined) => (x == null || !Number.isFinite(x) ? '–' : x.toFixed(3).replace('.', ','))
const pct = (x: number) => Math.round(x * 100) + '%'

function MetricRow({ label, m }: { label: string; m: Metrics }) {
  return <tr className="border-b border-line"><td className="py-1.5 pr-3">{label}</td><td className="num text-right">{f3(m.logLoss)}</td><td className="num text-right">{f3(m.rmseBins)}</td><td className="num text-right">{f3(m.auc)}</td><td className="num text-right text-muted">{m.n}</td></tr>
}

export function Calibration({ code }: { code: string }) {
  useApp()
  const d = L(code), p = d.prof
  const [busy, setBusy] = useState(''), [res, setRes] = useState<OptResult & { scope: 'lang' | 'global' } | null>(null)
  const [info, setInfo] = useState<{ n: number; incomplete: number; cur: Metrics | null } | null>(null)
  const [sim, setSim] = useState<SimResult[] | null>(null)
  const [bench, setBench] = useState<BenchRow[] | null>(null)
  const fit = p.fsrs, fp = p as typeof p & FitProf
  const agentBad = p.fsrsParams?.w ? checkW(p.fsrsParams.w) : null
  const usingDefault = weightsFor(code).every((x, i) => Math.abs(x - FSRS6_W[i]) < 1e-9)

  async function measure() {
    setBusy('medindo'); await new Promise(r => setTimeout(r, 30))
    try {
      const h = historiesFromEvents(await readEvents(code, 'review'))
      setInfo({ n: h.reviews, incomplete: h.incomplete, cur: h.complete.length ? evaluate(h.complete, weightsFor(code)) : null })
    } finally { setBusy('') }
  }
  /** I-09: compara FSRS-6, os pesos em uso, FSRS-5, SM-2 e a média nas suas revisões (só leitura). */
  async function compare() {
    setBusy('comparando'); await new Promise(r => setTimeout(r, 30))
    try { const h = historiesFromEvents(await readEvents(code, 'review')); setBench(h.complete.length ? benchmark(h.complete, weightsFor(code)) : []) } finally { setBusy('') }
  }
  async function run() {
    setBusy('otimizando'); await new Promise(r => setTimeout(r, 30))
    try {
      let h = historiesFromEvents(await readEvents(code, 'review')), scope: 'lang' | 'global' = 'lang'
      // pesos por idioma pioram com poucos dados (srs-benchmark): abaixo do recomendado, junta todos os idiomas
      if (h.reviews < RECOMMENDED) {
        const all = await Promise.all(LANGS.filter(l => app.global.langs[l.code]?.status !== 'later').map(l => readEvents(l.code, 'review')))
        const g = historiesFromEvents(all.flat())
        if (g.reviews > h.reviews) { h = g; scope = 'global' }
      }
      const r = optimize(h.complete, weightsFor(code))
      setRes({ ...r, scope })
      setInfo({ n: h.reviews, incomplete: h.incomplete, cur: r.before })
    } finally { setBusy('') }
  }
  function accept() {
    if (!res?.accepted) return
    const f: FsrsFit = { w: res.w, at: new Date().toISOString(), n: res.reviews, scope: res.scope, mode: res.mode, before: res.holdout?.before ?? res.before, after: res.holdout?.after ?? res.after }
    if (acceptFit(fp, app.global, f)) saveGlobal()
    saveProf(code); setRes(null); applyAgenda(); bump()
  }
  function undo() { if (undoFit(fp, app.global)) saveGlobal(); saveProf(code); bump() }
  function simulate() {
    // cada idioma com os próprios pesos e a própria cota de novos (como o agendamento real); a carga soma
    const now = Date.now(), langs = Object.entries(app.data)
    setSim([0.85, 0.9, 0.95].map(r => combineSims(langs.length ? langs.map(([lc, x]) => simulateLoad(x.cards, r, { now, w: weightsFor(lc), newPerDay: x.prof.newPerDay || 0 })) : [simulateLoad([], r, { now })])))
  }

  return (
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="font-bold mb-1">Calibração do FSRS</h3>
      <p className="text-sm text-muted mb-3">
        {fit ? `Pesos personalizados deste idioma desde ${fit.at.slice(0, 10).split('-').reverse().join('/')} (${fit.n} revisões, ${fit.mode === 's0' ? 'só estabilidade inicial' : 'todos os pesos'}).`
          : app.global.fsrs ? `Pesos personalizados com todos os idiomas (${app.global.fsrs.n} revisões).`
          : usingDefault ? 'Usando os pesos padrão do FSRS-6.' : 'Usando pesos recebidos de um agente.'}
        {agentBad ? ` Pesos recebidos de um agente foram ignorados: ${agentBad}.` : ''}
        {' '}O otimizador ajusta os 21 pesos ao seu histórico e só troca se acertar melhor as suas revisões mais recentes.
      </p>
      <div className="flex flex-wrap gap-2">
        <button className="btn sm ghost" disabled={!!busy} onClick={measure}>{busy === 'medindo' ? 'Medindo…' : 'Medir calibração'}</button>
        <button className="btn sm" disabled={!!busy} onClick={run}>{busy === 'otimizando' ? 'Otimizando…' : 'Otimizar pesos'}</button>
        <button className="btn sm ghost" onClick={simulate}>Simular carga</button>
        <button className="btn sm ghost" disabled={!!busy} onClick={compare}>{busy === 'comparando' ? 'Comparando…' : 'Comparar algoritmos'}</button>
        {canUndoFit(fp, app.global) && <button className="btn sm ghost" onClick={undo}>{undoRestoresPrevious(fp) ? 'Voltar aos pesos anteriores' : 'Voltar ao padrão'}</button>}
      </div>
      <label className="flex items-center gap-2 text-sm mt-3"><input type="checkbox" checked={!!(p as any).encounterR} onChange={e => { (p as any).encounterR = e.target.checked; saveProf(code); bump() }} /> Experimental: contar palavras encontradas lendo e ouvindo como reforço na lembrança exibida (não muda o agendamento)</label>
      {info && <p className="text-sm mt-3">{info.n} revisões com histórico completo{info.incomplete ? ` · ${info.incomplete} cards antigos ficam de fora (sem histórico desde o começo)` : ''}.{info.n < RECOMMENDED ? ` Com menos de ${RECOMMENDED} revisões o ajuste é provisório.` : ''}</p>}
      {info?.cur && !res && <table className="text-sm mt-2 w-full max-w-[520px]"><thead><tr className="text-muted text-left"><th className="font-normal">Pesos atuais</th><th className="font-normal text-right">log loss</th><th className="font-normal text-right">RMSE bins</th><th className="font-normal text-right">AUC</th><th className="font-normal text-right">n</th></tr></thead><tbody><MetricRow label="todas as revisões" m={info.cur} /></tbody></table>}
      {res && <div className="mt-3">
        <p className="text-sm">{res.reason}{res.warn ? ' ' + res.warn : ''}{res.scope === 'global' ? ' Ajuste feito com todos os idiomas (poucos dados neste).' : ''}</p>
        <table className="text-sm mt-2 w-full max-w-[520px]"><thead><tr className="text-muted text-left"><th className="font-normal" /><th className="font-normal text-right">log loss ↓</th><th className="font-normal text-right">RMSE bins ↓</th><th className="font-normal text-right">AUC ↑</th><th className="font-normal text-right">n</th></tr></thead>
          <tbody>
            {res.holdout && <><MetricRow label="recentes · atuais" m={res.holdout.before} /><MetricRow label="recentes · novos" m={res.holdout.after} /></>}
            <MetricRow label="todas · atuais" m={res.before} /><MetricRow label="todas · novos" m={res.after} />
          </tbody></table>
        <p className="text-xs text-muted mt-1">"Recentes" são os últimos 20 % das revisões, que o treino não viu (hold-out). Log loss mede a surpresa média; RMSE bins, a calibração por grupos de intervalo e lapsos; AUC, se o modelo separa o que você lembra do que esquece.</p>
        <div className="flex gap-2 mt-2">{res.accepted && <button className="btn sm y" onClick={accept}>Usar pesos novos</button>}<button className="btn sm ghost" onClick={() => setRes(null)}>Descartar</button></div>
      </div>}
      {bench && <div className="mt-4">
        <p className="text-sm font-semibold mb-1">Algoritmos nas suas revisões</p>
        {bench.length && bench[0].m.n ? <>
          <table className="text-sm w-full max-w-[520px]"><thead><tr className="text-muted text-left"><th className="font-normal">Modelo</th><th className="font-normal text-right">log loss ↓</th><th className="font-normal text-right">RMSE bins ↓</th><th className="font-normal text-right">AUC ↑</th><th className="font-normal text-right">n</th></tr></thead>
            <tbody>{bench.map(b => <MetricRow key={b.id} label={b.name} m={b.m} />)}</tbody></table>
          <p className="text-xs text-muted mt-1">Mesmas revisões para todos, do melhor para o pior. Com menos de {RECOMMENDED} revisões a ordem ainda é ruído. A comparação não muda nada: trocar pesos continua sendo pelo otimizador, que testa nas revisões recentes.</p>
        </> : <p className="text-sm text-muted">Ainda não há revisões com intervalo de pelo menos um dia neste idioma.</p>}
      </div>}
      {sim && <div className="mt-4">
        <p className="text-sm font-semibold mb-1">Carga prevista (todos os idiomas, novos do dia incluídos)</p>
        <table className="text-sm w-full max-w-[520px]"><thead><tr className="text-muted text-left"><th className="font-normal">Retenção</th><th className="font-normal text-right">7 dias</th><th className="font-normal text-right">30 dias</th><th className="font-normal text-right">esquecimentos</th><th className="font-normal text-right">lembrança média</th></tr></thead>
          <tbody>{sim.map(s => <tr key={s.ret} className={'border-b border-line ' + (Math.abs(s.ret - p.retention) < 1e-9 ? 'font-semibold' : '')}><td className="py-1.5">{pct(s.ret)}</td><td className="num text-right">{Math.round(s.total7)}</td><td className="num text-right">{Math.round(s.total30)}</td><td className="num text-right">{Math.round(s.lapses)}</td><td className="num text-right">{pct(s.avgR)}</td></tr>)}</tbody></table>
        <ul className="text-sm mt-2 list-disc pl-5">{loadSentences(sim, p.retention).map(t => <li key={t}>{t}</li>)}</ul>
        <p className="text-xs text-muted mt-1">Simulação com o seu modelo atual (8 rodadas). A retenção padrão continua 90 % (D-33); a diferença de carga acima é o que se paga por lembrar mais.</p>
      </div>}
    </div>
  )
}
