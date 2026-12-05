// Ficção: um peso de papel para a oficina de caligrafia ao ar livre.
// A verba é adiantada uma vez; a encomenda pode ser atendida por três origens.
import type { ItemDef } from '../../items'
import type { PilotLine } from '../../pilotLines'
import type { QuestDef } from '../../quest'
import type { Npc } from '../../stories'
import { FREIBURG, H, comAjuda, type MissaoDef } from './tipos'

const id = 'ms-encomenda'
const nome = 'Um peso para as folhas'
const { lingua, regiao } = FREIBURG
const npcs: Record<string, Npc> = {
  'ms-encomenda-leona': { nome: 'Leona Maier', papel: 'organiza oficinas de caligrafia', lingua },
  'ms-encomenda-tilo': { nome: 'Tilo Hess', papel: 'vende artigos de papelaria na feira', lingua },
  'ms-encomenda-suse': { nome: 'Suse Kern', papel: 'artesã de madeira na Konviktstraße', lingua },
}
const items: ItemDef[] = [
  { id: 'ms-encomenda-peso', kind: 'objeto', nome: 'Briefbeschwerer', glosa: 'peso de papel da encomenda', origem: 'muensterplatz', usos: [id], raridade: 'comum', protegido: true, unico: true },
  { id: 'ms-encomenda-pena', kind: 'lembranca', nome: 'Schreibfeder', glosa: 'pena de caligrafia de Leona', origem: 'ms-encomenda-leona', usos: [], raridade: 'incomum', unico: true },
  { id: 'ms-encomenda-amostra', kind: 'lembranca', nome: 'Holzprobe mit Schriftzug', glosa: 'amostra de madeira com inscrição de Suse', origem: 'ms-encomenda-suse', usos: [], raridade: 'incomum', unico: true },
  { id: 'ms-encomenda-exlibris', kind: 'lembranca', nome: 'Handgedrucktes Exlibris', glosa: 'ex-líbris impresso à mão por Leona', origem: 'ms-encomenda-leona', usos: [], raridade: 'incomum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: 'ms-encomenda-aceitar', lingua, modalidade: 'ler', cena: 'bilhete de encomenda de Leona ao lado dos 4 € na mesa do café',
    nivel: {
      A0: { fala: 'Für meine Werkstatt: Bringen Sie bitte einen kleinen Briefbeschwerer mit. Hier sind vier Euro. Danke! – Leona', glosa: 'Para minha oficina: traga um pequeno peso de papel, por favor. Aqui estão quatro euros. Obrigada! – Leona', ensina: ['de.A0.preco', 'de.A1.favor'],
        pergunta: 'O que Leona encomenda e quanto deixa de verba?',
        opcoes: ['Um pequeno peso de papel, com 4 € de verba', 'Quatro pesos de papel pequenos, sem verba', 'Uma caixa de folhas, com 4 € de verba'], certa: 0,
        porque: ['„einen kleinen Briefbeschwerer“ é um pequeno peso de papel, e „vier Euro“ são 4 €.', '„vier“ refere-se aos euros („vier Euro“), não à quantidade de pesos.', 'Ela pede um „Briefbeschwerer“ (peso de papel) para segurar as folhas.'] },
      B1: { fala: 'Für die Schreibwerkstatt im Hof: Bringen Sie bitte einen Briefbeschwerer ohne scharfe Kanten mit. Hier sind vier Euro dafür – wenn etwas übrig bleibt, dürfen Sie das Geld behalten. – Leona', glosa: 'Para a oficina de caligrafia no pátio: traga um peso de papel sem bordas afiadas, por favor. Aqui estão quatro euros para isso — se sobrar algo, pode ficar com o dinheiro. – Leona', ensina: ['de.A0.preco', 'de.A1.favor'],
        pergunta: 'Qual exigência Leona faz e o que acontece se sobrar verba?',
        opcoes: ['Peso sem pontas afiadas; a sobra fica com você', 'Peso bem grande; a sobra precisa voltar com o recibo', 'Peso de vidro novo; se sobrar dinheiro, compre mais folhas'], certa: 0,
        porque: ['„ohne scharfe Kanten“ pede bordas sem pontas e „dürfen Sie das Geld behalten“ deixa a sobra com você.', 'O recado não exige tamanho grande nem devolução da sobra.', 'Ela não exige vidro novo nem compra de folhas: a sobra fica com você.'] },
    },
  },
  {
    id: 'ms-encomenda-comprar', npc: 'ms-encomenda-tilo', lingua, modalidade: 'falar', cena: 'feirante mostra o peso simples em estoque',
    nivel: {
      A0: { fala: 'Guten Tag! Der kleine Briefbeschwerer kostet vier Euro.', glosa: 'Bom dia! O peso de papel pequeno custa quatro euros.', ensina: ['de.A0.preco'],
        pergunta: 'Aceite o peso pequeno por quatro euros.',
        opcoes: ['Ich nehme den kleinen für vier Euro.', 'Ich nehme den kleinen für fünf Euro.', 'Ich nehme den großen für vier Euro.'], certa: 0,
        opcoesGlosa: ['Levo o pequeno por quatro euros.', 'Levo o pequeno por cinco euros.', 'Levo o grande por quatro euros.'],
        porque: ['„Ich nehme“ confirma a compra e „vier“ é o preço certo.', '„fünf“ significa cinco, não quatro.', '„groß“ é grande, mas a oferta é do pequeno.'] },
      B1: { fala: 'Das große Modell ist schon reserviert. Der kleine Briefbeschwerer ist schwer genug für einzelne Blätter und kostet vier Euro. Soll ich ihn für Sie einpacken?', glosa: 'O modelo grande já está reservado. O peso pequeno é pesado o bastante para folhas soltas e custa quatro euros. Devo embrulhá-lo para o senhor?', ensina: ['de.A0.preco', 'de.B1.negociar'],
        pergunta: 'Feche a compra do modelo disponível pelo valor anunciado.',
        opcoes: ['Einverstanden, ich nehme den kleinen für vier Euro. Bitte packen Sie ihn ein.', 'Einverstanden, ich nehme das reservierte Modell für vier Euro.', 'Einverstanden, ich nehme den kleinen für vierzehn Euro.'], certa: 0,
        opcoesGlosa: ['Combinado, levo o pequeno por quatro euros. Embrulhe-o, por favor.', 'Combinado, levo o modelo reservado por quatro euros.', 'Combinado, levo o pequeno por quatorze euros.'],
        porque: ['„Einverstanden“ fecha o acordo; „den kleinen“ é o modelo disponível.', 'O modelo grande está reservado („schon reserviert“).', '„vierzehn“ é quatorze, não quatro.'] },
    },
  },
  {
    id: 'ms-encomenda-encomendar', npc: 'ms-encomenda-suse', lingua, modalidade: 'falar', cena: 'artesã oferece reaproveitar uma sobra de madeira pesada',
    nivel: {
      A0: { fala: 'Hallo! Ich habe noch etwas Holz übrig. Was brauchen Sie?', glosa: 'Olá! Ainda tenho um pouco de madeira sobrando. Do que o senhor precisa?', ensina: ['de.A1.pedir'],
        pergunta: 'Encomende um pequeno peso de papel de madeira.',
        opcoes: ['Haben Sie vielleicht ein schweres Stück für einen kleinen Briefbeschwerer?', 'Haben Sie vielleicht Papier für einen kleinen Briefbeschwerer?', 'Haben Sie vielleicht einen großen Tisch übrig?'], certa: 0,
        opcoesGlosa: ['A senhora teria por acaso um pedaço pesado para um pequeno peso de papel?', 'A senhora teria por acaso papel para um pequeno peso de papel?', 'A senhora teria por acaso uma mesa grande sobrando?'],
        porque: ['O pedido usa „Haben Sie vielleicht“ e especifica um pedaço pesado para o peso de papel.', '„Papier“ é papel; a artesã ofereceu madeira.', '„Tisch“ é mesa, não o pequeno peso pedido.'] },
      B1: { fala: 'Von einer Schublade ist noch ein schweres Stück Holz übrig. Wenn Sie möchten, schleife ich es rund und bringe einen kleinen Schriftzug an – für die Werkstatt von Leona mache ich das gern kostenlos.', glosa: 'Sobrou um pedaço pesado de madeira de uma gaveta. Se o senhor quiser, lixo as bordas para arredondá-las e coloco uma pequena inscrição. Para a oficina de Leona faço isso de graça, com prazer.', ensina: ['de.A1.pedir', 'de.A1.favor'],
        pergunta: 'Faça o pedido com cortesia, aproveitando a sobra de madeira.',
        opcoes: ['Könnten Sie daraus bitte einen Briefbeschwerer für Leona machen?', 'Könnten Sie daraus bitte eine neue Schublade für Leona machen?', 'Könnten Sie mir bitte einen neuen Tisch herstellen?'], certa: 0,
        opcoesGlosa: ['A senhora poderia fazer disso um peso de papel para Leona, por favor?', 'A senhora poderia fazer disso uma nova gaveta para Leona, por favor?', 'A senhora poderia fabricar uma mesa nova para mim, por favor?'],
        porque: ['„Könnten Sie …?“ faz o pedido com cortesia, „daraus“ significa desse material e „Briefbeschwerer“ é o objeto encomendado.', '„Schublade“ é a gaveta de onde veio a sobra, não o pedido.', 'A oferta é reaproveitar a sobra para Leona, não construir uma mesa.'] },
    },
  },
  {
    id: 'ms-encomenda-aviso', lingua, modalidade: 'ler', cena: 'cartaz de uma caixa de doações na Gerberau',
    nivel: {
      A0: { fala: 'Für alle, gratis. Der Briefbeschwerer liegt in der Kiste links. Rechts: Tassen.', glosa: 'Para todos, grátis. O peso de papel está na caixa à esquerda. À direita: xícaras.', ensina: ['de.A0.direcoes', 'de.A1.onde'],
        pergunta: 'Qual caixa tem a peça que Leona pediu?',
        opcoes: ['A caixa da esquerda', 'A caixa da direita', 'Nenhuma; as duas têm xícaras'], certa: 0,
        porque: ['„links“ indica a esquerda; é lá que o peso está.', 'À direita („rechts“) há xícaras.', 'A caixa esquerda contém o „Briefbeschwerer“.'] },
      B1: { fala: 'Diese Dinge sind zu verschenken. Links liegt in der Kiste ein alter Briefbeschwerer aus Glas, der trotz eines Kratzers noch gut funktioniert. In der Kiste rechts stehen Tassen. Bitte nehmen Sie nur, was Sie brauchen.', glosa: 'Estas coisas são para doação. À esquerda há na caixa um antigo peso de vidro, que apesar de um arranhão ainda funciona bem. Na caixa à direita há xícaras. Leve apenas o que precisar, por favor.', ensina: ['de.A1.onde', 'de.A0.direcoes'],
        pergunta: 'O que você pode levar para atender à encomenda, sem gastar?',
        opcoes: ['O peso de vidro arranhado, da caixa esquerda', 'Uma xícara da caixa direita para usar como peso', 'O peso da esquerda, mas só depois de pagar o arranhão'], certa: 0,
        porque: ['„zu verschenken“ é para doação; o peso ainda funciona („noch gut funktioniert“).', 'A caixa direita tem xícaras, não o peso da encomenda.', '„zu verschenken“ não exige pagamento; o arranhão é só desgaste.'] },
    },
  },
]
const livre = ['ms-encomenda-adquirido']
const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'ms-encomenda-inicio', fins: ['ms-encomenda-fim-novo', 'ms-encomenda-fim-feito', 'ms-encomenda-fim-usado'],
  nos: [
    { id: 'ms-encomenda-inicio', regiao, lugar: 'cafe', checkpoint: true,
      objetivo: 'O vento leva as folhas da oficina de caligrafia de Leona. Ela encomenda um peso de papel que não tenha pontas e deixa 4 € de verba. Se sobrar dinheiro, fica com você pelo tempo da busca.',
      ajuda: H('Aceite a encomenda de Leona.', 'Há papelaria na praça, artesã na Konviktstraße e doações na Gerberau.', 'O objeto precisa manter as folhas no lugar.', 'Briefbeschwerer = peso de papel.', 'Recolha a verba e escolha uma das três origens.'),
      saidas: [
        ...comAjuda({ acao: 'ler', texto: 'Ler o pedido de Leona e recolher os 4 € de verba', para: 'ms-encomenda-escolha', dar: { euro: 4 }, op: 'ms-encomenda-aceitar' }, lines[0], 'entender encomenda e orçamento'),
      ],
    },
    { id: 'ms-encomenda-escolha', regiao, lugar: 'muensterplatz', checkpoint: true,
      objetivo: 'A banca vende uma versão simples. Você também pode pedir uma peça feita sob medida ou buscar uma usada que ainda funcione. Onde vai procurar?',
      ajuda: H('A encomenda aceita uma peça de qualquer uma das três origens.', 'Tilo na praça, Suse na Konviktstraße ou a caixa de doações da Gerberau.', 'O modelo grande na vitrine tem uma etiqueta de reserva.', 'Reserviert = reservado; gratis = grátis.', 'Com 4 €, compre o pequeno. Se preferir, peça a Suse ou leia o aviso das doações.'),
      saidas: [
        ...comAjuda({ acao: 'comprar', texto: 'Comprar o peso pequeno novo por 4 €', para: 'ms-encomenda-entrega', sem: livre, tomar: { euro: 4 }, dar: { 'ms-encomenda-peso': 1 }, op: 'ms-encomenda-aquisicao', marca: [...livre, 'ms-encomenda-novo'] }, lines[1], 'confirmar compra e preço'),
        { id: 'ms-encomenda-visitar-suse', acao: 'viajar', texto: 'Ir à Konviktstraße pedir a Suse uma peça sob medida', para: 'ms-encomenda-oficina', sem: livre },
        { id: 'ms-encomenda-visitar-doacoes', acao: 'viajar', texto: 'Procurar entre as doações da Gerberau', para: 'ms-encomenda-doacoes', sem: livre },
        { id: 'ms-encomenda-reservado', acao: 'comprar', texto: 'Tentar comprar o modelo maior exposto na vitrine', para: 'ms-encomenda-falha', sem: [...livre, 'ms-encomenda-recusa'] },
        { id: 'ms-encomenda-retomar', acao: 'entregar', texto: 'Já tenho o peso: levar a Leona', para: 'ms-encomenda-entrega', flags: livre },
      ],
    },
    { id: 'ms-encomenda-falha', regiao, lugar: 'muensterplatz',
      objetivo: 'O peso da vitrine já foi reservado por outra cliente. A venda foi recusada, sem cobrar nada de você.',
      ajuda: H('Não houve cobrança.', 'A banca ainda tem o modelo pequeno; há duas alternativas fora da feira.', 'Não é necessário que o peso seja grande.', 'Schon reserviert = já reservado.', 'Volte e escolha o pequeno, a encomenda na oficina ou a doação.'),
      saidas: [{ id: 'ms-encomenda-aceitar-recusa', acao: 'anotar', texto: 'Anotar que o modelo grande está reservado e buscar outro', para: 'ms-encomenda-escolha', marca: ['ms-encomenda-recusa'] }],
    },
    { id: 'ms-encomenda-oficina', regiao, lugar: 'cidade-konviktstrasse',
      objetivo: 'Suse tem sobras pesadas de madeira e se ofereceu para fazer uma peça pequena para a oficina de Leona. Faça o pedido ou procure outra origem.',
      ajuda: H('Peça a peça com a forma e o material certos.', 'Suse reaproveita madeira da oficina.', 'Um peso pequeno, com bordas arredondadas, basta.', 'Holz = madeira; übrig = sobrando.', 'Peça um Briefbeschwerer para Leona, feito da sobra de madeira.'),
      saidas: [
        ...comAjuda({ acao: 'perguntar', texto: 'Encomendar a Suse o peso de madeira e recolher a peça pronta', para: 'ms-encomenda-entrega', sem: livre, dar: { 'ms-encomenda-peso': 1 }, op: 'ms-encomenda-aquisicao', marca: [...livre, 'ms-encomenda-feito'] }, lines[2], 'fazer encomenda com cortesia'),
        { id: 'ms-encomenda-sair-oficina', acao: 'viajar', texto: 'Voltar à praça e procurar outro peso', para: 'ms-encomenda-escolha' },
      ],
    },
    { id: 'ms-encomenda-doacoes', regiao, lugar: 'gerberau',
      objetivo: 'Duas caixas junto a uma porta têm objetos para reaproveitamento. Leia o aviso para identificar o peso de papel.',
      ajuda: H('Escolha a caixa que contém o peso.', 'O aviso está na porta junto às duas caixas.', 'A peça de vidro ainda funciona mesmo arranhada.', 'Links = esquerda; rechts = direita.', 'O peso está na caixa à esquerda e pode ser levado de graça.'),
      saidas: [
        ...comAjuda({ acao: 'ler', texto: 'Ler o aviso e identificar a caixa certa', para: 'ms-encomenda-achado', sem: livre }, lines[3], 'localizar objeto disponível'),
        { id: 'ms-encomenda-sair-doacoes', acao: 'viajar', texto: 'Voltar à praça e procurar outro peso', para: 'ms-encomenda-escolha' },
      ],
    },
    { id: 'ms-encomenda-achado', regiao, lugar: 'gerberau',
      objetivo: 'O peso de vidro tem um arranhão, mas a base é plana e as bordas são lisas. O cartaz permite recolhê-lo.',
      ajuda: H('Confira se a peça serve antes de pegá-la.', 'Use a caixa à esquerda.', 'O arranhão não impede o uso.', 'Zu verschenken = para doar.', 'Recolha o peso usado e leve-o à oficina de caligrafia.'),
      saidas: [{ id: 'ms-encomenda-recolher-usado', acao: 'pegar', texto: 'Recolher o peso usado que atende ao pedido', para: 'ms-encomenda-entrega', sem: livre, dar: { 'ms-encomenda-peso': 1 }, op: 'ms-encomenda-aquisicao', marca: [...livre, 'ms-encomenda-usado'] }],
    },
    { id: 'ms-encomenda-entrega', regiao, lugar: 'cafe',
      objetivo: 'Volte ao café onde Leona prepara a oficina. Deixe o peso na mesa reservada a ela; a peça será usada na próxima sessão.',
      ajuda: H('A encomenda já está na bolsa.', 'Leona reservou a mesa junto à janela.', 'O agradecimento depende da origem do peso.', 'Für Leona = para Leona.', 'Deixe a peça que você conseguiu e recolha o agradecimento correspondente.'),
      saidas: [
        { id: 'ms-encomenda-entregar-novo', acao: 'entregar', texto: 'Entregar a compra e recolher a pena de caligrafia', para: 'ms-encomenda-fim-novo', flags: ['ms-encomenda-novo'], sem: ['ms-encomenda-feito', 'ms-encomenda-usado'], tomar: { 'ms-encomenda-peso': 1 }, dar: { 'ms-encomenda-pena': 1 }, op: 'ms-encomenda-fecho', lembra: { npc: 'ms-encomenda-leona', fato: 'ms-encomenda-compra' } },
        { id: 'ms-encomenda-entregar-feito', acao: 'entregar', texto: 'Entregar a peça sob medida e guardar a amostra gravada', para: 'ms-encomenda-fim-feito', flags: ['ms-encomenda-feito'], sem: ['ms-encomenda-novo', 'ms-encomenda-usado'], tomar: { 'ms-encomenda-peso': 1 }, dar: { 'ms-encomenda-amostra': 1 }, op: 'ms-encomenda-fecho', lembra: { npc: 'ms-encomenda-leona', fato: 'ms-encomenda-trabalho' } },
        { id: 'ms-encomenda-entregar-usado', acao: 'entregar', texto: 'Entregar a peça recuperada e guardar o ex-líbris', para: 'ms-encomenda-fim-usado', flags: ['ms-encomenda-usado'], sem: ['ms-encomenda-novo', 'ms-encomenda-feito'], tomar: { 'ms-encomenda-peso': 1 }, dar: { 'ms-encomenda-exlibris': 1 }, op: 'ms-encomenda-fecho', lembra: { npc: 'ms-encomenda-leona', fato: 'ms-encomenda-reuso' } },
      ],
    },
    { id: 'ms-encomenda-fim-novo', regiao, lugar: 'cafe', objetivo: 'A peça nova segura a primeira folha da oficina. Leona agradece com uma pena de caligrafia.', saidas: [] },
    { id: 'ms-encomenda-fim-feito', regiao, lugar: 'cafe', objetivo: 'O peso ganhou a inscrição da oficina. Suse mandou também uma amostra gravada para você guardar.', saidas: [] },
    { id: 'ms-encomenda-fim-usado', regiao, lugar: 'cafe', objetivo: 'O vidro antigo ganhou nova utilidade. Leona imprime um ex-líbris de presente para você.', saidas: [] },
  ],
}

