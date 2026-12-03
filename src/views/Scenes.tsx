// W07 · Cenas: vocabulário concreto numa imagem (codificação dual), com escuta, toque (TPR), produção e relações espaciais.
// Mesma cena em qualquer idioma: só o pacote de palavras muda (l-<lang>/scenes/<cena> ou embutido para de/ja/ar).
import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { app, L, day, saveDay, bump, go } from '../state'
import { byCode, isBeginner } from '../lib/languages'
import { speak, canSpeak } from '../lib/claude'
import { scenePackPrompt, newScenePrompt } from '../lib/prompts'
import { today } from '../lib/text'
import { logEvent } from '../lib/events'
import { useAsk, useCaps, Panel, Mic } from '../ui'
import RecastBox from './Recast'
import type { LangPack, Scene } from '../lib/visual/types'
import { REL_PT } from '../lib/visual/types'
import { objectSvg, sanitizePack, sanitizeScene, sceneSvg, svgDataUrl } from '../lib/visual/scene'
import { checkName, instructionRounds, listenRounds, nameRounds, pairStages, pairTry, recallScore, rng, shuffle, uniqueByWord, whereRounds, type PairState, type Round, type Verdict } from '../lib/visual/activities'
import { getPalace, savePalace, delPalace } from '../lib/visual/store'
import { buildPalace } from '../lib/visual/palace'
import type { Palace } from '../lib/visual/types'
import { palaceStoryPrompt } from '../lib/prompts'
import { addSceneCards, allScenes, delGenScene, saveGenScene, findScene, genScenes, loadPack, packNow, savePack, sceneCardCount, sceneKnowNow } from '../lib/visual/store'
import { knowSummary, type Know } from '../lib/visual/know'
import { BUILTIN_LANGS } from '../data/scenes/packs'
import { SceneView, type Tone } from '../lib/visual/Stage'
import OcclEditor from '../lib/visual/OcclEditor'

type Act = 'explorar' | 'ouvir' | 'pares' | 'nomear' | 'instrucao' | 'onde' | 'lembrar' | 'palacio'
const ACTS: [Act, string, string][] = [
  ['explorar', 'Explorar', 'Toque nos objetos para ouvir e ler o nome.'],
  ['ouvir', 'Ouvir e tocar', 'Ouça a palavra e toque no objeto certo.'],
  ['pares', 'Pares', 'Case cada figura com a palavra: toque numa palavra e depois na figura. Em etapas de até 6; cada etapa repete alguns pares da anterior para você lembrar de novo.'],
  ['nomear', 'Nomear', 'Diga ou escreva o nome do objeto destacado.'],
  ['instrucao', 'Seguir instrução', 'Leia ou ouça a frase e toque no que ela descreve.'],
  ['onde', 'Onde está?', 'Escolha a frase que descreve os dois objetos destacados.'],
  ['lembrar', 'Lembrar', 'Observe, esconda a cena e descreva de memória.'],
  ['palacio', 'Palácio (exp.)', 'Experimental: a cena vira um palácio da memória. Cada objeto guarda uma das suas palavras mais esquecidas; percorra a rota e lembre.'],
]
const ptOf = (s: Scene, k: string) => s.objects.find(o => o.k === k)?.pt || k
/** Conta no dia e grava o evento (W01): item = objeto na cena, para o W09 medir domínio por palavra. */
function countDrill(code: string, act: Act, ok: boolean | null, scene: string, obj?: string, hints = 0) {
  const d = day(code); d.drills = (d.drills || 0) + 1; saveDay(code)
  const modality = act === 'ouvir' ? 'listen' : act === 'nomear' || act === 'lembrar' ? 'write' : 'read'
  logEvent({ kind: 'drill', modality, result: ok === null ? 'done' : ok ? 'ok' : 'fail', hints, src: 'cenas', item: obj ? `${scene}:${obj}` : scene, meta: { act } }, code)
}

export default function Scenes() {
  const code = app.global.current, lang = byCode(code)
  const [tab, setTab] = useState<'cenas' | 'oclusao'>('cenas')
  const [sel, setSel] = useState<string>('')
  const [, tick] = useState(0)
  useEffect(() => { genScenes().then(() => tick(x => x + 1)) }, [])
  const scene = sel ? findScene(sel) : null
  return (
    <div className="gut"><div className="wrap pt-7">
      <div className="flex flex-wrap justify-between items-end gap-3 mb-5">
        <div>
          <div className="kicker">Vocabulário em imagem</div>
          <h1 className="display text-[clamp(28px,3.4vw,38px)]">Cenas · <span style={{ fontFamily: lang.font }}>{lang.native}</span></h1>
        </div>
        <div className="seg" role="group" aria-label="Modo">
          <button aria-pressed={tab === 'cenas'} onClick={() => setTab('cenas')} style={{ flex: 'none' }}>Cenas</button>
          <button aria-pressed={tab === 'oclusao'} onClick={() => setTab('oclusao')} style={{ flex: 'none' }}>Oclusão de imagem</button>
        </div>
      </div>
      {tab === 'oclusao' ? <OcclEditor key={code} /> : scene ? <SceneRoom key={scene.id + code} scene={scene} onBack={() => setSel('')} /> : <SceneShelf onPick={setSel} />}
    </div></div>
  )
}

