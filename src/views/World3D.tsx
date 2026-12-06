// W21 (D-85): a Campanha em 3D. Cidade do idioma com prédios típicos, moradores que falam o idioma-alvo e entregam os
// desafios reais do city.ts (D-84) e as missões do W06. Sem WebGL, ou se o motor falhar, volta a cidade 2.5D.
// W23 (D-89): "Jogar" põe a cena em tela cheia com a interface de jogo por cima (ficha, minimapa, rastreador, barra de
// skills, balão de fala, mapa, diário); entrar numa casa abre a atividade dela ali mesmo, sem rolar a página.
// Nada aqui paga XP: falar com um morador ou entrar numa casa só leva à atividade onde a evidência acontece.
import { useEffect, useMemo, useRef, useState } from 'react'
import * as db from '../lib/store'
import { cover } from '../lib/covers'
import { speak } from '../lib/claude'
import { speakSituation } from '../lib/speech/eleven'
import { byCode } from '../lib/languages'
import { go as goView } from '../state'
import { greet, type Npc, type Station } from '../lib/game/city'
import type { Gear } from '../lib/game/rpg'
import { TRACKS, type Track } from '../lib/game/economy'
import type { QuestCheck } from '../lib/game/quests'
import { missionById } from '../data/missions'
import { worldFor, placeNpcs, RPG_RESIDENTS, type Near, type SayCtx, type Look } from '../lib/world/worlds'
import CityMap, { goTo } from './CityMap'
import { useSessionHold } from '../lib/sessionGuard'
import type { Engine } from './world3d/engine'
import { mapMarks, withQuest, QUEST_MARK, type Mark } from './world3d/hud/marks'
import { carregarDiretor } from '../lib/rpg/diretor/save'
import { encontrosNaRua } from '../lib/rpg/diretor/rua'
import type { EstadoDiretor } from '../lib/rpg/diretor/types'
import { placeMarks, nearPlace, portasComEncontro, destinoRpg } from './world3d/hud/places'
import { Icon } from './world3d/hud/icons'
import { ActionBar, BeastWin, DoorFade, GameWindow, JournalWin, MapWin, MenuButton, Minimap, PlayerFrame, SheetWin, SkillsWin, Tracker, markIcon, type HudData, type Pose } from './world3d/hud/Hud'
import { ROOMS, TRACK_ROOM, RoomBody, type Room } from './world3d/hud/Interior'
import { Duel } from './world3d/hud/Duel'
import { Radio } from './world3d/hud/Radio'
import { Reading } from './world3d/hud/Reading'
import { Speak } from './world3d/hud/Speak'
import { Gym } from './world3d/hud/Gym'

/** Encontros de estudo dentro do mundo e a aba de cada um (mesmo núcleo, mesma evidência). */
type EncKind = 'duel' | 'radio' | 'read' | 'speak' | 'gym'
const ENC_GO: Record<EncKind, string> = { duel: 'cards', radio: 'ouvir', read: 'ler', speak: 'produzir', gym: 'treinar' }
const ENC_PLACE: Record<EncKind, string> = { duel: 'Arquivo', radio: 'Rádio', read: 'Biblioteca', speak: 'Praça', gym: 'Turnhalle' }
import { realLinesFor, pickScene, sceneLinesFor, playLine, stopLine, type RealLine } from './world3d/hud/realLines'
import { npcRole } from '../lib/voices'
import { Adventure, temHistoriaPedida } from './rpg/Adventure'
import { activeQuest, loadBonds, type QuestView } from '../lib/rpg/save'
import { convites, tick } from '../lib/rpg/bonds'
import { BONDS } from '../lib/rpg/stories'
import { L, app } from '../state'
import { TapText } from './WordSheet'
import { glossForLine } from '../lib/rpg/curriculum'
import * as store from '../lib/store'
import { today } from '../lib/text'
import { isNew } from '../lib/fsrs'
import { Talk } from './world3d/talk/Talk'
import { GameMenu, GameMenuButton, leaveGame } from './world3d/GameMenu'
import { GameCity } from './world3d/GameCity'
import { canTalk, talkStatus, type TalkStatus } from '../lib/speech/convai'
import { hasPersona } from '../lib/speech/guided'

type Avatar = Look['model']
const AVATARS: [Avatar, string][] = [['man', 'Ele'], ['woman', 'Ela'], ['adventurer', 'Viajante'], ['hooded', 'Capuz']]
/** "Ele" e "Ela" usam o corpo do Meshy do jogador quando o pacote HD tem; sem ele, o motor cai no man/woman de antes. */
const PLAYER_BODY: Partial<Record<Avatar, Avatar>> = { man: 'player_m', woman: 'player_f' }
/** Avisa a Campanha para reler o histórico depois de uma atividade feita dentro do mundo. */
export const REFRESH_EVT = 'idiomas:campanha-refresh'

export interface World3DProps {
  code: string; stations: Station[]; npcs: Npc[]; gear: Gear[]; baseLv: number; title: string; ctx: SayCtx; beastAlive: boolean
  /** Números da ficha, da fera e das missões para o HUD (W23). Sem eles, o HUD mostra só mapa e conversa. */
  hud?: HudData
  gameHome?: boolean
  onWorldView?: (view: '3d' | '2d' | 'beta') => void
}

export type LegacyView = '3d' | '2d'

export default function World3D(p: World3DProps & { mode: LegacyView; controls: (view: LegacyView) => React.ReactNode }) {
  const [failed, setFailed] = useState<string | null>(null)
  const mode = failed ? '2d' : p.mode
  const toggle = p.controls(mode)
  if (mode === '2d') {
    if (p.gameHome) return <GameCity {...p} reason={failed} on3d={() => { setFailed(null); p.onWorldView?.('3d') }}
      onRefresh={() => dispatchEvent(new Event(REFRESH_EVT))} />
    return (
      <>
        <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
          <button className="btn sm y" onClick={() => goView('jogar')}><Icon n="play" size={16} />Jogar</button>
          {failed && <span className="text-[12.5px] text-muted">{failed}</span>}{toggle}
        </div>
        <CityMap code={p.code} stations={p.stations} npcs={p.npcs} gear={p.gear} baseLv={p.baseLv} title={p.title} />
      </>
    )
  }
  return <Scene key={p.gameHome ? 'jogo' : 'campanha'} {...p} toggle={toggle} onFail={setFailed} />
}

