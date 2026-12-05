import type React from 'react'
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { sentences, tokenize, norm } from '../lib/text'
import { app, L, saveLex, bump } from '../state'
import { wordStatus, setStatus, clearStatus, link, counts, listRows, ST_NAME, type St, type Origin } from '../lib/lexicon'
import { profile } from '../lib/words'
import { logEvent } from '../lib/events'
import { byCode } from '../lib/languages'
import { glossPrompt } from '../lib/prompts'
import { speak, canSpeak } from '../lib/claude'
import { useAsk, useCaps } from '../ui'
import { WordXRay, SentXRay, SentExplosion } from './XRay'
import { loadPack, wordInfo, infoLine, realOf, lemmaOf, type PackIx } from '../data/lang/pack'
import { humanCredit, loadHuman, playHuman, type HumanClip } from '../data/lang/human'
import { loadLex, lexInfo, senseLine, type LexIx } from '../data/lang/lex'
import { liveVoices, speakHere, wordAudio, type LiveClip } from '../lib/corpus/client'
import { attribution } from '../lib/corpus/sources'
import type { WordRecording } from '../lib/corpus/types'

/** W10 (Kaikki + Tatoeba): gênero, plural e IPA do lema e uma frase real com tradução, sem gastar nada. */
export function usePack(code: string) {
  const [ix, setIx] = useState<PackIx | null>(null)
  useEffect(() => { let live = true; setIx(null); loadPack(code).then(x => { if (live) setIx(x) }).catch(() => {}); return () => { live = false } }, [code])
  return ix
}

/** D-77: manifesto das gravações humanas deste idioma. Uma busca por sessão. */
export function useHumanMap(code: string) {
  const [map, setMap] = useState<Map<number, HumanClip> | null>(null)
  useEffect(() => {
    let live = true
    setMap(null)
    loadHuman(code).then(m => { if (live) setMap(m) })
    return () => { live = false }
  }, [code])
  return map
}

function HumanLine({ code, id }: { code: string; id: number }) {
  const clip = useHumanMap(code)?.get(id)
  const [miss, setMiss] = useState(false)
  if (!clip) return null
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 ml-1">
      <button type="button" className="btn sm" onClick={async () => setMiss(!(await playHuman(code, clip)))}>▶ Gravação</button>
      <a className="text-muted underline" href={`https://tatoeba.org/sentences/show/${id}`} target="_blank" rel="noopener noreferrer">{humanCredit(clip)}</a>
      {miss && <span className="text-muted">O áudio não carregou.</span>}
    </span>
  )
}

/** W18 (I-21): sentidos, colocações e registro do lema; arquivo à parte, baixado na primeira ficha aberta. */
export function useLex(code: string) {
  const [ix, setIx] = useState<LexIx | null>(null)
  useEffect(() => { let live = true; setIx(null); loadLex(code).then(x => { if (live) setIx(x) }).catch(() => {}); return () => { live = false } }, [code])
  return ix
}

export function PackFacts({ w, alt, code, s }: { w: string; alt?: string; code: string; s?: string }) {
  const ix = usePack(code), lx = useLex(code), lang = byCode(code)
  if (!ix && !lx) return null
  const keys = [w, alt].filter(Boolean) as string[]
  const info = ix ? keys.map(k => wordInfo(ix, k)).find(Boolean) || null : null
  const real = ix ? keys.flatMap(k => realOf(ix, k)).filter(r => r.text !== s)[0] : undefined
  const lex = lx ? lexInfo(lx, ...keys.map(k => (ix ? lemmaOf(ix, k)?.lemma : undefined)), ...keys) : null
  if (!info && !real && !lex) return null
  return (
    <div className="mt-2 text-sm flex flex-col gap-1">
      {info && <p className="m-0 font-read" style={{ fontFamily: lang.font }} lang={code}>{infoLine(info, code)}</p>}
      {lex?.reg || lex?.cefrj ? <p className="m-0 flex flex-wrap gap-1.5">{lex.reg && <span className="chip">{lex.reg}</span>}{lex.cefrj && !info?.cefr && <span className="chip">{lex.cefrj} (CEFR-J)</span>}</p> : null}
      {lex && lex.senses.length > 0 && <p className="m-0"><span className="text-muted">Sentidos: </span>{senseLine(lex.senses)}</p>}
      {lex && lex.colloc.length > 0 && <p className="m-0"><span className="text-muted">Combina com: </span><span className="font-read" style={{ fontFamily: lang.font }} lang={code}>{lex.colloc.join(' · ')}</span></p>}
      {real && <div className="m-0">
        <span className="text-muted">Frase real: </span><span className="font-read" style={{ fontFamily: lang.font }} lang={code}>{real.text}</span>
        <span className="text-muted"> · {real.trLang === 'pt' ? 'PT' : 'EN'}: {real.tr}</span>
        <a className="text-muted underline ml-1" href={real.url} target="_blank" rel="noopener noreferrer">{attribution(real.ref)}</a>
        <HumanLine code={code} id={real.id} />
      </div>}
    </div>
  )
}

