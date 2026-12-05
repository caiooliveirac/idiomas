// Frente "coleções, loot e economia": o conteúdo da ronda pelas ruas de Freiburg (achados de hoje, mosaicos da
// calçada, os postais da Greta, o Herr Faller e a banca da Frau Wössner). As regras ficam em ../economia.ts.
//
// A atividade, antes da língua: andar pela cidade velha e achar coisas, decidir o que pegar, completar
// álbuns, trocar repetidas com um colecionador e vender o que não quer, com preço que depende de saber o valor.
// A língua é a ferramenta: ler a placa da caixa na calçada antes de pegar (pegar o que não é de graça tem
// consequência), ler a vitrine para entender o mosaico, ler o aviso de achados e perdidos, entender o que o
// colecionador propõe. Os mosaicos de pedrinhas na calçada diante das lojas, o Bächle (quem pisa nele casa
// com alguém de Freiburg, diz a lenda), o bonde sob o Martinstor, o brasão com a cruz vermelha e as caixas
// "Zu verschenken" são reais. Lojas, pessoas e a Greta são ficção.
import type { ItemDef } from '../items'
import type { CollectionDef } from '../collections'
import type { Npc, StoryPack } from '../stories'
import { HERBARIO_COL, HERBARIO_ITEMS } from './loot-herbario'
import { TROEDEL_ITEMS, TROEDEL_VENDA } from './loot-troedel'
import { BERTHIER_ITEMS } from './loot-berthier'
import { STEMPEL_COL, STEMPEL_ITEMS, STEMPEL_VENDA } from './loot-stempel'

export interface LootFala {
  fala: string // texto na língua do lugar (placa, vitrine, recado, fala)
  glosa: string // tradução, só sob demanda
  pergunta: string
  opcoes: string[]
  certa: number
  porque: string[] // por que cada opção está certa ou errada
  npc?: string
  quem?: string // quem fala, quando não é NPC do elenco (ex.: o Trödler)
}

export const LOOT_NPCS: Record<string, Npc> = {
  'loot-frau-woessner': { nome: 'Frau Wössner', papel: 'banca de coisas antigas no Augustinerplatz', lingua: 'de' },
  'loot-herr-faller': { nome: 'Herr Faller', papel: 'colecionador de postais, sempre na banca da Frau Wössner', lingua: 'de' },
  'loot-frau-pfaff': { nome: 'Frau Pfaff', papel: 'padeira na Münsterplatz', lingua: 'de' },
  'loot-mme-berthier': { nome: 'Madame Berthier', papel: 'florista do mercado de Saint-Claire, correspondente do Herr Faller', lingua: 'fr' },
}

// Lugares da ronda (região de-altstadt).
export interface Spot { id: string; nome: string }
export const LOOT_SPOTS: Spot[] = [
  { id: 'muensterplatz', nome: 'Münsterplatz' },
  { id: 'gerberau', nome: 'Gerberau, junto ao Bächle' },
  { id: 'schwabentor', nome: 'Schwabentor' },
  { id: 'konviktstrasse', nome: 'Konviktstraße' },
  { id: 'augustinerplatz', nome: 'Augustinerplatz' },
]

const doc = (id: string, nome: string, glosa: string, origem: string, raridade: ItemDef['raridade'], extra: Partial<ItemDef> = {}): ItemDef =>
  ({ id, kind: 'documento', nome, glosa, origem, usos: [], raridade, ...extra })

