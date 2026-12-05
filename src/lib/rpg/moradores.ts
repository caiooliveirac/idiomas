// Freiburg tem um slot de moradora por save. A seed serve à criação e ao horário;
// a identidade confirmada é a fonte do nome, ofício, endereço e id.
import * as db from '../store'
import { cleanBondWorld, emptyWorld, encontrar, lembrar, lembranca, tick, type BondWorld, type Memory } from './bonds'
import { iso } from './calendar'
import { LUGARES, ondeEsta, proximaVez, type Rotina } from './routines'

export const RESIDENTES_PATH = 'rpg/cidade/residentes'

interface Identidade {
  id: string
  nome: string
  oficio: string
  endereco: string
  trabalho: string
}

type Decisao = 'feito' | 'recusado'
interface Favor { decisao: Decisao; assistida: boolean }
type Escuta = keyof typeof ESCUTAS

export interface ResidentesSave {
  seed: string
  moradora: Identidade
  vinculos: BondWorld
  favor: Favor | null
  visita: { inicio: string; anotacao: { escuta: Escuta; assistida: boolean } | null }
}

const NOMES = ['Verena Trescher', 'Maren Kienzler', 'Nele Dold']
const OFICIOS = [
  { oficio: 'encadernadora', trabalho: 'cidade-fischerau' },
  { oficio: 'ilustradora', trabalho: 'cidade-konviktstrasse' },
  { oficio: 'gravurista', trabalho: 'gerberau' },
]
// Ruas de Freiburg, portas ficcionais.
const ENDERECOS = ['Gerberau, casa do pátio, 2º andar', 'Fischerau, casa da porta azul', 'Konviktstraße, casa de esquina, sótão']

function hash(s: string): number {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}

export function gerarResidente(seed: string): Identidade {
  return {
    id: `cidade-moradora-${seed}`,
    nome: NOMES[hash(`nome/${seed}`) % NOMES.length],
    ...OFICIOS[hash(`oficio/${seed}`) % OFICIOS.length],
    endereco: ENDERECOS[hash(`endereco/${seed}`) % ENDERECOS.length],
  }
}

export function criarResidentes(seed: string, hoje: Date): ResidentesSave {
  return {
    seed, moradora: gerarResidente(seed), vinculos: emptyWorld(), favor: null,
    visita: { inicio: iso(hoje), anotacao: null },
  }
}

function rotinaDaMoradora({ moradora, seed }: ResidentesSave): Rotina & { trabalho: string } {
  const trabalho = LUGARES[moradora.trabalho] ? moradora.trabalho : 'gerberau'
  const turnoCedo = hash(`turno/${seed}`) % 2 === 0
  return {
    npc: moradora.id, trabalho,
    folga: { lugar: 'casa', faz: 'em casa' },
    blocos: [
      { dias: [1, 2, 3, 4, 5], de: turnoCedo ? '09:00' : '10:00', ate: turnoCedo ? '16:00' : '17:00', lugar: trabalho, faz: 'no ateliê' },
      { dias: [6], de: '10:00', ate: '12:00', lugar: 'cafe', faz: 'tomando café' },
      { dias: [0], de: '14:00', ate: '16:00', lugar: 'stadtgarten', faz: 'passeando no parque' },
    ],
  }
}

// Leitura para outras abas: use o save confirmado de loadResidentes, sempre pelo mesmo id.
export function residenteAgora(st: ResidentesSave, agora: Date) {
  const rotina = rotinaDaMoradora(st)
  return {
    moradora: st.moradora,
    onde: ondeEsta(rotina, agora)!,
    volta: proximaVez(rotina, rotina.trabalho, new Date(agora.getTime() + 1))!,
    trabalho: LUGARES[rotina.trabalho],
  }
}

// Fatos recentes da mesma identidade, consultáveis sem mudar o vínculo.
export function lembrancasDe(st: ResidentesSave, id: string): readonly Memory[] {
  return st.vinculos.bonds[id]?.memoria ?? []
}

