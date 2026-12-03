import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { app, L, bump, saveCur, saveText, saveLex, saveProf, day, saveDay, addCards, go, type Reading } from '../state'
import { markRestKnown, link, encounterItems } from '../lib/lexicon'
import { LexLegend, useLexColors } from './WordSheet'
import { byCode, isBeginner, nonLatin } from '../lib/languages'
import { THEMES, readingPrompt, glossPrompt } from '../lib/prompts'
import { tokenize, norm, sentences, today, boldMarks } from '../lib/text'
import { speak, stopSpeaking, canSpeak } from '../lib/claude'
import { useAsk, useCaps, Empty } from '../ui'
import RecastBox from './Recast'
import { WordSheet } from './WordSheet'
import { prepPrompt, importPrompt, adaptPrompt } from '../lib/prompts'
import RealSources, { type RealText } from './Sources'
import { TextAnalysis } from './Analysis'
import { markRead, listLib } from '../lib/sources'
import { isNew } from '../lib/fsrs'
import { inTextPrompts } from '../lib/schedule/intext'
import InTextReview from './InTextReview'
import { profile, tBands, tBandsLine, wordClass } from '../lib/words'
import { logEvent, encounterEvent } from '../lib/events'

const LENS = { A0: 120, A1: 180, A2: 260, B1: 380, B2: 500 } as Record<string, number>

function covAdvice(code: string) {
  const t = L(code).texts.slice(-3)
  if (!t.length) return 'No measurement yet: aim at a solid text for this level.'
  const a = t.reduce((s, x) => s + x.coverage, 0) / t.length
  const p = (a * 100).toFixed(1)
  return a < 0.96 ? `Average coverage of last texts was ${p}%: too hard. Make it clearly easier (shorter sentences, more frequent words).`
    : a > 0.99 ? `Average coverage was ${p}%: slightly too easy. Add a few harder words and longer sentences.` : `Average coverage was ${p}%: keep this level.`
}
const learning = (code: string) => L(code).cards.filter(c => !isNew(c)).sort((a, b) => (a.S || 0) - (b.S || 0)).slice(0, 12).map(c => c.lemma)
const topGaps = (code: string, n = 3) => Object.entries(L(code).prof.gaps).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0])

// Limpa legendas .srt/.vtt (índices, tempos, tags) e agrupa em parágrafos
function cleanSubs(raw: string) {
  if (!/-->/.test(raw)) return raw
  const lines = raw.replace(/\r/g, '').split('\n').filter(l => l.trim() && !/^WEBVTT/.test(l) && !/^\d+$/.test(l.trim()) && !/-->/.test(l) && !/^(NOTE|STYLE)/.test(l)).map(l => l.replace(/<[^>]+>/g, '').trim())
  const out: string[] = []
  for (let i = 0; i < lines.length; i += 6) out.push(lines.slice(i, i + 6).join(' '))
  return [...new Set(out)].join('\n\n')
}
const toParas = (t: string) => t.split(/\n\s*\n|\n/).map(s => s.trim()).filter(Boolean)