// Mosaicos da calçada: foto de cada mosaico, com a história que a vitrine conta.
export const MOSAICOS = [
  { item: 'loot-mosaik-brezel', spot: 'muensterplatz', nome: 'Foto: Brezel-Mosaik', glosa: 'foto do mosaico da brezel, diante da padaria',
    fala: { fala: 'Bäckerei Pfaff · seit 1921 · Brezeln frisch aus dem Ofen', glosa: 'Padaria Pfaff · desde 1921 · brezels fresquinhas do forno', pergunta: 'O mosaico da brezel está na frente de quê?',
      opcoes: ['De uma padaria aberta desde 1921', 'De uma fábrica de fornos', 'De uma padaria que fechou em 1921'], certa: 0,
      porque: ['Isso: "Bäckerei" é padaria e "seit 1921" é desde 1921, ainda aberta.', '"Ofen" é forno, mas é de onde saem as brezels ("aus dem Ofen"), não o que se vende.', '"seit" quer dizer desde: ela abriu em 1921 e continua aberta.'] } },
  { item: 'loot-mosaik-fisch', spot: 'gerberau', nome: 'Foto: Fisch-Mosaik', glosa: 'foto do mosaico do peixe, diante de um café que já foi peixaria',
    fala: { fala: 'Café am Bächle. Und der Fisch vor der Tür? Bis 1968 war hier die Fischhandlung Huber.', glosa: 'Café am Bächle. E o peixe na frente da porta? Até 1968, aqui era a peixaria Huber.', pergunta: 'Por que há um peixe na calçada de um café?',
      opcoes: ['Até 1968, ali era uma peixaria', 'O café serve peixe desde 1968', 'O peixe lembra os peixes do Bächle'], certa: 0,
      porque: ['Isso: "Bis 1968 war hier die Fischhandlung Huber" = até 1968 aqui era a peixaria Huber.', '"Bis" é até, não desde: em 1968 a peixaria acabou.', 'A placa não fala dos peixes do riacho; explica o que havia ali antes.'] } },
  { item: 'loot-mosaik-schluessel', spot: 'schwabentor', nome: 'Foto: Schlüssel-Mosaik', glosa: 'foto do mosaico da chave, diante de uma ótica que já foi serralheria',
    fala: { fala: 'Optik Kern – früher Schlosserei Kern. Seit 1952 in der Familie.', glosa: 'Ótica Kern, antes serralheria Kern. Desde 1952 na família.', pergunta: 'Por que há uma chave na frente de uma ótica?',
      opcoes: ['A mesma família tinha ali uma serralheria', 'A ótica também faz cópias de chave', 'A ótica abriu em 1952 num prédio vazio'], certa: 0,
      porque: ['Isso: "früher Schlosserei Kern" = antes era a serralheria Kern, da mesma família.', 'A placa não fala de cópias de chave ("Schlüssel nachmachen").', '"Seit 1952 in der Familie" diz que o lugar é da família desde 1952, não que estava vazio.'] } },
  { item: 'loot-mosaik-schere', spot: 'konviktstrasse', nome: 'Foto: Scheren-Mosaik', glosa: 'foto do mosaico da tesoura, diante do salão',
    fala: { fala: 'Salon Gül · Friseur · Herren 18 € · Damen ab 25 € · Ohne Termin!', glosa: 'Salão Gül · cabeleireiro · homens 18 € · mulheres a partir de 25 € · sem hora marcada!', pergunta: 'O que a vitrine diz?',
      opcoes: ['Cabeleireiro, dá para ir sem hora marcada', 'Cabeleireiro, só com hora marcada', 'Costureira, consertos a partir de 18 €'], certa: 0,
      porque: ['Isso: "Friseur" é cabeleireiro e "Ohne Termin" é sem hora marcada.', '"Ohne" é sem: não precisa marcar ("Termin").', 'A tesoura serve aos dois, mas "Friseur" é cabeleireiro.'] } },
  { item: 'loot-mosaik-buch', spot: 'augustinerplatz', nome: 'Foto: Buch-Mosaik', glosa: 'foto do mosaico do livro, diante de uma livraria que mudou de endereço',
    fala: { fala: 'Liebe Kundschaft, wir sind umgezogen! Sie finden uns jetzt in der Gerberau 12.', glosa: 'Caros clientes, nós nos mudamos! Agora vocês nos encontram na Gerberau 12.', pergunta: 'O que aconteceu com a livraria do mosaico?',
      opcoes: ['Mudou para a Gerberau 12', 'Fechou para sempre', 'Abre de novo no dia 12'], certa: 0,
      porque: ['Isso: "wir sind umgezogen" = nós nos mudamos; "jetzt in der Gerberau 12" = agora na Gerberau 12.', 'Se tivesse fechado, diria "geschlossen"; aqui diz onde encontrá-los agora.', '12 é o número da casa na rua Gerberau, não uma data.'] } },
]
// Depois do álbum completo: o mosaico do brasão, escondido ao lado do Münster.
export const MOSAICO_ESCONDIDO = { item: 'loot-mosaik-wappen', spot: 'muensterplatz', nome: 'Foto: Wappen-Mosaik', glosa: 'foto do mosaico raro do brasão da cidade, no lado sul do Münster',
  fala: { fala: 'Das Mosaik zeigt das Wappen der Stadt: ein rotes Kreuz auf weißem Grund.', glosa: 'O mosaico mostra o brasão da cidade: uma cruz vermelha em fundo branco.', pergunta: 'O que mostra o mosaico escondido?',
    opcoes: ['O brasão da cidade, uma cruz vermelha no branco', 'O brasão da cidade, uma cruz branca no vermelho', 'Uma igreja vermelha num campo branco'], certa: 0,
    porque: ['Isso: "ein rotes Kreuz auf weißem Grund".', 'Invertido: a cruz é vermelha ("rotes Kreuz") e o fundo é branco ("weißem Grund").', '"Kreuz" é cruz, não igreja ("Kirche").'] } }