export function visitarMoradora(st: ResidentesSave, agora: Date): ResidentesSave {
  const hoje = iso(agora)
  const vinculos = encontrar(tick(st.vinculos, hoje), st.moradora.id, hoje)
  return vinculos === st.vinculos ? st : { ...st, vinculos }
}

export interface Fala { de: string; pt: string }

export const PEDIDO: Fala = {
  de: 'Ich mach einen Plan fürs Viertel. Hältst du mir kurz den Rahmen fest, bis die Klammern sitzen?',
  pt: 'Estou preparando um mapa do bairro. Você segura o quadro um instante, até eu prender as presilhas?',
}

export const PEDIDO_OUTRA_COPIA: Fala = {
  de: 'Einen zweiten Abzug hab ich noch. Hältst du kurz den Rahmen? Dann kann ich ihn auch aufhängen.',
  pt: 'Ainda tenho uma segunda cópia. Segura o quadro um instante? Aí posso pendurar essa também.',
}

export const RESPOSTAS: Record<Decisao, Fala> = {
  feito: { de: 'So, jetzt hält’s. Danke dir!', pt: 'Pronto, agora ficou firme. Valeu pela ajuda!' },
  recusado: { de: 'Alles gut. Ich hol mir nachher eine zweite Klammer.', pt: 'Tudo bem. Daqui a pouco eu pego outra presilha.' },
}

const FATOS_FAVOR = { feito: 'feito:cidade-quadro', recusado: 'recusou:cidade-quadro' } as const

const REENCONTROS = {
  feito: {
    fala: { de: 'Schön, dich zu sehen! Weißt du noch, der Plan? Ich hab einen Abzug für dich aufgehoben.', pt: 'Que bom te ver! Lembra do mapa? Guardei uma cópia para você.' },
    rotulo: 'Ver a cópia do mapa',
    oferta: { de: 'Vom Augustinerplatz gehst du runter zur Gerberau. Am Bächle entlang kommst du zur Fischerau.', pt: 'Desça da Augustinerplatz até a Gerberau. Siga o Bächle para chegar à Fischerau.' },
  },
  recusado: {
    fala: { de: 'Schön, dich zu sehen! Der Plan hängt inzwischen. Wenn du magst, verrate ich dir meinen Lieblingsplatz.', pt: 'Que bom te ver! O mapa já está pendurado. Se quiser, te conto qual é meu cantinho preferido.' },
    rotulo: 'Conhecer o cantinho dela',
    oferta: { de: 'Im Stadtgarten setz ich mich gern ans Wasser. Da hör ich die Enten, auch wenn hinter mir die Stadt brummt.', pt: 'No Stadtgarten, gosto de sentar perto da água. Dá para ouvir os patos mesmo com a cidade agitada atrás de mim.' },
  },
} satisfies Record<Decisao, { fala: Fala; rotulo: string; oferta: Fala }>

export function decidirFavor(st: ResidentesSave, decisao: Decisao, agora: Date, assistida: boolean): ResidentesSave {
  if (st.favor?.decisao === 'feito' || st.favor?.decisao === decisao) return st
  const visita = visitarMoradora(st, agora)
  return {
    ...visita, favor: { decisao, assistida },
    vinculos: lembrar(visita.vinculos, st.moradora.id, FATOS_FAVOR[decisao]),
  }
}

export function reencontro(st: ResidentesSave) {
  if (!st.favor) return null
  return lembranca(st.vinculos, st.moradora.id, {
    [FATOS_FAVOR.feito]: REENCONTROS.feito,
    [FATOS_FAVOR.recusado]: REENCONTROS.recusado,
  })?.fala ?? REENCONTROS[st.favor.decisao]
}

