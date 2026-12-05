import { app, shieldDays, go, setLang, queueFor, focusLangs, maintainLangs, day, L, saveProf, bump, type Day } from '../state'
import { plan, GOAL_PT, type DirectorInput, type Goal, type PlanItem } from '../lib/director'
import { detect, briefs } from '../lib/mastery/misconceptions'
import { grammarGraph, byPrereq } from '../lib/mastery/prereq'
import { uncertain } from '../lib/mastery'
import { useMastery, cardsForNeighbors } from './Mastery'
import { isNew } from '../lib/fsrs'
import { byCode, isBeginner } from '../lib/languages'
import { dkey, today } from '../lib/text'
import { Stat } from '../ui'
import { weekNow } from './Campaign'
import { QuestStat } from './CampaignDepth'
import { SHIELD_MIN } from '../lib/game/week'
import { THEMES } from '../lib/prompts'
import { reactivationDue, clashes, langName } from '../lib/polyglot'
import { coverVars } from '../lib/covers'
import { inputSec, totalH, markOf, goalMin } from '../lib/input'
import { LabDue } from './Lab'
import { TokenNotice } from './SyncPanel'

const TAG: Record<NonNullable<PlanItem['tag']>, string> = { prioridade: 'prioridade', 'reforço': 'reforço', sondagem: 'sondagem', leve: 'leve' }
const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const MO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
// rotação semanal (índice = getDay)
export const ROT = [
  { t: 'serie', o: 'livre', l: 'viagem' }, { t: 'serie', o: 'escrever', l: 'ia' }, { t: 'medicina', o: 'falar', l: 'medicina' }, { t: 'viagem', o: 'escrever', l: 'viagem' },
  { t: 'ia', o: 'falar', l: 'ia' }, { t: 'prova', o: 'escrever', l: 'startup' }, { t: 'serie', o: 'falar', l: 'noticias' },
]

const score = (x?: Day) => !x ? 0 : (x.reviews || 0) / 15 + (x.readings || 0) + (x.outputs || 0) + (x.listened ? 1 : 0) + (x.newCards || 0) / 10 + inputSec(x) / 900

function Heat() {
  const weeks = 20, end = new Date(); end.setHours(0, 0, 0, 0)
  const start = new Date(end); start.setDate(end.getDate() - (end.getDay() + 6) % 7 - (weeks - 1) * 7)
  const cells = Array.from({ length: weeks * 7 }, (_, i) => {
    const x = new Date(start); x.setDate(start.getDate() + i); const k = dkey(x)
    const s = Object.values(app.data).reduce((a, d) => a + score(d.days[k]), 0)
    return { k, fut: x > end, l: s >= 3 ? 'l3' : s >= 1.5 ? 'l2' : s > 0 ? 'l1' : '' }
  })
  return (
    <div>
      <div className="heat" aria-label="Dias de estudo nas últimas 20 semanas">{cells.map(c => <i key={c.k} title={c.k} className={c.l + (c.k === today() ? ' now' : '')} style={c.fut ? { opacity: 0 } : undefined} />)}</div>
      <div className="flex justify-between text-[12px] text-muted mt-2"><span>há 20 semanas</span><span>hoje</span></div>
    </div>
  )
}

/** Meta de input compreensível do dia e o próximo marco de horas neste idioma. */
function InputBar({ code }: { code: string }) {
  const d = L(code), got = Math.round(inputSec(day(code)) / 60), g = goalMin(d), h = totalH(d), mk = markOf(h)
  const ok = got >= g
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] max-[600px]:grid-cols-1 gap-x-8 gap-y-3 py-3.5 border-b border-line text-sm">
      <div>
        <div className="flex justify-between gap-2"><span><b className="font-semibold">Input hoje</b> <span className="text-muted">escuta e leitura que você entende</span></span><span className="num" style={ok ? { color: 'var(--ok)' } : undefined}>{got}/{g} min</span></div>
        <div className="h-1.5 rounded-full bg-c0 overflow-hidden mt-1.5"><i className="block h-full rounded-full" style={{ width: `${Math.min(100, got / g * 100)}%`, background: ok ? 'var(--ok)' : 'var(--y)' }} /></div>
      </div>
      <div>
        <div className="flex justify-between gap-2"><span><b className="font-semibold">{h < 10 ? h.toFixed(1).replace('.', ',') : Math.round(h)} h</b> <span className="text-muted">{mk.next ? `rumo a ${mk.next.h} h: ${mk.next.t.toLowerCase()}` : 'todos os marcos'}</span></span></div>
        <div className="h-1.5 rounded-full bg-c0 overflow-hidden mt-1.5"><i className="block h-full rounded-full bg-ink" style={{ width: `${Math.min(100, mk.frac * 100)}%` }} /></div>
      </div>
    </div>
  )
}