// Os postais da Greta (1958, ficção): cinco cartões de uma estudante em Freiburg para o Paul, em Basileia.
export const POSTAIS = [
  { item: 'loot-karte-muenster', nom: 'das Münster', acc: 'das Münster', pt: 'o Münster', preco: 3,
    verso: 'Lieber Paul, heute bin ich auf den Münsterturm gestiegen. Von oben sieht man bis zum Schwarzwald. Du fehlst mir. Deine Greta', versoPt: 'Querido Paul, hoje subi na torre do Münster. Lá de cima dá para ver até a Floresta Negra. Sinto sua falta. Sua Greta' },
  { item: 'loot-karte-schwabentor', nom: 'das Schwabentor', acc: 'das Schwabentor', pt: 'o Schwabentor', preco: 3,
    verso: 'Lieber Paul, das Studium ist schwer, aber die Stadt ist schön. Jeden Sonntag gehe ich durch das Schwabentor auf den Schlossberg. Schreib mir bald! Greta', versoPt: 'Querido Paul, a faculdade é difícil, mas a cidade é linda. Todo domingo passo pelo Schwabentor e subo o Schlossberg. Me escreva logo! Greta' },
  { item: 'loot-karte-martinstor', nom: 'das Martinstor', acc: 'das Martinstor', pt: 'o Martinstor', preco: 3,
    verso: 'Lieber Paul, hast du meinen Brief bekommen? Hier regnet es seit Tagen. Unter dem Martinstor warte ich auf die Straßenbahn und denke an Basel. Greta', versoPt: 'Querido Paul, você recebeu minha carta? Aqui chove há dias. Embaixo do Martinstor espero o bonde e penso em Basileia. Greta' },
  { item: 'loot-karte-schlossberg', nom: 'der Schlossberg', acc: 'den Schlossberg', pt: 'o Schlossberg', preco: 3,
    verso: 'Paul! Du kommst wirklich im Mai? Ich zeige dir den Schlossberg und die ganze Stadt. Ich zähle die Tage. Greta', versoPt: 'Paul! Você vem mesmo em maio? Eu te mostro o Schlossberg e a cidade inteira. Estou contando os dias. Greta' },
  { item: 'loot-karte-baechle', nom: 'das Bächle', acc: 'das Bächle', pt: 'o Bächle', preco: 5,
    verso: 'Lieber Paul, gestern bin ich in ein Bächle getreten. Du weißt, was man hier sagt: Jetzt muss ich einen Freiburger heiraten. Also zieh bald her! Deine Greta', versoPt: 'Querido Paul, ontem pisei num Bächle. Você sabe o que dizem aqui: agora tenho que casar com alguém de Freiburg. Então se mude logo para cá! Sua Greta' },
]
// O que se descobre ao montar o álbum (a recompensa da história, além do objeto).
export const GRETA_FIM = { de: 'Auf der Rückseite des Albums, mit Bleistift: „Greta und Paul Hofmann, Freiburg 1960.“', pt: 'No verso do álbum, a lápis: "Greta e Paul Hofmann, Freiburg, 1960." O Paul se mudou.' }

