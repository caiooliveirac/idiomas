// Frente "vínculos, família e vizinhos" (DC-14, RPG-23/28): a família do andar de cima, o Jonas (padeiro,
// banca de Brezel no Münstermarkt) e a filha Mia, de 8 anos. Três capítulos em dias jogados diferentes,
// cada um uma QuestDef validada, com escolhas que mudam o que as pessoas lembram:
//   1. A bola no Bächle: correr atrás da bola da Mia seguindo os gritos dela, ou sem entender, molhando o pé;
//      com a Luna junto (vínculo da Frau Keller), dá para mandar a Luna buscar.
//   2. A Mia na feira: um favor do Jonas (levar a Mia até a banca), as perguntas dela ("Warum?"), a
//      brincadeira "Ich sehe was, was du nicht siehst" e o pedido de chocolate. Dar o chocolate é possível:
//      o Jonas discorda, e dá para pedir desculpa (reparação) ou ficar quieto. Cada caminho é lembrado.
//   3. Uma noite de estrelas: a surpresa de aniversário da Mia no Schlossberg. O binóculo vem emprestado do
//      Herr Brandt (e volta), comprado, ou é o velho e embaçado do Jonas, e aí só a Lua aparece.
// Criança fala "du", adulto desconhecido fala "Sie": a diferença é parte do que se aprende.
// Fatos de astronomia: anéis de Saturno de gelo com rocha, mais de 20 Terras de largura e muito finos;
// Bächle já serviram para apagar incêndios. O resto é ficção.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { BondDef, Greeting } from '../bonds'
import type { PilotLine } from '../pilotLines'
import type { Fala, Npc, StoryPack } from '../stories'

export const FAM_NPCS: Record<string, Npc> = {
  'mia-hoffmann': { nome: 'Mia', papel: 'a menina de 8 anos do andar de cima', lingua: 'de' },
  'jonas-hoffmann': { nome: 'Jonas Hoffmann', papel: 'padeiro, pai da Mia, seu vizinho de cima', lingua: 'de' },
}

export const FAM_ITEMS: ItemDef[] = [
  { id: 'fam-ball', kind: 'objeto', nome: 'der blaue Ball', glosa: 'a bola azul da Mia', origem: 'mia-hoffmann', usos: ['familia-ball'], raridade: 'comum', protegido: true, unico: true },
  { id: 'fam-bild-ball', kind: 'lembranca', nome: 'Mias Bild: der Ball im Bächle', glosa: 'desenho da Mia: você correndo atrás da bola no Bächle', origem: 'mia-hoffmann', usos: [], raridade: 'comum', unico: true },
  { id: 'fam-brezelkarte', kind: 'lembranca', nome: 'Jonas’ Brezelkarte', glosa: 'cartão do Jonas: uma Brezel por conta da casa, sempre que passar na banca', origem: 'jonas-hoffmann', usos: [], raridade: 'comum', unico: true },
  { id: 'fam-fernglas-alt', kind: 'objeto', nome: 'das alte Fernglas', glosa: 'binóculo de latão de 1920 (emprestado do Herr Brandt)', origem: 'herr-brandt', usos: ['familia-sterne'], raridade: 'raro', protegido: true, unico: true },
  { id: 'fam-fernglas', kind: 'objeto', nome: 'das Fernglas', glosa: 'um binóculo simples, seu', origem: 'otica', usos: ['familia-sterne'], raridade: 'comum', unico: true },
  { id: 'fam-foto-saturn', kind: 'lembranca', nome: 'Foto: Mia am Fernglas', glosa: 'foto: a Mia olhando Saturno no binóculo, no Schlossberg', origem: 'jonas-hoffmann', usos: [], raridade: 'incomum', unico: true },
  { id: 'fam-bild-mond', kind: 'lembranca', nome: 'Mias Bild: der Mond', glosa: 'desenho da Mia: a Lua, cratera por cratera', origem: 'mia-hoffmann', usos: [], raridade: 'comum', unico: true },
]

export const FAM_BOND: BondDef = {
  id: 'familia-mia',
  npc: 'mia-hoffmann',
  nome: 'Mia e Jonas, do andar de cima',
  tipo: 'vizinho',
  responsavel: 'jonas-hoffmann',
  lingua: 'de',
  gosta: ['estrelas e planetas', 'brincar de "Ich sehe was"', 'a Luna da Frau Keller', 'maçã vermelha'],
  limites: ['doce só depois do almoço (regra do Jonas)', 'o Jonas decide sobre a Mia; o jogador ajuda', 'a Mia nunca fica sozinha com desconhecidos: o jogador só leva quando o Jonas pede'],
  conhecidos: ['frau-keller'],
  capitulos: [
    { id: 'ball', quest: 'familia-ball', titulo: 'A bola no Bächle', convite: 'Uma menina grita na rua: alguma coisa dela está descendo pelo Bächle.', iniciativa: 'npc' },
    { id: 'markt', quest: 'familia-markt', titulo: 'A Mia na feira', convite: 'O Jonas, o pai da Mia, bate na sua porta de avental: ele precisa de um favor.', requer: ['ball'], depoisDe: 1, iniciativa: 'npc' },
    { id: 'sterne', quest: 'familia-sterne', titulo: 'Uma noite de estrelas', convite: 'O Jonas chama você baixinho na escada: ele está planejando uma surpresa para a Mia.', requer: ['markt'], depoisDe: 2, iniciativa: 'npc' },
  ],
}

// A Mia recebe o jogador (criança fala "du"). Reencontro sem culpa.
export const FAM_GREETINGS: Record<Greeting, Fala> = {
  primeira: { de: 'Hallo! Ich bin Mia. Ich wohne oben!', pt: 'Olá! Eu sou a Mia. Eu moro em cima!' },
  reencontro: { de: 'Du bist wieder da! Komm, ich zeig dir was!', pt: 'Você voltou! Vem, vou te mostrar uma coisa!' },
  'depois-recusa': { de: 'Okay! Dann ein andermal.', pt: 'Tá bom! Então outra hora.' },
  'depois-capitulo': { de: 'Das war heute so toll! Erzähl das Papa nicht … doch, erzähl es ihm!', pt: 'Hoje foi muito legal! Não conta pro papai… não, conta sim!' },
  rotina: { de: 'Hallo! Weißt du, was ich heute gemacht hab?', pt: 'Oi! Sabe o que eu fiz hoje?' },
}