const PROV: Record<string, string> = { forvo: 'Forvo', wikimedia: 'Wikimedia', tatoeba: 'Tatoeba', shtooka: 'Shtooka', 'en-audio': 'UK/US' }

/** W20: pronúncia gravada no corpus. No site, "Outras vozes" toca o link e não guarda o arquivo (D-80, D-87). */
export function WordVoice({ code, w, alt }: { code: string; w: string; alt?: string }) {
  const ix = usePack(code)
  const [recs, setRecs] = useState<WordRecording[]>([])
  const [live, setLive] = useState<LiveClip[] | null>(null)
  const [note, setNote] = useState('')
  const [miss, setMiss] = useState(false)
  const [busy, setBusy] = useState(false)
  const key = (ix && (lemmaOf(ix, alt || w)?.lemma || lemmaOf(ix, w)?.lemma)) || alt || w
  useEffect(() => { let on = true; setRecs([]); setLive(null); setNote(''); setMiss(false); wordAudio(code, key).then(r => { if (on) setRecs(r) }); return () => { on = false } }, [code, key])
  const r = recs[0]
  const here = speakHere()
  if (!r && !here) return null
  const play = async (src: string) => {
    try { await new Audio(src).play(); setMiss(false) }
    catch { setMiss(true) }
  }
  async function more() {
    setBusy(true)
    const j = await liveVoices(code, key)
    setLive(j.items)
    setNote(j.providers.filter(p => !p.ok && p.detail).map(p => `${PROV[p.id] || p.id}: ${p.detail}`).join(' · '))
    setBusy(false)
  }
  return (
    <div className="m-0 mt-2 text-sm flex flex-col gap-1.5">
      {r && <p className="m-0 flex flex-wrap items-center gap-1.5">
        <button type="button" className="btn sm" onClick={() => play(r.src)}>▶ Falante nativo</button>
        <a className="text-muted underline" href={r.url} target="_blank" rel="noopener noreferrer">Lingua Libre · voz: {r.author || r.speaker || 'anônimo'} ({r.license})</a>
      </p>}
      {here && <p className="m-0 flex flex-wrap items-center gap-1.5">
        <button type="button" className="btn sm" disabled={busy} onClick={more}>{busy ? 'Buscando…' : 'Outras vozes'}</button>
        {live?.map(c => <span key={c.url} className="inline-flex items-center gap-1">
          <button type="button" className="btn sm" onClick={() => play(c.url)}>▶ {PROV[c.provider]}</button>
          {c.page ? <a className="text-muted underline" href={c.page} target="_blank" rel="noopener noreferrer">{c.user || 'anônimo'} ({c.lic})</a> : <span className="text-muted">{c.user || 'anônimo'} ({c.lic})</span>}
        </span>)}
        {note && <span className="text-muted">{note}</span>}
        {live && !live.length && !note && <span className="text-muted">Nenhuma gravação nesses provedores.</span>}
      </p>}
      {miss && <p className="m-0 text-muted">O áudio não carregou.</p>}
    </div>
  )
}

export interface Gloss { w: string; lemma?: string; gloss?: string; pt?: string; translit?: string }

/** Explicações já pedidas nesta sessão (idioma | palavra | frase): tocar de novo não gasta outra chamada. */
const EXPLAINED = new Map<string, Gloss>()