// Caixas "Zu verschenken" (para doar) na calçada: uma por dia, num lugar diferente. A placa decide se pode pegar.
export interface Kiste { spot: string; item?: string; schild: string; schildPt: string; livre: boolean; porque: [string, string, string] }
export const KISTEN: Kiste[] = [
  { spot: 'konviktstrasse', item: 'loot-kochbuch', schild: 'Zu verschenken! Bitte nehmen.', schildPt: 'Para doar! Pode pegar.', livre: true,
    porque: ['Isso: "zu verschenken" é para doar, e "bitte nehmen" convida a pegar.', '"Bitte nehmen" pede que você pegue, não que deixe.', 'Nada aqui fala de preço ("kostet", "Euro").'] },
  { spot: 'schwabentor', item: 'loot-teekanne', schild: 'Nicht zu verschenken – wird gleich abgeholt!', schildPt: 'Não é para doar: vão buscar já já!', livre: false,
    porque: ['"Nicht zu verschenken" é o contrário: não é para doar.', 'Isso: "nicht" nega, e "wird gleich abgeholt" = vão buscar daqui a pouco.', 'Não há preço na placa; a caixa simplesmente não é para levar.'] },
  { spot: 'gerberau', item: 'loot-karte-schwabentor', schild: 'Zu verschenken. Nur eine Sache pro Person, danke!', schildPt: 'Para doar. Só uma coisa por pessoa, obrigado!', livre: true,
    porque: ['Isso: pode pegar, mas "nur eine Sache pro Person" = só uma coisa por pessoa.', 'É para doar ("zu verschenken"); o limite é de uma coisa, não proibição.', 'Não há preço; "pro Person" fala de quantidade.'] },
  { spot: 'augustinerplatz', item: 'loot-pfennig', schild: 'Alte Münzen – gratis zum Mitnehmen', schildPt: 'Moedas antigas: de graça para levar', livre: true,
    porque: ['Isso: "gratis zum Mitnehmen" = de graça para levar.', '"Mitnehmen" é levar junto: a placa convida.', '"gratis" é justamente de graça.'] },
  { spot: 'muensterplatz', item: 'loot-teekanne', schild: 'Bitte nicht mitnehmen – Umzug!', schildPt: 'Por favor, não leve: é mudança!', livre: false,
    porque: ['"Bitte nicht mitnehmen" pede para não levar.', 'Isso: a caixa é de uma mudança ("Umzug") e não é para levar.', 'Não há preço; é um pedido para não mexer.'] },
  { spot: 'konviktstrasse', item: 'loot-karte-martinstor', schild: 'Alte Postkarten zu verschenken. Viel Spaß!', schildPt: 'Postais antigos para doar. Divirta-se!', livre: true,
    porque: ['Isso: postais antigos "zu verschenken", para doar.', 'A placa deseja "viel Spaß" (divirta-se) a quem pegar.', 'Não há preço na placa.'] },
  { spot: 'gerberau', item: 'loot-postkarte', schild: 'Für die Nachbarn: einfach mitnehmen :)', schildPt: 'Para os vizinhos: é só levar :)', livre: true,
    porque: ['Isso: "einfach mitnehmen" = é só levar.', '"Für die Nachbarn" é para os vizinhos, e na rua você é vizinho também.', 'Nada fala de pagar.'] },
]
export const KISTE_OPCOES = ['Pode pegar', 'Não pode pegar', 'Só pagando']

