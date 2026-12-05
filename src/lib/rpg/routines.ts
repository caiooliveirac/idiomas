// Rotinas dos moradores (RPG-03, DC-5, I-169): cada pessoa tem lugar e hora, como o ferreiro de Prontera.
// O jogador aprende o mapa das pessoas: a Frau Yilmaz está na banca de manhã, o Herr Brandt fecha às
// segundas, a Frau Keller passeia com a Luna no Stadtgarten às 7h e às 18h.
//
// Regra de ouro (DC-20): rotina muda ONDE a pessoa está, nunca SE ela existe. Fora do trabalho, cada uma
// tem um lugar onde dá para achá-la (em casa, no café, no Stammtisch). Por isso as quests não usam a rotina
// para bloquear ninguém; a rotina dá rota a mais (esperar na feira enquanto está aberta) e diz ao jogador
// onde procurar. O mundo 3D (thread do mundo) pode ler `ondeEsta` para pôr o corpo no lugar certo.
import { eventById, inWindow, iso } from './calendar'

export interface Lugar { id: string; nome: string; de: string }

// Lugares da Altstadt usados por rotinas e eventos (ids estáveis para o mapa do mundo 3D).
export const LUGARES: Record<string, Lugar> = {
  muensterplatz: { id: 'muensterplatz', nome: 'Münsterplatz, o mercado da praça', de: 'Münsterplatz' },
  antiquariat: { id: 'antiquariat', nome: 'Antiquariat Brandt', de: 'Antiquariat Brandt' },
  werkstatt: { id: 'werkstatt', nome: 'oficina da Frau Sommer (Konviktstraße)', de: 'Uhrenwerkstatt Sommer' },
  archiv: { id: 'archiv', nome: 'arquivo da cidade', de: 'Stadtarchiv' },
  stadtgarten: { id: 'stadtgarten', nome: 'Stadtgarten', de: 'Stadtgarten' },
  schlossberg: { id: 'schlossberg', nome: 'trilha do Schlossberg', de: 'Schlossberg' },
  gerberau: { id: 'gerberau', nome: 'Gerberau, rua do Bächle', de: 'Gerberau' },
  tierarzt: { id: 'tierarzt', nome: 'clínica veterinária Dr. Aydin', de: 'Tierarztpraxis Dr. Aydin' },
  weinstube: { id: 'weinstube', nome: 'Weinstube am Bächle (Stammtisch das quintas)', de: 'Weinstube am Bächle' },
  cafe: { id: 'cafe', nome: 'café da Augustinerplatz', de: 'Café am Augustinerplatz' },
  rathausplatz: { id: 'rathausplatz', nome: 'Rathausplatz (mercado de Natal)', de: 'Rathausplatz' },
  casa: { id: 'casa', nome: 'em casa (toque a campainha)', de: 'zu Hause' },
  schule: { id: 'schule', nome: 'escola primária da Altstadt', de: 'Grundschule' },
  seepark: { id: 'seepark', nome: 'Seepark', de: 'Seepark' },
  'cidade-fischerau': { id: 'cidade-fischerau', nome: 'Fischerau', de: 'Fischerau' },
  'cidade-konviktstrasse': { id: 'cidade-konviktstrasse', nome: 'Konviktstraße', de: 'Konviktstraße' },
  dreisam: { id: 'dreisam', nome: 'ciclovia da Dreisam', de: 'Dreisamuferweg' },
  // #333: os topônimos franceses são da região ficcional; "de" é o rótulo local legado.
  haltestelle: { id: 'haltestelle', nome: 'parada de chegada a Freiburg', de: 'Haltestelle' },
  'fr-gare': { id: 'fr-gare', nome: 'estação de Saint-Claire (França)', de: 'Gare de Saint-Claire' },
  'fr-archives': { id: 'fr-archives', nome: 'arquivo de Saint-Claire (França)', de: 'Archives' },
  'fr-bibliotheque': { id: 'fr-bibliotheque', nome: 'biblioteca de Saint-Claire (França)', de: 'Bibliothèque' },
  'fr-boulangerie': { id: 'fr-boulangerie', nome: 'padaria de Saint-Claire (França)', de: 'Boulangerie' },
  'fr-cafe': { id: 'fr-cafe', nome: 'café de Saint-Claire (França)', de: 'Café des Tilleuls' },
  'fr-place': { id: 'fr-place', nome: 'praça de Saint-Claire (França)', de: 'Place du Marché' },
}

export interface Bloco {
  dias: number[] // 0 = domingo
  de: string // 'HH:MM'
  ate: string
  lugar: string // id em LUGARES
  faz: string // o que está fazendo, em português
  evento?: string // só vale quando o evento está na janela (ou aberto, se tiver horas)
}

