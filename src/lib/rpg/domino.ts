// Dominó de bloqueio em casa com a vizinha Frau Keller (DC-8, RPG-04/23, missão #287 t2).
//
// Regras de domínio público implementadas diretamente (sem dependência externa; o motor é pequeno,
// puro e 100% determinístico — evitamos bibliotecas multiplayer como boardgame.io por peso e escopo):
//   - Conjunto duplo-seis (28 pedras, pares [a, b] com 0 ≤ a ≤ b ≤ 6; soma total = 168 pontos).
//   - Dominó de bloqueio (Blockdomino / Block Dominoes, tradição de domínio público — ver p. ex.
//     regras padrão de Block Dominoes em Pagat.com): para 2 jogadores, cada um recebe 7 pedras;
//     as 14 restantes ficam fechadas fora da mesa, SEM compra.
//   - Abertura: abre quem tiver a maior dupla (6-6 até 0-0), jogando-a como primeira pedra; se
//     ninguém tiver dupla, abre quem tiver a pedra de maior soma de pontos (desempate pelo lado
//     maior) jogando-a.
//   - Lances válidos: na vez, encaixa-se uma pedra numa das pontas abertas da cadeia (`esq` ou `dir`).
//     Quando a pedra serve nas duas pontas, o jogador escolhe em qual ponta jogar.
//   - Passe obrigatório: só é permitido passar quando não há nenhum lance válido na mão.
//   - Fim da partida:
//       1) Bater: quem joga a última pedra da mão vence imediatamente.
//       2) Bloqueio (tranca): dois passes seguidos encerram a partida; vence quem somar menos pontos
//          nas pedras que restaram na mão. Soma igual = empate.
//
// Contrato estável para a parte do convite na cidade (t5 / missão #287):
//   - `DOMINO_OPONENTE` ('frau-keller'): id estável do vizinho em `WORLD_NPCS`.
//   - `DOMINO_PATH` ('rpg/casa/domino'): caminho de gravação no store (`src/lib/store.ts`).
//   - `ultimaPartida()`: leitor assíncrono estável que devolve `UltimaPartidaDomino | null`
//     com `{ oponente, resultado, vencedor, bloqueio, data, pontosJogador, pontosOponente, rodada, seed }`.
//   - `ultimaPartidaDe(st)`: leitor puro síncrono sobre `DominoPersistido`.
//   - `DOMINO_MEMORIA` / `fatoMemoriaDomino(resultado)` / `reencontroDomino(ultima)`: falas de reencontro
//     em alemão natural (registro da Frau Keller em Freiburg) com tradução opcional em português.
//
// Puro e determinístico, exceto load/save no fim (`rpg/casa/domino`). Não toca em inventário/euro nem paga XP (D-84/D-91).
import * as db from '../store'
import type { Fala, StoryPack } from './stories'

export const DOMINO_OPONENTE = 'frau-keller' as const
export const DOMINO_PATH = 'rpg/casa/domino' as const
export const MAO_INICIAL = 7

export type Jogador = 'jogador' | 'oponente'
export type Ponta = 'esq' | 'dir'

export interface Pedra {
  id: string // forma canônica "a-b" com a <= b
  a: number
  b: number
}

export interface PedraMesa {
  id: string
  esq: number // valor voltado para a ponta esquerda da cadeia
  dir: number // valor voltado para a ponta direita da cadeia
  por: Jogador
}

export interface Lance {
  pedra: Pedra
  ponta: Ponta
}

export type ResultadoDomino =
  | 'jogador-bateu'
  | 'oponente-bateu'
  | 'bloqueio-jogador'
  | 'bloqueio-oponente'
  | 'bloqueio-empate'
  | 'saiu'

export type EventoDomino =
  | { tipo: 'inicio'; quemAbre: Jogador; pedraAbertura: string }
  | { tipo: 'jogou'; por: Jogador; pedra: string; ponta: Ponta; dupla: boolean; travou: boolean }
  | { tipo: 'passou'; por: Jogador; pontas: [number, number] }
  | { tipo: 'fim'; resultado: ResultadoDomino; pontosJogador: number; pontosOponente: number }

export interface DominoPartida {
  seed: string
  rodada: number
  oponente: string
  fase: 'jogando' | 'encerrada'
  vez: Jogador
  quemAbre: Jogador
  pedraAbertura: string // id da pedra obrigatória do 1º lance (maior dupla ou pedra mais pesada)
  maoJogador: Pedra[]
  maoOponente: Pedra[]
  mesa: PedraMesa[]
  /** Pontas abertas em que cada lado já precisou passar (usado pela estratégia da oponente). */
  passouEm: { jogador: number[]; oponente: number[] }
  passesSeguidos: number
  turno: number
  resultado: ResultadoDomino | null
  ultimoEvento: EventoDomino
  fala: Fala
}

export interface PlacarDomino {
  jogador: number
  oponente: number
  empates: number
  partidas: number
}

export interface UltimaPartidaDomino {
  oponente: string
  resultado: ResultadoDomino
  vencedor: 'jogador' | 'oponente' | 'empate' | null
  bloqueio: boolean
  data: string // AAAA-MM-DD
  pontosJogador: number
  pontosOponente: number
  rodada: number
  seed: string
}

export interface DominoPersistido {
  v: 1
  oponente: string
  rodadas: number
  placar: PlacarDomino
  atual: DominoPartida | null
  ultima: UltimaPartidaDomino | null
}

// ---------- Conjunto duplo-seis e PRNG determinístico ----------

export function todasPedras(): Pedra[] {
  const out: Pedra[] = []
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) out.push({ id: `${a}-${b}`, a, b })
  }
  return out
}