// Achados e perdidos: o molho de chaves no Bächle e o aviso na padaria.
export const AVISO_CHAVE: LootFala = {
  npc: 'loot-frau-pfaff',
  fala: 'Schlüssel verloren! Roter Anhänger, wahrscheinlich in der Gerberau. Bitte in der Bäckerei abgeben. Finderlohn! – M. Pfaff',
  glosa: 'Chaves perdidas! Chaveiro vermelho, provavelmente na Gerberau. Por favor, deixe na padaria. Recompensa! M. Pfaff',
  pergunta: 'O que fazer com as chaves que você achou?',
  opcoes: ['Deixar na padaria: são da Frau Pfaff', 'Levar à polícia: o aviso pede', 'Ficar com elas: o aviso oferece como recompensa'], certa: 0,
  porque: ['Isso: "bitte in der Bäckerei abgeben" = por favor, entregue na padaria. Chaveiro vermelho, Gerberau: são essas.', 'O aviso não fala de polícia ("Polizei"); pede a padaria.', '"Finderlohn" é a recompensa para quem acha, paga pela dona; as chaves voltam para ela.'],
}

// O Herr Faller troca um postal da Greta que tem por um que lhe falta.
export function fallerFala(quer: (typeof POSTAIS)[number], tem: (typeof POSTAIS)[number]): LootFala {
  return {
    npc: 'loot-herr-faller',
    fala: `Guten Tag! Mir fehlt noch ${quer.nom}. Haben Sie die Karte doppelt? Dann gebe ich Ihnen dafür ${tem.acc}.`,
    glosa: `Bom dia! Ainda me falta ${quer.pt}. Você tem esse cartão repetido? Então eu te dou ${tem.pt} em troca.`,
    pergunta: 'O que o Herr Faller propõe?',
    opcoes: [`Trocar o seu ${quer.pt.slice(2)} pelo ${tem.pt.slice(2)} dele`, `Trocar o seu ${tem.pt.slice(2)} pelo ${quer.pt.slice(2)} dele`, `Comprar o seu ${quer.pt.slice(2)}`],
    certa: 0,
    porque: [`Isso: "mir fehlt noch ${quer.nom}" = me falta ${quer.pt}; "dafür gebe ich Ihnen ${tem.acc}" = em troca te dou ${tem.pt}.`, 'Invertido: o que falta a ele é o que ele pede; o que ele dá vem depois de "dafür".', 'Ele não fala de pagar: "dafür gebe ich Ihnen" é dar em troca.'],
  }
}

