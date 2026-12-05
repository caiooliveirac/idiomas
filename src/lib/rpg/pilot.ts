// Missão-piloto do backlog ("Exemplo de missão-piloto", RPG-16..19/22): uma feirante do mercado da praça
// procura as peças de um mapa ilustrado; a última está na região francesa. O jogador ouve o pedido em alemão,
// consegue a peça sul por troca, favor ou descoberta, lê um bilhete em francês, viaja, consegue a peça oeste
// com quem estiver lá e volta para montar o mapa em casa. Proposta para a revisão do design da #168, não
// conteúdo definitivo: nomes, falas e alvos passam pela curadoria (RPG-13/20).
// Regiões pelos ids do atlas da #122 (`de-altstadt`, `fr-saint-claire`).
import { catalog, type ItemDef } from './items'
import type { CollectionDef } from './collections'
import type { QuestDef } from './quest'

export const PILOT_ITEMS: ItemDef[] = [
  { id: 'karte-nord', kind: 'fragmento', nome: 'Kartenstück (Nord)', glosa: 'pedaço norte do mapa', origem: 'frau-yilmaz', usos: ['mapa-breisgau'], raridade: 'incomum', protegido: true, unico: true },
  { id: 'karte-sued', kind: 'fragmento', nome: 'Kartenstück (Süd)', glosa: 'pedaço sul do mapa', origem: 'herr-brandt', usos: ['mapa-breisgau'], raridade: 'incomum', protegido: true, unico: true },
  { id: 'carte-ouest', kind: 'fragmento', nome: 'Fragment de carte (ouest)', glosa: 'pedaço oeste do mapa', origem: 'mme-laurent', usos: ['mapa-breisgau'], raridade: 'raro', protegido: true, unico: true },
  { id: 'notiz-fr', kind: 'documento', nome: 'Petit mot de Madame Laurent', glosa: 'bilhete em francês', origem: 'frau-yilmaz', usos: ['piloto-mapa'], raridade: 'comum', protegido: true, unico: true },
  { id: 'erdbeeren', kind: 'materia', nome: 'Erdbeeren', glosa: 'morangos', origem: 'frau-yilmaz', usos: ['piloto-mapa'], raridade: 'comum' },
  // D-91: a moeda é um item comum do inventário, ganha só por ação no mundo
  { id: 'euro', kind: 'materia', nome: 'Euro', glosa: 'euro', origem: 'trabalho', usos: ['compra'], raridade: 'comum' },
  { id: 'karte-breisgau', kind: 'lembranca', nome: 'Illustrierte Karte des Breisgaus', glosa: 'mapa ilustrado da região, inteiro', origem: 'mapa-breisgau', usos: [], raridade: 'raro', protegido: true, unico: true },
]

export const PILOT_NPCS: Record<string, { nome: string; papel: string; lingua: string }> = {
  'frau-yilmaz': { nome: 'Frau Yilmaz', papel: 'feirante da banca de frutas', lingua: 'de' },
  'herr-meier': { nome: 'Herr Meier', papel: 'dono da banca vizinha', lingua: 'de' },
  'herr-brandt': { nome: 'Herr Brandt', papel: 'antiquário', lingua: 'de' },
  'mme-laurent': { nome: 'Madame Laurent', papel: 'padeira', lingua: 'fr' },
  'theo-laurent': { nome: 'Théo', papel: 'filho dela, no café', lingua: 'fr' },
}

export const PILOT_CATALOG = catalog(PILOT_ITEMS)

export const MAP_COLLECTION: CollectionDef = {
  id: 'mapa-breisgau',
  nome: 'Mapa ilustrado',
  pecas: [
    { item: 'karte-nord', pista: 'a feirante da praça guarda uma peça' },
    { item: 'karte-sued', pista: 'o antiquário da rua do mercado tem papéis antigos' },
    { item: 'carte-ouest', pista: 'um bilhete em francês fala de uma padaria do outro lado da fronteira' },
  ],
  produto: 'karte-breisgau',
  desbloqueia: ['casa:exposicao-mapa', 'pista:proxima-rota'],
}

