// Residentes de Freiburg (frente "calendário, festivais e cidade viva", DC-5 categorias de NPC, RPG-03).
// Os âncoras (Brandt, Sommer, Keller…) têm histórias fixas. Residentes são a cidade em volta;
// o Diretor pode propor encontros ocasionais com eles pelo mesmo id, sem lhes dar quest permanente.
// Cada um tem rotina (onde está a cada hora, pelo relógio do aparelho) e frases que o jogador ouve ao
// passar, em alemão de verdade, com resumo em português. Em festival a conversa muda: no mercado de Natal
// a florista vende ramos de pinheiro, na Fasnet o aposentado lembra quando corria de Narr.
// Fatos locais reais: o Bächle (quem pisa nele "casa com alguém de Freiburg"), "Bobbele" (apelido de quem
// nasceu na cidade), a Lange Rote da feira, o guarda-noturno com o verso tradicional. As pessoas são ficção.
// O mundo 3D pode ler `RESIDENTES` e `paradeiroResidente` para pôr figurantes no lugar certo.
// Puro: nada grava, nada paga XP (D-84).
import { activeEvents, iso } from './calendar'
import { paradeiro, type Paradeiro, type Rotina } from './routines'

export interface Fetzen { de: string; pt: string; evento?: string } // frase que se ouve ao passar
export interface Residente { id: string; nome: string; papel: string; rotina: Rotina; falas: Fetzen[] }

const TODOS = [0, 1, 2, 3, 4, 5, 6], UTEIS = [1, 2, 3, 4, 5], SEG_SAB = [1, 2, 3, 4, 5, 6]
const rot = (id: string, blocos: Rotina['blocos'], folga = { lugar: 'casa', faz: 'em casa' }): Rotina => ({ npc: id, blocos, folga })

