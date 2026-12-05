// Ficção de bairro: duas sacolas de pães, um serviço de almoço em comum.
import type { ItemDef } from '../../../items'
import type { PilotLine } from '../../../pilotLines'
import type { QuestDef } from '../../../quest'
import type { Npc } from '../../../stories'
import { SAINT_CLAIRE, H, comAjuda, type MissaoDef } from '../tipos'

const id = 'ms-fr-entrega'
const nome = 'Douze petits pains — Doze pãezinhos'
const { lingua, regiao } = SAINT_CLAIRE
const npcs: Record<string, Npc> = {
  lucie: { nome: 'Lucie', papel: 'padeira de Saint-Claire', lingua },
  'sc-marcel': { nome: 'Marcel', papel: 'dono do Café des Tilleuls', lingua },
  'sc-colette': { nome: 'Colette', papel: 'dona do bistrô', lingua },
}
const items: ItemDef[] = [
  { id: id + '-commande', kind: 'objeto', nome: 'Deux sacs de petits pains', glosa: 'duas sacolas de pãezinhos', origem: 'lucie', usos: [id], raridade: 'comum', unico: true, protegido: true },
  { id: id + '-sous-verre', kind: 'lembranca', nome: 'Sous-verre des Tilleuls', glosa: 'porta-copo do Café des Tilleuls', origem: 'sc-marcel', usos: ['casa'], raridade: 'comum', unico: true },
  { id: id + '-recette', kind: 'documento', nome: 'Fiche de tartines de Colette', glosa: 'receita de torradas de Colette', origem: 'sc-colette', usos: [], raridade: 'comum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: id + '-confirmer', npc: 'sc-marcel', lingua, modalidade: 'falar', cena: 'Marcel aponta para a mesa preparada para o almoço',
    nivel: {
      A0: { fala: 'Bonjour ! Il me faut douze petits pains avant onze heures. Vous avez deux sacs ?', glosa: 'Bom dia! Preciso de doze pãezinhos antes das onze horas. Você tem duas sacolas?', ensina: ['fr.A1.quantite'],
        pergunta: 'Confirme para Marcel a quantidade e o horário.',
        opcoes: ['Oui, deux sacs de six, avant onze heures.', 'Oui, un sac de six, avant midi.', 'Oui, deux petits pains, à onze heures.'], certa: 0,
        opcoesGlosa: ['Sim, duas sacolas de seis, antes das onze.', 'Sim, uma sacola de seis, antes do meio-dia.', 'Sim, dois pãezinhos, às onze.'],
        porque: ['Deux sacs de six = duas sacolas de seis, total de doze; avant = antes de.', 'Un sac de six é metade do pedido; midi é meio-dia.', 'Deux petits pains são dois pãezinhos, não duas sacolas.'] },
      B1: { fala: 'Lucie m’a préparé de quoi servir les douze personnes qui déjeunent ici. Ce sont deux sacs de six pains, à déposer avant onze heures, pas à midi. Vous avez bien toute la commande ?', glosa: 'Lucie preparou o suficiente para as doze pessoas que almoçam aqui. São duas sacolas de seis pães, a deixar antes das onze, não ao meio-dia. Você tem mesmo o pedido inteiro?', ensina: ['fr.A1.quantite'],
        pergunta: 'Qual confirmação evita o mal-entendido entre quantidade e horário?',
        opcoes: ['J’ai bien les douze pains, répartis en deux sacs de six, et je vous les remets avant onze heures.', 'J’ai douze sacs de deux pains et je passerai à midi.', 'J’ai six pains pour vous ; les six autres arriveront après onze heures.'], certa: 0,
        opcoesGlosa: ['Tenho os doze pães, divididos em duas sacolas de seis, e os entrego antes das onze.', 'Tenho doze sacolas de dois pães e passarei ao meio-dia.', 'Tenho seis pães para você; os outros seis chegarão depois das onze.'],
        porque: ['Répartis en deux sacs confirma as duas sacolas; avant onze heures respeita o prazo.', 'Douze sacs de deux seriam 24 pães e midi é tarde demais.', 'Marcel precisa dos doze antes das onze, e não em duas entregas separadas.'] },
    },
  },
  {
    id: id + '-bon', lingua, modalidade: 'ler', cena: 'bon de livraison escrito por Lucie, com alternativa autorizada',
    nivel: {
      A0: { fala: 'Deux sacs de six. Pour Marcel. Avant onze heures. Café fermé ? Dépôt au bistrot, chez Colette.', glosa: 'Duas sacolas de seis. Para Marcel. Antes das onze. Café fechado? Deixe no bistrô, com Colette.', ensina: ['fr.A1.quantite'],
        pergunta: 'Se Marcel não estiver, como cumprir a encomenda?',
        opcoes: ['Deixar as duas sacolas com Colette antes das onze.', 'Deixar seis pães na padaria até as onze.', 'Deixar duas unidades no bistrô ao meio-dia.'], certa: 0,
        porque: ['Dépôt au bistrot autoriza deixar o pedido com Colette; avant exige antecedência.', 'O bilhete pede dois sacos de seis, e não manda deixá-los na padaria.', 'Deux sacs não são dois pães; midi não é o prazo.'] },
      B1: { fala: 'Bon de livraison : deux sacs de six petits pains pour le Café des Tilleuls. En cas d’absence de Marcel, Colette assurera la réception au bistrot jusqu’à onze heures. Déposer les deux sacs ensemble, sur l’étagère réservée aux livraisons.', glosa: 'Comprovante de entrega: duas sacolas de seis pãezinhos para o Café des Tilleuls. Na ausência de Marcel, Colette receberá no bistrô até as onze. Deixar as duas sacolas juntas, na prateleira reservada às entregas.', ensina: ['fr.A1.quantite'],
        pergunta: 'Que instrução vale mesmo quando Marcel está fora?',
        opcoes: ['Levar o pedido completo à prateleira de entregas do bistrô, até as onze.', 'Entregar uma sacola no bistrô e uma no café depois das onze.', 'Guardar o pedido na padaria até Marcel telefonar.'], certa: 0,
        porque: ['En cas d’absence introduz a alternativa; ensemble exige que os sacos fiquem juntos.', 'O bilhete exige as duas sacolas juntas e indica um prazo.', 'Colette está autorizada a receber, não é preciso aguardar telefonema.'] },
    },
  },
]
const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'four', fins: ['cafe-fim', 'bistrot-fim'],
  nos: [
    { id: 'four', regiao, lugar: 'fr-boulangerie', checkpoint: true,
      objetivo: 'A primeira fornada de Lucie está pronta. Marcel pediu pães para um almoço de bairro. Há duas sacolas sobre o balcão e um comprovante dobrado entre elas.',
      ajuda: H('Recolha a encomenda.', 'As duas sacolas estão no balcão de Lucie.', 'Cada sacola contém seis pães.', 'Deux sacs de six = duas sacolas de seis.', 'Leve ambas as sacolas para o Café des Tilleuls.'),
      saidas: [{ id: id + '-recolher', acao: 'pegar', texto: 'Levar as duas sacolas e o comprovante ao café', para: 'commande', dar: { [items[0].id]: 1 } }],
    },
    { id: 'commande', regiao, lugar: 'fr-cafe', checkpoint: true,
      objetivo: 'O balcão está cheio de pratos. Um visitante lê o número 2 no comprovante e pergunta se são apenas dois pães. Confirme antes de entregar; o bistrô também recebe encomendas do café.',
      ajuda: H('Não confunda sacola e pão.', 'Marcel pode confirmar; o comprovante tem uma alternativa.', 'O número dois se refere às sacolas.', 'Douze petits pains = doze pãezinhos; avant onze heures = antes das onze.', 'Confirme as duas sacolas de seis ou leia onde depositá-las juntas.'),
      saidas: [
        ...comAjuda({ acao: 'perguntar', texto: 'Confirmar a encomenda com Marcel', para: 'cafe' }, lines[0], 'confirmar quantidade e hora'),
        ...comAjuda({ acao: 'ler', texto: 'Ler o comprovante para entregar no bistrô', para: 'bistrot' }, lines[1], 'ler quantidade, prazo e destino'),
        { id: id + '-dois', acao: 'entregar', texto: 'Separar apenas dois pãezinhos para o almoço', para: 'erreur', sem: [id + '-reparada'] },
      ],
    },
    { id: 'erreur', regiao, lugar: 'fr-cafe',
      objetivo: 'Doze guardanapos estão sobre a mesa, mas só dois pães no cesto. A encomenda não foi aceita; as duas sacolas continuam completas.',
      ajuda: H('Ainda dá para corrigir.', 'Volte ao balcão de Lucie.', 'Confira seis pães em cada sacola.', 'Douze = doze; deux = dois.', 'Reconte e volte ao café com os doze pães juntos.'),
      saidas: [{ id: id + '-reparar', acao: 'examinar', texto: 'Recontar na padaria e voltar com a encomenda completa', para: 'commande', marca: [id + '-reparada'] }],
    },
    { id: 'cafe', regiao, lugar: 'fr-cafe',
      objetivo: 'Marcel abre espaço no balcão. Ele guarda alguns porta-copos antigos com desenhos de tílias e oferece um a quem ajudou.',
      ajuda: H('A quantidade está confirmada.', 'Entregue no balcão de Marcel.', 'Os dois sacos pertencem ao mesmo almoço.', 'Les deux sacs = as duas sacolas.', 'Entregue as duas sacolas; se Marcel sair, use o comprovante.'),
      saidas: [
        { id: id + '-maos', acao: 'entregar', npc: 'sc-marcel', texto: 'Entregar tudo a Marcel', para: 'cafe-fim', op: id + '-fecho', tomar: { [items[0].id]: 1 }, dar: { [items[1].id]: 1 }, lembra: { npc: 'sc-marcel', fato: id + '-marcel' } },
        { id: id + '-alternativa', acao: 'examinar', texto: 'Voltar ao comprovante se Marcel precisar sair', para: 'commande' },
      ],
    },
    { id: 'bistrot', regiao, lugar: 'fr-bistrot',
      objetivo: 'A prateleira de entregas tem uma etiqueta « Café des Tilleuls ». Colette deixou ao lado fichas de sua receita de tartines para agradecer.',
      ajuda: H('O bistrô recebe por Marcel.', 'Procure a prateleira das entregas.', 'Deixe as duas sacolas juntas.', 'Ensemble = juntos.', 'Deposite a encomenda completa e recolha uma ficha de receita.'),
      saidas: [{ id: id + '-depositar', acao: 'entregar', texto: 'Depositar as duas sacolas e recolher a receita', para: 'bistrot-fim', op: id + '-fecho', tomar: { [items[0].id]: 1 }, dar: { [items[2].id]: 1 }, lembra: { npc: 'sc-colette', fato: id + '-colette' } }],
    },
    { id: 'cafe-fim', regiao, lugar: 'fr-cafe', objetivo: '« Merci, il y en a pour tout le monde ! » Marcel serve os doze lugares e lhe dá um porta-copo.', saidas: [] },
    { id: 'bistrot-fim', regiao, lugar: 'fr-bistrot', objetivo: '« La commande est complète ! » Colette confirma a entrega e você guarda sua receita.', saidas: [] },
  ],
}
export const ENTREGA_FR: MissaoDef = {
  id, nome, tipo: 'Entrega', grupo: 'Afazeres e ofícios', ...SAINT_CLAIRE, def, items, npcs, lines,
  finais: { 'cafe-fim': 'Confirmar com Marcel e entregar no café', 'bistrot-fim': 'Ler o comprovante e depositar no bistrô' },
  recompensas: 'Porta-copo das tílias ou ficha de receita de Colette.',
  falhas: { erreur: { aconteceu: 'Dois pães não bastam para doze pessoas. Nada se perdeu.', reparo: 'Reconte os dois sacos de seis com Lucie e confirme a entrega.' } },
  fatos: { [id + '-reparada']: 'a quantidade da encomenda já foi corrigida' },
  memoria: {
    'sc-marcel': { [id + '-marcel']: { de: 'Grâce à vous, personne n’a manqué de pain ce midi.', pt: 'Graças a você, ninguém ficou sem pão no almoço.' } },
    'sc-colette': { [id + '-colette']: { de: 'Vos deux sacs sont arrivés ensemble, merci !', pt: 'Suas duas sacolas chegaram juntas, obrigada!' } },
  },
  fim: 'O almoço aconteceu sem desperdício. Sua recompensa está na Bolsa.',
}