function SceneShelf({ onPick }: { onPick: (id: string) => void }) {
  const code = app.global.current, lang = byCode(code)
  const caps = useCaps(), ask = useAsk()
  const [theme, setTheme] = useState('')
  const [info, setInfo] = useState('')
  async function create() {
    if (theme.trim().length < 3) { ask.setMsg('Descreva o tema em poucas palavras (ex.: farmácia, aeroporto, consultório de dentista).'); return }
    setInfo('')
    const raw = await ask.run<any>(newScenePrompt(theme.trim()), 'complex'); if (!raw) return
    const r = sanitizeScene(raw, 'g-' + Date.now().toString(36), today())
    if (!r.scene) { ask.setMsg('A cena veio com problemas (' + r.errors.slice(0, 2).join('; ') + '). Tente de novo.'); return }
    saveGenScene(r.scene)
    setInfo(r.dropped.length ? `${r.dropped.length} relação(ões) descartada(s) por não baterem com o desenho.` : '')
    setTheme(''); onPick(r.scene.id)
  }
  const list = allScenes()
  return (<>
    <p className="text-muted max-w-[62ch] mb-5">A mesma cena serve para todos os idiomas: muda só o vocabulário. Toque, ouça, case, nomeie e descreva. Os objetos que você quiser fixar viram cards no FSRS com a própria imagem. Os pontos sob cada cena acendem com evidência: card maduro ou palavra que você marcou como conhecida.</p>
    <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-4">
      {list.map(s => { const n = sceneCardCount(code, s.id); return (
        <button key={s.id} onClick={() => onPick(s.id)} className="text-left rounded-[12px] border border-line bg-raise hover:border-ink transition-colors overflow-hidden">
          <img src={svgDataUrl(sceneSvg(s))} alt="" className="block w-full aspect-[8/5] object-cover bg-panel" />
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span><b className="font-read text-[17px]">{s.pt}</b><span className="text-muted text-sm"> · {s.objects.length} objetos</span></span>
            {n > 0 ? <span className="tag" title="cards desta cena">{n} cards</span> : s.prov.by === 'claude-gerado' ? <span className="tag">nova</span> : null}
          </div>
          <KnowDots k={sceneKnowNow(code, s)} />
        </button>) })}
    </div>
    <div className="mt-8 max-w-[720px]">
      <Panel title="Nova cena com o Claude">
        <p className="text-sm text-muted mb-3">O Claude desenha com formas simples e cada objeto vira uma região tocável. As relações espaciais que não baterem com o desenho são descartadas. Depois o vocabulário é gerado em {lang.pt} e em qualquer outro idioma que você abrir.</p>
        <div className="flex flex-wrap gap-2 items-end">
          <label className="field flex-[1_1_260px]">Tema<input className="input" value={theme} onChange={e => setTheme(e.target.value)} placeholder="ex.: farmácia, check-in no hotel, escritório" /></label>
          <button className="btn" disabled={ask.busy || !caps.ai} onClick={create}>{ask.busy ? 'Desenhando…' : 'Criar cena'}</button>
        </div>
        {ask.node}{info && <p className="status">{info}</p>}
        {!caps.ai && <p className="text-sm text-muted mt-2">Disponível com a página aberta no claude.ai.</p>}
      </Panel>
    </div>
  </>)
}

function SceneRoom({ scene, onBack }: { scene: Scene; onBack: () => void }) {
  const code = app.global.current, lang = byCode(code), d = L(code), beg = isBeginner(d.prof.level)
  const caps = useCaps(), ask = useAsk()
  const [pack, setPack] = useState<LangPack | null | undefined>(undefined)
  const [act, setAct] = useState<Act>('explorar')
  const [sure, setSure] = useState(false)
  useEffect(() => { let live = true; loadPack(code, scene.id).then(p => live && setPack(p)); return () => { live = false } }, [code, scene.id])
  async function prepare() {
    const raw = await ask.run<any>(scenePackPrompt(code, d.prof.level, scene)); if (!raw) return
    const r = sanitizePack(raw, scene, code, today())
    if (!r.pack) { ask.setMsg('O vocabulário veio incompleto (' + r.errors.slice(0, 3).join('; ') + '). Tente de novo.'); return }
    savePack(r.pack); setPack(r.pack)
  }
  const made = sceneCardCount(code, scene.id)
  return (<div>
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
      <button className="btn sm ghost" onClick={onBack}>← Todas as cenas</button>
      <div className="flex items-center gap-2 flex-wrap">
        <b className="font-read text-[20px]">{scene.pt}</b>
        {scene.prov.by === 'claude-gerado' && (sure
          ? <button className="btn sm ghost" onClick={() => { delGenScene(scene.id); onBack() }}>Apagar cena?</button>
          : <button className="btn sm ghost" onClick={() => setSure(true)} aria-label="Apagar cena">×</button>)}
      </div>
    </div>
    {pack === undefined ? <p className="text-muted">Abrindo…</p> : !pack ? (
      <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] max-[860px]:grid-cols-1 gap-6 items-start">
        <SceneView scene={scene} />
        <Panel title={`Vocabulário em ${lang.pt}`}>
          <p className="text-sm text-muted mb-3">Esta cena ainda não tem palavras em {lang.native}. O Claude gera nomes, frases de posição e instruções no seu nível ({d.prof.level}); o app confere se cobriu todos os objetos antes de guardar.</p>
          <button className="btn y" disabled={ask.busy || !caps.ai} onClick={prepare}>{ask.busy ? 'Preparando…' : 'Preparar a cena'}</button>
          {ask.node}
          {!caps.ai && <p className="text-sm text-muted mt-2">Disponível com a página aberta no claude.ai. {BUILTIN_LANGS.map(c => byCode(c).pt).join(', ')} já vêm prontos nas cenas embutidas.</p>}
        </Panel>
      </div>
    ) : (<>
      <div className="scroll-x -mx-1 px-1 mb-4"><div className="seg" role="group" aria-label="Atividade">
        {ACTS.map(([k, n]) => <button key={k} aria-pressed={act === k} onClick={() => setAct(k)} style={{ flex: 'none' }}>{n}</button>)}
      </div></div>
      <p className="text-sm text-muted mb-3">{ACTS.find(a => a[0] === act)![2]}</p>
      <div lang={code} dir="ltr">
        {act === 'explorar' && <Explore scene={scene} pack={pack} beg={beg} />}
        {act === 'ouvir' && <TapGame key="ouvir" scene={scene} pack={pack} make={listenRounds} listenFirst />}
        {act === 'pares' && <PairsGame key="pares" scene={scene} pack={pack} />}
        {act === 'instrucao' && <TapGame key="ins" scene={scene} pack={pack} make={instructionRounds} />}
        {act === 'nomear' && <NameGame scene={scene} pack={pack} />}
        {act === 'onde' && <WhereGame scene={scene} pack={pack} />}
        {act === 'lembrar' && <Recall scene={scene} pack={pack} />}
        {act === 'palacio' && <PalaceRoom scene={scene} pack={pack} />}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <button className="btn" onClick={() => { const n = addSceneCards(code, scene, pack); ask.setMsg(n ? `${n} cards criados: cada um mostra o objeto na cena e pede o nome.` : 'Todos os objetos desta cena já têm card.') }}>Criar cards desta cena</button>
        {made > 0 && <button className="btn ghost" onClick={() => go('cards')}>Revisar ({made} cards)</button>}
        {ask.node}
      </div>
    </>)}
  </div>)
}

