// Frente "vínculos, família e vizinhos" (DC-14: "um amigo que propõe um negócio"; "permitir discordâncias,
// negociação e reparação"). Nico Brugger, entregador de bicicleta da esquina. Três capítulos:
//   1. Um pneu furado na Dreisam: vocês se conhecem consertando a bicicleta (oficina, instruções do kit,
//      Fabricação, ou levar a entrega dele).
//   2. A ideia do Nico: um Kaffeerad, café vendido de bicicleta, e ele quer você de sócio porque você fala
//      com os turistas. Aceitar, recusar com carinho, ou apontar o furo do plano (a licença): ele se irrita,
//      e vocês fazem as pazes, ou deixam esfriar e ele mesmo pede desculpa depois.
//   3. O primeiro dia do Kaffeerad: turistas franceses e o fiscal da prefeitura. Quem tem a licença mostra
//      e fica; quem não tem muda vinte metros, para o terreno da universidade.
// O negócio é do Nico: nada de renda diária nem sociedade com dinheiro (patrimônio é da frente casa). O que
// fica é a amizade, o cartão de café e a foto. Nico, a turista e o fiscal são ficção; os lugares são reais.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { BondDef, Greeting } from '../bonds'
import type { PilotLine } from '../pilotLines'
import type { Fala, Npc, StoryPack } from '../stories'

export const NICO_NPCS: Record<string, Npc> = {
  'nico-brugger': { nome: 'Nico Brugger', papel: 'entregador de bicicleta, mora na esquina', lingua: 'de' },
  'viz-touristin': { nome: 'Madame Girard', papel: 'turista de Montréal', lingua: 'fr' },
  'viz-ordnungsamt': { nome: 'Herr Rombach', papel: 'fiscal da prefeitura (Ordnungsamt)', lingua: 'de' },
}

export const NICO_ITEMS: ItemDef[] = [
  { id: 'viz-vertrag', kind: 'documento', nome: 'Serviettenvertrag', glosa: 'contrato no guardanapo: "Nico & Co., sócio das línguas"', origem: 'nico-brugger', usos: ['viz-eroeffnung'], raridade: 'incomum', protegido: true, unico: true },
  { id: 'viz-genehmigung', kind: 'documento', nome: 'Sondernutzungserlaubnis', glosa: 'licença da prefeitura para vender na praça', origem: 'viz-ordnungsamt', usos: ['viz-eroeffnung'], raridade: 'incomum', protegido: true, unico: true },
  { id: 'viz-kaffeekarte', kind: 'lembranca', nome: 'Kaffeekarte von Nico', glosa: 'cartão do Kaffeerad: "café para sempre, por conta da casa"', origem: 'nico-brugger', usos: [], raridade: 'incomum', unico: true },
  { id: 'viz-foto-kaffeerad', kind: 'lembranca', nome: 'Foto: das Kaffeerad am ersten Tag', glosa: 'foto do Kaffeerad no primeiro dia, com o Nico de avental', origem: 'nico-brugger', usos: [], raridade: 'comum', unico: true },
]

export const NICO_BOND: BondDef = {
  id: 'viz-nico',
  npc: 'nico-brugger',
  nome: 'Nico, o amigo da bicicleta',
  tipo: 'amigo',
  lingua: 'de',
  gosta: ['bicicleta', 'café forte', 'ideias novas', 'a Brezel do Jonas'],
  limites: ['não pega dinheiro emprestado de amigo', 'se você disser não, ele não insiste'],
  conhecidos: ['jonas-hoffmann', 'frau-keller'],
  capitulos: [
    { id: 'platten', quest: 'viz-platten', titulo: 'Um pneu furado na Dreisam', convite: 'Um rapaz de capacete xinga na ciclovia da Dreisam: o pneu da bicicleta de entregas furou.', iniciativa: 'npc' },
    { id: 'idee', quest: 'viz-idee', titulo: 'A ideia do Nico', convite: 'O Nico manda mensagem: "Café? Tenho uma ideia e preciso de você."', requer: ['platten'], depoisDe: 1, iniciativa: 'npc' },
    { id: 'eroeffnung', quest: 'viz-eroeffnung', titulo: 'O primeiro dia do Kaffeerad', convite: 'O Nico: "Amanhã às oito, Platz der Alten Synagoge. Vem?"', requer: ['idee'], depoisDe: 1, iniciativa: 'npc' },
  ],
}

export const NICO_GREETINGS: Record<Greeting, Fala> = {
  primeira: { de: 'Hey! Hast du kurz Zeit?', pt: 'Ei! Tem um minutinho?' },
  reencontro: { de: 'Da bist du ja! Lange nicht gesehen. Kaffee?', pt: 'Olha você aí! Quanto tempo. Café?' },
  'depois-recusa': { de: 'Alles gut, ein andermal.', pt: 'Tudo bem, fica para outra vez.' },
  'depois-capitulo': { de: 'Das war ein Tag, oder?', pt: 'Que dia, hein?' },
  rotina: { de: 'Ich muss los, drei Lieferungen bis zehn. Bis später!', pt: 'Tenho que ir, três entregas até as dez. Até mais!' },
}