export const PEDRAS_MAP: ReadonlyMap<string, Pedra> = new Map(todasPedras().map(p => [p.id, p]))

export const pedraPorId = (id: string): Pedra | null => PEDRAS_MAP.get(id) || null
export const pontosPedra = (p: Pedra): number => p.a + p.b
export const somaPontos = (mao: readonly Pedra[]): number => mao.reduce((s, p) => s + p.a + p.b, 0)
export const ehDupla = (p: Pedra): boolean => p.a === p.b

// FNV-1a 32-bit -> Mulberry32: rápido, pequeno e 100% determinístico entre runtimes JS.
function hashSeed(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0) || 1
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function embaralhar(seed: string): Pedra[] {
  const pedras = todasPedras()
  const rng = mulberry32(hashSeed(seed))
  for (let i = pedras.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = pedras[i]
    pedras[i] = pedras[j]
    pedras[j] = tmp
  }
  return pedras
}

// ---------- Falas da Frau Keller (alemão natural de Freiburg, registro Sie, tradução opcional) ----------

const FALAS = {
  abreJogador: [
    { de: 'Sie haben den höchsten Stein — fangen Sie ruhig an! Luna schläft schon unterm Tisch.', pt: 'Você está com a pedra mais alta — pode começar à vontade! A Luna já está dormindo debaixo da mesa.' },
    { de: 'Sie dürfen eröffnen! Ich bin gespannt, wie wir heute starten.', pt: 'Você pode abrir! Estou curiosa para ver como vamos começar hoje.' },
  ],
  abreOponente: [
    { de: 'Ich hab den höchsten Pasch — dann fang ich mal an, gell?', pt: 'Estou com a maior dupla — então eu começo, tá bem?' },
    { de: 'Die höchste liegt bei mir. Ich lege vor — jetzt sind Sie dran!', pt: 'A mais alta está comigo. Eu abro — agora é a sua vez!' },
  ],
  jogadaOponente: [
    { de: 'Da passt meiner genau dran.', pt: 'A minha pedra encaixa certinho aí.' },
    { de: 'Mal sehen … ich lege mal hier an.', pt: 'Vamos ver… vou encaixar aqui.' },
    { de: 'Na, schauen wir mal, was Sie dazu sagen.', pt: 'Bom, vamos ver o que você acha disso.' },
    { de: 'Der liegt gut. Sie sind wieder dran.', pt: 'Essa caiu bem. Sua vez de novo.' },
  ],
  duplaOponente: [
    { de: 'Ein Pasch! Den werde ich gern schnell los.', pt: 'Uma dupla! Fico feliz de me livrar dela logo.' },
    { de: 'Gut, dass ich den Doppelten jetzt legen kann!', pt: 'Que bom que consigo baixar essa dupla agora!' },
  ],
  travaOponente: [
    { de: 'Bei der Zahl mussten Sie vorhin passen, oder? Versuch ich’s mal so!', pt: 'Nesse número você teve que passar antes, não foi? Vou tentar assim!' },
    { de: 'Dann lass ich diese Seite lieber mal offen, gell?', pt: 'Então vou deixar esse lado aberto, tá bem?' },
  ],
  passaOponente: [
    { de: 'Ach herrje, ich hab gar nichts Passendes. Ich muss passen.', pt: 'Ai meu Deus, não tenho nada que encaixe. Preciso passar.' },
    { de: 'Nichts zu machen — ich passe. Sie sind wieder dran!', pt: 'Não tem jeito — eu passo. É a sua vez de novo!' },
  ],
  passaJogador: [
    { de: 'Oh, Sie müssen passen? Das merk ich mir!', pt: 'Ah, você precisa passar? Vou guardar isso na memória!' },
    { de: 'Kein passender Stein? Dann versuch ich mein Glück.', pt: 'Nenhuma pedra encaixa? Então vou tentar a minha sorte.' },
  ],
  jogadorBateu: [
    { de: 'Schon alle Steine weg? Alle Achtung, Sie haben mich sauber geschlagen!', pt: 'Já acabou com todas as pedras? Meus parabéns, você me venceu direitinho!' },
    { de: 'Oh, Sie sind raus! Noch eine Runde? Der Kaffee ist noch warm.', pt: 'Ah, você bateu! Mais uma rodada? O café ainda está quente.' },
  ],
  oponenteBateu: [
    { de: 'Mein letzter Stein! Ha, die alte Dame hat noch ein paar Tricks.', pt: 'Minha última pedra! Há, a senhora aqui ainda tem uns truques.' },
    { de: 'Fertig! Aber in der nächsten Runde drehen Sie den Spieß sicher um.', pt: 'Pronto! Mas na próxima rodada você com certeza vira o jogo.' },
  ],
  bloqueioJogador: [
    { de: 'Alles zu! Und Sie haben weniger Augen übrig — gut gespielt!', pt: 'Travou tudo! E você ficou com menos pontos — muito bem jogado!' },
    { de: 'Blockiert, und Sie gewinnen beim Zählen! Da haben Sie mich erwischt.', pt: 'Travou, e você vence na contagem! Nessa você me pegou.' },
  ],
  bloqueioOponente: [
    { de: 'Blockiert! Zählen wir mal … diesmal hab ich weniger Punkte. Knapp war’s!', pt: 'Travou! Vamos contar… desta vez eu fiquei com menos pontos. Foi por pouco!' },
    { de: 'Nichts geht mehr — und meine Hand ist leichter. Was für eine Runde!', pt: 'Não sai mais nada — e minha mão ficou mais leve. Que rodada!' },
  ],
  bloqueioEmpate: [
    { de: 'Beide blockiert und genau gleich viele Augen! Ein echtes Unentschieden.', pt: 'Os dois travados e exatamente os mesmos pontos! Um verdadeiro empate.' },
  ],
  saiu: [
    { de: 'Kein Problem! Das Spiel läuft uns nicht weg — ein andermal spielen wir zu Ende.', pt: 'Sem problema! O jogo não vai fugir — outra hora a gente termina.' },
  ],
} as const satisfies Record<string, readonly Fala[]>

