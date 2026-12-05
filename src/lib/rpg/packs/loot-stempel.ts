// Frente "coleções, loot e economia", fatia 6: raridade por descoberta. A caixa de envelopes da Frau Wössner.
// As regras ficam em ../economia.ts (grabbelDoDia, grabbeln).
//
// A atividade, antes da língua: por 1 € você tira UM de três envelopes velhos da caixa. Um deles tem carimbo
// especial (Sonderstempel), que colecionador paga caro; os outros dois têm carimbo comum de máquina. Não há
// sorteio: quem lê os carimbos sabe qual pegar; quem não lê leva um envelope comum. Quem tem Avaliação nota de
// cara que um dos comuns é só data e hora. A língua é a ferramenta: ler o carimbo e reconhecer o que é evento.
// O jubileu de 500 anos da universidade (1457–1957) e o Tag der Briefmarke são reais; os carimbos são ficção.
import type { ItemDef } from '../items'
import type { CollectionDef } from '../collections'

export interface Stempel { item: string; texto: string; pt: string; porque: string }
export const SONDERSTEMPEL: Stempel[] = [
  { item: 'loot-stempel-uni', texto: '500 Jahre Universität Freiburg · 1457–1957 · Sonderstempel', pt: '500 anos da Universidade de Freiburg, 1457–1957, carimbo especial',
    porque: 'Isso: "500 Jahre Universität" é um jubileu, um evento, e o carimbo diz "Sonderstempel". Os outros dois só têm cidade, data e hora.' },
  { item: 'loot-stempel-briefmarke', texto: 'Tag der Briefmarke · Freiburg im Breisgau · 26.10.1958', pt: 'Dia do Selo, Freiburg im Breisgau, 26/10/1958',
    porque: 'Isso: "Tag der Briefmarke" (Dia do Selo) é um evento de colecionador. Os outros dois são carimbos comuns, com hora.' },
  { item: 'loot-stempel-weihnacht', texto: 'Weihnachtspostamt Münsterplatz · Freiburg 1958 · Frohe Weihnachten', pt: 'Agência de correio de Natal da Münsterplatz, Freiburg 1958, Feliz Natal',
    porque: 'Isso: uma agência de correio de Natal ("Weihnachtspostamt") só existia na época de Natal, e o carimbo deseja "Frohe Weihnachten".' },
]
// Carimbos comuns de máquina: cidade, data, hora. O porquê explica por que não é especial.
export const COMUNS: { texto: string; porque: string }[] = [
  { texto: 'Freiburg (Breisgau) 1 · 12.3.58 · 18 Uhr', porque: 'Este é comum: só cidade ("Freiburg 1" é a agência), data e "18 Uhr" (18 horas).' },
  { texto: 'Freiburg (Breisgau) 2 · 4.7.57 · 10–11', porque: 'Este é comum: agência 2, data e a faixa de horário (10–11), como em qualquer carta do dia.' },
  { texto: 'Freiburg im Breisgau · 21.1.58 · 7 Uhr', porque: 'Este é comum: cidade, data e "7 Uhr" (7 horas). Nada de evento.' },
  { texto: 'Freiburg (Breisgau) 1 · 30.9.57 · 16 Uhr', porque: 'Este é comum: agência 1, data e hora.' },
]
export const ENVELOPE = 'loot-umschlag'
export const PRECO_GRABBEL = 1

export const STEMPEL_ITEMS: ItemDef[] = [
  ...SONDERSTEMPEL.map((s): ItemDef => ({ id: s.item, kind: 'documento', nome: `Brief mit Sonderstempel`, glosa: `envelope com carimbo especial: ${s.pt}`, origem: 'loot-frau-woessner', usos: ['loot-sonderstempel'], raridade: 'raro' })),
  { id: ENVELOPE, kind: 'documento', nome: 'Alter Briefumschlag', glosa: 'envelope velho com carimbo comum', origem: 'loot-frau-woessner', usos: [], raridade: 'comum' },
  { id: 'loot-stempel-mappe', kind: 'objeto', nome: 'Sammlermappe Sonderstempel', glosa: 'pasta de colecionador com os três carimbos especiais de Freiburg, 1957–1958', origem: 'montagem', usos: ['casa'], raridade: 'raro', unico: true },
]
export const STEMPEL_COL: CollectionDef = {
  id: 'loot-sonderstempel', nome: 'Carimbos especiais de Freiburg (1957–1958)', produto: 'loot-stempel-mappe',
  desbloqueia: ['o Herr Faller passa a te chamar de colega'],
  pecas: SONDERSTEMPEL.map(s => ({ item: s.item, pista: `caixa de envelopes da Frau Wössner (1 €, muda todo dia): ler os carimbos e tirar o certo` })),
}
export const STEMPEL_VENDA: Record<string, number> = {
  [ENVELOPE]: 1, 'loot-stempel-mappe': 24, ...Object.fromEntries(SONDERSTEMPEL.map(s => [s.item, 5])),
}