export interface Rotina { npc: string; trabalho?: string; blocos: Bloco[]; folga: { lugar: string; faz: string } } // trabalho: id do lugar onde costuma ser achada

const TODOS = [0, 1, 2, 3, 4, 5, 6], UTEIS = [1, 2, 3, 4, 5], SEG_SAB = [1, 2, 3, 4, 5, 6]

// A ordem conta: o primeiro bloco que vale ganha (eventos antes do trabalho comum).
export const ROTINAS: Rotina[] = [
  {
    npc: 'frau-yilmaz', trabalho: 'muensterplatz', folga: { lugar: 'casa', faz: 'descansando em casa (acorda às 4h30 nos dias de feira)' },
    blocos: [
      { dias: SEG_SAB, de: '06:00', ate: '14:30', lugar: 'muensterplatz', faz: 'na banca de frutas, lado sul da praça', evento: 'muenstermarkt' },
      { dias: [3], de: '15:30', ate: '18:00', lugar: 'cafe', faz: 'tomando café com as amigas da feira' },
      { dias: [0], de: '10:00', ate: '17:00', lugar: 'stadtgarten', faz: 'passeando com os netos' },
    ],
  },
  {
    npc: 'herr-meier', trabalho: 'muensterplatz', folga: { lugar: 'casa', faz: 'em casa' },
    blocos: [
      { dias: SEG_SAB, de: '06:00', ate: '14:30', lugar: 'muensterplatz', faz: 'na banca vizinha à da Frau Yilmaz', evento: 'muenstermarkt' },
      { dias: [4], de: '19:00', ate: '23:00', lugar: 'weinstube', faz: 'no Stammtisch das quintas, discutindo futebol' },
    ],
  },
  {
    npc: 'herr-brandt', trabalho: 'antiquariat', folga: { lugar: 'casa', faz: 'em casa, no andar de cima do antiquário (é só tocar)' },
    blocos: [
      { dias: [6], de: '11:15', ate: '12:15', lugar: 'muensterplatz', faz: 'ouvindo o órgão do meio-dia no Münster', evento: 'muenstermarkt' },
      { dias: [2, 3, 4, 5, 6], de: '10:00', ate: '18:00', lugar: 'antiquariat', faz: 'atrás do balcão do antiquário' },
      { dias: [4], de: '19:00', ate: '23:00', lugar: 'weinstube', faz: 'no Stammtisch, contando histórias de objetos antigos' },
      { dias: [1], de: '09:00', ate: '13:00', lugar: 'muensterplatz', faz: 'garimpando nas bancas da feira (o antiquário fecha às segundas)', evento: 'muenstermarkt' },
    ],
  },
  {
    npc: 'frau-sommer', trabalho: 'werkstatt', folga: { lugar: 'werkstatt', faz: 'em casa, nos fundos da oficina (a porta da oficina tem campainha)' },
    blocos: [
      { dias: UTEIS, de: '12:30', ate: '13:15', lugar: 'muensterplatz', faz: 'almoçando uma Lange Rote no lado norte da feira', evento: 'muenstermarkt' },
      { dias: UTEIS, de: '08:30', ate: '17:30', lugar: 'werkstatt', faz: 'na bancada, de lupa na testa' },
      { dias: [6], de: '09:00', ate: '12:00', lugar: 'werkstatt', faz: 'atendendo quem traz relógio para conserto' },
    ],
  },
  {
    npc: 'dr-lenz', trabalho: 'archiv', folga: { lugar: 'casa', faz: 'em casa, lendo' },
    blocos: [
      { dias: [1, 2, 3, 4], de: '09:00', ate: '16:30', lugar: 'archiv', faz: 'na sala de leitura do arquivo' },
      { dias: [5], de: '09:00', ate: '12:00', lugar: 'archiv', faz: 'no arquivo (às sextas só de manhã)' },
      { dias: [0], de: '09:00', ate: '12:00', lugar: 'schlossberg', faz: 'caminhando no Schlossberg' },
    ],
  },
  {
    npc: 'frau-keller', folga: { lugar: 'casa', faz: 'em casa, ao lado da sua (a Luna late quando você chega)' },
    blocos: [
      { dias: TODOS, de: '07:00', ate: '08:00', lugar: 'stadtgarten', faz: 'passeando com a Luna' },
      { dias: TODOS, de: '18:00', ate: '19:00', lugar: 'stadtgarten', faz: 'passeando com a Luna, perto do lago' },
      { dias: [6], de: '09:00', ate: '11:00', lugar: 'muensterplatz', faz: 'fazendo a feira de sábado', evento: 'muenstermarkt' },
    ],
  },
  {
    npc: 'dr-aydin', trabalho: 'tierarzt', folga: { lugar: 'tierarzt', faz: 'de plantão (urgência: toque a campainha da clínica)' },
    blocos: [
      { dias: UTEIS, de: '08:00', ate: '18:00', lugar: 'tierarzt', faz: 'atendendo na clínica' },
      { dias: [6], de: '09:00', ate: '12:00', lugar: 'tierarzt', faz: 'atendendo na clínica (sábado só de manhã)' },
    ],
  },
  // família Hoffmann, do andar de cima (frente vínculos, packs/familia-hoffmann.ts)
  {
    npc: 'nico-brugger', trabalho: 'dreisam', folga: { lugar: 'cafe', faz: 'tomando café e desenhando planos num guardanapo' },
    blocos: [
      { dias: SEG_SAB, de: '07:30', ate: '12:00', lugar: 'dreisam', faz: 'fazendo entregas de bicicleta pela ciclovia da Dreisam' },
      { dias: UTEIS, de: '15:00', ate: '18:00', lugar: 'dreisam', faz: 'fazendo as entregas da tarde' },
    ],
  },
  {
    npc: 'jonas-hoffmann', trabalho: 'muensterplatz', folga: { lugar: 'casa', faz: 'em casa, no 3º andar do seu prédio' },
    blocos: [
      { dias: SEG_SAB, de: '06:00', ate: '13:00', lugar: 'muensterplatz', faz: 'vendendo Brezel na banca dele', evento: 'muenstermarkt' },
      { dias: UTEIS, de: '13:00', ate: '13:45', lugar: 'schule', faz: 'buscando a Mia na escola' },
      { dias: [0], de: '10:00', ate: '12:00', lugar: 'seepark', faz: 'andando de bicicleta com a Mia' },
    ],
  },
  {
    npc: 'mia-hoffmann', folga: { lugar: 'casa', faz: 'em casa, no 3º andar (dá para ouvir ela cantando)' },
    blocos: [
      { dias: UTEIS, de: '08:00', ate: '13:00', lugar: 'schule', faz: 'na aula' },
      { dias: UTEIS, de: '15:00', ate: '17:00', lugar: 'gerberau', faz: 'soltando barquinhos no Bächle' },
      { dias: [6], de: '10:00', ate: '12:00', lugar: 'muensterplatz', faz: 'ajudando o pai a embrulhar Brezel', evento: 'muenstermarkt' },
      { dias: [0], de: '10:00', ate: '12:00', lugar: 'seepark', faz: 'andando de bicicleta com o pai' },
    ],
  },
  {
    // visitante: só está na cidade durante o mercado de Natal (VISITANTES em relogio.ts)
    npc: 'toni-wehrle', trabalho: 'rathausplatz', folga: { lugar: 'rathausplatz', faz: 'arrumando a banca fechada (ele dorme numa pensão ali perto)' },
    blocos: [
      { dias: SEG_SAB, de: '10:00', ate: '20:30', lugar: 'rathausplatz', faz: 'entalhando na banca do mercado de Natal', evento: 'weihnachtsmarkt' },
      { dias: [0], de: '11:30', ate: '19:30', lugar: 'rathausplatz', faz: 'entalhando na banca do mercado de Natal', evento: 'weihnachtsmarkt' },
    ],
  },
  // Moradores existentes em SAINT_CLAIRE, com rotinas de ficção (DC-20).
  {
    npc: 'nadia', trabalho: 'fr-archives', folga: { lugar: 'fr-archives', faz: 'nos fundos do arquivo de Saint-Claire, organizando fotos (a caixa de consultas fica na entrada)' },
    blocos: [
      { dias: SEG_SAB, de: '09:00', ate: '12:00', lugar: 'fr-archives', faz: 'atendendo no arquivo de Saint-Claire' },
      { dias: SEG_SAB, de: '12:00', ate: '13:00', lugar: 'fr-cafe', faz: 'almoçando no Café des Tilleuls em Saint-Claire' },
      { dias: UTEIS, de: '13:00', ate: '17:00', lugar: 'fr-archives', faz: 'classificando fotografias no arquivo de Saint-Claire' },
    ],
  },
  {
    npc: 'ines', trabalho: 'fr-bibliotheque', folga: { lugar: 'fr-bibliotheque', faz: 'organizando as devoluções na biblioteca de Saint-Claire (há uma mesa de consulta na entrada)' },
    blocos: [
      { dias: [2, 3, 4, 5, 6], de: '10:00', ate: '18:00', lugar: 'fr-bibliotheque', faz: 'na biblioteca de Saint-Claire, recomendando livros' },
      { dias: [1], de: '10:00', ate: '11:00', lugar: 'fr-place', faz: 'trocando livros no quiosque da praça de Saint-Claire' },
    ],
  },
  {
    npc: 'lucie', trabalho: 'fr-boulangerie', folga: { lugar: 'fr-boulangerie', faz: 'nos fundos da padaria de Saint-Claire, descansando (a caixa de recados fica no balcão)' },
    blocos: [
      { dias: SEG_SAB, de: '05:00', ate: '12:30', lugar: 'fr-boulangerie', faz: 'tirando pão do forno e atendendo na padaria de Saint-Claire' },
      { dias: SEG_SAB, de: '15:30', ate: '18:30', lugar: 'fr-boulangerie', faz: 'no balcão da padaria de Saint-Claire' },
      { dias: [0], de: '10:00', ate: '11:30', lugar: 'fr-cafe', faz: 'tomando um café na praça de Saint-Claire' },
    ],
  },
]