export type PilotLevel = 'A0' | 'B1'

// O objetivo e a dificuldade do enigma são os mesmos; muda só a língua pedida (backlog: dificuldade
// narrativa separada da linguística). No A0 a fala vem curta, com modelo de frase; no B1, natural.
const ALVO: Record<PilotLevel, Record<string, string>> = {
  A0: {
    banca: 'entender "hier", "da" e "danke" enquanto ela aponta',
    preco: 'perguntar "Was kostet das?" e entender o número',
    pedido: 'entender "Karte" e "fehlt" numa frase curta, com imagem',
    vizinho: 'entender "Sie kommt um drei" com o relógio na tela',
    antiquario: 'dizer "Ich suche ein Kartenstück" a partir do modelo',
    dedicatoria: 'ler uma data e um nome numa dedicatória',
    aviso: 'achar no aviso a palavra "Fundkiste" e a seta',
    bilhete: 'achar no bilhete o nome da padaria e a rua',
    laurent: 'dizer "Bonjour, je viens de Freiburg" a partir do modelo',
    theo: 'entender "Elle est au marché" com a imagem do mercado',
    receita: 'ler os números e os ingredientes da receita',
  },
  B1: {
    banca: 'seguir as instruções dela para desmontar e guardar a banca',
    preco: 'perguntar o preço, pechinchar com educação e pagar',
    pedido: 'entender o pedido e por que a peça faltante importa para ela',
    vizinho: 'entender o recado da vizinha de banca, com horário e motivo',
    antiquario: 'explicar o que procura e para quem',
    dedicatoria: 'ler a dedicatória manuscrita e dizer quem escreveu para quem',
    aviso: 'entender o aviso da porta e onde a peça foi deixada',
    bilhete: 'entender o bilhete inteiro: quem, onde e o que ela pede em troca',
    laurent: 'se apresentar, explicar o pedido da feirante e combinar a troca',
    theo: 'entender onde a mãe está e o que ela deixou combinado',
    receita: 'ler a receita antiga e explicar um passo que ela não entende',
  },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]

