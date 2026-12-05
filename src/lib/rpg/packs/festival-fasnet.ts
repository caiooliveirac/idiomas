// Festival jogável (frente "calendário, festivais e cidade viva", DC-15): a Fasnet nas Beizen.
// Costume alemânico real: na Fasnet, os Narren mascarados vão de bar em bar e "recitam" (Aufsagen) o que
// sabem dos vizinhos, em tom de brincadeira; em Villingen isso se chama Strählen. Aqui, três Narren de
// Larve (máscara de madeira) provocam você, e cada um deixa escapar um hábito. Quem conhece a rotina da
// cidade (aba Cidade: a feirante acorda às 4h30, o antiquário fecha às segundas, a vizinha passeia com a
// Luna às 7h) descobre quem está atrás da máscara. Acertar faz o Narr "lupfen" a Larve e dar um Orden.
// O acerto só conta quando o Orden é aceito: voltar ao ponto seguro antes disso deixa reconhecer de novo.
// Com três, a guilda convida para o desfile de segunda. Errar não custa nada: dá para ouvir de novo.
// Fora da Fasnet, a mesma cena acontece no ensaio da Zunftstube (o validador exige rota sem evento);
// em reprise ou na data, é a noite de verdade na Weinstube am Bächle.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { StoryPack } from '../stories'

export const FASNET_ID = 'festival-fasnet'

export const FASNET_ITEMS: ItemDef[] = [
  { id: 'festival-orden', kind: 'lembranca', nome: 'Narrenorden', glosa: 'medalha de Fasnet que um Narr dá a quem descobre quem ele é', origem: 'weinstube', usos: [FASNET_ID], raridade: 'comum' },
  { id: 'festival-plakette', kind: 'lembranca', nome: 'Fasnetplakette', glosa: 'plaqueta da guilda: você desfilou na Fasnetmendig', origem: 'zunft', usos: [], raridade: 'incomum', unico: true },
  { id: 'festival-kuechli', kind: 'lembranca', nome: 'Fasnetsküchli (Rezept)', glosa: 'receita das Fasnetsküchli, rabiscada num guardanapo à meia-noite', origem: 'weinstube', usos: [], raridade: 'comum', unico: true },
]

export const FASNET_FATOS: Record<string, string> = {
  'festival-larve1': 'descobrir o primeiro Narr', 'festival-larve2': 'descobrir o segundo Narr', 'festival-larve3': 'descobrir o terceiro Narr',
}

export const FASNET_MEMORIA: Record<string, Record<string, { de: string; pt: string }>> = {
  'frau-yilmaz': { 'festival-larve': { de: 'Narri! Dass du mich hinter der Larve erkannt hast … Der Wecker hat mich verraten, oder?', pt: '"Narri!" Que você me reconheceu atrás da máscara… Foi o despertador que me entregou, né?' } },
  'herr-brandt': { 'festival-larve': { de: 'An der Fasnet erkennt mich sonst keiner. Sie haben ein gutes Auge – das braucht man in meinem Beruf.', pt: 'Na Fasnet ninguém me reconhece. Você tem bom olho, e isso faz falta na minha profissão.' } },
  'frau-keller': { 'festival-larve': { de: 'Luna hat mich verraten, die Gute. Nächstes Jahr binde ich sie weiter weg an!', pt: 'A Luna me entregou, a boazinha. Ano que vem eu amarro ela mais longe!' } },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}