/** Entrada do diretor (W09) a partir do que já está no banco deste idioma. */
function directorInput(code: string, live?: { evs: any[] } | null): DirectorInput {
  const d = L(code), lv = app.global.langs[code].level, r = ROT[new Date().getDay()], dd = day(code), now = Date.now()
  const q = queueFor(code).length, due = d.cards.filter(c => !isNew(c) && (c.due || 0) <= now).length
  const last = (n: number) => Array.from({ length: n }, (_, i) => { const x = new Date(); x.setDate(x.getDate() - i); return d.days[dkey(x)] }).filter(Boolean) as Day[]
  const w7 = last(7), w14 = last(14), sec = (xs: Day[], v: string) => xs.reduce((a, x) => a + (x.sec?.[v] || 0), 0)
  const revs14 = w14.reduce((a, x) => a + (x.reviews || 0), 0)
  const exam = d.prof.examDate ? Math.ceil((Date.parse(d.prof.examDate + 'T12:00:00') - now) / 864e5) : null
  return {
    minutes: shieldDays().has(today()) ? Math.min(d.prof.minutes, SHIELD_MIN) : d.prof.minutes, beginner: isBeginner(lv), goal: d.prof.goal || 'escuta', due, newLeft: Math.max(0, q - due),
    secPerCard: revs14 >= 20 ? sec(w14, 'cards') / revs14 : 8,
    week: { ler: sec(w7, 'ler') / 60, ouvir: (sec(w7, 'ouvir') + sec(w7, 'estudio')) / 60, treinar: sec(w7, 'treinar') / 60, produzir: sec(w7, 'produzir') / 60 },
    today: { min: Object.values(dd.sec || {}).reduce((a, b) => a + b, 0) / 60, reviews: dd.reviews, again: dd.again },
    hour: new Date().getHours(), examInDays: exam,
    misc: byPrereq(briefs(detect(d.prof.gapEx || [], d.prof.interf, today(), undefined, now, cardsForNeighbors(d.cards, live?.evs))), grammarGraph(code)),
    done: { cards: dd.reviews > 0 && q === 0, ler: dd.readings > 0, ouvir: dd.listened > 0, treinar: (dd.drills || 0) >= 5, produzir: dd.outputs > 0, contraste: (dd.drills || 0) > 0, missao: (dd.sec?.missoes || 0) >= 180 },
    labels: { ler: `Ler: ${THEMES[isBeginner(lv) ? 'viagem' : r.t].pt}`, produzir: r.o === 'falar' ? 'Falar com recast' : 'Escrever com recast' },
    sim: r.o === 'falar' || d.prof.goal === 'fala' || d.prof.goal === 'prova',
  }
}