function escolherFala(lista: readonly Fala[], seed: string, indice: number): Fala {
  return lista[(hashSeed(seed) + indice) % lista.length]
}

// Memória da Frau Keller para Casa, Pessoas (MEMORIA_MUNDO) e convite na cidade (t5).
export const DOMINO_MEMORIA: Record<string, Record<string, Fala>> = {
  [DOMINO_OPONENTE]: {
    'domino-jogador-bateu': {
      de: 'Ich denke noch an unsere Domino-Runde! Beim nächsten Mal passe ich besser auf Ihre Steine auf.',
      pt: 'Ainda penso na nossa partida de dominó! Da próxima vez vou prestar mais atenção nas suas pedras.',
    },
    'domino-oponente-bateu': {
      de: 'Na, Lust auf eine Revanche beim Domino? Die Steine liegen schon bereit.',
      pt: 'E aí, com vontade de uma revanche no dominó? As pedras já estão prontas.',
    },
    'domino-bloqueio-jogador': {
      de: 'Wie Sie den Tisch beim Domino zugemacht haben! Und beim Zählen waren Sie auch noch vorn.',
      pt: 'O jeito que você travou a mesa no dominó! E na contagem dos pontos ainda saiu na frente.',
    },
    'domino-bloqueio-oponente': {
      de: 'Unsere letzte Domino-Runde war ganz schön knapp — am Ende hat die Blockade entschieden!',
      pt: 'Nossa última partida de dominó foi bem apertada — no fim o bloqueio decidiu!',
    },
    'domino-bloqueio-empate': {
      de: 'Unentschieden beim Block-Domino, das passiert mir fast nie! Wir müssen das bald klären.',
      pt: 'Empate no dominó de bloqueio, isso quase nunca acontece comigo! Temos que desempatar logo.',
    },
    'domino-saiu': {
      de: 'Schade, dass wir das Domino abbrechen mussten — sagen Sie einfach Bescheid, wenn Sie wieder Zeit für eine Runde haben.',
      pt: 'Pena que tivemos que interromper o dominó — é só avisar quando tiver tempo de novo para uma rodada.',
    },
  },
}

export function fatoMemoriaDomino(resultado: ResultadoDomino): string {
  return `domino-${resultado}`
}

export function reencontroDomino(ultima: UltimaPartidaDomino | null): Fala | null {
  if (!ultima) return null
  return DOMINO_MEMORIA[ultima.oponente]?.[fatoMemoriaDomino(ultima.resultado)] || null
}

// Pacote leve para registrar DOMINO_MEMORIA em MEMORIA_MUNDO (aba Pessoas, "Quem lembra de você"),
// sem criar NPC novo nem alterar o inventário.
export const dominoPack: StoryPack = {
  id: 'casa-domino',
  items: [],
  npcs: {},
  memoria: DOMINO_MEMORIA,
  story: () => null,
}

// ---------- Regras puras do jogo ----------

function pesoAbertura(p: Pedra): number {
  // Duplas (6-6 .. 0-0) sempre vêm antes de pedras não-duplas; depois soma dos pontos, depois lado maior.
  return ehDupla(p) ? 1000 + p.a * 10 : (p.a + p.b) * 10 + p.b
}

export function definirAbertura(maoJogador: readonly Pedra[], maoOponente: readonly Pedra[]): { quemAbre: Jogador; pedra: Pedra } {
  let melhorJog = maoJogador[0]
  for (const p of maoJogador) if (pesoAbertura(p) > pesoAbertura(melhorJog)) melhorJog = p
  let melhorOp = maoOponente[0]
  for (const p of maoOponente) if (pesoAbertura(p) > pesoAbertura(melhorOp)) melhorOp = p
  return pesoAbertura(melhorJog) >= pesoAbertura(melhorOp)
    ? { quemAbre: 'jogador', pedra: melhorJog }
    : { quemAbre: 'oponente', pedra: melhorOp }
}

const ordenarMao = (mao: readonly Pedra[]): Pedra[] =>
  [...mao].sort((x, y) => (y.a + y.b) - (x.a + x.b) || y.b - x.b || y.a - x.a)

export function novaPartida(seed: string, rodada = 1, oponente: string = DOMINO_OPONENTE): DominoPartida {
  const baralho = embaralhar(seed)
  const maoJogador = ordenarMao(baralho.slice(0, MAO_INICIAL))
  const maoOponente = ordenarMao(baralho.slice(MAO_INICIAL, MAO_INICIAL * 2))
  const { quemAbre, pedra } = definirAbertura(maoJogador, maoOponente)
  const fala = quemAbre === 'jogador'
    ? escolherFala(FALAS.abreJogador, seed, 0)
    : escolherFala(FALAS.abreOponente, seed, 0)
  return {
    seed,
    rodada,
    oponente,
    fase: 'jogando',
    vez: quemAbre,
    quemAbre,
    pedraAbertura: pedra.id,
    maoJogador,
    maoOponente,
    mesa: [],
    passouEm: { jogador: [], oponente: [] },
    passesSeguidos: 0,
    turno: 0,
    resultado: null,
    ultimoEvento: { tipo: 'inicio', quemAbre, pedraAbertura: pedra.id },
    fala,
  }
}

export function pontas(mesa: readonly PedraMesa[]): { esq: number; dir: number } | null {
  if (!mesa.length) return null
  return { esq: mesa[0].esq, dir: mesa[mesa.length - 1].dir }
}