function Word({ code, w, size = 26 }: { code: string; w: string; size?: number }) {
  const lang = byCode(code)
  return <span className="font-read font-semibold" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font, fontSize: size }}>{w}</span>
}
const say = (t: string, code: string) => { if (canSpeak()) speak([{ text: t }], code).catch(() => {}) }

function Explore({ scene, pack, beg }: { scene: Scene; pack: LangPack; beg: boolean }) {
  const code = pack.lang
  const [k, setK] = useState('')
  const [labels, setLabels] = useState(false)
  const [pt, setPt] = useState(beg)
  const [know, setKnow] = useState(false)
  const kn = useMemo(() => (know ? sceneKnowNow(code, scene) : {}), [know, code, scene])
  const knowMarks: Record<string, Tone> = Object.fromEntries(Object.entries(kn).filter(([, v]) => v > 0).map(([a, v]) => [a, v === 2 ? 'ok' : 'a'] as [string, Tone]))
  const it = k ? pack.items[k] : null, o = scene.objects.find(x => x.k === k)
  const pick = (x: string) => { setK(x); say(pack.items[x]?.w || '', code) }
  const rels = scene.relations.map((r, i) => ({ r, t: pack.rel[i] })).filter(x => x.r.a === k || x.r.b === k)
  return (
    <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] max-[860px]:grid-cols-1 gap-6 items-start">
      <SceneView scene={scene} marks={{ ...knowMarks, ...(k ? { [k]: 'focus' as Tone } : {}) }} labels={labels ? Object.fromEntries(Object.entries(pack.items).map(([a, b]) => [a, b.w])) : undefined} onTap={pick} lang={code} />
      <div>
        <div className="flex flex-wrap gap-2 mb-3">
          <button className="btn sm ghost" aria-pressed={labels} onClick={() => setLabels(x => !x)}>{labels ? 'Esconder rótulos' : 'Mostrar rótulos'}</button>
          <button className="btn sm ghost" aria-pressed={pt} onClick={() => setPt(x => !x)}>{pt ? 'Esconder tradução' : 'Mostrar tradução'}</button>
          <button className="btn sm ghost" aria-pressed={know} onClick={() => setKnow(x => !x)}>{know ? 'Esconder o que já sei' : 'O que já sei'}</button>
        </div>
        {know && <KnowLegend k={kn} />}
        {it && o ? (
          <motion.div key={k} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="panel">
            <Word code={code} w={it.w} size={30} />
            {(it.reading || it.translit) && <div className="text-sm text-muted">{[it.reading, it.translit].filter(Boolean).join(' · ')}</div>}
            {pt && <div className="mt-1">{o.pt}</div>}
            {rels.map(x => <p key={x.t} className="mt-2 font-read" dir={byCode(code).rtl ? 'rtl' : 'ltr'} style={{ fontFamily: byCode(code).font }}>{x.t} {pt && <span className="text-sm text-muted">({ptOf(scene, x.r.a)} {REL_PT[x.r.rel]} {ptOf(scene, x.r.b)})</span>}</p>)}
            {canSpeak() && <button className="btn sm ghost mt-2" onClick={() => say([it.w, ...rels.map(x => x.t)].join('. '), code)}>▶ Ouvir de novo</button>}
          </motion.div>
        ) : <p className="text-muted text-sm">Toque num objeto da cena.</p>}
        <div className="flex flex-wrap gap-1.5 mt-4">
          {scene.objects.map(x => <button key={x.k} className={'btn sm ' + (x.k === k ? '' : 'ghost')} onClick={() => pick(x.k)}><span dir={byCode(code).rtl ? 'rtl' : 'ltr'} style={{ fontFamily: byCode(code).font }}>{pack.items[x.k]?.w}</span></button>)}
        </div>
      </div>
    </div>
  )
}

