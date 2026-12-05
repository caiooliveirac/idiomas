// Convite opcional do vizinho do dominó na aba Cidade e memória consistente em dois encontros
// (RPG-23/28, missão #287 t5, issue #304).
//
// Contrato curto entre os módulos já integrados:
//   - Consome de `src/lib/rpg/domino.ts` (t2):
//       `DOMINO_OPONENTE` ('frau-keller'), `ultimaPartida()`, `fatoMemoriaDomino(resultado)`,
//       `UltimaPartidaDomino`, `ResultadoDomino`.
//   - Consome de `src/lib/rpg/residentes.ts` (t1):
//       `residenteAgora(save, agora)`, `lembrancasDe(save, id)`, `ResidentesSave`
//       (fatos `'feito:cidade-quadro'` e `'recusou:cidade-quadro'`).
//   - Consome de `src/lib/rpg/routines.ts` e `src/lib/rpg/calendar.ts`:
//       `LUGARES`, `ondeEsta`, `proximaVez`, `quandoPt`, `iso`, `momento`.
//   - Consome de `src/lib/rpg/bonds.ts`:
//       `BondWorld`, `Memory`, `emptyWorld`, `cleanBondWorld`, `tick`, `encontrar`,
//       `convidar`, `responder`, `lembrar`.
//   - Persiste isoladamente em `rpg/cidade/vizinho-convite` (nunca altera inventário/euro,
//     nem o save do dominó nem o save dos moradores; zero XP por D-84/D-91).
//
// Regras garantidas por construção:
//   - Sem partida de dominó encerrada/interrompida (`ultima === null`), nada aparece e nada é gravado.
//   - Sem custo em euro e sem exigência de nível CEFR.
//   - Encontro 1 cita o resultado real da última partida (bater, bloqueio, empate ou saída no meio)
//     e propõe um convite opcional ligado à cidade (café da Augustinerplatz / Weinstube am Bächle +
//     referência à moradora da rua). Aceitar, recusar e deixar para depois são todos válidos.
//   - Recusar nunca pune e a Frau Keller não insiste; o jogador pode propor depois por iniciativa própria.
//   - Encontro 2 (outro dia jogado, após reload ou ao reencontrá-la) lembra da decisão ao convite E da
//     partida sem contradição; se houve nova partida desde o convite, a memória atualiza automaticamente.
import * as db from '../store'
import {
  cleanBondWorld,
  convidar,
  emptyWorld,
  encontrar,
  lembrar,
  responder,
  tick,
  type BondWorld,
  type Memory,
} from './bonds'
import { iso, momento } from './calendar'
import {
  DOMINO_OPONENTE,
  fatoMemoriaDomino,
  type ResultadoDomino,
  type UltimaPartidaDomino,
} from './domino'
import { lembrancasDe, residenteAgora, type ResidentesSave } from './residentes'
import { LUGARES, ondeEsta, proximaVez, type Lugar, type Paradeiro } from './routines'
import type { Fala } from './stories'

export const VIZINHO_CONVITE_PATH = 'rpg/cidade/vizinho-convite' as const
export const CONVITE_CAPITULO_ID = 'vizinho-convite-cidade' as const

export type DecisaoConvite = 'aceitar' | 'adiar' | 'recusar'
export type DestinoConvite = 'cafe' | 'weinstube'

export interface ResumoPartidaRef {
  chave: string
  oponente: string
  resultado: ResultadoDomino
  vencedor: UltimaPartidaDomino['vencedor']
  bloqueio: boolean
  pontosJogador: number
  pontosOponente: number
  rodada: number
  data: string
  seed: string
}

export interface RegistroConvite {
  id: string
  oponente: string
  destino: DestinoConvite
  moradoraId: string | null
  moradoraNome: string | null
  decisao: DecisaoConvite
  decididoEm: string // AAAA-MM-DD
  diaDecisao: number // dia jogado em BondWorld
  assistida: boolean
  partidaOriginal: ResumoPartidaRef
  partidaAtual: ResumoPartidaRef
  encontros: number // 1 após decisão no Encontro 1; >= 2 após Encontro 2
  ultimoEncontroEm: string // AAAA-MM-DD
}

export interface VizinhoConviteSave {
  v: 1
  vinculos: BondWorld
  convite: RegistroConvite | null
}

export interface RotinaVizinho {
  onde: Paradeiro
  emCasa: boolean
  proximaSaida: { data: Date; lugar: Lugar } | null
}

export interface VisaoEncontroVizinho {
  fase: 'encontro-1' | 'encontro-2'
  oponente: string
  rotina: RotinaVizinho
  destino: DestinoConvite
  lugarDestino: Lugar
  moradoraNome: string | null
  decisao: DecisaoConvite | null
  houveNovaPartida: boolean
  partida: ResumoPartidaRef
  fala: Fala
  resumoPartidaPt: string
  /** Opções ativas propostas na conversa (em `recusar`, a vizinha nunca insiste). */
  opcoes: readonly DecisaoConvite[]
  /** No ramo `recusar`, o jogador pode mudar de ideia por iniciativa própria, sem insistência da NPC. */
  podeProporPorIniciativa: boolean
}

