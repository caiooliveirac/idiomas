// Na feira, reaproveitar frascos, negociar e organizar a banca.
import type { ItemDef } from '../../../items'
import type { PilotLine } from '../../../pilotLines'
import type { QuestDef } from '../../../quest'
import type { Npc } from '../../../stories'
import { SAINT_CLAIRE, H, comAjuda, type MissaoDef } from '../tipos'

const id = 'ms-fr-troca'
const nome = 'Les pots d’Odile — Os potes de Odile'
const { lingua, regiao } = SAINT_CLAIRE
const npcs: Record<string, Npc> = {
  'sc-odile': { nome: 'Odile', papel: 'feirante de mel e lavanda', lingua },
  'sc-colette': { nome: 'Colette', papel: 'dona do bistrô', lingua },
}
const items: ItemDef[] = [
  { id: id + '-pots', kind: 'objeto', nome: 'Deux pots vides et propres', glosa: 'dois potes vazios e limpos', origem: 'sc-colette', usos: [id], raridade: 'comum', protegido: true, unico: true },
  { id: id + '-lavande', kind: 'lembranca', nome: 'Sachet de lavande', glosa: 'sachê de lavanda', origem: 'sc-odile', usos: ['casa'], raridade: 'comum', unico: true },
  { id: id + '-miel', kind: 'objeto', nome: 'Petit pot de miel de fleurs', glosa: 'pote pequeno de mel de flores', origem: 'sc-odile', usos: [], raridade: 'comum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: id + '-negocier', npc: 'sc-odile', lingua, modalidade: 'falar', cena: 'Odile oferece uma troca de embalagens, sorrindo',
    nivel: {
      A0: { fala: 'Bonjour ! Deux pots vides contre un sachet de lavande. Ça vous va ?', glosa: 'Bom dia! Dois potes vazios por um sachê de lavanda. Está bom para você?', ensina: ['fr.A1.echange'],
        pergunta: 'Aceite a troca dos dois potes por lavanda, sem comprar nada.',
        opcoes: ['D’accord, les deux pots contre un sachet, merci !', 'Je voudrais deux pots de miel, s’il vous plaît.', 'D’accord, deux sachets contre un pot.'], certa: 0,
        opcoesGlosa: ['De acordo, os dois potes por um sachê, obrigada!', 'Gostaria de dois potes de mel, por favor.', 'De acordo, dois sachês por um pote.'],
        porque: ['Contre indica o que é dado em troca; d’accord confirma o combinado.', 'Você estaria pedindo mel para comprar, não trocando embalagens por lavanda.', 'A proposta tem dois potes e um sachê, não o inverso.'] },
      B1: { fala: 'Ces pots sont consignés, mais pas au prix d’un pot plein. Je peux vous proposer un sachet de lavande en échange des deux pots vides. Si cela vous convient, nous faisons l’échange tout de suite.', glosa: 'Esses potes são retornáveis, mas não pelo preço de um pote cheio. Posso oferecer um sachê de lavanda em troca dos dois potes vazios. Se isso lhe convier, fazemos a troca agora.', ensina: ['fr.A1.echange'],
        pergunta: 'Qual resposta preserva as condições de Odile?',
        opcoes: ['Cela me convient : je vous laisse les deux pots vides en échange d’un sachet de lavande.', 'Je vous laisse un seul pot vide, mais je garde quand même deux sachets.', 'Je vous rapporte les pots si vous me donnez un grand pot de miel.'], certa: 0,
        opcoesGlosa: ['Para mim está bom: deixo os dois potes vazios em troca de um sachê de lavanda.', 'Deixo só um pote vazio, mas mesmo assim fico com dois sachês.', 'Devolvo os potes se você me der um pote grande de mel.'],
        porque: ['Cela me convient aceita; en échange de explicita as condições da troca.', 'Muda unilateralmente as condições: só um pote, dois sachês.', 'Ela acabou de explicar que os vazios não equivalem a um pote cheio.'] },
    },
  },
  {
    id: id + '-prix', lingua, modalidade: 'ler', cena: 'aviso de Odile para quem ajuda a repor embalagens',
    nivel: {
      A0: { fala: 'Pots vides : à ranger sous la table. Lavande à gauche. Miel à droite. Un petit pot de miel en échange d’un coup de main.', glosa: 'Potes vazios: guardar sob a mesa. Lavanda à esquerda. Mel à direita. Um pote pequeno de mel em troca de uma ajuda.', ensina: ['fr.A1.echange'],
        pergunta: 'O que fazer se preferir receber mel?', opcoes: ['Guardar os potes vazios e organizar lavanda à esquerda, mel à direita.', 'Colocar os potes vazios sobre a mesa e levar o sachê.', 'Trocar dois potes por um pote grande de mel sem ajudar.'], certa: 0,
        porque: ['Un coup de main é uma ajuda; as instruções dão a ordem dos produtos.', 'Sous la table é sob a mesa; a recompensa desta rota é mel.', 'O aviso só oferece um pote pequeno em troca do trabalho.'] },
      B1: { fala: 'Pour donner un coup de main : déposer les pots vides sous la table, remettre les sachets de lavande dans le panier de gauche et placer les pots de miel à droite, étiquette vers le client. Un petit pot de miel vous est réservé en échange de ce service.', glosa: 'Para dar uma ajuda: deixar os potes vazios debaixo da mesa, recolocar os sachês de lavanda na cesta da esquerda e pôr os potes de mel à direita, com a etiqueta virada para o cliente. Um pote pequeno de mel está reservado para você em troca desse serviço.', ensina: ['fr.A1.echange'],
        pergunta: 'Qual arranjo atende ao pedido e evita enganar um cliente?', opcoes: ['Vazios sob a mesa; lavanda no cesto esquerdo; mel à direita com etiqueta visível.', 'Mel à esquerda e lavanda à direita, etiquetas para dentro.', 'Vazios expostos ao cliente; mel escondido embaixo da mesa.'], certa: 0,
        porque: ['Sous, à gauche e à droite indicam posições; étiquette vers le client garante que o produto está identificado.', 'Inverte as cestas e esconde a identificação dos produtos.', 'Os potes vazios devem ficar guardados, não expostos para venda.'] },
    },
  },
]
const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'bistrot', fins: ['lavande', 'miel'],
  nos: [
    { id: 'bistrot', regiao, lugar: 'fr-bistrot', checkpoint: true,
      objetivo: 'Colette lavou dois potes de mel que usou no bistrô. Ela quer que retornem à feira, em vez de irem para o lixo. A recompensa será sua.',
      ajuda: H('Leve os potes de volta.', 'Procure Odile na Place du Marché.', 'Os dois potes estão vazios, mas são úteis.', 'Pots vides = potes vazios.', 'Recolha ambos no bistrô e siga à feira.'),
      saidas: [{ id: id + '-recolher', acao: 'pegar', texto: 'Recolher os potes limpos de Colette', para: 'place', dar: { [items[0].id]: 1 } }],
    },
    { id: 'place', regiao, lugar: 'fr-place', checkpoint: true,
      objetivo: 'A banca cheira a lavanda. Odile precisa de potes para a próxima feira e de alguém para organizar as etiquetas. Ela oferece uma troca simples ou um favor com recompensa.',
      ajuda: H('Não precisa gastar dinheiro.', 'Converse com Odile ou leia o aviso na banca.', 'Um sachet é uma troca; miel é a recompensa pelo serviço.', 'En échange de = em troca de; un coup de main = uma ajuda.', 'Combine dois potes por um sachê ou organize a banca pelo aviso.'),
      saidas: [
        ...comAjuda({ acao: 'trocar', texto: 'Negociar a troca com Odile', para: 'accord' }, lines[0], 'aceitar uma troca educadamente'),
        ...comAjuda({ acao: 'ler', texto: 'Ler as condições de ajuda na banca', para: 'service' }, lines[1], 'seguir instruções de troca e arrumação'),
        { id: id + '-exigir', acao: 'trocar', texto: 'Pedir um pote grande de mel só pelos vazios', para: 'erreur', sem: [id + '-reparada'] },
      ],
    },
    { id: 'erreur', regiao, lugar: 'fr-place',
      objetivo: 'Odile mostra a diferença entre um pote vazio e um pote cheio. A troca não foi feita. Os potes ainda estão com você e ela aceita conversar de novo.',
      ajuda: H('Não houve gasto.', 'Volte às condições antes de decidir.', 'O pote vazio não tem o valor de um cheio.', 'Vide = vazio; plein = cheio.', 'Reconheça o engano e escolha a troca ou o trabalho.'),
      saidas: [{ id: id + '-reparar', acao: 'perguntar', texto: 'Pedir desculpa e voltar às condições da banca', para: 'place', marca: [id + '-reparada'] }],
    },
    { id: 'accord', regiao, lugar: 'fr-place',
      objetivo: 'Odile separou um sachê de lavanda. É hora de devolver os potes limpos; você pode mudar de ideia sem custo.',
      ajuda: H('O acordo foi confirmado.', 'Passe os potes à Odile.', 'Receba um sachê, não dois.', 'Un sachet contre deux pots = um sachê por dois potes.', 'Finalize a troca; se ela sair, o aviso indica a rota de ajuda.'),
      saidas: [
        { id: id + '-trocar', acao: 'trocar', texto: 'Dar os potes e receber a lavanda', npc: 'sc-odile', para: 'lavande', op: id + '-fecho', tomar: { [items[0].id]: 1 }, dar: { [items[1].id]: 1 }, lembra: { npc: 'sc-odile', fato: id + '-accord' } },
        { id: id + '-alternativa', acao: 'examinar', texto: 'Voltar ao aviso de ajuda na banca', para: 'place' },
      ],
    },
    { id: 'service', regiao, lugar: 'fr-place',
      objetivo: 'Você separa os vazios abaixo da mesa, lavanda à esquerda, mel à direita, e vira as etiquetas para os clientes. Odile deixou um pequeno pote reservado para quem faz esse serviço.',
      ajuda: H('Separe por tipo de produto.', 'Vazios ficam embaixo da mesa.', 'As etiquetas ficam para o cliente.', 'À gauche = à esquerda; à droite = à direita.', 'Arrume os produtos e entregue os potes vazios.'),
      saidas: [{ id: id + '-arrumar', acao: 'trabalhar', texto: 'Arrumar a banca e recolher o pote reservado', para: 'miel', op: id + '-fecho', tomar: { [items[0].id]: 1 }, dar: { [items[2].id]: 1 }, lembra: { npc: 'sc-odile', fato: id + '-service' } }],
    },
    { id: 'lavande', regiao, lugar: 'fr-place', objetivo: '« Marché conclu ! » O sachê perfuma sua bolsa; os potes terão nova vida.', saidas: [] },
    { id: 'miel', regiao, lugar: 'fr-place', objetivo: '« Quel plaisir, tout est bien rangé ! » Os clientes já distinguem o mel da lavanda. Você leva o mel reservado.', saidas: [] },
  ],
}
export const TROCA_FR: MissaoDef = {
  id, nome, tipo: 'Troca na feira', grupo: 'Afazeres e ofícios', ...SAINT_CLAIRE, def, items, npcs, lines,
  finais: { lavande: 'Negociar dois potes vazios por lavanda', miel: 'Devolver os potes e ajudar a arrumar a banca' },
  recompensas: 'Sachê de lavanda ou pequeno pote de mel de flores.',
  falhas: { erreur: { aconteceu: 'A proposta não respeitava o valor combinado. Odile não tomou os potes.', reparo: 'Volte às condições e proponha uma troca justa ou ofereça ajuda.' } },
  fatos: { [id + '-reparada']: 'a diferença entre potes vazios e cheios foi esclarecida' },
  memoria: { 'sc-odile': {
    [id + '-accord']: { de: 'Vous m’avez rendu des pots impeccables. On recommence quand vous voulez !', pt: 'Você me devolveu potes impecáveis. Podemos repetir quando quiser!' },
    [id + '-service']: { de: 'Depuis votre passage, mes clients trouvent le miel du premier coup.', pt: 'Desde a sua passagem, meus clientes encontram o mel de primeira.' },
  } },
  fim: 'A feira continua com menos desperdício e uma troca justa.',
}