export const ENCOMENDA: MissaoDef = {
  id, nome, tipo: 'Encomenda', grupo: 'Afazeres e ofícios', ...FREIBURG, def, items, npcs, lines,
  finais: { 'ms-encomenda-fim-novo': 'Comprar na feira (4 €)', 'ms-encomenda-fim-feito': 'Encomendar na oficina de Suse', 'ms-encomenda-fim-usado': 'Buscar um peso de papel nas doações' },
  recompensas: 'Pena de caligrafia, amostra de madeira gravada ou ex-líbris. Você fica com o restante da verba.',
  falhas: { 'ms-encomenda-falha': { aconteceu: 'O peso de papel da vitrine já está reservado. Você não gastou nada.', reparo: 'Volte à escolha e tente o modelo menor, uma peça sob medida ou um peso usado.' } },
  fatos: {
    'ms-encomenda-adquirido': 'peso já obtido', 'ms-encomenda-novo': 'comprar a peça nova', 'ms-encomenda-feito': 'receber a peça sob medida',
    'ms-encomenda-usado': 'recuperar a peça usada', 'ms-encomenda-recusa': 'modelo da vitrine reservado',
  },
  memoria: { 'ms-encomenda-leona': {
    'ms-encomenda-compra': { de: 'Der neue Briefbeschwerer passt genau. Danke!', pt: 'O peso de papel novo serve direitinho. Obrigada!' },
    'ms-encomenda-trabalho': { de: 'Suses Schriftzug ist wunderbar. Danke für die Bestellung!', pt: 'A inscrição de Suse é maravilhosa. Obrigada pela encomenda!' },
    'ms-encomenda-reuso': { de: 'Schön, dass das alte Glas wieder gebraucht wird!', pt: 'Que bom que o vidro velho voltou a ser utilizado!' },
  } },
  fim: 'As folhas ficaram no lugar. Sua lembrança está na Bolsa; a Casa mostra a procedência ao expor.',
}