const DECISOES_VALIDAS: readonly DecisaoConvite[] = ['aceitar', 'adiar', 'recusar']
const DESTINOS_VALIDOS: readonly DestinoConvite[] = ['cafe', 'weinstube']
const RESULTADOS_VALIDOS: readonly ResultadoDomino[] = [
  'jogador-bateu',
  'oponente-bateu',
  'bloqueio-jogador',
  'bloqueio-oponente',
  'bloqueio-empate',
  'saiu',
]

const DESTINOS: Record<
  DestinoConvite,
  {
    lugarId: string
    irDe: string
    noDe: string
    irPt: string
    noPt: string
    curtoPt: string
  }
> = {
  cafe: {
    lugarId: 'cafe',
    irDe: 'ins Café am Augustinerplatz',
    noDe: 'im Café am Augustinerplatz',
    irPt: 'ao café da Augustinerplatz',
    noPt: 'no café da Augustinerplatz',
    curtoPt: 'Café da Augustinerplatz',
  },
  weinstube: {
    lugarId: 'weinstube',
    irDe: 'in die Weinstube am Bächle',
    noDe: 'in der Weinstube am Bächle',
    irPt: 'à Weinstube am Bächle',
    noPt: 'na Weinstube am Bächle',
    curtoPt: 'Weinstube am Bächle',
  },
}

const FATO_DECISAO: Record<DecisaoConvite, string> = {
  aceitar: `aceitou:${CONVITE_CAPITULO_ID}`,
  adiar: `adiou:${CONVITE_CAPITULO_ID}`,
  recusar: `recusou:${CONVITE_CAPITULO_ID}`,
}

export const fatoDecisaoConvite = (d: DecisaoConvite): string => FATO_DECISAO[d]

export function chavePartida(u: Pick<UltimaPartidaDomino, 'oponente' | 'rodada' | 'seed' | 'resultado'>): string {
  return `${u.oponente}:${u.rodada}:${u.seed}:${u.resultado}`
}

export function refDePartida(u: UltimaPartidaDomino): ResumoPartidaRef {
  return {
    chave: chavePartida(u),
    oponente: u.oponente,
    resultado: u.resultado,
    vencedor: u.vencedor,
    bloqueio: u.bloqueio,
    pontosJogador: u.pontosJogador,
    pontosOponente: u.pontosOponente,
    rodada: u.rodada,
    data: u.data,
    seed: u.seed,
  }
}

export const emptyVizinhoConvite = (): VizinhoConviteSave => ({
  v: 1,
  vinculos: emptyWorld(),
  convite: null,
})

export function destinoParaHorario(agora: Date): DestinoConvite {
  return momento(agora) === 'noite' ? 'weinstube' : 'cafe'
}

export function rotinaDoVizinho(agora: Date, oponente: string = DOMINO_OPONENTE): RotinaVizinho {
  const onde: Paradeiro = ondeEsta(oponente, agora) ?? {
    npc: oponente,
    lugar: LUGARES.casa,
    faz: 'em casa, ao lado da sua',
    trabalhando: false,
  }
  const depois = new Date(agora.getTime() + 1)
  const candidatos: { data: Date; lugar: Lugar }[] = []
  for (const id of ['stadtgarten', 'muensterplatz'] as const) {
    const t = proximaVez(oponente, id, depois)
    if (t && LUGARES[id]) candidatos.push({ data: t, lugar: LUGARES[id] })
  }
  candidatos.sort((a, b) => a.data.getTime() - b.data.getTime())
  return {
    onde,
    emCasa: onde.lugar.id === 'casa',
    proximaSaida: candidatos[0] ?? null,
  }
}

export function resumoPartidaPt(u: Pick<UltimaPartidaDomino, 'resultado' | 'pontosJogador' | 'pontosOponente'>): string {
  switch (u.resultado) {
    case 'jogador-bateu':
      return 'Última partida: você venceu batendo.'
    case 'oponente-bateu':
      return 'Última partida: Frau Keller venceu batendo.'
    case 'bloqueio-jogador':
      return `Última partida: bloqueio vencido por você (${u.pontosJogador} × ${u.pontosOponente} pts).`
    case 'bloqueio-oponente':
      return `Última partida: bloqueio vencido por Frau Keller (${u.pontosOponente} × ${u.pontosJogador} pts).`
    case 'bloqueio-empate':
      return `Última partida: empate no bloqueio (${u.pontosJogador} × ${u.pontosOponente} pts).`
    case 'saiu':
      return 'Última partida: encerrada antes do fim.'
  }
}

// ---------- Construção das falas (alemão natural de Freiburg, registro Sie da Frau Keller) ----------