/** Tradução de dicionário, sem IA: sentidos em português do lema (camada léxica, OpenWN-PT/Wiktionary). */
export function useDictPt(code: string, w: string, alt?: string): { pt: string; pos?: string } | null {
  const ix = usePack(code), lx = useLex(code)
  if (!lx) return null
  const lemma = ix ? (lemmaOf(ix, alt || w)?.lemma || lemmaOf(ix, w)?.lemma) : undefined
  const info = lexInfo(lx, lemma, alt, w)
  const pt = info?.senses.filter(x => x[2] === 'pt').slice(0, 2) || []
  if (!pt.length) return null
  return { pt: pt.map(x => x[1].slice(0, 3).join(', ')).join('; '), pos: POS_NAME[pt[0][0]] }
}
const POS_NAME: Record<string, string> = { N: 'substantivo', V: 'verbo', A: 'adjetivo', D: 'advérbio', P: 'preposição', C: 'conjunção', R: 'pronome' }

/**
 * Painel inferior ao tocar numa palavra (Ler e Ouvir).
 * Ouvir a palavra e a frase não gasta nada. Palavras novas já vêm explicadas (glossário pré-carregado);
 * as demais só chamam o Claude se você pedir: explicação rápida, Raio-X da palavra ou da frase.
 */
export function WordSheet({ w, s, gloss, onClose, onGloss, host, save, children, focus, auto }: {
  w: string; s: string; gloss?: Gloss | null; onClose: () => void; onGloss?: (g: Gloss) => void; host?: any; save?: () => void; children?: React.ReactNode
  /** Texto sem glossário pronto (falas do jogo, tarefas): pede a explicação no contexto sozinho, sem esperar o clique. */
  auto?: boolean
  /** 'frase': abre direto na explosão da frase (modo "Toque explode a frase" do Ler). */
  focus?: 'frase'
}) {
  const code = app.global.current, lang = byCode(code), lv = L(code).prof.level
  // glossário ou explicação com lema: a forma fica ligada ao lema no léxico
  useEffect(() => { if (gloss?.lemma && link(L(code), w, gloss.lemma, { g: gloss.pt })) saveLex(code) }, [w, gloss?.lemma])
  const caps = useCaps(), gl = useAsk()
  const ck = `${code}|${norm(w)}|${s}`
  async function explain() {
    const hit = EXPLAINED.get(ck); if (hit) { onGloss?.(hit); return }
    const j = await gl.run<any>(glossPrompt(code, lv, [{ w, s }]), 'quick')
    const it = j?.items?.[0]; if (it) { const g = { ...it, w }; EXPLAINED.set(ck, g); onGloss?.(g) }
  }
  const has = !!(gloss?.gloss || gloss?.pt)
  // tentativa automática feita: se falhou (limite, JSON incompleto), o botão volta para tentar de novo
  const [tried, setTried] = useState(false)
  useEffect(() => { if (auto && !has && (caps.ai || EXPLAINED.has(ck))) void explain().finally(() => setTried(true)) }, [auto, has, !!caps.ai, ck])
  const dict = useDictPt(code, w, gloss?.lemma)
  const say = (t: string, r = 0.85) => speak([{ text: t }], code, r)
  return (
    <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: .16 }}
      className="fixed inset-x-0 bottom-0 z-[49] bg-raise border-t border-line rounded-t-[16px] shadow-[var(--pop)] gut pt-5 before:absolute before:left-1/2 before:-translate-x-1/2 before:top-2 before:w-10 before:h-1 before:rounded-full before:bg-line2" style={{ paddingBottom: 'calc(16px + env(safe-area-inset-bottom,0px))' }}>
      <div className="max-w-[760px] mx-auto relative max-h-[72vh] overflow-auto pr-1">
        <button className="absolute right-0 -top-2 w-11 h-11 text-2xl text-muted" aria-label="Fechar" onClick={onClose}>×</button>
        <div className="flex flex-wrap items-baseline gap-x-3 pr-12">
          <span className="font-read text-[24px] font-semibold" style={{ fontFamily: lang.font }} lang={code}>{gloss?.lemma || w}</span>
          {gloss?.translit && <span className="text-muted">{gloss.translit}</span>}
        </div>
        <PackFacts w={w} alt={gloss?.lemma} code={code} s={s} />
        <WordVoice code={code} w={w} alt={gloss?.lemma} />
        {canSpeak() && <div className="flex flex-wrap gap-2 mt-2">
          <button className="btn sm" onClick={() => say(w, 0.8)}>▶ Palavra</button>
          {s && <button className="btn sm" onClick={() => say(s)}>▶ Frase</button>}
          {s && <button className="btn sm ghost" onClick={() => say(s, 0.7)}>▶ Frase devagar</button>}
        </div>}
        {has ? <div className="mt-2">{gloss!.gloss && <p className="my-1">{gloss!.gloss}</p>}{gloss!.pt && <p className="text-sm text-muted">PT: {gloss!.pt}</p>}</div>
          : <div className="mt-2">
            {dict && <p className="my-1"><span className="text-muted text-sm">{dict.pos ? `${dict.pos} · ` : ''}dicionário: </span><b>{dict.pt}</b></p>}
            {auto && caps.ai ? <p className="text-sm text-muted">{gl.busy || !tried ? 'Explicando a palavra nesta frase…' : ''}</p>
              : auto ? <p className="text-sm text-muted">{dict ? 'A explicação no contexto da frase vem' : 'A tradução e a explicação vêm'} do Claude, que só responde com o app aberto no claude.ai.</p>
              : <p className="text-sm text-muted">Sem explicação pronta: pelo seu nível esta palavra provavelmente já é conhecida.</p>}
            {(!auto || !caps.ai || (tried && !gl.busy)) && <button className="btn sm mt-1.5" disabled={gl.busy || !caps.ai} onClick={explain}>{gl.busy ? 'Explicando…' : 'Explicar rápido'}</button>}{gl.node}</div>}
        <StatusPicker w={w} />
        {children}
        {focus === 'frase' && s && <div className="mt-4 pt-3 border-t border-line"><h3 className="font-bold mb-2">Explosão da frase</h3><SentExplosion sentence={s} auto host={host} /></div>}
        <div className="mt-4 pt-3 border-t border-line flex flex-col gap-4">
          <WordXRay word={w} sentence={s} host={host} save={save} />
          {s && <div><div className="text-sm text-muted mb-1 font-read" style={{ fontFamily: lang.font }} lang={code}>“{s}”</div>
            {focus !== 'frase' && <div className="mb-3"><SentExplosion sentence={s} host={host} /></div>}
            <SentXRay sentence={s} host={host} save={save} /></div>}
        </div>
      </div>
    </motion.div>
  )
}