function useRounds(make: () => Round[]) {
  const [seed, setSeed] = useState(() => Date.now() % 100000)
  const rounds = useMemo(make, [seed]) // eslint-disable-line
  const [i, setI] = useState(0), [ok, setOk] = useState(0)
  return { rounds, i, ok, r: rounds[i], next: (good: boolean) => { if (good) setOk(x => x + 1); setI(x => x + 1) }, restart: () => { setSeed(s => s + 1); setI(0); setOk(0) }, setSeed }
}
function Done({ ok, n, restart }: { ok: number; n: number; restart: () => void }) {
  return <div className="panel text-center"><div className="display text-[40px] italic">{ok}/{n}</div><p className="text-muted">{ok === n ? 'Tudo certo.' : 'Os que errou valem um card: crie os cards da cena abaixo.'}</p><button className="btn y mt-2" onClick={restart}>De novo</button></div>
}

function TapGame({ scene, pack, make, listenFirst }: { scene: Scene; pack: LangPack; make: (s: Scene, p: LangPack, seed: number) => Round[]; listenFirst?: boolean }) {
  const code = pack.lang, lang = byCode(code)
  const g = useRounds(() => make(scene, pack, Date.now() % 100000))
  const [fb, setFb] = useState<null | { k: string; good: boolean; reveal: boolean }>(null)
  const [miss, setMiss] = useState(0)
  const [show, setShow] = useState(!listenFirst || !canSpeak())
  const r = g.r as Extract<Round, { kind: 'tap' }> | undefined
  useEffect(() => { if (r) say(r.say, code) }, [g.i, g.rounds]) // eslint-disable-line
  if (!r) return <Done ok={g.ok} n={g.rounds.length} restart={g.restart} />
  // D-35: o certo só aparece depois da 2ª tentativa errada (ou de "Mostrar"); na 1ª, o app diz o nome do que foi tocado.
  function tap(k: string) {
    if (fb) return
    const good = k === r!.a, reveal = !good && miss >= 1
    setFb({ k, good, reveal }); countDrill(code, listenFirst ? 'ouvir' : 'instrucao', good, scene.id, r!.a, miss)
    if (good || reveal) setTimeout(() => { setFb(null); setMiss(0); g.next(good && miss === 0) }, good ? 700 : 1800)
    else { say(pack.items[k]?.w || '', code); setTimeout(() => { setFb(null); setMiss(1) }, 1200) }
  }
  const marks: Record<string, Tone> = fb ? (fb.good ? { [fb.k]: 'ok' } : fb.reveal ? { [fb.k]: 'bad', [r.a]: 'ok' } : { [fb.k]: 'bad' }) : {}
  return (
    <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] max-[860px]:grid-cols-1 gap-6 items-start">
      <SceneView scene={scene} marks={marks} onTap={tap} lang={code} labels={fb && !fb.good ? { [fb.k]: pack.items[fb.k]?.w } : undefined} />
      <div className="panel">
        <div className="text-sm text-muted num mb-2">{g.i + 1} de {g.rounds.length} · {g.ok} certos</div>
        {show ? <p className="font-read text-[22px] leading-snug" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }}>{r.prompt}</p> : <p className="text-muted">Ouça e toque no objeto.</p>}
        <div className="flex flex-wrap gap-2 mt-3">
          {canSpeak() && <button className="btn sm" onClick={() => say(r.say, code)}>▶ Ouvir</button>}
          {listenFirst && canSpeak() && <button className="btn sm ghost" aria-pressed={show} onClick={() => setShow(x => !x)}>{show ? 'Só áudio' : 'Mostrar texto'}</button>}
          <button className="btn sm ghost" onClick={() => { setFb({ k: r.a, good: false, reveal: true }); setTimeout(() => { setFb(null); setMiss(0); g.next(false) }, 1800) }}>Mostrar</button>
        </div>
        {fb && <p className={'mt-3 font-semibold ' + (fb.good ? 'text-ok' : 'text-red')}>{fb.good ? 'Isso.' : fb.reveal ? 'O certo está marcado em verde.' : 'Esse não é. Tente de novo.'}</p>}
      </div>
    </div>
  )
}

