// Frente "casa, imóveis e patrimônio" (DC-11/DC-12): procurar apartamento em Freiburg.
// Atividade que vale até para quem já fala alemão: achar casa numa cidade universitária disputada.
// Três anúncios com trocas reais (Altbau charmoso e disputado; Neubau prático e sem charme; a mansarda no
// prédio da vizinha, que só aparece se você perguntar a ela) e um anúncio-golpe que dá para cair (perde
// dinheiro de verdade) ou desmascarar lendo com atenção. A língua é a ferramenta: decifrar abreviações
// de anúncio, entender a corretora na visita lotada, perguntar o que pesa no bolso, ler a papelada.
// O apartamento escolhido muda a casa (casa.ts): lugares para expor, quem aparece para visitar.
// O aluguel corre por fora (o personagem tem trabalho); os euros do jogo servem para móveis e objetos.
// Ficção: pessoas e endereços exatos; Augustinerplatz, Stühlinger, Wiehre e os Bächle são reais.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { Npc, StoryPack } from '../stories'
import { MOVEL_ITEMS } from '../casa'

export const WOHNUNG_ID = 'casa-wohnung'

export const CASA_NPCS: Record<string, Npc> = {
  'casa-frau-brunner': { nome: 'Frau Brunner', papel: 'proprietária do Altbau no Augustinerplatz', lingua: 'de' },
  'casa-herr-mertens': { nome: 'Herr Mertens', papel: 'administradora de imóveis no Stühlinger', lingua: 'de' },
  'casa-herr-baumann': { nome: 'Herr Baumann', papel: 'dono do prédio da Frau Keller, na Wiehre', lingua: 'de' },
}

// A chave é o título da moradia: casa.ts sabe onde você mora pelas chaves que tem.
export const CASA_ITEMS: ItemDef[] = [
  { id: 'casa-schluessel-altbau', kind: 'documento', nome: 'Schlüssel: Altbau am Augustinerplatz', glosa: 'chave do apartamento antigo no Augustinerplatz', origem: 'casa-frau-brunner', usos: ['casa'], raridade: 'incomum', protegido: true, unico: true },
  { id: 'casa-schluessel-neubau', kind: 'documento', nome: 'Schlüssel: Neubau im Stühlinger', glosa: 'chave do apartamento novo no Stühlinger', origem: 'casa-herr-mertens', usos: ['casa'], raridade: 'comum', protegido: true, unico: true },
  { id: 'casa-schluessel-dach', kind: 'documento', nome: 'Schlüssel: Dachwohnung in der Wiehre', glosa: 'chave da mansarda no prédio da Frau Keller', origem: 'casa-herr-baumann', usos: ['casa'], raridade: 'incomum', protegido: true, unico: true },
]