// ---------- Painel global + texto tocável (usado em Falar e escrever e onde mais precisar) ----------
type SheetReq = { w: string; s: string; gloss?: Gloss | null; host?: any; save?: () => void; onGloss?: (g: Gloss) => void; auto?: boolean }
let current: SheetReq | null = null
const subs = new Set<() => void>()
export const openSheet = (r: SheetReq | null) => { current = r; subs.forEach(f => f()) }
/** Painel aberto? Esc fecha o painel antes de fechar a tela de baixo. */
export const sheetOpen = () => current !== null
export function SheetHost() {
  const [, set] = useState(0)
  useEffect(() => { const f = () => set(x => x + 1); subs.add(f); return () => { subs.delete(f) } }, [])
  const v = app.view + app.global.current
  useEffect(() => { if (current) openSheet(null) }, [v])
  return <><AnimatePresence>{current && <WordSheet key={current.w + current.s} {...current} onClose={() => openSheet(null)} onGloss={g => { current?.onGloss?.(g); if (current) openSheet({ ...current, gloss: g }) }} />}</AnimatePresence>{current && <div className="h-[70vh]" />}</>
}

/** Texto no idioma-alvo em que cada palavra abre o painel (ouvir, explicar sob demanda). */
export function TapText({ text, host, save, glossFor, code = app.global.current, onWord, className = '', as: Tag = 'p' }: { text: string; host?: any; save?: () => void; glossFor?: (w: string) => Gloss | undefined; code?: string; onWord?: (word: string) => void; className?: string; as?: any }) {
  const lang = byCode(code)
  const tap = (w: string, s: string) => onWord ? onWord(w) : openSheet({ w, s, host, save, gloss: glossFor?.(w), auto: true })
  const ss = useMemo(() => sentences(String(text || ''), code).map(s => ({ s, ts: tokenize(s, code) })), [text, code])
  return <Tag className={'font-read ' + className} dir={lang.rtl ? 'rtl' : 'ltr'} lang={code} style={{ fontFamily: lang.font }}>
    {ss.map(({ s, ts }, si) => <span key={si}>{ts.map((t, k) => t.word
      ? <span key={k} tabIndex={0} className={'w' + (glossFor?.(t.t) ? ' g' : '')} onClick={() => tap(t.t, s)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(t.t, s) } }}>{t.t}</span>
      : <span key={k}>{t.t}</span>)}{si < ss.length - 1 ? ' ' : ''}</span>)}
  </Tag>
}