// O que cada um diz depois, pelo que lembra (bonds.lembrar com o id do NPC; "soube:" vem de bonds.concluir).
export const FAM_MEMORIA: Record<string, Record<string, Fala>> = {
  'mia-hoffmann': {
    'fam-luna-ball': { de: 'Luna hat meinen Ball gerettet! Darf ich sie mal streicheln?', pt: 'A Luna salvou minha bola! Posso fazer carinho nela um dia?' },
    'fam-erklaert': { de: 'Ich hab meiner Lehrerin das mit dem Bächle und der Feuerwehr erzählt. Sie wusste das nicht!', pt: 'Contei pra minha professora a história do Bächle e dos bombeiros. Ela não sabia!' },
    'fam-nein': { de: 'Papa hat mir nach dem Mittagessen Schokolade gekauft. Du hattest recht!', pt: 'O papai comprou chocolate pra mim depois do almoço. Você tinha razão!' },
    'fam-saturn': { de: 'Ich hab den Saturn gemalt! Mit Ringen aus Eis. Gibt es hier eine echte Astronomin?', pt: 'Eu desenhei Saturno! Com anéis de gelo. Tem uma astrônoma de verdade aqui?' },
    'fam-mond': { de: 'Nächstes Mal sehen wir den Saturn, oder? Den Mond hab ich schon gemalt.', pt: 'Da próxima vez a gente vê Saturno, né? A Lua eu já desenhei.' },
    'soube:luna:schlossberg': { de: 'Frau Keller sagt, Luna geht jetzt mit dir spazieren. Darf ich mal mit?', pt: 'A Frau Keller disse que a Luna agora passeia com você. Posso ir junto um dia?' },
  },
  'jonas-hoffmann': {
    'fam-nass': { de: 'Sie sind ins Bächle getreten? Wissen Sie, was man hier sagt? Wer ins Bächle tritt, heiratet einen Freiburger!', pt: 'Você pisou no Bächle? Sabe o que dizem aqui? Quem pisa no Bächle casa com alguém de Freiburg!' },
    'fam-apfel': { de: 'Mia isst jetzt jeden Tag einen roten Apfel. Ich weiß nicht, wie Sie das geschafft haben.', pt: 'A Mia agora come uma maçã vermelha todo dia. Não sei como você conseguiu isso.' },
    'fam-schoko': { de: 'Mia hat mir von der Schokolade erzählt … Beim nächsten Mal lieber eine Brezel, ja?', pt: 'A Mia me contou do chocolate… Da próxima vez, melhor uma Brezel, tá?' },
    'fam-entschuldigt': { de: 'Die Sache mit der Schokolade? Schon vergessen. Danke, dass Sie es gesagt haben.', pt: 'Aquela história do chocolate? Já esqueci. Obrigado por ter falado.' },
    'fam-sterne': { de: 'Mia redet seit Freitag nur noch von Planeten. Das war das schönste Geschenk.', pt: 'A Mia desde sexta só fala de planetas. Foi o presente mais bonito.' },
  },
  'frau-keller': {
    'soube:familia-mia:ball': { de: 'Die kleine Mia von oben erzählt jedem, dass Sie ihren Ball aus dem Bächle gerettet haben.', pt: 'A pequena Mia lá de cima conta para todo mundo que você salvou a bola dela do Bächle.' },
    'soube:familia-mia:sterne': { de: 'Ich habe Sie am Freitag mit Mia und Jonas auf dem Schlossberg gesehen. Wie schön!', pt: 'Eu vi vocês na sexta com a Mia e o Jonas no Schlossberg. Que bonito!' },
  },
  'herr-brandt': {
    'fam-fernglas-zurueck': { de: 'Das Fernglas kam pünktlich zurück, sogar geputzt. Ihnen leihe ich gern wieder etwas.', pt: 'O binóculo voltou no dia certo, até limpo. Para você eu empresto de novo com prazer.' },
  },
}

