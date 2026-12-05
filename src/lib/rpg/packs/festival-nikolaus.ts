// Festival jogável (frente "calendário, festivais e cidade viva"): Nikolaus, 5 e 6 de dezembro.
// Costume real do sul da Alemanha: na noite de 5/12 as crianças deixam a bota limpa na porta e o
// Nikolaus enche de tangerina, nozes e chocolate; no dia 6 ele aparece e quem recita um verso ganha doce.
// Em Baden o boneco de massa doce do dia é o "Dambedei". Em Freiburg o Nikolaus visita o mercado de
// Natal no Rathausplatz (FWTM, calendar.ts). O verso "Lieber, guter Nikolaus" é tradicional (domínio público).
// A história: o Jonas Hoffmann, padeiro, assa de madrugada e pede que você encha a bota da Mia.
// Quem lê o bilhete dela descobre o que ela quer (astronomia, ver familia-hoffmann.ts) e capricha.
// No dia 6 a Mia esqueceu o verso. Com ou sem a visita do Nikolaus, a noite termina com o Dambedei.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { StoryPack } from '../stories'

export const NIKOLAUS_ID = 'festival-nikolaus'

export const NIKOLAUS_ITEMS: ItemDef[] = [
  { id: 'festival-nikolaustuete', kind: 'objeto', nome: 'Nikolaustüte', glosa: 'saquinho com tangerina, nozes e um Nikolaus de chocolate, para a bota da Mia', origem: 'jonas-hoffmann', usos: [NIKOLAUS_ID], raridade: 'comum', protegido: true, unico: true },
  { id: 'festival-dambedei', kind: 'lembranca', nome: 'ein Dambedei', glosa: 'boneco de massa doce com olhos de passas, o pão do Nikolaus em Baden', origem: 'jonas-hoffmann', usos: [], raridade: 'comum', unico: true },
]

export const NIKOLAUS_FATOS: Record<string, string> = {
  'festival-nik-auftrag': 'saber o que o Jonas pediu',
  'festival-nik-wunsch': 'descobrir o que a Mia deseja',
}

export const NIKOLAUS_MEMORIA: Record<string, Record<string, { de: string; pt: string }>> = {
  'mia-hoffmann': {
    'festival-nik-sternkarte': { de: 'Der Nikolaus hat mir eine Sternkarte in den Stiefel gelegt! Mit dem Großen Wagen! Woher wusste er das?', pt: 'O Nikolaus pôs um mapa de estrelas na minha bota! Com a Ursa Maior! Como ele sabia?' },
    'festival-nik-vers': { de: 'Ich habe dem echten Nikolaus mein Gedicht aufgesagt. Ganz ohne Fehler! Na ja, fast.', pt: 'Eu recitei meu verso para o Nikolaus de verdade. Sem nenhum erro! Bom, quase.' },
  },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}