/** Botão ▶ para ouvir um trecho (voz do Claude ou do sistema). */
export function Say({ text, rate = 1, label = '▶', className = 'btn sm ghost' }: { text: string; rate?: number; label?: string; className?: string }) {
  useCaps()
  if (!canSpeak() || !text) return null
  return <button type="button" className={className} aria-label="Ouvir" onClick={() => speak([{ text: text.replace(/\*\*/g, '') }], app.global.current, rate)}>{label}</button>
}

// ---------- Léxico com estados (W03) ----------
const ST_SHORT: Record<St, string> = { 0: 'Nova', 1: '1', 2: '2', 3: '3', 4: 'Conhecida', 5: 'Ignorar' }

/** Escolha do estado da palavra (LUTE/LingQ): nova, aprendendo 1–3, conhecida, ignorada. */
export function StatusPicker({ w }: { w: string }) {
  const code = app.global.current, d = L(code)
  const [, set] = useState(0)
  const k = norm(w)
  if (!k) return null
  const st = wordStatus(d, w), e = d.lx?.[k], manual = e?.s !== undefined
  const pick = (s: St) => { const from = st; setStatus(d, w, s); saveLex(code); bump(); set(x => x + 1); logEvent({ kind: 'mark_word', modality: 'read', result: 'done', item: k, src: 'lexico', meta: { st: s, from } }, code) }
  const auto = () => { clearStatus(d, w); saveLex(code); bump(); set(x => x + 1) }
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">Estado</span>
        <span className="seg flex-wrap" role="group" aria-label="Estado da palavra no léxico">
          {([0, 1, 2, 3, 4, 5] as St[]).map(s => <button key={s} aria-pressed={st === s} title={ST_NAME[s]} onClick={() => pick(s)}>{ST_SHORT[s]}</button>)}
        </span>
        {manual && <button className="btn sm ghost" onClick={auto} title="Volta a seguir o card e as leituras">Automático</button>}
      </div>
      <p className="text-[13px] text-muted mt-1 mb-0">
        {manual ? 'Escolhido por você.' : st === 0 ? 'Ainda não vista com o app.' : st <= 3 ? 'Pelo card de revisão.' : 'Lida sem marcar.'}
        {e?.l && e.l !== k ? <> Forma de <b lang={code}>{e.l}</b>{wordStatus(d, e.l) !== st ? ` (lema: ${ST_NAME[wordStatus(d, e.l)]})` : ''}.</> : ''}
        {e?.r ? <> Registro: {e.r}.</> : ''}
      </p>
    </div>
  )
}

/** Cores do léxico ligadas/desligadas (preferência deste navegador). */
export function useLexColors(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(() => { try { return localStorage.getItem('idiomas:lxon') !== '0' } catch { return true } })
  return [on, (v: boolean) => { setOn(v); try { localStorage.setItem('idiomas:lxon', v ? '1' : '0') } catch { /* sem storage */ } }]
}

/** Legenda + distribuição de estados no texto aberto e no léxico inteiro. */
export function LexLegend({ text, on, setOn }: { text: string; on: boolean; setOn: (v: boolean) => void }) {
  const code = app.global.current, d = L(code)
  const p = useMemo(() => profile(d, text, code), [text, code, app.v])
  const all = useMemo(() => counts(d), [code, app.v])
  const pct = (n: number) => (p.total ? Math.round(n / p.total * 100) : 0)
  const [open, setOpen] = useState(false)
  const bar: [St | 'l', string, number][] = [[4, 'var(--c0)', p.by[4] + p.by[5]], ['l', 'light-dark(#d97706, #f59e0b)', p.by[1] + p.by[2] + p.by[3]], [0, 'color-mix(in oklab, var(--blue) 45%, transparent)', p.by[0]]]
  return (
    <div className="panel">
      <div className="flex justify-between items-center gap-2"><h3 className="font-bold">Léxico neste texto</h3>
        <label className="text-sm flex items-center gap-1.5"><input type="checkbox" checked={on} onChange={e => setOn(e.target.checked)} /> cores</label></div>
      <div className="flex h-2.5 rounded-md overflow-hidden my-2.5 bg-c0">{bar.map(([k, c, n]) => n > 0 && <i key={String(k)} style={{ width: pct(n) + '%', background: c }} />)}</div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 lxon">
        <span className="lxkey"><i className="w lx s0" />nova {p.by[0]}</span>
        <span className="lxkey"><i className="w lx s1" />aprendendo {p.by[1] + p.by[2] + p.by[3]}</span>
        <span className="lxkey"><i className="border border-line" />conhecida {p.by[4]}</span>
        {p.by[5] > 0 && <span className="lxkey">ignorada {p.by[5]}</span>}
      </div>
      <p className="text-[13px] text-muted mt-2 mb-0">No idioma todo: {all[4]} conhecidas, {all[1] + all[2] + all[3]} aprendendo, {all[5]} ignoradas. Toque numa palavra para mudar o estado.</p>
      <button className="btn sm ghost mt-2" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Fechar o léxico' : 'Abrir o léxico inteiro'}</button>
      {open && <LexBrowser />}
    </div>
  )
}