export function maoDe(st: DominoPartida, quem: Jogador): readonly Pedra[] {
  return quem === 'jogador' ? st.maoJogador : st.maoOponente
}

export function encaixaNaPonta(pedra: Pedra, valorPonta: number): boolean {
  return pedra.a === valorPonta || pedra.b === valorPonta
}

export function pontasValidasPara(st: DominoPartida, pedraId: string, quem: Jogador = st.vez): Ponta[] {
  if (st.fase !== 'jogando') return []
  const mao = maoDe(st, quem)
  const p = mao.find(x => x.id === pedraId)
  if (!p) return []
  const abertas = pontas(st.mesa)
  if (!abertas) {
    // Primeiro lance da mesa: joga a pedra que determinou a abertura (maior dupla ou mais pesada).
    return p.id === st.pedraAbertura ? ['dir'] : []
  }
  const out: Ponta[] = []
  if (encaixaNaPonta(p, abertas.esq)) out.push('esq')
  if (encaixaNaPonta(p, abertas.dir)) out.push('dir')
  return out
}

export function lancesValidos(st: DominoPartida, quem: Jogador = st.vez): Lance[] {
  if (st.fase !== 'jogando') return []
  const out: Lance[] = []
  for (const pedra of maoDe(st, quem)) {
    for (const ponta of pontasValidasPara(st, pedra.id, quem)) out.push({ pedra, ponta })
  }
  return out
}

/**
 * Verdadeiro quando a pedra serve nas duas pontas E escolher esquerda ou direita produz pontas
 * finais diferentes (ex.: mesa 3..5 com pedra 3-5 -> esquerda deixa 5..5, direita deixa 3..3).
 */
export function precisaEscolherPonta(st: DominoPartida, pedraId: string): boolean {
  const abertas = pontas(st.mesa)
  if (!abertas || abertas.esq === abertas.dir) return false
  return pontasValidasPara(st, pedraId, st.vez).length === 2
}

/** Calcula como ficarão as duas pontas abertas se `pedra` for encaixada em `ponta`. */
export function simularPontas(mesa: readonly PedraMesa[], pedra: Pedra, ponta: Ponta): { esq: number; dir: number } | null {
  const abertas = pontas(mesa)
  if (!abertas) return { esq: pedra.a, dir: pedra.b }
  if (ponta === 'esq') {
    if (pedra.b === abertas.esq) return { esq: pedra.a, dir: abertas.dir }
    if (pedra.a === abertas.esq) return { esq: pedra.b, dir: abertas.dir }
    return null
  }
  if (pedra.a === abertas.dir) return { esq: abertas.esq, dir: pedra.b }
  if (pedra.b === abertas.dir) return { esq: abertas.esq, dir: pedra.a }
  return null
}

function orientarParaMesa(mesa: readonly PedraMesa[], pedra: Pedra, ponta: Ponta, por: Jogador): PedraMesa | null {
  const abertas = pontas(mesa)
  if (!abertas) return { id: pedra.id, esq: pedra.a, dir: pedra.b, por }
  if (ponta === 'esq') {
    if (pedra.b === abertas.esq) return { id: pedra.id, esq: pedra.a, dir: pedra.b, por }
    if (pedra.a === abertas.esq) return { id: pedra.id, esq: pedra.b, dir: pedra.a, por }
    return null
  }
  if (pedra.a === abertas.dir) return { id: pedra.id, esq: pedra.a, dir: pedra.b, por }
  if (pedra.b === abertas.dir) return { id: pedra.id, esq: pedra.b, dir: pedra.a, por }
  return null
}

export type DominoActionResult = { ok: true; st: DominoPartida } | { ok: false; st: DominoPartida; motivo: string }

export function jogarPedra(st: DominoPartida, pedraId: string, ponta: Ponta): DominoActionResult {
  if (st.fase !== 'jogando') return { ok: false, st, motivo: 'A partida já foi encerrada.' }
  const quem = st.vez
  const mao = maoDe(st, quem)
  const pedra = mao.find(p => p.id === pedraId)
  if (!pedra) return { ok: false, st, motivo: 'Essa pedra não está na mão.' }
  if (!st.mesa.length && pedra.id !== st.pedraAbertura) {
    return { ok: false, st, motivo: `A abertura é com a pedra ${st.pedraAbertura.replace('-', '|')}.` }
  }
  const colocada = orientarParaMesa(st.mesa, pedra, ponta, quem)
  if (!colocada) return { ok: false, st, motivo: 'Essa pedra não encaixa nessa ponta.' }

  const mesa = !st.mesa.length ? [colocada] : ponta === 'esq' ? [colocada, ...st.mesa] : [...st.mesa, colocada]
  const novaMao = mao.filter(p => p.id !== pedraId)
  const maoJogador = quem === 'jogador' ? novaMao : st.maoJogador
  const maoOponente = quem === 'oponente' ? novaMao : st.maoOponente
  const turno = st.turno + 1
  const abertasDepois = pontas(mesa)!

  // Fim por bater (mão zerou).
  if (novaMao.length === 0) {
    const resultado: ResultadoDomino = quem === 'jogador' ? 'jogador-bateu' : 'oponente-bateu'
    const fala = quem === 'jogador'
      ? escolherFala(FALAS.jogadorBateu, st.seed, turno)
      : escolherFala(FALAS.oponenteBateu, st.seed, turno)
    return {
      ok: true,
      st: {
        ...st,
        fase: 'encerrada',
        maoJogador,
        maoOponente,
        mesa,
        passesSeguidos: 0,
        turno,
        resultado,
        ultimoEvento: { tipo: 'fim', resultado, pontosJogador: somaPontos(maoJogador), pontosOponente: somaPontos(maoOponente) },
        fala,
      },
    }
  }

  const proximo: Jogador = quem === 'jogador' ? 'oponente' : 'jogador'
  const travou = quem === 'oponente' && (
    st.passouEm.jogador.includes(abertasDepois.esq) || st.passouEm.jogador.includes(abertasDepois.dir)
  ) && (st.mesa.length > 0)

  let fala = st.fala
  if (quem === 'oponente') {
    if (st.mesa.length === 0) fala = escolherFala(FALAS.abreOponente, st.seed, turno)
    else if (travou) fala = escolherFala(FALAS.travaOponente, st.seed, turno)
    else if (ehDupla(pedra)) fala = escolherFala(FALAS.duplaOponente, st.seed, turno)
    else fala = escolherFala(FALAS.jogadaOponente, st.seed, turno)
  }

  return {
    ok: true,
    st: {
      ...st,
      vez: proximo,
      maoJogador,
      maoOponente,
      mesa,
      passesSeguidos: 0,
      turno,
      ultimoEvento: { tipo: 'jogou', por: quem, pedra: pedra.id, ponta, dupla: ehDupla(pedra), travou },
      fala,
    },
  }
}

