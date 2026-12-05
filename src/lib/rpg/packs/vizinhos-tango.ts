// Frente "vínculos, família e vizinhos" (DC-14: "companheiro ou companheira"; "relacionamentos devem ser
// opcionais, respeitar escolhas e limites"; "não criar sistemas manipulativos"). Romance opcional que nasce
// de uma amizade: Valentina Ferreyra, de Buenos Aires, dá aula de tango num estúdio da Wiehre. Três capítulos:
//   1. A aula experimental: ler o cartaz, seguir os passos, pisar no pé dela (e pedir desculpa, ou rir junto).
//   2. A milonga de sábado: conversar, perguntar como ela chegou ao tango, ouvir a história dela.
//   3. Um passeio no Schlossberg: dizer que gosta dela e convidar para jantar, dizer que é bom serem amigos,
//      ou só aproveitar a vista. Ela responde ao que você disser; nenhuma escolha tira nada do jogo.
// Nada aqui pune ausência, cobra presença ou mede "afeto". A memória dela guarda o que vocês viveram.
// Valentina e o estúdio são ficção; Wiehre, Schlossberg e Dreisam são reais.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { BondDef, Greeting } from '../bonds'
import type { PilotLine } from '../pilotLines'
import type { Fala, Npc, StoryPack } from '../stories'

export const TANGO_NPCS: Record<string, Npc> = {
  'rom-valentina': { nome: 'Valentina Ferreyra', papel: 'professora de tango de Buenos Aires, estúdio na Wiehre', lingua: 'de' },
}

export const TANGO_ITEMS: ItemDef[] = [
  { id: 'rom-flyer', kind: 'lembranca', nome: 'Flyer: Tango-Schnupperkurs', glosa: 'o cartaz da aula experimental, com um recado dela no verso: "Bis Samstag!"', origem: 'rom-valentina', usos: [], raridade: 'comum', unico: true },
  { id: 'rom-foto-schlossberg', kind: 'lembranca', nome: 'Foto: Sonnenuntergang am Schlossberg', glosa: 'pôr do sol no Schlossberg, vocês dois de costas para a câmera', origem: 'rom-valentina', usos: [], raridade: 'incomum', unico: true },
]

export const TANGO_BOND: BondDef = {
  id: 'rom-valentina',
  npc: 'rom-valentina',
  nome: 'Valentina, do tango',
  tipo: 'romance',
  lingua: 'de',
  gosta: ['tango', 'música ao vivo', 'caminhar no fim da tarde', 'empanadas que lembram Buenos Aires'],
  limites: ['nada avança se você não pedir', 'ela pode responder que precisa de tempo, e isso é respeitado', 'dizer não ou ficar só na amizade não muda nada no resto do jogo'],
  conhecidos: ['nico-brugger'],
  capitulos: [
    { id: 'kurs', quest: 'rom-kurs', titulo: 'Uma aula experimental de tango', convite: 'No poste da sua rua, um cartaz: "Tango-Schnupperkurs, donnerstags, ohne Partner".', iniciativa: 'npc' },
    { id: 'milonga', quest: 'rom-milonga', titulo: 'A milonga de sábado', convite: 'A Valentina: "Am Samstag ist Milonga im Studio. Kommst du? Ganz locker."', requer: ['kurs'], depoisDe: 1, iniciativa: 'npc' },
    { id: 'spaziergang', quest: 'rom-spaziergang', titulo: 'Um passeio no Schlossberg', convite: 'A Valentina: "Hast du Lust, morgen den Sonnenuntergang am Schlossberg anzuschauen?"', requer: ['milonga'], depoisDe: 1, iniciativa: 'npc' },
  ],
}

export const TANGO_GREETINGS: Record<Greeting, Fala> = {
  primeira: { de: 'Hallo! Bist du zum ersten Mal hier? Keine Sorge, alle fangen so an.', pt: 'Oi! É a sua primeira vez aqui? Não se preocupe, todo mundo começa assim.' },
  reencontro: { de: 'Da bist du ja! Ich habe gerade an dich gedacht.', pt: 'Olha você aí! Eu estava pensando em você agora mesmo.' },
  'depois-recusa': { de: 'Kein Problem, ein andermal.', pt: 'Sem problema, fica para outra vez.' },
  'depois-capitulo': { de: 'Das war schön. Danke dir.', pt: 'Foi bom. Obrigada.' },
  rotina: { de: 'Heute Abend unterrichte ich, aber morgen habe ich frei.', pt: 'Hoje à noite eu dou aula, mas amanhã estou de folga.' },
}