const VERDICT: Record<Verdict, [string, string]> = { certo: ['Certo.', 'text-ok'], artigo: ['Palavra certa, artigo errado.', 'text-red'], quase: ['Quase: confira a grafia.', 'text-red'], errado: ['Não era isso.', 'text-red'] }
function NameGame({ scene, pack }: { scene: Scene; pack: LangPack }) {
  const code = pack.lang, lang = byCode(code)
  const g = useRounds(() => nameRounds(scene, pack, Date.now() % 100000))
  const [txt, setTxt] = useState(''), [v, setV] = useState<Verdict | null>(null), [tries, setTries] = useState(0), [hint, setHint] = useState<Verdict | null>(null)
  const r = g.r
  if (!r) return <Done ok={g.ok} n={g.rounds.length} restart={g.restart} />
  const it = pack.items[r.a]
  // D-35: 1ª tentativa errada → dica (veredito + primeira letra e tamanho); resposta só na 2ª ou com "Não sei".
  function check() {
    if (!txt.trim()) return
    const x = checkName(txt, it, code); countDrill(code, 'nomear', x === 'certo', scene.id, r!.a, tries)
    if (x === 'certo' || tries >= 1) { setV(x); say(it.w, code) } else { setHint(x); setTries(1) }
  }
  function next() { g.next(v === 'certo' && tries === 0); setTxt(''); setV(null); setTries(0); setHint(null) }
  const bare = it.lemma, clue = [...bare][0] + ' ' + '_ '.repeat(Math.max(0, [...bare].length - 1)).trim()
  return (
    <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] max-[860px]:grid-cols-1 gap-6 items-start">
      <SceneView scene={scene} marks={{ [r.a]: v ? (v === 'certo' ? 'ok' : 'bad') : 'focus' }} labels={v ? { [r.a]: it.w } : undefined} lang={code} />
      <div className="panel">
        <div className="text-sm text-muted num mb-2">{g.i + 1} de {g.rounds.length} · {g.ok} certos</div>
        <label className="field">Como se chama o objeto destacado?
          <input className="input" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); v ? next() : check() } }} disabled={!!v} autoFocus />
        </label>
        <div className="flex flex-wrap gap-2 mt-3">
          {!v ? <><button className="btn y" onClick={check}>Conferir</button><Mic value={txt} onText={setTxt} /><button className="btn ghost" onClick={() => { setV('errado'); say(it.w, code) }}>Não sei</button></> : <button className="btn y" onClick={next}>Próximo</button>}
        </div>
        {hint && !v && <p className="mt-3 text-red font-semibold">{VERDICT[hint][0]} Tente de novo. <span className="text-muted font-normal">Dica: <span dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }}>{clue}</span></span></p>}
        {v && <div className="mt-3"><p className={'font-semibold ' + VERDICT[v][1]}>{VERDICT[v][0]}</p><Word code={code} w={it.w} />{(it.reading || it.translit) && <div className="text-sm text-muted">{[it.reading, it.translit].filter(Boolean).join(' · ')}</div>}</div>}
      </div>
    </div>
  )
}

function WhereGame({ scene, pack }: { scene: Scene; pack: LangPack }) {
  const code = pack.lang, lang = byCode(code)
  const g = useRounds(() => whereRounds(scene, pack, Date.now() % 100000))
  const [pick, setPick] = useState<number | null>(null)
  const r = g.r as Extract<Round, { kind: 'where' }> | undefined
  if (!scene.relations.length) return <p className="text-muted">Esta cena não tem relações espaciais.</p>
  if (!r) return <Done ok={g.ok} n={g.rounds.length} restart={g.restart} />
  function choose(i: number) { if (pick !== null) return; setPick(i); countDrill(code, 'onde', i === r!.correct, scene.id, r!.a); say(r!.options[r!.correct], code) }
  return (
    <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] max-[860px]:grid-cols-1 gap-6 items-start">
      <SceneView scene={scene} marks={{ [r.a]: 'a', [r.b]: 'b' }} lang={code} />
      <div className="panel">
        <div className="text-sm text-muted num mb-2">{g.i + 1} de {g.rounds.length} · {g.ok} certos · <span style={{ color: 'var(--blue)' }}>azul</span> em relação ao <span className="text-red">vermelho</span></div>
        <div className="flex flex-col gap-2">
          {r.options.map((t, i) => (
            <button key={i} onClick={() => choose(i)} className={'text-start rounded-[10px] border px-3.5 py-2.5 font-read text-[18px] transition-colors ' + (pick === null ? 'border-line2 bg-raise hover:border-ink' : i === r.correct ? 'border-[var(--ok)] bg-[color-mix(in_oklab,var(--ok)_10%,var(--bg))]' : i === pick ? 'border-[var(--red)] text-red' : 'border-line opacity-60')}
              dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }}>{t}</button>))}
        </div>
        {pick !== null && <button className="btn y mt-3" onClick={() => { g.next(pick === r.correct); setPick(null) }}>Próximo</button>}
      </div>
    </div>
  )
}

