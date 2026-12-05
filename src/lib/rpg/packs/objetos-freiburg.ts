// Conteúdo autoral para a Freiburg fictícia do RPG. IDs dos objetos antigos não são redeclarados.
// Os preços, inscrições e comerciantes são do jogo. As tradições vêm das referências já
// curadas em calendar.ts, packs/festival-fasnet.ts, packs/misterio-pao.ts e docs/rpg-visao-backlog.md.
import type { ItemDef } from '../items'
import type { StoryPack } from '../stories'
import type { FichaItem, OfertaLocal, Termo } from '../inventario/types'

export const BREZEL = 'freiburg-brezel'
export const RECIBO = 'freiburg-kassenbon'
export const LUPA = 'freiburg-lupe'
export const CANECA = 'tasse' // a mesma lembrança entregue na história do relógio cuco
export const OBJETOS_ITEMS: ItemDef[] = [
  { id: BREZEL, kind: 'objeto', nome: 'die Brezel', glosa: 'brezel salgada, fresca da padaria', origem: 'loot-frau-pfaff', usos: ['lanche', 'presente'], raridade: 'comum' },
  { id: RECIBO, kind: 'documento', nome: 'der Kassenbon', glosa: 'recibo da compra', origem: 'lojas-freiburg', usos: ['conferir-compra'], raridade: 'comum' },
  { id: LUPA, kind: 'objeto', nome: 'die Lupe', glosa: 'lupa de mão', origem: 'herr-brandt', usos: ['inspecionar-caneca'], raridade: 'incomum', unico: true },
]