export const RESIDENTES: Residente[] = [
  {
    id: 'cidade-res-maurer', nome: 'Frau Maurer', papel: 'florista da feira',
    rotina: rot('cidade-res-maurer', [{ dias: SEG_SAB, de: '06:30', ate: '14:00', lugar: 'muensterplatz', faz: 'vendendo flores no lado norte da praça', evento: 'muenstermarkt' }]),
    falas: [
      { de: 'Drei Bund für fünf Euro! Frischer geht es nicht.', pt: 'Três maços por cinco euros! Mais fresco, impossível.' },
      { de: 'Die Lange Rote da drüben ist die beste der Stadt. Aber sagen Sie das nicht dem anderen Stand!', pt: 'A Lange Rote ali é a melhor da cidade. Mas não conte isso para a outra barraca!' },
      { de: 'Tulpen gibt es erst im Frühling. Jetzt haben wir Tannenzweige und Mistelzweige.', pt: 'Tulipa só na primavera. Agora temos ramos de pinheiro e de visco.', evento: 'weihnachtsmarkt' },
      { de: 'Heute Abend kommt der Nikolaus auf den Rathausplatz. Bringen Sie die Kinder mit!', pt: 'Hoje à noite o Nikolaus vem ao Rathausplatz. Traga as crianças!', evento: 'nikolaus' },
    ],
  },
  {
    id: 'cidade-res-schaefer', nome: 'Paul Schäfer', papel: 'cuida dos Bächle para a prefeitura',
    rotina: rot('cidade-res-schaefer', [{ dias: UTEIS, de: '07:00', ate: '15:00', lugar: 'gerberau', faz: 'tirando folhas do Bächle com um rodo' }]),
    falas: [
      { de: 'Vorsicht, nicht reintreten! Ein alter Spruch sagt: Wer ins Bächle tritt, heiratet jemanden aus Freiburg.', pt: 'Cuidado, não pise! Um dito popular diz: quem pisa no Bächle casa com alguém de Freiburg.' },
      { de: 'Jeden Morgen hole ich hier Blätter raus. Im Herbst sind es ganze Säcke.', pt: 'Toda manhã eu tiro folhas daqui. No outono são sacos inteiros.' },
      { de: 'Das Wasser kommt aus der Dreisam. Wussten Sie das?', pt: 'A água vem do rio Dreisam. Você sabia?' },
      { de: 'Bei der Fasnet finde ich hier morgens Konfetti und Glöckchen.', pt: 'Na Fasnet eu acho confete e sininhos aqui de manhã.', evento: 'fasnet' },
    ],
  },
  {
    id: 'cidade-res-vogt', nome: 'Lena Vogt', papel: 'estudante da universidade',
    rotina: rot('cidade-res-vogt', [
      { dias: UTEIS, de: '10:00', ate: '12:00', lugar: 'cafe', faz: 'estudando com o notebook e um café grande' },
      { dias: [2, 4], de: '19:00', ate: '22:30', lugar: 'weinstube', faz: 'com a turma do curso' },
      { dias: [6], de: '14:00', ate: '17:00', lugar: 'schlossberg', faz: 'subindo o Schlossberg com amigos' },
    ], { lugar: 'casa', faz: 'na república estudantil (WG)' }),
    falas: [
      { de: 'Ich schreibe morgen eine Klausur und habe noch fast nichts gelernt.', pt: 'Amanhã eu tenho prova e ainda não estudei quase nada.' },
      { de: 'Kommst du mit auf den Schlossberg? Von oben sieht man bis zu den Vogesen.', pt: 'Vem comigo ao Schlossberg? Lá de cima dá para ver até os Vosges.' },
      { de: 'Noch einen Kaffee, bitte. Einen großen.', pt: 'Mais um café, por favor. Um grande.' },
      { de: 'Treffen wir uns nach der Vorlesung am Glühweinstand?', pt: 'A gente se encontra depois da aula na barraca de vinho quente?', evento: 'weihnachtsmarkt' },
    ],
  },
  {
    id: 'cidade-res-selin', nome: 'Selin', papel: 'barista do café da Augustinerplatz',
    rotina: rot('cidade-res-selin', [{ dias: TODOS, de: '07:30', ate: '16:00', lugar: 'cafe', faz: 'atrás do balcão' }]),
    falas: [
      { de: 'Hafermilch oder normale Milch?', pt: 'Leite de aveia ou leite comum?' },
      { de: 'Zum Mitnehmen oder zum Hiertrinken?', pt: 'Para levar ou para tomar aqui?' },
      { de: 'Heute gibt es Zimtschnecken, ganz frisch aus dem Ofen.', pt: 'Hoje tem rolinho de canela, saindo do forno.' },
      { de: 'Wir haben jetzt auch Lebkuchen-Latte. Probieren Sie mal!', pt: 'Agora também temos latte de Lebkuchen. Prove!', evento: 'weihnachtsmarkt' },
    ],
  },
  {
    id: 'cidade-res-ruf', nome: 'Herr Ruf', papel: 'guia vestido de guarda-noturno',
    rotina: rot('cidade-res-ruf', [{ dias: [3, 5, 6], de: '20:00', ate: '21:30', lugar: 'muensterplatz', faz: 'guiando turistas com lanterna e capa' }]),
    falas: [
      { de: 'Hört, ihr Herrn, und lasst euch sagen: Unsre Glock hat neun geschlagen!', pt: 'Ouçam, senhores, e deixem-se avisar: o nosso sino bateu nove horas! (verso tradicional do guarda-noturno)' },
      { de: 'Bitte zusammenbleiben! Die Gassen sind dunkel und eng.', pt: 'Fiquem juntos, por favor! As vielas são escuras e estreitas.' },
      { de: 'Am Münster hängen noch die alten Maße. Damit hat man früher Brot und Stoff gemessen.', pt: 'No Münster ainda estão as medidas antigas. Antigamente se media pão e tecido com elas.' },
    ],
  },
  {
    id: 'cidade-res-kuhn', nome: 'Herr Kuhn', papel: 'aposentado, nascido em Freiburg',
    rotina: rot('cidade-res-kuhn', [
      { dias: TODOS, de: '08:00', ate: '10:30', lugar: 'cafe', faz: 'lendo o jornal na mesa da janela' },
      { dias: SEG_SAB, de: '14:00', ate: '16:00', lugar: 'stadtgarten', faz: 'dando migalhas aos pombos num banco' },
    ]),
    falas: [
      { de: 'In der Zeitung steht, morgen schneit es auf dem Schauinsland.', pt: 'No jornal diz que amanhã neva no Schauinsland.' },
      { de: 'Ich bin ein echter Bobbele. Hier geboren, 1948, in Herdern.', pt: 'Eu sou um Bobbele de verdade. Nasci aqui, em 1948, em Herdern.' },
      { de: 'Die Tauben hier kennen mich schon. Pünktlich um zwei sind sie da.', pt: 'Os pombos daqui já me conhecem. Às duas em ponto estão aqui.' },
      { de: 'Narri! Als Junge bin ich jedes Jahr beim Umzug mitgelaufen.', pt: 'Narri! Quando menino eu corria no desfile todo ano.', evento: 'fasnet' },
    ],
  },
]

export const residente = (id: string) => RESIDENTES.find(r => r.id === id)
export const paradeiroResidente = (id: string, d: Date): Paradeiro | null => { const r = residente(id); return r ? paradeiro(r.rotina, d) : null }

const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) }

export interface Ouvido { res: Residente; onde: Paradeiro; fala: Fetzen }

// Quem está pela cidade agora (em casa não conta) e a frase que se ouve dele. A frase muda a cada hora,
// é a mesma para quem olhar na mesma hora, e em festival a conversa do festival tem prioridade.
export function ouvidos(d: Date): Ouvido[] {
  const ev = new Set(activeEvents(d))
  const out: Ouvido[] = []
  for (const res of RESIDENTES) {
    const onde = paradeiro(res.rotina, d)
    if (!onde.trabalhando) continue
    const festa = res.falas.filter(f => f.evento && ev.has(f.evento))
    const pool = festa.length ? festa : res.falas.filter(f => !f.evento)
    out.push({ res, onde, fala: pool[hash(`${iso(d)}:${d.getHours()}:${res.id}`) % pool.length] })
  }
  return out
}
