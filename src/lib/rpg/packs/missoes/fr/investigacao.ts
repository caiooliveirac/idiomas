// O livro de jardinagem é contemporâneo, sem ligação com a história do relógio.
import type { ItemDef } from '../../../items'
import type { PilotLine } from '../../../pilotLines'
import type { QuestDef } from '../../../quest'
import type { Npc } from '../../../stories'
import { SAINT_CLAIRE, H, comAjuda, type MissaoDef } from '../tipos'

const id = 'ms-fr-investigacao'
const nome = 'Le livre sous la pluie — O livro sob a chuva'
const { lingua, regiao } = SAINT_CLAIRE
const npcs: Record<string, Npc> = {
  ines: { nome: 'Inès', papel: 'bibliotecária de Saint-Claire', lingua },
  nadia: { nome: 'Nadia', papel: 'arquivista de Saint-Claire', lingua },
  'sc-gaspard': { nome: 'Gaspard', papel: 'carteiro aposentado do quiosque', lingua },
}
const items: ItemDef[] = [
  { id: id + '-livre', kind: 'objeto', nome: 'Jardiner sur un balcon', glosa: 'livro de jardinagem em sacadas', origem: 'ines', usos: [id], raridade: 'comum', unico: true, protegido: true },
  { id: id + '-marque-page', kind: 'lembranca', nome: 'Marque-page aux graines', glosa: 'marcador de página com sementes', origem: 'ines', usos: ['casa'], raridade: 'incomum', unico: true },
  { id: id + '-plan', kind: 'documento', nome: 'Plan des bacs fleuris', glosa: 'planta dos canteiros floridos do bairro', origem: 'nadia', usos: [], raridade: 'comum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: id + '-ticket', lingua, modalidade: 'ler', cena: 'Inès deixou a ficha do acervo sobre a mesa das devoluções',
    nivel: {
      A0: { fala: 'Livre : Jardiner sur un balcon. Retour : hier. Déposé au kiosque, puis aux archives. Pas en rayon.', glosa: 'Livro: Jardinagem em sacada. Devolução: ontem. Deixado no quiosque, depois no arquivo. Não está na estante.', ensina: ['fr.A1.retour'],
        pergunta: 'Onde procurar o livro agora?', opcoes: ['Nas devoluções do arquivo.', 'Na estante da biblioteca.', 'No quiosque, onde ainda está.'], certa: 0,
        porque: ['Puis aux archives indica a última etapa do trajeto.', 'Pas en rayon diz que não está na estante.', 'Puis quer dizer depois: o quiosque foi a primeira parada.'] },
      B1: { fala: 'Le retour de Jardiner sur un balcon n’a pas été enregistré. Déposé hier au kiosque pendant l’averse, le livre a ensuite été mis au sec aux archives. Ne pas le chercher en rayon avant d’avoir vérifié le bac des documents à rendre.', glosa: 'A devolução de Jardinagem em sacada não foi registrada. Deixado ontem no quiosque durante a pancada de chuva, o livro depois foi colocado em local seco no arquivo. Não procurar na estante antes de conferir a caixa de documentos a devolver.', ensina: ['fr.A1.retour'],
        pergunta: 'Qual hipótese explica por que a ficha não mostra a devolução?', opcoes: ['O livro foi abrigado no arquivo, mas ainda não entrou no registro da biblioteca.', 'A biblioteca emprestou o livro ao quiosque por mais um mês.', 'O livro já está na estante, com o registro atualizado.'], certa: 0,
        porque: ['N’a pas été enregistré e ensuite marcam uma devolução ainda não registrada, após o abrigo no arquivo.', 'Nada indica novo empréstimo; o deslocamento foi por causa da chuva.', 'Ne pas le chercher en rayon exclui a estante como destino atual.'] },
    },
  },
  {
    id: id + '-temoin', npc: 'sc-gaspard', lingua, modalidade: 'falar', cena: 'Gaspard lembra da chuva e do cesto de devoluções',
    nivel: {
      A0: { fala: 'Bonjour ! Hier, un livre vert est arrivé au kiosque. Je l’ai porté aux archives.', glosa: 'Bom dia! Ontem um livro verde chegou ao quiosque. Eu o levei ao arquivo.', ensina: ['fr.A1.retour'],
        pergunta: 'Pergunte educadamente se era o livro de jardinagem devolvido ontem.',
        opcoes: ['C’était le livre de jardinage, avec la fiche de retour ?', 'Vous avez acheté un journal hier ?', 'Le livre est toujours au kiosque ?'], certa: 0,
        opcoesGlosa: ['Era o livro de jardinagem, com a ficha de devolução?', 'Você comprou um jornal ontem?', 'O livro ainda está no quiosque?'],
        porque: ['C’était... pede a identificação do livro; fiche de retour identifica a devolução.', 'Perguntar sobre o jornal não confirma qual livro chegou.', 'Gaspard já o levou ao arquivo, não está mais no quiosque.'] },
      B1: { fala: 'Quelqu’un a déposé un livre vert au kiosque juste avant l’averse. Je l’ai emporté aux archives pour éviter que les pages ne prennent l’humidité. Je ne me souviens plus du titre.', glosa: 'Alguém deixou um livro verde no quiosque logo antes da pancada de chuva. Levei-o ao arquivo para evitar que as páginas pegassem umidade. Não me lembro mais do título.', ensina: ['fr.A1.retour'],
        pergunta: 'Que pergunta resolve a dúvida sem acusar ninguém?',
        opcoes: ['Est-ce que la fiche de retour indiquait Jardiner sur un balcon ?', 'Pourquoi avez-vous gardé le livre chez vous ?', 'Vous êtes sûr que le lecteur n’a jamais rendu le livre ?'], certa: 0,
        opcoesGlosa: ['A ficha de devolução indicava Jardinagem em sacada?', 'Por que guardou o livro em sua casa?', 'Tem certeza de que o leitor nunca devolveu o livro?'],
        porque: ['Est-ce que... e fiche de retour pedem um detalhe verificável, sem acusação.', 'Ele disse que levou o livro ao arquivo, não para casa.', 'O livro foi deixado no quiosque; não há razão para acusar o leitor.'] },
    },
  },
]
const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'biblio', fins: ['rendu', 'corrige'],
  nos: [
    { id: 'biblio', regiao, lugar: 'fr-bibliotheque', checkpoint: true,
      objetivo: 'Inès precisa do livro de jardinagem para uma roda de leitura, mas a ficha de devolução está sem registro. Não há suspeitos: só um trajeto interrompido pela chuva.',
      ajuda: H('Reconstrua o trajeto do livro.', 'A ficha está sobre a mesa; Gaspard estava no quiosque ontem.', 'Ele foi abrigado em outro lugar.', 'Retour = devolução; déposé = deixado.', 'Leia a ficha ou pergunte a Gaspard para confirmar o livro.'),
      saidas: [
        ...comAjuda({ acao: 'ler', texto: 'Ler a ficha de devolução de Inès', para: 'archives' }, lines[0], 'inferir o destino de um objeto'),
        ...comAjuda({ acao: 'perguntar', texto: 'Ir ao quiosque e perguntar a Gaspard', para: 'temoin' }, lines[1], 'confirmar o objeto devolvido'),
        { id: id + '-estante', acao: 'examinar', texto: 'Buscar direto na estante de jardinagem', para: 'erreur', sem: [id + '-reparada'] },
      ],
    },
    { id: 'erreur', regiao, lugar: 'fr-bibliotheque',
      objetivo: 'Só há um livro sobre árvores. Inès mostra que a ficha da jardinagem em sacadas ainda não foi marcada como devolvida.',
      ajuda: H('O livro da estante é outro.', 'Volte à mesa das devoluções.', 'Compare o título, não apenas a cor.', 'Pas en rayon = não está na estante.', 'Leia a ficha ou pergunte ao testemunho do quiosque.'),
      saidas: [{ id: id + '-reparar', acao: 'examinar', texto: 'Recolocar o livro de árvores e voltar à ficha', para: 'biblio', marca: [id + '-reparada'] }],
    },
    { id: 'temoin', regiao, lugar: 'fr-kiosque',
      objetivo: 'Gaspard confirma o título na cópia da ficha. Nadia tem um cesto de devoluções no arquivo. Ele pede que você leve o registro corrigido para Inès.',
      ajuda: H('Agora sabe qual livro procurar.', 'O cesto está nos Archives.', 'O título da ficha coincide com o livro verde.', 'La fiche de retour = ficha de devolução.', 'Recolha o livro no arquivo e leve a ficha corrigida à biblioteca.'),
      saidas: [{ id: id + '-buscar-temoin', acao: 'pegar', texto: 'Recolher o livro identificado no arquivo', para: 'retour', op: id + '-recolher', dar: { [items[0].id]: 1 } }],
    },
    { id: 'archives', regiao, lugar: 'fr-archives',
      objetivo: 'A ficha bate com o livro verde no cesto dos documentos a devolver. Nadia deixou um comprovante que permite devolver pelo malote do arquivo.',
      ajuda: H('O livro está seco e identificado.', 'O malote do arquivo vai para a biblioteca.', 'A ficha permite registrar o retorno sem acusar o leitor.', 'À rendre = a devolver.', 'Recolha o livro antes de depositá-lo no malote autorizado.'),
      saidas: [{ id: id + '-buscar-ticket', acao: 'pegar', texto: 'Recolher o livro e conferir o título', para: 'malote', op: id + '-recolher', dar: { [items[0].id]: 1 } }],
    },
    { id: 'retour', regiao, lugar: 'fr-bibliotheque',
      objetivo: 'O livro está em segurança. Inès atualiza o registro; o leitor não ficará com atraso indevido.',
      ajuda: H('Feche a devolução.', 'A mesa de Inès recebe os livros.', 'Entregue a ficha e o livro.', 'Le retour = a devolução.', 'Devolva à biblioteca; se Inès sair, o malote autorizado continua válido.'),
      saidas: [
        { id: id + '-entregar', acao: 'entregar', npc: 'ines', texto: 'Devolver pessoalmente a Inès', para: 'rendu', op: id + '-fecho', tomar: { [items[0].id]: 1 }, dar: { [items[1].id]: 1 }, lembra: { npc: 'ines', fato: id + '-ines' } },
        { id: id + '-alternativa', acao: 'examinar', texto: 'Usar o malote autorizado no arquivo', para: 'malote' },
      ],
    },
    { id: 'malote', regiao, lugar: 'fr-archives',
      objetivo: 'A caixa de retorno do arquivo aceita o livro com a ficha. Ao lado há cópias da planta dos canteiros que Nadia preparou para os leitores.',
      ajuda: H('A caixa é uma devolução autorizada.', 'Procure a etiqueta Bibliothèque.', 'A ficha está junto do livro.', 'À rendre à la bibliothèque = a devolver à biblioteca.', 'Deposite o livro com a ficha e guarde a planta dos canteiros.'),
      saidas: [{ id: id + '-depositar', acao: 'entregar', texto: 'Depositar livro e ficha no malote da biblioteca', para: 'corrige', op: id + '-fecho', tomar: { [items[0].id]: 1 }, dar: { [items[2].id]: 1 }, lembra: { npc: 'nadia', fato: id + '-nadia' } }],
    },
    { id: 'rendu', regiao, lugar: 'fr-bibliotheque', objetivo: '« Nous avons retrouvé le livre ! » Inès oferece um marcador de página para plantar.', saidas: [] },
    { id: 'corrige', regiao, lugar: 'fr-archives', objetivo: '« Retour enregistré. » A ficha está corrigida e você guarda a planta dos canteiros.', saidas: [] },
  ],
}
export const INVESTIGACAO_FR: MissaoDef = {
  id, nome, tipo: 'Investigação', grupo: 'Gente e conversa', ...SAINT_CLAIRE, def, items, npcs, lines,
  finais: { rendu: 'Confirmar com Gaspard e devolver a Inès', corrige: 'Usar a ficha e a devolução autorizada do arquivo' },
  recompensas: 'Marcador de página com sementes ou planta dos canteiros.',
  falhas: { erreur: { aconteceu: 'A estante contém outro livro, de árvores.', reparo: 'Devolva-o à estante e confira o trajeto do livro de jardinagem.' } },
  fatos: { [id + '-reparada']: 'o título na estante foi conferido' },
  memoria: {
    ines: { [id + '-ines']: { de: 'Vous nous avez évité un rappel injuste. Le livre circule de nouveau !', pt: 'Você nos evitou uma cobrança injusta. O livro voltou a circular!' } },
    nadia: { [id + '-nadia']: { de: 'Grâce à votre fiche, le retour du livre ne s’est pas perdu.', pt: 'Graças à sua ficha, a devolução do livro não se perdeu.' } },
  },
  fim: 'O livro voltou ao acervo; o empréstimo anterior foi encerrado sem cobrança.',
}