export function pilotQuest(level: PilotLevel): QuestDef {
  const t = ALVO[level]
  return {
    id: 'piloto-mapa',
    version: 1,
    titulo: 'O mapa da feirante',
    casa: 'de-altstadt',
    inicio: 'markt',
    fins: ['fim'],
    colecoes: [MAP_COLLECTION],
    nos: [
      {
        id: 'markt', regiao: 'de-altstadt', lugar: 'mercado da praça', objetivo: 'Falar com a Frau Yilmaz na banca de frutas.',
        ajuda: H('A feirante parecia preocupada com alguma coisa.', 'A banca de frutas fica no lado leste da praça; se ela não estiver, a banca vizinha sabe dela.', 'Ela repete duas palavras: "Karte" e "fehlt".', '"Die Karte" = o mapa; "fehlt" = está faltando.', 'Diga "Was fehlt?" ou escolha a opção com ajuda.'),
        saidas: [
          { id: 'ouvir-pedido', acao: 'ouvir', texto: 'Ouvir o pedido da Frau Yilmaz', npc: 'frau-yilmaz', para: 'pedido', op: 'pedido-yilmaz', dar: { 'karte-nord': 1, 'notiz-fr': 1, erdbeeren: 2 }, marca: ['pedido-mapa'], desafio: { lingua: 'de', modalidade: 'ouvir', alvo: t.pedido } },
          { id: 'ouvir-pedido-ajuda', acao: 'ouvir', texto: 'Ouvir o pedido com legenda e áudio lento', npc: 'frau-yilmaz', para: 'pedido', op: 'pedido-yilmaz', dar: { 'karte-nord': 1, 'notiz-fr': 1, erdbeeren: 2 }, marca: ['pedido-mapa'], desafio: { lingua: 'de', modalidade: 'ouvir', alvo: t.pedido }, assistida: true },
          { id: 'vizinho', acao: 'perguntar', texto: 'Perguntar à banca vizinha pela Frau Yilmaz', npc: 'herr-meier', para: 'pedido', op: 'pedido-yilmaz', dar: { 'karte-nord': 1, 'notiz-fr': 1, erdbeeren: 2 }, marca: ['pedido-mapa'], desafio: { lingua: 'de', modalidade: 'ouvir', alvo: t.vizinho } },
          { id: 'vizinho-ajuda', acao: 'perguntar', texto: 'Perguntar à banca vizinha, com ajuda', npc: 'herr-meier', para: 'pedido', op: 'pedido-yilmaz', dar: { 'karte-nord': 1, 'notiz-fr': 1, erdbeeren: 2 }, marca: ['pedido-mapa'], desafio: { lingua: 'de', modalidade: 'ouvir', alvo: t.vizinho }, assistida: true },
        ],
      },
      {
        id: 'pedido', regiao: 'de-altstadt', lugar: 'mercado da praça', checkpoint: true, objetivo: 'Achar o pedaço sul do mapa.',
        ajuda: H('Faltam duas peças: a sul e a oeste. Comece pela sul.', 'O antiquário da rua do mercado, Herr Brandt, compra e vende papéis antigos.', 'O diário anotou: "Antiquariat Brandt, Marktgasse".', '"Antiquariat" = sebo, loja de livros e papéis antigos.', 'Vá até a porta do antiquário; há mais de um jeito de conseguir a peça.'),
        saidas: [
          { id: 'ir-antiquario', acao: 'examinar', texto: 'Ir até o antiquário', para: 'antiquario' },
          { id: 'banca', acao: 'trabalhar', texto: 'Ajudar a Frau Yilmaz a desmontar a banca (paga 8 €)', npc: 'frau-yilmaz', para: 'pedido', op: 'trabalho-banca', dar: { euro: 8 }, desafio: { lingua: 'de', modalidade: 'ouvir', alvo: t.banca } },
          { id: 'banca-ajuda', acao: 'trabalhar', texto: 'Ajudar na banca, com legenda', npc: 'frau-yilmaz', para: 'pedido', op: 'trabalho-banca', dar: { euro: 8 }, desafio: { lingua: 'de', modalidade: 'ouvir', alvo: t.banca }, assistida: true },
        ],
      },
      {
        id: 'antiquario', regiao: 'de-altstadt', lugar: 'Antiquariat Brandt', objetivo: 'Conseguir o pedaço sul: compra, troca, favor ou o aviso da porta.',
        ajuda: H('O Herr Brandt tem o pedaço sul.', 'Fale com ele no balcão; se a loja estiver fechada, leia o aviso da porta.', 'Ele gosta de morangos e tem uma dedicatória que não consegue ler.', '"Tauschen" = trocar; "vorlesen" = ler em voz alta.', 'Ofereça os morangos ou escolha ler a dedicatória com ajuda.'),
        saidas: [
          { id: 'troca-sued', acao: 'trocar', texto: 'Trocar morangos pela peça', npc: 'herr-brandt', para: 'pedido2', op: 'karte-sued', tomar: { erdbeeren: 1 }, dar: { 'karte-sued': 1 }, desafio: { lingua: 'de', modalidade: 'falar', alvo: t.antiquario } },
          { id: 'troca-sued-ajuda', acao: 'trocar', texto: 'Trocar morangos pela peça, com frase-modelo', npc: 'herr-brandt', para: 'pedido2', op: 'karte-sued', tomar: { erdbeeren: 1 }, dar: { 'karte-sued': 1 }, desafio: { lingua: 'de', modalidade: 'falar', alvo: t.antiquario }, assistida: true },
          { id: 'compra-sued', acao: 'comprar', texto: 'Comprar a peça (6 €)', npc: 'herr-brandt', para: 'pedido2', op: 'karte-sued', tomar: { euro: 6 }, dar: { 'karte-sued': 1 }, desafio: { lingua: 'de', modalidade: 'falar', alvo: t.preco } },
          { id: 'compra-sued-ajuda', acao: 'comprar', texto: 'Comprar a peça, com frase-modelo (6 €)', npc: 'herr-brandt', para: 'pedido2', op: 'karte-sued', tomar: { euro: 6 }, dar: { 'karte-sued': 1 }, desafio: { lingua: 'de', modalidade: 'falar', alvo: t.preco }, assistida: true },
          { id: 'favor-sued', acao: 'ler', texto: 'Ler a dedicatória antiga para ele', npc: 'herr-brandt', para: 'pedido2', op: 'karte-sued', dar: { 'karte-sued': 1 }, desafio: { lingua: 'de', modalidade: 'ler', alvo: t.dedicatoria } },
          { id: 'favor-sued-ajuda', acao: 'ler', texto: 'Ler a dedicatória com glosas', npc: 'herr-brandt', para: 'pedido2', op: 'karte-sued', dar: { 'karte-sued': 1 }, desafio: { lingua: 'de', modalidade: 'ler', alvo: t.dedicatoria }, assistida: true },
          { id: 'aviso', acao: 'ler', texto: 'Ler o aviso na porta', para: 'antiquario', marca: ['recado-brandt'], desafio: { lingua: 'de', modalidade: 'ler', alvo: t.aviso } },
          { id: 'aviso-ajuda', acao: 'ler', texto: 'Ler o aviso com glosas', para: 'antiquario', marca: ['recado-brandt'], desafio: { lingua: 'de', modalidade: 'ler', alvo: t.aviso }, assistida: true },
          { id: 'fundkiste', acao: 'pegar', texto: 'Pegar a peça na caixa que ele deixou ao lado da porta', flags: ['recado-brandt'], para: 'pedido2', op: 'karte-sued', dar: { 'karte-sued': 1 } },
        ],
      },
      {
        id: 'pedido2', regiao: 'de-altstadt', lugar: 'mercado da praça', checkpoint: true, objetivo: 'Ler o bilhete em francês e descobrir onde está a última peça.',
        ajuda: H('A última peça está com uma conhecida da Frau Yilmaz, na França.', 'O bilhete está no seu inventário.', 'Procure no bilhete um nome de loja e uma rua.', '"Boulangerie" = padaria; "rue" = rua.', 'O bilhete diz: Boulangerie Laurent, Place Saint-Claire.'),
        saidas: [
          { id: 'bilhete', acao: 'ler', texto: 'Ler o bilhete', requer: { 'notiz-fr': 1 }, para: 'pedido2', marca: ['endereco-laurent'], desafio: { lingua: 'fr', modalidade: 'ler', alvo: t.bilhete } },
          { id: 'bilhete-ajuda', acao: 'ler', texto: 'Ler o bilhete com tradução', requer: { 'notiz-fr': 1 }, para: 'pedido2', marca: ['endereco-laurent'], desafio: { lingua: 'fr', modalidade: 'ler', alvo: t.bilhete }, assistida: true },
          { id: 'viajar-fr', acao: 'viajar', texto: 'Pegar o trem para a França', flags: ['endereco-laurent'], para: 'fr-praca', viagem: { de: 'de-altstadt', para: 'fr-saint-claire' } },
        ],
      },
      {
        id: 'fr-praca', regiao: 'fr-saint-claire', lugar: 'Place Saint-Claire', checkpoint: true, objetivo: 'Achar a Madame Laurent.',
        ajuda: H('Você veio buscar o pedaço oeste do mapa.', 'A padaria fica na praça; o filho dela, Théo, trabalha no café ao lado.', 'Na porta da padaria há o mesmo nome do bilhete.', '"Je viens de la part de…" = venho da parte de…', 'Diga "Bonjour, je viens de Freiburg" ou fale com o Théo.'),
        saidas: [
          { id: 'laurent', acao: 'perguntar', texto: 'Falar com a Madame Laurent', npc: 'mme-laurent', para: 'fr-padaria', desafio: { lingua: 'fr', modalidade: 'falar', alvo: t.laurent } },
          { id: 'laurent-ajuda', acao: 'perguntar', texto: 'Falar com a Madame Laurent com frase-modelo', npc: 'mme-laurent', para: 'fr-padaria', desafio: { lingua: 'fr', modalidade: 'falar', alvo: t.laurent }, assistida: true },
          { id: 'theo', acao: 'perguntar', texto: 'Perguntar ao Théo no café', npc: 'theo-laurent', para: 'fr-com', op: 'carte-ouest', dar: { 'carte-ouest': 1 }, desafio: { lingua: 'fr', modalidade: 'ouvir', alvo: t.theo } },
          { id: 'theo-ajuda', acao: 'perguntar', texto: 'Perguntar ao Théo, com legenda', npc: 'theo-laurent', para: 'fr-com', op: 'carte-ouest', dar: { 'carte-ouest': 1 }, desafio: { lingua: 'fr', modalidade: 'ouvir', alvo: t.theo }, assistida: true },
          { id: 'voltar-cedo', acao: 'viajar', texto: 'Voltar para casa e tentar outro dia', para: 'pedido2', viagem: { de: 'fr-saint-claire', para: 'de-altstadt' } },
        ],
      },
      {
        id: 'fr-padaria', regiao: 'fr-saint-claire', lugar: 'Boulangerie Laurent', objetivo: 'Conseguir o pedaço oeste: troca ou favor.',
        ajuda: H('A Madame Laurent tem o pedaço oeste.', 'Ela está no balcão.', 'Ela comenta que adora morangos e que não acha a receita da avó.', '"Fraises" = morangos; "recette" = receita.', 'Ofereça os morangos ou leia a receita com ajuda.'),
        saidas: [
          { id: 'troca-ouest', acao: 'trocar', texto: 'Dar os morangos da Frau Yilmaz', npc: 'mme-laurent', para: 'fr-com', op: 'carte-ouest', tomar: { erdbeeren: 1 }, dar: { 'carte-ouest': 1 } },
          { id: 'receita', acao: 'ler', texto: 'Ler a receita antiga para ela', npc: 'mme-laurent', para: 'fr-com', op: 'carte-ouest', dar: { 'carte-ouest': 1 }, desafio: { lingua: 'fr', modalidade: 'ler', alvo: t.receita } },
          { id: 'receita-ajuda', acao: 'ler', texto: 'Ler a receita com glosas', npc: 'mme-laurent', para: 'fr-com', op: 'carte-ouest', dar: { 'carte-ouest': 1 }, desafio: { lingua: 'fr', modalidade: 'ler', alvo: t.receita }, assistida: true },
          { id: 'padaria-sair', acao: 'examinar', texto: 'Sair para a praça', para: 'fr-praca' },
        ],
      },
      {
        id: 'fr-com', regiao: 'fr-saint-claire', lugar: 'Place Saint-Claire', checkpoint: true, objetivo: 'Voltar para casa com o pedaço oeste.',
        ajuda: H('Você já tem as três peças.', 'A estação fica na saída da praça.', 'O trem de volta sai toda hora.', '"Retour" = volta.', 'Pegue o trem de volta.'),
        saidas: [
          { id: 'volta', acao: 'viajar', texto: 'Pegar o trem de volta', para: 'casa', viagem: { de: 'fr-saint-claire', para: 'de-altstadt' } },
        ],
      },
      {
        id: 'casa', regiao: 'de-altstadt', lugar: 'sua casa', checkpoint: true, objetivo: 'Montar o mapa.',
        ajuda: H('Junte as três peças.', 'A mesa da sala serve.', 'Norte em cima, oeste à esquerda.', '"Nord, Süd, ouest" = norte, sul, oeste.', 'Toque em montar.'),
        saidas: [
          { id: 'montar', acao: 'combinar', texto: 'Montar o mapa e pendurar na parede', montar: 'mapa-breisgau', para: 'fim' },
        ],
      },
      { id: 'fim', regiao: 'de-altstadt', lugar: 'sua casa', objetivo: 'O mapa está na parede, e ele mostra uma rota que você não conhecia.', saidas: [] },
    ],
  }
}
