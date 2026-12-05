// Endereço e rotina das pessoas que o jogador conhece (DC-5: "quem jogou Prontera sabe onde achar o ferreiro").
// Agenda determinística por dia da semana e hora, sem LLM: a aba Pessoas mostra onde cada um está agora e onde
// mora. Ainda não fecha passagens de quest (Ctx.ausentes): ninguém fica preso por chegar na hora errada; quando
// a cidade tiver relógio próprio, a mesma tabela pode alimentar a ausência.
// Lugares fictícios em ruas reais da Altstadt de Freiburg. O Münstermarkt funciona de segunda a sábado de manhã.

export interface Slot { dias: number[]; de: number; ate: number; lugar: string; faz: string } // dias: 0 = domingo
export interface Rotina { casa: string; trabalho?: string; slots: Slot[] }

const UTEIS = [1, 2, 3, 4, 5]
const SEG_SAB = [1, 2, 3, 4, 5, 6]
const TODOS = [0, 1, 2, 3, 4, 5, 6]

export const ROTINAS: Record<string, Rotina> = {
  'frau-keller': {
    casa: 'térreo do seu prédio, Gerberau',
    slots: [
      { dias: TODOS, de: 7, ate: 8, lugar: 'Stadtgarten', faz: 'passeando com a Luna' },
      { dias: SEG_SAB, de: 9, ate: 11, lugar: 'Münstermarkt', faz: 'fazendo a feira, devagar por causa do joelho' },
      { dias: TODOS, de: 17, ate: 18, lugar: 'trilha do Schlossberg', faz: 'subindo com a Luna' },
    ],
  },
  'jonas-hoffmann': {
    casa: '3º andar do seu prédio, Gerberau', trabalho: 'banca de Brezel no Münstermarkt',
    slots: [
      { dias: SEG_SAB, de: 6, ate: 13, lugar: 'banca de Brezel no Münstermarkt', faz: 'vendendo Brezel' },
      { dias: UTEIS, de: 13, ate: 14, lugar: 'portão da escola', faz: 'buscando a Mia' },
      { dias: [0], de: 10, ate: 12, lugar: 'Seepark', faz: 'andando de bicicleta com a Mia' },
    ],
  },
  'mia-hoffmann': {
    casa: '3º andar do seu prédio, Gerberau',
    slots: [
      { dias: UTEIS, de: 8, ate: 13, lugar: 'escola', faz: 'na aula' },
      { dias: UTEIS, de: 15, ate: 17, lugar: 'beira do Bächle da Gerberau', faz: 'brincando com barquinhos' },
      { dias: [6], de: 10, ate: 12, lugar: 'banca de Brezel no Münstermarkt', faz: 'ajudando o pai a embrulhar Brezel' },
      { dias: [0], de: 10, ate: 12, lugar: 'Seepark', faz: 'andando de bicicleta com o pai' },
    ],
  },
  'herr-brandt': {
    casa: 'andar de cima do antiquário', trabalho: 'Antiquariat Brandt, Konviktstraße',
    slots: [
      { dias: [2, 3, 4, 5, 6], de: 10, ate: 18, lugar: 'Antiquariat Brandt', faz: 'atrás do balcão, entre caixas' },
    ],
  },
}

// Onde a pessoa está agora: o primeiro horário que bate; fora deles, em casa (de madrugada, dormindo).
export function ondeEsta(npc: string, quando: Date): { lugar: string; faz: string } | null {
  const r = ROTINAS[npc]
  if (!r) return null
  const d = quando.getDay(), h = quando.getHours()
  const s = r.slots.find(x => x.dias.includes(d) && h >= x.de && h < x.ate)
  if (s) return { lugar: s.lugar, faz: s.faz }
  return { lugar: r.casa, faz: h >= 22 || h < 6 ? 'dormindo' : 'em casa' }
}