function Recall({ scene, pack }: { scene: Scene; pack: LangPack }) {
  const code = pack.lang, lang = byCode(code)
  const [phase, setPhase] = useState<'ver' | 'escrever' | 'conferir'>('ver')
  const [left, setLeft] = useState(30)
  const [txt, setTxt] = useState('')
  useEffect(() => {
    if (phase !== 'ver') return
    const t = setInterval(() => setLeft(x => { if (x <= 1) { setPhase('escrever'); return 0 } return x - 1 }), 1000)
    return () => clearInterval(t)
  }, [phase])
  const res = phase === 'conferir' ? recallScore(txt, scene, pack) : null
  const marks: Record<string, Tone> = res ? Object.fromEntries([...res.hit.map(k => [k, 'ok' as Tone]), ...res.miss.map(k => [k, 'bad' as Tone])]) : {}
  return (
    <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] max-[860px]:grid-cols-1 gap-6 items-start">
      <SceneView scene={scene} hidden={phase === 'escrever'} marks={marks} labels={phase === 'ver' || res ? Object.fromEntries(Object.entries(pack.items).map(([a, b]) => [a, b.w])) : undefined} lang={code} />
      <div>
        {phase === 'ver' && <div className="panel"><div className="display text-[40px] num">{left}s</div><p className="text-muted">Observe os objetos e onde estão. Depois a cena some.</p><button className="btn y mt-2" onClick={() => setPhase('escrever')}>Já memorizei</button></div>}
        {phase === 'escrever' && <div className="panel">
          <label className="field">O que havia na cena e onde? Escreva ou fale em {lang.pt}.
            <textarea className="input min-h-[140px]" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} value={txt} onChange={e => setTxt(e.target.value)} />
          </label>
          <div className="flex gap-2 mt-3"><button className="btn y" disabled={!txt.trim()} onClick={() => { setPhase('conferir'); const x = recallScore(txt, scene, pack); logEvent({ kind: 'drill', modality: 'write', result: x.hit.length === scene.objects.length ? 'ok' : x.hit.length ? 'partial' : 'fail', n: x.hit.length, src: 'cenas', item: scene.id, meta: { act: 'lembrar', total: scene.objects.length } }, code); const d = day(code); d.drills = (d.drills || 0) + 1; saveDay(code) }}>Conferir</button><Mic value={txt} onText={setTxt} /></div>
        </div>}
        {res && <div className="panel">
          <div className="display text-[36px] num">{res.hit.length}/{scene.objects.length}</div>
          <p className="text-muted text-sm">objetos lembrados (verde). Os vermelhos ficaram de fora.</p>
          {res.miss.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{res.miss.map(k => <span key={k} className="tag" style={{ fontFamily: lang.font }}>{pack.items[k]?.w}</span>)}</div>}
          <div className="mt-4"><RecastBox key={txt} ctx={`Describe from memory a picture "${scene.pt}" that showed: ${scene.objects.map(o => pack.items[o.k]?.w).join(', ')}. Relations: ${pack.rel.join(' ')}`} initial={txt} /></div>
          <button className="btn ghost mt-3" onClick={() => { setTxt(''); setLeft(30); setPhase('ver'); bump() }}>De novo</button>
        </div>}
      </div>
    </div>
  )
}

/** Palácio da memória (experimental, inspirado no KMind Palace): rota pelos objetos, 1 palavra difícil por locus, história absurda. */
function PalaceRoom({ scene, pack }: { scene: Scene; pack: LangPack }) {
  const code = pack.lang, lang = byCode(code), d = L(code)
  const caps = useCaps(), ask = useAsk()
  const [p, setP] = useState<Palace | null | undefined>(undefined)
  const [mode, setMode] = useState<'ver' | 'andar'>('ver')
  const [i, setI] = useState(0), [shown, setShown] = useState(false), [ok, setOk] = useState(0)
  const [edit, setEdit] = useState('')
  useEffect(() => { let live = true; getPalace(code, scene.id).then(x => live && setP(x)); return () => { live = false } }, [code, scene.id])
  const loc = (k: string) => pack.items[k]?.w || k
  if (p === undefined) return <p className="text-muted">Abrindo…</p>
  if (!p || !p.stops.length) {
    const can = buildPalace(scene, code, d.cards, Date.now()).stops.length
    return (<div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] max-[860px]:grid-cols-1 gap-6 items-start">
      <SceneView scene={scene} lang={code} />
      <div className="panel">
        <p className="text-sm text-muted mb-3">Método de loci: cada objeto da {scene.pt.toLowerCase()} guarda uma palavra que você já esqueceu pelo menos uma vez (ou a de menor estabilidade). A rota segue a ordem espacial dos objetos.</p>
        {can ? <button className="btn y" onClick={() => { const x = buildPalace(scene, code, d.cards, Date.now()); savePalace(x); setP(x) }}>Montar com {can} palavras difíceis</button>
          : <p className="text-muted">Ainda não há cards revisados neste idioma para guardar no palácio.</p>}
      </div>
    </div>)
  }
  const stop = p.stops[Math.min(i, p.stops.length - 1)]
  const numbers = Object.fromEntries(p.stops.map((s, k) => [s.o, String(k + 1)]))
  async function story(k: number) {
    const st = p!.stops[k]
    const j = await ask.run<{ story: string }>(palaceStoryPrompt(code, scene.pt, ptOf(scene, st.o), st.word, st.pt || ''), 'quick'); if (!j?.story) return
    const np = { ...p!, stops: p!.stops.map((x, n) => n === k ? { ...x, story: String(j.story).slice(0, 240) } : x) }; savePalace(np); setP(np)
  }
  if (mode === 'andar') {
    if (i >= p.stops.length) return <div className="panel text-center"><div className="display text-[40px] italic">{ok}/{p.stops.length}</div><p className="text-muted">palavras lembradas no percurso.</p><button className="btn y mt-2" onClick={() => { setI(0); setOk(0); setShown(false) }}>Percorrer de novo</button> <button className="btn ghost mt-2" onClick={() => { setMode('ver'); setI(0) }}>Ver o palácio</button></div>
    const grade = (good: boolean) => { logEvent({ kind: 'drill', modality: 'recall', result: good ? 'ok' : 'fail', src: 'cenas', item: stop.card, meta: { act: 'palacio', locus: stop.o } }, code); if (good) setOk(x => x + 1); if (i === p.stops.length - 1) savePalace({ ...p, walks: p.walks + 1 }); setI(x => x + 1); setShown(false) }
    return (<div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] max-[860px]:grid-cols-1 gap-6 items-start">
      <SceneView scene={scene} marks={{ [stop.o]: shown ? 'ok' : 'focus' }} labels={{ [stop.o]: String(i + 1) }} lang={code} />
      <div className="panel">
        <div className="text-sm text-muted num mb-2">Parada {i + 1} de {p.stops.length} · <span style={{ fontFamily: lang.font }}>{loc(stop.o)}</span></div>
        <p>Que palavra está guardada aqui? Pense antes de revelar.</p>
        {!shown ? <button className="btn y mt-3" onClick={() => setShown(true)}>Revelar</button> : <>
          <div className="mt-3"><Word code={code} w={stop.word} />{stop.pt && <div className="text-muted">{stop.pt}</div>}{stop.story && <p className="text-sm text-muted mt-1">{stop.story}</p>}</div>
          <div className="flex gap-2 mt-3"><button className="btn" onClick={() => grade(false)}>Não lembrei</button><button className="btn y" onClick={() => grade(true)}>Lembrei</button></div>
        </>}
      </div>
    </div>)
  }
  return (<div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] max-[860px]:grid-cols-1 gap-6 items-start">
    <SceneView scene={scene} labels={numbers} lang={code} onTap={k => { const n = p.stops.findIndex(s => s.o === k); if (n >= 0) setI(n) }} marks={{ [stop.o]: 'focus' }} />
    <div className="flex flex-col gap-3">
      <div className="flex gap-2 flex-wrap"><button className="btn y" onClick={() => { setMode('andar'); setI(0); setOk(0); setShown(false) }}>Percorrer de memória</button><span className="text-sm text-muted self-center">{p.walks} percursos</span></div>
      <ol className="flex flex-col gap-2">{p.stops.map((s, k) => (
        <li key={s.o} className={'rounded-[10px] border px-3 py-2 ' + (k === i ? 'border-ink' : 'border-line')} onClick={() => setI(k)}>
          <div className="flex justify-between gap-2 items-baseline"><span><span className="num text-muted">{k + 1}.</span> <span style={{ fontFamily: lang.font }}>{loc(s.o)}</span> → <b style={{ fontFamily: lang.font }} dir={lang.rtl ? 'rtl' : 'ltr'}>{s.word}</b></span><span className="text-sm text-muted">{s.pt}</span></div>
          {k === i && (edit === s.o
            ? <div className="mt-2"><textarea className="input min-h-[70px]" defaultValue={s.story || ''} id={'st-' + s.o} /><button className="btn sm mt-1" onClick={() => { const v = (document.getElementById('st-' + s.o) as HTMLTextAreaElement).value.slice(0, 240); const np = { ...p, stops: p.stops.map((x, n) => n === k ? { ...x, story: v } : x) }; savePalace(np); setP(np); setEdit('') }}>Guardar</button></div>
            : <div className="mt-1 text-sm">{s.story ? <p className="text-muted">{s.story}</p> : <p className="text-muted">Imagine a palavra fazendo algo absurdo neste lugar.</p>}
              <div className="flex gap-2 mt-1"><button className="btn sm ghost" onClick={() => setEdit(s.o)}>Escrever história</button>{caps.ai && <button className="btn sm ghost" disabled={ask.busy} onClick={() => story(k)}>{ask.busy ? '…' : 'História com o Claude'}</button>}</div></div>)}
        </li>))}</ol>
      {ask.node}
      <button className="btn sm ghost self-start" onClick={() => { delPalace(code, scene.id); setP(null) }}>Desmontar o palácio</button>
    </div>
  </div>)
}