const t = (lema: string, forma: string, glosa: string, frase: string, traducao: string, sentido: string): Termo => ({ lema, forma, glosa, frase, traducao, sentido })
export const FICHAS_FREIBURG: Readonly<Record<string, FichaItem>> = {
  [CANECA]: {
    categoria: 'colecionavel', figura: 'caneca', lingua: 'de', nome: 'die Glühweintasse',
    A1: { texto: 'Das ist eine Tasse vom Weihnachtsmarkt. Sie ist aus Keramik. Für die Tasse zahlt man Pfand.', pt: 'Esta é uma caneca do mercado de Natal. É de cerâmica. Pela caneca paga-se um depósito.' },
    B1: { texto: 'Die Tasse aus gebrannter Keramik erinnert an einen Winterabend auf dem Rathausplatz. Wer das Gefäß zurückgibt, bekommt das Pfand zurück. Viele Besucher behalten ihre Tasse als Andenken.', pt: 'A caneca de cerâmica queimada lembra uma noite de inverno no Rathausplatz. Quem devolve o recipiente recebe o depósito de volta. Muitos visitantes ficam com a caneca como lembrança.' },
    cultura: 'Em muitos mercados de Natal, o Pfand é uma caução cobrada pelo recipiente, separada da bebida. Kinderpunsch é uma opção sem álcool. A caneca desta aventura fica como lembrança, em vez de voltar ao balcão.',
    variantes: [{ forma: 'die Tasse', nota: 'xícara ou caneca, em geral com alça' }, { forma: 'der Becher', nota: 'copo ou recipiente, geralmente sem alça' }, { forma: 'das Haferl', nota: 'regionalismo bávaro/austríaco para caneca; não é o termo local padrão de Freiburg' }],
    funcao: 'Lembrança única: pode ser exposta em casa. Uma lupa permite examinar a inscrição no fundo.',
    termos: [
      t('Glühweintasse', 'Glühweintasse', 'caneca de vinho quente', 'Ich behalte die Glühweintasse.', 'Vou ficar com a caneca de vinho quente.', 'caneca-mercado-natal'),
      t('Pfand', 'Pfand', 'caução retornável', 'Für die Tasse zahlt man drei Euro Pfand.', 'A caneca tem uma caução de três euros.', 'deposito-retornavel'),
      t('zurückgeben', 'zurückgibt', 'devolver', 'Wer die Tasse zurückgibt, bekommt das Pfand zurück.', 'Quem devolve a caneca recebe o depósito de volta.', 'devolver-objeto'),
      t('Andenken', 'Andenken', 'lembrança', 'Ich behalte die Tasse als Andenken.', 'Fico com a caneca como lembrança.', 'lembranca-objeto'),
    ],
    fonteCultural: 'https://weihnachtsmarkt.freiburg.de/', evento: 'weihnachtsmarkt',
  },
  [BREZEL]: {
    categoria: 'consumivel', figura: 'brezel', lingua: 'de',
    A1: { texto: 'Die Brezel ist frisch. Sie ist braun und hat Salz. Sie kommt aus der Bäckerei.', pt: 'A brezel está fresca. É marrom e tem sal. Vem da padaria.' },
    B1: { texto: 'Die frisch gebackene Laugenbrezel hat eine glänzende Kruste mit grobem Salz. Sie schmeckt besonders gut, wenn sie noch warm ist. Man kann sie unterwegs essen oder mit jemandem teilen.', pt: 'A brezel recém-assada de massa alcalina tem uma crosta brilhante com sal grosso. É especialmente saborosa ainda quente. Pode-se comê-la no caminho ou compartilhá-la com alguém.' },
    cultura: 'A Laugenbrezel é um pão entrançado típico das padarias do sul da Alemanha. O banho alcalino antes de assar dá cor e sabor à crosta. As formas e espessuras variam entre regiões.',
    variantes: [{ forma: 'die Laugenbrezel', nota: 'nome específico da brezel de massa alcalina' }, { forma: 'die Breze', nota: 'forma regional, comum na Baviera' }],
    funcao: 'Compartilhar durante um passeio com a Frau Keller ou oferecer a ela uma brezel inteira no Stadtgarten; em ambos os casos sai uma unidade da bolsa.',
    termos: [
      t('Brezel', 'Brezel', 'brezel (pão entrançado)', 'Eine Brezel, bitte!', 'Uma brezel, por favor!', 'pao'),
      t('frisch', 'frisch', 'fresco', 'Die Brezel ist noch frisch.', 'A brezel ainda está fresca.', 'fresco-alimento'),
      t('Kruste', 'Kruste', 'crosta do pão', 'Die Kruste ist knusprig.', 'A crosta está crocante.', 'crosta-pao'),
      t('teilen', 'teilen', 'compartilhar', 'Wollen wir die Brezel teilen?', 'Vamos compartilhar a brezel?', 'compartilhar'),
    ],
    fonteCultural: 'https://www.germany.travel/en/experience-enjoy/german-bread-and-baked-goods.html',
  },
  [RECIBO]: {
    categoria: 'aprendizado', figura: 'recibo', lingua: 'de',
    A1: { texto: 'Das ist dein Kassenbon. Hier steht der Preis. Die Summe steht unten.', pt: 'Este é seu recibo. Aqui está o preço. O total está embaixo.' },
    B1: { texto: 'Auf dem Kassenbon stehen die einzelnen Posten und die Gesamtsumme. Bei einem Getränk kann das Pfand extra aufgeführt sein. Wer bar bezahlt, kann das Rückgeld anhand des Bons prüfen.', pt: 'No recibo constam os itens separados e o total. Em uma bebida, a caução pode estar discriminada à parte. Quem paga em dinheiro pode conferir o troco pelo recibo.' },
    cultura: 'Kassenbon, Bon e Kassenzettel aparecem na fala cotidiana. O Pfand pode vir separado na conta; bar indica pagamento em dinheiro. Os valores da compra desta aventura ficam no seu histórico.',
    variantes: [{ forma: 'der Kassenzettel', nota: 'outra maneira de dizer recibo de caixa' }, { forma: 'der Bon', nota: 'forma curta, usada no balcão' }],
    funcao: 'Conferir a compra e os euros pagos no histórico do objeto. Os exemplos abaixo são frases de aprendizagem, não valores de uma transação.',
    termos: [
      t('Kassenbon', 'Kassenbon', 'recibo de caixa', 'Brauchen Sie den Kassenbon?', 'Precisa do recibo?', 'recibo'),
      t('Pfand', 'Pfand', 'caução retornável', 'Das Pfand steht auf dem Bon.', 'A caução consta no recibo.', 'deposito-retornavel'),
      t('Summe', 'Summe', 'total', 'Die Summe steht ganz unten.', 'O total está no fim.', 'total-conta'),
      t('bar', 'bar', 'em dinheiro', 'Ich zahle bar.', 'Pago em dinheiro.', 'pagamento-dinheiro'),
      t('Rückgeld', 'Rückgeld', 'troco', 'Hier ist Ihr Rückgeld.', 'Aqui está seu troco.', 'troco'),
    ],
  },
  [LUPA]: {
    categoria: 'ferramenta', figura: 'lupa', lingua: 'de',
    A1: { texto: 'Das ist eine Lupe. Damit sieht man kleine Buchstaben besser.', pt: 'Esta é uma lupa. Com ela se veem melhor letras pequenas.' },
    B1: { texto: 'Mit der Lupe lassen sich feine Zeichen und Stempel auf der Unterseite alter Gegenstände erkennen. Die Inschrift auf der Weihnachtstasse ist damit leichter zu entziffern.', pt: 'Com a lupa é possível reconhecer sinais finos e carimbos na parte inferior de objetos antigos. Com ela fica mais fácil decifrar a inscrição na caneca de Natal.' },
    cultura: 'Marcas de fabricante e inscrições ajudam a situar objetos, mas não comprovam sozinhas a idade ou autenticidade de uma peça.',
    funcao: 'Examinar a marca no fundo da sua Glühweintasse. A descoberta fica na ficha da caneca e no diário, sem gastar a lupa.',
    termos: [
      t('Lupe', 'Lupe', 'lupa', 'Mit der Lupe sehe ich mehr.', 'Com a lupa vejo mais.', 'instrumento-optico'),
      t('Inschrift', 'Inschrift', 'inscrição', 'Die Inschrift ist sehr klein.', 'A inscrição é muito pequena.', 'texto-gravado'),
      t('Unterseite', 'Unterseite', 'face inferior', 'Die Marke ist auf der Unterseite.', 'A marca está na parte inferior.', 'parte-inferior'),
    ],
  },
  'festival-plakette': {
    categoria: 'colecionavel', figura: 'plaqueta', lingua: 'de',
    A1: { texto: 'Das ist eine Plakette von der Fasnet. Die Narren tragen Masken. Sie rufen: Narri – Narro!', pt: 'Esta é uma plaqueta da Fasnet. Os foliões usam máscaras. Eles gritam: Narri – Narro!' },
    B1: { texto: 'Die Plakette erinnert an den Umzug mit der Narrenzunft. Bei der alemannischen Fasnet tragen viele Narren geschnitzte Holzlarven und ein Häs. Mit dem Narrenruf grüßen sie einander.', pt: 'A plaqueta lembra o desfile com a guilda de foliões. Na Fasnet alemânica, muitos foliões usam máscaras de madeira entalhada e um traje tradicional. Saúdam-se com o grito carnavalesco.' },
    cultura: 'Fasnet é o carnaval alemânico. Larve também significa máscara nesse contexto (não a fase de um inseto). Os trajes e gritos variam de guilda para guilda.',
    variantes: [{ forma: 'die Fastnacht', nota: 'outra denominação do período festivo' }, { forma: 'die Larve', nota: 'regionalmente, máscara tradicional' }],
    funcao: 'Lembrança do desfile (ou ensaio) com a guilda; pode ir para a estante ou a parede.',
    termos: [
      t('Plakette', 'Plakette', 'plaqueta comemorativa', 'Die Plakette ist von der Fasnet.', 'A plaqueta é da Fasnet.', 'insignia'),
      t('Larve', 'Larve', 'máscara de Fasnet', 'Der Narr trägt eine Larve.', 'O folião usa uma máscara.', 'mascara-fasnet'),
      t('Umzug', 'Umzug', 'desfile', 'Wir gehen beim Umzug mit.', 'Participamos do desfile.', 'desfile'),
    ],
    fonteCultural: 'https://visit.freiburg.de/en/freiburg-fasnet', evento: 'fasnet',
  },
  'astro-mondfoto': {
    categoria: 'colecionavel', figura: 'lua', lingua: 'de',
    A1: { texto: 'Das ist dein Foto vom Mond. Auf dem Mond sieht man Krater. Das Foto ist aus der Sternwarte.', pt: 'Esta é sua foto da Lua. Na Lua veem-se crateras. A foto é do observatório.' },
    B1: { texto: 'Das Foto entstand mit dem Handy am Okular des Teleskops. Die Krater auf der Mondoberfläche stammen von Einschlägen. An der Grenze zwischen Licht und Schatten erkennt man ihre Form besonders gut.', pt: 'A foto foi feita com o celular junto à ocular do telescópio. As crateras da superfície lunar vêm de impactos. No limite entre luz e sombra, reconhece-se especialmente bem sua forma.' },
    cultura: 'A fotografia afocal usa uma câmera junto à ocular. As crateras costumam destacar-se com a luz rasante, perto do limite entre o lado iluminado e o lado escuro.',
    funcao: 'Recordação autoral da sua noite no observatório; pode ficar exposta em casa.',
    termos: [
      t('Mond', 'Mond', 'Lua', 'Heute fotografieren wir den Mond.', 'Hoje fotografamos a Lua.', 'satelite-terra'),
      t('Krater', 'Krater', 'cratera', 'Auf dem Mond sieht man viele Krater.', 'Na Lua veem-se muitas crateras.', 'cratera-impacto'),
      t('Okular', 'Okular', 'ocular', 'Schau durch das Okular.', 'Olhe pela ocular.', 'ocular-optica'),
    ],
  },
  'pao-tuete': {
    categoria: 'missao', figura: 'saco', lingua: 'de',
    A1: { texto: 'Diese Tüte ist alt. Sie ist aus Papier. Auf der Tüte steht eine Adresse.', pt: 'Este saco é velho. É de papel. No saco está escrito um endereço.' },
    B1: { texto: 'Der alte Papierbeutel trägt einen verblichenen Stempel der Bäckerei Hug. Die Adresse in der Gerberau passt nicht zur heutigen Verkaufsstelle auf dem Münsterplatz.', pt: 'O saco de papel velho traz um carimbo desbotado da padaria Hug. O endereço na Gerberau não corresponde à banca atual no Münsterplatz.' },
    cultura: 'O endereço e a padaria desta pista são ficcionais. Sacos de papel com a marca de uma padaria são um registro de comércio cotidiano.',
    variantes: [{ forma: 'die Papiertüte', nota: 'saco de papel' }, { forma: 'der Papierbeutel', nota: 'outra forma para saco de papel' }],
    funcao: 'Pista da investigação “O pão que encolheu”. Leve-a ao capítulo seguinte no Diário, sem descartá-la.',
    termos: [
      t('Tüte', 'Tüte', 'saco', 'Die Tüte ist aus Papier.', 'O saco é de papel.', 'saco-embalagem'),
      t('Stempel', 'Stempel', 'carimbo', 'Der Stempel ist kaum zu lesen.', 'Mal se consegue ler o carimbo.', 'marca-carimbada'),
      t('Adresse', 'Adresse', 'endereço', 'Welche Adresse steht auf der Tüte?', 'Que endereço está escrito no saco?', 'endereco'),
    ],
  },
  'pao-form': {
    categoria: 'missao', figura: 'forma', lingua: 'de',
    A1: { texto: 'Die Form ist aus Holz. Im Holz stehen zwei Zahlen: 1317 und 1911.', pt: 'A forma é de madeira. Na madeira estão dois números: 1317 e 1911.' },
    B1: { texto: 'Die hölzerne Brotform aus der Geschichte trägt eine alte Jahreszahl. Sie lässt sich mit den historischen Brotmaßen am Münster vergleichen.', pt: 'A forma de pão de madeira da história traz uma data antiga. Pode ser comparada às medidas históricas de pão no Münster.' },
    cultura: 'As medidas históricas de pão gravadas na torre do Münster são reais; esta forma e sua história familiar são ficção.',
    funcao: 'Objeto protegido da investigação. Seu destino é decidido na história “A forma de 1317”, não em uma venda genérica.',
    termos: [
      t('Brotform', 'Brotform', 'forma de pão', 'Die Brotform ist aus Holz.', 'A forma de pão é de madeira.', 'molde-pao'),
      t('Maß', 'Maß', 'medida', 'Das Maß ist im Stein zu sehen.', 'A medida pode ser vista na pedra.', 'medida-tamanho'),
      t('vergleichen', 'vergleichen', 'comparar', 'Wir vergleichen die beiden Formen.', 'Comparamos as duas formas.', 'comparar'),
    ],
  },
  'loot-schluessel': {
    categoria: 'missao', figura: 'chave', lingua: 'de',
    A1: { texto: 'Das sind Schlüssel mit einem roten Anhänger. Wer hat sie verloren?', pt: 'São chaves com um chaveiro vermelho. Quem as perdeu?' },
    B1: { texto: 'Der Schlüsselbund lag im Bächle. Der Aushang an der Bäckerei verrät, wem er gehört.', pt: 'O molho de chaves estava no Bächle. O aviso na padaria revela a quem pertence.' },
    cultura: 'O Bächle é uma rede de pequenos canais que percorre as ruas da cidade velha de Freiburg.',
    funcao: 'Devolver à Frau Pfaff; a rota existente da Rua também paga o Finderlohn.',
    termos: [
      t('Schlüsselbund', 'Schlüsselbund', 'molho de chaves', 'Ich habe einen Schlüsselbund gefunden.', 'Encontrei um molho de chaves.', 'chaves-conjunto'),
      t('verlieren', 'verloren', 'perder', 'Wer hat die Schlüssel verloren?', 'Quem perdeu as chaves?', 'perder-objeto'),
      t('Finderlohn', 'Finderlohn', 'recompensa pelo achado', 'Die Besitzerin gibt mir einen Finderlohn.', 'A dona me dá uma recompensa pelo achado.', 'recompensa-achado'),
    ],
  },
}