export default function Read() {
  const code = app.global.current, d = L(code), lang = byCode(code), lv = d.prof.level, beg = isBeginner(lv)
  const caps = useCaps(), ask = useAsk()
  const [theme, setTheme] = useState(beg ? 'viagem' : 'serie')
  const [len, setLen] = useState(LENS[lv.slice(0, 2)] || 450)
  const [own, setOwn] = useState('')
  const [sheet, setSheet] = useState<null | { w: string; s: string }>(null)
  const [show, setShow] = useState<{ pt: boolean; tr: boolean }>({ pt: false, tr: nonLatin(lang) && beg })
  const [speaking, setSpeaking] = useState('')
  const [rate, setRate] = useState(beg ? 0.85 : 1)
  const [done, setDone] = useState<null | { cov: number; cards: number; words: number }>(null)
  const [mode, setMode] = useState<'marcar' | 'analisar' | 'frase'>('marcar')
  const [srcTitle, setSrcTitle] = useState('')
  const [prep, setPrep] = useState<any>(null)
  const [prepAdded, setPrepAdded] = useState(0)
  const prepAsk = useAsk()
  const [lxOn, setLxOn] = useLexColors()
  const c = d.cur

  const sents = useMemo(() => (c ? c.paragraphs.map(p => sentences(p, code)) : []), [c, code])
  const toks = useMemo(() => sents.map(ss => ss.map(s => tokenize(s, code))), [sents, code])
  const glossSet = useMemo(() => new Set((c?.glossary || []).map(g => norm(g.w))), [c])
  const recyc = useMemo(() => new Set(learning(code).map(x => norm(String(x).split(/[ ,(]/).filter(w => !/^(der|die|das|el|la|le|il|lo|the)$/i.test(w))[0] || ''))), [code, d.cards.length])
  useEffect(() => { if (speaking) document.querySelector(`[data-s="${speaking}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, [speaking])
  useEffect(() => () => { stopSpeaking() }, [])
  const all = toks.flat(2).filter(t => t.word)
  // W15 (I-88): cards vencidos que aparecem no texto ganham pergunta no fim do parágrafo; fixos enquanto o texto está aberto
  const inText = useMemo(() => (c ? inTextPrompts(toks.map(ts => ts.flat().filter(t => t.word).map(t => norm(t.t))), c.paragraphs, d.cards, Date.now(), { noSpaces: ['ja', 'zh', 'th'].includes(code) }) : {}), [c?.id, toks, code])
  const mapEst = useMemo(() => (c && d.lex.size + d.cards.length >= 300 ? profile(d, c.paragraphs.join('\n'), code) : null), [c, code, d.lex.size, d.cards.length])
  const bands = useMemo(() => (c ? tBands(d, c.paragraphs.flatMap(p => sentences(p, code)), code) : null), [c, code, d.lex.size, d.cards.length])
  const unk = all.filter(t => d.marked.has(norm(t.t))).length
  const cov = all.length ? 1 - unk / all.length : 1

  async function generate() {
    const j = await ask.run<any>(readingPrompt({ lang: code, level: lv, theme, words: len, series: d.prof.series, coverage: covAdvice(code), recycle: learning(code), gaps: topGaps(code) }))
    if (!j || !Array.isArray(j.paragraphs)) return
    d.cur = { id: 't' + Date.now(), theme, title: j.title || 'Texto', paragraphs: j.paragraphs.map(String), paragraphs_pt: j.paragraphs_pt, paragraphs_translit: j.paragraphs_translit, glossary: j.glossary || [], questions: j.questions || [], summary: j.summary || '', folge: theme === 'serie' ? d.prof.series.folge + 1 : null, started: Date.now() }
    d.marked = new Set(); setDone(null); saveCur(); bump()
  }
  async function useOwn() {
    if (own.trim().length < 40) { ask.setMsg('Cole um texto um pouco maior.'); return }
    d.cur = { id: 't' + Date.now(), theme: 'proprio', title: srcTitle.trim() || 'Texto importado', paragraphs: toParas(own), glossary: [], questions: [], started: Date.now() }
    d.marked = new Set(); setDone(null); saveCur(); bump()
    const j = await ask.run<any>(importPrompt(code, lv, own))
    if (j && d.cur) { Object.assign(d.cur, { title: srcTitle.trim() || j.title || d.cur.title, glossary: j.glossary || [], questions: j.questions || [], cefr: j.cefr }); saveCur(); bump() }
  }
  // Texto real da web (biblioteca ou link): abre com a fonte citada; glossário e perguntas vêm depois, sem travar a leitura.
  async function openReal(t: RealText) {
    const id = 't' + Date.now()
    d.cur = { id, theme: 'real', title: t.title, paragraphs: t.paragraphs, glossary: [], questions: [], started: Date.now(), source: t.source, libId: t.libId, cefr: t.level }
    d.marked = new Set(); setDone(null); saveCur(); bump(); window.scrollTo({ top: 0, behavior: 'smooth' })
    if (t.libId) listLib(code).then(a => { const it = a.find(x => x.id === t.libId); if (it) markRead(code, it) }).catch(() => {})
    if (!caps.ai) return
    const j = await ask.run<any>(importPrompt(code, lv, t.paragraphs.join('\n\n')))
    if (j && d.cur?.id === id) { Object.assign(d.cur, { glossary: j.glossary || [], questions: j.questions || [], cefr: j.cefr || d.cur.cefr }); saveCur(); bump() }
  }
  // Graded reader: reescreve o texto real no nível i+1 mantendo fatos e termos-chave; o original continua a um toque.
  async function adapt() {
    if (!c) return
    const j = await ask.run<any>(adaptPrompt(code, lv, c.title, c.paragraphs.join('\n\n'), covAdvice(code)))
    if (!j || !Array.isArray(j.paragraphs) || !d.cur) return
    const cur = d.cur
    cur.alt = { title: cur.title, paragraphs: cur.paragraphs, paragraphs_pt: cur.paragraphs_pt, paragraphs_translit: cur.paragraphs_translit, glossary: cur.glossary, questions: cur.questions }
    Object.assign(cur, { title: j.title || cur.title, paragraphs: j.paragraphs.map(String), paragraphs_pt: j.paragraphs_pt, paragraphs_translit: j.paragraphs_translit, glossary: j.glossary || [], questions: j.questions?.length ? j.questions : cur.questions, adapted: true })
    d.marked = new Set(); saveCur(); bump()
  }
  function swapVersion() {
    const cur = d.cur; if (!cur?.alt) return
    const now = { title: cur.title, paragraphs: cur.paragraphs, paragraphs_pt: cur.paragraphs_pt, paragraphs_translit: cur.paragraphs_translit, glossary: cur.glossary, questions: cur.questions }
    Object.assign(cur, cur.alt, { adapted: !cur.adapted }); cur.alt = now
    saveCur(); bump()
  }
  const glossFor = (w: string) => { const k = norm(w); return c?.glossary.find(g => norm(g.w) === k) }
  function tap(w: string, sent: string) {
    const k = norm(w); if (!k) return
    if (mode !== 'marcar') { setSheet({ w, s: sent }); return }
    if (d.marked.has(k)) { d.marked.delete(k); setSheet(null) } else { d.marked.add(k); setSheet({ w, s: sent }) }
    logEvent({ kind: 'mark_word', modality: 'read', result: 'done', item: k, src: 'ler', meta: { on: d.marked.has(k), text: c?.id || '' } }, code)
    saveCur(); bump()
  }
  // Ler ouvindo: cada frase vira uma linha de TTS com id próprio; onLine diz qual frase está soando e ela acende no texto.
  async function play(from = 0) {
    if (speaking) { stopSpeaking(); setSpeaking(''); return }
    const dd = day(); dd.listened++; saveDay()
    logEvent({ kind: 'listen', modality: 'listen', result: 'done', item: c?.id, src: 'ler', meta: { mode: 'ler-ouvindo' } }, code)
    const lines = sents.flatMap((ss, pi) => pi < from ? [] : ss.map((t, si) => ({ text: t, id: `p${pi}s${si}` })))
    if (!lines.length) return
    setSpeaking(lines[0].id)
    await speak(lines, code, rate, id => setSpeaking(id))
    setSpeaking('')
  }
  async function finish() {
    if (!c) return
    const words = all.length
    // léxico com estados: o que não foi marcado e ainda era novo vira conhecido (LUTE: mark rest as known);
    // o glossário liga cada forma ao lema, para a cobertura reconhecer outras flexões depois
    markRestKnown(d, all.map(t => t.t), d.marked)
    c.glossary.forEach(g => link(d, g.w, g.lemma, { g: g.pt }))
    const sents = c.paragraphs.flatMap(p => sentences(p, code))
    const have = new Set(d.cards.map(x => x.word))
    const items = [...d.marked].filter(m => !have.has(m)).map(m => {
      const s = sents.find(x => tokenize(x, code).some(t => norm(t.t) === m)) || ''
      const form = tokenize(s, code).find(t => norm(t.t) === m)?.t || m
      return { m, form, s, g: glossFor(form) as any }
    })
    const miss = items.filter(i => !i.g)
    if (miss.length && caps.ai) { const j = await ask.run<any>(glossPrompt(code, lv, miss.map(i => ({ w: i.form, s: i.s }))), 'quick'); (j?.items || []).forEach((x: any) => { const it = miss.find(i => norm(i.form) === norm(x.w)); if (it) it.g = x }) }
    items.forEach(i => i.g?.lemma && link(d, i.form, i.g.lemma, { g: i.g.pt }))
    const n = addCards(items.map(i => ({ word: i.m, lemma: i.g?.lemma || i.form, front: i.s ? i.s.replace(i.form, `**${i.form}**`) : `**${i.form}**`, de: i.g?.gloss || '', pt: i.g?.pt || '', translit: i.g?.translit })), c.theme, c.title)
    saveText({ id: c.id, date: today(), title: c.title, theme: c.theme, folge: c.folge || null, words, unknown: [...d.marked], coverage: +cov.toFixed(4), ...(c.source ? { url: c.source.url, source: c.source.name } : {}) })
    if (c.theme === 'serie' && c.summary) { d.prof.series = { ...d.prof.series, folge: c.folge || d.prof.series.folge + 1, summary: c.summary }; saveProf() }
    const dd = day(); dd.readings++; dd.words += words; saveDay(); saveLex()
    const enc = encounterEvent(encounterItems(d, all.filter(t => t.word).map(t => t.t)), { item: c.id, modality: 'read', src: 'ler' }); if (enc) logEvent(enc, code)
    logEvent({ kind: 'read_done', modality: 'read', result: 'done', item: c.id, n: words, src: 'ler', meta: { coverage: +cov.toFixed(4), unknown: d.marked.size, cards: n, theme: c.theme, real: !!c.source } }, code)
    d.cur = null; d.marked = new Set(); saveCur(); setDone({ cov, cards: n, words }); setSheet(null); bump()
  }

  const g = sheet && glossFor(sheet.w)
  const pct = (cov * 100).toFixed(1).replace('.', ',')
  return (
    <div className="gut"><div className="wrap pt-7">
      <div className="panel">
        <div className="flex flex-wrap items-end gap-3">
          <label className="field flex-[1_1_220px]">Tema<select className="input" value={theme} onChange={e => setTheme(e.target.value)}>
            {Object.entries(THEMES).map(([k, v]) => <option key={k} value={k}>{k === 'serie' ? `Série “${d.prof.series.title}”, episódio ${d.prof.series.folge + 1}` : v.pt}</option>)}
            <option value="real">Textos reais da web (biblioteca, pedidos e links)</option>
            <option value="proprio">Colar um texto meu</option></select></label>
          {theme !== 'proprio' && theme !== 'real' && <label className="field flex-[0_1_150px]">Tamanho<select className="input" value={len} onChange={e => setLen(+e.target.value)}>{[120, 180, 260, 380, 500, 750].map(n => <option key={n} value={n}>{n} palavras</option>)}</select></label>}
          {theme !== 'proprio' && theme !== 'real' && <button className="btn y" disabled={ask.busy || !caps.ai} onClick={generate}>{ask.busy ? 'Gerando…' : 'Gerar texto'}</button>}
        </div>
        {theme === 'real' && <RealSources onRead={openReal} />}
        {theme === 'proprio' && <div className="mt-3 flex flex-col gap-2">
          <div className="flex flex-wrap items-end gap-2">
            <label className="field flex-[1_1_220px]">Título ou fonte<input className="input" value={srcTitle} onChange={e => setSrcTitle(e.target.value)} placeholder="ex.: episódio 12 do podcast X, vídeo sobre insuficiência cardíaca" /></label>
            <label className="btn ghost cursor-pointer">Abrir arquivo .txt / .srt / .vtt<input type="file" accept=".txt,.srt,.vtt,.md,text/plain" hidden onChange={async e => { const f = e.target.files?.[0]; if (!f) return; setOwn(cleanSubs(await f.text())); if (!srcTitle) setSrcTitle(f.name.replace(/\.[^.]+$/, '')); e.target.value = '' }} /></label>
          </div>
          <textarea className="input" rows={6} value={own} onChange={e => setOwn(e.target.value)} placeholder={`Cole aqui um texto em ${lang.pt.toLowerCase()}: notícia, artigo, documentação ou a transcrição/legenda de um vídeo ou podcast…`} />
          <div className="flex flex-wrap gap-2"><button className="btn" onClick={useOwn}>Ler este texto</button>
            <button className="btn ghost" disabled={prepAsk.busy || !caps.ai || own.trim().length < 40} onClick={async () => { const j = await prepAsk.run<any>(prepPrompt(code, lv, srcTitle || 'conteúdo', own)); if (j) { setPrep(j); setPrepAdded(0) } }}>{prepAsk.busy ? 'Preparando…' : 'Preparar para assistir sem legenda'}</button></div>
          {prepAsk.node}
          {prep && <div className="panel !bg-bg mt-1">
            <div className="flex flex-wrap justify-between gap-2"><h3 className="font-bold">Antes de assistir: {prep.items?.length || 0} palavras-chave</h3><span className="tag">nível estimado {prep.difficulty}</span></div>
            <p className="text-sm text-muted my-1">{prep.summary}</p>
            <div className="max-h-[300px] overflow-auto mt-2">{(prep.items || []).map((it: any, i: number) => <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-1.5 border-b border-line text-sm"><div><b style={{ fontFamily: lang.font }}>{it.lemma}</b> <span className="text-muted">{it.pt}</span><div className="sent font-read text-muted" style={{ fontFamily: lang.font }} dangerouslySetInnerHTML={{ __html: boldMarks(it.front || '') }} /></div><span className="num text-muted">{it.count ? it.count + '×' : ''}</span></div>)}</div>
            <button className="btn sm mt-3" disabled={prepAdded > 0} onClick={() => setPrepAdded(Math.max(1, addCards((prep.items || []).map((it: any) => ({ lemma: it.lemma, front: it.front, de: it.gloss, pt: it.pt, translit: it.translit })), 'video', srcTitle || 'Preparação')))}>{prepAdded ? `${prepAdded} cards criados. Revise antes de assistir` : 'Transformar em cards para revisar antes'}</button>
          </div>}
        </div>}
        {ask.node}
        {!caps.ai && <p className="text-sm text-muted">O Claude só gera textos com a página aberta no claude.ai.</p>}
      </div>

      {done && <div className="panel mt-5"><h2 className="display text-[21px]">Leitura salva</h2><p>Cobertura {(done.cov * 100).toFixed(1).replace('.', ',')}% · {done.cards} cards novos · {done.words} palavras lidas.</p><button className="btn mt-2" onClick={() => go('cards')}>Ir para os cards</button></div>}

      {!c ? !done && <div className="mt-7"><Empty title="Nenhum texto aberto">Gere um texto calibrado para o seu nível em {lang.pt.toLowerCase()} ({lv}). A cobertura de cada leitura ajusta a dificuldade da próxima.</Empty></div> : (
        <div className="grid grid-cols-[minmax(0,1fr)_340px] max-[900px]:grid-cols-1 gap-9 items-start mt-7">
          <article className="max-w-[700px]" dir={lang.rtl ? 'rtl' : 'ltr'}>
            <div className="flex flex-wrap justify-between items-center gap-2 mb-1" dir="ltr">
              <span className="text-sm text-muted">{c.folge ? `Episódio ${c.folge}` : c.theme === 'real' ? (c.adapted ? 'Texto real, versão adaptada ao seu nível' : 'Texto real') : c.theme === 'proprio' ? 'Texto importado' : THEMES[c.theme]?.pt}{c.cefr ? ` · nível ${c.cefr}` : ''}</span>
              <span className="flex flex-wrap gap-2">
                <span className="seg flex-wrap" role="group">{(['marcar', 'analisar', 'frase'] as const).map(m => <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>{m === 'marcar' ? 'Toque marca' : m === 'analisar' ? 'Toque analisa' : 'Toque explode'}</button>)}</span>
                {c.theme === 'real' && !c.alt && <button className="btn sm ghost" disabled={ask.busy || !caps.ai} onClick={adapt}>Adaptar ao meu nível</button>}
                {c.alt && <button className="btn sm ghost" onClick={swapVersion}>{c.adapted ? 'Ver o original' : 'Ver a versão adaptada'}</button>}
                {c.paragraphs_translit && <button className="btn sm ghost" onClick={() => setShow(s => ({ ...s, tr: !s.tr }))}>{show.tr ? 'Ocultar' : 'Mostrar'} transliteração</button>}
                {c.paragraphs_pt && <button className="btn sm ghost" onClick={() => setShow(s => ({ ...s, pt: !s.pt }))}>{show.pt ? 'Ocultar' : 'Mostrar'} tradução</button>}
                {canSpeak() && <><button className="btn sm ghost" onClick={() => play(0)}>{speaking ? '■ Parar' : '▶ Ler ouvindo'}</button>
                  <select className="input !min-h-9 !w-auto !py-1 text-sm" value={rate} onChange={e => setRate(+e.target.value)}>{[0.7, 0.85, 1, 1.15].map(r => <option key={r} value={r}>{String(r).replace('.', ',')}×</option>)}</select></>}
              </span>
            </div>
            <h2 className="display text-[30px] mb-3" style={{ fontFamily: lang.font }}>{c.title}</h2>
            {c.source && <p className="text-sm text-muted -mt-1 mb-4" dir="ltr">Fonte: {c.source.url && /^https:\/\//.test(c.source.url) ? <a className="underline" href={c.source.url} target="_blank" rel="noopener noreferrer">{c.source.name}</a> : c.source.name}{c.source.author ? ` · ${c.source.author}` : ''}{c.source.license ? ` · ${c.source.license}` : ''}{c.adapted ? ' · adaptado pelo Claude' : ''}</p>}
            <div className={'read' + (lxOn ? ' lxon' : '')} style={{ fontFamily: lang.font ? `${lang.font}, var(--font-read)` : undefined }} dir={lang.rtl ? 'rtl' : 'ltr'} lang={code}>
              {toks.map((ts, pi) => (
                <div key={pi} className="mb-5">
                  <p className="m-0">
                    {ts.map((st, si) => { const on = speaking === `p${pi}s${si}`, sent = sents[pi][si]; return (<span key={si}>
                      <span data-s={`p${pi}s${si}`} className={'rounded transition-colors duration-200 ' + (on ? 'bg-ysoft shadow-[0_0_0_3px_var(--ysoft)]' : '')} onKeyDown={e => { const el = e.target as HTMLElement; if ((e.key === 'Enter' || e.key === ' ') && el.dataset.w) { e.preventDefault(); tap(el.dataset.w, sent) } }}>
                      {st.map((t, i) => t.word
                        ? <span key={i} data-w={t.t} tabIndex={0} onClick={() => tap(t.t, sent)} className={'w' + (lxOn ? wordClass(d, t.t) : (recyc.has(norm(t.t)) ? ' rc' : '')) + (glossSet.has(norm(t.t)) ? ' g' : '') + (d.marked.has(norm(t.t)) ? ' on' : '')}>{t.t}</span>
                        : <span key={i}>{t.t}</span>)}
                      </span>{si < ts.length - 1 ? ' ' : ''}</span>) })}
                  </p>
                  {show.tr && c.paragraphs_translit?.[pi] && <p className="text-[15px] text-muted font-sans m-0 mt-1" dir="ltr">{c.paragraphs_translit[pi]}</p>}
                  {show.pt && c.paragraphs_pt?.[pi] && <p className="text-[15px] text-muted font-sans m-0 mt-1" dir="ltr">{c.paragraphs_pt[pi]}</p>}
                  {inText[pi] && (() => { const card = d.cards.find(x => x.id === inText[pi]); return card ? <InTextReview key={card.id} card={card} code={code} /> : null })()}
                </div>
              ))}
            </div>
            <TextAnalysis key={c.id + (c.adapted ? 'a' : 'o')} title={c.title} paragraphs={c.paragraphs} />
            {c.questions.length > 0 && (
              <div className="panel mt-7" dir="ltr">
                <h2 className="display text-[21px] mb-2">Depois de ler</h2>
                <ol className="pl-5 font-read text-[18px] mb-3" style={{ fontFamily: lang.font }}>{c.questions.map((q, i) => <li key={i} className="mb-1.5">{q}</li>)}</ol>
                <RecastBox ctx={`Answers to comprehension questions about the text "${c.title}": ${c.questions.join(' | ')}`} initial={c.answer || ''} onChange={t => { c.answer = t; saveCur() }} placeholder="Responda no idioma…" />
              </div>
            )}
            <div className="flex gap-2 mt-6" dir="ltr"><button className="btn y" disabled={ask.busy} onClick={finish}>Concluir leitura</button>
              <button className="btn ghost" onClick={() => { d.cur = null; d.marked = new Set(); saveCur(); bump() }}>Descartar</button></div>
          </article>
          <aside className="flex flex-col gap-3.5 sticky max-[900px]:static max-[900px]:order-first" style={{ top: 'calc(env(safe-area-inset-top,0px) + 80px)' }}>
            <div className="panel">
              <div className="text-sm text-muted">Cobertura</div>
              <div className="display num text-[52px]" style={{ color: cov < 0.95 ? 'var(--red)' : cov >= 0.98 ? 'var(--ok)' : undefined }}>{pct}%</div>
              <div className="relative h-3 bg-c0 rounded-md my-3">
                <motion.b className="absolute inset-y-0 left-0 bg-ink rounded-md" animate={{ width: `${Math.max(0, Math.min(100, (cov - 0.85) / 0.15 * 100))}%` }} />
                <i className="absolute -top-1.5 -bottom-1.5 w-0.5 bg-red" style={{ left: `${(0.98 - 0.85) / 0.15 * 100}%` }} />
              </div>
              <div className="flex justify-between text-sm text-muted"><span>85%</span><span>meta 98%</span><span>100%</span></div>
              <p className="text-sm mt-2.5">{all.length} palavras · {unk} desconhecidas · {d.marked.size} marcadas</p>
              <p className="text-sm text-muted">{cov < 0.95 ? 'Difícil demais: o próximo virá mais fácil.' : cov >= 0.98 ? 'Zona ideal de input compreensível.' : 'Perto do ideal.'}</p>
              {mapEst && <p className="text-sm text-muted mt-2 pt-2 border-t border-line">Pelo seu mapa de palavras, a estimativa era <b className="text-ink num">{(mapEst.cov * 100).toFixed(1).replace('.', ',')}%</b> ({mapEst.fresh} palavras nunca vistas com o app).</p>}
              {bands && bands.n > 0 && <p className="text-sm text-muted mt-2">{bands.t0} frases já suas · {bands.t1} com 1 nova · {bands.t2} com 2 · {bands.t3} com 3 ou mais. {tBandsLine(bands, d.lex.size + d.cards.length)}</p>}
            </div>
            <div className="panel">
              <h3 className="font-bold mb-2">Marcadas</h3>
              <div className="flex flex-wrap gap-1.5">{[...d.marked].map(m => <button key={m} className="chip mark" onClick={() => { d.marked.delete(m); saveCur(); bump() }}>{m} ×</button>)}</div>
              {!d.marked.size && <p className="text-sm text-muted">Toque nas palavras que você não conhece. Pontilhado: tem glosa. Com as cores do léxico: fundo azul é nova, sublinhado âmbar é aprendendo (mais grosso, mais recente).</p>}
            </div>
            <LexLegend text={c.paragraphs.join('\n')} on={lxOn} setOn={setLxOn} />
          </aside>
        </div>
      )}

      <AnimatePresence>{sheet && <WordSheet key={sheet.w + sheet.s} w={sheet.w} s={sheet.s} gloss={g} focus={mode === 'frase' ? 'frase' : undefined} onClose={() => setSheet(null)} onGloss={it => { c?.glossary.push(it); saveCur(); bump() }} />}</AnimatePresence>
      {sheet && <div className="h-[70vh]" />}
    </div></div>
  )
}
