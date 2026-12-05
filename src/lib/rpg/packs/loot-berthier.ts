// Frente "coleções, loot e economia", fatia 5: a Madame Berthier no Weihnachtsmarkt de Freiburg.
// As regras ficam em ../economia.ts (berthierNaFeira, entregarEncomenda, encomendaCompleta).
//
// A atividade, antes da língua: a florista de Saint-Claire monta uma barraca no mercado de Natal (só na janela
// real do evento, calendar.ts) e traz uma lista de encomendas dos clientes dela, escrita em francês. As três
// coisas da lista passam pelo Trödelstand: quem pechinchou bem lá ganha aqui. Cada entrega paga mais que o
// antiquário; a lista completa rende uma forma de Kougelhopf, peça rara para a casa. A língua é a ferramenta:
// ler cada linha da lista em francês e saber qual objeto da bolsa ela pede.
import type { ItemDef } from '../items'
import type { LootFala } from './loot'

export interface Encomenda { item: string; paga: number; cliente: string; fala: LootFala }

const linha = (item: string, paga: number, cliente: string, fala: string, glosa: string, opcoes: string[], porque: string[]): Encomenda =>
  ({ item, paga, cliente, fala: { fala, glosa, pergunta: 'O que esta linha da lista pede?', opcoes, certa: 0, porque, npc: 'loot-mme-berthier' } })

export const ENCOMENDAS: Encomenda[] = [
  linha('loot-troedel-spieldose', 18, 'Madame Lefèvre',
    'Pour Madame Lefèvre : une boîte à musique qui joue « Douce nuit ». Même abîmée, elle la fera réparer.',
    'Para a Madame Lefèvre: uma caixinha de música que toca "Noite Feliz". Mesmo estragada, ela manda consertar.',
    ['A caixinha de música de "Noite Feliz", mesmo com defeito', 'Uma caixinha de música nova, sem defeito', 'Um disco com "Noite Feliz"'],
    ['Isso: "boîte à musique" é caixinha de música; "Douce nuit" é "Stille Nacht"; "même abîmée" = mesmo estragada.', '"Même abîmée, elle la fera réparer" diz que serve estragada: ela conserta.', '"Boîte à musique" é a caixinha, não um disco ("disque").']),
  linha('loot-troedel-zinnfigur', 10, 'le curé de Saint-Claire',
    'Pour le curé : une petite figurine en étain de la cathédrale de Fribourg. Il collectionne les églises.',
    'Para o padre: uma pequena figura de estanho da catedral de Freiburg. Ele coleciona igrejas.',
    ['A torre do Münster em estanho', 'Um postal do Münster', 'Uma vela da catedral'],
    ['Isso: "figurine en étain" é figura de estanho; "la cathédrale de Fribourg" é o Münster (Fribourg é Freiburg em francês).', 'Ele quer uma "figurine" (figura), não um postal ("carte postale").', '"Étain" é estanho, não cera; não é vela.']),
  linha('loot-troedel-schallplatte', 7, 'le café du marché',
    'Pour le café du marché : un vieux disque de musique de la Forêt-Noire, pour danser le soir de Noël.',
    'Para o café do mercado: um disco velho de música da Floresta Negra, para dançar na noite de Natal.',
    ['O disco de polca da Floresta Negra', 'Um moedor de café para o café do mercado', 'Um relógio cuco da Floresta Negra'],
    ['Isso: "un vieux disque" é um disco velho; "Forêt-Noire" é a Floresta Negra.', 'O pedido é para o café ("pour le café"), mas o que ele quer é um disco.', 'A Floresta Negra tem cucos, mas a linha pede "un disque" (disco), para dançar.']),
]

export const BERTHIER_FIM = {
  fr: 'Tout y est ! Pour vous, de la part de ma grand-mère : son moule à kougelhopf.',
  pt: 'Está tudo aqui! Para você, da parte da minha avó: a forma de kougelhopf dela.',
}
export const BERTHIER_ITEMS: ItemDef[] = [
  // presente da avó: não tem preço de venda (PRECO_VENDA), o antiquário não compra
  { id: 'loot-kougelhopf-form', kind: 'objeto', nome: 'Moule à kougelhopf', glosa: 'forma de barro de kougelhopf, o bolo alsaciano de Natal, da avó da Madame Berthier', origem: 'loot-mme-berthier', usos: ['casa'], raridade: 'raro', unico: true },
]
