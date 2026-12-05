import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { caps, onCaps, mountSoundButton, setAudioNotifier, audio } from './lib/claude'
import { app, bump, toast, useApp, go, setLang, queueFor, focusLangs, maintainLangs, day, saveDay, L } from './state'
import { byCode } from './lib/languages'
import { applyCover, coverVars } from './lib/covers'
import Today from './views/Today'
import Read from './views/Read'
import Listen from './views/Listen'
import Studio from './views/Studio'
import Train from './views/Train'
import Cards from './views/Cards'
import Drills from './views/Drills'
import Produce from './views/Produce'
import Missions from './views/Missions'
import Progress from './views/Progress'
import Campaign from './views/Campaign'
import Atlas from './views/Atlas'
import Bridges from './views/Bridges'
import Scenes from './views/Scenes'
import Lab from './views/Lab'
import { SheetHost } from './views/WordSheet'
import { BUILD, versionLabel } from './lib/buildInfo'
import UpdateBanner from './views/UpdateBanner'
import { OpeningWorld } from './views/world3d/OpeningWorld'
import { Icon } from './views/world3d/hud/icons'
import { initialWorldView, preferir3d } from './lib/world/viewMode'
import { notebookClockAllowed } from './lib/world/notebookClock'
import { lerAtalho, resolverAtalho, urlSemAtalho, type Atalho } from './lib/atalho'
import { agendarGravacao, iniciarLembrete } from './lib/lembreteRun'

const TABS: [string, string][] = [['hoje', 'Hoje'], ['ler', 'Ler'], ['ouvir', 'Ouvir'], ['estudio', 'Estúdio'], ['treinar', 'Treinar'], ['cards', 'Cards'], ['jogos', 'Jogos'], ['cenas', 'Cenas'], ['produzir', 'Falar e escrever'], ['missoes', 'Missões'], ['pontes', 'Pontes'], ['campanha', 'Campanha'], ['progresso', 'Progresso'], ['lab', 'Laboratório'], ['idiomas', 'Idiomas']]
const VIEWS: Record<string, () => React.ReactElement> = { jogar: () => <Campaign gameHome />, hoje: Today, ler: Read, ouvir: Listen, estudio: Studio, treinar: Train, cards: Cards, jogos: Drills, cenas: Scenes, produzir: Produce, missoes: () => <Missions />, pontes: Bridges, campanha: Campaign, progresso: Progress, lab: Lab, idiomas: Atlas }

// tempo ativo por habilidade (só conta com a aba visível e interação nos últimos 2 min)
let lastInput = Date.now()
if (typeof window !== 'undefined') {
  ;['pointerdown', 'keydown', 'scroll'].forEach(t => addEventListener(t, () => { lastInput = Date.now() }, { passive: true }))
  setInterval(() => {
    if (!app.ready || document.visibilityState !== 'visible' || Date.now() - lastInput > 120000 || !L()) return
    const tab = app.view === 'jogar' ? 'campanha' : app.view
    if (tab === 'campanha' && !notebookClockAllowed(app.global.current, initialWorldView(app.global.current) === 'beta')) return
    const d = day(); d.sec[tab] = (d.sec[tab] || 0) + 15; saveDay()
  }, 15000)
}

/** W22 (D-88): atalho do manifest ou toque na notificação do lembrete. "Estudar agora" olha a fila de todos os idiomas abertos. */
function abrirAtalho(a: Atalho) {
  const cur = app.global.current
  const comFila = queueFor(cur).length ? cur : [...focusLangs(), ...maintainLangs()].map(l => l.code).find(c => L(c) && queueFor(c).length)
  const d = resolverAtalho(a, { naFila: comFila ? 1 : 0 })
  if (a === 'estudar' && comFila && comFila !== cur) setLang(comFila)
  if (d.vista === '3d') preferir3d(cur)
  try { if (lerAtalho(location.search)) history.replaceState(null, '', urlSemAtalho(location.href, d.aba)) } catch { /* */ }
  go(d.aba)
}

function LangSwitch() {
  const [open, setOpen] = useState(false)
  const cur = byCode(app.global.current), lvl = app.global.langs[cur.code]?.level
  const list = [...focusLangs(), ...maintainLangs()]
  if (!list.find(l => l.code === cur.code)) list.unshift(cur)
  return (
    <div className="relative">
      <button className="flex items-center gap-2 rounded-md pl-2 pr-2.5 min-h-10 hover:bg-c0 transition-colors" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={`Idioma aberto: ${cur.pt}. Trocar`}>
        <i className="spine" aria-hidden /><span className="font-read text-[17px] font-semibold" style={{ fontFamily: cur.font }}>{cur.native}</span><span className="tag">{lvl}</span>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className={'text-muted transition-transform ' + (open ? 'rotate-180' : '')}><path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: .14 }}
            className="absolute z-50 mt-1.5 w-72 rounded-xl border border-line bg-raise p-1.5 shadow-[var(--pop)]" onMouseLeave={() => setOpen(false)}>
            <div className="kicker px-3 pt-2 pb-1.5">Cadernos abertos</div>
            {list.map(l => (
              <button key={l.code} className={'cov w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:bg-panel ' + (l.code === cur.code ? 'bg-panel' : '')} style={coverVars(l.code)}
                onClick={() => { setLang(l.code); setOpen(false) }}>
                <span className="flex items-center gap-2.5"><i className="spine" aria-hidden /><span><b className="font-read font-semibold" style={{ fontFamily: l.font }}>{l.native}</b> <span className="text-muted text-sm">{l.pt}</span></span></span>
                <span className="flex items-center gap-1">{queueFor(l.code).length > 0 && <span className="tag" style={{ background: 'var(--red)', color: '#fff' }} title="cards para revisar">{queueFor(l.code).length}</span>}<span className="tag">{app.global.langs[l.code].level}</span></span>
              </button>
            ))}
            <div className="h-px bg-line my-1.5 mx-2" />
            <button className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-muted hover:text-ink hover:bg-panel" onClick={() => { go('idiomas'); setOpen(false) }}>Estante com os 25 idiomas →</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Resolve a URL antes do primeiro quadro, inclusive quando a sincronização termina muito rápido. */
