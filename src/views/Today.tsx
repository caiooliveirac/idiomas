import { app, go, setLang, queueFor, focusLangs, maintainLangs, day, L, streak, type Day } from '../state'
import { byCode, isBeginner } from '../lib/languages'
import { dkey, today } from '../lib/text'
import { Stat } from '../ui'
import { THEMES } from '../lib/prompts'
import { reactivationDue, clashes, langName } from '../lib/polyglot'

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
      <div className="flex justify-between text-[13px] mt-2"><span>há 20 semanas</span><span>hoje</span></div>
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
  return (
    <section className="mt-8" lang={code}>
      <div className="flex items-baseline justify-between gap-3 flex-wrap border-b-2 border-ink pb-2">
        <h2 className="display text-[26px]"><span style={{ fontFamily: lang.font }}>{lang.native}</span> <span className="text-muted text-[18px] font-bold">{lang.pt} · {lv} → {lv === 'A0' || lv === 'A1' || lv === 'A2' ? 'B1' : 'próximo nível'}</span></h2>
        <span className="text-sm text-muted num">{m} min por dia</span>
      </div>
      <ol className="list-none m-0 p-0">
        {items.map((it, i) => (
          <li key={i} className="grid grid-cols-[4.6em_minmax(0,1fr)_auto] max-[600px]:grid-cols-[3.6em_minmax(0,1fr)] gap-4 items-center py-4 border-b border-line">
            <div className="display num text-[32px] max-[600px]:text-[26px]" style={it.done ? { color: 'var(--muted)' } : undefined}>{it.done ? '✓' : it.min}{!it.done && <small className="text-sm font-medium ml-0.5">min</small>}</div>
            <div><h3 className="font-bold" style={it.done ? { color: 'var(--muted)', textDecoration: 'line-through', textDecorationColor: 'var(--red)', textDecorationThickness: 2 } : undefined}>{it.t}</h3><p className="text-sm text-muted">{it.p}</p></div>
            <button className={'btn sm max-[600px]:col-start-2 max-[600px]:justify-self-start ' + (it.done ? 'ghost' : '')} onClick={() => { setLang(code); go(it.v) }}>{it.done ? 'De novo' : 'Começar'}</button>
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
      <div className="bg-y text-yk gut py-8">
        <div className="wrap grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] max-[900px]:grid-cols-1 gap-8 items-end">
          <div>
            <div className="opacity-80">{WD[now.getDay()]}, {now.getDate()} de {MO[now.getMonth()]}</div>
            <h1 className="display text-[clamp(32px,4.4vw,48px)]">{F.length ? `Hoje: ${F.map(l => l.pt.toLowerCase()).join(' e ')}${M.length ? ', mais revisão' : ''}.` : 'Escolha um idioma de foco.'}</h1>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(7em,1fr))] gap-4 mt-6">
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
        {!F.length && <p className="mt-8">Nenhum idioma em foco. <button className="btn sm" onClick={() => go('idiomas')}>Escolher idiomas</button></p>}
        {M.length > 0 && (
          <section className="mt-10">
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
      </div></div>
    </>
  )
}