// ---------- fatia 3: o que já sei ----------
function KnowDots({ k }: { k: Record<string, Know> }) {
  const v = Object.values(k), sum = knowSummary(k)
  return (
    <div className="px-3.5 pb-2.5 -mt-1 flex items-center gap-1" aria-label={`${sum.firm} firmes e ${sum.learning} aprendendo de ${sum.total}`} title={`${sum.firm} firmes · ${sum.learning} aprendendo · ${sum.total - sum.firm - sum.learning} sem evidência`}>
      {v.map((x, i) => <span key={i} className="inline-block w-[7px] h-[7px] rounded-full" style={{ background: x === 2 ? 'var(--ok)' : x === 1 ? 'color-mix(in oklab, var(--blue) 55%, transparent)' : 'var(--line2)' }} />)}
    </div>
  )
}
function KnowLegend({ k }: { k: Record<string, Know> }) {
  const s = knowSummary(k)
  return <p className="text-sm text-muted mb-3"><span className="text-ok font-semibold">{s.firm} firmes</span> (card maduro ou palavra conhecida) · <span style={{ color: 'var(--blue)' }} className="font-semibold">{s.learning} aprendendo</span> · {s.total - s.firm - s.learning} sem evidência ainda.</p>
}

// ---------- fatia 3: Pares (figura ↔ palavra) ----------
interface PairItem { id: string; scene: Scene; k: string; w: string; pack: LangPack }
/**
 * Pares figura ↔ palavra. [INSPIRADO EM: LangTrainer modo Images · github.com/raydac/langtrainer · Apache-2.0]
 * Diferenças: toque em vez de arrastar (celular), retorno por par em vez de só no fim, e a resposta só aparece no 2º erro.
 * "Misturar cenas" intercala os objetos de todas as cenas com vocabulário neste idioma (palavra repetida fica uma vez).
 */