export const FAM_FATOS: Record<string, string> = {
  'fam-sem-doce': 'saber a regra do Jonas sobre doces',
  'fam-schoko': 'a Mia comeu chocolate',
  'fam-emprestado': 'o binóculo é emprestado',
  'fam-embacado': 'o binóculo do Jonas está embaçado',
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const lembra = (npc: string, fato: string) => ({ npc, fato })
const R = 'de-altstadt'

export function famQuests(): QuestDef[] {
  return [
    {
      id: 'familia-ball', version: 1, titulo: 'A bola no Bächle', casa: R, inicio: 'gasse', fins: ['fim'],
      nos: [
        {
          id: 'gasse', regiao: R, lugar: 'Gerberau, ao lado do Bächle', objetivo: 'Uma menina grita perto do Bächle. Descobrir o que houve.',
          ajuda: H('Alguém precisa de ajuda com uma coisa na água.', 'A menina está na beira do Bächle, apontando.', 'Preste atenção na cor: "blau".', '"Der blaue Ball ist im Bächle" = a bola azul está no Bächle.', 'Ouça com legenda: a bola azul dela caiu no Bächle.'),
          saidas: [
            ...comAjuda({ id: 'mia-hilfe', acao: 'ouvir' as const, texto: 'Ouvir a menina', npc: 'mia-hoffmann', para: 'jagd', desafio: desafio('ouvir', 'entender o que caiu na água') }, 'Ouvir a menina, com legenda'),
            { id: 'bachle-sehen', acao: 'examinar', texto: 'Olhar o Bächle: uma coisa azul desce boiando', para: 'jagd' },
          ],
        },
        {
          id: 'jagd', regiao: R, lugar: 'Bächle da Gerberau', checkpoint: true, objetivo: 'Alcançar a bola antes que ela desça para longe.',
          ajuda: H('A bola desce com a correnteza; a Mia sabe por onde o Bächle passa.', 'Ela corre ao seu lado, gritando o caminho.', 'Ouça "links" ou "rechts" e a cor da porta.', '"links" = esquerda; "rechts" = direita; "bei der roten Tür" = na porta vermelha.', 'Ouça com legenda e corra para a esquerda, até a grade.'),
          saidas: [
            ...comAjuda({ id: 'mia-richtung', acao: 'ouvir' as const, texto: 'Correr para onde a Mia mandar', npc: 'mia-hoffmann', para: 'gitter', desafio: desafio('ouvir', 'seguir direções gritadas') }, 'Correr para onde a Mia mandar, com legenda'),
            { id: 'nebenher', acao: 'examinar', texto: 'Correr junto do Bächle, sem saber onde ele vira', para: 'gitter', lembra: lembra('jonas-hoffmann', 'fam-nass') },
            ...comAjuda({ id: 'luna-hol', acao: 'perguntar' as const, texto: 'Mandar a Luna buscar a bola', com: 'luna', para: 'zurueck', op: 'fam-ball', dar: { 'fam-ball': 1 }, lembra: lembra('mia-hoffmann', 'fam-luna-ball'), desafio: desafio('falar', 'mandar o cachorro buscar e trazer') }, 'Mandar a Luna buscar, com frase-modelo'),
          ],
        },
        {
          id: 'gitter', regiao: R, lugar: 'grade do Bächle, perto do Martinstor', objetivo: 'A bola parou na grade. Pegar.',
          ajuda: H('A grade segura o que vem boiando.', 'A bola está presa na grade, ao seu alcance.', 'É só pegar.', '"das Gitter" = a grade.', 'Pegue a bola.'),
          saidas: [{ id: 'ball-greifen', acao: 'pegar', texto: 'Pegar a bola na grade', para: 'zurueck', op: 'fam-ball', dar: { 'fam-ball': 1 } }],
        },
        {
          id: 'zurueck', regiao: R, lugar: 'Gerberau', checkpoint: true, objetivo: 'Devolver a bola à Mia.',
          ajuda: H('A menina espera a bola.', 'O pai dela chegou correndo, com um saco de pães.', 'Ele vai se apresentar: preste atenção em onde eles moram.', '"Wir wohnen oben, über Ihnen" = a gente mora em cima, acima de você.', 'Ouça com legenda, ou entregue a bola direto à Mia.'),
          saidas: [
            ...comAjuda({ id: 'jonas-dank', acao: 'entregar' as const, texto: 'Entregar a bola e ouvir o pai, que chegou correndo', npc: 'jonas-hoffmann', para: 'fim', op: 'fam-ball-zurueck', tomar: { 'fam-ball': 1 }, dar: { 'fam-bild-ball': 1 }, desafio: desafio('ouvir', 'entender quem ele é e onde mora') }, 'Entregar a bola e ouvir o pai, com legenda'),
            { id: 'ball-mia', acao: 'entregar', texto: 'Entregar a bola direto à Mia', npc: 'mia-hoffmann', para: 'fim', op: 'fam-ball-zurueck', tomar: { 'fam-ball': 1 }, dar: { 'fam-bild-ball': 1 } },
            { id: 'ball-tuer', acao: 'entregar', texto: 'Deixar a bola na porta do 3º andar', para: 'fim', op: 'fam-ball-zurueck', tomar: { 'fam-ball': 1 }, dar: { 'fam-bild-ball': 1 } },
          ],
        },
        { id: 'fim', regiao: R, lugar: 'Gerberau', objetivo: 'A Mia mora no andar de cima. No dia seguinte, um desenho dela aparece por baixo da sua porta.', saidas: [] },
      ],
    },
    {
      id: 'familia-markt', version: 1, titulo: 'A Mia na feira', casa: R, inicio: 'haustuer', fins: ['fim'],
      nos: [
        {
          id: 'haustuer', regiao: R, lugar: 'escada do prédio', objetivo: 'O Jonas bate na sua porta, de avental. Entender o favor.',
          ajuda: H('Ele precisa ir trabalhar e pede uma coisa.', 'Ele está na escada; a Mia está atrás dele, de mochila.', 'Ouça a hora e o que é proibido.', '"um zehn" = às dez; "keine Schokolade" = nada de chocolate.', 'Ouça com legenda, ou veja o bilhete que a Mia segura.'),
          saidas: [
            ...comAjuda({ id: 'jonas-bitte', acao: 'ouvir' as const, texto: 'Ouvir o Jonas', npc: 'jonas-hoffmann', para: 'bachle', marca: ['fam-sem-doce'], desafio: desafio('ouvir', 'entender o favor, a hora e a regra') }, 'Ouvir o Jonas, com legenda'),
            { id: 'mia-zettel', acao: 'ler', texto: 'Ver o bilhete que a Mia segura: um relógio às 10, uma Brezel e um chocolate riscado', para: 'bachle', marca: ['fam-sem-doce'] },
          ],
        },
        {
          id: 'bachle', regiao: R, lugar: 'Salzstraße, pelos Bächle', objetivo: 'A caminho da feira, a Mia quer saber de tudo.',
          ajuda: H('Ela pergunta por que tem água na rua.', 'O Bächle corre ao lado de vocês.', 'Responda com "weil", ou diga que não sabe.', '"Weil" manda o verbo para o fim: "… Feuer gelöscht hat".', 'Escolha a frase com o verbo no fim.'),
          saidas: [
            ...comAjuda({ id: 'mia-warum', acao: 'perguntar' as const, texto: 'Explicar para a Mia', npc: 'mia-hoffmann', para: 'spiel', lembra: lembra('mia-hoffmann', 'fam-erklaert'), desafio: desafio('falar', 'explicar o porquê com "weil"') }, 'Explicar para a Mia, com frase-modelo'),
            { id: 'papa-fragen', acao: 'perguntar', texto: 'Dizer que não sabe e que vocês perguntam ao pai dela', para: 'spiel' },
          ],
        },
        {
          id: 'spiel', regiao: R, lugar: 'Münstermarkt', checkpoint: true, objetivo: 'A Mia propõe uma brincadeira: "Ich sehe was, was du nicht siehst".',
          ajuda: H('É um jogo de adivinhar pela cor.', 'Olhe as bancas à sua volta.', 'A pista é a cor que ela diz no fim.', '"gelb" = amarelo; "rot" = vermelho; "blau" = azul.', 'Ouça com legenda e escolha a coisa da cor certa.'),
          saidas: [
            ...comAjuda({ id: 'mia-spiel', acao: 'ouvir' as const, texto: 'Brincar com a Mia', npc: 'mia-hoffmann', para: 'naschen', desafio: desafio('ouvir', 'adivinhar pela descrição') }, 'Brincar com a Mia, com legenda'),
            { id: 'spiel-raten', acao: 'examinar', texto: 'Chutar qualquer coisa e deixar a Mia ganhar', para: 'naschen' },
          ],
        },
        {
          id: 'naschen', regiao: R, lugar: 'banca de chocolates da feira', objetivo: 'A Mia pede chocolate. O pai dela disse que não.',
          ajuda: H('Ela puxa você para a banca de chocolate.', 'Do lado tem uma banca de frutas.', 'Você pode dizer não com carinho, ou oferecer uma fruta.', '"Schau mal" = olha só; "Zwei Äpfel" = duas maçãs.', 'Recuse com a frase-modelo, ou compre maçãs.'),
          saidas: [
            ...comAjuda({ id: 'nein-sagen', acao: 'perguntar' as const, texto: 'Dizer não com carinho', npc: 'mia-hoffmann', para: 'stand', lembra: lembra('mia-hoffmann', 'fam-nein'), desafio: desafio('falar', 'recusar um pedido de criança com carinho') }, 'Dizer não, com frase-modelo'),
            ...comAjuda({ id: 'apfel-kaufen', acao: 'comprar' as const, texto: 'Comprar duas maçãs na banca ao lado (1 €)', para: 'stand', op: 'fam-apfel', tomar: { euro: 1 }, lembra: lembra('jonas-hoffmann', 'fam-apfel'), desafio: desafio('falar', 'escolher e pagar') }, 'Comprar maçãs, com frase-modelo (1 €)'),
            { id: 'weitergehen', acao: 'examinar', texto: 'Seguir direto para a banca do pai, com a Mia emburrada', para: 'stand' },
            { id: 'schoko-kaufen', acao: 'comprar', texto: 'Comprar o chocolate que ela pede (1 €)', para: 'stand', op: 'fam-schoko', tomar: { euro: 1 }, marca: ['fam-schoko'], lembra: lembra('jonas-hoffmann', 'fam-schoko') },
          ],
        },
        {
          id: 'stand', regiao: R, lugar: 'banca de Brezel do Jonas, Münsterplatz', checkpoint: true, objetivo: 'Entregar a Mia ao pai.',
          ajuda: H('O Jonas espera a Mia na banca.', 'A banca dele tem uma Brezel grande pendurada.', 'Se a Mia comeu chocolate, ele vai notar.', '"Tut mir leid" = sinto muito; "nächstes Mal" = da próxima vez.', 'Entregue a Mia; se houve chocolate, peça desculpa com a frase-modelo.'),
          saidas: [
            { id: 'uebergabe', acao: 'entregar', texto: 'Entregar a Mia ao Jonas', npc: 'jonas-hoffmann', sem: ['fam-schoko'], para: 'fim', op: 'fam-markt-fim', dar: { 'fam-brezelkarte': 1 } },
            ...comAjuda({ id: 'entschuldigung', acao: 'entregar' as const, texto: 'Entregar a Mia e pedir desculpa pelo chocolate', npc: 'jonas-hoffmann', flags: ['fam-schoko'], para: 'fim', op: 'fam-markt-fim', dar: { 'fam-brezelkarte': 1 }, lembra: lembra('jonas-hoffmann', 'fam-entschuldigt'), desafio: desafio('falar', 'assumir um erro e pedir desculpa') }, 'Pedir desculpa, com frase-modelo'),
            { id: 'schweigen', acao: 'entregar', texto: 'Entregar a Mia e não tocar no assunto', npc: 'jonas-hoffmann', flags: ['fam-schoko'], para: 'fim', op: 'fam-markt-fim', dar: { 'fam-brezelkarte': 1 } },
            { id: 'kollegin', acao: 'entregar', texto: 'Deixar a Mia com a colega do Jonas, que já esperava por ela', para: 'fim', op: 'fam-markt-fim', dar: { 'fam-brezelkarte': 1 } },
          ],
        },
        { id: 'fim', regiao: R, lugar: 'Münsterplatz', objetivo: 'A Mia está com o pai. O Jonas te dá um cartão: Brezel por conta da casa, quando quiser.', saidas: [] },
      ],
    },
    {
      id: 'familia-sterne', version: 1, titulo: 'Uma noite de estrelas', casa: R, inicio: 'plan', fins: ['fim'],
      nos: [
        {
          id: 'plan', regiao: R, lugar: 'escada do prédio, à noite', objetivo: 'O Jonas quer combinar uma surpresa, sem a Mia ouvir.',
          ajuda: H('É sobre o aniversário da Mia.', 'Ele fala baixinho na escada; também passou um bilhete por baixo da porta.', 'Ouça o dia, o lugar e o que falta.', '"am Freitag" = na sexta; "Fernglas" = binóculo.', 'Ouça com legenda, ou leia o bilhete desenhado.'),
          saidas: [
            ...comAjuda({ id: 'jonas-plan', acao: 'ouvir' as const, texto: 'Ouvir o plano do Jonas', npc: 'jonas-hoffmann', para: 'fernglas', desafio: desafio('ouvir', 'entender o plano: dia, lugar e o que falta') }, 'Ouvir o plano, com legenda'),
            { id: 'plan-zettel', acao: 'ler', texto: 'Ler o bilhete desenhado: Saturno, "Fr. 20 Uhr", o Schlossberg e um binóculo com ponto de interrogação', para: 'fernglas' },
          ],
        },
        {
          id: 'fernglas', regiao: R, lugar: 'centro de Freiburg', checkpoint: true, objetivo: 'Conseguir um binóculo para sexta.',
          ajuda: H('Sem binóculo, Saturno é só um ponto.', 'O Herr Brandt tem um antigo na vitrine do antiquário; a ótica vende; o Jonas tem um velho em casa.', 'Pedir emprestado é de graça, mas tem que devolver; comprar custa 15 €.', '"Haben Sie vielleicht …?" = o senhor teria, por acaso…?; "Ich bringe es zurück" = eu devolvo.', 'Peça ao Herr Brandt com a frase-modelo.'),
          saidas: [
            ...comAjuda({ id: 'fernglas-leihen', acao: 'perguntar' as const, texto: 'Pedir emprestado o binóculo antigo do Herr Brandt', npc: 'herr-brandt', para: 'abend', op: 'fam-fernglas', dar: { 'fam-fernglas-alt': 1 }, marca: ['fam-emprestado'], desafio: desafio('falar', 'pedir emprestado e prometer devolver') }, 'Pedir emprestado, com frase-modelo'),
            { id: 'fernglas-kaufen', acao: 'comprar', texto: 'Comprar um binóculo simples na ótica (15 €)', para: 'abend', op: 'fam-fernglas', tomar: { euro: 15 }, dar: { 'fam-fernglas': 1 } },
            { id: 'jonas-fernglas', acao: 'pegar', texto: 'Usar o binóculo velho e embaçado do Jonas', para: 'abend', op: 'fam-fernglas', marca: ['fam-embacado'] },
          ],
        },
        {
          id: 'abend', regiao: R, lugar: 'mirante do Schlossberg, sexta às 20h', checkpoint: true, objetivo: 'Achar Saturno no céu para a Mia.',
          ajuda: H('Saturno parece uma estrela que não pisca.', 'O mapa do céu que o Jonas imprimiu diz onde olhar.', 'Procure a direção e a posição em relação à Lua.', '"im Süden" = no sul; "links vom Mond" = à esquerda da Lua.', 'Leia o mapa com glosas.'),
          saidas: [
            ...comAjuda({ id: 'sternkarte', acao: 'ler' as const, texto: 'Ler o mapa do céu e apontar o binóculo', sem: ['fam-embacado'], para: 'saturn', desafio: desafio('ler', 'achar um planeta por direção e posição') }, 'Ler o mapa do céu com glosas'),
            { id: 'mond-zeigen', acao: 'examinar', texto: 'Mostrar a Lua, que até o binóculo embaçado acha', para: 'heimweg', op: 'fam-erinnerung', dar: { 'fam-bild-mond': 1 }, lembra: lembra('mia-hoffmann', 'fam-mond') },
          ],
        },
        {
          id: 'saturn', regiao: R, lugar: 'mirante do Schlossberg', objetivo: 'A Mia achou Saturno no binóculo e tem perguntas.',
          ajuda: H('Ela quer saber dos anéis.', 'Ela está de olho no binóculo, sem largar.', 'Os anéis são feitos de uma coisa fria.', '"aus Eis" = de gelo; "größer" = maior.', 'Responda com a frase-modelo.'),
          saidas: [
            ...comAjuda({ id: 'saturn-ringe', acao: 'perguntar' as const, texto: 'Responder à Mia', npc: 'mia-hoffmann', para: 'heimweg', op: 'fam-erinnerung', dar: { 'fam-foto-saturn': 1 }, lembra: lembra('mia-hoffmann', 'fam-saturn'), desafio: desafio('falar', 'explicar uma coisa do céu a uma criança') }, 'Responder, com frase-modelo'),
            { id: 'zusammen-schauen', acao: 'examinar', texto: 'Só olhar junto, em silêncio', para: 'heimweg', op: 'fam-erinnerung', dar: { 'fam-foto-saturn': 1 }, lembra: lembra('mia-hoffmann', 'fam-saturn') },
          ],
        },
        {
          id: 'heimweg', regiao: R, lugar: 'descida do Schlossberg', checkpoint: true, objetivo: 'Voltar para casa (e devolver o que foi emprestado).',
          ajuda: H('A noite acabou.', 'O antiquário fica no caminho.', 'Binóculo emprestado volta para o dono.', '"zurückbringen" = devolver.', 'Devolva ao Herr Brandt, ou deixe na caixa de correio dele.'),
          saidas: [
            { id: 'brandt-zurueck', acao: 'entregar', texto: 'Devolver o binóculo ao Herr Brandt, limpinho', npc: 'herr-brandt', flags: ['fam-emprestado'], para: 'fim', op: 'fam-fernglas-zurueck', tomar: { 'fam-fernglas-alt': 1 }, lembra: lembra('herr-brandt', 'fam-fernglas-zurueck') },
            { id: 'brandt-briefkasten', acao: 'entregar', texto: 'Deixar o binóculo na caixa de correio do antiquário, com um bilhete', flags: ['fam-emprestado'], para: 'fim', op: 'fam-fernglas-zurueck', tomar: { 'fam-fernglas-alt': 1 }, lembra: lembra('herr-brandt', 'fam-fernglas-zurueck') },
            { id: 'nach-hause', acao: 'examinar', texto: 'Descer com a Mia dormindo no colo do Jonas', sem: ['fam-emprestado'], para: 'fim', lembra: lembra('jonas-hoffmann', 'fam-sterne') },
          ],
        },
        { id: 'fim', regiao: R, lugar: 'seu prédio', objetivo: 'Noite de estrelas feita. A Mia dormiu na descida, e o Jonas agradeceu baixinho na escada.', saidas: [] },
      ],
    },
  ]
}

export const famQuest = (id: string) => famQuests().find(q => q.id === id)

const V = (x: PilotLine['nivel']['A0']) => x

export const FAM_LINES: PilotLine[] = [
  {
    id: 'mia-hilfe', npc: 'mia-hoffmann', lingua: 'de', modalidade: 'ouvir', cena: 'menina de 8 anos, aflita, apontando para a água',
    nivel: {
      A0: V({ fala: 'Hilfe! Mein Ball! Der blaue Ball ist im Bächle!', glosa: 'Socorro! Minha bola! A bola azul está no Bächle!', ensina: ['de.A0.cores'], pergunta: 'O que a menina quer?',
        opcoes: ['Que você pegue a bola azul que caiu no Bächle', 'Que você pegue a bola vermelha que caiu no Bächle', 'Que você chame o pai dela'], certa: 0,
        porque: ['Isso: "Der blaue Ball ist im Bächle" = a bola azul está no Bächle.', '"blau" = azul; vermelha seria "rot".', 'Ela grita "Hilfe!" para você; não fala do pai ("Papa").'] }),
      B1: V({ fala: 'Hey, du! Kannst du mir helfen? Mein blauer Ball ist ins Bächle gefallen, und jetzt schwimmt er weg! Papa ist noch beim Bäcker.', glosa: 'Ei, você! Pode me ajudar? Minha bola azul caiu no Bächle e agora está indo embora! O papai ainda está na padaria.', ensina: ['de.A0.du', 'de.A0.cores'], pergunta: 'O que aconteceu, e onde está o pai dela?',
        opcoes: ['A bola caiu no Bächle e está indo embora; o pai está na padaria', 'A bola caiu no Bächle e está indo embora; o pai foi atrás da bola', 'Ela caiu no Bächle e molhou a bola; o pai está na padaria'], certa: 0,
        porque: ['Isso: "ist ins Bächle gefallen", "schwimmt weg" e "Papa ist noch beim Bäcker".', '"Papa ist noch beim Bäcker" = o papai ainda está na padaria; quem vai ajudar é você.', 'Quem caiu foi a bola ("Mein blauer Ball ist … gefallen"), não ela.'] }),
    },
  },
  {
    id: 'mia-richtung', npc: 'mia-hoffmann', lingua: 'de', modalidade: 'ouvir', cena: 'correndo ao lado do Bächle, gritando, sem fôlego',
    nivel: {
      A0: V({ fala: 'Da vorne! Links, bei der roten Tür! Schnell!', glosa: 'Lá na frente! À esquerda, na porta vermelha! Rápido!', ensina: ['de.A0.direcoes'], pergunta: 'Para onde você corre?',
        opcoes: ['Em frente e à esquerda, na porta vermelha', 'Em frente e à direita, na porta vermelha', 'Em frente e à esquerda, na porta verde'], certa: 0,
        porque: ['Isso: "links" = esquerda, "bei der roten Tür" = na porta vermelha.', '"links" = esquerda; direita seria "rechts".', '"roten" = vermelha; verde seria "grünen".'] }),
      B1: V({ fala: 'Nicht da! Das Bächle biegt gleich nach links ab, bei der roten Tür. Lauf geradeaus bis zum Gitter, da bleibt der Ball bestimmt hängen!', glosa: 'Aí não! O Bächle vira logo para a esquerda, na porta vermelha. Corre reto até a grade, lá a bola com certeza fica presa!', ensina: ['de.A0.direcoes'], pergunta: 'Por onde a bola vai, e onde você a pega?',
        opcoes: ['Vira à esquerda na porta vermelha; pegar na grade, correndo reto', 'Vira à direita na porta vermelha; pegar na grade, correndo reto', 'Vira à esquerda na porta vermelha; pegar ali na porta, esperando'], certa: 0,
        porque: ['Isso: "biegt … nach links ab, bei der roten Tür" e "Lauf geradeaus bis zum Gitter".', '"links" = esquerda; direita seria "rechts".', 'Ela manda correr reto até a grade ("bis zum Gitter"), onde a bola fica presa.'] }),
    },
  },
  {
    id: 'luna-hol', lingua: 'de', modalidade: 'falar', cena: 'a Luna olhando a bola, abanando o rabo',
    nivel: {
      A0: V({ fala: 'Luna sieht den Ball im Wasser.', glosa: 'A Luna vê a bola na água.', ensina: ['de.A0.comandos'], pergunta: 'Mande a Luna buscar a bola e voltar.',
        opcoes: ['Luna, hol den Ball! Komm!', 'Luna, hol den Ball! Bleib!', 'Luna, Platz! Komm!'], certa: 0,
        porque: ['Isso: "hol" = busca, e "Komm!" = vem.', '"Bleib!" = fica: ela pegaria a bola e ficaria lá.', '"Platz!" = deita: ela deitaria em vez de buscar.'],
        opcoesGlosa: ['Luna, busca a bola! Vem!', 'Luna, busca a bola! Fica!', 'Luna, deita! Vem!'] }),
      B1: V({ fala: 'Luna zieht an der Leine. Der Ball treibt direkt auf sie zu, und Mia hüpft vor Aufregung.', glosa: 'A Luna puxa a guia. A bola vem boiando direto na direção dela, e a Mia pula de ansiedade.', ensina: ['de.A0.comandos'], pergunta: 'Solte a Luna para buscar, peça que leve à Mia e elogie.',
        opcoes: ['Lauf, Luna, hol den Ball! … Bring ihn zu Mia! Brav!', 'Lauf, Luna, hol den Ball! … Bring ihn ins Bächle! Brav!', 'Bleib, Luna, hol den Ball! … Bring ihn zu Mia! Brav!'], certa: 0,
        porque: ['Isso: "hol" = busca, "Bring ihn zu Mia" = leva até a Mia, e "brav!" no fim.', '"ins Bächle" = para dentro do Bächle: a bola voltaria para a água.', '"Bleib" = fica: ela não pode ficar e buscar ao mesmo tempo.'],
        opcoesGlosa: ['Vai, Luna, busca a bola! … Leva pra Mia! Muito bem!', 'Vai, Luna, busca a bola! … Leva pro Bächle! Muito bem!', 'Fica, Luna, busca a bola! … Leva pra Mia! Muito bem!'] }),
    },
  },
  {
    id: 'jonas-dank', npc: 'jonas-hoffmann', lingua: 'de', modalidade: 'ouvir', cena: 'pai chegando com o saco de pães, aliviado e bem-humorado',
    nivel: {
      A0: V({ fala: 'Danke! Ich bin Jonas, Mias Papa. Wir wohnen oben, über Ihnen.', glosa: 'Obrigado! Eu sou o Jonas, o pai da Mia. A gente mora em cima, acima de você.', ensina: ['de.A0.apresentar', 'de.A0.saudar'], pergunta: 'Quem é ele?',
        opcoes: ['O pai da Mia, que mora no andar de cima', 'O pai da Mia, que mora na casa ao lado', 'O pai da Mia, que está de visita na cidade'], certa: 0,
        porque: ['Isso: "Mias Papa" e "Wir wohnen oben, über Ihnen".', '"oben, über Ihnen" = em cima, acima de você; ao lado seria "nebenan".', '"Wir wohnen oben" = a gente mora em cima: são vizinhos, não visita.'] }),
      B1: V({ fala: 'Mensch, danke! Ohne Sie wäre der Ball jetzt in der Dreisam. Ich bin übrigens Jonas, Mias Vater – wir wohnen direkt über Ihnen, im dritten Stock. Mia, sag danke!', glosa: 'Nossa, obrigado! Sem você a bola estaria agora no rio Dreisam. Aliás, eu sou o Jonas, pai da Mia; a gente mora bem acima de você, no terceiro andar. Mia, diz obrigada!', ensina: ['de.A0.apresentar', 'de.A0.du'], pergunta: 'Onde eles moram, e o que teria acontecido sem você?',
        opcoes: ['No 3º andar, bem acima de você; a bola teria ido parar no rio Dreisam', 'No 3º andar, bem acima de você; a Mia teria caído no rio Dreisam', 'No 3º andar do prédio ao lado; a bola teria ido parar no rio Dreisam'], certa: 0,
        porque: ['Isso: "direkt über Ihnen, im dritten Stock" e "wäre der Ball jetzt in der Dreisam".', 'Quem iria para o rio era a bola ("der Ball"), não a Mia.', '"direkt über Ihnen" = bem acima de você, no seu prédio; ao lado seria "nebenan".'] }),
    },
  },
  {
    id: 'jonas-bitte', npc: 'jonas-hoffmann', lingua: 'de', modalidade: 'ouvir', cena: 'de avental, apressado, mas gentil',
    nivel: {
      A0: V({ fala: 'Guten Morgen! Ich muss zum Markt, zum Brezelstand. Bringen Sie Mia um zehn zum Stand? Bitte keine Schokolade!', glosa: 'Bom dia! Eu preciso ir para a feira, para a banca de Brezel. Você leva a Mia às dez até a banca? Por favor, nada de chocolate!', ensina: ['de.A1.favor', 'de.A0.saudar'], pergunta: 'O que o Jonas pede?',
        opcoes: ['Levar a Mia à banca dele às dez, sem chocolate', 'Levar a Mia à banca dele às dez e comprar chocolate', 'Levar a Mia à escola às dez, sem chocolate'], certa: 0,
        porque: ['Isso: "Bringen Sie Mia um zehn zum Stand?" e "keine Schokolade".', '"keine Schokolade" = nada de chocolate.', 'Ele fala da banca ("zum Stand") na feira ("Markt"), não de escola ("Schule").'] }),
      B1: V({ fala: 'Morgen! Sagen Sie, könnten Sie mir einen Gefallen tun? Ich stehe heute am Brezelstand auf dem Münstermarkt, und Mias Oma ist krank. Könnten Sie Mia gegen zehn vorbeibringen? Und bitte keine Süßigkeiten vor dem Mittagessen, sonst isst sie nichts.', glosa: 'Bom dia! Diga, você poderia me fazer um favor? Hoje eu fico na banca de Brezel do Münstermarkt, e a avó da Mia está doente. Você poderia trazer a Mia lá pelas dez? E, por favor, nada de doce antes do almoço, senão ela não come nada.', ensina: ['de.A1.favor'], pergunta: 'O que ele pede, e por quê?',
        opcoes: ['Levar a Mia à banca lá pelas dez, porque a avó está doente; doce só depois do almoço', 'Levar a Mia à banca lá pelas dez, porque a avó está doente; um doce antes do almoço', 'Levar a Mia à casa da avó lá pelas dez, porque ela está doente; doce só depois do almoço'], certa: 0,
        porque: ['Isso: "gegen zehn vorbeibringen", "Mias Oma ist krank" e "keine Süßigkeiten vor dem Mittagessen".', '"keine Süßigkeiten vor dem Mittagessen" = nada de doce antes do almoço.', '"vorbeibringen" é trazê-la à banca dele ("am Brezelstand"); a avó doente é o motivo, não o destino.'] }),
    },
  },
  {
    id: 'mia-warum', npc: 'mia-hoffmann', lingua: 'de', modalidade: 'falar', cena: 'pulando por cima do Bächle, curiosa',
    nivel: {
      A0: V({ fala: 'Mia: „Warum ist da Wasser in der Straße?“', glosa: 'Mia: "Por que tem água na rua?"', ensina: ['de.A1.porque'], pergunta: 'Responda à Mia.',
        opcoes: ['Das ist ein Bächle. Früher war das Wasser für die Feuerwehr.', 'Das ist ein Bächle. Früher war das Wasser für die Fische.', 'Das ist ein Bächle. Es regnet heute.'], certa: 0,
        porque: ['Isso: antigamente ("früher") a água dos Bächle servia para apagar incêndios ("Feuerwehr" = bombeiros).', 'Os Bächle não eram para criar peixe ("Fische"); a água servia para apagar incêndios.', '"Es regnet" = está chovendo; a água do Bächle corre mesmo sem chuva.'],
        opcoesGlosa: ['É um Bächle. Antigamente a água era para os bombeiros.', 'É um Bächle. Antigamente a água era para os peixes.', 'É um Bächle. Hoje está chovendo.'] }),
      B1: V({ fala: 'Mia: „Warum fließt hier überall Wasser durch die Straßen? Papa sagt, das hat einen Grund, aber er weiß ihn nicht mehr.“', glosa: 'Mia: "Por que corre água pelas ruas em todo lugar? O papai diz que tem um motivo, mas ele não lembra mais."', ensina: ['de.A1.porque'], pergunta: 'Explique à Mia com "weil".',
        opcoes: ['Weil man früher mit dem Wasser Feuer gelöscht hat.', 'Weil man früher hat mit dem Wasser Feuer gelöscht.', 'Weil man früher mit dem Wasser Fische gefangen hat.'], certa: 0,
        porque: ['Isso: depois de "weil", o verbo conjugado vai para o fim: "… Feuer gelöscht hat".', 'A ideia está certa, mas depois de "weil" o "hat" vai para o fim: "… Feuer gelöscht hat".', '"Fische gefangen" = pescou; os Bächle levavam água para apagar incêndios, não para pescar.'],
        opcoesGlosa: ['Porque antigamente se apagava fogo com essa água.', 'Porque antigamente se apagava fogo com essa água (ordem errada).', 'Porque antigamente se pescava nessa água.'] }),
    },
  },
  {
    id: 'mia-spiel', npc: 'mia-hoffmann', lingua: 'de', modalidade: 'ouvir', cena: 'brincando no meio da feira, olhos espertos',
    nivel: {
      A0: V({ fala: 'Ich sehe was, was du nicht siehst, und das ist gelb!', glosa: 'Eu vejo uma coisa que você não vê, e ela é amarela!', ensina: ['de.A0.cores', 'de.A0.du'], pergunta: 'Na banca à frente há tomates, abóboras amarelas e uvas azuis. O que a Mia vê?',
        opcoes: ['As abóboras amarelas', 'Os tomates vermelhos', 'As uvas azuis'], certa: 0,
        porque: ['Isso: "gelb" = amarelo.', '"gelb" = amarelo; vermelho é "rot".', '"gelb" = amarelo; azul é "blau".'] }),
      B1: V({ fala: 'Ich sehe was, was du nicht siehst: Es ist rot, man kann es essen, aber es ist kein Obst – und die Frau mit dem Hut verkauft es.', glosa: 'Eu vejo uma coisa que você não vê: é vermelha, dá para comer, mas não é fruta, e a mulher de chapéu vende.', ensina: ['de.A0.cores', 'de.A0.du'], pergunta: 'Há morangos, pimentões vermelhos na banca da mulher de chapéu e um guarda-chuva vermelho. O que é?',
        opcoes: ['Os pimentões vermelhos da mulher de chapéu', 'Os morangos', 'O guarda-chuva vermelho'], certa: 0,
        porque: ['Isso: vermelho, de comer ("man kann es essen"), não é fruta ("kein Obst") e quem vende é "die Frau mit dem Hut".', 'Morango é fruta, e ela disse "kein Obst".', 'Guarda-chuva não se come: "man kann es essen".'] }),
    },
  },
  {
    id: 'nein-sagen', npc: 'mia-hoffmann', lingua: 'de', modalidade: 'falar', cena: 'puxando sua mão para a banca de chocolate, com cara de pidona',
    nivel: {
      A0: V({ fala: 'Mia: „Bitte, bitte! Schokolade!“', glosa: 'Mia: "Por favor, por favor! Chocolate!"', ensina: ['de.A0.du'], pergunta: 'Diga não com carinho e distraia a Mia.',
        opcoes: ['Nein, Mia, keine Schokolade. Schau mal, die Tauben!', 'Ja, Mia, keine Schokolade. Schau mal, die Tauben!', 'Nein, Mia, du bist böse. Keine Schokolade!'], certa: 0,
        porque: ['Isso: um "não" claro e carinhoso, e uma distração ("Schau mal" = olha só).', '"Ja" = sim: ela entenderia que pode.', 'Recusa, mas chama a Mia de malvada ("böse"): com criança, recuse com carinho.'],
        opcoesGlosa: ['Não, Mia, nada de chocolate. Olha só, os pombos!', 'Sim, Mia, nada de chocolate. Olha só, os pombos!', 'Não, Mia, você é malvada. Nada de chocolate!'] }),
      B1: V({ fala: 'Mia: „Bitte, bitte, nur ein ganz kleines Stück! Papa merkt das doch gar nicht.“', glosa: 'Mia: "Por favor, só um pedacinho! O papai nem vai perceber."', ensina: ['de.A0.du', 'de.A1.desculpa'], pergunta: 'Recuse com carinho, explique e proponha outra coisa.',
        opcoes: ['Tut mir leid, Mia, dein Papa hat Nein gesagt. Lass uns nach dem Mittagessen zusammen eine aussuchen!', 'Tut mir leid, Mia, dein Papa hat Ja gesagt. Lass uns nach dem Mittagessen zusammen eine aussuchen!', 'Tut mir leid, Mia, dein Papa hat Nein gesagt. Lass uns vor dem Mittagessen zusammen eine aussuchen!'], certa: 0,
        porque: ['Isso: lembra o combinado ("hat Nein gesagt") e promete para depois do almoço ("nach dem Mittagessen").', 'O pai disse não ("Nein"), não sim ("Ja").', '"vor dem Mittagessen" = antes do almoço: justo o que o pai pediu para evitar.'],
        opcoesGlosa: ['Sinto muito, Mia, seu pai disse não. Depois do almoço a gente escolhe um junto!', 'Sinto muito, Mia, seu pai disse sim. Depois do almoço a gente escolhe um junto!', 'Sinto muito, Mia, seu pai disse não. Antes do almoço a gente escolhe um junto!'] }),
    },
  },
  {
    id: 'apfel-kaufen', lingua: 'de', modalidade: 'falar', cena: 'feirante de frutas, voz alta e simpática',
    nivel: {
      A0: V({ fala: 'Verkäufer: „Äpfel! Zwei Stück, ein Euro!“', glosa: 'Feirante: "Maçãs! Duas por um euro!"', ensina: ['de.A0.preco'], pergunta: 'Compre duas maçãs, uma para a Mia e uma para você.',
        opcoes: ['Zwei Äpfel, bitte. Hier, ein Euro.', 'Zwei Äpfel, bitte. Hier, elf Euro.', 'Zehn Äpfel, bitte. Hier, ein Euro.'], certa: 0,
        porque: ['Isso: duas maçãs, um euro ("ein Euro").', '"elf" = onze; o preço é "ein Euro".', '"Zehn" = dez: por um euro ele dá duas.'],
        opcoesGlosa: ['Duas maçãs, por favor. Aqui, um euro.', 'Duas maçãs, por favor. Aqui, onze euros.', 'Dez maçãs, por favor. Aqui, um euro.'] }),
      B1: V({ fala: 'Verkäufer: „Die roten sind süß, die grünen eher sauer. Zwei Stück für einen Euro.“ Mia flüstert: „Ich mag es süß!“', glosa: 'Feirante: "As vermelhas são doces, as verdes mais azedas. Duas por um euro." A Mia cochicha: "Eu gosto de doce!"', ensina: ['de.A0.preco', 'de.A0.cores'], pergunta: 'Peça duas das que a Mia vai gostar e pague.',
        opcoes: ['Zwei rote, bitte – die süßen. Hier, ein Euro.', 'Zwei grüne, bitte – die süßen. Hier, ein Euro.', 'Zwei rote, bitte – die sauren. Hier, ein Euro.'], certa: 0,
        porque: ['Isso: as vermelhas ("rote") são as doces ("süß").', 'As verdes ("grüne") são as azedas, não as doces.', 'As vermelhas são doces; "sauer" = azedo.'],
        opcoesGlosa: ['Duas vermelhas, por favor, as doces. Aqui, um euro.', 'Duas verdes, por favor, as doces. Aqui, um euro.', 'Duas vermelhas, por favor, as azedas. Aqui, um euro.'] }),
    },
  },
  {
    id: 'entschuldigung', npc: 'jonas-hoffmann', lingua: 'de', modalidade: 'falar', cena: 'vê a boca da Mia suja de chocolate; sobrancelha levantada, mais divertido que bravo',
    nivel: {
      A0: V({ fala: 'Jonas: „Mia, ist das Schokolade?“', glosa: 'Jonas: "Mia, isso é chocolate?"', ensina: ['de.A1.desculpa'], pergunta: 'Peça desculpa ao Jonas.',
        opcoes: ['Tut mir leid! Nächstes Mal keine Schokolade.', 'Tut mir leid! Nächstes Mal mehr Schokolade.', 'Kein Problem! Nächstes Mal keine Schokolade.'], certa: 0,
        porque: ['Isso: "Tut mir leid" = sinto muito, e a promessa para a próxima.', '"mehr Schokolade" = mais chocolate: o contrário do combinado.', '"Kein Problem" = sem problema: quem diz isso é quem desculpa, não quem pede desculpa.'],
        opcoesGlosa: ['Sinto muito! Da próxima vez, nada de chocolate.', 'Sinto muito! Da próxima vez, mais chocolate.', 'Sem problema! Da próxima vez, nada de chocolate.'] }),
      B1: V({ fala: 'Jonas: „Na, Mia, du hast ja einen ganz braunen Mund … Hatten wir nicht gesagt: keine Süßigkeiten vor dem Mittagessen?“', glosa: 'Jonas: "Ora, Mia, você está com a boca toda marrom… A gente não tinha combinado: nada de doce antes do almoço?"', ensina: ['de.A1.desculpa'], pergunta: 'Assuma, peça desculpa e combine para a próxima.',
        opcoes: ['Das war meine Schuld, tut mir leid. Sie hat so lieb gebettelt – nächstes Mal halte ich mich dran.', 'Das war Mias Schuld, tut mir leid. Sie hat so lieb gebettelt – nächstes Mal halte ich mich dran.', 'Das war meine Schuld, tut mir leid. Sie hat so lieb gebettelt – nächstes Mal kaufe ich zwei.'], certa: 0,
        porque: ['Isso: assume ("meine Schuld"), pede desculpa e promete cumprir o combinado ("halte ich mich dran").', 'Pôr a culpa na Mia ("Mias Schuld") não é pedir desculpa: quem comprou foi você.', '"kaufe ich zwei" = compro dois: o contrário do combinado.'],
        opcoesGlosa: ['Foi culpa minha, desculpa. Ela pediu com tanto jeitinho; da próxima vez eu cumpro o combinado.', 'Foi culpa da Mia, desculpa. Ela pediu com tanto jeitinho; da próxima vez eu cumpro o combinado.', 'Foi culpa minha, desculpa. Ela pediu com tanto jeitinho; da próxima vez eu compro dois.'] }),
    },
  },
  {
    id: 'jonas-plan', npc: 'jonas-hoffmann', lingua: 'de', modalidade: 'ouvir', cena: 'cochichando na escada, para a Mia não ouvir; animado',
    nivel: {
      A0: V({ fala: 'Psst! Mia hat am Freitag Geburtstag. Sie liebt Sterne. Gehen wir am Abend auf den Schlossberg? Wir brauchen ein Fernglas.', glosa: 'Psiu! A Mia faz aniversário na sexta. Ela ama estrelas. Vamos à noite ao Schlossberg? A gente precisa de um binóculo.', ensina: ['de.A1.ceu'], pergunta: 'Qual é o plano?',
        opcoes: ['Sexta à noite, subir o Schlossberg pelo aniversário da Mia; falta um binóculo', 'Sexta de manhã, subir o Schlossberg pelo aniversário da Mia; falta um binóculo', 'Sexta à noite, subir o Schlossberg pelo aniversário da Mia; falta um bolo'], certa: 0,
        porque: ['Isso: "am Freitag", "am Abend auf den Schlossberg" e "Wir brauchen ein Fernglas".', '"am Abend" = à noite; estrela não se vê de manhã.', '"Fernglas" = binóculo; bolo seria "Kuchen".'] }),
      B1: V({ fala: 'Psst, Mia darf das nicht hören: Sie wird am Freitag acht und wünscht sich nichts mehr, als einmal den Saturn zu sehen. Wollen wir abends mit ihr auf den Schlossberg? Der Wetterbericht sagt, der Himmel bleibt klar. Nur ein Fernglas fehlt uns noch.', glosa: 'Psiu, a Mia não pode ouvir: ela faz oito anos na sexta e o que mais quer é ver Saturno uma vez. Vamos com ela à noite ao Schlossberg? A previsão diz que o céu fica aberto. Só falta um binóculo.', ensina: ['de.A1.ceu', 'de.A2.planejar'], pergunta: 'O que a Mia quer, e o que ainda falta?',
        opcoes: ['Ver Saturno; o céu vai estar aberto e só falta um binóculo', 'Ver Saturno; o céu vai estar fechado e só falta um binóculo', 'Ver a Lua; o céu vai estar aberto e só falta um binóculo'], certa: 0,
        porque: ['Isso: "den Saturn zu sehen", "der Himmel bleibt klar" e "Nur ein Fernglas fehlt uns noch".', '"klar" = limpo, aberto.', 'Ela quer ver Saturno ("den Saturn"); a Lua é "der Mond".'] }),
    },
  },
  {
    id: 'fernglas-leihen', npc: 'herr-brandt', lingua: 'de', modalidade: 'falar', cena: 'no antiquário, entre caixas; um binóculo de latão na vitrine',
    nivel: {
      A0: V({ fala: 'Im Schaufenster liegt ein altes Fernglas.', glosa: 'Na vitrine há um binóculo antigo.', ensina: ['de.A1.pedir', 'de.A1.ceu'], pergunta: 'Peça o binóculo emprestado ao Herr Brandt.',
        opcoes: ['Haben Sie vielleicht ein Fernglas für Freitag? Ich bringe es zurück.', 'Haben Sie vielleicht ein Fernglas für Freitag? Ich behalte es.', 'Sie haben vielleicht ein Fernglas für Freitag.'], certa: 0,
        porque: ['Isso: pede com "Haben Sie vielleicht…?" e promete devolver ("Ich bringe es zurück").', '"Ich behalte es" = eu fico com ele: isso não é empréstimo.', 'Com o verbo no 2º lugar vira afirmação ("o senhor talvez tenha"), não pedido.'],
        opcoesGlosa: ['O senhor teria um binóculo para sexta? Eu devolvo.', 'O senhor teria um binóculo para sexta? Eu fico com ele.', 'O senhor talvez tenha um binóculo para sexta.'] }),
      B1: V({ fala: 'Herr Brandt: „Das Fernglas? Das ist von 1920, eigentlich unverkäuflich … Wofür brauchen Sie es denn?“', glosa: 'Herr Brandt: "O binóculo? É de 1920, na verdade não está à venda… Para que você precisa dele?"', ensina: ['de.A1.ceu', 'de.A2.planejar'], pergunta: 'Explique para que é e prometa cuidar bem.',
        opcoes: ['Für Mias Geburtstag – wir wollen am Freitag abends den Saturn sehen. Ich passe gut darauf auf und bringe es Samstag zurück.', 'Für Mias Geburtstag – wir wollen am Freitag abends den Saturn sehen. Ich passe gut darauf auf und verkaufe es Samstag.', 'Für Mias Geburtstag – wir wollen am Freitag abends den Saturn hören. Ich passe gut darauf auf und bringe es Samstag zurück.'], certa: 0,
        porque: ['Isso: diz o motivo, promete cuidado ("passe gut darauf auf") e a data de devolução ("bringe es Samstag zurück").', '"verkaufe es" = vendo: ele acabou de dizer que nem está à venda.', 'Planeta se vê ("sehen"), não se ouve ("hören").'],
        opcoesGlosa: ['Para o aniversário da Mia: queremos ver Saturno sexta à noite. Eu cuido bem e devolvo no sábado.', 'Para o aniversário da Mia: queremos ver Saturno sexta à noite. Eu cuido bem e vendo no sábado.', 'Para o aniversário da Mia: queremos ouvir Saturno sexta à noite. Eu cuido bem e devolvo no sábado.'] }),
    },
  },
  {
    id: 'sternkarte', lingua: 'de', modalidade: 'ler', cena: 'mapa do céu impresso pelo Jonas, iluminado pela lanterna do celular',
    nivel: {
      A0: V({ fala: 'Heute Abend: Saturn – im Süden, links vom Mond.', glosa: 'Hoje à noite: Saturno, no sul, à esquerda da Lua.', ensina: ['de.A1.ceu', 'de.A0.direcoes'], pergunta: 'Onde procurar Saturno?',
        opcoes: ['No sul, à esquerda da Lua', 'No sul, à direita da Lua', 'No norte, à esquerda da Lua'], certa: 0,
        porque: ['Isso: "im Süden" = no sul, "links vom Mond" = à esquerda da Lua.', '"links" = esquerda; direita seria "rechts".', '"Süden" = sul; norte seria "Norden".'] }),
      B1: V({ fala: 'Sternkarte für heute, 20 Uhr: Der Saturn steht tief im Südwesten, etwa zwei Handbreit links unterhalb des Mondes. Mit bloßem Auge ein heller, ruhiger Punkt – erst im Fernglas wirkt er leicht länglich.', glosa: 'Mapa do céu de hoje, 20h: Saturno está baixo no sudoeste, uns dois palmos à esquerda e abaixo da Lua. A olho nu, um ponto claro e firme; só no binóculo parece um pouco alongado.', ensina: ['de.A1.ceu', 'de.A0.direcoes'], pergunta: 'Onde procurar, e o que esperar no binóculo?',
        opcoes: ['Baixo no sudoeste, à esquerda e abaixo da Lua; no binóculo, um ponto um pouco alongado', 'Baixo no sudoeste, à esquerda e abaixo da Lua; no binóculo, os anéis bem nítidos', 'Alto no sudoeste, à esquerda e acima da Lua; no binóculo, um ponto um pouco alongado'], certa: 0,
        porque: ['Isso: "tief im Südwesten", "links unterhalb des Mondes" e "wirkt er leicht länglich".', 'O mapa avisa que só parece "leicht länglich" (um pouco alongado): anéis nítidos pedem telescópio.', '"tief" = baixo, e "unterhalb" = abaixo.'] }),
    },
  },
  {
    id: 'saturn-ringe', npc: 'mia-hoffmann', lingua: 'de', modalidade: 'falar', cena: 'de olho no binóculo, maravilhada, falando sem parar',
    nivel: {
      A0: V({ fala: 'Mia: „Ist das der Saturn? Woraus sind die Ringe?“', glosa: 'Mia: "Aquilo é Saturno? De que são feitos os anéis?"', ensina: ['de.A1.ceu'], pergunta: 'Responda à Mia.',
        opcoes: ['Aus Eis und Steinen!', 'Aus Feuer und Gas!', 'Aus Gold und Silber!'], certa: 0,
        porque: ['Isso: os anéis de Saturno são de gelo, com poeira e rocha.', 'Fogo não: os anéis são de gelo ("Eis").', 'Ouro e prata não: são pedaços de gelo e rocha.'],
        opcoesGlosa: ['De gelo e pedras!', 'De fogo e gás!', 'De ouro e prata!'] }),
      B1: V({ fala: 'Mia: „Wow, ich sehe ihn! Wie groß sind die Ringe? Größer als Freiburg?“', glosa: 'Mia: "Uau, estou vendo! Que tamanho têm os anéis? Maiores que Freiburg?"', ensina: ['de.A1.ceu', 'de.A2.comparar'], pergunta: 'Responda com uma comparação.',
        opcoes: ['Viel größer! Die Ringe sind mehr als zwanzigmal so breit wie die Erde, aber ganz dünn.', 'Viel kleiner! Die Ringe sind mehr als zwanzigmal so breit wie die Erde, aber ganz dünn.', 'Viel größer! Die Ringe sind mehr als zwanzigmal so breit wie die Erde, und ganz dick.'], certa: 0,
        porque: ['Isso: os anéis principais têm uns 270 mil km de ponta a ponta (mais de 20 Terras), mas em geral só dezenas de metros de espessura.', '"kleiner" = menor, e a mesma frase diz que são 20 vezes mais largos que a Terra.', '"dick" = grosso: para o tamanho, os anéis são finíssimos.'],
        opcoesGlosa: ['Muito maiores! Os anéis são mais de vinte vezes mais largos que a Terra, mas bem finos.', 'Muito menores! Os anéis são mais de vinte vezes mais largos que a Terra, mas bem finos.', 'Muito maiores! Os anéis são mais de vinte vezes mais largos que a Terra, e bem grossos.'] }),
    },
  },
]

export const famLineFor = (edgeId: string): PilotLine | undefined => FAM_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

const FIM: Record<string, string> = {
  ball: 'Agora você sabe quem mora em cima. A Mia vai lembrar de como a bola voltou.',
  markt: 'O Jonas lembra do que aconteceu na feira, e a Brezel por conta da casa fica na sua Casa.',
  sterne: 'A Mia vai lembrar desta noite. E ela quer conhecer uma astrônoma de verdade.',
}

export const FAMILIA_PACK: StoryPack = {
  id: 'familia-hoffmann', items: FAM_ITEMS, npcs: FAM_NPCS, bonds: [FAM_BOND],
  saudacoes: { [FAM_BOND.id]: FAM_GREETINGS }, fatos: FAM_FATOS, memoria: FAM_MEMORIA,
  story: id => {
    const ch = FAM_BOND.capitulos.find(c => c.quest === id)
    const def = ch && famQuest(ch.quest)
    return ch && def ? { id, def, lineFor: famLineFor, fim: FIM[ch.id], vinculo: { bond: FAM_BOND, capitulo: ch.id } } : null
  },
}