function aberturaRotina(lugarId: string): Fala {
  if (lugarId === 'stadtgarten') {
    return {
      de: 'Ach, hallo! Was für ein Zufall hier im Stadtgarten — Luna hat Sie gleich erkannt.',
      pt: 'Ah, olá! Que coincidência aqui no Stadtgarten — a Luna te reconheceu na hora.',
    }
  }
  if (lugarId === 'muensterplatz') {
    return {
      de: 'Ach, hallo! Auf dem Münstermarkt trifft man doch immer die nettesten Nachbarn.',
      pt: 'Ah, olá! Na feira da Münsterplatz a gente sempre encontra os vizinhos mais simpáticos.',
    }
  }
  return {
    de: 'Ach, hallo! Schön, dass Sie kurz vorbeischauen — ich wollte sowieso gleich noch in die Stadt.',
    pt: 'Ah, olá! Que bom que você passou por aqui — eu já ia mesmo dar uma volta na cidade.',
  }
}

function citacaoPartidaEncontro1(u: ResumoPartidaRef): { fala: Fala; proposta: Fala } {
  switch (u.resultado) {
    case 'jogador-bateu':
      return {
        fala: {
          de: 'Nach unserer Domino-Runde schulden Sie mir fast eine Revanche — so glatt, wie Sie alle Steine losgeworden sind!',
          pt: 'Depois da nossa partida de dominó você quase me deve uma revanche — do jeito fácil que você baixou todas as pedras!',
        },
        proposta: { de: 'eine kleine Revanche', pt: 'uma pequena revanche' },
      }
    case 'oponente-bateu':
      return {
        fala: {
          de: 'Beim Domino hatte ich neulich ja mal Glück und habe meinen letzten Stein zuerst gelegt — jetzt sind Sie mit der Revanche dran.',
          pt: 'No dominó da última vez eu dei sorte e baixei minha última pedra primeiro — agora é a sua vez de pedir revanche.',
        },
        proposta: { de: 'Ihre Revanche', pt: 'a sua revanche' },
      }
    case 'bloqueio-jogador':
      return {
        fala: {
          de: `Als neulich beim Domino der Tisch zu war — ${u.pontosJogador} gegen ${u.pontosOponente} Augen, da war für mich nichts mehr zu machen!`,
          pt: `Quando a mesa travou no dominó outro dia — ${u.pontosJogador} a ${u.pontosOponente} pontos, não teve o que eu fazer!`,
        },
        proposta: { de: 'eine Revanche', pt: 'uma revanche' },
      }
    case 'bloqueio-oponente':
      return {
        fala: {
          de: `Unsere letzte Domino-Runde ging bis zum Zählen — am Ende hat die Blockade mit ${u.pontosOponente} gegen ${u.pontosJogador} Augen für mich entschieden.`,
          pt: `Nossa última partida de dominó foi até a contagem — no fim o bloqueio decidiu para mim por ${u.pontosOponente} a ${u.pontosJogador} pontos.`,
        },
        proposta: { de: 'Ihre Revanche', pt: 'a sua revanche' },
      }
    case 'bloqueio-empate':
      return {
        fala: {
          de: `Ein echtes Unentschieden beim Block-Domino mit ${u.pontosJogador} zu ${u.pontosOponente} Augen — das passiert mir fast nie!`,
          pt: `Um empate exato no dominó de bloqueio por ${u.pontosJogador} a ${u.pontosOponente} pontos — isso quase nunca acontece comigo!`,
        },
        proposta: { de: 'eine Entscheidungsrunde', pt: 'uma partida de desempate' },
      }
    case 'saiu':
      return {
        fala: {
          de: 'Unsere Domino-Runde neulich mussten wir ja mittendrin abbrechen — gar kein Problem, das holen wir gern mal in Ruhe nach.',
          pt: 'Outro dia tivemos que interromper nossa partida de dominó no meio — sem problema nenhum, a gente retoma com calma outra hora.',
        },
        proposta: { de: 'eine ruhige Runde', pt: 'uma rodada tranquila' },
      }
  }
}

function contextoMoradora(residentes: ResidentesSave | null, agora: Date): {
  id: string | null
  nome: string | null
  estadoFavor: 'nenhum' | 'feito' | 'recusado'
} {
  if (!residentes) return { id: null, nome: null, estadoFavor: 'nenhum' }
  const { moradora } = residenteAgora(residentes, agora)
  const mem = lembrancasDe(residentes, moradora.id)
  const ultimoFavor = [...mem].reverse().find(m => m.fato === 'feito:cidade-quadro' || m.fato === 'recusou:cidade-quadro')
  const estadoFavor = ultimoFavor?.fato === 'feito:cidade-quadro'
    ? 'feito'
    : ultimoFavor?.fato === 'recusou:cidade-quadro'
      ? 'recusado'
      : 'nenhum'
  return { id: moradora.id, nome: moradora.nome, estadoFavor }
}