export const TANGO_MEMORIA: Record<string, Record<string, Fala>> = {
  'rom-valentina': {
    'rom-fuss': { de: 'Mein Fuß hat dir verziehen. Er sagt, du tanzt schon viel besser.', pt: 'O meu pé te perdoou. Ele diz que você já dança bem melhor.' },
    'rom-gelacht': { de: 'Ich muss immer noch lachen, wenn ich an deinen ersten Schritt denke.', pt: 'Eu ainda rio quando lembro do seu primeiro passo.' },
    'rom-erzaehlt': { de: 'Du hast mich nach Buenos Aires gefragt. Das fragt hier fast niemand.', pt: 'Você me perguntou de Buenos Aires. Quase ninguém aqui pergunta isso.' },
    'rom-getanzt': { de: 'Die anderen haben gefragt, wer der Neue bei der Milonga war.', pt: 'O pessoal perguntou quem era a pessoa nova na milonga.' },
    'rom-date': { de: 'Ich freue mich auf Freitag. Ich kenne ein kleines argentinisches Restaurant in der Wiehre.', pt: 'Estou ansiosa por sexta. Conheço um restaurantezinho argentino na Wiehre.' },
    'rom-freunde': { de: 'Ich bin froh, dass wir Freunde sind. Kommst du Donnerstag wieder zum Kurs?', pt: 'Fico feliz que somos amigos. Você volta ao curso na quinta?' },
    'rom-aussicht': { de: 'Der Abend am Schlossberg war schön. Einfach so, ohne viele Worte.', pt: 'A noite no Schlossberg foi bonita. Assim, sem muitas palavras.' },
  },
  'nico-brugger': {
    'soube:rom-valentina:spaziergang': { de: 'Ich habe dich mit der Tango-Lehrerin am Schlossberg gesehen. Erzähl!', pt: 'Te vi com a professora de tango no Schlossberg. Conta!' },
  },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const de = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const lembra = (fato: string) => ({ npc: 'rom-valentina', fato })
const R = 'de-altstadt'

export function tangoQuests(): QuestDef[] {
  return [
    {
      id: 'rom-kurs', version: 1, titulo: 'Uma aula experimental de tango', casa: R, inicio: 'plakat', fins: ['fim'],
      nos: [
        {
          id: 'plakat', regiao: R, lugar: 'poste da sua rua', objetivo: 'Um cartaz de aula de tango. Descobrir quando é e se precisa levar alguém.',
          ajuda: H('O cartaz diz o dia, a hora e as condições.', 'Está colado no poste da esquina.', 'Procure o dia da semana e "ohne".', '"donnerstags" = às quintas; "ohne Partner" = sem par; "abends" = à noite.', 'Leia com glosas, ou só arranque a tirinha com o endereço.'),
          saidas: [
            ...comAjuda({ id: 'rom-flyer', acao: 'ler' as const, texto: 'Ler o cartaz', para: 'studio', op: 'rom-flyer', dar: { 'rom-flyer': 1 }, desafio: de('ler', 'entender quando é e o que precisa') }, 'Ler o cartaz com glosas'),
            { id: 'abreissen', acao: 'pegar', texto: 'Arrancar a tirinha com o endereço e ir na quinta', para: 'studio', op: 'rom-flyer', dar: { 'rom-flyer': 1 } },
          ],
        },
        {
          id: 'studio', regiao: R, lugar: 'estúdio de tango na Wiehre, quinta, 19h', checkpoint: true, objetivo: 'A professora ensina o primeiro passo. Seguir as instruções.',
          ajuda: H('Ela conta os passos devagar.', 'Ela está no centro da sala, de frente para você.', 'Ouça a direção de cada passo.', '"nach vorne" = para frente; "zur Seite" = para o lado; "langsam" = devagar.', 'Ouça com legenda, ou só imite os outros alunos.'),
          saidas: [
            ...comAjuda({ id: 'rom-schritte', acao: 'ouvir' as const, texto: 'Ouvir a Valentina e seguir os passos', npc: 'rom-valentina', para: 'tanzen', desafio: de('ouvir', 'seguir instruções de movimento') }, 'Ouvir a Valentina, com legenda'),
            { id: 'nachmachen', acao: 'examinar', texto: 'Imitar o casal do lado', para: 'tanzen' },
          ],
        },
        {
          id: 'tanzen', regiao: R, lugar: 'estúdio de tango na Wiehre', checkpoint: true, objetivo: 'Na primeira volta com a professora, você pisa no pé dela.',
          ajuda: H('Acontece com todo mundo.', 'Ela está rindo, com o pé levantado.', 'Peça desculpa, ou ria junto.', '"Tut mir leid" = desculpa; "Das nächste Mal" = da próxima vez.', 'Escolha a frase com frase-modelo, ou só ria junto.'),
          saidas: [
            ...comAjuda({ id: 'rom-entschuldigung', acao: 'perguntar' as const, texto: 'Pedir desculpa', npc: 'rom-valentina', para: 'fim', lembra: lembra('rom-fuss'), desafio: de('falar', 'pedir desculpa com leveza') }, 'Pedir desculpa, com frase-modelo'),
            { id: 'lachen', acao: 'examinar', texto: 'Rir junto e tentar de novo', npc: 'rom-valentina', para: 'fim', lembra: lembra('rom-gelacht') },
            { id: 'weiter', acao: 'examinar', texto: 'Ficar vermelho e continuar dançando', para: 'fim' },
          ],
        },
        { id: 'fim', regiao: R, lugar: 'estúdio de tango na Wiehre', objetivo: 'Fim da aula. A Valentina: "Am Samstag ist Milonga. Ganz locker, komm einfach vorbei."', saidas: [] },
      ],
    },
    {
      id: 'rom-milonga', version: 1, titulo: 'A milonga de sábado', casa: R, inicio: 'ankommen', fins: ['fim'],
      nos: [
        {
          id: 'ankommen', regiao: R, lugar: 'estúdio na Wiehre, sábado à noite', objetivo: 'Música, luz baixa, gente dançando. A Valentina está no bar, sozinha por um momento.',
          ajuda: H('Dá para puxar conversa, ou dançar com outras pessoas.', 'Ela está no balcão com um copo de água.', 'Pergunte algo sobre ela.', '"Wie bist du zum Tango gekommen?" = como você chegou ao tango?', 'Escolha a pergunta com frase-modelo, ou vá dançar.'),
          saidas: [
            ...comAjuda({ id: 'rom-fragen', acao: 'perguntar' as const, texto: 'Puxar conversa com a Valentina', npc: 'rom-valentina', para: 'geschichte', desafio: de('falar', 'perguntar sobre a vida de alguém') }, 'Puxar conversa, com frase-modelo'),
            { id: 'tanzen-andere', acao: 'examinar', texto: 'Dançar com outras pessoas da turma e só acenar para ela', para: 'fim', lembra: lembra('rom-getanzt') },
          ],
        },
        {
          id: 'geschichte', regiao: R, lugar: 'balcão do estúdio', checkpoint: true, objetivo: 'Ela conta como saiu de Buenos Aires e veio parar em Freiburg.',
          ajuda: H('É uma história de família e de mudança.', 'Ela fala baixo por causa da música.', 'Ouça quem ensinou o tango e por que ela veio.', '"meine Großmutter" = minha avó; "Seitdem" = desde então.', 'Ouça com legenda, ou só escute sorrindo.'),
          saidas: [
            ...comAjuda({ id: 'rom-geschichte', acao: 'ouvir' as const, texto: 'Ouvir a história dela', npc: 'rom-valentina', para: 'tanz', lembra: lembra('rom-erzaehlt'), desafio: de('ouvir', 'entender a história de vida de alguém') }, 'Ouvir a história, com legenda'),
            { id: 'zuhoeren', acao: 'examinar', texto: 'Escutar sem entender tudo, prestando atenção nela', para: 'tanz' },
          ],
        },
        {
          id: 'tanz', regiao: R, lugar: 'pista do estúdio', checkpoint: true, objetivo: 'Começa uma música lenta. Dançar com ela, ou não.',
          ajuda: H('Ninguém é obrigado a dançar.', 'Ela olha para a pista.', 'Você pode convidar ou não.', '"Tanzen wir?" = vamos dançar?', 'Escolha o que quiser.'),
          saidas: [
            { id: 'auffordern', acao: 'perguntar', texto: 'Estender a mão: "Tanzen wir?"', npc: 'rom-valentina', para: 'fim', lembra: lembra('rom-getanzt') },
            { id: 'nur-zuschauen', acao: 'examinar', texto: 'Ficar no balcão conversando enquanto os outros dançam', para: 'fim' },
          ],
        },
        { id: 'fim', regiao: R, lugar: 'estúdio na Wiehre', objetivo: 'A milonga acaba tarde. Na porta, ela pega o seu número.', saidas: [] },
      ],
    },
    {
      id: 'rom-spaziergang', version: 1, titulo: 'Um passeio no Schlossberg', casa: R, inicio: 'aufstieg', fins: ['fim'],
      nos: [
        {
          id: 'aufstieg', regiao: R, lugar: 'trilha do Schlossberg, fim da tarde', objetivo: 'Vocês sobem até o mirante. Ela está quieta, olhando a cidade.',
          ajuda: H('É um momento para dizer, ou não dizer, o que você sente.', 'O Münster brilha lá embaixo.', 'Você pode falar dela, da amizade, ou só curtir a vista.', '"Ich mag dich" = eu gosto de você; "Freunde" = amigos.', 'Escolha o que quiser: qualquer resposta vale.'),
          saidas: [
            ...comAjuda({ id: 'rom-sagen', acao: 'perguntar' as const, texto: 'Dizer que gosta dela e convidar para jantar', npc: 'rom-valentina', para: 'antwort', desafio: de('falar', 'dizer o que sente e convidar, sem pressionar') }, 'Dizer, com frase-modelo'),
            ...comAjuda({ id: 'rom-freunde', acao: 'perguntar' as const, texto: 'Dizer que é bom ter a amizade dela', npc: 'rom-valentina', para: 'fim', op: 'rom-foto', dar: { 'rom-foto-schlossberg': 1 }, lembra: lembra('rom-freunde'), desafio: de('falar', 'valorizar uma amizade') }, 'Dizer, com frase-modelo'),
            { id: 'aussicht', acao: 'examinar', texto: 'Ficar em silêncio, vendo o sol se pôr', para: 'fim', op: 'rom-foto', dar: { 'rom-foto-schlossberg': 1 }, lembra: lembra('rom-aussicht') },
          ],
        },
        {
          id: 'antwort', regiao: R, lugar: 'mirante do Schlossberg', checkpoint: true, objetivo: 'Ela responde.',
          ajuda: H('Ouça o que ela diz, com calma.', 'Ela sorri e demora um pouco.', 'Ela fala do convite e de um dia da semana.', '"Ich habe gehofft" = eu esperava; "Freitag" = sexta.', 'Ouça com legenda, ou leia o sorriso dela.'),
          saidas: [
            ...comAjuda({ id: 'rom-antwort', acao: 'ouvir' as const, texto: 'Ouvir a resposta dela', npc: 'rom-valentina', para: 'fim', op: 'rom-foto', dar: { 'rom-foto-schlossberg': 1 }, lembra: lembra('rom-date'), desafio: de('ouvir', 'entender uma resposta e o que foi combinado') }, 'Ouvir, com legenda'),
            { id: 'laecheln', acao: 'examinar', texto: 'Ela segura a sua mão por um instante: é um sim', npc: 'rom-valentina', para: 'fim', op: 'rom-foto', dar: { 'rom-foto-schlossberg': 1 }, lembra: lembra('rom-date') },
          ],
        },
        { id: 'fim', regiao: R, lugar: 'mirante do Schlossberg', objetivo: 'Vocês descem a trilha com as luzes da cidade acesas.', saidas: [] },
      ],
    },
  ]
}

export const tangoQuest = (id: string) => tangoQuests().find(q => q.id === id)

const V = (x: PilotLine['nivel']['A0']) => x

export const TANGO_LINES: PilotLine[] = [
  {
    id: 'rom-flyer', lingua: 'de', modalidade: 'ler', cena: 'cartaz colorido de papel, com tirinhas de telefone embaixo',
    nivel: {
      A0: V({ fala: 'Tango-Schnupperkurs! Donnerstags, abends um 19 Uhr. Ohne Partner, ohne Vorkenntnisse.', glosa: 'Aula experimental de tango! Às quintas, à noite, às 19h. Sem par, sem experiência.', ensina: ['de.A1.quando'], pergunta: 'Quando é, e precisa levar alguém?',
        opcoes: ['Quinta à noite; não precisa de par', 'Quinta à noite; precisa levar um par', 'Terça de manhã; não precisa de par'], certa: 0,
        porque: ['Isso: "donnerstags, abends" e "ohne Partner".', '"ohne Partner" = sem par.', '"Donnerstag" = quinta; "abends" = à noite.'] }),
      B1: V({ fala: 'Tango argentino für Neugierige: Schnupperkurs jeden Donnerstag, abends von 19 bis 20.30 Uhr, Studio Luz, Wiehre. Ohne Partner und ohne Vorkenntnisse – bequeme Schuhe mitbringen! Die erste Stunde ist kostenlos.', glosa: 'Tango argentino para curiosos: aula experimental toda quinta, à noite, das 19h às 20h30, Studio Luz, Wiehre. Sem par e sem experiência; traga sapatos confortáveis! A primeira aula é grátis.', ensina: ['de.A1.quando'], pergunta: 'O que você precisa levar, e quanto custa a primeira aula?',
        opcoes: ['Sapatos confortáveis; a primeira aula é grátis', 'Um par; a primeira aula é grátis', 'Sapatos confortáveis; a primeira aula custa 19 euros'], certa: 0,
        porque: ['Isso: "bequeme Schuhe mitbringen" e "Die erste Stunde ist kostenlos".', '"ohne Partner" = sem par.', '19 é a hora: "von 19 bis 20.30 Uhr"; "kostenlos" = grátis.'] }),
    },
  },
  {
    id: 'rom-schritte', npc: 'rom-valentina', lingua: 'de', modalidade: 'ouvir', cena: 'professora calma, contando os passos no ritmo da música',
    nivel: {
      A0: V({ fala: 'Ein Schritt geradeaus. Dann links zur Seite. Langsam, nicht schnell!', glosa: 'Um passo para frente. Depois para o lado esquerdo. Devagar, não rápido!', ensina: ['de.A0.direcoes'], pergunta: 'Qual é a sequência?',
        opcoes: ['Para frente, depois para a esquerda, devagar', 'Para trás, depois para a esquerda, devagar', 'Para frente, depois para a direita, rápido'], certa: 0,
        porque: ['Isso: "geradeaus", "links zur Seite" e "langsam".', '"geradeaus" = em frente, não para trás.', '"links" = esquerda, e ela disse "nicht schnell".'] }),
      B1: V({ fala: 'Wir fangen ganz einfach an: ein Schritt geradeaus, dann einer links zur Seite, und dann die Füße zusammen. Nicht schnell – im Tango ist die Pause genauso wichtig wie der Schritt.', glosa: 'Vamos começar bem simples: um passo para frente, depois um para o lado esquerdo, e então os pés juntos. Não rápido: no tango a pausa é tão importante quanto o passo.', ensina: ['de.A0.direcoes'], pergunta: 'O que ela diz sobre a pausa?',
        opcoes: ['Que a pausa é tão importante quanto o passo', 'Que no tango não existe pausa', 'Que a pausa vem só no fim da música'], certa: 0,
        porque: ['Isso: "die Pause genauso wichtig wie der Schritt".', 'Ela diz o contrário: a pausa importa.', 'Ela não fala do fim da música.'] }),
    },
  },
  {
    id: 'rom-entschuldigung', npc: 'rom-valentina', lingua: 'de', modalidade: 'falar', cena: 'rindo, segurando o pé, sem bronca nenhuma',
    nivel: {
      A0: V({ fala: 'Au! Valentina lacht.', glosa: 'Ai! A Valentina ri.', ensina: ['de.A1.desculpa'], pergunta: 'Peça desculpa com leveza.',
        opcoes: ['Oh, tut mir leid! Nächstes Mal passe ich auf.', 'Oh, tut mir leid! Nächstes Mal trete ich fester.', 'Das ist deine Schuld!'], certa: 0,
        porque: ['Isso: "tut mir leid" e "nächstes Mal".', '"fester treten" = pisar mais forte: não é bem uma desculpa.', 'Culpar a professora não ajuda.'],
        opcoesGlosa: ['Ah, desculpa! Da próxima vez eu presto atenção.', 'Ah, desculpa! Da próxima vez eu piso mais forte.', 'A culpa é sua!'] }),
      B1: V({ fala: 'Valentina hüpft auf einem Bein und lacht: „Willkommen im Tango! Das passiert jedem."', glosa: 'A Valentina pula num pé só e ri: "Bem-vindo ao tango! Isso acontece com todo mundo."', ensina: ['de.A1.desculpa'], pergunta: 'Peça desculpa e brinque com a situação.',
        opcoes: ['Tut mir leid, das war meine Schuld! Nächstes Mal tanze ich mit Socken, versprochen.', 'Tut mir leid, das war deine Schuld! Nächstes Mal tanze ich mit Socken, versprochen.', 'Tut mir leid, ich komme nächstes Mal nicht mehr.'], certa: 0,
        porque: ['Isso: assume a culpa ("meine Schuld") e faz graça.', '"deine Schuld" = culpa sua: foi você que pisou.', 'Desistir não é preciso: ela disse que acontece com todo mundo.'],
        opcoesGlosa: ['Desculpa, foi culpa minha! Da próxima vez eu danço de meias, prometo.', 'Desculpa, foi culpa sua! Da próxima vez eu danço de meias, prometo.', 'Desculpa, da próxima vez eu não venho mais.'] }),
    },
  },
  {
    id: 'rom-fragen', npc: 'rom-valentina', lingua: 'de', modalidade: 'falar', cena: 'relaxada no balcão, contente por alguém puxar conversa',
    nivel: {
      A0: V({ fala: 'Valentina trinkt Wasser und lächelt Sie an.', glosa: 'A Valentina bebe água e sorri para você.', ensina: ['de.A0.du'], pergunta: 'Pergunte de onde ela é.',
        opcoes: ['Woher kommst du?', 'Wohin gehst du?', 'Wie alt bist du?'], certa: 0,
        porque: ['Isso: "Woher kommst du?" = de onde você é?', '"Wohin" = para onde: ela não está indo a lugar nenhum.', 'Perguntar a idade logo de cara é indiscreto.'],
        opcoesGlosa: ['De onde você é?', 'Para onde você vai?', 'Quantos anos você tem?'] }),
      B1: V({ fala: 'Valentina stellt ihr Glas ab: „Und? Wie gefällt dir die erste Milonga?" Dann wartet sie, neugierig.', glosa: 'A Valentina deixa o copo: "E aí? Está gostando da primeira milonga?" Depois espera, curiosa.', ensina: ['de.A0.du', 'de.A2.kennenlernen'], pergunta: 'Responda e pergunte como ela chegou ao tango.',
        opcoes: ['Sehr gut, danke! Erzähl mal: Wie bist du eigentlich zum Tango gekommen?', 'Sehr gut, danke! Erzähl mal: Wie bist du eigentlich zum Bahnhof gekommen?', 'Geht so. Wann ist das hier vorbei?'], certa: 0,
        porque: ['Isso: responde e devolve a pergunta com "Erzähl mal" e "Wie bist du … gekommen".', '"zum Bahnhof" = à estação: não é bem o assunto.', 'Perguntar quando acaba esfria a conversa.'],
        opcoesGlosa: ['Muito, obrigado! Me conta: como foi que você chegou ao tango?', 'Muito, obrigado! Me conta: como foi que você chegou à estação?', 'Mais ou menos. Quando isso aqui acaba?'] }),
    },
  },
  {
    id: 'rom-geschichte', npc: 'rom-valentina', lingua: 'de', modalidade: 'ouvir', cena: 'nostálgica e calorosa, falando baixo por causa da música',
    nivel: {
      A0: V({ fala: 'Meine Großmutter hat in Buenos Aires Tango getanzt. Sie hat es mir gezeigt. Seitdem tanze ich jeden Tag.', glosa: 'Minha avó dançava tango em Buenos Aires. Ela me ensinou. Desde então eu danço todo dia.', ensina: ['de.A1.historia'], pergunta: 'Quem ensinou o tango a ela?',
        opcoes: ['A avó, em Buenos Aires', 'A mãe, em Buenos Aires', 'A avó, em Freiburg'], certa: 0,
        porque: ['Isso: "Meine Großmutter … in Buenos Aires".', '"Großmutter" = avó; mãe seria "Mutter".', 'Foi em Buenos Aires, não em Freiburg.'] }),
      B1: V({ fala: 'Meine Großmutter hat in einer kleinen Bar in San Telmo getanzt, jeden Samstag. Als ich acht war, hat sie mich mitgenommen. Vor sechs Jahren bin ich für ein Studium nach Freiburg gekommen – und seitdem unterrichte ich hier, weil mir der Tango gefehlt hat.', glosa: 'Minha avó dançava num barzinho em San Telmo, todo sábado. Quando eu tinha oito anos, ela me levou junto. Há seis anos eu vim a Freiburg para estudar, e desde então dou aula aqui, porque sentia falta do tango.', ensina: ['de.A1.historia'], pergunta: 'Por que ela começou a dar aula em Freiburg?',
        opcoes: ['Porque sentia falta do tango', 'Porque a avó pediu', 'Porque terminou o estudo e precisava de emprego'], certa: 0,
        porque: ['Isso: "weil mir der Tango gefehlt hat".', 'A avó só a levou para dançar aos oito anos.', 'Ela não fala de emprego; o motivo é a saudade.'] }),
    },
  },
  {
    id: 'rom-sagen', npc: 'rom-valentina', lingua: 'de', modalidade: 'falar', cena: 'tranquila, olhando a cidade; espera sem pressa',
    nivel: {
      A0: V({ fala: 'Valentina schaut auf die Stadt. Die Sonne geht unter.', glosa: 'A Valentina olha a cidade. O sol está se pondo.', ensina: ['de.A0.du'], pergunta: 'Diga que gosta dela e convide para jantar.',
        opcoes: ['Ich mag dich. Gehst du mit mir essen?', 'Ich mag Tango. Gehst du mit mir essen?', 'Du musst mit mir essen gehen.'], certa: 0,
        porque: ['Isso: diz o que sente e convida com uma pergunta.', 'Você gosta dela, não só do tango.', '"musst" = tem que: convite não é obrigação.'],
        opcoesGlosa: ['Eu gosto de você. Você janta comigo?', 'Eu gosto de tango. Você janta comigo?', 'Você tem que jantar comigo.'] }),
      B1: V({ fala: 'Valentina lehnt am Geländer. Unten leuchtet das Münster. „Schön hier, oder?"', glosa: 'A Valentina está apoiada no parapeito. Lá embaixo o Münster brilha. "Bonito aqui, né?"', ensina: ['de.A0.du', 'de.A2.gefuehle'], pergunta: 'Diga o que sente e convide, deixando ela livre para responder.',
        opcoes: ['Ja, sehr. Ich bin gern mit dir zusammen – ich mag dich. Hast du Lust, am Freitag mit mir essen zu gehen? Du kannst auch Nein sagen.', 'Ja, sehr. Ich bin gern mit dir zusammen – ich mag dich. Am Freitag gehst du mit mir essen, okay?', 'Ja, sehr. Ich mag den Schlossberg. Hast du Lust, am Freitag mit mir essen zu gehen?'], certa: 0,
        porque: ['Isso: diz o que sente ("Ich mag dich"), convida com "Hast du Lust" e deixa a porta aberta.', 'Isso decide por ela: falta perguntar.', 'Você gosta dela, não do Schlossberg.'],
        opcoesGlosa: ['Sim, muito. Eu gosto de estar com você; eu gosto de você. Você teria vontade de jantar comigo na sexta? Pode dizer não também.', 'Sim, muito. Eu gosto de estar com você; eu gosto de você. Na sexta você janta comigo, ok?', 'Sim, muito. Eu gosto do Schlossberg. Você teria vontade de jantar comigo na sexta?'] }),
    },
  },
  {
    id: 'rom-freunde', npc: 'rom-valentina', lingua: 'de', modalidade: 'falar', cena: 'tranquila, olhando a cidade',
    nivel: {
      A0: V({ fala: 'Valentina lächelt. „Danke für den Abend."', glosa: 'A Valentina sorri. "Obrigada pela noite."', ensina: ['de.A0.du'], pergunta: 'Diga que é bom ser amigo dela.',
        opcoes: ['Ich bin froh, dass du meine Freundin bist.', 'Ich bin froh, dass du meine Lehrerin warst.', 'Ich bin froh, dass der Kurs vorbei ist.'], certa: 0,
        porque: ['Isso: "dass du meine Freundin bist" = que você é minha amiga.', '"warst" = era: como se a amizade tivesse acabado.', 'Isso soa como alívio, não como carinho.'],
        opcoesGlosa: ['Fico feliz que você é minha amiga.', 'Fico feliz que você foi minha professora.', 'Fico feliz que o curso acabou.'] }),
      B1: V({ fala: 'Valentina zieht die Jacke enger. „Danke, dass du mitgekommen bist. Hier oben denke ich immer an Buenos Aires."', glosa: 'A Valentina fecha mais o casaco. "Obrigada por ter vindo. Aqui em cima eu sempre penso em Buenos Aires."', ensina: ['de.A0.du', 'de.A2.gefuehle'], pergunta: 'Diga que gosta muito da amizade dela.',
        opcoes: ['Ich bin gern mit dir unterwegs. Ich finde es schön, dass wir Freunde sind – und ich will Freunde bleiben, egal was kommt.', 'Ich bin gern mit dir unterwegs. Ich finde es schön, dass wir Kollegen sind – und ich will Kollegen bleiben.', 'Ich bin gern mit dir unterwegs, aber Freunde sind wir eigentlich nicht.'], certa: 0,
        porque: ['Isso: "Ich bin gern mit dir", "dass wir Freunde sind" e "Freunde bleiben".', '"Kollegen" = colegas de trabalho: frio demais.', 'Isso nega a amizade.'],
        opcoesGlosa: ['Eu gosto de andar com você. Acho bonito que somos amigos, e quero continuar amigo, aconteça o que acontecer.', 'Eu gosto de andar com você. Acho bonito que somos colegas, e quero continuar colega.', 'Eu gosto de andar com você, mas amigos nós não somos, na verdade.'] }),
    },
  },
  {
    id: 'rom-antwort', npc: 'rom-valentina', lingua: 'de', modalidade: 'ouvir', cena: 'surpresa boa, um pouco tímida, sorrindo',
    nivel: {
      A0: V({ fala: 'Ja, gern! Ich mag dich auch. Am Freitag um acht?', glosa: 'Sim, com prazer! Eu também gosto de você. Sexta às oito?', ensina: ['de.A1.convite'], pergunta: 'O que ela respondeu?',
        opcoes: ['Que sim, também gosta, e propõe sexta às oito', 'Que precisa de tempo para pensar', 'Que sim, e propõe sábado às oito'], certa: 0,
        porque: ['Isso: "Ja, gern! Ich mag dich auch" e "Freitag um acht".', 'Ela respondeu na hora: "Ja, gern!"', '"Freitag" = sexta.'] }),
      B1: V({ fala: 'Valentina schaut Sie lange an, dann lächelt sie. „Weißt du, ich habe gehofft, dass du das sagst. Ich mag dich auch. Freitag passt – aber ich suche das Restaurant aus, einverstanden?"', glosa: 'A Valentina olha para você por um tempo, depois sorri. "Sabe, eu estava esperando que você dissesse isso. Eu também gosto de você. Sexta dá certo, mas eu escolho o restaurante, combinado?"', ensina: ['de.A2.gefuehle'], pergunta: 'O que ela responde, e qual a condição?',
        opcoes: ['Que também gosta; sexta dá, mas ela escolhe o restaurante', 'Que também gosta; sexta não dá, só sábado', 'Que prefere ficar amiga; mas aceita jantar'], certa: 0,
        porque: ['Isso: "Ich mag dich auch", "Freitag passt" e "ich suche das Restaurant aus".', '"Freitag passt" = sexta dá certo.', 'Ela disse que esperava isso: "ich habe gehofft, dass du das sagst".'] }),
    },
  },
]

export const tangoLineFor = (edgeId: string): PilotLine | undefined => TANGO_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

const FIM: Record<string, string> = {
  kurs: 'O cartaz fica na sua Casa. A Valentina vai lembrar da sua primeira aula.',
  milonga: 'A Valentina guarda o que vocês conversaram.',
  spaziergang: 'A foto do pôr do sol fica na sua Casa. O que vocês disseram fica na memória dela, e o Nico vai querer saber.',
}

export const TANGO_PACK: StoryPack = {
  id: 'vizinhos-tango', items: TANGO_ITEMS, npcs: TANGO_NPCS, bonds: [TANGO_BOND],
  saudacoes: { [TANGO_BOND.id]: TANGO_GREETINGS }, memoria: TANGO_MEMORIA,
  story: id => {
    const ch = TANGO_BOND.capitulos.find(c => c.quest === id)
    const def = ch && tangoQuest(ch.quest)
    return ch && def ? { id, def, lineFor: tangoLineFor, fim: FIM[ch.id], vinculo: { bond: TANGO_BOND, capitulo: ch.id } } : null
  },
}