export function passarVez(st: DominoPartida): DominoActionResult {
  if (st.fase !== 'jogando') return { ok: false, st, motivo: 'A partida já foi encerrada.' }
  if (lancesValidos(st, st.vez).length > 0) {
    return { ok: false, st, motivo: 'Há lance válido na mão: não é permitido passar.' }
  }
  const abertas = pontas(st.mesa)
  if (!abertas) return { ok: false, st, motivo: 'A mesa está vazia: quem abre precisa jogar.' }

  const quem = st.vez
  const novosValores = [...new Set([...st.passouEm[quem], abertas.esq, abertas.dir])].sort((a, b) => a - b)
  const passouEm = { ...st.passouEm, [quem]: novosValores }
  const passesSeguidos = st.passesSeguidos + 1
  const turno = st.turno + 1

  // Bloqueio (dois passes seguidos): vence quem tem menos pontos na mão; igualdade = empate.
  if (passesSeguidos >= 2) {
    const pontosJogador = somaPontos(st.maoJogador)
    const pontosOponente = somaPontos(st.maoOponente)
    const resultado: ResultadoDomino = pontosJogador < pontosOponente
      ? 'bloqueio-jogador'
      : pontosOponente < pontosJogador
        ? 'bloqueio-oponente'
        : 'bloqueio-empate'
    const fala = resultado === 'bloqueio-jogador'
      ? escolherFala(FALAS.bloqueioJogador, st.seed, turno)
      : resultado === 'bloqueio-oponente'
        ? escolherFala(FALAS.bloqueioOponente, st.seed, turno)
        : escolherFala(FALAS.bloqueioEmpate, st.seed, turno)
    return {
      ok: true,
      st: {
        ...st,
        fase: 'encerrada',
        passouEm,
        passesSeguidos,
        turno,
        resultado,
        ultimoEvento: { tipo: 'fim', resultado, pontosJogador, pontosOponente },
        fala,
      },
    }
  }

  const proximo: Jogador = quem === 'jogador' ? 'oponente' : 'jogador'
  const fala = quem === 'oponente'
    ? escolherFala(FALAS.passaOponente, st.seed, turno)
    : escolherFala(FALAS.passaJogador, st.seed, turno)

  return {
    ok: true,
    st: {
      ...st,
      vez: proximo,
      passouEm,
      passesSeguidos,
      turno,
      ultimoEvento: { tipo: 'passou', por: quem, pontas: [abertas.esq, abertas.dir] },
      fala,
    },
  }
}

export function encerrarNoMeio(st: DominoPartida): DominoPartida {
  if (st.fase === 'encerrada') return st
  const pontosJogador = somaPontos(st.maoJogador)
  const pontosOponente = somaPontos(st.maoOponente)
  return {
    ...st,
    fase: 'encerrada',
    resultado: 'saiu',
    ultimoEvento: { tipo: 'fim', resultado: 'saiu', pontosJogador, pontosOponente },
    fala: escolherFala(FALAS.saiu, st.seed, st.turno),
  }
}

// ---------- Oponente local determinístico (Frau Keller) ----------
// Estratégia honesta (nunca consulta `maoJogador`):
//   1. Solta pedras pesadas e duplas cedo (mais ainda quando o jogador está perto de bater).
//   2. Explora e mantém abertos os naipes em que o jogador já passou (tática clássica de bloqueio).
//   3. Evita ficar sem cobertura nas duas pontas e conserva variedade de naipes na própria mão.
//   4. Se o lance fecha completamente as duas pontas (todos os 7 de cada naipe já visíveis),
//      prefere travar quando sua mão está leve e evita travar quando está pesada.

function contarNaipeVisivel(mesa: readonly PedraMesa[], maoOponente: readonly Pedra[], naipe: number): number {
  let n = 0
  for (const m of mesa) if (m.esq === naipe || m.dir === naipe) n++
  for (const p of maoOponente) if (p.a === naipe || p.b === naipe) n++
  return n
}