function conviteCidadeEncontro1(
  destino: DestinoConvite,
  proposta: Fala,
  moradora: { nome: string | null; estadoFavor: 'nenhum' | 'feito' | 'recusado' },
): Fala {
  const d = DESTINOS[destino]
  if (!moradora.nome) {
    return {
      de: `Hätten Sie Lust, auf ${proposta.de} mit mir ${d.irDe} zu kommen? Ganz ohne Eile, wenn es Ihnen passt.`,
      pt: `Você teria vontade de vir comigo ${d.irPt} para ${proposta.pt}? Sem pressa nenhuma, se der certo para você.`,
    }
  }
  if (moradora.estadoFavor === 'feito') {
    return {
      de: `Hätten Sie Lust, auf ${proposta.de} mit mir ${d.irDe} zu kommen? ${moradora.nome} hat mir erzählt, dass Sie ihr mit dem Rahmen geholfen haben — da haben wir gleich etwas zu plaudern.`,
      pt: `Você teria vontade de vir comigo ${d.irPt} para ${proposta.pt}? A ${moradora.nome} me contou que você a ajudou com o quadro — já temos assunto para conversar.`,
    }
  }
  if (moradora.estadoFavor === 'recusado') {
    return {
      de: `Hätten Sie Lust, auf ${proposta.de} mit mir ${d.irDe} zu kommen? Vielleicht sehen wir dort auch ${moradora.nome} aus dem Viertel — ganz entspannt.`,
      pt: `Você teria vontade de vir comigo ${d.irPt} para ${proposta.pt}? Quem sabe a gente não vê lá também a ${moradora.nome}, aqui do bairro — bem tranquilo.`,
    }
  }
  return {
    de: `Hätten Sie Lust, auf ${proposta.de} mit mir ${d.irDe} zu kommen? Unterwegs kann ich Ihnen auch gern ${moradora.nome} aus dem Viertel vorstellen — ganz ohne Eile.`,
    pt: `Você teria vontade de vir comigo ${d.irPt} para ${proposta.pt}? No caminho também posso te apresentar a ${moradora.nome}, aqui do bairro — sem pressa nenhuma.`,
  }
}

export function falaEncontro1(
  u: ResumoPartidaRef,
  lugarId: string,
  destino: DestinoConvite,
  residentes: ResidentesSave | null,
  agora: Date,
): Fala {
  const abertura = aberturaRotina(lugarId)
  const partida = citacaoPartidaEncontro1(u)
  const moradora = contextoMoradora(residentes, agora)
  const convite = conviteCidadeEncontro1(destino, partida.proposta, moradora)
  return {
    de: `${abertura.de} ${partida.fala.de} ${convite.de}`,
    pt: `${abertura.pt} ${partida.fala.pt} ${convite.pt}`,
  }
}

export function respostaImediataConvite(
  decisao: DecisaoConvite,
  destino: DestinoConvite,
  moradoraNome: string | null,
): Fala {
  const d = DESTINOS[destino]
  if (decisao === 'aceitar') {
    if (moradoraNome) {
      return {
        de: `Wunderbar! Dann machen wir es uns ${d.noDe} gemütlich — und unterwegs schauen wir kurz bei ${moradoraNome} vorbei. Die Dominosteine bringe ich beim nächsten Mal mit!`,
        pt: `Maravilha! Então vamos ficar bem à vontade ${d.noPt} — e no caminho passamos rapidinho para cumprimentar ${moradoraNome}. Da próxima vez eu levo as pedras de dominó!`,
      }
    }
    return {
      de: `Wunderbar! Dann machen wir es uns ${d.noDe} gemütlich. Die Dominosteine bringe ich beim nächsten Mal mit!`,
      pt: `Maravilha! Então vamos ficar bem à vontade ${d.noPt}. Da próxima vez eu levo as pedras de dominó!`,
    }
  }
  if (decisao === 'adiar') {
    return {
      de: `Kein Problem, lassen Sie sich ruhig Zeit! Die Einladung ${d.irDe} läuft uns nicht weg — sagen Sie einfach ein andermal Bescheid.`,
      pt: `Sem problema, fique tranquilo! O convite para ir ${d.irPt} não vai fugir — é só avisar em outra hora.`,
    }
  }
  return {
    de: 'Alles gut, ein Nein ist völlig in Ordnung! Ich frage nicht noch einmal nach — wir sehen uns einfach so hier im Viertel.',
    pt: 'Tudo bem, um "não" é uma resposta perfeitamente válida! Não vou insistir — a gente se encontra normalmente por aqui no bairro.',
  }
}