export const CASA_FATOS: Record<string, string> = {
  'casa-viu-altbau': 'ler o anúncio do Altbau', 'casa-viu-neubau': 'ler o anúncio do Neubau', 'casa-viu-traum': 'ler o anúncio da "casa dos sonhos"',
  'casa-tipp-keller': 'perguntar à Frau Keller', 'casa-golpe-visto': 'você já sabe que é golpe',
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const voltar = (id: string) => ({ id, acao: 'anotar' as const, texto: 'Voltar ao quadro de avisos e ver as outras opções', para: 'brett' })
const R = 'de-altstadt'

export function wohnungQuest(): QuestDef {
  return {
    id: WOHNUNG_ID, version: 1, titulo: 'Um apartamento em Freiburg', casa: R, inicio: 'brett', fins: ['fim-altbau', 'fim-neubau', 'fim-dach'],
    nos: [
      {
        id: 'brett', regiao: R, lugar: 'quadro de avisos da Markthalle', checkpoint: true,
        objetivo: 'Sair do quarto na república (WG) e achar um apartamento seu. Leia os anúncios, pergunte por aí e escolha qual visitar.',
        ajuda: H('Você quer um apartamento só seu; o quadro de avisos tem anúncios.', 'O quadro fica na entrada da Markthalle; a Frau Keller conhece todo mundo na Wiehre.', 'Leia cada anúncio: preço, tamanho, quando vaga. Um deles é bom demais para ser verdade.', '"warm" = com despesas; "KM" = aluguel frio; "Vorkasse" = pagar antes.', 'Leia o anúncio do Neubau com glosas e marque a visita: é o caminho mais simples.'),
        saidas: [
          ...comAjuda({ id: 'anzeige-altbau', acao: 'ler' as const, texto: 'Ler o anúncio do Altbau no Augustinerplatz', para: 'brett', sem: ['casa-viu-altbau'], marca: ['casa-viu-altbau'], treina: ['investigacao'], desafio: desafio('ler', 'decifrar preço, andar e pegadinha do anúncio') }, 'Ler o anúncio do Altbau, com glosas'),
          ...comAjuda({ id: 'anzeige-neubau', acao: 'ler' as const, texto: 'Ler o anúncio do Neubau no Stühlinger', para: 'brett', sem: ['casa-viu-neubau'], marca: ['casa-viu-neubau'], treina: ['investigacao'], desafio: desafio('ler', 'comparar o que um anúncio tem e o outro não') }, 'Ler o anúncio do Neubau, com glosas'),
          ...comAjuda({ id: 'anzeige-traum', acao: 'ler' as const, texto: 'Ler o anúncio da "casa dos sonhos" na Münsterplatz', para: 'brett', sem: ['casa-viu-traum'], marca: ['casa-viu-traum'], treina: ['investigacao'], desafio: desafio('ler', 'achar o que não fecha num anúncio') }, 'Ler o anúncio da "casa dos sonhos", com glosas'),
          ...comAjuda({ id: 'keller-tipp', acao: 'perguntar' as const, texto: 'Perguntar à Frau Keller se ela sabe de algo', npc: 'frau-keller', para: 'brett', sem: ['casa-tipp-keller'], marca: ['casa-tipp-keller'], desafio: desafio('falar', 'dizer o que procura e pedir uma dica') }, 'Perguntar à Frau Keller, com frase-modelo'),
          { id: 'zur-altbau', acao: 'perguntar', texto: 'Ir à visita do Altbau (sábado, 11h)', para: 'altbau', flags: ['casa-viu-altbau'] },
          { id: 'zur-neubau', acao: 'perguntar', texto: 'Ligar para a administradora do Neubau', para: 'neubau', flags: ['casa-viu-neubau'] },
          { id: 'zur-dach', acao: 'perguntar', texto: 'Ver a mansarda no prédio da Frau Keller', para: 'dach', flags: ['casa-tipp-keller'] },
          { id: 'traum-schreiben', acao: 'perguntar', texto: 'Escrever para o dono da "casa dos sonhos"', para: 'traum', flags: ['casa-viu-traum'], sem: ['casa-golpe-visto'] },
        ],
      },
      {
        id: 'traum', regiao: R, lugar: 'sua caixa de e-mail',
        objetivo: 'O "dono" respondeu. Leia com cuidado antes de fazer qualquer coisa.',
        ajuda: H('Leia a resposta inteira antes de pagar nada.', 'É um e-mail; ninguém está com você.', 'Veja quando ele quer o dinheiro e quando você veria o apartamento.', '"zuerst" = primeiro; "per Post" = pelo correio; "keine Besichtigung" = sem visita.', 'Leia com glosas: ele quer o dinheiro antes e não deixa visitar. É golpe.'),
        saidas: [
          ...comAjuda({ id: 'traum-mail', acao: 'ler' as const, texto: 'Ler a resposta com atenção', para: 'brett', marca: ['casa-golpe-visto'], treina: ['investigacao'], desafio: desafio('ler', 'reconhecer o golpe do pagamento adiantado') }, 'Ler a resposta, com glosas'),
          { id: 'traum-zahlen', acao: 'entregar', texto: 'Pagar logo os 8 € para garantir', para: 'brett', op: 'casa-golpe', tomar: { euro: 8 }, marca: ['casa-golpe-visto', 'casa-caiu-golpe'], treina: [] },
        ],
      },
      {
        id: 'altbau', regiao: R, lugar: 'Altbau no Augustinerplatz, 3º andar', checkpoint: true,
        objetivo: 'Visita lotada. Entender o que a proprietária pede para você entrar na disputa.',
        ajuda: H('Muita gente quer este apartamento; preste atenção no que ela pede.', 'A Frau Brunner está na sala, cercada de interessados.', 'Ela fala de um documento e de um prazo.', '"Selbstauskunft" = ficha com seus dados; "bis Sonntag" = até domingo.', 'Ouça com legenda: mande a ficha até domingo.'),
        saidas: [
          ...comAjuda({ id: 'brunner-fuehrung', acao: 'ouvir' as const, texto: 'Ouvir a Frau Brunner', npc: 'casa-frau-brunner', para: 'altbau-frage', desafio: desafio('ouvir', 'entender o prazo e o que mandar') }, 'Ouvir a Frau Brunner, com legenda'),
          voltar('altbau-zurueck'),
        ],
      },
      {
        id: 'altbau-frage', regiao: R, lugar: 'Altbau no Augustinerplatz, 3º andar',
        objetivo: 'Fazer uma pergunta que mostre interesse e proteja o seu bolso.',
        ajuda: H('Uma boa pergunta faz você ser lembrado entre vinte pessoas.', 'A Frau Brunner ainda está na porta.', 'Pergunte do que o anúncio não deixou claro: as despesas ou quando vaga.', '"Darf ich fragen, …" = posso perguntar…; o verbo vai para o fim.', 'Use a frase-modelo.'),
        saidas: [
          ...comAjuda({ id: 'brunner-frage', acao: 'perguntar' as const, texto: 'Perguntar à Frau Brunner', npc: 'casa-frau-brunner', para: 'altbau-bewerbung', desafio: desafio('falar', 'fazer uma pergunta educada sobre custos ou prazo') }, 'Perguntar, com frase-modelo'),
          { id: 'altbau-calado', acao: 'anotar', texto: 'Ficar quieto e pegar o formulário na saída', para: 'altbau-bewerbung' },
        ],
      },
      {
        id: 'altbau-bewerbung', regiao: R, lugar: 'mesa da cozinha, com o formulário',
        objetivo: 'Mandar a candidatura antes de domingo.',
        ajuda: H('Sem a ficha completa, ela nem olha.', 'O formulário está com você; uma carta da Frau Keller também conta.', 'Veja o que precisa ir junto com a ficha.', '"Unterlagen" = documentos; "unvollständig" = incompleto.', 'Leia com glosas e mande tudo junto.'),
        saidas: [
          ...comAjuda({ id: 'selbstauskunft', acao: 'ler' as const, texto: 'Preencher a ficha e juntar os documentos', para: 'fim-altbau', op: 'casa-altbau', dar: { 'casa-schluessel-altbau': 1 }, desafio: desafio('ler', 'entender o que a papelada exige') }, 'Preencher a ficha, com glosas'),
          { id: 'empfehlung-keller', acao: 'entregar', texto: 'Mandar junto uma carta de recomendação da Frau Keller', para: 'fim-altbau', op: 'casa-altbau', flags: ['casa-tipp-keller'], dar: { 'casa-schluessel-altbau': 1 } },
          voltar('bewerbung-zurueck'),
        ],
      },
      {
        id: 'neubau', regiao: R, lugar: 'Hausverwaltung Mertens, Stühlinger',
        objetivo: 'Ler o contrato antes de assinar: é rápido, mas tem regras da casa.',
        ajuda: H('O apartamento é seu se você assinar.', 'O contrato está na mesa do Herr Mertens.', 'Veja as regras da casa: barulho, bicicleta, animais.', '"Ruhe" = silêncio; "Haustiere" = animais de estimação; "Zustimmung" = autorização.', 'Leia com glosas e assine.'),
        saidas: [
          ...comAjuda({ id: 'mertens-vertrag', acao: 'ler' as const, texto: 'Ler o contrato e assinar', npc: 'casa-herr-mertens', para: 'fim-neubau', op: 'casa-neubau', dar: { 'casa-schluessel-neubau': 1 }, desafio: desafio('ler', 'achar as regras da casa no contrato') }, 'Ler o contrato com glosas e assinar'),
          voltar('neubau-zurueck'),
        ],
      },
      {
        id: 'dach', regiao: R, lugar: 'mansarda no prédio da Frau Keller, Wiehre',
        objetivo: 'O Herr Baumann mostra a mansarda. Entender o que ele oferece.',
        ajuda: H('O dono mostra o apartamento; a recomendação da vizinha conta.', 'O Herr Baumann está na porta da mansarda; a Luna latiu lá embaixo.', 'Ele fala do tamanho, da vista e da Frau Keller.', '"schräg" = inclinado; "empfohlen" = recomendou; "einziehen" = mudar-se.', 'Ouça com legenda: você pode se mudar no dia 1º.'),
        saidas: [
          ...comAjuda({ id: 'baumann-dach', acao: 'ouvir' as const, texto: 'Ouvir o Herr Baumann e aceitar', npc: 'casa-herr-baumann', para: 'fim-dach', op: 'casa-dach', dar: { 'casa-schluessel-dach': 1 }, lembra: { npc: 'frau-keller', fato: 'casa-vizinho' }, desafio: desafio('ouvir', 'entender prós, contras e por que ele aceita você') }, 'Ouvir o Herr Baumann, com legenda'),
          voltar('dach-zurueck'),
        ],
      },
      { id: 'fim-altbau', regiao: R, lugar: 'Altbau no Augustinerplatz', objetivo: 'A Frau Brunner escolheu você. Piso de tábuas de 1905, janela para o Bächle: a casa é sua (aba Casa).', saidas: [] },
      { id: 'fim-neubau', regiao: R, lugar: 'Neubau no Stühlinger', objetivo: 'Contrato assinado. Elevador, cozinha montada e espaço de sobra: a casa é sua (aba Casa).', saidas: [] },
      { id: 'fim-dach', regiao: R, lugar: 'mansarda na Wiehre', objetivo: 'Você mora em cima da Frau Keller e da Luna, com a torre da catedral na janela (aba Casa).', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const CASA_LINES: PilotLine[] = [
  {
    id: 'anzeige-altbau', lingua: 'de', modalidade: 'ler', cena: 'anúncio impresso, com foto de piso de madeira',
    nivel: {
      A0: V({ fala: '2-Zimmer-Wohnung in der Altstadt, 3. Stock. Miete: 710 Euro warm. Frei ab 1. Januar.', glosa: 'Apartamento de 2 cômodos na Altstadt, 3º andar. Aluguel: 710 euros com despesas. Livre a partir de 1º de janeiro.', ensina: ['de.A1.moradia', 'de.A0.preco'], pergunta: 'O que o anúncio oferece?',
        opcoes: ['Dois cômodos, 710 € com tudo incluído, livre a partir de 1º de janeiro', 'Dois cômodos, 710 € sem as despesas, livre a partir de 1º de janeiro', 'Um cômodo, 710 € com tudo incluído, livre já'], certa: 0,
        porque: ['Isso: "2-Zimmer", "warm" (com aquecimento e despesas) e "Frei ab 1. Januar".', '"warm" quer dizer com as despesas incluídas; sem elas seria "kalt".', '"2-Zimmer" = dois cômodos; "Frei ab 1. Januar" = livre a partir de 1º de janeiro.'] }),
      B1: V({ fala: 'Altbau-Juwel am Augustinerplatz: 2 Zi., 58 m², 3. OG ohne Aufzug, Dielenboden, Blick auf den Bächle. KM 590 €, NK 120 €, Kaution 3 KM. Besichtigung Samstag 11 Uhr.', glosa: 'Joia de prédio antigo no Augustinerplatz: 2 cômodos, 58 m², 3º andar sem elevador, piso de tábuas, vista para o Bächle. Aluguel frio 590 €, despesas 120 €, caução de 3 aluguéis frios. Visita sábado às 11h.', ensina: ['de.A2.anuncio'], pergunta: 'Quanto sai por mês, e qual é a pegadinha?',
        opcoes: ['710 € por mês; terceiro andar sem elevador', '590 € por mês; terceiro andar sem elevador', '710 € por mês; tem elevador, mas o piso é de carpete'], certa: 0,
        porque: ['Isso: KM 590 + NK 120 = 710; "ohne Aufzug" = sem elevador.', '590 é só o "KM", o aluguel frio; somam-se as despesas ("NK"), 120.', 'É o contrário: "ohne Aufzug" = sem elevador, e "Dielenboden" = piso de tábuas.'] }),
    },
  },
  {
    id: 'anzeige-neubau', lingua: 'de', modalidade: 'ler', cena: 'anúncio de imobiliária, foto de cozinha nova',
    nivel: {
      A0: V({ fala: '1-Zimmer-Wohnung im Stühlinger. Neu, mit Küche und Balkon. 560 Euro warm. Frei ab sofort.', glosa: 'Apartamento de 1 cômodo no Stühlinger. Novo, com cozinha e varanda. 560 euros com despesas. Livre imediatamente.', ensina: ['de.A1.moradia'], pergunta: 'Quando dá para se mudar?',
        opcoes: ['Já, agora', 'Em 1º de janeiro', 'Só depois da reforma'], certa: 0,
        porque: ['Isso: "ab sofort" = a partir de agora.', 'Janeiro é o outro anúncio; aqui é "ab sofort", já.', '"Neu" = novo; não há reforma no anúncio.'] }),
      B1: V({ fala: 'Neubau im Stühlinger, 5 Min. zum Hauptbahnhof: 1,5 Zi., 42 m², EBK, Balkon, Aufzug, Fahrradkeller. Warmmiete 560 €, Kaution 1.200 €. Ab sofort. Hausverwaltung Mertens.', glosa: 'Prédio novo no Stühlinger, 5 min da estação: 1,5 cômodo, 42 m², cozinha montada, varanda, elevador, bicicletário. Aluguel com despesas 560 €, caução 1.200 €. Livre já. Administradora Okafor.', ensina: ['de.A2.anuncio', 'de.A1.moradia'], pergunta: 'O que ele tem de prático?',
        opcoes: ['Elevador, cozinha montada e bicicletário', 'Elevador, cozinha montada e vista para o Bächle', 'Só a varanda'], certa: 0,
        porque: ['Isso: "Aufzug", "EBK" (Einbauküche, cozinha montada) e "Fahrradkeller".', 'A vista do Bächle é do Altbau; aqui o forte é ser prático e perto da estação.', 'Tem varanda, mas também elevador ("Aufzug"), cozinha ("EBK") e bicicletário.'] }),
    },
  },
  {
    id: 'anzeige-traum', lingua: 'de', modalidade: 'ler', cena: 'papel colorido, cheio de pontos de exclamação',
    nivel: {
      A0: V({ fala: 'Traumwohnung am Münsterplatz! 3 Zimmer, nur 300 Euro warm. Ich bin im Ausland. Bitte zuerst Geld schicken.', glosa: 'Apartamento dos sonhos na Münsterplatz! 3 cômodos, só 300 euros com despesas. Estou no exterior. Por favor, mande o dinheiro primeiro.', ensina: ['de.A1.moradia', 'de.A0.preco'], pergunta: 'O que há de estranho?',
        opcoes: ['É barato demais e pede dinheiro antes de você ver', 'É caro demais para a Münsterplatz', 'O dono quer conhecer você antes'], certa: 0,
        porque: ['Isso: três cômodos por 300 € na praça da catedral, dono "im Ausland" e "zuerst Geld" (dinheiro primeiro).', '300 € por três cômodos no centro é barato demais, não caro.', 'Ele está no exterior ("im Ausland") e pede dinheiro primeiro ("zuerst Geld schicken").'] }),
      B1: V({ fala: 'Exklusiv! 3-Zi.-Wohnung direkt am Münster, 85 m², möbliert, nur 350 € warm. Da ich beruflich in London bin, ist leider keine Besichtigung möglich. Schlüssel per Post nach Vorkasse.', glosa: 'Exclusivo! Apartamento de 3 cômodos colado na catedral, 85 m², mobiliado, só 350 € com despesas. Como estou a trabalho em Londres, infelizmente não dá para visitar. Chave pelo correio após pagamento adiantado.', ensina: ['de.A2.anuncio'], pergunta: 'Por que desconfiar?',
        opcoes: ['Não dá para visitar, e a chave só vem depois de pagar', 'O apartamento vem mobiliado', 'Fica longe da catedral'], certa: 0,
        porque: ['Isso: "keine Besichtigung möglich" e "nach Vorkasse" são o golpe clássico.', 'Mobiliado ("möbliert") é comum e não é sinal de golpe.', '"direkt am Münster" = colado na catedral.'] }),
    },
  },
  {
    id: 'keller-tipp', npc: 'frau-keller', lingua: 'de', modalidade: 'falar', cena: 'regando as flores da janela, a Luna no pé dela',
    nivel: {
      A0: V({ fala: 'Frau Keller: „Hallo! Was suchen Sie?“', glosa: 'Frau Keller: "Olá! O que você está procurando?"', ensina: ['de.A1.falta', 'de.A1.moradia'], pergunta: 'Diga que procura um apartamento.',
        opcoes: ['Ich suche eine Wohnung.', 'Ich suche eine Zeitung.', 'Ich habe eine Wohnung.'], certa: 0,
        porque: ['Isso: "Ich suche" = eu procuro; "Wohnung" = apartamento.', '"Zeitung" = jornal! Apartamento é "Wohnung".', '"Ich habe" = eu tenho; você procura ("suche").'],
        opcoesGlosa: ['Eu procuro um apartamento.', 'Eu procuro um jornal.', 'Eu tenho um apartamento.'] }),
      B1: V({ fala: 'Frau Keller: „Na, haben Sie schon was gefunden? In Freiburg ist das ja wirklich schwierig.“', glosa: 'Frau Keller: "E aí, já achou alguma coisa? Em Freiburg isso é difícil mesmo."', ensina: ['de.A2.besichtigung'], pergunta: 'Diga que ainda não e pergunte se ela sabe de algo no prédio.',
        opcoes: ['Leider noch nicht. Wissen Sie vielleicht, ob hier im Haus etwas frei wird?', 'Leider noch nicht. Wissen Sie vielleicht, ob hier im Haus etwas frei war?', 'Noch nicht. Sie müssen mir eine Wohnung finden.'], certa: 0,
        porque: ['Isso: "Wissen Sie vielleicht, ob…" pergunta com gentileza; "frei wird" = vai vagar.', '"frei war" = estava livre, no passado; você quer saber o que vai vagar ("frei wird").', '"Sie müssen" é exigir: rude com a vizinha.'],
        opcoesGlosa: ['Infelizmente ainda não. A senhora por acaso sabe se vai vagar alguma coisa aqui no prédio?', 'Infelizmente ainda não. A senhora por acaso sabe se estava livre alguma coisa aqui no prédio?', 'Ainda não. A senhora tem que achar um apartamento para mim.'] }),
    },
  },
  {
    id: 'traum-mail', lingua: 'de', modalidade: 'ler', cena: 'e-mail formal demais, com erros de formatação',
    nivel: {
      A0: V({ fala: 'Hallo! Die Wohnung ist frei. Bitte schicken Sie zuerst 8 Euro. Dann kommt der Schlüssel per Post.', glosa: 'Olá! O apartamento está livre. Por favor, mande primeiro 8 euros. Depois a chave vai pelo correio.', ensina: ['de.A0.preco', 'de.A1.moradia'], pergunta: 'O que ele quer?',
        opcoes: ['8 euros antes, e a chave pelo correio', '8 euros depois de você ver o apartamento', 'Que você vá buscar a chave com ele'], certa: 0,
        porque: ['Isso: "zuerst 8 Euro" e "der Schlüssel per Post". Pagar antes de ver: golpe.', '"zuerst" = primeiro, antes de tudo.', 'A chave vem "per Post", pelo correio; você nunca o encontra.'] }),
      B1: V({ fala: 'Vielen Dank für Ihr Interesse. Um die Wohnung für Sie zu reservieren, überweisen Sie bitte eine Bearbeitungsgebühr von 8 Euro. Nach Zahlungseingang schicke ich Ihnen den Schlüssel per Post. Eine Besichtigung ist leider nicht möglich.', glosa: 'Muito obrigado pelo seu interesse. Para reservar o apartamento para você, transfira por favor uma taxa de processamento de 8 euros. Após o recebimento, envio a chave pelo correio. Infelizmente não é possível visitar.', ensina: ['de.A2.anuncio'], pergunta: 'O que a resposta confirma?',
        opcoes: ['Que é golpe: pagar antes, sem visita, chave pelo correio', 'Que a visita fica para sábado', 'Que a caução é paga na entrega da chave'], certa: 0,
        porque: ['Isso: "überweisen Sie" antes, "keine Besichtigung" e a chave "per Post".', 'Ele diz o contrário: "Eine Besichtigung ist leider nicht möglich".', 'Não há caução na entrega: ele quer uma taxa ("Bearbeitungsgebühr") antes.'] }),
    },
  },
  {
    id: 'brunner-fuehrung', npc: 'casa-frau-brunner', lingua: 'de', modalidade: 'ouvir', cena: 'falando alto por cima de vinte interessados, prática e direta',
    nivel: {
      A0: V({ fala: 'Hier ist die Küche, hier das Bad. Viele Leute wollen die Wohnung! Bitte schicken Sie mir bis Sonntag Ihre Daten.', glosa: 'Aqui é a cozinha, aqui o banheiro. Muita gente quer o apartamento! Por favor, me mande seus dados até domingo.', ensina: ['de.A1.moradia'], pergunta: 'O que você precisa fazer?',
        opcoes: ['Mandar seus dados até domingo', 'Mandar seus dados até segunda', 'Voltar no domingo para outra visita'], certa: 0,
        porque: ['Isso: "bis Sonntag Ihre Daten" = seus dados até domingo.', '"Sonntag" = domingo; segunda seria "Montag".', 'Ela não fala de outra visita: pede os dados ("Daten").'] }),
      B1: V({ fala: 'Wie Sie sehen, sind heute zwanzig Leute hier. Die Dielen sind original von 1905, die Fenster haben wir letztes Jahr erneuert. Ich entscheide am Montag – wer mir bis Sonntag die Selbstauskunft mit allen Unterlagen schickt, kommt in die engere Wahl.', glosa: 'Como vocês estão vendo, hoje há vinte pessoas aqui. As tábuas são originais de 1905; as janelas nós trocamos no ano passado. Eu decido na segunda: quem me mandar até domingo a ficha com todos os documentos entra na seleção final.', ensina: ['de.A2.anuncio'], pergunta: 'O que você precisa fazer para ter chance?',
        opcoes: ['Mandar a ficha com todos os documentos até domingo', 'Mandar a ficha até segunda, quando ela decide', 'Voltar no ano que vem, quando trocarem as janelas'], certa: 0,
        porque: ['Isso: "bis Sonntag die Selbstauskunft mit allen Unterlagen".', 'Segunda ("Montag") é quando ela decide; o prazo é domingo.', 'As janelas já foram trocadas ("letztes Jahr erneuert").'] }),
    },
  },
  {
    id: 'brunner-frage', npc: 'casa-frau-brunner', lingua: 'de', modalidade: 'falar', cena: 'já olhando para o próximo interessado',
    nivel: {
      A0: V({ fala: 'Frau Brunner: „Haben Sie Fragen?“', glosa: 'Frau Brunner: "Alguma pergunta?"', ensina: ['de.A1.moradia'], pergunta: 'Pergunte quanto é o aluguel por mês, com tudo.',
        opcoes: ['Wie hoch ist die Miete pro Monat, warm?', 'Wie alt ist die Miete pro Monat, warm?', 'Die Miete ist pro Monat warm.'], certa: 0,
        porque: ['Isso: "Wie hoch ist die Miete" = de quanto é o aluguel.', '"Wie alt" = quantos anos tem! Para valor, "wie hoch".', 'Sem o verbo no começo vira afirmação, não pergunta.'],
        opcoesGlosa: ['De quanto é o aluguel por mês, com despesas?', 'Quantos anos tem o aluguel por mês, com despesas?', 'O aluguel é por mês, com despesas.'] }),
      B1: V({ fala: 'Frau Brunner: „Noch Fragen? Sonst bitte die Nächsten.“', glosa: 'Frau Brunner: "Mais alguma pergunta? Senão, os próximos, por favor."', ensina: ['de.A2.besichtigung', 'de.A2.anuncio'], pergunta: 'Pergunte, com educação, das despesas.',
        opcoes: ['Darf ich fragen, wie hoch die Nebenkosten ungefähr sind?', 'Darf ich fragen, wie hoch sind die Nebenkosten ungefähr?', 'Wie hoch sind die Nebenkosten? Das will ich jetzt wissen.'], certa: 0,
        porque: ['Isso: pergunta indireta, com o verbo ("sind") no fim.', 'Depois de "Darf ich fragen, wie hoch…" o verbo vai para o fim: "…ungefähr sind".', 'A gramática está certa, mas "das will ich jetzt wissen" soa exigente numa visita lotada.'],
        opcoesGlosa: ['Posso perguntar de quanto são as despesas, mais ou menos?', 'Posso perguntar, de quanto são as despesas mais ou menos? (ordem errada)', 'De quanto são as despesas? Quero saber agora.'] }),
    },
  },
  {
    id: 'selbstauskunft', lingua: 'de', modalidade: 'ler', cena: 'formulário de uma página, letras miúdas no rodapé',
    nivel: {
      A0: V({ fala: 'Name: ___ · Beruf: ___ · Einkommen pro Monat: ___ · Haustiere: ja / nein', glosa: 'Nome: ___ · Profissão: ___ · Renda por mês: ___ · Animais de estimação: sim / não', ensina: ['de.A1.moradia'], pergunta: 'O que o formulário pergunta?',
        opcoes: ['Nome, profissão, renda por mês e se você tem animais', 'Nome, idade, renda por ano e se você fuma', 'Nome, profissão e quem vai visitar você'], certa: 0,
        porque: ['Isso: "Beruf" = profissão, "Einkommen pro Monat" = renda mensal, "Haustiere" = animais.', '"pro Monat" = por mês; e não pergunta idade nem cigarro.', 'Não há pergunta sobre visitas; a última é sobre animais ("Haustiere").'] }),
      B1: V({ fala: 'Bitte legen Sie die letzten drei Gehaltsnachweise und eine Mietschuldenfreiheitsbescheinigung Ihres bisherigen Vermieters bei. Unvollständige Unterlagen können leider nicht berücksichtigt werden.', glosa: 'Por favor, anexe os três últimos comprovantes de salário e uma declaração do seu locador atual de que você não deve aluguel. Documentação incompleta infelizmente não pode ser considerada.', ensina: ['de.A2.anuncio'], pergunta: 'O que precisa ir junto?',
        opcoes: ['Três comprovantes de salário e uma declaração do locador de que você não deve aluguel', 'Três comprovantes de salário e uma carta de recomendação do seu chefe', 'Só o último comprovante; o resto vai na assinatura'], certa: 0,
        porque: ['Isso: "drei Gehaltsnachweise" e a "Mietschuldenfreiheitsbescheinigung" (nada de aluguel atrasado).', 'Ela pede uma declaração do locador ("Vermieter"), não do chefe.', '"Unvollständige Unterlagen" nem são considerados: tem que ir tudo agora.'] }),
    },
  },
  {
    id: 'mertens-vertrag', npc: 'casa-herr-mertens', lingua: 'de', modalidade: 'ler', cena: 'contrato padrão, o Herr Mertens espera com a caneta',
    nivel: {
      A0: V({ fala: 'Mietvertrag. Miete: 560 Euro pro Monat, warm. Keine Hunde. Ruhe ab 22 Uhr.', glosa: 'Contrato de aluguel. Aluguel: 560 euros por mês, com despesas. Sem cachorros. Silêncio a partir das 22h.', ensina: ['de.A1.moradia'], pergunta: 'Qual é a regra da casa?',
        opcoes: ['Sem cachorro e silêncio depois das 22h', 'Cachorro permitido e silêncio depois das 22h', 'Sem cachorro e silêncio até as 22h'], certa: 0,
        porque: ['Isso: "Keine Hunde" e "Ruhe ab 22 Uhr".', '"Keine Hunde" = nada de cachorros.', '"ab 22 Uhr" = a partir das 22h, não até.'] }),
      B1: V({ fala: '§ 7 Hausordnung: Die Nachtruhe ab 22 Uhr ist einzuhalten. Fahrräder sind ausschließlich im Fahrradkeller abzustellen. Kleintiere sind erlaubt, Hunde und Katzen nur mit schriftlicher Zustimmung der Hausverwaltung.', glosa: '§ 7 Regulamento: o silêncio noturno a partir das 22h deve ser respeitado. Bicicletas só podem ficar no bicicletário. Animais pequenos são permitidos; cães e gatos, só com autorização por escrito da administradora.', ensina: ['de.A2.anuncio'], pergunta: 'E se um dia você quiser um cachorro?',
        opcoes: ['Precisa de autorização por escrito da administradora', 'É proibido de qualquer jeito', 'Pode, sem pedir, como qualquer animal pequeno'], certa: 0,
        porque: ['Isso: "nur mit schriftlicher Zustimmung".', 'Não é proibido: é permitido com autorização ("Zustimmung").', 'Só "Kleintiere" (hamster, peixe) são livres; cão e gato pedem autorização.'] }),
    },
  },
  {
    id: 'baumann-dach', npc: 'casa-herr-baumann', lingua: 'de', modalidade: 'ouvir', cena: 'um senhor tranquilo, abrindo a janela da mansarda',
    nivel: {
      A0: V({ fala: 'Die Wohnung ist klein. Aber sehen Sie: das Münster! Und Luna wohnt unten. Sie können am Ersten einziehen.', glosa: 'O apartamento é pequeno. Mas veja: a catedral! E a Luna mora embaixo. Você pode se mudar no dia primeiro.', ensina: ['de.A1.moradia'], pergunta: 'O que ele diz?',
        opcoes: ['É pequeno, tem vista da catedral, e você pode se mudar no dia 1º', 'É grande, tem vista da catedral, e você pode se mudar no dia 1º', 'É pequeno, e a Luna vai morar com você'], certa: 0,
        porque: ['Isso: "klein", "das Münster" e "am Ersten einziehen".', '"klein" = pequeno.', '"Luna wohnt unten" = a Luna mora embaixo, com a Frau Keller.'] }),
      B1: V({ fala: 'Unters Dach passt nicht jeder: Die Decken sind schräg, und im Sommer wird es warm. Dafür sehen Sie vom Fenster aus den Münsterturm. Frau Keller hat Sie mir empfohlen, das reicht mir. Wenn Sie wollen, können Sie zum Ersten einziehen.', glosa: 'Mansarda não é para todo mundo: o teto é inclinado, e no verão esquenta. Em compensação, da janela você vê a torre da catedral. A Frau Keller recomendou você, isso me basta. Se quiser, pode se mudar no dia primeiro.', ensina: ['de.A1.moradia'], pergunta: 'Por que ele aceita você sem ficha?',
        opcoes: ['A Frau Keller recomendou você', 'Ninguém mais quer a mansarda', 'Você aceitou pagar mais no verão'], certa: 0,
        porque: ['Isso: "Frau Keller hat Sie mir empfohlen, das reicht mir".', 'Ele diz que não é para todo mundo ("passt nicht jeder"), não que ninguém quer.', '"im Sommer wird es warm" fala do calor, não do preço.'] }),
    },
  },
]

export const casaLineFor = (edgeId: string): PilotLine | undefined => CASA_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

export const CASA_MEMORIA = {
  'frau-keller': {
    'casa-vizinho': { de: 'Schön, dass wir jetzt Nachbarn im selben Haus sind! Luna wartet jeden Morgen an der Treppe auf Sie.', pt: 'Que bom que agora somos vizinhos no mesmo prédio! A Luna espera você na escada toda manhã.' },
  },
}

export const casaPack: StoryPack = {
  id: 'casa', items: [...CASA_ITEMS, ...MOVEL_ITEMS], npcs: CASA_NPCS,
  diario: [{ id: WOHNUNG_ID, nome: 'Um apartamento só seu' }],
  fatos: CASA_FATOS, memoria: CASA_MEMORIA,
  story: id => id === WOHNUNG_ID ? { id, def: wohnungQuest(), lineFor: casaLineFor, fim: 'A chave está na sua Bolsa. Na aba Casa, mude-se e arrume os seus objetos; quem você conheceu vai aparecer para visitar.' } : null,
}
