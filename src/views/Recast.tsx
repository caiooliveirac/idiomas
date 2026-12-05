import { useState } from 'react'
import { app, L, saveProf, day, saveDay, addCards, bump, focusLangs } from '../state'
import { langName } from '../lib/polyglot'
import { ERROR_CATS, recastPrompt } from '../lib/prompts'
import { wordDiff, today } from '../lib/text'
import { useAsk, Mic } from '../ui'
import { TapText, Say } from './WordSheet'
import { logEvent } from '../lib/events'
import { useSessionHold } from '../lib/sessionGuard'
import { gravarRascunho, lerRascunho } from '../lib/rascunho'

interface RecastRes { recast: string; natural?: string; errors?: { orig: string; fix: string; cat: string; hint: string; src?: string }[]; praise?: string; comment?: string; chunks?: { t: string; pt: string }[]; cefr?: string; used?: string[] }

/** Caixa de produção com recast: texto ou fala, correção mínima, versão nativa, erros categorizados que alimentam as lacunas. */
export default function RecastBox({ ctx, speech, initial = '', onChange, placeholder, draftKey, where }: { ctx: string; speech?: boolean; initial?: string; onChange?: (t: string) => void; placeholder?: string; draftKey?: string; where?: string }) {
  const [txt, setTxt] = useState(() => initial || lerRascunho(app.global.current, draftKey))
  const [res, setRes] = useState<RecastRes | null>(null)
  const [made, setMade] = useState(0)
  const [re, setRe] = useState<null | { t: string; done: boolean }>(null)
  const ask = useAsk()
  const code = app.global.current, d = L()
  const set = (t: string) => { setTxt(t); onChange?.(t); gravarRascunho(code, draftKey, t) }
  const words = (txt.match(/\p{L}+/gu) || []).length
  // W22: texto ainda sem recast (ou recast a caminho) é sessão em andamento; em Ler/Cenas (sem rascunho) segura ao editar ou pedir recast
  // a reescrita de memória não tem rascunho: segura a atualização até comparar ou sair dela
  useSessionHold('escrita', ask.busy || (!!txt.trim() && !res && (!!draftKey || txt !== initial)) || (!!res && !!re && !re.done && !!re.t.trim()))

  async function go() {
    if (words < 4) { ask.setMsg('Escreva ou fale pelo menos uma ou duas frases.'); return }
    const j = await ask.run<RecastRes>(recastPrompt(code, d.prof.level, ctx, txt, !!speech, focusLangs().filter(l => l.code !== code).map(l => l.pt)))
    if (!j) return
    const p = d.prof
    ;(j.errors || []).forEach(e => {
      const c = ERROR_CATS.includes(e.cat) ? e.cat : 'Outro'
      p.gaps[c] = (p.gaps[c] || 0) + 1
      const src = String(e.src || '').toLowerCase().slice(0, 3)
      if (c === 'Interferência de outra língua' && src && src !== code) { p.interf = p.interf || {}; p.interf[src] = (p.interf[src] || 0) + 1 }
      p.gapEx.unshift({ cat: c, orig: e.orig, fix: e.fix, date: today() })
    })
    p.gapEx = p.gapEx.slice(0, 50); saveProf()
    day().outputs++; saveDay(); setRes(j); gravarRascunho(code, draftKey, '');
    logEvent({ kind: 'output_recast', modality: speech ? 'speak' : 'write', result: (j.errors || []).length ? 'partial' : 'ok', n: words, src: 'recast', meta: { ...(where ? { where } : {}), errors: (j.errors || []).length, cats: [...new Set((j.errors || []).map(e => (ERROR_CATS.includes(e.cat) ? e.cat : 'Outro')))].join('|'), used: [...new Set((j.used || []).filter(c => ERROR_CATS.includes(c) && c !== 'Outro' && c !== 'Interferência de outra língua'))].join('|') } }, code)
    setMade(0); setRe(null); bump()
  }

  return (
    <div>
      <textarea className="input" rows={7} value={txt} placeholder={placeholder || 'Escreva no idioma, ou toque em Falar.'} onChange={e => set(e.target.value)} />
      <div className="flex flex-wrap items-center justify-between gap-3 mt-2">
        <div className="flex items-center gap-3"><Mic value={txt} onText={set} /><span className="text-sm text-muted num">{words} palavras</span></div>
        <button className="btn" disabled={ask.busy || !d} onClick={go}>{ask.busy ? 'Corrigindo…' : 'Recast'}</button>
      </div>
      {ask.node}
      {res && re && (
        <div className="panel mt-3 font-sans">
          <h2 className="display text-[21px]">Reescrever de memória</h2>
          <p className="text-sm text-muted mb-2">Sem olhar a correção, escreva (ou fale) de novo o seu texto já corrigido. Recuperar a forma certa da memória fixa mais do que reler (efeito de testagem; hipótese do output de Swain).</p>
          {!re.done ? <><textarea className="input" rows={6} lang={code} value={re.t} onChange={e => setRe({ ...re, t: e.target.value })} placeholder="Reescreva aqui…" />
            <div className="flex flex-wrap gap-2 mt-2"><Mic value={re.t} onText={t => setRe({ ...re, t })} /><button className="btn" disabled={!re.t.trim()} onClick={() => { setRe({ ...re, done: true }); day().outputs++; saveDay(); logEvent({ kind: 'output_recast', modality: 'write', result: 'done', src: 'recast', meta: { mode: 'reescrita', ...(where ? { where } : {}) } }, code) }}>Comparar</button><button className="btn ghost" onClick={() => setRe(null)}>Ver a correção de novo</button></div></>
            : (() => { const df = wordDiff(String(res.recast || ''), re.t); const ok = df.filter(x => x.op === 'eq').length, n = df.filter(x => x.op !== 'ins').length || 1; return <>
              <div className="flex justify-between items-baseline"><b>Comparado com o recast</b><span className="display num text-[32px]" style={{ color: ok / n >= .9 ? 'var(--ok)' : undefined }}>{Math.round(100 * ok / n)}%</span></div>
              <p className="diff font-read text-[18px] mt-2">{df.map((x, i) => x.op === 'eq' ? <span key={i}>{x.t} </span> : x.op === 'del' ? <ins key={i}>{x.t} </ins> : <del key={i}>{x.t} </del>)}</p>
              <p className="text-sm text-muted">Verde: o que faltou ou mudou. Riscado: o que não estava no recast.</p>
              <button className="btn sm mt-2" onClick={() => setRe(null)}>Voltar ao recast</button></> })()}
        </div>
      )}
      {res && !re && (
        <div className="panel mt-3 font-sans">
          <div className="flex justify-between items-center"><h2 className="display text-[21px]">Recast</h2>{res.cefr && <span className="tag">{res.cefr}</span>}</div>
          <p className="diff font-read text-[18px] mt-2">{wordDiff(txt, String(res.recast || '')).map((x, i) => x.op === 'eq' ? <span key={i}>{x.t} </span> : x.op === 'del' ? <del key={i}>{x.t} </del> : <ins key={i}>{x.t} </ins>)}</p>
          <div className="flex flex-wrap gap-2 mt-2"><Say text={String(res.recast || '')} label="▶ Ouvir o recast" /><button className="btn sm ghost" onClick={() => setRe({ t: '', done: false })}>Reescrever de memória</button></div>
          {res.natural && <><h3 className="font-bold mt-4 flex items-center gap-2">Como um nativo diria <Say text={res.natural} label="▶ Ouvir" /><Say text={res.natural} rate={0.75} label="▶ Devagar" /></h3><TapText text={res.natural} className="text-[18px]" /><p className="text-sm text-muted">Toque numa palavra para ouvir ou entender. Ouça e repita a frase inteira em voz alta (shadowing).</p></>}
          {res.praise && <p className="border-l-[3px] border-l-y pl-3 text-sm text-muted mt-3">{res.praise}</p>}
          {res.comment && <p className="text-sm mt-2">{res.comment}</p>}
          {(res.errors || []).length > 0 ? (
            <><h3 className="font-bold mt-4">{res.errors!.length} {res.errors!.length === 1 ? 'erro' : 'erros'}</h3>
              {res.errors!.map((e, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 py-2.5 border-b border-line">
                  <div className="font-read"><s className="text-red">{e.orig}</s> → <b className="text-ok">{e.fix}</b> <Say text={e.fix} className="text-sm text-muted" /><div className="text-sm text-muted font-sans">{e.hint}</div></div>
                  <span className="tag self-start">{e.cat}{e.src && e.cat.startsWith('Interfer') ? ` · ${langName(e.src)}` : ''}</span>
                </div>))}</>
          ) : <p className="font-bold mt-3">Sem erros.</p>}
          {(res.chunks || []).length > 0 && <><h3 className="font-bold mt-4">Blocos para adotar</h3><div className="flex flex-wrap gap-1.5 mt-1">{res.chunks!.map((c, i) => <span key={i} className="chip"><TapText as="span" text={c.t} /> · <span className="text-muted">{c.pt}</span> <Say text={c.t} className="text-muted" /></span>)}</div></>}
          <button className="btn sm mt-4" disabled={made > 0} onClick={() => {
            const n = addCards([
              ...(res.errors || []).map(e => ({ lemma: e.fix, front: `“${e.orig}” → **${e.fix}**`, de: e.hint, pt: e.cat, cat: e.cat })),
              ...(res.chunks || []).map(c => ({ lemma: c.t, front: `**${c.t}**`, pt: c.pt })),
            ], 'recast', 'Recast')
            setMade(Math.max(1, n))
          }}>{made ? `${made} cards criados` : 'Transformar erros e blocos em cards'}</button>
        </div>
      )}
    </div>
  )
}
