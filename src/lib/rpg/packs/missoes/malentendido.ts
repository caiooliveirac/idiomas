// Ficção: a falha acontece antes de qualquer avaliação. Corrigi-la é o próprio exercício de alemão.
import type { ItemDef } from '../../items'
import type { PilotLine } from '../../pilotLines'
import type { QuestDef } from '../../quest'
import type { Npc } from '../../stories'
import { FREIBURG, H, comAjuda, type MissaoDef } from './tipos'

const id = 'ms-malentendido'
const nome = 'Xícara ou bolsa?'
const { lingua, regiao } = FREIBURG
const npcs: Record<string, Npc> = {
  'ms-malentendido-lea': { nome: 'Lea Kurz', papel: 'participante de uma mesa de conversa em alemão', lingua },
}
const items: ItemDef[] = [
  { id: 'ms-malentendido-portacopo', kind: 'lembranca', nome: 'Korkuntersetzer vom Sprachtisch', glosa: 'porta-copo de cortiça da mesa de conversa', origem: 'ms-malentendido-lea', usos: [], raridade: 'comum', unico: true },
  { id: 'ms-malentendido-cartao', kind: 'lembranca', nome: 'Wortkarte: Tasse und Tasche', glosa: 'cartão ilustrado: xícara e bolsa', origem: 'cafe', usos: [], raridade: 'comum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: 'ms-malentendido-confirmar', npc: 'ms-malentendido-lea', lingua, modalidade: 'falar', cena: 'Lea corrige gentilmente a palavra que foi ouvida errado',
    nivel: {
      A0: { fala: 'Eine Tasse, bitte. Für den Tee. Keine Tasche!', glosa: 'Uma xícara, por favor. Para o chá. Não uma bolsa!', ensina: ['de.A1.desculpa'],
        pergunta: 'Confirme o que Lea quis dizer, sem constrangimento.',
        opcoes: ['Eine Tasche für den Tee?', 'Tut mir leid! Eine Tasse, keine Tasche. Jetzt verstehe ich.', 'Eine Tasse für die Bücher?'], certa: 1,
        opcoesGlosa: ['Uma bolsa para o chá?', 'Desculpe! Uma xícara, não uma bolsa. Agora entendi.', 'Uma xícara para os livros?'],
        porque: ['Você ainda confunde „die Tasche“ (a bolsa) com „die Tasse“ (a xícara).', 'Isso! „die Tasse“ é a xícara para beber; „die Tasche“ é a bolsa para guardar coisas.', '„Tasse“ é xícara, sim, mas Lea precisa dela para o chá, não para os livros.'] },
      B1: { fala: 'Ach, jetzt weiß ich, woher das Missverständnis kommt. Ich habe nach einer Tasse gefragt, weil ich mir Tee einschenken möchte. Meine Tasche brauche ich erst beim Gehen.', glosa: 'Ah, agora sei de onde veio o mal-entendido. Pedi uma xícara porque quero me servir de chá. Só preciso da minha bolsa na hora de sair.', ensina: ['de.A1.desculpa', 'de.A1.porque'],
        pergunta: 'Desfaça a confusão explicando o que você ouviu e o que ela pediu.',
        opcoes: ['Tut mir leid, ich habe „Tasche“ verstanden. Sie meinen aber eine Tasse für Ihren Tee, richtig?', 'Ich dachte, eine Tasse sei eine kleine Tasche. Sie möchten also eine kleinere Tasche?', 'Entschuldigung, ich habe „Tasse“ verstanden. Sie möchten aber Ihre Tasche für die Bücher.'], certa: 0,
        opcoesGlosa: ['Desculpe, entendi “bolsa”. Mas a senhora quer dizer uma xícara para seu chá, certo?', 'Achei que uma xícara fosse uma bolsa pequena. Então a senhora quer uma bolsa menor?', 'Desculpe, entendi “xícara”. Mas a senhora quer sua bolsa para os livros.'],
        porque: ['„die Tasche“ (bolsa) foi o que você entendeu; „die Tasse“ (xícara) é o recipiente para o chá que ela pediu.', 'São objetos diferentes: „die Tasse“ não é um diminutivo de „die Tasche“.', 'Você inverte o pedido e a palavra mal compreendida. Lea disse „Tasse“.'] },
    },
  },
  {
    id: 'ms-malentendido-rotulos', lingua, modalidade: 'ler', cena: 'cartões ilustrados para praticar substantivos com objetos na mesa de conversa',
    nivel: {
      A0: { fala: 'Die Tasse steht neben der Kanne. Das Buch liegt in der Tasche.', glosa: 'A xícara fica ao lado do bule. O livro está na bolsa.', ensina: ['de.A1.onde'],
        pergunta: 'No cartão, o que fica junto ao bule e o que guarda o livro?',
        opcoes: ['Tasche — bolsa junto ao bule; Tasse — xícara com o livro', 'Tasse — xícara junto ao bule; Tasche — bolsa com o livro', 'Tasse — bolsa junto ao bule; Tasche — xícara com o livro'], certa: 1,
        porque: ['„Die Tasse steht neben der Kanne“ coloca a xícara junto ao bule, não a bolsa.', '„die Tasse“ é xícara, junto ao bule; „die Tasche“ é bolsa, onde está o livro.', 'Você inverteu os significados: Tasse é xícara; Tasche é bolsa.'] },
      B1: { fala: 'Die Tasse steht neben der Kanne auf einer Untertasse. Sie ist für den Tee. In der Tasche liegt ein Buch, das man mitnehmen kann. Die Wörter klingen ähnlich, aber sie bezeichnen verschiedene Dinge.', glosa: 'A xícara está junto ao bule, sobre um pires. É para o chá. Na bolsa está um livro que se pode levar. As palavras soam parecidas, mas designam coisas diferentes.', ensina: ['de.A1.onde'],
        pergunta: 'Qual é a associação correta entre as duas palavras e os objetos?',
        opcoes: ['Tasse — xícara para beber; Tasche — bolsa para carregar coisas', 'Tasse — bolsa para carregar coisas; Tasche — xícara para beber', 'Tasse — pires; Tasche — xícara'], certa: 0,
        porque: ['„für den Tee“ descreve „die Tasse“ (xícara); o livro está „in der Tasche“ (na bolsa).', 'Você trocou os significados de „Tasse“ e „Tasche“.', 'Pires é „die Untertasse“; „die Tasche“ é a bolsa.'] },
    },
  },
]
const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'ms-malentendido-inicio',
  fins: ['ms-malentendido-fim-conversa', 'ms-malentendido-fim-objeto'],
  nos: [
    { id: 'ms-malentendido-inicio', regiao, lugar: 'cafe', checkpoint: true,
      objetivo: 'Na Augustinerplatz, a mesa de conversa no café tem chá, livros e cartões de palavras. Lea pede um objeto perto de você. Você ouve “Tasse”, mas acha que reconheceu “Tasche”.',
      ajuda: H('Entenda o pedido de Lea.', 'Ela está perto do bule de chá.', 'As duas palavras alemãs se parecem.', 'Ainda não vale adivinhar: confira o objeto em seguida.', 'Aproxime a bolsa que você pensou ter ouvido e veja a reação de Lea.'),
      saidas: [{ id: 'ms-malentendido-confundir', acao: 'entregar', texto: 'Oferecer a bolsa ao lado dos livros, como você entendeu o pedido', para: 'ms-malentendido-falha' }],
    },
    { id: 'ms-malentendido-falha', regiao, lugar: 'cafe', checkpoint: true,
      objetivo: 'Lea faz um gesto de recusa: não era a bolsa. Ela repete a palavra devagar, sem rir de você. Há também dois cartões ilustrados sobre a mesa; é uma boa hora para conferir.',
      ajuda: H('Desfaça o mal-entendido antes de servir o chá.', 'Pergunte a Lea ou compare os cartões de palavras.', 'Em Tasse, -ss- soa como o s de “massa”; em Tasche, -sch- soa como o ch de “chá”.', 'Die Tasse = a xícara; die Tasche = a bolsa.', 'Confirme “Eine Tasse, keine Tasche” ou identifique a xícara pelos cartões.'),
      saidas: [
        ...comAjuda({ acao: 'perguntar', texto: 'Confirmar com Lea qual palavra ela disse', para: 'ms-malentendido-conversa' }, lines[0], 'distinguir die Tasse (xícara) de die Tasche (bolsa) numa conversa'),
        ...comAjuda({ acao: 'ler', texto: 'Comparar os dois cartões ilustrados da mesa', para: 'ms-malentendido-objeto' }, lines[1], 'distinguir die Tasse (xícara) de die Tasche (bolsa) por contexto escrito'),
      ],
    },
    { id: 'ms-malentendido-conversa', regiao, lugar: 'cafe',
      objetivo: 'Agora vocês se entenderam: Tasse é xícara, Tasche é bolsa. Lea encosta o porta-copo de cortiça no seu lugar à mesa. Está tudo bem continuar a conversa.',
      ajuda: H('Mostre que entendeu o pedido.', 'A xícara limpa está ao lado do bule.', 'A bolsa fica com os livros.', 'Eine Tasse Tee = uma xícara de chá.', 'Passe a xícara, deixe a bolsa onde estava e sente-se.'),
      saidas: [
        { id: 'ms-malentendido-sentar', acao: 'entregar', texto: 'Passar a xícara a Lea e se juntar à conversa', npc: 'ms-malentendido-lea', para: 'ms-malentendido-fim-conversa', op: 'ms-malentendido-fecho', dar: { 'ms-malentendido-portacopo': 1 }, lembra: { npc: 'ms-malentendido-lea', fato: 'ms-malentendido-perguntou' } },
        { id: 'ms-malentendido-voltar-cartoes', acao: 'examinar', texto: 'Voltar aos cartões se Lea precisar sair', para: 'ms-malentendido-falha' },
      ],
    },
    { id: 'ms-malentendido-objeto', regiao, lugar: 'cafe',
      objetivo: 'Os desenhos explicam a diferença: a xícara é para beber; a bolsa leva livros. Os cartões estão disponíveis para quem quiser praticar. Use a imagem para corrigir sua oferta.',
      ajuda: H('Troque a bolsa oferecida pela xícara certa.', 'O cartão com a xícara fica junto ao bule.', 'Coloque a bolsa de volta perto dos livros.', 'Tasse, Tasche: sons parecidos, significados diferentes.', 'Deixe a xícara com o cartão “Tasse” no lugar de Lea e guarde o cartão duplo.'),
      saidas: [{ id: 'ms-malentendido-mostrar', acao: 'entregar', texto: 'Deixar a xícara e o cartão correspondente no lugar de Lea', para: 'ms-malentendido-fim-objeto', op: 'ms-malentendido-fecho', dar: { 'ms-malentendido-cartao': 1 }, lembra: { npc: 'ms-malentendido-lea', fato: 'ms-malentendido-mostrou' } }],
    },
    { id: 'ms-malentendido-fim-conversa', regiao, lugar: 'cafe', objetivo: 'O chá foi servido. Lea lhe oferece um porta-copo da mesa e lembra que você teve a iniciativa de confirmar a palavra em vez de fingir que entendeu.', saidas: [] },
    { id: 'ms-malentendido-fim-objeto', regiao, lugar: 'cafe', objetivo: 'Ao ver o objeto junto ao cartão, Lea entende que vocês resolveram a confusão. Você guarda um cartão para lembrar: die Tasse é a xícara; die Tasche é a bolsa.', saidas: [] },
  ],
}
export const MALENTENDIDO: MissaoDef = {
  id, nome, tipo: 'Mal-entendido de idioma', grupo: 'Gente e conversa', ...FREIBURG, def, items, npcs, lines,
  finais: { 'ms-malentendido-fim-conversa': 'Esclarecer as palavras com Lea', 'ms-malentendido-fim-objeto': 'Comparar os cartões e mostrar o objeto certo' },
  recompensas: 'Porta-copo da mesa de conversa ou cartão ilustrado; duas palavras para usar fora do jogo.',
  falhas: { 'ms-malentendido-falha': { aconteceu: 'Lea disse Tasse; você entendeu Tasche. Ela recusou a bolsa, não a sua ajuda.', reparo: 'Confirme a palavra em voz alta ou compare os cartões. Depois passe o objeto certo.' } },
  fatos: {},
  memoria: { 'ms-malentendido-lea': {
    'ms-malentendido-perguntou': { de: 'Gut, dass Sie noch einmal nachgefragt haben. So lernen wir voneinander.', pt: 'Que bom que você perguntou de novo. Assim aprendemos uns com os outros.' },
    'ms-malentendido-mostrou': { de: 'Mit den Bildern war der Unterschied zwischen Tasse und Tasche gleich klar. Die Idee merke ich mir.', pt: 'Com as imagens, a diferença entre xícara e bolsa ficou clara na hora. Vou lembrar dessa ideia.' },
  } },
  fim: 'O mal-entendido ficou para trás. A lembrança está na Bolsa e a diferença entre as palavras vale para a próxima conversa.',
}
