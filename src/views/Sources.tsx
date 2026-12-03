import { useEffect, useMemo, useState } from 'react'
import { app, L } from '../state'
import { byCode } from '../lib/languages'
import { norm, tokenize } from '../lib/text'
import { SRC_TOPICS, cacheText, listLib, listReqs, saveReq, delReq, delItem, sourcesFor, browserReady, fetchViaBrowser, errBrowser, type LibItem, type LibReq } from '../lib/sources'

export interface RealText { title: string; paragraphs: string[]; full: boolean; source: { name: string; url?: string; license?: string; author?: string }; libId?: string; level?: string; summary_pt?: string }

const LV = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
const lvNum = (l: string) => { const i = LV.indexOf(String(l || '').slice(0, 2)); return i < 0 ? 3 : i }

/** Parte do vocabulário do texto que você já viu em leituras concluídas (uma estimativa grosseira da cobertura). */
function seenShare(code: string, paras: string[]) {
  const lex = L(code).lex; if (lex.size < 400) return null
  const w = paras.flatMap(p => tokenize(p, code)).filter(t => t.word).map(t => norm(t.t))
  if (!w.length) return null
  return w.filter(x => x.length < 3 || lex.has(x)).length / w.length
}

export default function RealSources({ onRead }: { onRead: (t: RealText) => void }) {
  const code = app.global.current, lang = byCode(code), lv = L(code).prof.level
  const [items, setItems] = useState<LibItem[] | null>(null)
  const [reqs, setReqs] = useState<LibReq[]>([])
  const [topic, setTopic] = useState('')
  const [onlyFit, setOnlyFit] = useState(true)
  const [ask, setAsk] = useState(''); const [askTopic, setAskTopic] = useState('medicina')
  const [url, setUrl] = useState(''); const [urlMsg, setUrlMsg] = useState(''); const [urlBusy, setUrlBusy] = useState(false)
  const [hasBrowser, setHasBrowser] = useState<boolean | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [paste, setPaste] = useState<{ id: string; t: string } | null>(null)

  async function reload() {
    try { const [a, b] = await Promise.all([listLib(code), listReqs(code)]); setItems(a); setReqs(b) } catch { setItems([]) }
  }
  useEffect(() => { setItems(null); reload(); browserReady().then(setHasBrowser) }, [code])

  const shown = useMemo(() => (items || []).filter(i => (!topic || i.topic === topic) && (!onlyFit || Math.abs(lvNum(i.level) - lvNum(lv)) <= 1)), [items, topic, onlyFit, lv])
  const src = sourcesFor(code)
  const pending = reqs.filter(r => r.status === 'fila')

  function request() {
    const t = ask.trim(); if (t.length < 3) return
    const r: LibReq = { id: 'r' + Date.now().toString(36), topic: askTopic, note: t, created: Date.now(), status: 'fila' }
    saveReq(code, r); setReqs([r, ...reqs]); setAsk('')
  }
  const srcOf = (it: LibItem) => ({ name: it.source, url: it.url, license: it.license, author: it.author })
  function readItem(it: LibItem, paragraphs: string[]) {
    if (!it.full) { cacheText(code, it, paragraphs); setItems(a => (a || []).map(x => x.id === it.id ? { ...it } : x)) }
    onRead({ title: it.title, paragraphs, full: true, source: srcOf(it), libId: it.id, level: it.level, summary_pt: it.summary_pt })
  }
  async function readUrl(u0?: string, it?: LibItem) {
    const u = (u0 ?? url).trim(); if (!/^https:\/\//i.test(u)) { setUrlMsg('Use um endereço completo começando com https://'); return }
    setUrlBusy(true); setUrlMsg('Abrindo no navegador do Claude…')
    try {
      const r = await fetchViaBrowser(u)
      if (r.text.length < 200) { setUrlMsg('A página quase não tem texto legível (pode exigir login ou ser só vídeo).'); return }
      let host = u; try { host = new URL(u).hostname.replace(/^www\./, '') } catch { /* */ }
      setUrlMsg(''); setUrl('')
      if (it) { readItem(it, r.text.split(/\n\n+/).slice(0, 60)); return }
      onRead({ title: r.title || host, paragraphs: r.text.split(/\n\n+/).slice(0, 60), full: true, source: { name: host, url: u, license: 'uso pessoal: leitura do original' } })
    } catch (e) { setUrlMsg(errBrowser(e)) } finally { setUrlBusy(false) }
  }

  return (
    <div className="mt-3 flex flex-col gap-5">
      <section>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h3 className="font-bold">Biblioteca de textos reais em {lang.pt.toLowerCase()}</h3>
          <span className="flex flex-wrap gap-2 items-center text-sm">
            <select className="input !min-h-9 !w-auto !py-1 text-sm" value={topic} onChange={e => setTopic(e.target.value)}><option value="">Todos os temas</option>{Object.entries(SRC_TOPICS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={onlyFit} onChange={e => setOnlyFit(e.target.checked)} />perto do meu nível ({lv})</label>
          </span>
        </div>
        {items === null ? <p className="status">Carregando a biblioteca…</p> : !shown.length ? <p className="text-sm text-muted mt-2">{items.length ? 'Nada com esse filtro. Desmarque “perto do meu nível” ou troque o tema.' : 'A biblioteca deste idioma ainda está vazia. Peça um assunto abaixo: a busca diária do Claude indica textos reais com a fonte.'}</p> : (
          <ul className="mt-2 flex flex-col">
            {shown.map(it => {
              const seen = it.full ? seenShare(code, it.paragraphs) : null
              return (
                <li key={it.id} className="py-3 border-b border-line">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <button className="text-left font-semibold font-read text-[18px] hover:underline" style={{ fontFamily: lang.font }} onClick={() => setOpen(open === it.id ? null : it.id)}>{it.title}{it.read && <span className="tag ml-2 align-middle">lido</span>}</button>
                    <span className="flex flex-wrap gap-1.5"><span className="tag">{it.level}</span><span className="tag">{SRC_TOPICS[it.topic] || it.topic}</span>{it.needsReview && !it.read && <span className="tag" title="Texto trazido por um agente: confira antes de estudar">de agente · revisar</span>}{it.full && <span className="tag">{it.words} palavras</span>}</span>
                  </div>
                  <p className="text-sm text-muted mt-0.5">{it.source} · {it.license}{it.published ? ` · ${it.published}` : ''}{seen != null ? ` · ${Math.round(seen * 100)}% das palavras você já viu no app` : ''}</p>
                  {it.summary_pt && <p className="text-sm mt-1">{it.summary_pt}</p>}
                  {open === it.id && it.full && <p className="text-[15px] font-read mt-2 text-muted line-clamp-4" style={{ fontFamily: lang.font }}>{it.paragraphs.slice(0, 2).join(' ')}</p>}
                  <div className="flex flex-wrap gap-2 mt-2">
                    {it.full && <button className="btn sm" onClick={() => readItem(it, it.paragraphs)}>Ler aqui</button>}
                    {!it.full && hasBrowser && <button className="btn sm" disabled={urlBusy} onClick={() => readUrl(it.url, it)}>{urlBusy ? 'Lendo…' : 'Trazer e ler aqui'}</button>}
                    {/^https:\/\//.test(it.url) && <a className="btn sm ghost" href={it.url} target="_blank" rel="noopener noreferrer">Abrir a fonte ↗</a>}
                    {!it.full && !hasBrowser && <button className="btn sm ghost" onClick={() => setPaste(paste?.id === it.id ? null : { id: it.id, t: '' })}>Colar o texto desta fonte</button>}
                    {open === it.id && <button className="btn sm ghost" onClick={() => { delItem(code, it.id); setItems((items || []).filter(x => x.id !== it.id)) }}>Remover da biblioteca</button>}
                  </div>
                  {paste?.id === it.id && <div className="mt-2 flex flex-col gap-2">
                    <textarea className="input" rows={5} value={paste.t} onChange={e => setPaste({ id: it.id, t: e.target.value })} placeholder="Abra a fonte, selecione o texto do artigo, copie e cole aqui. A fonte fica citada na leitura." />
                    <span><button className="btn sm" disabled={paste.t.trim().length < 80} onClick={() => { readItem(it, paste.t.split(/\n\s*\n|\n/).map(x => x.trim()).filter(Boolean)); setPaste(null) }}>Ler este texto</button></span>
                  </div>}
                </li>)
            })}
          </ul>)}
      </section>

      <section>
        <h3 className="font-bold">Pedir textos sobre um assunto</h3>
        <p className="text-sm text-muted">Uma vez por dia o Claude procura na internet textos reais sobre os seus pedidos, escolhe os mais adequados ao seu nível e põe aqui com fonte, nível estimado e um resumo. No app desktop do Claude o texto vem direto para cá; no navegador ou no celular, você abre a fonte e cola. Depois de lido uma vez, o texto fica guardado na biblioteca.</p>
        <div className="flex flex-wrap items-end gap-2 mt-2">
          <label className="field flex-[0_1_190px]">Tema<select className="input" value={askTopic} onChange={e => setAskTopic(e.target.value)}>{Object.entries(SRC_TOPICS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="field flex-[1_1_260px]">Assunto<input className="input" value={ask} onChange={e => setAsk(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') request() }} placeholder="ex.: SGLT2 na insuficiência cardíaca, agentes de IA, trem noturno Berlim–Viena" /></label>
          <button className="btn" disabled={ask.trim().length < 3} onClick={request}>Pedir</button>
        </div>
        {reqs.length > 0 && <ul className="mt-2 text-sm flex flex-col gap-1">{reqs.slice(0, 8).map(r => <li key={r.id} className="flex flex-wrap items-center gap-2"><span className="tag" style={r.status === 'pronto' ? { background: 'var(--ok)', color: '#fff' } : r.status === 'falhou' ? { background: 'var(--red)', color: '#fff' } : undefined}>{r.status === 'fila' ? 'na fila' : r.status}</span><span>{r.note}</span><span className="text-muted">{SRC_TOPICS[r.topic]}</span>{r.msg && <span className="text-muted">· {r.msg}</span>}{r.status === 'fila' && <button className="text-muted underline" onClick={() => { delReq(code, r.id); setReqs(reqs.filter(x => x.id !== r.id)) }}>cancelar</button>}</li>)}</ul>}
        {pending.length > 0 && <p className="text-sm text-muted mt-1">{pending.length} pedido(s) esperando a próxima busca.</p>}
      </section>

      <section>
        <h3 className="font-bold">Ler direto de um link</h3>
        {hasBrowser === false && <p className="text-sm text-muted">No app desktop do Claude (Mac ou Windows) esta página abre qualquer link no navegador embutido e traz o texto para ler aqui com toque nas palavras e Raio-X. Aqui no navegador ou no celular, abra a fonte, copie o texto e use “Colar um texto meu”.</p>}
        <div className="flex flex-wrap items-end gap-2 mt-2">
          <label className="field flex-[1_1_320px]">Endereço<input className="input" value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') readUrl() }} placeholder="https://www.tagesschau.de/…" inputMode="url" /></label>
          <button className="btn" disabled={urlBusy || !url.trim() || hasBrowser === false} onClick={() => readUrl()}>{urlBusy ? 'Lendo…' : 'Trazer o texto'}</button>
        </div>
        {urlMsg && <p className="status bad">{urlMsg}</p>}
      </section>

      <section>
        <h3 className="font-bold">Boas fontes em {lang.pt.toLowerCase()}</h3>
        <div className="grid grid-cols-2 max-[700px]:grid-cols-1 gap-x-6 mt-1 text-sm">
          <div><p className="text-muted font-bold mt-1">Abertas (licença livre)</p>{src.open.map(s => <p key={s.url} className="py-1"><a className="underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a> <span className="text-muted">· {s.note}</span></p>)}</div>
          <div><p className="text-muted font-bold mt-1">Para ler pelo link</p>{src.links.length ? src.links.map(s => <p key={s.url} className="py-1"><a className="underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a> <span className="text-muted">· {s.note}</span></p>) : <p className="text-muted py-1">Peça um assunto acima.</p>}</div>
        </div>
      </section>
    </div>
  )
}
