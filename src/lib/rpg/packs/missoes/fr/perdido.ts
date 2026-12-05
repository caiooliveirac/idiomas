// A viajante quer o quiosque, não outro trem. As indicações são da estação fictícia.
import type { ItemDef } from '../../../items'
import type { PilotLine } from '../../../pilotLines'
import type { QuestDef } from '../../../quest'
import type { Npc } from '../../../stories'
import { SAINT_CLAIRE, H, comAjuda, type MissaoDef } from '../tipos'

const id = 'ms-fr-perdido'
const nome = 'Par ici, la sortie ! — Por aqui, a saída!'
const { lingua, regiao } = SAINT_CLAIRE
const npcs: Record<string, Npc> = {
  'sc-bastien': { nome: 'Bastien', papel: 'agente da Gare', lingua },
  'sc-gaspard': { nome: 'Gaspard', papel: 'carteiro aposentado do quiosque', lingua },
}
const items: ItemDef[] = [
  { id: id + '-plan', kind: 'documento', nome: 'Plan de poche de Saint-Claire', glosa: 'mapa de bolso de Saint-Claire', origem: 'sc-bastien', usos: [], raridade: 'comum', unico: true },
  { id: id + '-journal', kind: 'lembranca', nome: 'Supplément du journal du quartier', glosa: 'suplemento ilustrado do jornal do bairro', origem: 'sc-gaspard', usos: ['casa'], raridade: 'comum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: id + '-diriger', npc: 'sc-bastien', lingua, modalidade: 'falar', cena: 'Bastien pede que você explique o primeiro trecho à viajante',
    nivel: {
      A0: { fala: 'La voyageuse cherche le kiosque sur la place. Ici, c’est la gare. La sortie est à droite du guichet.', glosa: 'A viajante procura o quiosque na praça. Aqui é a estação. A saída fica à direita do guichê.', ensina: ['fr.A1.direction', 'fr.A0.lugares'],
        pergunta: 'Diga à viajante como sair da Gare.',
        opcoes: ['Prenez la sortie à droite du guichet, puis suivez les panneaux « Place du Marché ».', 'Tournez à gauche vers les quais.', 'Restez devant le guichet et prenez le prochain train.'], certa: 0,
        opcoesGlosa: ['Pegue a saída à direita do guichê e depois siga as placas “Praça do Mercado”.', 'Vire à esquerda em direção às plataformas.', 'Fique em frente ao guichê e pegue o próximo trem.'],
        porque: ['À droite du guichet localiza a saída; os painéis levam à praça.', 'À gauche aponta para o lado oposto, em direção aos trens.', 'Ela já chegou de trem e procura o quiosque, não outra viagem.'] },
      B1: { fala: 'Cette dame a cru que le kiosque se trouvait sur le quai. Elle n’a pas besoin de reprendre le train. Une fois le guichet dépassé, la sortie à droite mène à la rue fléchée vers la place du Marché. Pourriez-vous lui expliquer le trajet ?', glosa: 'Esta senhora achou que o quiosque ficava na plataforma. Ela não precisa pegar o trem de novo. Depois de passar o guichê, a saída à direita leva à rua sinalizada para a praça do Mercado. Poderia explicar o trajeto a ela?', ensina: ['fr.A1.direction', 'fr.A0.lugares'],
        pergunta: 'Qual orientação esclarece o equívoco da viajante?',
        opcoes: ['Ne retournez pas sur le quai. Dépassez le guichet, prenez la sortie à droite et suivez les panneaux jusqu’à la place du Marché.', 'Repassez au guichet pour acheter un billet, puis attendez sur le quai.', 'Prenez la sortie à gauche ; le kiosque se trouve dans le hall de la gare.'], certa: 0,
        opcoesGlosa: ['Não volte à plataforma. Passe pelo guichê, pegue a saída à direita e siga as placas até a praça do Mercado.', 'Volte ao guichê para comprar uma passagem e espere na plataforma.', 'Pegue a saída à esquerda; o quiosque fica no saguão da estação.'],
        porque: ['Dépassez, prenez e suivez são imperativos de vous; a sequência afasta a viajante dos trens e leva à praça.', 'Ela não precisa comprar passagem nem voltar à plataforma.', 'A saída correta fica à direita e o quiosque está na praça.'] },
    },
  },
  {
    id: id + '-plan-lire', lingua, modalidade: 'ler', cena: 'planta esquemática da estação, com destino marcado',
    nivel: {
      A0: { fala: 'Sortie à droite du guichet. Suivre « Place du Marché ». Le kiosque à journaux est sur la place, près de la fontaine.', glosa: 'Saída à direita do guichê. Seguir “Praça do Mercado”. O quiosque de jornais está na praça, perto da fonte.', ensina: ['fr.A1.direction', 'fr.A0.lugares'],
        pergunta: 'Que sequência você pode seguir para acompanhar a viajante?', opcoes: ['Saída à direita, placas da praça, quiosque perto da fonte.', 'Plataforma à esquerda, trem, quiosque da estação.', 'Guichê de passagens, ginásio, quiosque perto do ginásio.'], certa: 0,
        porque: ['A saída e as placas levam à praça; près de la fontaine localiza o quiosque.', 'O mapa não orienta pegar trem.', 'O mapa manda seguir a praça e a fonte, não o ginásio.'] },
      B1: { fala: 'Plan du quartier : quitter le hall par la sortie à droite du guichet. Suivre les flèches « Place du Marché » sans traverser les voies. Arrivé sur la place, repérer la fontaine : le kiosque à journaux se trouve à proximité. Les indications « Quai » concernent uniquement les trains.', glosa: 'Mapa do bairro: sair do saguão pela saída à direita do guichê. Seguir as setas “Praça do Mercado” sem atravessar as vias. Ao chegar à praça, identificar a fonte: o quiosque de jornais fica nas proximidades. As indicações “Plataforma” referem-se somente aos trens.', ensina: ['fr.A1.direction', 'fr.A0.lugares'],
        pergunta: 'Que detalhe garante que a viajante não volte ao lugar errado?', opcoes: ['Seguir a saída e as placas da praça, não as placas Quai.', 'Atravessar as vias para chegar mais depressa.', 'Procurar o quiosque dentro do saguão.'], certa: 0,
        porque: ['Sans traverser les voies e uniquement les trains excluem o retorno às plataformas.', 'O texto proíbe atravessar as vias.', 'O quiosque está na praça, perto da fonte.'] },
    },
  },
]
const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'gare', fins: ['autonome', 'ensemble'],
  nos: [
    { id: 'gare', regiao, lugar: 'fr-gare', checkpoint: true,
      objetivo: 'Uma viajante desceu do trem pela primeira vez em Saint-Claire e procura o quiosque de Gaspard. Ela confunde Quai (plataforma) com Kiosque. Bastien tem um mapa de saídas no guichê.',
      ajuda: H('A viajante já chegou ao bairro.', 'Procure Bastien ou o mapa do saguão.', 'O destino não é uma plataforma.', 'Quai = plataforma; sortie = saída; kiosque = quiosque.', 'Oriente pela saída à direita do guichê ou leia o mapa e acompanhe.'),
      saidas: [
        ...comAjuda({ acao: 'perguntar', texto: 'Confirmar com Bastien e dar as direções', para: 'direction' }, lines[0], 'dar direções a uma viajante'),
        ...comAjuda({ acao: 'ler', texto: 'Ler a planta da Gare e preparar uma caminhada', para: 'promenade' }, lines[1], 'interpretar instruções de direção'),
        { id: id + '-quai', acao: 'examinar', texto: 'Seguir a placa Quai em busca do quiosque', para: 'erreur', sem: [id + '-reparada'] },
      ],
    },
    { id: 'erreur', regiao, lugar: 'fr-gare',
      objetivo: 'Vocês chegaram à entrada das plataformas. Não há banca de jornais ali. A viajante mostra novamente o nome do quiosque no recado.',
      ajuda: H('Não é preciso embarcar.', 'Retornem ao guichê no saguão.', 'O destino escrito é kiosque, não quai.', 'Retour au hall = retorno ao saguão.', 'Voltem ao mapa da Gare e procurem a saída.'),
      saidas: [{ id: id + '-reparar', acao: 'examinar', texto: 'Voltar ao saguão e corrigir a indicação', para: 'gare', marca: [id + '-reparada'] }],
    },
    { id: 'direction', regiao, lugar: 'fr-gare',
      objetivo: 'A viajante repete a direção e aponta para a placa Place du Marché. Ela prefere seguir sozinha. Bastien tem mapas de bolso gratuitos para agradecer a orientação.',
      ajuda: H('Ela entendeu o trajeto.', 'Mostre a saída no saguão.', 'A próxima placa é Place du Marché.', 'Suivez les panneaux = siga as placas.', 'Deixe-a seguir com o trajeto confirmado ou acompanhe pelo mapa.'),
      saidas: [
        { id: id + '-guider', acao: 'combinar', texto: 'Mostrar a saída e confirmar que ela sabe chegar', npc: 'sc-bastien', para: 'autonome', op: id + '-fecho', dar: { [items[0].id]: 1 }, lembra: { npc: 'sc-bastien', fato: id + '-bastien' } },
        { id: id + '-alternativa', acao: 'examinar', texto: 'Voltar ao mapa para acompanhá-la', para: 'gare' },
      ],
    },
    { id: 'promenade', regiao, lugar: 'fr-place',
      objetivo: 'Vocês seguem a saída e as placas até a praça. Perto da fonte, a viajante reconhece a banca de Gaspard e os jornais pendurados.',
      ajuda: H('O destino já está à vista.', 'Siga para o quiosque.', 'A fonte confirma que chegaram à praça.', 'Près de la fontaine = perto da fonte.', 'Acompanhe a viajante até a banca de jornais.'),
      saidas: [{ id: id + '-accompagner', acao: 'entregar', texto: 'Acompanhá-la ao quiosque e receber o suplemento', para: 'ensemble', op: id + '-fecho', dar: { [items[1].id]: 1 }, lembra: { npc: 'sc-gaspard', fato: id + '-gaspard' } }],
    },
    { id: 'autonome', regiao, lugar: 'fr-gare', objetivo: '« Merci, je vais trouver ! » A viajante segue as placas e depois avisa que chegou. Bastien lhe dá um mapa de bolso.', saidas: [] },
    { id: 'ensemble', regiao, lugar: 'fr-kiosque', objetivo: '« Nous y voilà ! » A viajante chega ao quiosque. Gaspard reservou um suplemento ilustrado para quem a acompanhou.', saidas: [] },
  ],
}
export const PERDIDO_FR: MissaoDef = {
  id, nome, tipo: 'Direções na Gare', grupo: 'Gente e conversa', ...SAINT_CLAIRE, def, items, npcs, lines,
  finais: { autonome: 'Dar direções para a viajante seguir sozinha', ensemble: 'Ler o mapa e acompanhá-la até Gaspard' },
  recompensas: 'Mapa de bolso ou suplemento ilustrado do jornal.',
  falhas: { erreur: { aconteceu: 'Quai é plataforma, não quiosque. Vocês não embarcaram.', reparo: 'Retorne ao saguão, confira a saída e escolha como orientar a viajante.' } },
  fatos: { [id + '-reparada']: 'a confusão entre plataforma e quiosque foi corrigida' },
  memoria: {
    'sc-bastien': { [id + '-bastien']: { de: 'Cette dame est arrivée au bon endroit grâce à vos indications.', pt: 'Aquela senhora chegou ao lugar certo graças às suas orientações.' } },
    'sc-gaspard': { [id + '-gaspard']: { de: 'Vous avez accompagné ma cliente jusqu’au kiosque. Elle reviendra !', pt: 'Você acompanhou minha cliente até o quiosque. Ela voltará!' } },
  },
  fim: 'Uma recém-chegada agora conhece o caminho da Gare à praça e ao quiosque.',
}
