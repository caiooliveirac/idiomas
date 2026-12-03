import { app, setStatus, setLevel, setLang, go, focusLangs, L } from '../state'
import { coverVars } from '../lib/covers'
import { LANGS, LEVELS, TIER_NAMES, levelIdx, type Status } from '../lib/languages'
import { clashes, ladderPicks, langName } from '../lib/polyglot'

const ST: [Status, string][] = [['focus', 'Foco'], ['maintain', 'Manter'], ['later', 'Depois']]

export default function Atlas() {
  const F = focusLangs()
  const clash = clashes(F.map(l => l.code))
  const next = ladderPicks(3)
  const atB1 = LANGS.filter(l => levelIdx(app.global.langs[l.code].level) >= 3).length
  return (
    <>
      <div className="gut border-b border-line"><div className="wrap pt-10 pb-8 max-[600px]:pt-7">
        <div className="kicker">A estante</div>
        <h1 className="display text-[clamp(34px,4.6vw,54px)] mt-2"><span className="num">{atB1}</span> de 25 idiomas no B1 ou acima.</h1>
        <p className="mt-3 max-w-[62ch] text-muted">Cada caderno tem a sua cor e enche de A0 até B1. Escolha de 1 a 3 em foco; os outros ficam em manutenção (só cards) ou esperando a vez.</p>
        <div className="scroll-x mt-7 -mx-1 px-1"><div className="grid grid-cols-[repeat(25,minmax(22px,1fr))] gap-[5px] h-28 items-end min-w-[620px]" role="img" aria-label="Nível de cada idioma, de A0 a B1">
          {LANGS.map(l => { const g = app.global.langs[l.code], i = levelIdx(g.level), f = g.status === 'focus'; return (
            <button key={l.code} className="cov relative h-full flex flex-col justify-end group" style={coverVars(l.code)} title={`${l.pt}: ${g.level}`} onClick={() => document.getElementById('cad-' + l.code)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>
              <div className="relative flex-1 flex flex-col justify-end rounded-[3px] bg-c0 overflow-hidden">
                <div className="rounded-[3px] transition-[height] duration-500" style={{ height: `${Math.max(5, Math.min(100, i / 3 * 100))}%`, background: 'var(--y)', opacity: g.status === 'later' ? .45 : 1 }} />
              </div>
              <span className={'text-[10.5px] text-center mt-1.5 uppercase tracking-wide ' + (f ? 'font-bold text-ink' : 'text-muted')}>{l.code}</span>
              {f && <i className="absolute -top-2 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-ink" />}
            </button>) })}
        </div></div>
      </div></div>
      <div className="gut"><div className="wrap">
        {(F.length > 3 || clash.length > 0) && <p className="mt-6 text-sm border-l-2 border-red pl-3 py-1 max-w-[75ch]">{F.length > 3 ? `Você tem ${F.length} idiomas em foco. Acima de 3, o input de cada um fica fino demais para avançar. ` : ''}{clash.length ? `Atenção: ${clash.map(c => `${langName(c.a)} e ${langName(c.b)}`).join('; ')} são próximos demais para ficarem em foco juntos: as palavras competem na memória e uma invade a outra. Deixe um deles chegar ao B1 e use-o de ponte para o outro.` : ''}</p>}
        <section className="mt-10">
          <div className="flex items-baseline max-[600px]:flex-col max-[600px]:gap-1 gap-3 mb-2 pb-2 border-b border-line"><span className="kicker">Sugestão</span><h2 className="display text-[22px]">Próximos da escada</h2></div>
          <p className="text-sm text-muted mb-3 max-w-[70ch]">Quem aprende a terceira língua em diante transfere da língua que percebe como mais próxima (Rothman; Westergaard). Por isso a ordem importa: começar um idioma colado a um que você já tem no B1 sai muito mais barato. Sugestões pela proximidade, pela prioridade do tier, sem bater com o foco atual e sem duas línguas parecidas entre si.</p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">{next.map(x => (
            <div key={x.l.code} style={coverVars(x.l.code)} className="cov relative overflow-hidden rounded-[10px] border border-dashed border-line2 pl-5 pr-4 py-4">
              <i className="absolute left-0 inset-y-0 w-[6px] bg-y opacity-60" aria-hidden />
              <div className="display text-[21px]" style={{ fontFamily: x.l.font }}>{x.l.native} <span className="font-sans text-[13px] text-muted font-normal">{x.l.pt}</span></div>
              <p className="text-sm mt-1">{x.p >= .6 ? `Vem quase de graça a partir do ${langName(x.from)}.` : x.p >= .4 ? `Boa ponte a partir do ${langName(x.from)}.` : `Pouca transferência; o custo vem da distância (${x.l.fsi || '?'} h FSI).`}</p>
              <button className="text-sm font-semibold underline decoration-line2 underline-offset-4 hover:decoration-ink mt-2" onClick={() => setStatus(x.l.code, 'focus')}>Pôr em foco →</button>
            </div>))}</div>
        </section>
        {([1, 2, 3, 4] as const).map(t => (
          <section key={t} className="mt-11">
            <div className="flex items-baseline max-[600px]:flex-col max-[600px]:gap-1 gap-3 mb-4 pb-2 border-b border-line"><span className="kicker">Prateleira {t}</span><h2 className="display text-[22px]">{TIER_NAMES[t]}</h2></div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
              {LANGS.filter(l => l.tier === t).map(l => {
                const g = app.global.langs[l.code], i = levelIdx(g.level), d = L(l.code)
                return (
                  <article key={l.code} id={'cad-' + l.code} lang={l.code} style={coverVars(l.code)} className={'cov relative rounded-[10px] border bg-raise pl-5 pr-4 py-4 flex flex-col gap-2.5 overflow-hidden transition-shadow ' + (g.status === 'focus' ? 'border-ink shadow-[var(--pop)]' : 'border-line shadow-[var(--shadow)]')}>
                    <i className="absolute left-0 inset-y-0 w-[6px]" style={{ background: 'var(--y)', opacity: g.status === 'later' ? .5 : 1 }} aria-hidden />
                    <div className="flex justify-between items-baseline gap-2">
                      <div><div className="display text-[23px]" style={{ fontFamily: l.font }} dir={l.rtl ? 'rtl' : 'ltr'}>{l.native}</div><div className="text-[13px] text-muted mt-0.5">{l.pt} · {l.family}</div></div>
                      <select className="input !w-auto !min-h-8 !py-0.5 !pl-2.5 !text-[13px] font-semibold num" value={g.level} onChange={e => setLevel(l.code, e.target.value as any)} aria-label={`Nível em ${l.pt}`}>{LEVELS.map(x => <option key={x}>{x}</option>)}</select>
                    </div>
                    <div className="relative h-1.5 rounded-full bg-c0 overflow-hidden" title={`${g.level} de B1`}><b className="block h-full rounded-full bg-y transition-[width] duration-500" style={{ width: `${Math.min(100, i / 3 * 100)}%` }} /></div>
                    <p className="text-[14.5px] leading-snug">{l.why}</p>
                    <p className="text-xs text-muted">{l.exam}{l.fsi ? ` · ~${l.fsi} h (FSI)` : ''}{d ? ` · ${d.cards.length} cards` : ''}</p>
                    <div className="flex flex-col gap-2 mt-auto pt-1">
                      <div className="seg w-full" role="group" aria-label={`Status de ${l.pt}`}>
                        {ST.map(([s, n]) => <button key={s} aria-pressed={g.status === s} onClick={() => setStatus(l.code, s)}>{n}</button>)}
                      </div>
                      {g.status !== 'later' && <button className="self-start text-sm font-semibold whitespace-nowrap underline decoration-line2 underline-offset-4 hover:decoration-ink" onClick={() => { setLang(l.code); go('hoje') }}>Abrir caderno →</button>}
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        ))}
        <p className="text-sm text-muted mt-8">As horas do FSI são para falantes de inglês até o nível profissional; servem só para comparar o custo relativo. Para quem fala português, as línguas românicas custam bem menos.</p>
      </div></div>
    </>
  )
}