export function avaliarLanceOponente(st: DominoPartida, lance: Lance): number {
  const { pedra, ponta } = lance
  const peso = pontosPedra(pedra)
  const resto = st.maoOponente.filter(p => p.id !== pedra.id)
  if (resto.length === 0) return 10_000 // bate imediatamente!

  const antes = pontas(st.mesa)
  const depois = simularPontas(st.mesa, pedra, ponta)!
  const jogadorPassou = st.passouEm.jogador
  const pressao = st.maoJogador.length <= 2 ? 3.5 : 2.2

  let score = peso * pressao
  if (ehDupla(pedra)) score += 4 + pedra.a * 0.5

  // 1) Travar / explorar naipes em que o jogador passou
  const esqBloq = jogadorPassou.includes(depois.esq)
  const dirBloq = jogadorPassou.includes(depois.dir)
  if (esqBloq) score += 9
  if (dirBloq) score += 9
  if (esqBloq && dirBloq) score += 14
  if (antes) {
    const cobriu = ponta === 'esq' ? antes.esq : antes.dir
    const abriu = ponta === 'esq' ? depois.esq : depois.dir
    if (jogadorPassou.includes(cobriu) && !jogadorPassou.includes(abriu)) score -= 7
  }

  // 2) Cobertura na própria mão (evitar se trancar sem saída)
  const temEsq = resto.some(p => encaixaNaPonta(p, depois.esq))
  const temDir = resto.some(p => encaixaNaPonta(p, depois.dir))
  if (temEsq) score += 3.5
  if (temDir) score += 3.5
  if (!temEsq && !temDir) score -= 5

  // 3) Variedade de naipes restantes (menos chance de passar depois)
  const naipesResto = new Set<number>()
  for (const p of resto) { naipesResto.add(p.a); naipesResto.add(p.b) }
  score += naipesResto.size * 1.4

  // 4) Tranca total verificável (todas as 7 pedras de cada ponta já estão na mesa/própria mão)
  const mesaDepois: PedraMesa[] = [
    ...st.mesa,
    { id: pedra.id, esq: pedra.a, dir: pedra.b, por: 'oponente' },
  ]
  const esqEsgotada = contarNaipeVisivel(mesaDepois, resto, depois.esq) >= 7 && !temEsq
  const dirEsgotada = contarNaipeVisivel(mesaDepois, resto, depois.dir) >= 7 && !temDir
  if (esqEsgotada && dirEsgotada) {
    const pontosResto = somaPontos(resto)
    score += pontosResto <= st.maoJogador.length * 4 ? 18 : -15
  }

  return score
}

export function escolherLanceOponente(st: DominoPartida): Lance | null {
  const validos = lancesValidos(st, 'oponente')
  if (!validos.length) return null
  // Deduplicar simetria quando as duas pontas têm o mesmo valor (mantém 'dir' primeiro).
  const abertas = pontas(st.mesa)
  const candidatos = abertas && abertas.esq === abertas.dir
    ? validos.filter(l => l.ponta === 'dir')
    : validos

  let melhor = candidatos[0]
  let melhorScore = avaliarLanceOponente(st, melhor)
  for (let i = 1; i < candidatos.length; i++) {
    const c = candidatos[i]
    const sc = avaliarLanceOponente(st, c)
    if (
      sc > melhorScore ||
      (sc === melhorScore && pontosPedra(c.pedra) > pontosPedra(melhor.pedra)) ||
      (sc === melhorScore && pontosPedra(c.pedra) === pontosPedra(melhor.pedra) &&
        (c.pedra.id < melhor.pedra.id || (c.pedra.id === melhor.pedra.id && c.ponta === 'esq' && melhor.ponta === 'dir')))
    ) {
      melhor = c
      melhorScore = sc
    }
  }
  return melhor
}

/** Executa exatamente um turno da oponente (joga a melhor pedra ou passa). */
export function turnoOponente(st: DominoPartida): DominoPartida {
  if (st.fase !== 'jogando' || st.vez !== 'oponente') return st
  const lance = escolherLanceOponente(st)
  const r = lance ? jogarPedra(st, lance.pedra.id, lance.ponta) : passarVez(st)
  return r.st
}

// ---------- Sessão, placar e registro da última partida ----------

export const emptyPlacar = (): PlacarDomino => ({ jogador: 0, oponente: 0, empates: 0, partidas: 0 })

export const emptyDomino = (): DominoPersistido => ({
  v: 1,
  oponente: DOMINO_OPONENTE,
  rodadas: 0,
  placar: emptyPlacar(),
  atual: null,
  ultima: null,
})

export function vencedorDe(resultado: ResultadoDomino): 'jogador' | 'oponente' | 'empate' | null {
  if (resultado === 'jogador-bateu' || resultado === 'bloqueio-jogador') return 'jogador'
  if (resultado === 'oponente-bateu' || resultado === 'bloqueio-oponente') return 'oponente'
  if (resultado === 'bloqueio-empate') return 'empate'
  return null
}

export function resumoDaPartida(p: DominoPartida, data: string): UltimaPartidaDomino | null {
  if (p.fase !== 'encerrada' || !p.resultado) return null
  return {
    oponente: p.oponente,
    resultado: p.resultado,
    vencedor: vencedorDe(p.resultado),
    bloqueio: p.resultado.startsWith('bloqueio-'),
    data,
    pontosJogador: somaPontos(p.maoJogador),
    pontosOponente: somaPontos(p.maoOponente),
    rodada: p.rodada,
    seed: p.seed,
  }
}

export function seedDaRodada(dia: string, rodada: number, oponente: string = DOMINO_OPONENTE): string {
  return `domino:${oponente}:${dia}:r${rodada}`
}

export function iniciarOuRetomar(persist: DominoPersistido, dia: string, seedCustom?: string): DominoPersistido {
  if (persist.atual && persist.atual.fase === 'jogando') return persist
  const rodada = persist.rodadas + 1
  const seed = seedCustom || seedDaRodada(dia, rodada, persist.oponente)
  return {
    ...persist,
    rodadas: rodada,
    atual: novaPartida(seed, rodada, persist.oponente),
  }
}