export const NICO_MEMORIA: Record<string, Record<string, Fala>> = {
  'nico-brugger': {
    'viz-geholfen': { de: 'Ohne dich wäre ich zu spät gekommen. Der nächste Kaffee geht auf mich!', pt: 'Sem você eu teria chegado atrasado. O próximo café é por minha conta!' },
    'viz-lieferung': { de: 'Die Kundin in der Wiehre hat gefragt, wer du bist. Ich habe gesagt: mein Kollege!', pt: 'A cliente da Wiehre perguntou quem era você. Eu disse: meu colega!' },
    'viz-partner': { de: 'Partner! Ich habe schon ein Schild gemalt: „Kaffeerad Nico & Co."', pt: 'Sócio! Já pintei a placa: "Kaffeerad Nico & Cia."' },
    'viz-ehrlich': { de: 'Du hattest recht mit der Genehmigung. Danke, dass du ehrlich warst.', pt: 'Você tinha razão sobre a licença. Obrigado por ter sido sincero.' },
    'viz-nein': { de: 'Kein Problem! Freunde bleiben Freunde. Und du bist mein erster Kunde.', pt: 'Sem problema! Amigos continuam amigos. E você é meu primeiro cliente.' },
    'viz-ueberlegt': { de: 'Überleg in Ruhe. Das Kaffeerad läuft nicht weg.', pt: 'Pensa com calma. O Kaffeerad não vai fugir.' },
    'viz-streit': { de: 'Sorry wegen neulich. Ich war nervös wegen dem Kaffeerad. Du hattest ja nicht unrecht.', pt: 'Desculpa pelo outro dia. Eu estava nervoso por causa do Kaffeerad. Você não estava errado.' },
    'viz-erster-tag': { de: 'Die Franzosen von gestern kommen morgen wieder, wegen dir!', pt: 'Os franceses de ontem vão voltar amanhã, por sua causa!' },
    'viz-umzug': { de: 'Am Uni-Gelände läuft es sogar besser. Glück gehabt, oder?', pt: 'No terreno da universidade está vendendo até melhor. Deu sorte, né?' },
  },
  'jonas-hoffmann': {
    'soube:viz-nico:idee': { de: 'Nico will ein Kaffeerad? Dann soll er meine Brezeln verkaufen!', pt: 'O Nico quer um Kaffeerad? Então ele tem que vender as minhas Brezeln!' },
  },
  'frau-keller': {
    'soube:viz-nico:eroeffnung': { de: 'Am Platz der Alten Synagoge gibt es jetzt Kaffee vom Fahrrad. Ist das Ihr Freund?', pt: 'Agora tem café de bicicleta na Platz der Alten Synagoge. É o seu amigo?' },
  },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const de = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
const fr = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'fr', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const lembra = (fato: string) => ({ npc: 'nico-brugger', fato })
const R = 'de-altstadt'

export function nicoQuests(): QuestDef[] {
  return [
    {
      id: 'viz-platten', version: 1, titulo: 'Um pneu furado na Dreisam', casa: R, inicio: 'dreisam', fins: ['fim'],
      nos: [
        {
          id: 'dreisam', regiao: R, lugar: 'ciclovia da Dreisam', objetivo: 'Um rapaz com uma bicicleta de entregas parou xingando. Descobrir o que houve.',
          ajuda: H('Ele precisa de ajuda com a bicicleta.', 'Ele está agachado ao lado da roda de trás.', 'Ouça o que furou e a que horas ele tem entrega.', '"ein Platten" = um pneu furado; "um zehn" = às dez.', 'Ouça com legenda, ou só olhe a roda.'),
          saidas: [
            ...comAjuda({ id: 'viz-nico', acao: 'ouvir' as const, texto: 'Perguntar se ele precisa de ajuda', npc: 'nico-brugger', para: 'hilfe', desafio: de('ouvir', 'entender o problema e a pressa de alguém') }, 'Ouvir o Nico, com legenda'),
            { id: 'hinsehen', acao: 'examinar', texto: 'Olhar a roda: o pneu de trás está murcho, e ele olha o relógio toda hora', para: 'hilfe' },
          ],
        },
        {
          id: 'hilfe', regiao: R, lugar: 'ciclovia da Dreisam', checkpoint: true, objetivo: 'Ajudar o Nico a não perder a entrega das dez.',
          ajuda: H('Dá para consertar ou para entregar no lugar dele.', 'Há uma oficina de bicicletas logo ali, na ponte.', 'Pedir um kit de remendo, ou levar o pacote.', '"Flickzeug" = kit de remendo; "Luftpumpe" = bomba.', 'Vá até a oficina.'),
          saidas: [
            { id: 'werkstatt-gehen', acao: 'perguntar', texto: 'Correr até a oficina de bicicletas da ponte', para: 'werkstatt' },
            { id: 'selbst-flicken', acao: 'trabalhar', texto: 'Remendar você mesmo, com o jeito que pegou na bancada (Fabricação 1)', skill: { id: 'fabricacao', nivel: 1 }, treina: ['fabricacao'], para: 'fim', lembra: lembra('viz-geholfen') },
            { id: 'lieferung', acao: 'entregar', texto: 'Levar a entrega dele de bonde até a Wiehre enquanto ele empurra a bicicleta', para: 'fim', lembra: lembra('viz-lieferung') },
          ],
        },
        {
          id: 'werkstatt', regiao: R, lugar: 'oficina de bicicletas na ponte da Dreisam', checkpoint: true, objetivo: 'Conseguir bomba e kit de remendo.',
          ajuda: H('Peça o que falta para o pneu.', 'A mecânica está no balcão.', 'Diga que o amigo furou o pneu e peça o kit.', '"Haben Sie Flickzeug?" = a senhora tem kit de remendo?; "einen Platten" = um pneu furado.', 'Escolha a frase com "Flickzeug" e "Platten", ou aponte o pneu.'),
          saidas: [
            ...comAjuda({ id: 'viz-werkstatt', acao: 'perguntar' as const, texto: 'Pedir o kit de remendo', para: 'flicken', desafio: de('falar', 'pedir o que falta numa loja, com o motivo') }, 'Pedir o kit, com frase-modelo'),
            { id: 'zeigen', acao: 'examinar', texto: 'Apontar o pneu e fazer cara de socorro: a mecânica ri e empresta a bomba e o kit', para: 'flicken' },
          ],
        },
        {
          id: 'flicken', regiao: R, lugar: 'ciclovia da Dreisam', checkpoint: true, objetivo: 'Remendar a câmara de ar.',
          ajuda: H('O kit tem instruções.', 'Estão no verso da caixinha.', 'Procure a ordem dos passos.', '"erst" = primeiro; "dann" = depois; "Schlauch" = câmara de ar; "Loch" = furo.', 'Leia com glosas, ou só segure a bicicleta.'),
          saidas: [
            ...comAjuda({ id: 'viz-flicken', acao: 'ler' as const, texto: 'Ler as instruções e remendar junto com ele', treina: ['fabricacao'], para: 'fim', lembra: lembra('viz-geholfen'), desafio: de('ler', 'seguir instruções de conserto') }, 'Ler as instruções com glosas'),
            { id: 'nico-macht', acao: 'trabalhar', texto: 'Segurar a bicicleta enquanto o Nico remenda', para: 'fim', lembra: lembra('viz-geholfen') },
          ],
        },
        { id: 'fim', regiao: R, lugar: 'ciclovia da Dreisam', objetivo: 'O Nico chegou a tempo. Ele anota seu número: "Ich heiße Nico. Kaffee, diese Woche?"', saidas: [] },
      ],
    },
    {
      id: 'viz-idee', version: 1, titulo: 'A ideia do Nico', casa: R, inicio: 'cafe', fins: ['fim'],
      nos: [
        {
          id: 'cafe', regiao: R, lugar: 'café da Augustinerplatz', objetivo: 'O Nico está animado e desenhando num guardanapo. Ouvir a ideia.',
          ajuda: H('É uma ideia de negócio.', 'Ele mostra o guardanapo.', 'Ouça o que ele quer vender, onde, e por que precisa de você.', '"Kaffeerad" = bicicleta de café; "Was hältst du davon?" = o que você acha?', 'Ouça com legenda, ou só escute sorrindo.'),
          saidas: [
            ...comAjuda({ id: 'viz-idee-hoeren', acao: 'ouvir' as const, texto: 'Ouvir a ideia do Nico', npc: 'nico-brugger', para: 'plan', desafio: de('ouvir', 'entender uma proposta e por que ela inclui você') }, 'Ouvir o Nico, com legenda'),
            { id: 'nicken', acao: 'examinar', texto: 'Só escutar, concordando com a cabeça', para: 'plan' },
          ],
        },
        {
          id: 'plan', regiao: R, lugar: 'café da Augustinerplatz', checkpoint: true, objetivo: 'Olhar o plano no guardanapo antes de responder.',
          ajuda: H('Todo plano tem um ponto fraco.', 'O guardanapo está na mesa.', 'Procure o que tem pontos de interrogação.', '"Genehmigung" = licença; "später" = depois.', 'Leia com glosas, ou responda sem ler.'),
          saidas: [
            ...comAjuda({ id: 'viz-serviette', acao: 'ler' as const, texto: 'Ler o guardanapo', para: 'antwort', marca: ['viz-luecke'], treina: ['investigacao'], desafio: de('ler', 'achar o ponto fraco de um plano') }, 'Ler o guardanapo com glosas'),
            { id: 'nicht-lesen', acao: 'examinar', texto: 'Responder sem ler o guardanapo', para: 'antwort' },
          ],
        },
        {
          id: 'antwort', regiao: R, lugar: 'café da Augustinerplatz', checkpoint: true, objetivo: 'Responder ao Nico. Qualquer resposta é válida: ele não insiste.',
          ajuda: H('Você pode aceitar, recusar ou dizer o que te preocupa.', 'O Nico espera, mexendo o café.', 'Se leu o guardanapo, sabe o que falta no plano.', '"Ich bin dabei" = tô dentro; "leider nicht" = infelizmente não; "aber" = mas.', 'Escolha a resposta com frase-modelo.'),
          saidas: [
            ...comAjuda({ id: 'viz-antwort-ja', acao: 'combinar' as const, texto: 'Aceitar ser sócio das línguas', npc: 'nico-brugger', para: 'formular', op: 'viz-vertrag', dar: { 'viz-vertrag': 1 }, lembra: lembra('viz-partner'), desafio: de('falar', 'aceitar uma proposta e dizer o que você assume') }, 'Aceitar, com frase-modelo'),
            { id: 'handschlag', acao: 'combinar', texto: 'Só apertar a mão dele, sorrindo', npc: 'nico-brugger', para: 'formular', op: 'viz-vertrag', dar: { 'viz-vertrag': 1 }, lembra: lembra('viz-partner') },
            ...comAjuda({ id: 'viz-bedenken', acao: 'perguntar' as const, texto: 'Dizer que a ideia é boa, mas falta a licença', npc: 'nico-brugger', flags: ['viz-luecke'], para: 'streit', desafio: de('falar', 'discordar com educação e dar o motivo') }, 'Apontar o problema, com frase-modelo'),
            ...comAjuda({ id: 'viz-nein', acao: 'perguntar' as const, texto: 'Recusar com carinho', npc: 'nico-brugger', para: 'fim', lembra: lembra('viz-nein'), desafio: de('falar', 'recusar sem magoar') }, 'Recusar, com frase-modelo'),
            { id: 'ueberlegen', acao: 'examinar', texto: 'Dizer que vai pensar', para: 'fim', lembra: lembra('viz-ueberlegt') },
          ],
        },
        {
          id: 'streit', regiao: R, lugar: 'café da Augustinerplatz', checkpoint: true, objetivo: 'O Nico ficou bravo: "Immer diese Bedenken! Du klingst wie mein Vater." Fazer as pazes, ou deixar esfriar.',
          ajuda: H('Ele não está bravo com você; está nervoso com o plano.', 'Ele cruzou os braços.', 'Peça desculpa pelo tom e explique por que falou.', '"Tut mir leid" = desculpa; "weil" = porque.', 'Escolha a frase com frase-modelo, ou deixe esfriar.'),
          saidas: [
            ...comAjuda({ id: 'viz-versoehnen', acao: 'perguntar' as const, texto: 'Pedir desculpa pelo tom e explicar', npc: 'nico-brugger', para: 'formular', op: 'viz-vertrag', dar: { 'viz-vertrag': 1 }, lembra: lembra('viz-ehrlich'), desafio: de('falar', 'reparar um mal-estar sem retirar o que disse') }, 'Fazer as pazes, com frase-modelo'),
            { id: 'abkuehlen', acao: 'examinar', texto: 'Deixar esfriar: mudar de assunto e combinar outro café', para: 'fim', lembra: lembra('viz-streit') },
          ],
        },
        {
          id: 'formular', regiao: R, lugar: 'Bürgeramt, Basler Straße', checkpoint: true, objetivo: 'O Nico quer deixar a licença "para depois". Ler o formulário da prefeitura, ou deixar como ele quer.',
          ajuda: H('Sem licença, não pode vender na praça.', 'O formulário está no balcão.', 'Procure o que precisa anexar.', '"Genehmigung" = licença; "erlaubt" = permitido; "beilegen" = anexar.', 'Leia com glosas, ou deixe para depois.'),
          saidas: [
            ...comAjuda({ id: 'viz-formular', acao: 'ler' as const, texto: 'Ler o formulário e preencher com ele', para: 'fim', op: 'viz-gen', dar: { 'viz-genehmigung': 1 }, desafio: de('ler', 'entender um formulário e o que anexar') }, 'Ler o formulário com glosas'),
            { id: 'spaeter', acao: 'examinar', texto: 'Deixar a licença para depois, como o Nico quer', para: 'fim' },
          ],
        },
        { id: 'fim', regiao: R, lugar: 'café da Augustinerplatz', objetivo: 'O Nico paga o café. Seja qual for a resposta, ele já está falando do primeiro dia.', saidas: [] },
      ],
    },
    {
      id: 'viz-eroeffnung', version: 1, titulo: 'O primeiro dia do Kaffeerad', casa: R, inicio: 'platz', fins: ['fim'],
      nos: [
        {
          id: 'platz', regiao: R, linguas: ['fr'], lugar: 'Platz der Alten Synagoge, 8h', objetivo: 'Primeiro dia do Kaffeerad. Uma turista francesa tenta pedir, e o Nico não fala francês.',
          ajuda: H('Ela quer café, mas não consegue pedir.', 'Ela está na frente da bicicleta, com o marido.', 'Cumprimente e pergunte o que ela quer.', '"Bonjour" = bom dia; "Qu’est-ce que je vous sers ?" = o que vai ser?', 'Escolha a frase com frase-modelo, ou aponte o cardápio.'),
          saidas: [
            ...comAjuda({ id: 'viz-touristen', acao: 'perguntar' as const, texto: 'Atender os turistas em francês', npc: 'viz-touristin', para: 'amt', lembra: lembra('viz-erster-tag'), desafio: fr('falar', 'atender um cliente que não fala a língua local') }, 'Atender, com frase-modelo'),
            { id: 'schuerze', acao: 'trabalhar', texto: 'Vestir o avental de sócio e servir junto com o Nico', requer: { 'viz-vertrag': 1 }, para: 'amt', lembra: lembra('viz-erster-tag') },
            { id: 'karte-zeigen', acao: 'examinar', texto: 'Apontar o cardápio: os turistas pedem por mímica', para: 'amt' },
          ],
        },
        {
          id: 'amt', regiao: R, lugar: 'Platz der Alten Synagoge', checkpoint: true, objetivo: 'Um fiscal da prefeitura se aproxima da bicicleta.',
          ajuda: H('Ele quer saber da licença.', 'Ele está com um tablet na mão.', 'Se vocês têm a licença, mostrem; se não, ouça o que ele sugere.', '"verboten" = proibido; "erlaubt" = permitido; "zwanzig Meter weiter" = vinte metros adiante.', 'Ouça com legenda, ou peça desculpa e mude de lugar.'),
          saidas: [
            { id: 'genehmigung-zeigen', acao: 'entregar', texto: 'Mostrar a licença que vocês preencheram', requer: { 'viz-genehmigung': 1 }, para: 'fim', op: 'viz-fim', dar: { 'viz-kaffeekarte': 1, 'viz-foto-kaffeerad': 1 } },
            ...comAjuda({ id: 'viz-ordnungsamt', acao: 'ouvir' as const, texto: 'Ouvir o fiscal', npc: 'viz-ordnungsamt', para: 'umzug', desafio: de('ouvir', 'entender uma regra e a saída que oferecem') }, 'Ouvir o fiscal, com legenda'),
            { id: 'entschuldigen', acao: 'examinar', texto: 'Pedir desculpa e empurrar a bicicleta para longe', para: 'umzug' },
          ],
        },
        {
          id: 'umzug', regiao: R, lugar: 'terreno da universidade, ao lado da praça', checkpoint: true, objetivo: 'Mudar o Kaffeerad vinte metros, para o terreno da universidade.',
          ajuda: H('Ali é outro dono.', 'É logo ali, na frente do KG II.', 'Empurre a bicicleta.', '"Uni-Gelände" = terreno da universidade.', 'Empurre a bicicleta.'),
          saidas: [{ id: 'zur-uni', acao: 'trabalhar', texto: 'Empurrar o Kaffeerad até o terreno da universidade', para: 'fim', op: 'viz-fim', dar: { 'viz-kaffeekarte': 1, 'viz-foto-kaffeerad': 1 }, lembra: lembra('viz-umzug') }],
        },
        { id: 'fim', regiao: R, lugar: 'Platz der Alten Synagoge', objetivo: 'Fim do primeiro dia: 41 cafés. O Nico te dá um cartão: "Kaffee für immer, aufs Haus."', saidas: [] },
      ],
    },
  ]
}

export const nicoQuest = (id: string) => nicoQuests().find(q => q.id === id)

const V = (x: PilotLine['nivel']['A0']) => x

export const NICO_LINES: PilotLine[] = [
  {
    id: 'viz-nico', npc: 'nico-brugger', lingua: 'de', modalidade: 'ouvir', cena: 'irritado com o pneu, aliviado quando alguém para; olha o relógio',
    nivel: {
      A0: V({ fala: 'Mist! Ein Platten! Kannst du mir helfen? Ich muss um zehn liefern.', glosa: 'Droga! Um pneu furado! Você pode me ajudar? Tenho que entregar às dez.', ensina: ['de.A1.fahrrad', 'de.A0.du'], pergunta: 'O que aconteceu?',
        opcoes: ['O pneu furou e ele tem entrega às dez', 'A corrente quebrou e ele tem entrega às dez', 'O pneu furou e ele tem entrega às duas'], certa: 0,
        porque: ['Isso: "ein Platten" e "um zehn".', '"Platten" é pneu furado; corrente seria "Kette".', '"zehn" = dez; duas seria "zwei".'] }),
      B1: V({ fala: 'So ein Mist, schon wieder ein Platten! Hinten ist der Reifen komplett leer, und um zehn muss ich in der Wiehre sein. Kannst du mir kurz helfen? Ich heiße übrigens Nico.', glosa: 'Que droga, outro pneu furado! O pneu de trás está totalmente vazio, e às dez eu tenho que estar na Wiehre. Você pode me dar uma mão? Aliás, eu me chamo Nico.', ensina: ['de.A1.fahrrad', 'de.A0.du', 'de.A1.favor'], pergunta: 'Qual pneu furou, e onde ele precisa estar?',
        opcoes: ['O de trás; na Wiehre às dez', 'O da frente; na Wiehre às dez', 'O de trás; na Wiehre ao meio-dia'], certa: 0,
        porque: ['Isso: "Hinten ist der Reifen komplett leer" e "um zehn … in der Wiehre".', '"hinten" = atrás; da frente seria "vorne".', '"um zehn" = às dez; meio-dia seria "mittags".'] }),
    },
  },
  {
    id: 'viz-werkstatt', lingua: 'de', modalidade: 'falar', cena: 'oficina cheia, cheiro de borracha',
    nivel: {
      A0: V({ fala: 'Fahrradwerkstatt an der Dreisam. Die Mechanikerin schaut Sie an.', glosa: 'Oficina de bicicletas na Dreisam. A mecânica olha para você.', ensina: ['de.A1.fahrrad'], pergunta: 'Peça um kit de remendo: seu amigo furou o pneu.',
        opcoes: ['Entschuldigung, haben Sie Flickzeug? Mein Freund hat einen Platten.', 'Entschuldigung, haben Sie Flickzeug? Mein Freund hat einen Reifen.', 'Entschuldigung, verkaufen Sie Fahrräder? Mein Freund hat einen Platten.'], certa: 0,
        porque: ['Isso: o pedido ("Flickzeug") e o motivo ("einen Platten").', '"einen Reifen" = um pneu: todo mundo tem; o problema é o pneu furado, "Platten".', 'Você não quer comprar uma bicicleta, só o kit.'],
        opcoesGlosa: ['Com licença, a senhora tem kit de remendo? Meu amigo furou o pneu.', 'Com licença, a senhora tem kit de remendo? Meu amigo tem um pneu.', 'Com licença, a senhora vende bicicletas? Meu amigo furou o pneu.'] }),
      B1: V({ fala: 'In der Werkstatt an der Dreisam ist viel los. Die Mechanikerin wischt sich die Hände ab: „Was kann ich für Sie tun?"', glosa: 'Na oficina da Dreisam o movimento é grande. A mecânica limpa as mãos: "Em que posso ajudar?"', ensina: ['de.A1.fahrrad', 'de.A1.favor'], pergunta: 'Explique a pressa e peça bomba e kit emprestados.',
        opcoes: ['Mein Freund hat einen Platten und muss gleich liefern. Könnten Sie uns kurz eine Luftpumpe und Flickzeug leihen?', 'Mein Freund hat einen Platten und muss gleich liefern. Könnten Sie uns kurz ein neues Fahrrad leihen?', 'Mein Freund hat einen Platten und muss gleich liefern. Könnten Sie uns morgen eine Luftpumpe leihen?'], certa: 0,
        porque: ['Isso: o motivo, a pressa e o pedido educado com "Könnten Sie".', 'Um remendo resolve; pedir uma bicicleta nova é demais.', '"morgen" = amanhã: a entrega é daqui a pouco.'],
        opcoesGlosa: ['Meu amigo furou o pneu e tem uma entrega já. A senhora poderia nos emprestar rapidinho uma bomba e um kit de remendo?', 'Meu amigo furou o pneu e tem uma entrega já. A senhora poderia nos emprestar rapidinho uma bicicleta nova?', 'Meu amigo furou o pneu e tem uma entrega já. A senhora poderia nos emprestar uma bomba amanhã?'] }),
    },
  },
  {
    id: 'viz-flicken', lingua: 'de', modalidade: 'ler', cena: 'instruções impressas no verso da caixinha do kit',
    nivel: {
      A0: V({ fala: 'Erst den Schlauch herausnehmen. Dann das Loch suchen. Dann den Flicken aufkleben.', glosa: 'Primeiro tirar a câmara de ar. Depois procurar o furo. Depois colar o remendo.', ensina: ['de.A1.fahrrad', 'de.A1.instrucoes'], pergunta: 'O que se faz primeiro?',
        opcoes: ['Tirar a câmara de ar', 'Colar o remendo', 'Procurar o furo'], certa: 0,
        porque: ['Isso: "Erst den Schlauch herausnehmen".', 'Colar vem por último: "Dann den Flicken aufkleben".', 'Procurar o furo é o segundo passo, depois do "erst".'] }),
      B1: V({ fala: 'Anleitung: Erst den Schlauch vorsichtig herausnehmen und etwas aufpumpen. Dann das Loch suchen – im Wasser sieht man Blasen. Die Stelle anrauen, Kleber dünn auftragen, fünf Minuten warten und dann den Flicken fest andrücken.', glosa: 'Instruções: primeiro tire a câmara de ar com cuidado e encha um pouco. Depois procure o furo: na água aparecem bolhas. Lixe o lugar, passe uma camada fina de cola, espere cinco minutos e então aperte bem o remendo.', ensina: ['de.A1.fahrrad', 'de.A1.instrucoes'], pergunta: 'Depois de passar a cola, o que fazer?',
        opcoes: ['Esperar cinco minutos e só então apertar o remendo', 'Apertar o remendo logo, antes de a cola secar', 'Esperar cinco minutos e encher o pneu'], certa: 0,
        porque: ['Isso: "fünf Minuten warten und dann den Flicken fest andrücken".', 'O texto manda esperar: "fünf Minuten warten".', 'Depois da espera vem o remendo, não a bomba.'] }),
    },
  },
  {
    id: 'viz-idee-hoeren', npc: 'nico-brugger', lingua: 'de', modalidade: 'ouvir', cena: 'empolgado, falando rápido, desenhando no guardanapo',
    nivel: {
      A0: V({ fala: 'Ich habe eine Idee: ein Kaffeerad! Kaffee vom Fahrrad, an der Uni. Du sprichst so viele Sprachen. Machst du mit?', glosa: 'Tenho uma ideia: um Kaffeerad! Café vendido de bicicleta, na universidade. Você fala tantas línguas. Topa entrar?', ensina: ['de.A0.du'], pergunta: 'O que o Nico propõe?',
        opcoes: ['Vender café numa bicicleta, na universidade, com você', 'Consertar bicicletas na universidade, com você', 'Vender café numa bicicleta, na estação, com você'], certa: 0,
        porque: ['Isso: "Kaffee vom Fahrrad, an der Uni".', 'É café, não conserto: "Kaffeerad", "Kaffee vom Fahrrad".', '"an der Uni" = na universidade.'] }),
      B1: V({ fala: 'Hör mal, ich habe seit Monaten eine Idee: ein Kaffeerad am Platz der Alten Synagoge. Studenten, Touristen, alle wollen Kaffee! Ich mache den Kaffee, und du redest mit den Touristen – du sprichst ja Französisch und Portugiesisch. Was hältst du davon?', glosa: 'Escuta, faz meses que eu tenho uma ideia: um Kaffeerad na Platz der Alten Synagoge. Estudantes, turistas, todo mundo quer café! Eu faço o café, e você fala com os turistas: você fala francês e português. O que você acha?', ensina: ['de.A0.du', 'de.A2.idee'], pergunta: 'Por que ele quer você no negócio?',
        opcoes: ['Porque você fala com os turistas em várias línguas', 'Porque você sabe fazer café', 'Porque você tem dinheiro para a bicicleta'], certa: 0,
        porque: ['Isso: "du redest mit den Touristen – du sprichst ja Französisch und Portugiesisch".', 'Quem faz o café é ele: "Ich mache den Kaffee".', 'Ele não fala de dinheiro; ele quer as suas línguas.'] }),
    },
  },
  {
    id: 'viz-serviette', lingua: 'de', modalidade: 'ler', cena: 'guardanapo rabiscado a caneta, com uma mancha de café',
    nivel: {
      A0: V({ fala: 'Kaffeerad: Espresso 2 Euro, Cappuccino 3 Euro. Platz der Alten Synagoge. Genehmigung???', glosa: 'Kaffeerad: espresso 2 euros, cappuccino 3 euros. Platz der Alten Synagoge. Licença???', ensina: ['de.A0.preco'], pergunta: 'O que ainda está em aberto no plano?',
        opcoes: ['A licença, com três pontos de interrogação', 'O preço do cappuccino', 'O lugar da bicicleta'], certa: 0,
        porque: ['Isso: "Genehmigung???" = licença???', 'O cappuccino tem preço: "3 Euro".', 'O lugar está escrito: "Platz der Alten Synagoge".'] }),
      B1: V({ fala: 'Plan Kaffeerad (Entwurf): Espresso 2 Euro, Cappuccino 3 Euro, Brezel von Jonas 1,50 Euro. Standort: Platz der Alten Synagoge, Mo–Fr 8–14 Uhr. Startkapital: Rad gebraucht 900 Euro, Maschine 400 Euro. Genehmigung von der Stadt??? – später.', glosa: 'Plano Kaffeerad (rascunho): espresso 2 euros, cappuccino 3 euros, Brezel do Jonas 1,50 euro. Lugar: Platz der Alten Synagoge, seg a sex, 8h às 14h. Capital inicial: bicicleta usada 900 euros, máquina 400 euros. Licença da prefeitura??? Depois.', ensina: ['de.A0.preco', 'de.A2.idee'], pergunta: 'O que o Nico deixou para depois?',
        opcoes: ['A licença da prefeitura', 'Comprar a máquina de café', 'Combinar as Brezeln com o Jonas'], certa: 0,
        porque: ['Isso: "Genehmigung von der Stadt??? – später".', 'A máquina já tem preço no plano: "Maschine 400 Euro".', 'As Brezeln já estão no cardápio: "Brezel von Jonas".'] }),
    },
  },
  {
    id: 'viz-antwort-ja', npc: 'nico-brugger', lingua: 'de', modalidade: 'falar', cena: 'esperançoso, segurando a respiração',
    nivel: {
      A0: V({ fala: 'Nico wartet und lächelt.', glosa: 'O Nico espera e sorri.', ensina: ['de.A1.convite'], pergunta: 'Aceite a proposta.',
        opcoes: ['Gern! Ich mache mit.', 'Gern! Ich mache nicht mit.', 'Leider nicht! Ich mache mit.'], certa: 0,
        porque: ['Isso: "Gern" (com prazer) e "Ich mache mit" (eu entro).', '"nicht mit" = não entro: contradiz o "Gern".', '"Leider nicht" = infelizmente não: contradiz o "mache mit".'],
        opcoesGlosa: ['Com prazer! Eu entro.', 'Com prazer! Eu não entro.', 'Infelizmente não! Eu entro.'] }),
      B1: V({ fala: 'Nico rührt in seinem Kaffee und wartet. „Und? Ehrlich, du musst nicht."', glosa: 'O Nico mexe o café e espera. "E aí? Sério, você não é obrigado."', ensina: ['de.A1.convite', 'de.A2.idee'], pergunta: 'Aceite e diga o que você assume.',
        opcoes: ['Gern, ich bin dabei! Ich übernehme die Touristen und kümmere mich um die Genehmigung.', 'Gern, ich bin dabei! Ich übernehme den Kaffee, und du redest mit den Touristen.', 'Gern, ich bin dabei! Aber die Touristen sind mir egal.'], certa: 0,
        porque: ['Isso: "ich bin dabei" e você assume as línguas e a papelada.', 'Ao contrário: ele faz o café e quer você com os turistas.', 'Os turistas são justamente o seu papel no negócio.'],
        opcoesGlosa: ['Com prazer, tô dentro! Eu fico com os turistas e cuido da licença.', 'Com prazer, tô dentro! Eu fico com o café, e você fala com os turistas.', 'Com prazer, tô dentro! Mas não ligo para os turistas.'] }),
    },
  },
  {
    id: 'viz-bedenken', npc: 'nico-brugger', lingua: 'de', modalidade: 'falar', cena: 'animado demais para ouvir críticas',
    nivel: {
      A0: V({ fala: 'Nico zeigt stolz auf die Serviette.', glosa: 'O Nico aponta orgulhoso para o guardanapo.', ensina: ['de.A0.du'], pergunta: 'Diga que a ideia é boa, mas falta a licença.',
        opcoes: ['Die Idee ist super, aber du brauchst eine Genehmigung.', 'Die Idee ist super, aber du brauchst ein Fahrrad.', 'Die Idee ist schlecht. Du brauchst eine Genehmigung.'], certa: 0,
        porque: ['Isso: elogio primeiro, depois o "aber" com o problema.', 'Bicicleta ele tem; o que falta é a "Genehmigung".', 'Chamar a ideia de ruim magoa: o problema é só a licença.'],
        opcoesGlosa: ['A ideia é ótima, mas você precisa de uma licença.', 'A ideia é ótima, mas você precisa de uma bicicleta.', 'A ideia é ruim. Você precisa de uma licença.'] }),
      B1: V({ fala: 'Nico tippt auf die Serviette: „Das ist der Plan. Perfekt, oder?"', glosa: 'O Nico bate no guardanapo: "Esse é o plano. Perfeito, né?"', ensina: ['de.A2.argumentar', 'de.A2.idee'], pergunta: 'Discorde com educação: a licença não pode ficar para depois.',
        opcoes: ['Ich finde die Idee gut, aber ich glaube, dass wir zuerst eine Genehmigung brauchen, weil die Stadt sonst das Rad wegschickt.', 'Ich finde die Idee gut, aber ich glaube, dass wir zuerst mehr Brezeln brauchen, weil die Stadt sonst das Rad wegschickt.', 'Die Idee ist Quatsch, weil die Stadt sonst das Rad wegschickt.'], certa: 0,
        porque: ['Isso: "Ich finde … gut, aber", "ich glaube, dass" e o motivo com "weil".', 'O furo do plano é a licença, não as Brezeln.', '"Quatsch" = besteira: o motivo está certo, mas o tom fecha a conversa.'],
        opcoesGlosa: ['Eu acho a ideia boa, mas acho que primeiro precisamos de uma licença, porque senão a prefeitura manda a bicicleta embora.', 'Eu acho a ideia boa, mas acho que primeiro precisamos de mais Brezeln, porque senão a prefeitura manda a bicicleta embora.', 'A ideia é besteira, porque senão a prefeitura manda a bicicleta embora.'] }),
    },
  },
  {
    id: 'viz-versoehnen', npc: 'nico-brugger', lingua: 'de', modalidade: 'falar', cena: 'braços cruzados, magoado, mas querendo ser convencido',
    nivel: {
      A0: V({ fala: 'Nico ist sauer. Er schaut weg.', glosa: 'O Nico está bravo. Ele olha para o lado.', ensina: ['de.A1.desculpa'], pergunta: 'Peça desculpa e diga que quer ajudar.',
        opcoes: ['Tut mir leid. Ich will dir helfen!', 'Tut mir leid. Ich will nicht helfen!', 'Meine Schuld? Mach es doch allein!'], certa: 0,
        porque: ['Isso: "Tut mir leid" e o que você quer de verdade: ajudar.', '"nicht helfen" = não ajudar: o contrário.', 'Isso piora a briga.'],
        opcoesGlosa: ['Desculpa. Eu quero te ajudar!', 'Desculpa. Eu não quero ajudar!', 'Culpa minha? Faz sozinho, então!'] }),
      B1: V({ fala: 'Nico verschränkt die Arme: „Immer diese Bedenken! Du klingst wie mein Vater."', glosa: 'O Nico cruza os braços: "Sempre essas preocupações! Você parece o meu pai."', ensina: ['de.A1.desculpa', 'de.A2.argumentar'], pergunta: 'Peça desculpa pelo tom, sem retirar o que disse.',
        opcoes: ['Tut mir leid, das klang zu negativ. Ich sage das, weil ich will, dass dein Kaffeerad lange bleibt. Ich helfe dir mit dem Formular.', 'Tut mir leid, das klang zu negativ. Ich sage das, weil ich will, dass dein Kaffeerad schnell schließt. Ich helfe dir mit dem Formular.', 'Tut mir leid, aber das ist dein Problem.'], certa: 0,
        porque: ['Isso: desculpa pelo tom, o motivo com "weil" e uma ajuda concreta.', '"schnell schließt" = feche logo: o oposto do que você quer.', 'Pedir desculpa e jogar o problema nele não repara nada.'],
        opcoesGlosa: ['Desculpa, soou negativo demais. Eu falo isso porque quero que o seu Kaffeerad dure. Eu te ajudo com o formulário.', 'Desculpa, soou negativo demais. Eu falo isso porque quero que o seu Kaffeerad feche logo. Eu te ajudo com o formulário.', 'Desculpa, mas o problema é seu.'] }),
    },
  },
  {
    id: 'viz-nein', npc: 'nico-brugger', lingua: 'de', modalidade: 'falar', cena: 'esperançoso; aceita bem a recusa',
    nivel: {
      A0: V({ fala: 'Nico schaut Sie an. „Und?"', glosa: 'O Nico olha para você. "E aí?"', ensina: ['de.A1.convite'], pergunta: 'Recuse com carinho e prometa ser cliente.',
        opcoes: ['Leider nicht, aber ich komme jeden Tag zum Kaffee!', 'Leider nicht, und ich komme nie zum Kaffee!', 'Gern, und ich komme jeden Tag zum Kaffee!'], certa: 0,
        porque: ['Isso: "Leider nicht" e uma promessa gentil.', '"nie" = nunca: magoa à toa.', '"Gern" = com prazer: isso é aceitar.'],
        opcoesGlosa: ['Infelizmente não, mas venho tomar café todo dia!', 'Infelizmente não, e nunca venho tomar café!', 'Com prazer, e venho tomar café todo dia!'] }),
      B1: V({ fala: 'Nico wartet. „Sag ruhig, wenn du keine Lust hast. Ich bin nicht beleidigt."', glosa: 'O Nico espera. "Pode falar se não estiver a fim. Não vou ficar ofendido."', ensina: ['de.A1.convite', 'de.A2.idee'], pergunta: 'Recuse sem magoar: elogie a ideia e explique.',
        opcoes: ['Ich finde die Idee wirklich gut, aber leider nicht für mich: Ich habe schon genug Projekte. Ich bin aber dein erster Kunde!', 'Ich finde die Idee wirklich gut, aber leider nicht für mich: Ich habe schon genug Projekte. Ich bin aber dein erster Konkurrent!', 'Ich finde die Idee wirklich gut, aber leider nicht für mich: Ich habe keine Lust auf dich.'], certa: 0,
        porque: ['Isso: elogio, "leider nicht", o motivo e uma promessa de amigo.', '"Konkurrent" = concorrente: péssima promessa.', 'O motivo ofende a pessoa, não a proposta.'],
        opcoesGlosa: ['Acho a ideia muito boa, mas infelizmente não é para mim: já tenho projetos demais. Mas sou o seu primeiro cliente!', 'Acho a ideia muito boa, mas infelizmente não é para mim: já tenho projetos demais. Mas sou o seu primeiro concorrente!', 'Acho a ideia muito boa, mas infelizmente não é para mim: não estou a fim de você.'] }),
    },
  },
  {
    id: 'viz-formular', lingua: 'de', modalidade: 'ler', cena: 'formulário oficial da prefeitura, letra miúda',
    nivel: {
      A0: V({ fala: 'Verkauf auf dem Platz: nur mit Genehmigung erlaubt. Gebühr: 30 Euro pro Monat.', glosa: 'Venda na praça: permitida só com licença. Taxa: 30 euros por mês.', ensina: ['de.A1.placas', 'de.A0.preco'], pergunta: 'O que o formulário diz?',
        opcoes: ['Vender na praça só com licença, que custa 30 euros por mês', 'Vender na praça é sempre proibido', 'Vender na praça só com licença, que custa 30 euros por dia'], certa: 0,
        porque: ['Isso: "nur mit Genehmigung erlaubt" e "30 Euro pro Monat".', '"erlaubt" = permitido, com licença.', '"pro Monat" = por mês.'] }),
      B1: V({ fala: 'Antrag auf Sondernutzungserlaubnis. Der Verkauf von Speisen und Getränken auf öffentlichen Flächen ist nur mit Genehmigung erlaubt. Bitte beilegen: Lageplan, Foto des Fahrzeugs, Nachweis Hygieneschulung. Gebühr: 30 Euro pro Monat. Bearbeitungszeit: ca. drei Wochen.', glosa: 'Pedido de licença de uso especial. A venda de comida e bebida em área pública só é permitida com licença. Anexar: planta do local, foto do veículo, comprovante de curso de higiene. Taxa: 30 euros por mês. Prazo: cerca de três semanas.', ensina: ['de.A1.placas', 'de.A2.idee'], pergunta: 'O que precisa anexar?',
        opcoes: ['Planta do local, foto da bicicleta e o curso de higiene', 'Planta do local, foto do Nico e o curso de higiene', 'Só a foto da bicicleta; o resto sai em três semanas'], certa: 0,
        porque: ['Isso: "Lageplan, Foto des Fahrzeugs, Nachweis Hygieneschulung".', 'A foto é do veículo ("Fahrzeug"), não do dono.', 'Três semanas é o prazo da prefeitura, não um anexo.'] }),
    },
  },
  {
    id: 'viz-touristen', npc: 'viz-touristin', lingua: 'fr', modalidade: 'falar', cena: 'turista simpática e perdida, com um mapa na mão',
    nivel: {
      A0: V({ fala: 'Bonjour ! Euh… un café ? Le monsieur ne parle pas français…', glosa: 'Bom dia! Hã… um café? O moço não fala francês…', ensina: ['fr.A0.saudar'], pergunta: 'Cumprimente e pergunte o que o marido dela quer.',
        opcoes: ['Bonjour, madame ! Un café, et pour monsieur ?', 'Au revoir, madame ! Un café, et pour monsieur ?', 'Merci, madame ! Un café, et pour monsieur ?'], certa: 0,
        porque: ['Isso: "Bonjour" para cumprimentar e a pergunta pelo marido.', '"Au revoir" = tchau: ela acabou de chegar.', '"Merci" = obrigado: ainda não há do que agradecer.'],
        opcoesGlosa: ['Bom dia, senhora! Um café, e para o senhor?', 'Tchau, senhora! Um café, e para o senhor?', 'Obrigado, senhora! Um café, e para o senhor?'] }),
      B1: V({ fala: 'Bonjour ! On voudrait deux cafés, mais le monsieur au vélo ne parle pas français… Vous pouvez nous aider ?', glosa: 'Bom dia! A gente queria dois cafés, mas o moço da bicicleta não fala francês… Você pode ajudar?', ensina: ['fr.A0.saudar', 'fr.A2.servir'], pergunta: 'Atenda: pergunte se eles querem espresso ou cappuccino.',
        opcoes: ['Bonjour, madame ! Bien sûr. Qu’est-ce que je vous sers : un expresso ou un cappuccino ?', 'Bonjour, madame ! Bien sûr. Qu’est-ce que je vous sers : un vélo ou un cappuccino ?', 'Merci, madame ! Désolé, je ne vous sers pas.'], certa: 0,
        porque: ['Isso: "Qu’est-ce que je vous sers" e as duas opções do cardápio.', '"un vélo" = uma bicicleta: não está à venda.', '"je ne vous sers pas" = não vou atender vocês.'],
        opcoesGlosa: ['Bom dia, senhora! Claro. O que vai ser: um espresso ou um cappuccino?', 'Bom dia, senhora! Claro. O que vai ser: uma bicicleta ou um cappuccino?', 'Obrigado, senhora! Desculpe, não vou atender vocês.'] }),
    },
  },
  {
    id: 'viz-ordnungsamt', npc: 'viz-ordnungsamt', lingua: 'de', modalidade: 'ouvir', cena: 'fiscal firme, mas gentil; não quer multar ninguém no primeiro dia',
    nivel: {
      A0: V({ fala: 'Hier ist Verkauf verboten. Ohne Genehmigung geht das nicht. Zwanzig Meter weiter, an der Uni, ist es erlaubt.', glosa: 'Aqui é proibido vender. Sem licença não dá. Vinte metros adiante, na universidade, é permitido.', ensina: ['de.A1.placas'], pergunta: 'O que o fiscal diz?',
        opcoes: ['Ali é proibido sem licença; vinte metros adiante, na universidade, pode', 'Ali é sempre proibido, e eles têm que pagar multa', 'Ali pode, mas só depois das duas'], certa: 0,
        porque: ['Isso: "verboten", "ohne Genehmigung" e "an der Uni … erlaubt".', 'Ele não fala de multa; ele mostra onde pode.', 'Ele não fala de horário.'] }),
      B1: V({ fala: 'Guten Tag. Ohne Genehmigung ist der Verkauf auf dem Platz leider verboten. Ich schreibe heute keinen Bußgeldbescheid, weil Sie zum ersten Mal hier sind. Aber zwanzig Meter weiter beginnt das Uni-Gelände – fragen Sie dort beim Studierendenwerk, da ist es oft erlaubt.', glosa: 'Bom dia. Sem licença, a venda na praça infelizmente é proibida. Hoje eu não vou multar, porque é a primeira vez de vocês aqui. Mas vinte metros adiante começa o terreno da universidade: perguntem lá no Studierendenwerk, ali muitas vezes é permitido.', ensina: ['de.A1.placas', 'de.A2.idee'], pergunta: 'Por que não tem multa, e o que ele sugere?',
        opcoes: ['É a primeira vez; perguntar no Studierendenwerk, ali do lado', 'Ele esqueceu o talão; perguntar no Studierendenwerk', 'É a primeira vez; voltar amanhã com dinheiro para a multa'], certa: 0,
        porque: ['Isso: "weil Sie zum ersten Mal hier sind" e "fragen Sie dort beim Studierendenwerk".', 'O motivo é a primeira vez, não um talão esquecido.', 'Ele não vai multar; ele sugere mudar de lugar.'] }),
    },
  },
]

export const nicoLineFor = (edgeId: string): PilotLine | undefined => NICO_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

const FIM: Record<string, string> = {
  platten: 'O Nico tem o seu número agora. A Frau Keller viu vocês na Dreisam.',
  idee: 'Seja qual for a sua resposta, o Nico vai lembrar. O Jonas já ficou sabendo da ideia.',
  eroeffnung: 'O cartão de café e a foto ficam na sua Casa. O Nico vai lembrar deste dia.',
}

export const NICO_PACK: StoryPack = {
  id: 'vizinhos-nico', items: NICO_ITEMS, npcs: NICO_NPCS, bonds: [NICO_BOND],
  saudacoes: { [NICO_BOND.id]: NICO_GREETINGS }, memoria: NICO_MEMORIA,
  story: id => {
    const ch = NICO_BOND.capitulos.find(c => c.quest === id)
    const def = ch && nicoQuest(ch.quest)
    return ch && def ? { id, def, lineFor: nicoLineFor, fim: FIM[ch.id], vinculo: { bond: NICO_BOND, capitulo: ch.id } } : null
  },
}