export const VISITANTE = {
  id: 'cidade-silvan-gutjahr', nome: 'Silvan Gutjahr', lugar: LUGARES.cafe,
  motivo: 'Veio de Emmendingen para montar um caderno com os sons de Freiburg.',
  convite: { de: 'Ich sammle Geräusche aus Freiburg. Magst du mir eins aufschreiben? Ein Satz reicht.', pt: 'Estou juntando sons de Freiburg. Quer anotar um para mim? Uma frase basta.' },
  recado: { de: 'Falls wir uns verpassen: Mein Heft liegt im Café. Schreib mir gern auf, was du gehört hast. Bis bald, Silvan.', pt: 'Se a gente se desencontrar, meu caderno fica no café. Se quiser, anote o que ouviu. Até logo, Silvan.' },
} satisfies { id: string; nome: string; lugar: typeof LUGARES[string]; motivo: string; convite: Fala; recado: Fala }

export const ESCUTAS = {
  baechle: {
    rotulo: 'Escutar o Bächle na Gerberau',
    fala: { de: 'In der Gerberau plätschert das Bächle. Wenn jemand über den Gitterrost läuft, scheppert es kurz.', pt: 'Na Gerberau, a água do Bächle murmura. Quando alguém passa por cima da grade, ela faz um barulho por um instante.' },
  },
  stadtgarten: {
    rotulo: 'Escutar junto ao lago no Stadtgarten',
    fala: { de: 'Am Teich im Stadtgarten schnattert eine Ente. Dann raschelt das Schilf im Wind.', pt: 'Perto do lago do Stadtgarten, uma pata grasna. Depois, o junco farfalha com o vento.' },
  },
} satisfies Record<string, { rotulo: string; fala: Fala }>

const DIAS_DE_VISITA = 2
const DIAS_ENTRE_VISITAS = 14
const MS_POR_DIA = 86_400_000

// Duas datas civis a cada quinzena, a contar da primeira visita à Cidade. O caderno fica no café.
export function visitanteAgora(st: ResidentesSave, agora: Date): { tipo: 'presente' | 'recado'; data: Date } {
  const dias = (Date.parse(iso(agora)) - Date.parse(st.visita.inicio)) / MS_POR_DIA
  const fase = dias % DIAS_ENTRE_VISITAS
  const presente = dias >= 0 && fase < DIAS_DE_VISITA
  const delta = presente ? DIAS_DE_VISITA - 1 - fase : dias < 0 ? -dias : DIAS_ENTRE_VISITAS - fase
  const data = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + delta)
  return { tipo: presente ? 'presente' : 'recado', data }
}

export function anotarEscuta(st: ResidentesSave, escuta: Escuta, assistida: boolean): ResidentesSave {
  if (st.visita.anotacao) return st
  return { ...st, visita: { ...st.visita, anotacao: { escuta, assistida } } }
}

// Serializa a criação e as decisões. O lock do navegador também cobre duas abas do site.
let fila: Promise<unknown> = Promise.resolve()
function noSave<T>(operacao: () => Promise<T>): Promise<T> {
  const proxima = fila.then(() => globalThis.navigator?.locks
    ? navigator.locks.request(RESIDENTES_PATH, operacao) : operacao())
  fila = proxima.catch(() => {})
  return proxima
}

async function lerOuCriar(agora: Date): Promise<ResidentesSave> {
  const salvo = await db.get<ResidentesSave>(RESIDENTES_PATH)
  if (salvo) return { ...salvo, vinculos: cleanBondWorld(salvo.vinculos) }
  const st = criarResidentes(crypto.randomUUID(), agora)
  await db.setNow(RESIDENTES_PATH, st)
  return st
}

export function loadResidentes(agora: Date): Promise<ResidentesSave> {
  return noSave(() => lerOuCriar(agora))
}

export function saveResidentes(agora: Date, mudar: (st: ResidentesSave) => ResidentesSave): Promise<ResidentesSave> {
  return noSave(async () => {
    const salvo = await lerOuCriar(agora)
    const st = mudar(salvo)
    if (st !== salvo) await db.setNow(RESIDENTES_PATH, st)
    return st
  })
}