type Win = null | 'sheet' | 'skills' | 'map' | 'journal' | 'beast' | 'menu' | 'settings' | 'adv'

/** Texto que aparece letra a letra (fala do morador); toque completa. */
function useTyped(text: string | null) {
  const [n, setN] = useState(0)
  const timer = useRef(0)
  useEffect(() => {
    if (!text) return
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) { setN(text.length); return }
    setN(0)
    let i = 0
    const t = window.setInterval(() => { i += 2; setN(i); if (i >= text.length) clearInterval(t) }, 28)
    timer.current = t
    return () => clearInterval(t)
  }, [text])
  // tocar completa de vez: o intervalo para, senão ele volta a esconder o resto
  const finish = () => { clearInterval(timer.current); if (text) setN(text.length) }
  return [text ? text.slice(0, n) : '', finish] as const
}

function Scene(p: World3DProps & { toggle: React.ReactNode; onFail: (why: string) => void }) {
  const cv = useRef<HTMLCanvasElement | null>(null)
  const eng = useRef<Engine | null>(null)
  const accent = cover(p.code).light
  const world = useMemo(() => worldFor(p.code, greet(p.code), accent), [p.code, accent])
  const placed = useMemo(() => placeNpcs(world, p.npcs), [world, p.npcs])
  /** Aventura ativa (missão-piloto do RPG): relida ao abrir o mundo e ao fechar a janela, porque o passo muda. */
  const [quest, setQuest] = useState<QuestView | null>(null)
  const [questTick, setQuestTick] = useState(0)
  useEffect(() => { let on = true; void activeQuest(p.code).then(v => { if (on) setQuest(v) }).catch(() => { /* sem aventura */ }); return () => { on = false } }, [p.code, questTick])
  /** Convites de vínculo pendentes (RPG-23) nesta língua: quem convida é o NPC ou, para animal e criança, quem responde por ele. */
  const [invites, setInvites] = useState<{ npc: string; nome: string; titulo: string }[]>([])
  useEffect(() => {
    let on = true
    // avança o relógio de dias jogados aqui mesmo (o activeQuest grava o mesmo tick com atraso), para não ler o dia anterior
    const d = new Date(), hoje = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    void loadBonds().then(w0 => { const w = tick(w0, hoje); if (on) setInvites(convites(BONDS.filter(b => b.lingua === p.code), w).map(x => ({ npc: x.bond.responsavel || x.bond.npc, nome: x.bond.nome, titulo: x.capitulo.titulo }))) }).catch(() => { /* sem vínculos */ })
    return () => { on = false }
  }, [p.code, questTick])
  // ids do pacote HD do site (casas de fundo com porta); no Artifact fica null e essas portas não aparecem
  const [hdIds, setHdIds] = useState<Set<string> | null>(null)
  useEffect(() => { let on = true; void import('./world3d/build').then(m => m.hdManifest()).then(x => { if (on) setHdIds(x) }); return () => { on = false } }, [])
  const [diretorRua, setDiretorRua] = useState<EstadoDiretor | null>(null)
  const [horaRua, setHoraRua] = useState(() => Math.floor(Date.now() / 60_000))
  useEffect(() => {
    if (p.code !== 'de') return
    const t = setInterval(() => setHoraRua(Math.floor(Date.now() / 60_000)), 60_000)
    return () => clearInterval(t)
  }, [p.code])
  useEffect(() => {
    let on = true
    setDiretorRua(null)
    if (p.code === 'de') void carregarDiretor().then(w => { if (on) setDiretorRua(w) }).catch(() => {})
    return () => { on = false }
  }, [p.code, questTick])
  const encontrosRua = useMemo(() => encontrosNaRua(diretorRua, new Date(horaRua * 60_000)), [diretorRua, horaRua])
  const marks = useMemo(() => withQuest([...portasComEncontro(world, mapMarks(world, placed, p.stations, id => missionById(id)?.title || null), encontrosRua), ...placeMarks(world, hdIds, encontrosRua)], [quest && quest.estado !== 'feita' ? quest.npc : undefined, ...invites.map(i => i.npc)]), [world, placed, p.stations, quest, invites, hdIds, encontrosRua])
  const [avatar, setAvatar] = useState<Avatar | null>(null)
  const [engNear, setNear] = useState<Near | null>(null)
  /** Portas dos lugares da Aventura (padaria, mural…): o motor não as conhece, então o HUD mede a distância. */
  const [placeNear, setPlaceNear] = useState<Near | null>(null)
  const near = engNear || placeNear
  const [talk, setTalk] = useState<Near | null>(null)
  const [ready, setReady] = useState<{ kit: boolean } | null>(null)
  const [q, setQ] = useState<'alta' | 'leve'>('alta')
  const [play, setPlayS] = useState(!!p.gameHome)
  const playRef = useRef(play); playRef.current = play
  const [win, setWin] = useState<Win>(null)
  // ao sair da Aventura por qualquer caminho (X, Esc, U, outra janela), grava o que estava adiado e relê o passo
  // outra parte do jogo (casa, convite) pede a janela Aventura; a aba é escolhida pela própria janela
  useEffect(() => {
    const f = () => { if (!playRef.current) setPlay(true); setEnc(null); setRoom(null); setTalk(null); setWin('adv') }
    addEventListener('idiomas:rpg-abrir', f)
    // link ?historia=<id>: a Aventura já guardou o pedido ao carregar (Adventure.tsx); aqui só abre a janela
    if (temHistoriaPedida()) f()
    return () => removeEventListener('idiomas:rpg-abrir', f)
  }, [])
  const wasAdv = useRef(false)
  useEffect(() => {
    if (wasAdv.current && win !== 'adv') { store.flushDelayed(); void store.idle().then(() => setQuestTick(t => t + 1)) }
    wasAdv.current = win === 'adv'
  }, [win])
  const [room, setRoom] = useState<{ room: Room; name: string; sub: string } | null>(null)
  const [fade, setFade] = useState<{ name: string; sub: string } | null>(null)
  /** Encontro de estudo sobre o mundo (cards no Arquivo, escuta no Rádio): a cena continua atrás. */
  const [enc, setEnc] = useState<null | { kind: EncKind; place: string }>(null)
  useSessionHold('mundo', !!room || !!talk || !!enc)
  // modo foto (W23, direção de arte): cena limpa, sem HUD nem etiquetas, para revisar o visual
  const [photo, setPhoto] = useState(false)
  useEffect(() => { eng.current?.setTags(!photo) }, [photo, ready])
  useEffect(() => { if (!play) setPhoto(false) }, [play])
  // qualquer interação (conversa, porta, encontro, janela) sai do modo foto, para nada acontecer escondido
  useEffect(() => { if (photo && (talk || room || enc || win)) setPhoto(false) }, [photo, talk, room, enc, win])
  // rastreador recolhido por padrão (direção de arte: a cena primeiro); a escolha fica gravada
  const [trackOpen, setTrackOpenS] = useState(() => { try { return localStorage.getItem('idiomas.mundo.rastreador') === '1' } catch { return false } })
  const setTrackOpen = (b: boolean) => { setTrackOpenS(b); try { localStorage.setItem('idiomas.mundo.rastreador', b ? '1' : '0') } catch { /* */ } }
  const [banner, setBanner] = useState(false)
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  const lang = byCode(p.code)
  const hud = p.hud
  // tocar na palavra abre o painel do léxico (WordSheet), que usa o idioma aberto: só quando a fala é dele
  const tap = p.code === app.global.current

  const setPlay = (b: boolean) => {
    setPlayS(b); setWin(null); setTalk(null); setEnc(null)
  }
  const leaveForCampaign = () => { setPlay(false); leaveGame('campanha') }
  // tela cheia: a página por baixo não rola; o nome da cidade aparece por uns segundos
  useEffect(() => {
    if (!play) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    setBanner(true)
    const t = setTimeout(() => setBanner(false), 3200)
    return () => { document.body.style.overflow = prev; clearTimeout(t) }
  }, [play])

  // aparência guardada por idioma (I-154)
  useEffect(() => {
    let live = true
    db.get<{ model: Avatar }>(`l-${p.code}/game/avatar`).then(r => live && setAvatar(r?.model || 'man')).catch(() => live && setAvatar('man'))
    return () => { live = false }
  }, [p.code])
  const pick = (m: Avatar) => { setAvatar(m); db.put(`l-${p.code}/game/avatar`, { model: m, t: Date.now() }, 0) }

  // o motor nasce uma vez por idioma/aparência
  const live = useRef({ p, placed })
  useEffect(() => { live.current = { p, placed } })
  useEffect(() => {
    if (!avatar || !cv.current) return
    const canvas = cv.current
    let gone = false, e: Engine | null = null
    setReady(null)
    import('./world3d/engine').then(async m => {
      if (gone) return
      if (!m.hasWebGL()) { p.onFail('Este aparelho não abriu o 3D (sem WebGL). Mostrando a cidade 2.5D.'); return }
      e = await m.createEngine({
        canvas, world, stations: live.current.p.stations, placed: live.current.placed, avatar: PLAYER_BODY[avatar] || avatar, accent, beastAlive: p.beastAlive,
        onNear: n => { if (!gone) setNear(n) },
        onInteract: n => { if (!gone) setTalk(n) },
        onReady: info => { if (!gone) setReady(info) },
      })
      if (gone) { e.dispose(); return }
      eng.current = e; setQ(e.quality())
    }).catch(err => { console.error(err); if (!gone) p.onFail('O 3D não abriu neste aparelho. Mostrando a cidade 2.5D.') })
    return () => { gone = true; e?.dispose(); eng.current = null }
  }, [avatar, world])

  // desafios mudam (missão feita, fera caiu): só os moradores são refeitos
  const sig = p.npcs.map(n => n.id + (n.done ? '+' : '')).join(',') + '|' + p.stations.map(s => s.id + (s.badge || '')).join(',')
  useEffect(() => { eng.current?.setNpcs(placed, p.stations) }, [sig])

  useEffect(() => {
    if (!play) { setPlaceNear(null); return }
    const t = setInterval(() => {
      const ps = eng.current?.pose()
      const n = ps ? nearPlace(marks, ps.x, ps.z) : null
      setPlaceNear(o => (o?.id === n?.id ? o : n))
    }, 250)
    return () => clearInterval(t)
  }, [play, marks])
  const markOf = (n: Near | null) => (n ? marks.find(m => m.kind === n.kind && m.id === n.id) || null : null)
  const pose = (): Pose | null => eng.current?.pose() || null

  // ---------- entrar em casas, missões e janelas
  const enter = (name: string, sub: string, r: Room) => {
    setTalk(null); setWin(null)
    if (!play) setPlay(true)
    setFade({ name, sub })
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    setTimeout(() => { setRoom({ room: r, name, sub }); setFade(null) }, reduce ? 0 : 520)
  }
  const leaveRoom = () => { setRoom(null); window.dispatchEvent(new Event(REFRESH_EVT)) }
  const leaveEnc = () => { setEnc(null); window.dispatchEvent(new Event(REFRESH_EVT)) }
  /** Do encontro para a aba completa (gerar palavras, baralho, ditado), ainda dentro do mundo. */
  const fullOf = (e: { kind: EncKind; place: string }) => { const go = ENC_GO[e.kind]; setEnc(null); enter(e.place, ROOMS[go].title, { kind: 'view', go }) }
  // janela ou encontro aberto: o teclado é do HUD, não do boneco
  useEffect(() => { eng.current?.setInput(!win && !enc && !room) }, [win, enc, room, ready])
  // conversa: a câmera enquadra você e o morador por cima do ombro, e volta a seguir quando ela fecha
  useEffect(() => { eng.current?.focus(talk) }, [talk?.kind, talk?.id, ready])
  const stationName = (go: string) => marks.find(m => m.kind === 'station' && m.go === go)?.name
  /** Destino de um desafio, missão do dia ou skill. */
  const openGo = (target: string, who?: string) => {
    if (target === '#fera') { setTalk(null); setWin('beast'); return }
    if (target === 'campanha' || target === '#chefe') { enter(who || 'Chefe da semana', 'Frases inéditas, sem pista', { kind: 'boss' }); return }
    const ek = (Object.keys(ENC_GO) as EncKind[]).find(k => ENC_GO[k] === target)
    if (ek) {
      setTalk(null); setWin(null); if (!play) setPlay(true)
      setEnc({ kind: ek, place: who || stationName(target) || ENC_PLACE[ek] })
      return
    }
    const r = ROOMS[target]
    if (r) { enter(who || stationName(target) || r.title, r.title, { kind: 'view', go: target }); return }
    const destino = destinoRpg(target)
    if (destino) {
      // lugar da Aventura: atravessa a porta e abre a aba certa sobre o mundo
      setTalk(null); setWin(null)
      setFade({ name: who || 'Aventura', sub: marks.find(m => m.go === target)?.label || '' })
      const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
      setTimeout(() => { setFade(null); dispatchEvent(new CustomEvent('idiomas:rpg-abrir', { detail: destino })) }, reduce ? 0 : 520)
      return
    }
    if (target.startsWith('#')) { setPlay(false); goTo(target) }
    else leaveGame(target)
  }
  const train = (t: Track) => openGo(TRACK_ROOM[t])
  const walkTo = (m: Mark) => {
    setWin(null); setTalk(null)
    const a = Math.atan2((pose()?.x ?? m.x) - m.x, (pose()?.z ?? m.z + 1) - m.z)
    const off = m.kind === 'station' ? 0 : 1.3
    eng.current?.walkTo(m.x + Math.sin(a) * off, m.z + Math.cos(a) * off, { kind: m.kind, id: m.id, d: 0 })
  }

  // ---------- conversa
  const cur = markOf(talk)
  const curNpc = cur?.kind === 'npc' ? placed.find(x => x.npc.id === cur.id) : null
  const curMission = cur?.kind === 'mission' ? world.missionNpcs.find(x => x.mission === cur.id) : null
  // a pessoa do próximo passo da aventura oferece a janela no balão
  const questHere = !!(quest && quest.estado !== 'feita' && cur && quest.npc && QUEST_MARK[quest.npc] === cur.id)
  const line = curNpc ? world.say(curNpc.npc, p.ctx) : curMission ? curMission.line : null
  // frases reais com gravação humana (Tatoeba do repositório e, no site, o Corpus Engine): o morador fala uma delas
  const [reals, setReals] = useState<RealLine[]>([])
  const studying = useMemo(() => {
    const d = L(p.code), now = Date.now()
    const due = d ? d.cards.filter(c => !isNew(c) && (c.due || 0) <= now).map(c => c.lemma) : []
    return [p.ctx.lemma, ...due].filter((x): x is string => !!x).map(x => x.replace(/^(der|die|das|el|la|le|il|lo) /i, '')).slice(0, 12)
  }, [p.code, p.ctx.lemma])
  useEffect(() => { let live = true; realLinesFor(p.code, studying).then(x => live && setReals(x)).catch(() => { /* sem frases reais */ }); return () => { live = false } }, [p.code])
  // só frase da cena do morador (feira, pronto-socorro…); sem nenhuma, ele vai direto para a fala dele (D-90)
  const scene = curNpc ? npcRole(p.code, curNpc.npc.id) : curMission ? curMission.mission : ''
  // null enquanto a busca da cena não volta: escolher antes trocaria a frase no meio (e cortaria a primeira)
  const [sceneReals, setSceneReals] = useState<RealLine[] | null>(null)
  useEffect(() => { let live = true; setSceneReals(null); if (scene) sceneLinesFor(p.code, scene).then(x => live && setSceneReals(x)); return () => { live = false } }, [p.code, scene])
  const real = talk && cur && cur.kind !== 'station' && scene && sceneReals ? pickScene([...sceneReals, ...reals], p.code, scene, `${cur.kind}:${cur.id}|${today()}`, studying) : null
  const [heard, setHeard] = useState<string | null>(null)
  const [realOn, setRealOn] = useState(false)
  const sayReal = (l: RealLine) => { setRealOn(true); void playLine(l).then(() => { setRealOn(false); setHeard(l.key) }) }
  // ao abrir a conversa, o morador fala a frase real primeiro (ouvir antes de ler)
  useEffect(() => {
    setHeard(null)
    let auto = true
    try { auto = localStorage.getItem('idiomas.mundo.voz') !== '0' } catch { /* */ }
    if (real && auto) sayReal(real)
    return () => stopLine()
  }, [real?.key, talk?.id])
  const balloonLine = real ? (heard === real.key ? real.text : null) : line
  const [typed, finish] = useTyped(talk ? balloonLine : null)
  // D-90: cada morador tem uma voz fixa (elenco do idioma em voices.json); no Artifact a voz do Claude ignora o campo
  const who = curNpc ? `npc:${curNpc.npc.id}` : curMission ? `npc:${curMission.mission}` : undefined
  /** Despedida com fala pronta do morador (D-90), quando ele tem uma. */
  const bye = () => {
    setTalk(null)
    let auto = true
    try { auto = localStorage.getItem('idiomas.mundo.voz') !== '0' } catch { /* */ }
    if (who && auto) void speakSituation(p.code, who.slice(4), 'tschuess')
  }
  const say = (t: string) => { void speak([{ text: t, voice: who }], p.code).catch(() => { /* sem voz: o texto está na tela */ }) }
  const task = curNpc ? curNpc.npc.line.replace(/^\S+!?\s/, '') : null
  const act: null | { label: string; run: () => void } = !cur ? null
    : cur.kind === 'station' ? { label: 'Entrar', run: () => openGo(cur.go!, cur.name) }
      : cur.kind === 'mission' && RPG_RESIDENTS.has(cur.id) ? { label: 'Abrir a Aventura', run: () => { setTalk(null); setWin('adv') } }
      : cur.kind === 'mission' ? { label: 'Começar a missão', run: () => enter(cur.name, cur.label, { kind: 'mission', id: cur.id }) }
        : curNpc && !curNpc.npc.done ? { label: 'Aceitar', run: () => openGo(curNpc.npc.go, stationName(curNpc.npc.go)) } : null
  // porta: vai direto para a transição, sem conversa
  useEffect(() => { if (talk?.kind === 'station' && cur?.go && play) { const c = cur; setTalk(null); openGo(c.go!, c.name) } }, [talk, play])
  // tocar num morador na vitrine já entra no jogo, com a conversa aberta
  // D-93: conversa livre por voz com o NPC âncora deste ponto (persona no servidor); a pessoa da aventura tem prioridade
  const [talkS, setTalkS] = useState<TalkStatus | null>(null)
  useEffect(() => { void talkStatus().then(setTalkS) }, [])
  const [chat, setChat] = useState<{ npc: string; name: string } | null>(null)
  const anchor = !cur || cur.kind === 'station' ? null
    : [questHere ? quest!.npc! : '', ...Object.keys(QUEST_MARK).filter(k => QUEST_MARK[k] === cur.id), cur.id].find(k => k && (canTalk(talkS, p.code, k) || hasPersona(p.code, k))) || null
  useEffect(() => { if (!talk) setChat(null) }, [talk])
  useEffect(() => { if (talk && !play) setPlayS(true) }, [talk, play])

  // balão sobre a cabeça, preso ao ponto do mundo
  const balloon = useRef<HTMLDivElement | null>(null)
  const focusMark = markOf(talk || near)
  const [offscreen, setOffscreen] = useState(false)
  useEffect(() => {
    if (!focusMark || room) return
    let raf = 0, off = false
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const el = balloon.current, e = eng.current
      if (!el || !e) return
      const s = e.project(focusMark.x, focusMark.h, focusMark.z)
      if (!s) { if (!off) { off = true; setOffscreen(true) } el.style.visibility = 'hidden'; return }
      if (off) { off = false; setOffscreen(false) }
      el.style.visibility = 'visible'
      // fica inteiro na tela; a ponta do balão continua apontando para a cabeça
      const bw = el.offsetWidth, bh = el.offsetHeight, W = cv.current?.clientWidth || innerWidth
      const x = Math.max(bw / 2 + 8, Math.min(W - bw / 2 - 8, s.x)), y = Math.max(bh + 20, s.y)
      el.style.setProperty('--tail', `${Math.max(-bw / 2 + 14, Math.min(bw / 2 - 14, s.x - x))}px`)
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [focusMark?.kind, focusMark?.id, room, play])

  // ---------- teclado do HUD (o motor já usa WASD, setas, Q/E, Shift, Espaço, Enter/F)
  useEffect(() => {
    if (!play) return
    const typing = (t: EventTarget | null) => !!(t as HTMLElement)?.closest?.('input, textarea, select, [contenteditable=true]')
    const f = (e: KeyboardEvent) => {
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (enc) return // o encontro cuida do próprio teclado (Esc, espaço, 1–4)
      const k = e.key.toLowerCase()
      if (photo) { if (k === 'escape' || k === 'p') { e.preventDefault(); setPhoto(false) } return }
      if (k === 'escape') {
        if (chat) setChat(null)
        else if (room) { if (!(e.target as HTMLElement)?.closest?.('.hud-room-b')) leaveRoom() }
        else if (win) setWin(null)
        else if (talk) setTalk(null)
        else setWin('menu')
        return
      }
      if (room || chat || talk) return
      if ((k === 'enter' || k === 'f') && !engNear && placeNear && !win && !(e.target as HTMLElement)?.closest?.('button, a')) { e.preventDefault(); setTalk(placeNear); return }
      if (k === 'p' && !win) { e.preventDefault(); setPhoto(true); return }
      const n = Number(k)
      if (n >= 1 && n <= 5) { train(TRACKS[n - 1]); return }
      const w: Record<string, Win> = { c: 'sheet', k: 'skills', m: 'map', j: 'journal', b: 'beast', u: 'adv' }
      if (w[k] && (hud || k === 'm' || k === 'j' || k === 'u')) { e.preventDefault(); setWin(x => (x === w[k] ? null : w[k])) }
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  })

  // ---------- joystick na tela (celular): flutuante, nasce onde o polegar toca no canto inferior esquerdo
  const stick = useRef<{ id: number; cx: number; cy: number } | null>(null)
  const [knob, setKnob] = useState<[number, number]>([0, 0])
  const [stickAt, setStickAt] = useState<[number, number] | null>(null)
  const R = 44, PAD = 12
  const sDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stick.current) return
    const r = e.currentTarget.getBoundingClientRect(), m = R + PAD
    const cx = Math.max(r.left + m, Math.min(r.right - m, e.clientX)), cy = Math.max(r.top + m, Math.min(r.bottom - m, e.clientY))
    e.currentTarget.setPointerCapture(e.pointerId)
    stick.current = { id: e.pointerId, cx, cy }
    setStickAt([cx - r.left, cy - r.top]); sMove(e)
  }
  const sMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = stick.current
    if (!s || s.id !== e.pointerId) return
    let dx = e.clientX - s.cx, dy = e.clientY - s.cy
    const d = Math.hypot(dx, dy); if (d > R) { dx = dx / d * R; dy = dy / d * R }
    // zona morta de 12%: o polegar parado não faz o boneco andar sozinho
    const n = Math.min(1, d / R), k = n < 0.12 ? 0 : (n - 0.12) / 0.88 / (n || 1)
    setKnob([dx, dy]); eng.current?.stick(dx / R * k, -dy / R * k)
  }
  const sUp = (e?: React.PointerEvent<HTMLDivElement>) => { if (e && stick.current && stick.current.id !== e.pointerId) return; stick.current = null; setStickAt(null); setKnob([0, 0]); eng.current?.stick(0, 0) }

  const slots = TRACKS.map((t, i) => ({ track: t, key: String(i + 1), badge: t === 'vocab' ? hud?.due : undefined }))
  const todo = marks.filter(m => m.kind === 'npc' && m.state === 'todo').length
  const narrow = typeof innerWidth === 'number' && innerWidth < 640
  const miniSize = narrow ? 104 : 148
  const credits = !(globalThis as { __IDIOMAS_KIT?: unknown }).__IDIOMAS_KIT

  return (
    <section className={play ? 'hud-full' : 'mb-10'} style={play ? { background: world.sky } : undefined} aria-label={play ? `${world.title}: jogo em tela cheia` : undefined}>
      {!play && (
        <div className="flex justify-between items-baseline gap-3 flex-wrap mb-2">
          <h2 className="display text-[22px]">{world.full ? <span style={{ fontFamily: lang?.font }}>{world.title}</span> : p.title}</h2>
          <div className="flex gap-1.5 items-center flex-wrap">{p.toggle}</div>
        </div>
      )}
      <div className={'relative overflow-hidden select-none ' + (play ? 'h-full' : 'rounded-lg border border-line')} style={{ background: world.sky }}>
        <canvas ref={cv} className="block w-full touch-none cursor-grab active:cursor-grabbing" style={{ height: play ? '100dvh' : 'clamp(340px, 62vw, 560px)', display: room ? 'none' : undefined }}
          role="img" aria-label={`${world.title}: cidade em 3D. Arraste para girar a câmera, toque no chão para andar, WASD ou setas para andar, Shift para caminhar, Espaço para rolar, Enter para falar.`} />
        {!ready && <div className="absolute inset-0 grid place-items-center text-sm" style={{ color: '#1f2937' }}><span className="panel">Montando a cidade…</span></div>}

        {/* fora do jogo: a cena é uma vitrine com a porta de entrada */}
        {!play && ready && (
          <div className="absolute inset-0 grid place-items-center pointer-events-none">
            <button className="btn y pointer-events-auto hud-enter" onClick={() => goView('jogar')}><Icon n="play" size={18} />Jogar{hud ? ` · Lv ${hud.sheet.base.level}` : ''}</button>
          </div>
        )}

        {play && photo && !room && !enc && (
          <button className="hud-photo-exit" onClick={() => setPhoto(false)} aria-label="Sair do modo foto (P ou Esc)"><Icon n="close" size={16} />Modo foto{!coarse && <kbd>P</kbd>}</button>
        )}
        {play && !photo && !room && !enc && (
          <div className="hud-root">
            {ready && !ready.kit && <div className="hud-panel hud-note">Modelos 3D indisponíveis aqui: bonecos simples.</div>}
            {banner && <div className="hud-banner" aria-hidden><span className="kicker !text-[#f4efe4cc]">{p.title}</span><b className="display" style={{ fontFamily: lang?.font }}>{world.title}</b></div>}

            <div className="hud-tl">
              {hud && <PlayerFrame d={hud} name="Você" onOpen={() => setWin('sheet')} />}
            </div>

            <div className="hud-tr">
              <div className="flex gap-1.5 items-start">
                <div className="grid gap-1.5">
                  <GameMenuButton onClick={() => { setTalk(null); setWin('menu') }} />
                  {coarse && hud && <MenuButton icon="tree" label="Árvore de habilidades" onClick={() => setWin('skills')} />}
                </div>
                <Minimap world={world} marks={marks} pose={pose} accent={accent} size={miniSize} onOpen={() => setWin('map')} />
              </div>
              {hud && <Tracker d={hud} marks={marks} open={trackOpen} setOpen={setTrackOpen} onBeast={() => setWin('beast')}
                onQuest={qq => openGo(qq.go)} onMark={walkTo}
                adv={quest && { title: quest.title, step: quest.step, done: quest.estado === 'feita' }} onAdv={() => setWin('adv')}
                invites={invites} onInvite={() => dispatchEvent(new CustomEvent('idiomas:rpg-abrir', { detail: { aba: 'vizinhos' } }))} />}
            </div>

            {/* balão de fala preso à cabeça do morador ou à porta */}
            {focusMark && (
              <div ref={balloon} className={'hud-balloon ' + (talk ? 'talk' : 'hint')} style={{ visibility: 'hidden' }}>
                <span className="hud-balloon-n"><Icon n={markIcon(focusMark)} size={13} />{focusMark.name}</span>
                {talk && real && heard !== real.key && !narrow ? (
                  <button className="hud-balloon-t" onClick={() => setHeard(real.key)} title="Mostrar o texto">{realOn ? 'Ouvindo…' : 'Ouça primeiro; toque para ler'}</button>
                ) : talk && balloonLine && !narrow ? (
                  typed.length >= balloonLine.length && tap
                    ? <div className="hud-balloon-t tap"><TapText as="span" text={balloonLine} glossFor={glossForLine(p.code, balloonLine) as any} /></div>
                    : <button className="hud-balloon-t" lang={p.code} style={{ fontFamily: lang?.font }} onClick={finish}>{typed}<span className="opacity-0">{balloonLine.slice(typed.length)}</span></button>
                ) : !talk && (
                  <button className="hud-balloon-a" onClick={() => setTalk(near)}>{focusMark.kind === 'station' ? 'Entrar' : 'Falar'}{!coarse && <kbd>Enter</kbd>}</button>
                )}
              </div>
            )}

            {/* opções da conversa */}
            {talk && chat && (
              <Talk code={p.code} npc={chat.npc} name={chat.name} voice={canTalk(talkS, p.code, chat.npc)} level={app.global.langs[p.code]?.level} font={lang?.font} tap={tap}
                ctx={{ cena: curNpc ? curNpc.npc.line : curMission?.line, missao: questHere ? `${quest!.title}: ${quest!.step}` : '' }}
                onClose={() => setChat(null)} />
            )}
            {talk && !chat && cur && cur.kind !== 'station' && (
              <div className="hud-panel hud-dialog" aria-live="polite">
                <div className="flex gap-2.5 items-start">
                  <span className="hud-portrait sm"><Icon n={markIcon(cur)} size={20} /></span>
                  <div className="min-w-0 flex-1">
                    <b className="text-[14px] block">{cur.name}</b>
                    {real && (
                      <div className="hud-real">
                        <button className="hud-roll sm flex-none" onClick={() => sayReal(real)} aria-label="Ouvir a frase real de novo"><Icon n={realOn ? 'sound' : 'play'} size={13} /></button>
                        {heard === real.key || (!narrow && !offscreen) ? (
                          heard === real.key ? <span className="min-w-0">{tap ? <TapText as="span" className="display text-[16.5px] leading-snug block" text={real.text} glossFor={glossForLine(p.code, real.text) as any} /> : <span className="display text-[16.5px] leading-snug block" lang={p.code} style={{ fontFamily: lang?.font }}>{real.text}</span>}{real.tr && <span className="text-[12px] opacity-70 block">{real.tr}</span>}<span className="text-[10.5px] opacity-55 block">voz humana · {real.credit}</span></span>
                            : <span className="text-[12.5px] opacity-80">Frase real, voz de uma pessoa. <button className="underline" onClick={() => setHeard(real.key)}>Ler</button></span>
                        ) : <button className="text-[12.5px] underline opacity-85 text-left" onClick={() => setHeard(real.key)}>{realOn ? 'Ouvindo… ' : ''}Frase real gravada por uma pessoa: toque para ler</button>}
                      </div>
                    )}
                    {(offscreen || narrow || real) && line && (tap ? <TapText className="display text-[16.5px] leading-snug mt-0.5" text={line} glossFor={glossForLine(p.code, line) as any} /> : <p className="display text-[16.5px] leading-snug mt-0.5" lang={p.code} style={{ fontFamily: lang?.font }}>{line}</p>)}
                    <p className="text-[12.5px] opacity-80 mt-0.5">{cur.kind === 'mission' ? cur.label : curNpc?.npc.done ? `${task} · feito` : `Desafio: ${task}`}</p>
                  </div>
                </div>
                <div className="flex gap-1.5 mt-2.5 flex-wrap">
                  {act && <button className="btn sm y" onClick={act.run}>{act.label}</button>}
                  {questHere && <button className="btn sm y" onClick={() => { setTalk(null); setWin('adv') }}><Icon n="quest" size={15} />{quest!.estado === 'nova' ? 'Aventura nova' : 'Aventura'}</button>}
                  {line && <button className="btn sm hud-ghost" onClick={() => say(line)} aria-label="Ouvir a fala"><Icon n="sound" size={16} />Ouvir</button>}
                  {anchor && <button className="btn sm hud-ghost" onClick={() => setChat({ npc: anchor, name: cur.name })}><Icon n="mic" size={16} />Conversar</button>}
                  <button className="btn sm hud-ghost" onClick={bye}>Até logo</button>
                </div>
              </div>
            )}

            {/* barra de skills e menus */}
            {!talk && (
              <div className={coarse ? 'hud-br-skills' : 'hud-bc'}>
                <ActionBar slots={slots} focus={hud?.focus || null} vertical={coarse} onSlot={train}>
                  {!coarse && (
                    <>
                      <i className="hud-sep" aria-hidden />
                      {hud && <MenuButton icon="person" label="Níveis e ficha" k="C" onClick={() => setWin('sheet')} />}
                      {hud && <MenuButton icon="star" label="Árvore de habilidades" k="K" onClick={() => setWin('skills')} />}
                      <MenuButton icon="quest" label="Aventura" k="U" onClick={() => setWin('adv')} badge={quest?.estado === 'nova' ? '!' : undefined} />
                      <MenuButton icon="scroll" label="Diário" k="J" onClick={() => setWin('journal')} badge={todo ? `${todo}!` : undefined} />
                      <MenuButton icon="map" label="Mapa" k="M" onClick={() => setWin('map')} />
                    </>
                  )}
                </ActionBar>
              </div>
            )}

            {coarse && !talk && (
              <>
                <div className="hud-stick-zone" onPointerDown={sDown} onPointerMove={sMove} onPointerUp={sUp} onPointerCancel={sUp} onLostPointerCapture={sUp} aria-label="Controle de movimento">
                  <div className={'hud-stick' + (stickAt ? ' on' : '')} style={{ width: (R + PAD) * 2, height: (R + PAD) * 2, ...(stickAt ? { left: stickAt[0] - R - PAD, top: stickAt[1] - R - PAD, bottom: 'auto' } : {}) }}>
                    <i style={{ marginLeft: -22 + knob[0], marginTop: -22 + knob[1] }} />
                  </div>
                </div>
                <div className="hud-br">
                  <div className="hud-br-mini">
                  <button className="hud-roll" onClick={() => eng.current?.roll()} aria-label="Rolar"><Icon n="roll" size={18} /></button>
                  {hud && <button className="hud-roll" onClick={() => setWin('sheet')} aria-label="Ficha"><Icon n="person" size={18} /></button>}
                  <button className="hud-roll" onClick={() => setWin('adv')} aria-label="Aventura"><Icon n="quest" size={18} />{quest?.estado === 'nova' && <span className="hud-badge">!</span>}</button>
                  <button className="hud-roll" onClick={() => setWin('journal')} aria-label="Diário"><Icon n="scroll" size={18} />{todo > 0 && <span className="hud-badge">{todo}</span>}</button>
                  </div>
                  <button className="hud-act" disabled={!near} onClick={() => near && setTalk(near)} aria-label={near ? (near.kind === 'station' ? 'Entrar' : 'Falar') : 'Nada por perto'}>
                    <Icon n={near?.kind === 'station' ? 'door' : 'chat'} size={26} />
                  </button>
                </div>
              </>
            )}

            {win === 'sheet' && hud && <SheetWin d={hud} onClose={() => setWin(null)} onSkills={() => setWin('skills')} />}
            {win === 'skills' && hud && <SkillsWin d={hud} onClose={() => setWin(null)} onTrain={train} />}
            {win === 'beast' && hud && <BeastWin d={hud} onClose={() => setWin(null)} onTrain={train} />}
            {win === 'journal' && hud && <JournalWin d={hud} marks={marks} onClose={() => setWin(null)} onQuest={qq => openGo(qq.go)} onMark={walkTo} />}
            {win === 'map' && <MapWin world={world} title={world.title} marks={marks} pose={pose()} accent={accent} onClose={() => setWin(null)}
              onGo={(x, z, m) => { if (m) walkTo(m); else { setWin(null); eng.current?.walkTo(x, z) } }} />}
            {win === 'adv' && <Adventure lang={p.code} onClose={() => setWin(null)} />}
            {win === 'menu' && <GameMenu onOpen={setWin} onExit={leaveForCampaign} onClose={() => setWin(null)} onSettings={() => setWin('settings')} onBeta={p.onWorldView && (() => p.onWorldView?.('beta'))} hasHud={!!hud} />}
            {win === 'settings' && (
              <GameWindow title="Ajustes" icon="gear" onClose={() => setWin(null)}>
                <div className="grid gap-4 text-sm">
                  <div className="flex justify-between items-center gap-3"><span>Aparência</span>
                    <span className="seg" role="group" aria-label="Aparência">{AVATARS.map(([k, l]) => <button key={k} aria-pressed={avatar === k} onClick={() => pick(k)}>{l}</button>)}</span>
                  </div>
                  <div className="flex justify-between items-center gap-3"><span>Gráficos <span className="text-muted">(Leve: sem sombras, para celular)</span></span>
                    <span className="seg" role="group" aria-label="Gráficos">{(['alta', 'leve'] as const).map(x => <button key={x} aria-pressed={q === x} onClick={() => { eng.current?.setQuality(x); setQ(x) }}>{x === 'alta' ? 'Alta' : 'Leve'}</button>)}</span>
                  </div>
                  <div className="flex justify-between items-center gap-3"><span>Vista</span>{p.toggle}</div>
                  <div className="flex justify-between items-center gap-3"><span>Modo foto <span className="text-muted">(cena sem interface{coarse ? '' : ', tecla P'})</span></span>
                    <button className="btn sm" onClick={() => { setWin(null); setPhoto(true) }}>Abrir</button>
                  </div>
                  <p className="text-muted text-[12.5px]">{coarse
                    ? 'Joystick para andar (empurre tudo para correr), arraste a tela para girar, pinça para aproximar, toque num morador ou no mapa para ir até lá.'
                    : 'WASD ou setas para andar, Shift para caminhar, Espaço para rolar, Q/E ou arrastar para girar, roda para aproximar, Enter para falar. 1–5 abrem as skills, C ficha, K skills, J diário, M mapa, B fera, Esc fecha.'}</p>
                  {credits && <a href="world/CREDITS.md" target="_blank" rel="noreferrer" className="underline text-[12.5px]">Créditos dos modelos 3D</a>}
                  <button className="btn sm ghost justify-self-start" onClick={leaveForCampaign}>Ver a página da Campanha</button>
                </div>
              </GameWindow>
            )}
          </div>
        )}

        {play && !room && enc?.kind === 'duel' && <Duel code={p.code} place={enc.place} hud={hud} onClose={leaveEnc} onFull={() => fullOf(enc)} />}
        {play && !room && enc?.kind === 'gym' && <Gym code={p.code} place={enc.place} onClose={leaveEnc} onFull={() => fullOf(enc)} />}
        {play && !room && enc?.kind === 'speak' && <Speak code={p.code} place={enc.place} onClose={leaveEnc} onFull={() => fullOf(enc)} />}
        {play && !room && enc?.kind === 'read' && <Reading code={p.code} place={enc.place} onClose={leaveEnc} onFull={() => fullOf(enc)} />}
        {play && !room && enc?.kind === 'radio' && <Radio code={p.code} place={enc.place} onClose={leaveEnc} onFull={() => fullOf(enc)} />}

        {fade && <DoorFade name={fade.name} sub={fade.sub} />}

        {play && room && (
          <div className="hud-room" role="dialog" aria-modal="true" aria-label={room.name}>
            <header className="hud-room-h">
              <span className="hud-win-ic"><Icon n={room.room.kind === 'mission' ? 'diamond' : room.room.kind === 'boss' ? 'swords' : 'door'} size={20} /></span>
              <span className="min-w-0"><b className="display text-[19px] block truncate" style={{ fontFamily: lang?.font }}>{room.name}</b><span className="text-[12.5px] text-muted block truncate">{room.sub}</span></span>
              <button className="btn sm ml-auto" onClick={leaveRoom}><Icon n="exit" size={16} />Voltar à praça</button>
            </header>
            <div className="hud-room-b"><RoomBody room={room.room} code={p.code} /></div>
          </div>
        )}
      </div>

      {!play && (
        <p className="mt-2 text-[12.5px] text-muted">
          {coarse ? 'Toque em Jogar: o mundo abre em tela cheia, com mapa, ficha, missões e as skills na tela.' : 'Jogar abre o mundo em tela cheia, com mapa, ficha, missões e as skills na tela (Esc abre o menu).'} Moradores com ! têm um desafio; ◆ é uma missão.
        </p>
      )}
    </section>
  )
}

export type { HudData, QuestCheck }