export function syncUrlView() {
  const shortcut = lerAtalho(location.search)
  const hash = location.hash.slice(1)
  const section = Object.hasOwn(VIEWS, hash) ? hash : 'jogar'
  const view = shortcut ? resolverAtalho(shortcut, { naFila: 0 }).aba : section
  if (app.view !== view) { app.view = view; bump() }
}

export default function App() {
  useApp()
  useEffect(() => {
    window.addEventListener('hashchange', syncUrlView)
    setAudioNotifier(toast)
    return () => window.removeEventListener('hashchange', syncUrlView)
  }, [])
  // atalho do manifest: uma vez, depois do boot do idioma
  const atalho = useRef(false)
  const pronto = app.ready && !!L()
  useEffect(() => {
    if (!pronto || atalho.current) return
    atalho.current = true
    const a = lerAtalho(location.search)
    if (a) abrirAtalho(a)
    iniciarLembrete(() => abrirAtalho('estudar'))
  }, [pronto])
  useEffect(() => { if (pronto) agendarGravacao() }, [app.v, pronto])
  const slot = useRef<HTMLSpanElement>(null)
  useEffect(() => { let done = false; const f = () => { if (!done && caps.tts && slot.current) { done = true; const el = slot.current; mountSoundButton(el).then(() => { if (!audio.soundDrawn) el.style.display = 'none' }) } }; f(); return onCaps(f) }, [])
  useEffect(() => { applyCover(app.global.current) }, [app.global.current])
  const gameHome = app.view === 'jogar'
  const V = VIEWS[app.view] || VIEWS.jogar
  const cur = byCode(app.global.current)
  const due = L() ? queueFor().length : 0
  return (
    <div className={gameHome ? 'game-home' : undefined}>
      <header className="study-bar sticky z-40 border-b border-line bg-[color-mix(in_oklab,var(--bg)_88%,transparent)] backdrop-blur-md" style={{ top: 'env(safe-area-inset-top,0px)' }}>
        <div className="gut"><div className="wrap flex flex-wrap items-center gap-x-4 gap-y-0 min-h-[56px]">
          <button className="font-read italic text-[19px] font-medium tracking-[-.01em] flex items-center gap-1.5" onClick={() => go('hoje')} aria-label="Idiomas, ir para Hoje">Idiomas</button>
          <span className="w-px h-5 bg-line max-[520px]:hidden" aria-hidden />
          <LangSwitch />
          <button className="study-play" onClick={() => go('jogar')}><Icon n="play" size={16} />Jogar</button>
          <span ref={slot} className="sound-slot inline-block w-10 h-10 flex-none" aria-hidden />
          <nav className="scroll-x fade-x min-[1000px]:[mask-image:none] flex gap-0.5 ml-auto max-[1000px]:ml-0 max-[1000px]:w-full max-[1000px]:-mx-3 max-[1000px]:pr-6" aria-label="Seções">
            {TABS.map(([k, n]) => (
              <button key={k} className="tab flex-none rounded-md px-3 min-h-11 whitespace-nowrap text-[15px]"
                aria-current={app.view === k} onClick={() => go(k)}>
                {n}{k === 'cards' && due > 0 && <span className="ml-1.5 inline-block min-w-5 rounded-full bg-red px-1.5 text-center text-[11px] font-semibold leading-5 text-white num">{due}</span>}
              </button>
            ))}
          </nav>
        </div></div>
      </header>
      <main lang={gameHome ? 'pt-BR' : cur.code} className={gameHome ? 'world-main' : 'pb-24'}>
        {gameHome ? (pronto ? <V key={cur.code} /> : <OpeningWorld />) : !pronto ? <div className="gut"><div className="wrap py-16 text-muted">Abrindo seus cadernos…</div></div> : (
          <AnimatePresence mode="wait">
            <motion.div key={app.view + app.global.current} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: .08 } }} transition={{ duration: .22, ease: [.2, .7, .2, 1] }}>
              <V />
            </motion.div>
          </AnimatePresence>
        )}
        <SheetHost />
        {!gameHome && <footer className="gut mt-10" style={{ paddingBottom: 'env(safe-area-inset-bottom,0px)' }}>
          <div className="wrap border-t border-line pt-3 text-center text-[11px] text-muted num"
            title={`commit ${BUILD.commit} · build ${BUILD.time || 'sem data'} (UTC)`} aria-label={`Versão no ar: ${versionLabel(BUILD)}`}>
            {versionLabel(BUILD)}
          </div>
        </footer>}
      </main>
      <div className="fixed left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2" style={{ bottom: 'calc(20px + env(safe-area-inset-bottom,0px))' }}>
        <UpdateBanner />
        <AnimatePresence>{app.toasts.map(t => (
          <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-lg bg-ink px-4 py-2.5 text-sm text-bg max-w-[min(92vw,520px)] shadow-[var(--pop)]">{t.msg}</motion.div>
        ))}</AnimatePresence>
      </div>
    </div>
  )
}