function aberturaEncontro2(convite: RegistroConvite): Fala {
  const d = DESTINOS[convite.destino]
  if (convite.decisao === 'aceitar') {
    if (convite.moradoraNome) {
      return {
        de: `Schön, Sie wiederzusehen! Unser kleiner Ausflug ${d.irDe} — und das kurze Treffen mit ${convite.moradoraNome} — war wirklich nett.`,
        pt: `Que bom te ver de novo! Nosso passeio ${d.irPt} — e o breve encontro com ${convite.moradoraNome} — foi muito agradável.`,
      }
    }
    return {
      de: `Schön, Sie wiederzusehen! Unser kleiner Ausflug ${d.irDe} war wirklich nett.`,
      pt: `Que bom te ver de novo! Nosso passeio ${d.irPt} foi muito agradável.`,
    }
  }
  if (convite.decisao === 'adiar') {
    return {
      de: `Hallo! Schön, Sie zu sehen. Wegen meiner Einladung ${d.irDe} wollten Sie ja erst noch schauen, wann es passt — ganz ohne Druck.`,
      pt: `Olá! Que bom te ver. Sobre o meu convite para ir ${d.irPt}, você tinha ficado de ver com calma quando daria certo — sem pressão nenhuma.`,
    }
  }
  return {
    de: `Hallo! Schön, Sie hier zu treffen. Ich hab mir gemerkt, dass Ihnen die Einladung ${d.irDe} neulich nicht passte — gar kein Problem, dabei bleibt es natürlich.`,
    pt: `Olá! Que bom te encontrar por aqui. Eu guardei na memória que o convite para ir ${d.irPt} não deu certo para você da outra vez — sem problema nenhum, fica combinado assim.`,
  }
}

function memoriaPartidaEncontro2(u: ResumoPartidaRef, houveNovaPartida: boolean): Fala {
  if (!houveNovaPartida) {
    switch (u.resultado) {
      case 'jogador-bateu':
        return {
          de: 'Und an unsere Domino-Runde denke ich noch gut: Sie haben mich zu Hause wirklich sauber geschlagen.',
          pt: 'E eu ainda me lembro bem da nossa partida de dominó: você me venceu direitinho lá em casa.',
        }
      case 'oponente-bateu':
        return {
          de: 'Und an unsere Domino-Runde denke ich noch gern: dass ich zu Hause meinen letzten Stein zuerst losgeworden bin, freut mich immer noch ein bisschen.',
          pt: 'E ainda lembro com carinho da nossa partida de dominó: ainda fico um pouquinho contente de ter baixado minha última pedra primeiro lá em casa.',
        }
      case 'bloqueio-jogador':
        return {
          de: `Und unser Block-Domino vergesse ich nicht so schnell — als der Tisch zu war, lagen Sie mit ${u.pontosJogador} gegen ${u.pontosOponente} Augen vorn!`,
          pt: `E não esqueço tão cedo do nosso dominó de bloqueio — quando a mesa travou, você estava na frente por ${u.pontosJogador} a ${u.pontosOponente} pontos!`,
        }
      case 'bloqueio-oponente':
        return {
          de: `Und an unser Block-Domino denke ich noch: am Ende hatte ich mit ${u.pontosOponente} gegen ${u.pontosJogador} Augen die Nase vorn.`,
          pt: `E ainda lembro do nosso dominó de bloqueio: no fim eu levei, com ${u.pontosOponente} a ${u.pontosJogador} pontos.`,
        }
      case 'bloqueio-empate':
        return {
          de: `Und unser Unentschieden beim Block-Domino mit ${u.pontosJogador} zu ${u.pontosOponente} Augen steht ja immer noch im Raum!`,
          pt: `E o nosso empate no dominó de bloqueio por ${u.pontosJogador} a ${u.pontosOponente} pontos ainda está de pé!`,
        }
      case 'saiu':
        return {
          de: 'Und unsere angefangene Domino-Runde von neulich läuft uns ja nicht weg — irgendwann spielen wir sie fertig.',
          pt: 'E a nossa partida de dominó que ficou pela metade outro dia não vai fugir — uma hora a gente termina.',
        }
    }
  }

  switch (u.resultado) {
    case 'jogador-bateu':
      return {
        de: 'Inzwischen haben wir ja schon wieder Domino gespielt — diesmal haben Sie alle Steine vor mir weggelegt, alle Achtung!',
        pt: 'Enquanto isso já jogamos dominó de novo — desta vez você baixou todas as pedras antes de mim, meus parabéns!',
      }
    case 'oponente-bateu':
      return {
        de: 'Inzwischen gab es ja schon unsere neue Domino-Runde — diesmal konnte ich meinen letzten Stein zuerst legen!',
        pt: 'Enquanto isso já tivemos nossa nova partida de dominó — desta vez eu consegui baixar minha última pedra primeiro!',
      }
    case 'bloqueio-jogador':
      return {
        de: `Und in unserer neuen Domino-Runde war der Tisch zu und Sie haben mit ${u.pontosJogador} gegen ${u.pontosOponente} Augen gewonnen!`,
        pt: `E na nossa nova partida de dominó a mesa travou e você venceu por ${u.pontosJogador} a ${u.pontosOponente} pontos!`,
      }
    case 'bloqueio-oponente':
      return {
        de: `Und in unserer neuen Domino-Runde gab es eine Blockade — diesmal hatte ich mit ${u.pontosOponente} gegen ${u.pontosJogador} Augen die Nase vorn.`,
        pt: `E na nossa nova partida de dominó deu bloqueio — desta vez eu fiquei na frente, com ${u.pontosOponente} a ${u.pontosJogador} pontos.`,
      }
    case 'bloqueio-empate':
      return {
        de: `Und in unserer neuen Domino-Runde sind wir tatsächlich bei einer Blockade mit ${u.pontosJogador} zu ${u.pontosOponente} Augen unentschieden geblieben!`,
        pt: `E na nossa nova partida de dominó acabamos mesmo empatando num bloqueio por ${u.pontosJogador} a ${u.pontosOponente} pontos!`,
      }
    case 'saiu':
      return {
        de: 'Inzwischen haben wir ja noch eine neue Domino-Runde angefangen, die wir abbrechen mussten — gar kein Problem, die holen wir noch nach.',
        pt: 'Enquanto isso ainda começamos uma nova partida de dominó que precisou ser interrompida — sem problema nenhum, depois a gente retoma.',
      }
  }
}