export function nikolausQuest(): QuestDef {
  const R = 'de-altstadt'
  const tuete = { op: 'festival-nik-tuete', dar: { 'festival-nikolaustuete': 1 }, marca: ['festival-nik-auftrag'] }
  const stiefel = { para: 'vers', op: 'festival-nik-stiefel', tomar: { 'festival-nikolaustuete': 1 } }
  const ende = { para: 'fim', op: 'festival-nik-ende', dar: { 'festival-dambedei': 1 } }
  return {
    id: NIKOLAUS_ID, version: 1, titulo: 'A bota da Mia', casa: R, inicio: 'auftrag', fins: ['fim'],
    nos: [
      {
        id: 'auftrag', regiao: R, lugar: 'escada do prédio, noite de 5 de dezembro', objetivo: 'O Jonas, padeiro do 3º andar, tem um pedido para esta noite. Descobrir qual.',
        ajuda: H('É noite de Nikolaus: as crianças deixam a bota na porta.', 'O Jonas explica, ou deixou um bilhete na sua porta.', 'Ele trabalha de madrugada e não vai estar em casa.', '"Stiefel" = bota; "vor der Tür" = na frente da porta.', 'Ele pede que você encha a bota da Mia com o saquinho, antes das seis.'),
        saidas: [
          ...comAjuda({ id: 'festival-nik-jonas', acao: 'ouvir' as const, texto: 'Ouvir o Jonas na escada, com farinha no avental', npc: 'jonas-hoffmann', para: 'fuellen', ...tuete, desafio: desafio('ouvir', 'entender o pedido: o quê, onde e até quando') }, 'Ouvir o Jonas, com legenda'),
          ...comAjuda({ id: 'festival-nik-zettel', acao: 'ler' as const, texto: 'Ler o bilhete preso na sua porta, com um saquinho pendurado', para: 'fuellen', ...tuete, desafio: desafio('ler', 'entender o pedido: o quê, onde e até quando') }, 'Ler o bilhete com glosas'),
        ],
      },
      {
        id: 'fuellen', regiao: R, lugar: 'porta dos Hoffmann, de madrugada', checkpoint: true,
        objetivo: 'A bota da Mia está na porta. Dentro dela, um papel dobrado. Encher a bota sem acordar ninguém.',
        ajuda: H('Encher a bota já basta.', 'O papel dentro da bota é a lista de desejos da Mia.', 'A Mia gosta de estrelas.', '"Ich wünsche mir" = eu desejo; "Sterne" = estrelas.', 'Leia o bilhete e, se quiser, desenhe um mapa de estrelas para pôr junto.'),
        saidas: [
          ...comAjuda({ id: 'festival-nik-wunsch', acao: 'ler' as const, texto: 'Desdobrar o papel da Mia à luz do celular', para: 'fuellen', marca: ['festival-nik-wunsch'], sem: ['festival-nik-wunsch'], treina: ['investigacao'], desafio: desafio('ler', 'descobrir o que a Mia deseja') }, 'Ler o papel com glosas'),
          { id: 'festival-nik-sternkarte', acao: 'combinar', texto: 'Desenhar um mapa do céu de dezembro e pôr na bota junto com o saquinho', flags: ['festival-nik-wunsch'], ...stiefel, treina: ['fabricacao'], marca: ['festival-nik-q-stern'], lembra: { npc: 'mia-hoffmann', fato: 'festival-nik-sternkarte' } },
          { id: 'festival-nik-fuellen', acao: 'entregar', texto: 'Esvaziar o saquinho na bota e voltar de fininho', ...stiefel, marca: ['festival-nik-q-basic'] },
        ],
      },
      {
        id: 'vers', regiao: R, lugar: 'escada do prédio, tarde de 6 de dezembro', checkpoint: true,
        objetivo: 'A Mia vai recitar um verso para o Nikolaus, mas esqueceu o meio. Ajudar a lembrar.',
        ajuda: H('É um verso curto e tradicional, que rima.', 'Ensaie com a Mia ou leia o caderno que ela deixou na escada.', 'Começa com "Lieber, guter Nikolaus".', '"bring den kleinen Kindern was" = traga alguma coisa para as crianças pequenas.', 'O verso: "Lieber, guter Nikolaus, bring den kleinen Kindern was."'),
        saidas: [
          ...comAjuda({ id: 'festival-nik-vers', acao: 'perguntar' as const, texto: 'Ensaiar o verso com a Mia', npc: 'mia-hoffmann', para: 'nikolaus', marca: ['festival-nik-geprobt'], desafio: desafio('falar', 'completar o verso do Nikolaus') }, 'Ensaiar com o verso escrito'),
          ...comAjuda({ id: 'festival-nik-heft', acao: 'ler' as const, texto: 'Ler o caderno da escola que a Mia esqueceu na escada', para: 'nikolaus', marca: ['festival-nik-geprobt'], desafio: desafio('ler', 'achar o verso no caderno') }, 'Ler o caderno com glosas'),
        ],
      },
      {
        id: 'nikolaus', regiao: R, lugar: 'Altstadt, fim de tarde', checkpoint: true,
        objetivo: 'A Mia sabe o verso. Onde ela vai recitar?',
        ajuda: H('Qualquer plateia serve.', 'No dia 6, o Nikolaus visita o mercado de Natal no Rathausplatz no fim da tarde.', 'Se ele não estiver lá, a escada do prédio é um palco ótimo.', '"aufsagen" = recitar.', 'Vá ao Rathausplatz no dia 6, ou faça a apresentação na escada.'),
        saidas: [
          { id: 'festival-nik-rathausplatz', acao: 'viajar', texto: 'Levar a Mia ao Rathausplatz para recitar para o Nikolaus', evento: 'nikolaus', ...ende, lembra: { npc: 'mia-hoffmann', fato: 'festival-nik-vers' } },
          { id: 'festival-nik-treppe', acao: 'examinar', texto: 'Juntar os vizinhos na escada: a Mia recita e o Jonas traz Dambedei quentes', ...ende },
        ],
      },
      { id: 'fim', regiao: R, lugar: 'escada do prédio', objetivo: 'Noite de Nikolaus encerrada. A Mia vai contar dessa bota por muito tempo.', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const NIKOLAUS_LINES: PilotLine[] = [
  {
    id: 'festival-nik-jonas', npc: 'jonas-hoffmann', lingua: 'de', modalidade: 'ouvir', cena: 'de avental com farinha, falando baixo para a Mia não ouvir',
    nivel: {
      A0: V({ fala: 'Heute ist Nikolausabend. Mias Stiefel steht vor der Tür. Ich arbeite heute Nacht. Bitte legen Sie die Tüte in den Stiefel, vor sechs Uhr!', glosa: 'Hoje é noite de Nikolaus. A bota da Mia está na frente da porta. Eu trabalho esta noite. Por favor, ponha o saquinho na bota antes das seis!', ensina: ['de.A1.nikolaus'], pergunta: 'O que o Jonas pede?',
        opcoes: ['Pôr o saquinho na bota da Mia antes das seis', 'Levar a Mia para a escola às seis', 'Comprar uma bota nova para a Mia'], certa: 0,
        porque: ['Isso: "die Tüte in den Stiefel, vor sechs Uhr".', 'Ele não fala de escola; "vor sechs Uhr" é o prazo para a bota.', '"Stiefel steht vor der Tür": a bota já está lá.'] }),
      B1: V({ fala: 'Sie wissen ja, heute Nacht kommt der Nikolaus. Mias Stiefel steht schon geputzt vor der Tür, aber ich muss um drei in die Backstube. Könnten Sie die Tüte reinlegen? Am besten, bevor sie um halb sieben aufwacht, sonst ist der Zauber weg.', glosa: 'Você sabe, esta noite vem o Nikolaus. A bota da Mia já está limpinha na frente da porta, mas eu tenho que ir para a padaria às três. Você poderia pôr o saquinho dentro? De preferência antes de ela acordar às seis e meia, senão a magia acaba.', ensina: ['de.A1.nikolaus'], pergunta: 'O que, onde e até quando?',
        opcoes: ['O saquinho na bota da porta, antes das 6h30', 'O saquinho na bota da porta, depois das 6h30', 'O saquinho na padaria, às três'], certa: 0,
        porque: ['Isso: "Stiefel … vor der Tür" e "bevor sie um halb sieben aufwacht".', '"bevor" = antes; depois a magia acaba.', 'Às três é quando ele vai para a padaria ("Backstube").'] }),
    },
  },
  {
    id: 'festival-nik-zettel', lingua: 'de', modalidade: 'ler', cena: 'bilhete com letra apressada e um saquinho vermelho pendurado na maçaneta',
    nivel: {
      A0: V({ fala: 'Hallo! Heute ist Nikolaus. Bitte die Tüte in Mias Stiefel legen (vor der Tür, 3. Stock). Vor 6 Uhr! Danke, Jonas', glosa: 'Oi! Hoje é Nikolaus. Por favor, pôr o saquinho na bota da Mia (na frente da porta, 3º andar). Antes das 6h! Obrigado, Jonas', ensina: ['de.A1.nikolaus'], pergunta: 'O que diz o bilhete?',
        opcoes: ['Pôr o saquinho na bota da Mia, 3º andar, antes das 6h', 'Pôr o saquinho na sua própria bota antes das 6h', 'Devolver o saquinho ao Jonas no 3º andar'], certa: 0,
        porque: ['Isso: "in Mias Stiefel legen", "3. Stock", "Vor 6 Uhr".', 'É a bota da Mia ("Mias Stiefel").', '"legen" = pôr, colocar; não é devolver.'] }),
      B1: V({ fala: 'Liebe Nachbarin, lieber Nachbar, ich stehe um drei in der Backstube und schaffe es nicht. Könnten Sie die Tüte in Mias Stiefel legen? Er steht vor unserer Tür. Bitte vor halb sieben, und leise! Tausend Dank, Jonas', glosa: 'Querida vizinha, querido vizinho, às três eu estou na padaria e não consigo. Você poderia pôr o saquinho na bota da Mia? Ela está na frente da nossa porta. Por favor, antes das seis e meia, e em silêncio! Mil obrigados, Jonas', ensina: ['de.A1.nikolaus'], pergunta: 'O que o Jonas pede?',
        opcoes: ['Pôr o saquinho na bota da Mia antes das 6h30, sem barulho', 'Pôr o saquinho na bota da Mia às três, na padaria', 'Acordar a Mia às 6h30 para ver a bota'], certa: 0,
        porque: ['Isso: "in Mias Stiefel legen", "vor halb sieben" e "leise".', 'Às três é quando ele vai à padaria.', '"leise" = em silêncio; ninguém deve acordar a Mia.'] }),
    },
  },
  {
    id: 'festival-nik-wunsch', lingua: 'de', modalidade: 'ler', cena: 'papel dobrado em quatro, letra de criança e uma estrela desenhada',
    nivel: {
      A0: V({ fala: 'Lieber Nikolaus! Ich wünsche mir Mandarinen und Nüsse. Und ich liebe Sterne. Deine Mia (8)', glosa: 'Querido Nikolaus! Eu quero tangerinas e nozes. E eu amo estrelas. Sua Mia (8)', ensina: ['de.A1.nikolaus'], pergunta: 'O que a Mia deseja?',
        opcoes: ['Tangerinas, nozes, e ela ama estrelas', 'Chocolate e uma boneca', 'Uma bota nova e meias'], certa: 0,
        porque: ['Isso: "Mandarinen und Nüsse" e "ich liebe Sterne".', 'Ela não pede chocolate nem boneca.', 'Ela não fala de bota nova.'] }),
      B1: V({ fala: 'Lieber Nikolaus, ich war dieses Jahr fast immer brav. Ich wünsche mir Mandarinen, Nüsse und, wenn es geht, eine Karte vom Himmel, damit ich den Großen Wagen finde. Papa sagt, das ist zu schwer für dich. Deine Mia', glosa: 'Querido Nikolaus, este ano eu me comportei quase sempre. Eu quero tangerinas, nozes e, se der, um mapa do céu, para eu achar a Ursa Maior. O papai diz que isso é difícil demais para você. Sua Mia', ensina: ['de.A1.nikolaus'], pergunta: 'O que daria mais alegria à Mia?',
        opcoes: ['Um mapa do céu para achar a Ursa Maior', 'Um carrinho de brinquedo', 'Mais nozes do que tangerinas'], certa: 0,
        porque: ['Isso: "eine Karte vom Himmel, damit ich den Großen Wagen finde". "Großer Wagen" = Ursa Maior.', '"Wagen" aqui é a constelação, não um carrinho.', 'Ela pede as duas coisas; o pedido especial é o mapa.'] }),
    },
  },
  {
    id: 'festival-nik-vers', npc: 'mia-hoffmann', lingua: 'de', modalidade: 'falar', cena: 'sentada no degrau, de touca, nervosa',
    nivel: {
      A0: V({ fala: 'Lieber, guter Nikolaus … und dann? Ich weiß es nicht mehr!', glosa: 'Querido, bom Nikolaus… e depois? Não lembro mais!', ensina: ['de.A1.nikolaus'], pergunta: 'Complete o verso para a Mia.',
        opcoes: ['Bring den kleinen Kindern was!', 'Bring den kleinen Kindern Haus!', 'Gib mir sofort Schokolade!'], certa: 0,
        porque: ['Isso: "bring den kleinen Kindern was" = traga alguma coisa para as crianças pequenas.', '"Haus" até rima com "Nikolaus", mas o verso não é esse.', 'Rima nenhuma, e nada educado com o Nikolaus!'],
        opcoesGlosa: ['Traga alguma coisa para as crianças pequenas!', 'Traga casa para as crianças pequenas!', 'Me dá chocolate agora!'] }),
      B1: V({ fala: 'Ich kann den Anfang und das Ende, aber die Mitte ist weg. „Lieber, guter Nikolaus, bring den kleinen Kindern was …“ und dann kommt was mit den Großen.', glosa: 'Eu sei o começo e o fim, mas o meio sumiu. "Querido, bom Nikolaus, traga alguma coisa para as crianças pequenas…" e depois vem algo com os grandes.', ensina: ['de.A1.nikolaus'], pergunta: 'Diga a parte dos grandes.',
        opcoes: ['Die Großen lässt du laufen, die können sich was kaufen.', 'Die Großen lässt du laufen, die müssen alles verkaufen.', 'Die Großen bleiben zu Hause und machen eine Pause.'], certa: 0,
        porque: ['Isso: "deixa os grandes irem, eles podem comprar algo para si". É o verso tradicional.', 'Rima, mas o verso diz "sich was kaufen" (comprar algo para si).', 'Rima também, mas não é o verso que a Mia aprendeu.'],
        opcoesGlosa: ['Os grandes você deixa ir, eles podem comprar algo para si.', 'Os grandes você deixa ir, eles têm que vender tudo.', 'Os grandes ficam em casa e fazem uma pausa.'] }),
    },
  },
  {
    id: 'festival-nik-heft', lingua: 'de', modalidade: 'ler', cena: 'caderno da escola com adesivos de planeta',
    nivel: {
      A0: V({ fala: 'Mein Nikolaus-Gedicht: Lieber, guter Nikolaus, bring den kleinen Kindern was. Die Großen lässt du laufen, die können sich was kaufen.', glosa: 'Meu verso do Nikolaus: Querido, bom Nikolaus, traga alguma coisa para as crianças pequenas. Os grandes você deixa ir, eles podem comprar algo para si.', ensina: ['de.A1.nikolaus'], pergunta: 'O que o verso pede ao Nikolaus?',
        opcoes: ['Que traga algo para as crianças; os grandes compram sozinhos', 'Que traga algo para os grandes; as crianças compram sozinhas', 'Que não traga nada para ninguém'], certa: 0,
        porque: ['Isso: "bring den kleinen Kindern was" e "die Großen … können sich was kaufen".', 'É ao contrário: os pequenos ganham, os grandes compram.', '"bring … was" = traga alguma coisa.'] }),
      B1: V({ fala: 'Hausaufgabe bis 6. Dezember: das Nikolaus-Gedicht auswendig lernen. „Lieber, guter Nikolaus, bring den kleinen Kindern was. Die Großen lässt du laufen, die können sich was kaufen.“ Tipp von Frau Weber: laut üben, am besten vor Publikum!', glosa: 'Lição de casa até 6 de dezembro: decorar o verso do Nikolaus. "Querido, bom Nikolaus, traga alguma coisa para as crianças pequenas. Os grandes você deixa ir, eles podem comprar algo para si." Dica da professora Weber: treinar em voz alta, de preferência para uma plateia!', ensina: ['de.A1.nikolaus'], pergunta: 'O que a professora recomenda?',
        opcoes: ['Treinar em voz alta, de preferência com plateia', 'Ler em silêncio antes de dormir', 'Escrever o verso dez vezes'], certa: 0,
        porque: ['Isso: "laut üben, am besten vor Publikum".', '"laut" = em voz alta, não em silêncio.', 'Ela não fala de escrever; "auswendig lernen" = decorar.'] }),
    },
  },
]

export const nikolausLineFor = (edgeId: string): PilotLine | undefined => NIKOLAUS_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

export const FESTIVAL_NIKOLAUS: StoryPack = {
  id: 'festival-nikolaus', items: NIKOLAUS_ITEMS, npcs: {},
  diario: [{ id: NIKOLAUS_ID, nome: 'A bota da Mia (Nikolaus)' }],
  fatos: NIKOLAUS_FATOS, memoria: NIKOLAUS_MEMORIA,
  story: id => id === NIKOLAUS_ID ? { id, def: nikolausQuest(), lineFor: nikolausLineFor, fim: 'O Dambedei fica na sua Casa. A Mia agora conta para todo mundo da bota.' } : null,
}