/** Inicia revanche gratuita: nova seed determinística, preserva placar e última partida, não altera inventário. */
export function revanche(persist: DominoPersistido, dia: string, seedCustom?: string): DominoPersistido {
  const rodada = persist.rodadas + 1
  const seed = seedCustom || seedDaRodada(dia, rodada, persist.oponente)
  return {
    ...persist,
    rodadas: rodada,
    atual: novaPartida(seed, rodada, persist.oponente),
  }
}

/** Aplica a atualização da partida no registro persistido e contabiliza placar/última partida uma única vez. */
export function atualizarPersistido(persist: DominoPersistido, partida: DominoPartida, dia: string): DominoPersistido {
  const jaContou = persist.ultima?.seed === partida.seed && persist.ultima?.rodada === partida.rodada
  if (partida.fase !== 'encerrada' || !partida.resultado) {
    return { ...persist, atual: partida }
  }
  const ultima = resumoDaPartida(partida, dia)
  if (!ultima) return { ...persist, atual: partida }
  if (jaContou) return { ...persist, atual: partida, ultima }

  const v = ultima.vencedor
  const placar: PlacarDomino = v === null
    ? persist.placar // sair no meio não conta como vitória nem derrota no placar
    : {
        jogador: persist.placar.jogador + (v === 'jogador' ? 1 : 0),
        oponente: persist.placar.oponente + (v === 'oponente' ? 1 : 0),
        empates: persist.placar.empates + (v === 'empate' ? 1 : 0),
        partidas: persist.placar.partidas + 1,
      }
  return { ...persist, atual: partida, placar, ultima }
}

// ---------- Limpeza e persistência (`rpg/casa/domino`) ----------

const RESULTADOS_VALIDOS: readonly ResultadoDomino[] = [
  'jogador-bateu', 'oponente-bateu', 'bloqueio-jogador', 'bloqueio-oponente', 'bloqueio-empate', 'saiu',
]

function cleanPedra(x: unknown): Pedra | null {
  if (!x || typeof x !== 'object') return null
  const id = (x as Pedra).id
  return typeof id === 'string' ? pedraPorId(id) : null
}

function cleanPedraMesa(x: unknown): PedraMesa | null {
  if (!x || typeof x !== 'object') return null
  const m = x as PedraMesa
  const p = typeof m.id === 'string' ? pedraPorId(m.id) : null
  if (!p) return null
  const okOrient = (m.esq === p.a && m.dir === p.b) || (m.esq === p.b && m.dir === p.a)
  if (!okOrient) return null
  return { id: p.id, esq: m.esq, dir: m.dir, por: m.por === 'oponente' ? 'oponente' : 'jogador' }
}

function cleanFala(x: unknown): Fala {
  if (x && typeof x === 'object' && typeof (x as Fala).de === 'string' && typeof (x as Fala).pt === 'string') {
    return { de: (x as Fala).de, pt: (x as Fala).pt }
  }
  return FALAS.abreJogador[0]
}

/** Teclas que a mesa de dominó usa (1–7, P, E e D): a tela as retém enquanto está aberta. As setas seguem para a navegação da mão. */
export const teclaDoDomino = (k: string): boolean => /^([1-7]|p|e|d)$/.test(k.toLowerCase())

function cleanNums(x: unknown): number[] {
  if (!Array.isArray(x)) return []
  return [...new Set(x.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 6))]
}

/** Evento só vale com os campos que a tela lê; incompleto cai no evento de início. */
function cleanEvento(x: unknown): EventoDomino | null {
  if (!x || typeof x !== 'object') return null
  const e = x as EventoDomino
  const quem = (j: unknown) => j === 'jogador' || j === 'oponente'
  const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0
  if (e.tipo === 'inicio') return quem(e.quemAbre) && typeof e.pedraAbertura === 'string' ? e : null
  if (e.tipo === 'jogou') return quem(e.por) && typeof e.pedra === 'string' && !!pedraPorId(e.pedra) && (e.ponta === 'esq' || e.ponta === 'dir') ? { ...e, dupla: !!e.dupla, travou: !!e.travou } : null
  if (e.tipo === 'passou') return quem(e.por) && Array.isArray(e.pontas) && e.pontas.length === 2 && e.pontas.every(num) ? e : null
  if (e.tipo === 'fim') return RESULTADOS_VALIDOS.includes(e.resultado) && num(e.pontosJogador) && num(e.pontosOponente) ? e : null
  return null
}