export function falaEncontro2(convite: RegistroConvite, partidaAtual: ResumoPartidaRef, hoje?: string): Fala {
  const houveNova = partidaAtual.chave !== convite.partidaOriginal.chave
  // No mesmo dia em que aceitou, o passeio ainda não aconteceu: ela confirma o combinado em vez de lembrar dele.
  const d = DESTINOS[convite.destino]
  const parteConvite = convite.decisao === 'aceitar' && hoje === convite.decididoEm
    ? { de: `Es bleibt dabei: Wir gehen zusammen ${d.irDe}. Ich freue mich schon!`, pt: `Está combinado: vamos juntos ${d.irPt}. Já estou animada!` }
    : aberturaEncontro2(convite)
  const partePartida = memoriaPartidaEncontro2(partidaAtual, houveNova)
  return {
    de: `${parteConvite.de} ${partePartida.de}`,
    pt: `${parteConvite.pt} ${partePartida.pt}`,
  }
}

// ---------- Consulta pura e transições de estado ----------

/**
 * Consulta pura que devolve o estado apresentável na aba Cidade:
 *   - `null` quando ainda não houve partida de dominó (save antigo ou sem dominó).
 *   - `fase: 'encontro-1'` antes de o jogador responder ao convite.
 *   - `fase: 'encontro-2'` depois que o convite foi decidido (outro dia jogado, após reload ou reabertura).
 */
export function visaoEncontro(
  st: VizinhoConviteSave,
  ultima: UltimaPartidaDomino | null,
  residentes: ResidentesSave | null,
  agora: Date,
): VisaoEncontroVizinho | null {
  if (!ultima) return null
  const oponente = ultima.oponente || DOMINO_OPONENTE
  const rotina = rotinaDoVizinho(agora, oponente)
  const partida = refDePartida(ultima)

  if (!st.convite) {
    const destino = destinoParaHorario(agora)
    const moradora = contextoMoradora(residentes, agora)
    return {
      fase: 'encontro-1',
      oponente,
      rotina,
      destino,
      lugarDestino: LUGARES[DESTINOS[destino].lugarId],
      moradoraNome: moradora.nome,
      decisao: null,
      houveNovaPartida: false,
      partida,
      fala: falaEncontro1(partida, rotina.onde.lugar.id, destino, residentes, agora),
      resumoPartidaPt: resumoPartidaPt(partida),
      opcoes: ['aceitar', 'adiar', 'recusar'],
      podeProporPorIniciativa: false,
    }
  }

  const convite = st.convite
  const houveNovaPartida = partida.chave !== convite.partidaOriginal.chave
  return {
    fase: 'encontro-2',
    oponente,
    rotina,
    destino: convite.destino,
    lugarDestino: LUGARES[DESTINOS[convite.destino].lugarId],
    moradoraNome: convite.moradoraNome,
    decisao: convite.decisao,
    houveNovaPartida,
    partida,
    fala: falaEncontro2(convite, partida, iso(agora)),
    resumoPartidaPt: resumoPartidaPt(partida),
    // Em 'adiar', o convite segue disponível sem pressão; em 'recusar', a NPC não insiste; em 'aceitar', já foi aceito.
    opcoes: convite.decisao === 'adiar' ? ['aceitar', 'recusar'] : [],
    podeProporPorIniciativa: convite.decisao === 'recusar',
  }
}