export const rotinaDe = (npc: string) => ROTINAS.find(r => r.npc === npc)

const min = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m }
const vale = (b: Bloco, d: Date) => {
  const t = d.getHours() * 60 + d.getMinutes(), de = min(b.de), ate = min(b.ate)
  // Bloco noturno pertence ao dia em que começou, inclusive depois de 00:00.
  // O evento também é verificado naquele dia (ex.: feira de sábado não vira domingo).
  let dia = d
  if (de > ate && t < ate) {
    dia = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)
  } else if (t < de || (de <= ate && t >= ate)) return false
  if (!b.dias.includes(dia.getDay())) return false
  if (!b.evento) return true
  // o evento conta pelo dia: a feirante monta a banca às 6h, antes da feira abrir às 7h30
  const ev = eventById(b.evento)
  return !!ev && inWindow(ev, dia)
}

export interface Paradeiro { npc: string; lugar: Lugar; faz: string; ate?: string; trabalhando: boolean }

// Onde a pessoa está agora. Sempre devolve um lugar (DC-20: nunca some do mundo).
// Aceita o id de um âncora ou uma rotina pronta (a moradora procedural de moradores.ts).
export function ondeEsta(pessoa: string | Rotina, d: Date): Paradeiro | null {
  const r = typeof pessoa === 'string' ? rotinaDe(pessoa) : pessoa
  return r ? paradeiro(r, d) : null
}

