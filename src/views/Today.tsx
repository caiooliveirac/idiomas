import { app, go, setLang, queueFor, focusLangs, maintainLangs, day, L, streak, type Day } from '../state'
import { byCode, isBeginner } from '../lib/languages'
import { dkey, today } from '../lib/text'
import { Stat } from '../ui'
import { THEMES } from '../lib/prompts'
import { reactivationDue, clashes, langName } from '../lib/polyglot'
import { coverVars } from '../lib/covers'

const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const MO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
// rotação semanal (índice = getDay)
export const ROT = [
  { t: 'serie', o: 'livre', l: 'viagem' }, { t: 'serie', o: 'escrever', l: 'ia' }, { t: 'medicina', o: 'falar', l: 'medicina' }, { t: 'viagem', o: 'escrever', l: 'viagem' },
  { t: 'ia', o: 'falar', l: 'ia' }, { t: 'prova', o: 'escrever', l: 'startup' }, { t: 'serie', o: 'falar', l: 'noticias' },
]

const score = (x?: Day) => !x ? 0 : (x.reviews || 0) / 15 + (x.readings || 0) + (x.outputs || 0) + (x.listened ? 1 : 0) + (x.newCards || 0) / 10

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

function Plan({ code }: { code: string }) {
  const lang = byCode(code), d = L(code), lv = app.global.langs[code].level, r = ROT[new Date().getDay()], dd = day(code)
  if (!d) return null
  const m = d.prof.minutes, q = queueFor(code).length
  const items = [
    { v: 'cards', min: Math.round(m * .2), t: 'Revisar cards (FSRS)', p: q ? `${q} cards agora. Lembrar antes de virar é o que fixa a memória.` : 'Nada pendente agora.', done: dd.reviews > 0 && q === 0 },
    { v: 'ler', min: Math.round(m * .3), t: `Ler: ${THEMES[isBeginner(lv) ? 'viagem' : r.t].pt}`, p: 'Input compreensível a ~98% de cobertura. Marque o que não souber.', done: dd.readings > 0 },
    { v: 'ouvir', min: Math.round(m * .17), t: 'Ouvir sem legenda', p: 'Podcast gerado no seu nível, com perguntas antes da transcrição.', done: dd.listened > 0 },
    { v: 'treinar', min: Math.round(m * .08), t: 'Ditado e shadowing', p: 'Cinco frases da sua leitura: escrever o que ouve e repetir em voz alta.', done: (dd.drills || 0) >= 5 },
    { v: 'produzir', min: Math.round(m * .25), t: r.o === 'falar' ? 'Falar com recast' : 'Escrever com recast', p: 'Cada erro vira dado em Lacunas e pode virar card.', done: dd.outputs > 0 },
  ]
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
      <ol className="list-none m-0 p-0">
        {items.map((it, i) => (
          <li key={i} onClick={() => { setLang(code); go(it.v) }} className={'group grid grid-cols-[4.2em_minmax(0,1fr)_auto] gap-x-4 gap-y-2 items-center py-4 border-b border-line relative cursor-pointer max-[600px]:grid-cols-[3.4em_minmax(0,1fr)_auto] ' + (i === next ? 'before:absolute before:-left-3 before:top-3 before:bottom-3 before:w-[3px] before:rounded before:bg-y max-[600px]:before:-left-2' : '')}>
            <div className="font-read num leading-none text-[30px] max-[600px]:text-[25px] tracking-[-.02em]" style={it.done ? { color: 'var(--ok)' } : i === next ? undefined : { color: 'var(--muted)' }}>
              {it.done ? <svg width="26" height="26" viewBox="0 0 24 24" aria-label="feito"><path d="M5 12.5 10 17 19 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg> : it.min}
              {!it.done && <small className="font-sans text-[13px] ml-0.5 text-muted tracking-normal">min</small>}
            </div>
            <div><h3 className={'font-semibold text-[16.5px] ' + (it.done ? 'text-muted' : '')}>{it.t}</h3><p className="text-sm text-muted mt-0.5">{it.p}</p></div>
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
              <Stat n={streak()} label="dias seguidos" />
              <Stat n={totalDue} label="cards agora" />
              <Stat n={words.toLocaleString('pt-BR')} label="palavras lidas" />
              <Stat n={Math.round(listenMin)} label="min de escuta" />
            </div>
          </div>
          <Heat />
        </div>
      </div>
      <div className="gut"><div className="wrap">
        {F.map(l => <Plan key={l.code} code={l.code} />)}
        {!F.length && <p className="mt-8 flex flex-wrap items-center gap-3">Nenhum idioma em foco. <button className="btn sm" onClick={() => go('idiomas')}>Escolher na estante</button></p>}
        {M.length > 0 && (
          <section className="mt-12">
            <h2 className="display text-[22px] mb-1">Manutenção</h2>
            <p className="text-sm text-muted mb-3 max-w-[70ch]">Cards todo dia e, de tempos em tempos, uma sessão curta de leitura ou escuta. O que já se aprendeu decai devagar e volta rápido, e reativações espaçadas seguram mais do que revisões concentradas (Bahrick, 1993). O intervalo cresce com o nível.</p>
            <div className="flex flex-col">{M.map(l => { const n = queueFor(l.code).length, r = reactivationDue(l.code); return (
              <div key={l.code} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center py-2.5 border-b border-line" lang={l.code}>
                <div><b style={{ fontFamily: l.font }}>{l.native}</b> <span className="text-sm text-muted">{l.pt} · {r.since == null ? 'sem input registrado' : r.since === 0 ? 'input hoje' : `último input há ${r.since} ${r.since === 1 ? 'dia' : 'dias'}`} · a cada {r.every} dias</span></div>
                <div className="flex gap-2 justify-end flex-wrap">
                  <button className={'btn sm ' + (n ? '' : 'ghost')} onClick={() => { setLang(l.code); go('cards') }}>Cards <span className="num">{n}</span></button>
                  {r.due && <button className="btn sm y" onClick={() => { setLang(l.code); go('ler') }}>Reativar · 10 min</button>}
                </div>
              </div>) })}</div>
          </section>
        )}
        {clashes(F.map(l => l.code)).slice(0, 1).map(c => <p key={c.a + c.b} className="mt-6 panel !border-red text-sm">Você está com {langName(c.a)} e {langName(c.b)} em foco ao mesmo tempo. São línguas próximas e competem na memória. Estude cada uma num bloco separado do dia (de preferência com outra no meio) e use a aba Pontes para treinar a diferença entre as duas.</p>)}
        <p className="mt-10 text-sm text-muted border-l-[3px] border-l-y pl-3">Regra anti-mistura: cada idioma tem seus próprios cards, textos e lacunas. Em foco ativo, combine idiomas distantes (alemão e japonês). Para idiomas parecidos, use a ponte: aprenda o novo a partir do que você já domina (italiano depois do espanhol no B1), não os dois do zero juntos.</p>
            <p className="text-sm text-muted mb-3">Só os cards, para não esquecer enquanto o foco está em outro idioma.</p>
            <div className="flex flex-wrap gap-2">{M.map(l => { const n = queueFor(l.code).length; return (
              <button key={l.code} className="cov btn sm ghost !pl-2.5" style={coverVars(l.code)} onClick={() => { setLang(l.code); go('cards') }}><i className="spine !h-4 !w-2" aria-hidden /><span className="font-read font-semibold" style={{ fontFamily: l.font }}>{l.native}</span> <span className={'num tag ' + (n ? '!bg-red !text-white' : '')}>{n}</span></button>) })}</div>
          </section>
        )}
        <p className="mt-12 text-sm text-muted max-w-[70ch]"><b className="font-semibold text-ink">Regra anti-mistura.</b> Cada caderno tem a sua cor, e os seus próprios cards, textos e lacunas. Em foco ativo, combine idiomas distantes (alemão e japonês), nunca dois parecidos (espanhol e italiano).</p>
      </div></div>
    </>
  )
}