function cleanPartida(x: unknown): DominoPartida | null {
  if (!x || typeof x !== 'object') return null
  const p = x as DominoPartida
  if (typeof p.seed !== 'string' || !p.seed) return null
  const maoJogador = Array.isArray(p.maoJogador) ? p.maoJogador.map(cleanPedra).filter((v): v is Pedra => !!v) : null
  const maoOponente = Array.isArray(p.maoOponente) ? p.maoOponente.map(cleanPedra).filter((v): v is Pedra => !!v) : null
  const mesa = Array.isArray(p.mesa) ? p.mesa.map(cleanPedraMesa).filter((v): v is PedraMesa => !!v) : null
  if (!maoJogador || !maoOponente || !mesa) return null
  // Sanidade: nenhuma pedra duplicada entre mãos e mesa.
  const ids = [...maoJogador.map(t => t.id), ...maoOponente.map(t => t.id), ...mesa.map(t => t.id)]
  if (new Set(ids).size !== ids.length) return null
  // Partida parcial não se conserta: pedra descartada, total diferente das 14 em jogo ou cadeia que não
  // encaixa viram partida nova (antes travavam a vez do jogador ou a da oponente).
  if (maoJogador.length !== p.maoJogador.length || maoOponente.length !== p.maoOponente.length || mesa.length !== p.mesa.length) return null
  if (ids.length !== 14) return null
  if (mesa.some((m, i) => i > 0 && mesa[i - 1].dir !== m.esq)) return null
  const fase = p.fase === 'encerrada' ? 'encerrada' : 'jogando'
  const resultado = p.resultado && RESULTADOS_VALIDOS.includes(p.resultado) ? p.resultado : null
  if (fase === 'encerrada' && !resultado) return null
  const vez: Jogador = p.vez === 'oponente' ? 'oponente' : 'jogador'
  if (fase === 'jogando') {
    if (p.vez !== 'jogador' && p.vez !== 'oponente') return null
    if (!maoJogador.length || !maoOponente.length) return null
    // Mesa vazia: só quem abre joga, e com a pedra de abertura na mão.
    if (!mesa.length && (p.quemAbre !== vez || !(vez === 'jogador' ? maoJogador : maoOponente).some(t => t.id === p.pedraAbertura))) return null
  }
  return {
    seed: p.seed,
    rodada: typeof p.rodada === 'number' && p.rodada >= 1 ? Math.floor(p.rodada) : 1,
    oponente: typeof p.oponente === 'string' && p.oponente ? p.oponente : DOMINO_OPONENTE,
    fase,
    vez,
    quemAbre: p.quemAbre === 'oponente' ? 'oponente' : 'jogador',
    pedraAbertura: typeof p.pedraAbertura === 'string' && pedraPorId(p.pedraAbertura) ? p.pedraAbertura : (maoJogador[0]?.id || maoOponente[0]?.id || '6-6'),
    maoJogador,
    maoOponente,
    mesa,
    passouEm: { jogador: cleanNums(p.passouEm?.jogador), oponente: cleanNums(p.passouEm?.oponente) },
    passesSeguidos: typeof p.passesSeguidos === 'number' && p.passesSeguidos >= 0 ? Math.min(2, Math.floor(p.passesSeguidos)) : 0,
    turno: typeof p.turno === 'number' && p.turno >= 0 ? Math.floor(p.turno) : 0,
    resultado,
    ultimoEvento: cleanEvento(p.ultimoEvento)
      || { tipo: 'inicio', quemAbre: p.quemAbre === 'oponente' ? 'oponente' : 'jogador', pedraAbertura: typeof p.pedraAbertura === 'string' ? p.pedraAbertura : '6-6' },
    fala: cleanFala(p.fala),
  }
}

function cleanUltima(x: unknown): UltimaPartidaDomino | null {
  if (!x || typeof x !== 'object') return null
  const u = x as UltimaPartidaDomino
  if (typeof u.oponente !== 'string' || !RESULTADOS_VALIDOS.includes(u.resultado) || typeof u.data !== 'string') return null
  return {
    oponente: u.oponente,
    resultado: u.resultado,
    vencedor: vencedorDe(u.resultado),
    bloqueio: u.resultado.startsWith('bloqueio-'),
    data: u.data,
    pontosJogador: typeof u.pontosJogador === 'number' && u.pontosJogador >= 0 ? Math.floor(u.pontosJogador) : 0,
    pontosOponente: typeof u.pontosOponente === 'number' && u.pontosOponente >= 0 ? Math.floor(u.pontosOponente) : 0,
    rodada: typeof u.rodada === 'number' && u.rodada >= 1 ? Math.floor(u.rodada) : 1,
    seed: typeof u.seed === 'string' ? u.seed : '',
  }
}

export function cleanDomino(x: unknown): DominoPersistido {
  if (!x || typeof x !== 'object') return emptyDomino()
  const v = x as DominoPersistido
  const pl = v.placar && typeof v.placar === 'object' ? v.placar : emptyPlacar()
  const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0
  return {
    v: 1,
    oponente: typeof v.oponente === 'string' && v.oponente ? v.oponente : DOMINO_OPONENTE,
    rodadas: num(v.rodadas),
    placar: { jogador: num(pl.jogador), oponente: num(pl.oponente), empates: num(pl.empates), partidas: num(pl.partidas) },
    atual: cleanPartida(v.atual),
    ultima: cleanUltima(v.ultima),
  }
}

// Mesmo padrão de `casa.ts`: mantém o estado em memória só durante a gravação pendente;
// grava sem atraso (`delay = 0`) para que recarregar logo após um lance nunca perca a posição.
export const DOMINO_PENDENTE_MS = 1500
let recente: DominoPersistido | null = null
let limpar: ReturnType<typeof setTimeout> | null = null

export const loadDomino = async (): Promise<DominoPersistido> =>
  recente || cleanDomino(await db.get(DOMINO_PATH).catch(() => null))

export const saveDomino = (st: DominoPersistido): void => {
  recente = st
  db.put(DOMINO_PATH, st, 0)
  if (limpar) clearTimeout(limpar)
  limpar = setTimeout(() => { recente = null; limpar = null }, DOMINO_PENDENTE_MS)
}

/** Apenas para testes / reset de cache em memória. */
export const resetDominoCache = (): void => {
  recente = null
  if (limpar) { clearTimeout(limpar); limpar = null }
}

/** Leitor puro síncrono da última partida a partir de `DominoPersistido`. */
export const ultimaPartidaDe = (st: DominoPersistido | null): UltimaPartidaDomino | null => st?.ultima || null

/**
 * Leitor assíncrono estável da última partida (contrato para a parte do convite na cidade, t5).
 * Devolve `{ oponente, resultado, vencedor, bloqueio, data, pontosJogador, pontosOponente, rodada, seed }`
 * ou `null` se nenhuma partida foi concluída ou encerrada ainda.
 */
export async function ultimaPartida(): Promise<UltimaPartidaDomino | null> {
  return ultimaPartidaDe(await loadDomino())
}