function PairsGame({ scene, pack }: { scene: Scene; pack: LangPack }) {
  const code = pack.lang, lang = byCode(code)
  const [mix, setMix] = useState(false)
  const [seed, setSeed] = useState(() => Date.now() % 100000)
  const items = useMemo<PairItem[]>(() => {
    const from = (s: Scene, p: LangPack) => s.objects.filter(o => p.items[o.k]).map(o => ({ id: s.id + ':' + o.k, scene: s, k: o.k, w: p.items[o.k].w, pack: p }))
    if (!mix) return from(scene, pack)
    const all = allScenes().flatMap(s => { const p = s.id === scene.id ? pack : packNow(code, s.id); return p ? from(s, p) : [] })
    return uniqueByWord(all)
  }, [mix, scene, pack, code])
  const stages = useMemo(() => pairStages(items, seed), [items, seed])
  const [si, setSi] = useState(0)
  const [st, setSt] = useState<PairState>({ done: {}, miss: {} })
  const [word, setWord] = useState(''), [pic, setPic] = useState('')
  const [flash, setFlash] = useState('')
  const [score, setScore] = useState({ ok: 0, n: 0 })
  const stage = stages[si] || []
  const words = useMemo(() => shuffle(stage, rng(seed + si * 7919)), [stage, seed, si])
  const thumbs = useMemo(() => Object.fromEntries(stage.map(x => [x.id, svgDataUrl(objectSvg(x.scene, x.k))])), [stage])
  const restart = (m = mix) => { setMix(m); setSeed(x => x + 1); setSi(0); setSt({ done: {}, miss: {} }); setWord(''); setPic(''); setScore({ ok: 0, n: 0 }) }
  function attempt(w: string, p: string) {
    const r = pairTry(st, w, p)
    setWord(''); setPic('')
    const it = stage.find(x => x.id === w)!
    if (r.v === 'wrong') { setSt(r.st); setFlash(p); setTimeout(() => setFlash(''), 650); return }
    setSt(r.st); say(it.w, code)
    const first = r.v === 'ok' && !st.miss[w]
    setScore(x => ({ ok: x.ok + (first ? 1 : 0), n: x.n + 1 }))
    countDrill(code, 'pares', first, it.scene.id, it.k, st.miss[w] || 0)
  }
  const pickWord = (id: string) => { if (st.done[id]) return; if (pic) attempt(id, pic); else setWord(w => (w === id ? '' : id)) }
  const pickPic = (id: string) => { if (st.done[id]) return; if (word) attempt(word, id); else setPic(p => (p === id ? '' : id)) }
  if (!items.length) return <p className="text-muted">Nada para casar nesta cena.</p>
  if (si >= stages.length) return <Done ok={score.ok} n={score.n} restart={() => restart()} />
  const stageDone = stage.every(x => st.done[x.id])
  const font = { fontFamily: lang.font }, dir = lang.rtl ? 'rtl' : 'ltr'
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span className="text-sm text-muted num">Etapa {si + 1} de {stages.length} · {score.ok} de primeira</span>
        <button className="btn sm ghost" aria-pressed={mix} onClick={() => restart(!mix)} title="Intercalar objetos de todas as cenas com vocabulário neste idioma">{mix ? 'Só esta cena' : 'Misturar cenas'}</button>
      </div>
      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] max-[860px]:grid-cols-1 gap-6 items-start">
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {stage.map(x => { const d = st.done[x.id], sel = pic === x.id, bad = flash === x.id
            return (
              <button key={x.id} onClick={() => pickPic(x.id)} disabled={!!d} aria-pressed={sel} aria-label={d ? x.w : 'figura'}
                className={'rounded-[12px] border bg-panel p-1.5 sm:p-2 flex flex-col items-center gap-1 transition-colors ' + (bad ? 'border-[var(--red)] vis-shake' : d === 'ok' ? 'border-[var(--ok)]' : d === 'shown' ? 'border-[var(--yellow,#c9a227)]' : sel ? 'border-ink' : 'border-line hover:border-ink')}>
                <img src={thumbs[x.id]} alt="" className="block w-full aspect-square object-contain" draggable={false} />
                <span className={'min-h-[1.5em] text-[15px] font-semibold ' + (d === 'ok' ? 'text-ok' : '')} dir={dir} style={font}>{d ? x.w : ''}</span>
              </button>) })}
        </div>
        <div className="panel">
          <p className="text-sm text-muted mb-2">{word ? 'Agora toque na figura.' : pic ? 'Agora toque na palavra.' : 'Toque numa palavra (ou numa figura).'}</p>
          <div className="flex flex-col gap-2">
            {words.map(x => { const d = st.done[x.id]
              return <button key={x.id} onClick={() => pickWord(x.id)} disabled={!!d} aria-pressed={word === x.id}
                className={'text-start rounded-[10px] border px-3.5 py-2 font-read text-[19px] transition-colors ' + (d ? 'border-line opacity-45' : word === x.id ? 'border-ink bg-[color-mix(in_oklab,var(--y)_30%,var(--bg))]' : 'border-line2 bg-raise hover:border-ink')}
                dir={dir} style={font}>{x.w}{(st.miss[x.id] || 0) > 0 && !d && <span className="text-sm text-red ms-2" dir="ltr" style={{ fontFamily: "inherit" }}>· 1 erro</span>}</button> })}
          </div>
          {stageDone && <button className="btn y mt-3" onClick={() => { setSi(i => i + 1); setSt({ done: {}, miss: {} }) }}>{si + 1 < stages.length ? 'Próxima etapa' : 'Ver resultado'}</button>}
          {canSpeak() && <p className="text-sm text-muted mt-3">Cada acerto fala a palavra.</p>}
        </div>
      </div>
    </div>
  )
}