const ORIGIN: Record<Origin, string> = { manual: 'escolhido por você', card: 'pelo card', lido: 'lida sem marcar', lema: 'pelo lema', nova: '' }
const BANDS = [['all', 'Todas'], ['learning', 'Aprendendo'], ['known', 'Conhecidas'], ['ignored', 'Ignoradas'], ['manual', 'Escolhidas']] as const

/** O léxico inteiro do idioma: busca, filtro por estado e mudança em lote (LUTE: lista de termos). */
export function LexBrowser() {
  const code = app.global.current, d = L(code), lang = byCode(code)
  const [band, setBand] = useState<(typeof BANDS)[number][0]>('all')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [, tick] = useState(0)
  const { rows, total } = listRows(d, { band, q, limit: 150 })
  const apply = (s: St | 'auto', keys: string[]) => {
    keys.forEach(k => { const from = wordStatus(d, k); if (s === 'auto') clearStatus(d, k); else setStatus(d, k, s); logEvent({ kind: 'mark_word', modality: 'read', result: 'done', item: k, src: 'lexico', meta: { st: s === 'auto' ? -1 : s, from, lote: keys.length > 1 } }, code) })
    saveLex(code); bump(); setSel(new Set()); tick(x => x + 1)
  }
  const toggle = (k: string) => setSel(x => { const n = new Set(x); if (n.has(k)) n.delete(k); else n.add(k); return n })
  return (
    <div className="mt-3 pt-3 border-t border-line">
      <input className="input" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar forma, lema ou glosa…" aria-label="Buscar no léxico" />
      <span className="seg flex-wrap mt-2" role="group" aria-label="Filtrar por estado">{BANDS.map(([k, t]) => <button key={k} aria-pressed={band === k} onClick={() => { setBand(k); setSel(new Set()) }}>{t}</button>)}</span>
      <p className="text-[13px] text-muted my-2">{total} {total === 1 ? 'palavra' : 'palavras'}{total > rows.length ? `, mostrando as ${rows.length} mexidas por último` : ''}.</p>
      {sel.size > 0 && <div className="flex flex-wrap gap-1.5 items-center mb-2 text-sm"><b>{sel.size} selecionadas:</b>
        <button className="btn sm ghost" onClick={() => apply(4, [...sel])}>Conhecidas</button>
        <button className="btn sm ghost" onClick={() => apply(5, [...sel])}>Ignorar</button>
        <button className="btn sm ghost" onClick={() => apply(0, [...sel])}>Novas</button>
        <button className="btn sm ghost" onClick={() => apply('auto', [...sel])}>Automático</button></div>}
      <ul className="max-h-[340px] overflow-auto m-0 p-0 list-none lxon">
        {rows.map(r => <li key={r.k} className="flex items-start gap-2 py-1.5 border-b border-line text-sm">
          <input type="checkbox" className="mt-1" checked={sel.has(r.k)} onChange={() => toggle(r.k)} aria-label={'Selecionar ' + r.k} />
          <div className="flex-1 min-w-0">
            <span className={'w lx s' + r.st + ' font-read text-[16px]'} lang={code} dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }}>{r.k}</span>
            {r.l && r.l !== r.k && <span className="text-muted"> ← <span lang={code} style={{ fontFamily: lang.font }}>{r.l}</span></span>}
            {r.g && <span className="text-muted"> · {r.g}</span>}
            <div className="text-[12px] text-muted">{ST_NAME[r.st]}{ORIGIN[r.origin] ? ' · ' + ORIGIN[r.origin] : ''}{r.r ? ' · ' + r.r : ''}</div>
          </div>
        </li>)}
      </ul>
      {!rows.length && <p className="text-sm text-muted">Nada aqui ainda.</p>}
    </div>
  )
}
