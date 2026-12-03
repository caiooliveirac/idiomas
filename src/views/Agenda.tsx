// Painel de agenda do W02 (embutido no Progresso): plantões, dias leves, teto, previsão de carga e calibração do FSRS.
import { useState } from 'react'
import { app, useApp } from '../state'
import { dayNo, dayStart, dayOfDate } from '../lib/fsrs'
import { dayMode, weekday, type AgendaCfg, type Block } from '../lib/schedule/agenda'
import { agenda, setAgenda, loadAll, examDay } from '../lib/schedule/live'
import { Panel } from '../ui'
import { Calibration } from './Calibration'

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const EASY: [number, string][] = [[1, 'normal'], [0.5, 'leve'], [0, 'folga']]
const iso = (d: number) => { const t = new Date(dayStart(d)); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }
const br = (s: string) => s.split('-').reverse().slice(0, 2).join('/')

export function AgendaPanel({ code }: { code: string }) {
  useApp()
  const cfg = agenda()
  const [msg, setMsg] = useState('')
  const today = dayNo(Date.now())
  const [from, setFrom] = useState(iso(today + 1)), [to, setTo] = useState(iso(today + 1))
  const [mode, setMode] = useState<Block['mode']>('off'), [note, setNote] = useState('plantão')
  const save = (next: AgendaCfg) => { const n = setAgenda(next); setMsg(n ? `${n} revisões replanejadas.` : 'Agenda salva. Nenhuma revisão precisou mudar.') }
  const blocks = cfg.blocked.filter(b => (dayOfDate(b.to || b.from) ?? 0) >= today)

  // previsão de 28 dias (todos os idiomas) com plantões, dias leves e prova
  const load = loadAll(), N = 28
  const overdue = Object.values(app.data).reduce((n, d) => n + d.cards.filter(c => c.state === 'review' && c.due && dayNo(c.due) < today).length, 0)
  const days = Array.from({ length: N }, (_, i) => today + i)
  const vals = days.map((d, i) => (load.get(d) || 0) + (i === 0 ? overdue : 0))
  const mx = Math.max(cfg.cap || 0, ...vals, 1)
  const ex = examDay(code)

  return (
    <Panel title="Agenda de revisões" className="col-span-2 max-[800px]:col-span-1">
      <p className="text-sm text-muted mb-4">O FSRS-6 decide quanto tempo cada card aguenta; a agenda decide em que dia ele cai. Plantões e viagens ficam livres (as revisões são antecipadas para os dias anteriores), dias leves recebem menos, e com data de prova nada vence depois da véspera.</p>

      <div className="flex items-end gap-[3px] h-[120px] border-b border-line" aria-label="Revisões previstas nos próximos 28 dias">
        {days.map((d, i) => {
          const m = dayMode(cfg, d), v = vals[i]
          return (
            <div key={d} className="flex-1 flex flex-col justify-end items-center h-full" title={`${iso(d)}: ${v} revisões${m === 'off' ? ' · bloqueado' : m === 'light' ? ' · leve' : ''}${d === ex ? ' · prova' : ''}`}>
              <span className="block w-full rounded-t-[3px]" style={{ height: `${(v / mx) * 100}%`, minHeight: v ? 2 : 0, background: m === 'off' ? 'var(--red)' : d === ex ? 'var(--blue)' : m === 'light' || (cfg.easy[weekday(d)] ?? 1) < 1 ? 'var(--line2)' : 'var(--y)' }} />
            </div>
          )
        })}
      </div>
      <div className="flex justify-between text-xs text-muted mt-1 num"><span>hoje{overdue ? ` (+${overdue} atrasadas)` : ''}</span><span>{iso(today + N - 1).slice(5).split('-').reverse().join('/')}</span></div>
      {cfg.cap > 0 && <p className="text-xs text-muted mt-1">Teto: {cfg.cap} por dia, somando idiomas.</p>}

      <div className="grid grid-cols-2 max-[800px]:grid-cols-1 gap-6 mt-5">
        <div>
          <h3 className="font-bold mb-2">Plantões e viagens</h3>
          <div className="flex flex-wrap gap-2 items-end">
            <label className="field w-40">De<input className="input" type="date" value={from} onChange={e => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value) }} /></label>
            <label className="field w-40">Até<input className="input" type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></label>
            <label className="field w-36">Tipo<select className="input" value={mode} onChange={e => setMode(e.target.value as Block['mode'])}><option value="off">sem revisão</option><option value="light">dia leve</option></select></label>
            <label className="field flex-[1_1_8em]">Nota<input className="input" value={note} onChange={e => setNote(e.target.value)} /></label>
            <button className="btn sm" disabled={!from || dayOfDate(from)! < today} onClick={() => save({ ...cfg, blocked: [...cfg.blocked.filter(b => (dayOfDate(b.to || b.from) ?? 0) >= today), { from, to: to || from, mode, note: note.trim() || undefined }] })}>Adicionar</button>
          </div>
          <div className="mt-3 flex flex-col">
            {blocks.map((b, i) => (
              <div key={i} className="flex justify-between items-center gap-2 py-1.5 border-b border-line text-sm">
                <span><b className="num">{br(b.from)}{b.to && b.to !== b.from ? '–' + br(b.to) : ''}</b> · {b.mode === 'off' ? 'sem revisão' : 'leve'}{b.note ? ' · ' + b.note : ''}</span>
                <button className="btn sm ghost" onClick={() => save({ ...cfg, blocked: cfg.blocked.filter(x => x !== b) })}>×</button>
              </div>))}
            {!blocks.length && <p className="text-sm text-muted">Nenhum bloqueio marcado.</p>}
          </div>
        </div>
        <div>
          <h3 className="font-bold mb-2">Semana e limites</h3>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {WD.map((w, i) => (
              <button key={w} className={'rounded-[6px] border py-2 ' + (cfg.easy[i] >= 1 ? 'border-line2' : cfg.easy[i] > 0 ? 'border-line2 bg-c0' : 'border-red text-red')}
                onClick={() => { const e = [...cfg.easy]; const k = EASY.findIndex(([v]) => v === e[i]); e[i] = EASY[(k + 1) % 3][0]; save({ ...cfg, easy: e }) }}>
                <b className="block">{w}</b>{EASY.find(([v]) => v === cfg.easy[i])?.[1] || 'normal'}
              </button>))}
          </div>
          <p className="text-xs text-muted mt-1">Toque para alternar: normal, leve (metade) ou folga (só se não houver outro dia).</p>
          <div className="flex flex-wrap gap-3 items-end mt-3">
            <label className="field w-36">Teto diário<input className="input" type="number" min={0} max={999} value={cfg.cap} onChange={e => save({ ...cfg, cap: Math.max(0, Math.min(999, +e.target.value || 0)) })} /></label>
            <label className="field w-36">Intervalo máx.<select className="input" value={cfg.maxIvl} onChange={e => save({ ...cfg, maxIvl: +e.target.value })}>{[[36500, 'sem limite'], [365 * 3, '3 anos'], [365, '1 ano'], [180, '6 meses']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          </div>
          <p className="text-xs text-muted mt-2">Com teto, dias cheios param de receber revisões e os cards novos do dia esperam. 0 = sem teto.</p>
        </div>
      </div>
      {msg && <p className="text-sm mt-3" role="status">{msg}</p>}
      <Calibration code={code} />
    </Panel>
  )
}
