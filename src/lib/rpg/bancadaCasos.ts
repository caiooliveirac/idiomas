// Objetos que chegam à bancada do Herr Brandt (bancada.ts). Donos são moradores fictícios de Freiburg.
// Fatos reais usados como indício (com a conclusão que permitem):
// - Junghans, fábrica de relógios de Schramberg (Floresta Negra), fundada em 1861.
// - "Made in Germany": marca de origem exigida pela lei britânica de 1887 (Merchandise Marks Act).
// - Prata alemã: punção "800" com meia-lua e coroa, obrigatória desde 1888.
// - D.R.G.M. (Deutsches Reichsgebrauchsmuster): registro de modelo de utilidade usado de 1891 a 1952.
// - Hans Thoma (1839–1924), pintor da Floresta Negra, pintava a óleo; tinta acrílica para artistas só se
//   difundiu nos anos 1950.
// - Bollenhut com pompons vermelhos: traje das moças solteiras de Gutach e arredores.
// - Fraktur: letra comum em livros alemães até meados do século XX.
// Os fabricantes Gebr. Hauser (Lahr) e Kunstbedarf Müller são ficção.
import type { Caso } from './bancada'

export const CASOS: Caso[] = [
  {
    id: 'taschenuhr', tipo: 'venda', dono: 'Herr Albrecht', pede: 35,
    objeto: { de: 'eine Taschenuhr', pt: 'um relógio de bolso' },
    indicios: [
      { id: 'dono', dono: true, onde: 'o dono conta', modo: 'ouvir', de: 'Die Uhr ist von meinem Großvater. Sie läuft noch. Ich brauche das Geld für ein Fahrrad.', pt: 'O relógio é do meu avô. Ainda funciona. Preciso do dinheiro para uma bicicleta.' },
      { id: 'deckel', onde: 'dentro da tampa', modo: 'ler', de: 'Junghans · Schramberg · Made in Germany', pt: 'Junghans · Schramberg · Feito na Alemanha' },
      { id: 'werk', onde: 'o mecanismo', modo: 'olhar', de: 'Die Schrauben sind blau. Das Werk ist sauber, aber alt.', pt: 'Os parafusos são azuis. O mecanismo está limpo, mas é antigo.' },
      { id: 'kette', onde: 'a corrente', modo: 'olhar', de: 'Die Kette ist neu, aus dem Kaufhaus.', pt: 'A corrente é nova, de loja de departamentos.' },
      { id: 'krone', percebe: 1, onde: 'Avaliação: você repara', modo: 'olhar', de: 'Die Krone ist abgegriffen, wie nach vielen Jahren in der Hand.', pt: 'A coroa de corda está gasta, como depois de muitos anos na mão.' },
    ],
    verdade: { autentico: true, valor: 70, porque: 'Junghans de Schramberg com "Made in Germany", parafusos azulados a fogo e a coroa gasta de uso: original do começo do século XX. A corrente nova não muda nada.' },
  },
  {
    id: 'bierkrug', tipo: 'parecer', dono: 'Frau Huber',
    objeto: { de: 'ein Bierkrug mit Deckel', pt: 'uma caneca de cerveja com tampa' },
    indicios: [
      { id: 'dono', dono: true, onde: 'a dona conta', modo: 'ouvir', de: 'Meine Tante sagt, der Krug ist von 1871. Steht ja auch drauf!', pt: 'Minha tia diz que a caneca é de 1871. Está escrito nela!' },
      { id: 'bild', onde: 'a pintura', modo: 'ler', de: 'Gruß aus München · 1871', pt: 'Lembrança de Munique · 1871' },
      { id: 'boden', onde: 'embaixo da caneca', modo: 'ler', de: 'spülmaschinenfest', pt: 'pode ir à lava-louças' },
      { id: 'deckel', onde: 'a tampa', modo: 'olhar', de: 'Der Zinndeckel glänzt wie neu. Kein einziger Kratzer.', pt: 'A tampa de estanho brilha como nova. Nenhum arranhão.' },
      { id: 'abziehbild', percebe: 1, onde: 'Avaliação: você repara', modo: 'olhar', de: 'Das Bild ist ein Abziehbild, nicht mit der Hand gemalt.', pt: 'A imagem é um decalque, não pintada à mão.' },
    ],
    verdade: { autentico: false, valor: 10, porque: 'Uma caneca de 1871 não diria "pode ir à lava-louças". A data é decoração; a peça é lembrança recente.' },
  },
  {
    id: 'postkarte', tipo: 'venda', dono: 'Herr Okafor', pede: 6,
    objeto: { de: 'eine alte Postkarte von Freiburg', pt: 'um cartão-postal antigo de Freiburg' },
    indicios: [
      { id: 'dono', dono: true, onde: 'o dono conta', modo: 'ouvir', de: 'Die Karte war in einem Buch vom Flohmarkt. Ich sammle keine Karten.', pt: 'O cartão estava num livro da feira de pulgas. Eu não coleciono cartões.' },
      { id: 'vorne', onde: 'a frente', modo: 'ler', de: 'Gruß aus Freiburg im Breisgau – Münsterplatz', pt: 'Lembrança de Freiburg im Breisgau – Münsterplatz' },
      { id: 'marke', onde: 'o selo', modo: 'ler', de: 'Deutsches Reich · 5 Pfennig', pt: 'Império Alemão · 5 centavos (Pfennig)' },
      { id: 'stempel', onde: 'o carimbo', modo: 'ler', de: 'FREIBURG (BREISGAU) 12.8.06', pt: 'Freiburg (Breisgau), 12/8/1906' },
      { id: 'druck', percebe: 2, onde: 'Avaliação: você repara', modo: 'olhar', de: 'Unter der Lupe: feine Farbpunkte, Lithografie.', pt: 'De perto: pontinhos de cor finos, litografia.' },
    ],
    verdade: { autentico: true, valor: 12, porque: 'Selo do Império Alemão e carimbo de Freiburg de 1906: postal de época. Vale pouco em dinheiro, mas é um belo pedaço da cidade para a estante.' },
  },
  {
    id: 'gemaelde', tipo: 'venda', dono: 'Herr Vogt', pede: 90,
    objeto: { de: 'ein Landschaftsbild, signiert „H. Thoma“', pt: 'uma paisagem assinada "H. Thoma"' },
    indicios: [
      { id: 'dono', dono: true, onde: 'o dono conta', modo: 'ouvir', de: 'Ein echter Hans Thoma! Signiert! Für neunzig Euro ist das geschenkt.', pt: 'Um Hans Thoma de verdade! Assinado! Por noventa euros é de graça.' },
      { id: 'signatur', onde: 'a assinatura', modo: 'ler', de: 'H. Thoma', pt: 'H. Thoma' },
      { id: 'etikett', onde: 'a etiqueta atrás', modo: 'ler', de: 'Acrylfarbe auf Leinwand · Kunstbedarf Müller · 1978', pt: 'Tinta acrílica sobre tela · Loja de material artístico Müller · 1978' },
      { id: 'rahmen', onde: 'a moldura', modo: 'olhar', de: 'Die Leinwand ist mit Heftklammern am Rahmen befestigt.', pt: 'A tela está presa à moldura com grampos.' },
      { id: 'glanz', percebe: 1, onde: 'Avaliação: você repara', modo: 'olhar', de: 'Die Farbe glänzt wie Plastik. Ölfarbe sieht anders aus.', pt: 'A tinta brilha como plástico. Tinta a óleo é diferente.' },
    ],
    verdade: { autentico: false, valor: 8, porque: 'Hans Thoma morreu em 1924 e pintava a óleo; a etiqueta diz acrílica de 1978. É uma cópia de amador com assinatura copiada.' },
  },
  {
    id: 'loeffel', tipo: 'parecer', dono: 'Frau Schneider',
    objeto: { de: 'ein Löffel', pt: 'uma colher' },
    indicios: [
      { id: 'dono', dono: true, onde: 'a dona conta', modo: 'ouvir', de: 'Meine Oma hat immer gesagt, das ist Silber. Ist der viel wert?', pt: 'Minha avó sempre disse que é prata. Ela vale muito?' },
      { id: 'punze', onde: 'a marca no cabo', modo: 'ler', de: '800 · Halbmond und Krone', pt: '800 · meia-lua e coroa' },
      { id: 'farbe', onde: 'a cor', modo: 'olhar', de: 'Er ist schwer für seine Größe und an den Rändern schwarz angelaufen.', pt: 'É pesada para o tamanho e está escurecida nas bordas.' },
      { id: 'gravur', onde: 'a gravação', modo: 'ler', de: 'Zur Taufe · Anna · 1913', pt: 'Para o batizado · Anna · 1913' },
      { id: 'oxid', percebe: 1, onde: 'Avaliação: você repara', modo: 'olhar', de: 'Schwarz, nicht grün: so läuft Silber an. Messing würde grün.', pt: 'Preto, não verde: é assim que a prata escurece. Latão ficaria verde.' },
    ],
    verdade: { autentico: true, valor: 25, porque: 'A punção 800 com meia-lua e coroa é a marca da prata alemã desde 1888, e a gravação de batizado de 1913 combina. Prata de verdade, valor modesto.' },
  },
  {
    id: 'buch', tipo: 'venda', dono: 'Lukas, estudante', pede: 10,
    objeto: { de: 'ein Märchenbuch', pt: 'um livro de contos de fadas' },
    indicios: [
      { id: 'dono', dono: true, onde: 'o dono conta', modo: 'ouvir', de: 'Ich ziehe um und kann nicht alles mitnehmen. Das Buch ist alt, glaube ich.', pt: 'Vou me mudar e não posso levar tudo. O livro é antigo, eu acho.' },
      { id: 'titel', onde: 'a folha de rosto', modo: 'ler', de: 'Kinder- und Hausmärchen, gesammelt durch die Brüder Grimm · Berlin 1912', pt: 'Contos da infância e do lar, reunidos pelos irmãos Grimm · Berlim, 1912' },
      { id: 'schrift', onde: 'as letras', modo: 'olhar', de: 'Die Buchstaben sind eckig und gebrochen: Fraktur.', pt: 'As letras são angulosas e quebradas: Fraktur.' },
      { id: 'stempel', onde: 'um carimbo', modo: 'ler', de: 'Stadtbibliothek Freiburg · ausgeschieden', pt: 'Biblioteca Municipal de Freiburg · baixado do acervo' },
      { id: 'papier', percebe: 2, onde: 'Avaliação: você repara', modo: 'olhar', de: 'Das Papier ist gleichmäßig gelb, die Bindung ist original genäht.', pt: 'O papel amareleceu por igual; a encadernação é a costura original.' },
    ],
    verdade: { autentico: true, valor: 25, porque: 'Edição de 1912 em Fraktur, baixada pela biblioteca da cidade (o carimbo prova que saiu legalmente). Original, e vale mais do que ele pede.' },
  },
  {
    id: 'kaffeemuehle', tipo: 'parecer', dono: 'Herr Demir',
    objeto: { de: 'eine Kaffeemühle', pt: 'um moedor de café' },
    indicios: [
      { id: 'dono', dono: true, onde: 'o dono conta', modo: 'ouvir', de: 'Die stand immer bei uns in der Küche. Sie funktioniert noch!', pt: 'Ele sempre ficou na nossa cozinha. Ainda funciona!' },
      { id: 'schild', onde: 'a plaquinha', modo: 'ler', de: 'Gebr. Hauser · Lahr · D.R.G.M.', pt: 'Irmãos Hauser · Lahr · D.R.G.M. (modelo registrado no Império)' },
      { id: 'kurbel', onde: 'a manivela', modo: 'olhar', de: 'Gusseisen, Handkurbel, eine Holzschublade mit Kaffeeresten.', pt: 'Ferro fundido, manivela, uma gavetinha de madeira com restos de café.' },
      { id: 'schraube', onde: 'os parafusos', modo: 'olhar', de: 'Alte Schlitzschrauben, alle gleich verrostet.', pt: 'Parafusos antigos de fenda, todos igualmente enferrujados.' },
      { id: 'drgm', percebe: 1, onde: 'Avaliação: você repara', modo: 'ler', de: 'D.R.G.M. gab es nur bis 1952.', pt: 'D.R.G.M. só existiu até 1952.' },
    ],
    verdade: { autentico: true, valor: 30, porque: 'O D.R.G.M. só foi usado até 1952, e o ferro fundido com parafusos de fenda enferrujados por igual confirma: moedor original da primeira metade do século XX.' },
  },
  {
    id: 'puppe', tipo: 'venda', dono: 'Frau Lang', pede: 45,
    objeto: { de: 'eine Puppe mit Bollenhut', pt: 'uma boneca com o chapéu de pompons (Bollenhut)' },
    indicios: [
      { id: 'dono', dono: true, onde: 'a dona conta', modo: 'ouvir', de: 'Die ist bestimmt hundert Jahre alt. Sie war von meiner Urgroßmutter.', pt: 'Ela tem com certeza cem anos. Era da minha bisavó.' },
      { id: 'hut', onde: 'o chapéu', modo: 'olhar', de: 'Bollenhut mit roten Bollen, Tracht aus Gutach.', pt: 'Bollenhut com pompons vermelhos, traje de Gutach.' },
      { id: 'nacken', onde: 'a nuca da boneca', modo: 'ler', de: 'Made in Taiwan', pt: 'Feito em Taiwan' },
      { id: 'koerper', onde: 'o corpo', modo: 'olhar', de: 'Der Körper ist aus Kunststoff, hohl und leicht.', pt: 'O corpo é de plástico, oco e leve.' },
      { id: 'naht', percebe: 1, onde: 'Avaliação: você repara', modo: 'olhar', de: 'Die Nähte sind maschinell, mit glänzendem Kunstfaden.', pt: 'As costuras são à máquina, com linha sintética brilhante.' },
    ],
    verdade: { autentico: false, valor: 8, porque: 'O traje está certo (pompons vermelhos de Gutach), mas o corpo de plástico com "Made in Taiwan" é de lembrancinha turística de poucas décadas. A história da bisavó não bate.' },
  },
]