/**
 * Aplica a decisão do jogador (`aceitar`, `adiar` ou `recusar`).
 * - Idempotente se repetir a mesma decisão para a mesma partida.
 * - Atualiza `BondWorld` com `tick`, `encontrar`, `convidar`/`responder` e `lembrar` (memória limitada `MEM_MAX`).
 * - Preserva o `destino` e a `partidaOriginal` se o jogador decidir depois de ter adiado ou mudado de ideia por iniciativa própria.
 */
export function decidirConvite(
  st: VizinhoConviteSave,
  decisao: DecisaoConvite,
  ultima: UltimaPartidaDomino,
  residentes: ResidentesSave | null,
  agora: Date,
  assistida: boolean,
): { st: VizinhoConviteSave; resposta: Fala } {
  const hoje = iso(agora)
  const oponente = ultima.oponente || DOMINO_OPONENTE
  const partida = refDePartida(ultima)
  const destino = st.convite?.destino ?? destinoParaHorario(agora)
  const moradora = contextoMoradora(residentes, agora)
  const moradoraId = st.convite?.moradoraId ?? moradora.id
  const moradoraNome = st.convite?.moradoraNome ?? moradora.nome
  const resposta = respostaImediataConvite(decisao, destino, moradoraNome)

  // Repetição idêntica na mesma partida não duplica memória nem altera estado.
  if (st.convite && st.convite.decisao === decisao && st.convite.partidaAtual.chave === partida.chave) {
    return { st, resposta }
  }

  let vinculos = tick(st.vinculos, hoje)
  vinculos = encontrar(vinculos, oponente, hoje)
  vinculos = convidar(vinculos, oponente, CONVITE_CAPITULO_ID)
  vinculos = lembrar(vinculos, oponente, fatoMemoriaDomino(partida.resultado))
  if (decisao === 'aceitar' || decisao === 'recusar') {
    vinculos = responder(vinculos, oponente, CONVITE_CAPITULO_ID, decisao)
  } else {
    vinculos = lembrar(vinculos, oponente, fatoDecisaoConvite('adiar'))
  }

  const anterior = st.convite
  const convite: RegistroConvite = anterior
    ? {
        ...anterior,
        decisao,
        decididoEm: hoje,
        diaDecisao: vinculos.dia,
        assistida: anterior.assistida || assistida,
        partidaAtual: partida,
        ultimoEncontroEm: hoje,
      }
    : {
        id: CONVITE_CAPITULO_ID,
        oponente,
        destino,
        moradoraId,
        moradoraNome,
        decisao,
        decididoEm: hoje,
        diaDecisao: vinculos.dia,
        assistida,
        partidaOriginal: partida,
        partidaAtual: partida,
        encontros: 1,
        ultimoEncontroEm: hoje,
      }

  return { st: { v: 1, vinculos, convite }, resposta }
}

/**
 * Registra o Encontro 2 (ou reencontro posterior): avança o dia jogado em `BondWorld` se mudou a data,
 * atualiza `partidaAtual` e a memória se houve nova partida de dominó, e garante `encontros >= 2`.
 * Sem convite salvo ainda, devolve `st` inalterado (nunca cria registro sem decisão).
 */
export function registrarSegundoEncontro(
  st: VizinhoConviteSave,
  ultima: UltimaPartidaDomino | null,
  agora: Date,
): VizinhoConviteSave {
  if (!st.convite || !ultima) return st
  const hoje = iso(agora)
  const oponente = ultima.oponente || DOMINO_OPONENTE
  const partida = refDePartida(ultima)

  let vinculos = tick(st.vinculos, hoje)
  vinculos = encontrar(vinculos, oponente, hoje)

  const mudouPartida = st.convite.partidaAtual.chave !== partida.chave
  if (mudouPartida) {
    vinculos = lembrar(vinculos, oponente, fatoMemoriaDomino(partida.resultado))
  }

  // O segundo encontro é em outro dia: reabrir a conversa no dia da decisão não conta.
  const encontros = st.convite.encontros < 2 && st.convite.decididoEm !== hoje ? 2 : st.convite.encontros
  if (
    vinculos === st.vinculos &&
    !mudouPartida &&
    encontros === st.convite.encontros &&
    st.convite.ultimoEncontroEm === hoje
  ) {
    return st
  }

  return {
    v: 1,
    vinculos,
    convite: {
      ...st.convite,
      partidaAtual: partida,
      encontros,
      ultimoEncontroEm: hoje,
    },
  }
}

export function lembrancasDoVizinho(st: VizinhoConviteSave, oponente: string = DOMINO_OPONENTE): readonly Memory[] {
  return st.vinculos.bonds[oponente]?.memoria ?? []
}

export function destinoCurtoPt(destino: DestinoConvite): string {
  return DESTINOS[destino].curtoPt
}

// ---------- Limpeza e persistência isolada (`rpg/cidade/vizinho-convite`) ----------