export const LOOT_ITEMS: ItemDef[] = [
  ...MOSAICOS.map(m => doc(m.item, m.nome, m.glosa, m.spot, 'comum', { usos: ['loot-mosaicos'], unico: true })),
  doc(MOSAICO_ESCONDIDO.item, MOSAICO_ESCONDIDO.nome, MOSAICO_ESCONDIDO.glosa, 'muensterplatz', 'raro', { unico: true }),
  { id: 'loot-mosaik-heft', kind: 'objeto', nome: 'Heft der Pflastermosaike', glosa: 'caderno com as fotos dos cinco mosaicos da calçada', origem: 'montagem', usos: ['casa'], raridade: 'incomum', unico: true },
  ...POSTAIS.map(p => doc(p.item, `Postkarte: ${p.nom.replace(/^(das|der|den) /, '')} (1958)`, `postal da Greta com ${p.pt}, 1958`, 'loot-frau-woessner', p.item === 'loot-karte-baechle' ? 'incomum' : 'comum', { usos: ['loot-greta'] })),
  { id: 'loot-greta-album', kind: 'objeto', nome: 'Gretas Postkarten, 1958', glosa: 'os cinco postais da Greta para o Paul, reunidos num álbum', origem: 'montagem', usos: ['casa'], raridade: 'raro', unico: true },
  doc('loot-postkarte', 'eine alte Postkarte', 'um postal antigo qualquer, de outra pessoa', 'rua', 'comum'),
  { id: 'loot-kochbuch', kind: 'objeto', nome: 'ein altes Kochbuch', glosa: 'um livro de receitas antigo, com anotações a lápis', origem: 'rua', usos: [], raridade: 'comum' },
  { id: 'loot-pfennig', kind: 'objeto', nome: 'ein Pfennig von 1950', glosa: 'moeda de 1 Pfennig de 1950, ainda com "Bank deutscher Länder"', origem: 'rua', usos: [], raridade: 'incomum' },
  { id: 'loot-teekanne', kind: 'objeto', nome: 'eine Teekanne', glosa: 'um bule (que não era para levar)', origem: 'rua', usos: [], raridade: 'comum' },
  ...HERBARIO_ITEMS,
  ...TROEDEL_ITEMS,
  ...BERTHIER_ITEMS,
  ...STEMPEL_ITEMS,
  { id: 'loot-schluessel', kind: 'objeto', nome: 'ein Schlüsselbund mit rotem Anhänger', glosa: 'molho de chaves com chaveiro vermelho, achado no Bächle', origem: 'gerberau', usos: ['loot-achados-perdidos'], raridade: 'comum', protegido: true, unico: true },
]

export const LOOT_COLLECTIONS: CollectionDef[] = [
  { id: 'loot-mosaicos', nome: 'Mosaicos da calçada', produto: 'loot-mosaik-heft', desbloqueia: ['o mosaico escondido do brasão, no lado sul do Münster'],
    pecas: MOSAICOS.map(m => ({ item: m.item, pista: `na calçada: ${LOOT_SPOTS.find(s => s.id === m.spot)!.nome}` })) },
  { id: 'loot-greta', nome: 'Os postais da Greta (1958)', produto: 'loot-greta-album', desbloqueia: ['o fim da história da Greta e do Paul'],
    pecas: POSTAIS.map(p => ({ item: p.item, pista: `${p.pt}: banca da Frau Wössner (muda todo dia), caixas "Zu verschenken" ou troca com o Herr Faller` })) },
  HERBARIO_COL,
  STEMPEL_COL,
]

// Preço que o Herr Brandt (antiquário) paga. Fotos de mosaico, chaves e itens de missão não têm preço.
export const PRECO_VENDA: Record<string, number> = {
  'loot-postkarte': 1, 'loot-kochbuch': 2, 'loot-teekanne': 2, 'loot-pfennig': 4, 'loot-greta-album': 30, 'loot-herbarium': 25,
  ...Object.fromEntries(POSTAIS.map(p => [p.item, 2])),
  ...TROEDEL_VENDA,
  ...STEMPEL_VENDA,
}

export const lootPack: StoryPack = {
  id: 'loot', items: LOOT_ITEMS, npcs: LOOT_NPCS,
  memoria: {
    'loot-frau-pfaff': { 'loot-chaves': { de: 'Ah, Sie sind das mit meinen Schlüsseln! Für Sie ist die Brezel heute umsonst.', pt: 'Ah, foi você que achou minhas chaves! Para você, a brezel hoje é de graça.' } },
    'loot-herr-faller': { 'loot-troca': { de: 'Schön, Sie zu sehen! Ich habe heute wieder etwas für Sie, schauen Sie mal.', pt: 'Que bom te ver! Hoje tenho de novo algo para você, dá uma olhada.' } },
  },
  story: () => null,
}

