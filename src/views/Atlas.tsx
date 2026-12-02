import { app, setStatus, setLevel, setLang, go, focusLangs, L } from '../state'
import { LANGS, LEVELS, TIER_NAMES, levelIdx, type Status } from '../lib/languages'

const ST: [Status, string][] = [['focus', 'Foco'], ['maintain', 'Manter'], ['later', 'Depois']]

export default function Atlas() {
  const F = focusLangs()
  const fams = F.map(l => l.family)
  const clash = F.filter((l, i) => fams.indexOf(l.family) !== i && ['românica', 'germânica', 'eslava', 'urálica'].includes(l.family))
  const atB1 = LANGS.filter(l => levelIdx(app.global.langs[l.code].level) >= 3).length
  return (
    <>
      <div className="bg-y text-yk gut py-8"><div className="wrap">
        <h1 className="display text-[clamp(32px,4.4vw,48px)]">{atB1} de 25 idiomas no B1 ou acima.</h1>
        <p className="mt-2 max-w-[60ch]">Cada barra enche de A0 até B1. Escolha de 1 a 3 idiomas em foco; os outros ficam em manutenção (só cards) ou esperando a vez.</p>
        <div className="grid grid-cols-[repeat(25,minmax(0,1fr))] gap-1 mt-6 h-24 items-end" aria-hidden>
          {LANGS.map(l => { const i = levelIdx(app.global.langs[l.code].level); return <div key={l.code} className="relative h-full flex flex-col justify-end"><div className="rounded-t-sm" style={{ height: `${Math.max(4, Math.min(100, i / 3 * 100))}%`, background: app.global.langs[l.code].status === 'focus' ? 'var(--yk)' : 'color-mix(in srgb, var(--yk) 35%, transparent)' }} /><span className="text-[10px] text-center mt-1 font-bold uppercase">{l.code}</span></div> })}
        </div>
      </div></div>
      <div className="gut"><div className="wrap">
        {(F.length > 3 || clash.length > 0) && <p className="mt-6 panel !border-red text-sm">{F.length > 3 ? `Você tem ${F.length} idiomas em foco. Acima de 3, o input de cada um fica fino demais para avançar. ` : ''}{clash.length ? `Atenção: ${clash.map(l => l.pt).join(', ')} são da mesma família de outro idioma em foco, e isso aumenta a interferência entre eles.` : ''}</p>}
        {([1, 2, 3, 4] as const).map(t => (
          <section key={t} className="mt-9">
            <h2 className="display text-[24px] mb-3">Tier {t} · {TIER_NAMES[t]}</h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
              {LANGS.filter(l => l.tier === t).map(l => {
                const g = app.global.langs[l.code], i = levelIdx(g.level), d = L(l.code)
                return (
                  <article key={l.code} lang={l.code} className={'rounded-xl border p-4 flex flex-col gap-2 ' + (g.status === 'focus' ? 'border-2 border-ink shadow-[5px_5px_0_var(--y)]' : 'border-line')}>
                    <div className="flex justify-between items-baseline gap-2">
                      <div><div className="display text-[22px]" style={{ fontFamily: l.font }} dir={l.rtl ? 'rtl' : 'ltr'}>{l.native}</div><div className="text-sm text-muted">{l.pt} · {l.family}</div></div>
                      <select className="input !w-auto !min-h-9 !py-1 text-sm font-bold" value={g.level} onChange={e => setLevel(l.code, e.target.value as any)} aria-label={`Nível em ${l.pt}`}>{LEVELS.map(x => <option key={x}>{x}</option>)}</select>
                    </div>
                    <div className="h-2 rounded bg-c0 overflow-hidden"><b className="block h-full bg-ink" style={{ width: `${Math.min(100, i / 3 * 100)}%` }} /></div>
                    <p className="text-sm">{l.why}</p>
                    <p className="text-xs text-muted">{l.exam}{l.fsi ? ` · ~${l.fsi} h (FSI)` : ''}{d ? ` · ${d.cards.length} cards` : ''}</p>
                    <div className="flex gap-1 mt-auto">
                      {ST.map(([s, n]) => <button key={s} className={'flex-1 rounded-md py-1.5 text-sm font-bold border ' + (g.status === s ? 'bg-ink text-bg border-ink' : 'border-line text-muted hover:text-ink')} onClick={() => setStatus(l.code, s)}>{n}</button>)}
                    </div>
                    {g.status !== 'later' && <button className="text-sm font-bold text-left underline" onClick={() => { setLang(l.code); go('hoje') }}>Abrir {l.pt.toLowerCase()} →</button>}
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