export const OFERTAS_FREIBURG: readonly OfertaLocal[] = [
  { item: BREZEL, lugarId: 'baeckerei', lugar: 'Bäckerei Pfaff · Münsterplatz', npc: 'loot-frau-pfaff', preco: 2, recibo: RECIBO, chamada: 'Eine frische Brezel? Zwei Euro, bitte.' },
  { item: CANECA, lugarId: 'rathausplatz', lugar: 'Weihnachtsmarkt · Rathausplatz', npc: 'freiburg-frau-vogt', preco: 6, pfand: 3, recibo: RECIBO, evento: 'weihnachtsmarkt', chamada: 'Kinderpunsch, drei Euro. Dazu drei Euro Pfand für die Tasse.' },
  { item: LUPA, lugarId: 'antiquariat', lugar: 'Antiquariat Brandt', npc: 'herr-brandt', preco: 4, recibo: RECIBO, chamada: 'Mit dieser Lupe sehen Sie auch kleine Inschriften. Vier Euro.' },
]

export const OBJETOS_FREIBURG: StoryPack = {
  id: 'objetos-freiburg', items: OBJETOS_ITEMS,
  npcs: { 'freiburg-frau-vogt': { nome: 'Frau Vogt', papel: 'vende Kinderpunsch na banca do mercado de Natal', lingua: 'de' } },
  memoria: {
    'frau-keller': { 'freiburg-brezel-lanche': { de: 'Die halbe Brezel im Stadtgarten war genau richtig. Gehen wir wieder eine Runde spazieren?', pt: 'Aquela metade da brezel no Stadtgarten caiu muito bem. Vamos dar outra volta?' }, 'freiburg-brezel-presente': { de: 'Danke noch einmal für die Brezel! Auf dem Spaziergang hat sie besonders gut geschmeckt.', pt: 'Obrigada mais uma vez pela brezel! No passeio ela estava especialmente gostosa.' } },
    'herr-brandt': { 'freiburg-tasse-inschrift': { de: 'Haben Sie die kleine Inschrift unter der Tasse gesehen? Solche Dinge machen ein Andenken persönlich.', pt: 'Viu a pequena inscrição sob a caneca? Essas coisas tornam uma lembrança pessoal.' } },
  },
  story: () => null,
}