function Plan({ code }: { code: string }) {
  const live = useMastery(code)
  const lang = byCode(code), d = L(code), lv = app.global.langs[code].level
  if (!d) return null
  const now = Date.now(), unc = live ? uncertain(live.snap, 'rcl', now, 999).length + uncertain(live.snap, 'prd', now, 999).length : 0
  const P = plan({ ...directorInput(code, live), uncertain: unc }), items = P.items
  const m = P.total
  const next = items.findIndex(it => !it.done)
  const left = items.filter(it => !it.done).reduce((a, it) => a + it.min, 0)
  return (
    <section className="cov mt-10" lang={code} style={coverVars(code)}>
      <div className="flex items-end justify-between gap-3 flex-wrap pb-3 border-b border-ink">
        <div className="flex items-center gap-3">
          <i className="spine !w-3 !h-8" aria-hidden />
          <div>
            <h2 className="display text-[28px] leading-none" style={{ fontFamily: lang.font }}>{lang.native}</h2>
            <div className="text-[13px] text-muted mt-1">{lang.pt} · {lv} → {lv === 'A0' || lv === 'A1' || lv === 'A2' ? 'B1' : 'próximo nível'}</div>
          </div>
        </div>
        <span className="text-sm text-muted num">{left ? `faltam ${left} de ${m} min` : `${m} min feitos`}</span>
      </div>
      <InputBar code={code} />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-3 text-[13px] text-muted">
        <span>{P.note || 'Ordem e minutos escolhidos pelo diretor do dia; cada linha diz por quê.'}</span>
        <label className="flex items-center gap-1.5">Objetivo
          <select className="bg-transparent border-b border-line text-ink" value={d.prof.goal || 'escuta'} onChange={e => { d.prof.goal = e.target.value as Goal; saveProf(code); bump() }}>
            {(Object.keys(GOAL_PT) as Goal[]).map(g => <option key={g} value={g}>{GOAL_PT[g]}</option>)}
          </select>
        </label>
      </div>
      <ol className="list-none m-0 p-0">
        {items.map((it, i) => (
          <li key={i} onClick={() => { setLang(code); go(it.v) }} className={'group grid grid-cols-[4.2em_minmax(0,1fr)_auto] gap-x-4 gap-y-2 items-center py-4 border-b border-line relative cursor-pointer max-[600px]:grid-cols-[3.4em_minmax(0,1fr)_auto] ' + (i === next ? 'before:absolute before:-left-3 before:top-3 before:bottom-3 before:w-[3px] before:rounded before:bg-y max-[600px]:before:-left-2' : '')}>
            <div className="font-read num leading-none text-[30px] max-[600px]:text-[25px] tracking-[-.02em]" style={it.done ? { color: 'var(--ok)' } : i === next ? undefined : { color: 'var(--muted)' }}>
              {it.done ? <svg width="26" height="26" viewBox="0 0 24 24" aria-label="feito"><path d="M5 12.5 10 17 19 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg> : it.min}
              {!it.done && <small className="font-sans text-[13px] ml-0.5 text-muted tracking-normal">min</small>}
            </div>
            <div><h3 className={'font-semibold text-[16.5px] ' + (it.done ? 'text-muted' : '')}>{it.t}{it.tag && !it.done && <span className="tag ml-2 align-middle">{TAG[it.tag]}</span>}</h3><p className="text-sm text-muted mt-0.5"><span className="sr-only">Por quê: </span>{it.why}</p></div>
            <button className={'btn sm ' + (i === next ? '' : 'ghost max-[600px]:!px-0 max-[600px]:w-9 max-[600px]:border-transparent group-hover:border-ink')} aria-label={it.t} onClick={e => { e.stopPropagation(); setLang(code); go(it.v) }}>
              {i === next ? (it.done ? 'De novo' : 'Começar') : <><span className="max-[600px]:hidden">{it.done ? 'De novo' : 'Abrir'}</span><span className="min-[601px]:hidden text-[18px] text-muted" aria-hidden>›</span></>}
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}

export default function Today() {
  const now = new Date(), F = focusLangs(), M = maintainLangs()
  const totalDue = [...F, ...M].reduce((a, l) => a + queueFor(l.code).length, 0)
  const wk = weekNow()
  const words = Object.values(app.data).reduce((a, d) => a + Object.values(d.days).reduce((s, x) => s + (x.words || 0), 0), 0)
  const listenMin = Object.values(app.data).reduce((a, d) => a + d.listen.reduce((s, x) => s + (x.minutes || 0), 0), 0)
  return (
    <>
      <div className="gut bg-ysoft border-b border-yline">
        <div className="wrap grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] max-[900px]:grid-cols-1 gap-x-12 gap-y-8 items-end pt-10 pb-9 max-[600px]:pt-7">
          <div>
            <div className="kicker">{WD[now.getDay()]}, {now.getDate()} de {MO[now.getMonth()]}</div>
            <h1 className="display text-[clamp(34px,4.6vw,54px)] mt-2">{F.length ? <>Hoje: {F.map((l, i) => <span key={l.code}>{i > 0 && ' e '}<em className="italic">{l.pt.toLowerCase()}</em></span>)}{M.length ? <span className="text-muted">, mais revisão</span> : ''}.</> : 'Escolha um idioma de foco.'}</h1>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(7.5em,1fr))] max-[520px]:grid-cols-2 gap-x-6 gap-y-5 mt-8 pt-5 border-t border-yline">
              <button className="text-left" onClick={() => go('campanha')} aria-label="Abrir a campanha"><Stat n={`${wk.current.credited}/${wk.goal}`} label={'dias na semana' + (wk.run ? ` · ${wk.run} ${wk.run === 1 ? 'semana cumprida' : 'semanas cumpridas'}` : '')} tone={wk.current.met ? 'var(--ok)' : undefined} /></button>
              <QuestStat />
              <Stat n={totalDue} label="cards agora" />
              <Stat n={words.toLocaleString('pt-BR')} label="palavras lidas" />
              <Stat n={Math.round(listenMin)} label="min de escuta" />
            </div>
          </div>
          <Heat />
        </div>
      </div>
      <div className="gut"><div className="wrap">
        <div className="mt-6"><TokenNotice /><LabDue /></div>
        {F.map(l => <Plan key={l.code} code={l.code} />)}
        {!F.length && <p className="mt-8 flex flex-wrap items-center gap-3">Nenhum idioma em foco. <button className="btn sm" onClick={() => go('idiomas')}>Escolher na estante</button></p>}
        {M.length > 0 && (
          <section className="mt-12">
            <h2 className="display text-[22px] mb-1">Manutenção</h2>
            <p className="text-sm text-muted mb-3 max-w-[70ch]">Cards todo dia e, de tempos em tempos, uma sessão curta de leitura ou escuta. O que já se aprendeu decai devagar e volta rápido, e reativações espaçadas seguram mais do que revisões concentradas (Bahrick, 1993). O intervalo cresce com o nível.</p>
            <div className="flex flex-col">{M.map(l => { const n = queueFor(l.code).length, r = reactivationDue(l.code); return (
              <div key={l.code} className="cov grid grid-cols-[minmax(0,1fr)_auto] max-[520px]:grid-cols-1 gap-x-3 gap-y-2 items-center py-3 border-b border-line" lang={l.code} style={coverVars(l.code)}>
                <div className="flex items-start gap-2.5"><i className="spine !h-4 !w-2 mt-1 flex-none" aria-hidden /><div><b className="font-read font-semibold text-[17px]" style={{ fontFamily: l.font }}>{l.native}</b> <span className="text-sm text-muted">{l.pt} · {r.since == null ? 'sem input registrado' : r.since === 0 ? 'input hoje' : `último input há ${r.since} ${r.since === 1 ? 'dia' : 'dias'}`} · a cada {r.every} dias</span></div></div>
                <div className="flex gap-2 justify-end max-[520px]:justify-start max-[520px]:pl-[18px] flex-wrap">
                  <button className="btn sm ghost" onClick={() => { setLang(l.code); go('cards') }}>Cards <span className={'num tag ' + (n ? '!bg-red !text-white' : '')}>{n}</span></button>
                  {r.due && <button className="btn sm y" onClick={() => { setLang(l.code); go('ler') }}>Reativar · 10 min</button>}
                </div>
              </div>) })}</div>
          </section>
        )}
        {clashes(F.map(l => l.code)).slice(0, 1).map(c => <p key={c.a + c.b} className="mt-6 text-sm border-l-2 border-red pl-3 py-1 max-w-[75ch]">Você está com {langName(c.a)} e {langName(c.b)} em foco ao mesmo tempo. São línguas próximas e competem na memória. Estude cada uma num bloco separado do dia (de preferência com outra no meio) e use a aba Pontes para treinar a diferença entre as duas.</p>)}
        <p className="mt-12 text-sm text-muted max-w-[70ch]"><b className="font-semibold text-ink">Regra anti-mistura.</b> Cada caderno tem a sua cor, e os seus próprios cards, textos e lacunas. Em foco ativo, combine idiomas distantes (alemão e japonês). Para idiomas parecidos, use a ponte: aprenda o novo a partir do que você já domina (italiano depois do espanhol no B1), não os dois do zero juntos.</p>
      </div></div>
    </>
  )
}