// O mesmo cálculo para qualquer rotina (os residentes de residentes.ts usam isto).
export function paradeiro(r: Rotina, d: Date): Paradeiro {
  const b = r.blocos.find(x => vale(x, d))
  return b
    ? { npc: r.npc, lugar: LUGARES[b.lugar], faz: b.faz, ate: b.ate, trabalhando: true }
    : { npc: r.npc, lugar: LUGARES[r.folga.lugar], faz: r.folga.faz, trabalhando: false }
}

// A próxima vez (nos próximos 8 dias) em que a pessoa está num lugar: "volte terça às 10h".
export function proximaVez(pessoa: string | Rotina, lugar: string, d: Date): Date | null {
  const r = typeof pessoa === 'string' ? rotinaDe(pessoa) : pessoa
  if (!r) return null
  const base = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  for (let i = 0; i < 8; i++) {
    const dia = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i)
    const cands = r.blocos.filter(b => b.lugar === lugar && b.dias.includes(dia.getDay())).map(b => b.de).sort()
    for (const de of cands) {
      const [h, m] = de.split(':').map(Number)
      const t = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), h, m)
      if (t.getTime() >= d.getTime() && ondeEsta(r, t)?.lugar.id === lugar) return t
    }
  }
  return null
}

// Quem está em cada lugar agora (para o mapa e a aba Cidade).
export function quemEstaEm(d: Date): Record<string, Paradeiro[]> {
  const out: Record<string, Paradeiro[]> = {}
  for (const r of ROTINAS) { const p = ondeEsta(r.npc, d)!; (out[p.lugar.id] ||= []).push(p) }
  return out
}

export const DIAS_PT = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export function quandoPt(t: Date, agora: Date): string {
  const hh = `${t.getHours()}h${t.getMinutes() ? String(t.getMinutes()).padStart(2, '0') : ''}`
  if (iso(t) === iso(agora)) return `hoje às ${hh}`
  const amanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1)
  if (iso(t) === iso(amanha)) return `amanhã às ${hh}`
  return `${DIAS_PT[t.getDay()]} às ${hh}`
}
