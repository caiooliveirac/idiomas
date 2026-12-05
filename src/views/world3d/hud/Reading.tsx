// W23: a mesa de leitura da biblioteca dentro do mundo. Lê o texto atual da aba Ler (d.cur), toque marca a palavra e abre
// a explicação, e "Terminei" fecha pelo mesmo readCore da aba (léxico, cards, texto salvo, eventos com where 'mundo').
import { useEffect, useMemo, useState } from 'react'
import { L, useApp, bump, saveCur } from '../../../state'
import { byCode, isBeginner } from '../../../lib/languages'
import { THEMES, readingPrompt, glossPrompt } from '../../../lib/prompts'
import { tokenize, norm, sentences } from '../../../lib/text'
import { useAsk, useCaps } from '../../../ui'
import { openSheet, sheetOpen } from '../../WordSheet'
import { finishReading, toggleMark, readingCoverage, openGenerated, LENS, covAdvice, learning, topGaps } from '../../readCore'
import { Icon } from './icons'

/** Temas que cabem numa tarde de biblioteca; a aba completa tem textos reais, importados e a série. */
const DESK_THEMES = ['viagem', 'serie', 'ia', 'prova'] as const

export function Reading({ code, place, onClose, onFull }: { code: string; place: string; onClose: () => void; onFull: () => void }) {
  useApp()
  const d = L(code), lang = byCode(code), lv = d.prof.level, beg = isBeginner(lv)
  const caps = useCaps(), ask = useAsk()
  const themes = DESK_THEMES.filter(t => THEMES[t])
  const [theme, setTheme] = useState<string>(beg ? 'viagem' : themes[0])
  const [pt, setPt] = useState(false)
  const [done, setDone] = useState<null | { cov: number; cards: number; words: number }>(null)
  const c = d.cur
  const toks = useMemo(() => (c ? c.paragraphs.map(p => sentences(p, code).map(s => ({ s, ts: tokenize(s, code) }))) : []), [c, code])
  const cov = c ? readingCoverage(c, code, d.marked) : 1
  const glossFor = (w: string) => { const k = norm(w); return c?.glossary.find(g => norm(g.w) === k) }

  async function gen() {
    const j = await ask.run<any>(readingPrompt({ lang: code, level: lv, theme, words: LENS[lv.slice(0, 2)] || 380, series: d.prof.series, coverage: covAdvice(code), recycle: learning(code), gaps: topGaps(code) }))
    if (openGenerated(code, theme, j)) setDone(null)
  }
  function tap(w: string, s: string) {
    if (!norm(w)) return
    if (toggleMark(code, w, 'mundo')) openSheet({ w, s, gloss: glossFor(w), auto: true, onGloss: it => { if (L(code).cur === c) { c?.glossary.push(it); saveCur(code); bump() } } })
    else openSheet(null)
  }
  async function finish() {
    const r = await finishReading(code, { where: 'mundo', aiGloss: caps.ai ? async items => (await ask.run<any>(glossPrompt(code, lv, items), 'quick'))?.items || null : undefined })
    if (r) { setDone(r); openSheet(null) }
  }
  const close = () => { openSheet(null); onClose() }
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target as HTMLElement).matches?.('input,textarea,select')) { if (sheetOpen()) openSheet(null); else close() } }
    addEventListener('keydown', h); return () => removeEventListener('keydown', h)
  })

  return (
    <div className="hud-enc" role="dialog" aria-modal="true" aria-label={`${place}: leitura`}>
      <header className="hud-enc-h">
        <span className="hud-win-ic dark"><Icon n="book" size={20} /></span>
        <span className="min-w-0"><b className="display text-[19px] block truncate" style={{ fontFamily: lang.font }}>{place}</b><span className="text-[12px] opacity-75 block">Mesa de leitura · toque na palavra que você não conhece</span></span>
        <span className="ml-auto flex gap-1.5 items-center">
          <button className="hud-roll" onClick={onFull} aria-label="Abrir a aba Ler completa" title="Aba completa (textos reais, importar, análise)"><Icon n="fullscreen" size={16} /></button>
          <button className="hud-roll" onClick={close} aria-label="Voltar à praça (Esc)"><Icon n="close" size={16} /></button>
        </span>
      </header>

      <div className="hud-enc-stage">
        {done ? (
          <div className="hud-card flat">
            <div className="display text-[30px] italic">Leitura fechada.</div>
            <p className="opacity-80">{done.words} palavras · cobertura de {(done.cov * 100).toFixed(1).replace('.', ',')}% · {done.cards} {done.cards === 1 ? 'card novo' : 'cards novos'} no arquivo.</p>
            <p className="text-[13px] opacity-75">{done.cov < 0.95 ? 'Ficou difícil: o próximo texto vem mais fácil.' : done.cov > 0.99 ? 'Ficou fácil: o próximo traz algumas palavras novas.' : 'No ponto certo para aprender lendo.'}</p>
            <div className="flex gap-2 justify-center flex-wrap mt-2">
              <button className="hud-key y" onClick={() => setDone(null)}>Outro texto</button>
              <button className="hud-key" onClick={close}>Voltar à praça</button>
            </div>
          </div>
        ) : !c ? (
          <div className="hud-card flat">
            <div className="display text-[30px] italic">A mesa está vazia.</div>
            <p className="opacity-80">Peça um texto em {lang.pt.toLowerCase()} no nível {lv}, com quase tudo conhecido e poucas palavras novas.</p>
            <div className="flex gap-2 justify-center flex-wrap mt-3">
              {themes.map(k => <button key={k} className={'hud-key sm ' + (theme === k ? 'y' : '')} onClick={() => setTheme(k)}>{THEMES[k].pt.replace(/ \(.*\)$/, '')}</button>)}
            </div>
            <button className="hud-key y wide mt-3" disabled={ask.busy || !caps.ai} onClick={gen}>{ask.busy ? 'Escrevendo o texto…' : 'Trazer um texto'}</button>
            <div className="text-[13px] opacity-80 mt-2">{ask.node}{!caps.ai && 'Aqui não dá para gerar texto. A aba completa tem os textos reais da biblioteca.'}</div>
          </div>
        ) : (
          <div className="hud-card hud-read">
            <div className="hud-card-top"><span>{c.folge ? `Episódio ${c.folge}` : THEMES[c.theme]?.pt || 'Texto'}</span><span>{d.marked.size} {d.marked.size === 1 ? 'marcada' : 'marcadas'} · {(cov * 100).toFixed(0)}% conhecidas</span></div>
            <div className="display text-[clamp(20px,4.5vw,26px)] leading-tight" style={{ fontFamily: lang.font }}>{c.title}</div>
            <div className="read hud-read-text" dir={lang.rtl ? 'rtl' : 'ltr'} lang={code} style={{ fontFamily: lang.font ? `${lang.font}, var(--font-read)` : undefined }}>
              {toks.map((ss, pi) => (
                <div key={pi}>
                  <p className="m-0">{ss.map(({ s, ts }, si) => <span key={si}>{ts.map((t, i) => t.word
                    ? <span key={i} tabIndex={0} className={'w' + (glossFor(t.t) ? ' g' : '') + (d.marked.has(norm(t.t)) ? ' on' : '')} onClick={() => tap(t.t, s)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(t.t, s) } }}>{t.t}</span>
                    : <span key={i}>{t.t}</span>)}{si < ss.length - 1 ? ' ' : ''}</span>)}</p>
                  {pt && c.paragraphs_pt?.[pi] && <p className="text-[14px] opacity-70 font-sans m-0 mt-1" dir="ltr">{c.paragraphs_pt[pi]}</p>}
                </div>
              ))}
            </div>
            {c.questions.length > 0 && (
              <details className="hud-read-q">
                <summary>Perguntas para pensar ({c.questions.length})</summary>
                <ol className="pl-5 mt-1" style={{ fontFamily: lang.font }}>{c.questions.map((q, i) => <li key={i}>{q}</li>)}</ol>
              </details>
            )}
          </div>
        )}
      </div>

      {c && !done && (
        <div className="hud-enc-foot">
          {c.paragraphs_pt && <button className="hud-key" aria-pressed={pt} onClick={() => setPt(v => !v)}>{pt ? 'Sem tradução' : 'Tradução'}<small>português</small></button>}
          <button className="hud-key" onClick={() => { d.cur = null; d.marked = new Set(); saveCur(); bump(); openSheet(null) }}>Deixar<small>outro texto</small></button>
          <button className="hud-key y wide" disabled={ask.busy} onClick={finish}>{ask.busy ? 'Anotando…' : 'Terminei'}<small>resto vira conhecido</small></button>
        </div>
      )}
    </div>
  )
}