function cleanRef(x: unknown): ResumoPartidaRef | null {
  if (!x || typeof x !== 'object') return null
  const r = x as ResumoPartidaRef
  if (typeof r.oponente !== 'string' || !RESULTADOS_VALIDOS.includes(r.resultado) || typeof r.data !== 'string') return null
  const pontosJogador = typeof r.pontosJogador === 'number' && Number.isFinite(r.pontosJogador) && r.pontosJogador >= 0 ? Math.floor(r.pontosJogador) : 0
  const pontosOponente = typeof r.pontosOponente === 'number' && Number.isFinite(r.pontosOponente) && r.pontosOponente >= 0 ? Math.floor(r.pontosOponente) : 0
  const rodada = typeof r.rodada === 'number' && Number.isFinite(r.rodada) && r.rodada >= 1 ? Math.floor(r.rodada) : 1
  const seed = typeof r.seed === 'string' ? r.seed : ''
  const vencedor: UltimaPartidaDomino['vencedor'] =
    r.resultado === 'jogador-bateu' || r.resultado === 'bloqueio-jogador' ? 'jogador'
      : r.resultado === 'oponente-bateu' || r.resultado === 'bloqueio-oponente' ? 'oponente'
        : r.resultado === 'bloqueio-empate' ? 'empate'
          : null
  return {
    chave: typeof r.chave === 'string' && r.chave ? r.chave : chavePartida({ oponente: r.oponente, rodada, seed, resultado: r.resultado }),
    oponente: r.oponente || DOMINO_OPONENTE,
    resultado: r.resultado,
    vencedor,
    bloqueio: r.resultado.startsWith('bloqueio-'),
    pontosJogador,
    pontosOponente,
    rodada,
    data: r.data,
    seed,
  }
}

function cleanConvite(x: unknown): RegistroConvite | null {
  if (!x || typeof x !== 'object') return null
  const c = x as RegistroConvite
  if (!DECISOES_VALIDAS.includes(c.decisao) || !DESTINOS_VALIDOS.includes(c.destino)) return null
  const partidaOriginal = cleanRef(c.partidaOriginal)
  if (!partidaOriginal) return null
  const partidaAtual = cleanRef(c.partidaAtual) ?? partidaOriginal
  const decididoEm = typeof c.decididoEm === 'string' && c.decididoEm ? c.decididoEm : partidaOriginal.data
  return {
    id: typeof c.id === 'string' && c.id ? c.id : CONVITE_CAPITULO_ID,
    oponente: typeof c.oponente === 'string' && c.oponente ? c.oponente : DOMINO_OPONENTE,
    destino: c.destino,
    moradoraId: typeof c.moradoraId === 'string' && c.moradoraId ? c.moradoraId : null,
    moradoraNome: typeof c.moradoraNome === 'string' && c.moradoraNome ? c.moradoraNome : null,
    decisao: c.decisao,
    decididoEm,
    diaDecisao: typeof c.diaDecisao === 'number' && Number.isFinite(c.diaDecisao) && c.diaDecisao >= 0 ? Math.floor(c.diaDecisao) : 1,
    assistida: !!c.assistida,
    partidaOriginal,
    partidaAtual,
    encontros: typeof c.encontros === 'number' && Number.isFinite(c.encontros) && c.encontros >= 1 ? Math.floor(c.encontros) : 1,
    ultimoEncontroEm: typeof c.ultimoEncontroEm === 'string' && c.ultimoEncontroEm ? c.ultimoEncontroEm : decididoEm,
  }
}

export function cleanVizinhoConvite(x: unknown): VizinhoConviteSave {
  if (!x || typeof x !== 'object') return emptyVizinhoConvite()
  const v = x as VizinhoConviteSave
  return {
    v: 1,
    vinculos: cleanBondWorld(v.vinculos),
    convite: cleanConvite(v.convite),
  }
}

// Serializa leituras e gravações (mesmo padrão de residentes.ts; não escreve nada em saves sem dominó).
let fila: Promise<unknown> = Promise.resolve()
function noSave<T>(operacao: () => Promise<T>): Promise<T> {
  const proxima = fila.then(() =>
    globalThis.navigator?.locks
      ? navigator.locks.request(VIZINHO_CONVITE_PATH, operacao)
      : operacao(),
  )
  fila = proxima.catch(() => {})
  return proxima
}

async function lerSalvo(): Promise<VizinhoConviteSave> {
  const salvo = await db.get<VizinhoConviteSave>(VIZINHO_CONVITE_PATH).catch(() => null)
  return cleanVizinhoConvite(salvo)
}

export function loadVizinhoConvite(): Promise<VizinhoConviteSave> {
  return noSave(() => lerSalvo())
}

export function saveVizinhoConvite(
  mudar: (st: VizinhoConviteSave) => VizinhoConviteSave,
): Promise<VizinhoConviteSave> {
  return noSave(async () => {
    const salvo = await lerSalvo()
    const st = mudar(salvo)
    if (st !== salvo) await db.setNow(VIZINHO_CONVITE_PATH, st)
    return st
  })
}