// Mural "Gesucht" (procura-se) no Augustinerplatz: um anúncio por dia, de um comprador que paga mais que o
// antiquário por uma coisa específica. Ler o anúncio diz o quê, quanto e de quem; entregar é uma vez por dia.
export interface Anuncio { item: string; preco: number; de: string; fala: LootFala; aceita?: string[] } // aceita: outros itens que servem
const anuncio = (item: string, preco: number, de: string, fala: string, glosa: string, opcoes: string[], porque: string[], outros: string[] = []): Anuncio =>
  ({ item, preco, de, fala: { fala, glosa, pergunta: 'O que o anúncio procura e quanto paga?', opcoes, certa: 0, porque }, aceita: [item, ...outros] })
export function anuncios(cartaDoDia: (typeof POSTAIS)[number]): Anuncio[] {
  const lugar = cartaDoDia.nom.replace(/^(das|der) /, '')
  return [
    anuncio('loot-pfennig', 8, 'K. Brenner', 'Suche alte Pfennige, gern aus den Fünfzigerjahren. Zahle 8 Euro pro Stück. – K. Brenner', 'Procuro Pfennige antigos, de preferência dos anos 50. Pago 8 euros cada. K. Brenner',
      ['Moedas antigas dos anos 50, 8 € cada', 'Moedas antigas, 50 € cada', 'Vende moedas dos anos 50 por 8 €'],
      ['Isso: "Suche alte Pfennige" = procuro Pfennige antigos; "Fünfzigerjahre" = anos 50; "8 Euro pro Stück" = 8 € cada.', '"Fünfziger" é a década de 50, não o preço; o preço é "8 Euro pro Stück".', '"Suche" é procuro, não vendo ("verkaufe").']),
    anuncio(cartaDoDia.item, 5, 'Herr Faller', `Sammler sucht Postkarte: ${lugar}, Fünfzigerjahre. Biete 5 €. Nachricht an Herrn Faller.`, `Colecionador procura postal: ${cartaDoDia.pt.slice(2)}, anos 50. Ofereço 5 €. Recado ao Herr Faller.`,
      [`Um postal de ${cartaDoDia.pt.slice(2)}, 5 €`, `Um postal de ${cartaDoDia.pt.slice(2)}, de graça`, 'Qualquer postal dos anos 50, 5 €'],
      [`Isso: "sucht Postkarte: ${lugar}" e "biete 5 €" = ofereço 5 €.`, '"Biete" é ofereço: ele paga, não pede de graça.', `Não é qualquer um: ele nomeia ${lugar}.`]),
    anuncio('loot-kochbuch', 4, 'Lena', 'Wer hat ein altes Kochbuch mit Notizen? Für meine Oma zum Geburtstag. 4 € – Lena', 'Quem tem um livro de receitas antigo com anotações? Para o aniversário da minha avó. 4 €. Lena',
      ['Um livro de receitas antigo com anotações, 4 €', 'Receitas da avó dela, para trocar', 'Um bolo de aniversário, 4 €'],
      ['Isso: "altes Kochbuch mit Notizen" = livro de receitas velho com anotações; "für meine Oma" = para a minha avó.', 'Ela procura um livro ("Wer hat…?"), não oferece receitas.', '"Geburtstag" é o motivo (aniversário); o que ela quer é o "Kochbuch".']),
    anuncio('loot-postkarte', 3, 'Café am Bächle', 'Für unsere Wand: kaufen alte Postkarten aller Art, 3 € pro Karte. – Café am Bächle', 'Para a nossa parede: compramos postais antigos de todo tipo, 3 € cada. Café am Bächle',
      ['Postais antigos de qualquer tipo, 3 € cada', 'Só postais do café, 3 € cada', 'Vende postais antigos para a parede'],
      ['Isso: "alte Postkarten aller Art" = postais antigos de todo tipo; "3 € pro Karte" = 3 € cada.', '"aller Art" é de todo tipo.', '"kaufen" é compramos: o café compra, não vende.'], POSTAIS.map(p => p.item)),
  ]
}