export function fasnetQuest(): QuestDef {
  const R = 'de-altstadt'
  const narr = (n: 1 | 2 | 3, npc: string, texto: string) => comAjuda({
    id: `festival-narr${n}`, acao: 'ouvir' as const, texto, para: `lupfen${n}`,
    sem: [`festival-larve${n}`], treina: ['investigacao'], lembra: { npc, fato: 'festival-larve' },
    desafio: desafio('ouvir', 'descobrir quem está atrás da máscara pelo hábito que escapa'),
  }, `${texto}, com legenda`)
  return {
    id: FASNET_ID, version: 1, titulo: 'Narri – Narro na Beize', casa: R, inicio: 'gasse', fins: ['fim'],
    nos: [
      {
        id: 'gasse', regiao: R, lugar: 'Gerberau', objetivo: 'Ouve-se Guggenmusik de longe. Ir atrás do barulho.',
        ajuda: H('A Fasnet é a festa das guildas de máscara.', 'Na data (ou em reprise) a noite é na Weinstube am Bächle; no resto do ano, a guilda ensaia na Zunftstube.', 'Qualquer porta serve: a cena é a mesma.', '"Beize" = bar, em alemânico.', 'Entre na Weinstube ou na Zunftstube.'),
        saidas: [
          { id: 'festival-beize', acao: 'examinar', texto: 'Entrar na Weinstube am Bächle, lotada de Narren', evento: 'fasnet', para: 'beize' },
          { id: 'festival-zunftstube', acao: 'examinar', texto: 'Entrar na Zunftstube, onde a guilda ensaia o Aufsagen o ano todo', para: 'beize' },
        ],
      },
      {
        id: 'beize', regiao: R, lugar: 'Weinstube am Bächle (ou Zunftstube)', checkpoint: true,
        objetivo: 'Três Narren de Larve provocam você. Cada um deixa escapar um hábito: quem está atrás de cada máscara?',
        ajuda: H('Os Narren falam de si sem querer: hora de acordar, dia de folga, um cachorro lá fora.', 'A aba Cidade mostra a rotina de cada um.', 'Feira = acorda cedo; antiquário = fecha segunda; Luna = Frau Keller.', '"Wecker" = despertador; "zu" = fechado; "bellt" = late.', 'Ouça com legenda e ligue o hábito à pessoa.'),
        saidas: [
          ...narr(1, 'frau-yilmaz', 'Ouvir o Narr de Larve sorridente'),
          ...narr(2, 'herr-brandt', 'Ouvir o Narr de Larve de nariz comprido'),
          ...narr(3, 'frau-keller', 'Ouvir o Narr de Larve de bochechas vermelhas'),
          ...comAjuda({ id: 'festival-narro', acao: 'perguntar' as const, texto: 'Responder ao grito do Zunftmeister', flags: ['festival-larve1', 'festival-larve2', 'festival-larve3'], para: 'umzug', desafio: desafio('falar', 'responder ao grito da Fasnet como em Freiburg') }, 'Responder ao Zunftmeister, com frase-modelo'),
          { id: 'festival-mitternacht', acao: 'examinar', texto: 'Ficar até a meia-noite, quando todo mundo tira a Larve', para: 'fim', op: 'festival-fim', dar: { 'festival-kuechli': 1 } },
        ],
      },
      ...([[1, 'Frau Yilmaz'], [2, 'Herr Brandt'], [3, 'Frau Keller']] as const).map(([n, quem]) => ({
        id: `lupfen${n}`, regiao: R, lugar: 'Weinstube am Bächle (ou Zunftstube)', objetivo: `Acertou: ${quem} levanta a Larve, ri e tira um Orden do bolso.`,
        ajuda: H('Você acertou quem era.', 'O Orden é seu.', 'Pegue e volte à mesa.', '"Orden" = medalha.', 'Aceite o Orden.'),
        saidas: [{ id: `festival-orden${n}`, acao: 'pegar' as const, texto: 'Aceitar o Narrenorden e voltar à mesa', para: 'beize', op: `festival-orden-${n}`, dar: { 'festival-orden': 1 }, marca: [`festival-larve${n}`] }],
      })),
      {
        id: 'umzug', regiao: R, lugar: 'Altstadt, Fasnetmendig', checkpoint: true, objetivo: 'A guilda chamou você para o desfile de segunda. Ir?',
        ajuda: H('Desfilar é opcional.', 'Dá para ir com a guilda ou só assistir.', 'Quem desfila ganha a plaqueta da guilda.', '"mitlaufen" = desfilar junto.', 'Escolha.'),
        saidas: [
          { id: 'festival-mitlaufen', acao: 'examinar', texto: 'Desfilar com a guilda pela Altstadt', para: 'fim', op: 'festival-fim', dar: { 'festival-plakette': 1 } },
          { id: 'festival-zuschauen', acao: 'examinar', texto: 'Assistir da calçada, com um Fasnetsküchli na mão', para: 'fim', op: 'festival-fim', dar: { 'festival-kuechli': 1 } },
        ],
      },
      { id: 'fim', regiao: R, lugar: 'Altstadt', objetivo: 'A Fasnet acabou. Na quarta de cinzas, a cidade volta ao normal; os Narren lembram de você.', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x
const NOMES = { y: 'A Frau Yilmaz, a feirante', b: 'O Herr Brandt, o antiquário', k: 'A Frau Keller, a vizinha', s: 'A Frau Sommer, a relojoeira' }

export const FASNET_LINES: PilotLine[] = [
  {
    id: 'festival-narr1', lingua: 'de', modalidade: 'ouvir', cena: 'Narr de máscara sorridente, voz abafada pela madeira, rindo',
    nivel: {
      A0: V({ fala: 'Narri! Ich gehe früh nach Hause. Um halb fünf klingelt mein Wecker. Morgens verkaufe ich Äpfel!', glosa: '"Narri!" Vou para casa cedo. Às quatro e meia toca o meu despertador. De manhã eu vendo maçãs!', ensina: ['de.A1.fasnet', 'de.A1.quando'], pergunta: 'Quem está atrás da máscara?',
        opcoes: [NOMES.y, NOMES.b, NOMES.s], certa: 0,
        porque: ['Isso: acorda às 4h30 e vende maçãs de manhã ("Morgens verkaufe ich Äpfel"): é a feirante.', 'O antiquário não acorda às 4h30 nem vende maçãs.', 'A relojoeira conserta relógios; quem vende maçãs na feira é a Frau Yilmaz.'] }),
      B1: V({ fala: 'Narri! Na, kennst du mich nicht? Aber jetzt muss ich los: Um halb fünf klingelt mein Wecker, und die Äpfel stellen sich nicht von allein auf den Stand.', glosa: '"Narri!" E aí, não me reconhece? Mas agora tenho que ir: às quatro e meia toca meu despertador, e as maçãs não se arrumam sozinhas na banca.', ensina: ['de.A1.fasnet'], pergunta: 'Quem está atrás da máscara?',
        opcoes: [NOMES.y, NOMES.b, NOMES.k], certa: 0,
        porque: ['Isso: despertador às 4h30 e maçãs na banca ("Stand"): a feirante.', 'O antiquário abre às 10h e não tem banca de maçãs.', 'A Frau Keller passeia com a Luna; banca de maçãs é da Frau Yilmaz.'] }),
    },
  },
  {
    id: 'festival-narr2', lingua: 'de', modalidade: 'ouvir', cena: 'Narr de nariz comprido, mexendo num relógio de bolso imaginário',
    nivel: {
      A0: V({ fala: 'Narro! Am Montag ist mein Laden zu. Dann suche ich alte Sachen auf dem Markt. Ich liebe alte Sachen!', glosa: '"Narro!" Na segunda minha loja fica fechada. Aí eu procuro coisas velhas na feira. Eu adoro coisas velhas!', ensina: ['de.A1.fasnet'], pergunta: 'Quem está atrás da máscara?',
        opcoes: [NOMES.b, NOMES.y, NOMES.k], certa: 0,
        porque: ['Isso: loja fechada na segunda e paixão por coisas velhas: o antiquário.', 'A feirante trabalha na feira; não fecha loja na segunda.', 'A Frau Keller não tem loja.'] }),
      B1: V({ fala: 'Narro! Montags ist bei mir zu, da wühle ich in den Kisten auf dem Markt. Bei mir riecht alles nach Papier und Staub. Nur meine Larve ist neu, die habe ich nicht im Laden gefunden!', glosa: '"Narro!" Às segundas a minha loja fecha, aí eu remexo nas caixas da feira. Lá em casa tudo cheira a papel e poeira. Só a minha Larve é nova: essa eu não achei na loja!', ensina: ['de.A1.fasnet'], pergunta: 'Quem está atrás da máscara?',
        opcoes: [NOMES.b, NOMES.s, NOMES.y], certa: 0,
        porque: ['Isso: fecha às segundas, caixas, papel e poeira: o antiquário.', 'A oficina da relojoeira abre de segunda a sexta.', 'A feirante vende frutas; não tem loja com papel e poeira.'] }),
    },
  },
  {
    id: 'festival-narr3', lingua: 'de', modalidade: 'ouvir', cena: 'Narr de bochechas vermelhas; lá fora, um latido conhecido',
    nivel: {
      A0: V({ fala: 'Narri! Hörst du? Draußen bellt ein Hund. Das ist meiner! Jeden Abend gehen wir in den Stadtgarten.', glosa: '"Narri!" Está ouvindo? Lá fora um cachorro late. É o meu! Toda noite a gente vai ao Stadtgarten.', ensina: ['de.A1.fasnet', 'de.A1.quando'], pergunta: 'Quem está atrás da máscara?',
        opcoes: [NOMES.k, NOMES.s, NOMES.b], certa: 0,
        porque: ['Isso: o cachorro lá fora e o passeio no Stadtgarten toda noite: a dona da Luna.', 'A Frau Sommer tem uma gata, não um cachorro.', 'O Herr Brandt não tem cachorro.'] }),
      B1: V({ fala: 'Narri! Hörst du das Bellen draußen? Die wartet auf mich, die Gute. Jeden Morgen um sieben geht es in den Stadtgarten, Fasnet hin oder her.', glosa: '"Narri!" Está ouvindo o latido lá fora? Ela está me esperando, a boazinha. Toda manhã às sete a gente vai ao Stadtgarten, com Fasnet ou sem.', ensina: ['de.A1.fasnet', 'de.A1.quando'], pergunta: 'Quem está atrás da máscara?',
        opcoes: [NOMES.k, NOMES.y, NOMES.s], certa: 0,
        porque: ['Isso: a cachorra que espera lá fora e o passeio às 7h no Stadtgarten: a Frau Keller.', 'A feirante às 7h já está na banca, não no Stadtgarten.', 'A Frau Sommer tem uma gata, e gata não late.'] }),
    },
  },
  {
    id: 'festival-narro', lingua: 'de', modalidade: 'falar', cena: 'o Zunftmeister sobe num banco, a Beize inteira em silêncio',
    nivel: {
      A0: V({ fala: 'Der Zunftmeister ruft: „Narri!“ Alle schauen dich an.', glosa: 'O mestre da guilda grita: "Narri!" Todo mundo olha para você.', ensina: ['de.A1.fasnet'], pergunta: 'Responda como em Freiburg.',
        opcoes: ['Narro!', 'Helau!', 'Alaaf!'], certa: 0,
        porque: ['Isso: na Fasnet alemânica, ao "Narri!" se responde "Narro!".', '"Helau" é grito do Karneval de outras regiões, como Mainz e Düsseldorf.', '"Alaaf" é o grito do Karneval de Colônia.'],
        opcoesGlosa: ['"Narro!" (a resposta da Fasnet alemânica)', '"Helau!" (grito de Mainz e Düsseldorf)', '"Alaaf!" (grito de Colônia)'] }),
      B1: V({ fala: 'Der Zunftmeister: „Wer drei Larven erkannt hat, darf am Fasnetmendig mit uns laufen. Narri!“', glosa: 'O mestre da guilda: "Quem reconheceu três Larven pode desfilar com a gente na segunda de Fasnet. Narri!"', ensina: ['de.A1.fasnet'], pergunta: 'Responda ao grito e aceite o convite.',
        opcoes: ['Narro! Ich laufe gern mit.', 'Helau! Ich laufe gern mit.', 'Alaaf! Ich laufe gern mit.'], certa: 0,
        porque: ['Isso: "Narro!" e "gern" aceita com gosto.', '"Helau" é de Mainz e Düsseldorf: aqui soa como turista.', '"Alaaf" é de Colônia; em Freiburg a resposta é "Narro!".'],
        opcoesGlosa: ['"Narro!" Desfilo com prazer.', '"Helau!" Desfilo com prazer.', '"Alaaf!" Desfilo com prazer.'] }),
    },
  },
]

export const fasnetLineFor = (edgeId: string): PilotLine | undefined => FASNET_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

export const FESTIVAL_FASNET: StoryPack = {
  id: 'festival-fasnet', items: FASNET_ITEMS, npcs: {},
  diario: [{ id: FASNET_ID, nome: 'Fasnet: Narri – Narro' }],
  fatos: FASNET_FATOS, memoria: FASNET_MEMORIA,
  story: id => id === FASNET_ID ? { id, def: fasnetQuest(), lineFor: fasnetLineFor, fim: 'Os Narren tiraram a Larve e agora lembram que você os reconheceu (aba Pessoas). Os Orden e a plaqueta ficam na Casa.' } : null,
}
