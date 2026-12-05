// Ficção: uma visitante se orienta por palavras ou por um mapa de bolso, entre lugares reais da Altstadt.
import type { ItemDef } from '../../items'
import type { PilotLine } from '../../pilotLines'
import type { QuestDef } from '../../quest'
import type { Npc } from '../../stories'
import { FREIBURG, H, comAjuda, type MissaoDef } from './tipos'

const id = 'ms-perdido'
const nome = 'A torre certa'
const { lingua, regiao } = FREIBURG
const npcs: Record<string, Npc> = {
  'ms-perdido-sana': { nome: 'Sana Roth', papel: 'visitante à procura da prima', lingua },
  'ms-perdido-benedikt': { nome: 'Benedikt Hauser', papel: 'morador da Gerberau em seu passeio habitual', lingua },
}
const items: ItemDef[] = [
  { id: 'ms-perdido-mapa', kind: 'lembranca', nome: 'Sanas gefalteter Stadtplan', glosa: 'mapa de bolso de Sana, com o caminho marcado', origem: 'ms-perdido-sana', usos: [], raridade: 'incomum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: 'ms-perdido-perguntar', npc: 'ms-perdido-benedikt', lingua, modalidade: 'falar', cena: 'um morador percebe que duas pessoas procuram o mesmo destino',
    nivel: {
      A0: { fala: 'Hallo! Suchen Sie etwas?', glosa: 'Olá! Estão procurando alguma coisa?', ensina: ['de.A0.saudar', 'de.A1.falta'],
        pergunta: 'Pergunte a Benedikt pelo lugar onde a prima está esperando.',
        opcoes: ['Entschuldigung, wo ist der Augustinerplatz?', 'Entschuldigung, ich suche den Münsterplatz. Wo ist er?', 'Entschuldigung, sind Sie aus Freiburg?'], certa: 1,
        opcoesGlosa: ['Com licença, onde fica a Augustinerplatz?', 'Com licença, estou procurando a Münsterplatz. Onde fica?', 'Com licença, o senhor é de Freiburg?'],
        porque: ['A prima espera na Münsterplatz, não na Augustinerplatz.', '„Ich suche den Münsterplatz“ diz que você procura a praça correta; „Wo ist er?“ pede onde fica.', 'Perguntar de onde ele é não esclarece o caminho.'] },
      B1: { fala: 'Sie sehen aus, als würden Sie etwas suchen. Möchten Sie irgendwohin? Ich wohne gleich um die Ecke und kenne mich hier aus.', glosa: 'Parece que vocês estão procurando alguma coisa. Querem ir a algum lugar? Moro logo ali, na esquina, e conheço bem a região.', ensina: ['de.A2.besichtigung', 'de.A0.saudar'],
        pergunta: 'Peça uma indicação a pé até a Münsterplatz, com delicadeza.',
        opcoes: ['Entschuldigung, wissen Sie vielleicht, wie wir zu Fuß zum Münsterplatz kommen?', 'Entschuldigung, wissen Sie vielleicht, ob wir schon auf dem Augustinerplatz sind?', 'Entschuldigung, wissen Sie vielleicht, wann das Münster schließt?'], certa: 0,
        opcoesGlosa: ['Com licença, o senhor saberia como chegar a pé à Münsterplatz?', 'Com licença, o senhor saberia se já estamos na Augustinerplatz?', 'Com licença, o senhor saberia quando a catedral fecha?'],
        porque: ['„wie wir zu Fuß … kommen“ pede o trajeto a pé até o destino.', 'Você pergunta se está na outra praça, não como chegar à Münsterplatz.', 'O horário de fechamento da catedral não localiza a praça.'] },
    },
  },
  {
    id: 'ms-perdido-plano', lingua, modalidade: 'ler', cena: 'mapa de bolso de Sana, com um trajeto para pedestres desenhado à mão',
    nivel: {
      A0: { fala: 'Karte: Gerberau. Nach rechts auf der Karte: Schwabentor. Von dort zum Münsterplatz.', glosa: 'Mapa: Gerberau. Para a direita no mapa: Schwabentor. De lá, até a Münsterplatz.', ensina: ['de.A0.direcoes'],
        pergunta: 'Qual marco vem antes da praça no trajeto desenhado no mapa?',
        opcoes: ['O Schwabentor, à direita no mapa', 'O Münster, à direita no mapa', 'A Augustinerplatz, à esquerda no mapa'], certa: 0,
        porque: ['„Von dort zum Münsterplatz“ indica que do Schwabentor se segue à Münsterplatz.', 'O Münster está no destino; não é o primeiro marco do trajeto desenhado.', 'A Augustinerplatz não faz parte deste traçado no mapa.'] },
      B1: { fala: 'Die markierte Route auf der Karte führt von der Gerberau zunächst nach rechts bis zum Schwabentor. Von dort aus geht es weiter in Richtung Münster. Wer am Augustinerplatz steht, ist in die entgegengesetzte Richtung gelaufen.', glosa: 'O trajeto marcado no mapa segue da Gerberau primeiro à direita até o Schwabentor. De lá, continua em direção à catedral. Quem está na Augustinerplatz andou na direção oposta.', ensina: ['de.A0.direcoes'],
        pergunta: 'Como usar o traçado de Sana para chegar à praça correta?',
        opcoes: ['Pelo Schwabentor, depois em direção à catedral', 'Pela Augustinerplatz, depois em direção ao Schwabentor', 'Pelo Schwabentor, depois na direção oposta à catedral'], certa: 0,
        porque: ['„zunächst … bis zum Schwabentor“ e „weiter in Richtung Münster“ dão os dois trechos.', '„entgegengesetzte Richtung“ avisa que a Augustinerplatz fica do lado oposto no traçado.', 'O mapa manda seguir em direção ao Münster, não se afastar dele.'] },
    },
  },
]

const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'ms-perdido-inicio',
  fins: ['ms-perdido-fim-acompanhada', 'ms-perdido-fim-mapa'],
  nos: [
    { id: 'ms-perdido-inicio', regiao, lugar: 'gerberau', checkpoint: true,
      objetivo: 'Perto do extremo da Gerberau voltado para o Schwabentor, Sana segura um mapa de bolso. Sua prima espera na Münsterplatz, em frente à catedral. Elas combinaram o encontro sem depender de celular. Sana não sabe que caminho seguir.',
      ajuda: H('Chegue à praça da catedral com Sana.', 'Benedikt conhece a região, ou vocês podem abrir o mapa de bolso.', 'Münsterplatz e Augustinerplatz são praças diferentes.', 'Münster = catedral; Platz = praça; rechts = direita.', 'Pergunte pela Münsterplatz ou acompanhe o trajeto marcado pelo Schwabentor.'),
      saidas: [
        ...comAjuda({ acao: 'perguntar', texto: 'Pedir a Benedikt uma indicação a pé até a Münsterplatz', para: 'ms-perdido-direcao' }, lines[0], 'pedir orientação a pé na cidade'),
        { id: 'ms-perdido-abrir-mapa', acao: 'examinar', texto: 'Abrir o mapa de Sana e localizar a Gerberau', para: 'ms-perdido-mapa' },
        { id: 'ms-perdido-atalho-errado', acao: 'viajar', texto: 'Seguir para a primeira praça a oeste, sem conferir o nome', para: 'ms-perdido-falha', sem: ['ms-perdido-outra-praca'] },
      ],
    },
    { id: 'ms-perdido-falha', regiao, lugar: 'cafe',
      objetivo: 'Vocês chegam à Augustinerplatz, junto ao antigo convento e ao café. É uma praça de verdade, mas a prima marcou encontro na praça da catedral. Sana para e aponta para o caminho por onde vieram.',
      ajuda: H('Vocês não precisam esperar aqui.', 'Voltem à Gerberau pelo mesmo caminho.', 'O nome Augustinerplatz não corresponde ao ponto do encontro.', 'Münsterplatz = praça da catedral.', 'Retorne à Gerberau e confirme o destino com o morador ou o mapa.'),
      saidas: [{ id: 'ms-perdido-retornar', acao: 'viajar', texto: 'Voltar com Sana à Gerberau pelo caminho percorrido', para: 'ms-perdido-inicio', marca: ['ms-perdido-outra-praca'] }],
    },
    { id: 'ms-perdido-direcao', regiao, lugar: 'gerberau',
      objetivo: 'Benedikt entendeu o pedido. Aponta para a direção da catedral: rumo ao Schwabentor e dali, pelas indicações para o Münster nas ruas do centro. Sana agradece e pede sua companhia até a praça.',
      ajuda: H('Siga a orientação que acabou de receber.', 'Procure as indicações para a catedral.', 'A torre do Münster é a referência, não o convento da Augustinerplatz.', 'Zum Münster = até a catedral.', 'Caminhe com Sana seguindo a direção indicada até a Münsterplatz.'),
      saidas: [{ id: 'ms-perdido-acompanhar', acao: 'viajar', texto: 'Seguir a indicação do morador e caminhar com Sana até a praça', para: 'ms-perdido-fim-acompanhada', lembra: { npc: 'ms-perdido-sana', fato: 'ms-perdido-companhia' } }],
    },
    { id: 'ms-perdido-mapa', regiao, lugar: 'gerberau', checkpoint: true,
      objetivo: 'Alguém desenhou no mapa uma linha a partir da Gerberau. Com o norte para cima, a linha passa por um dos portões da cidade antes de seguir para a catedral. Interprete a legenda.',
      ajuda: H('Leia os nomes na linha marcada.', 'O desenho está no mapa de bolso.', 'O portão desenhado é o Schwabentor.', 'Von dort = de lá; Richtung = direção.', 'Leia a legenda e escolha o Schwabentor, depois siga rumo ao Münster.'),
      saidas: [
        ...comAjuda({ acao: 'ler', texto: 'Ler a legenda do trajeto marcado', para: 'ms-perdido-marco' }, lines[1], 'interpretar percurso e marco no mapa'),
        { id: 'ms-perdido-fechar-mapa', acao: 'examinar', texto: 'Fechar o mapa e voltar ao ponto de partida', para: 'ms-perdido-inicio' },
      ],
    },
    { id: 'ms-perdido-marco', regiao, lugar: 'gerberau',
      objetivo: 'Vocês reconhecem o Schwabentor no fim da rua. Sana consegue apontar no mapa o segundo trecho, rumo ao Münster. Agora pode conduzir a caminhada com o seu apoio.',
      ajuda: H('Use o portão como referência para seguir à catedral.', 'A partir do Schwabentor, o destino é a Münsterplatz.', 'Deixe Sana acompanhar a linha no papel.', 'Bis zum Schwabentor = até o Schwabentor.', 'Caminhem pelo trajeto marcado e confiram a torre na chegada.'),
      saidas: [{ id: 'ms-perdido-seguir', acao: 'examinar', texto: 'Conferir o Schwabentor com o desenho e seguir o mapa até a catedral', para: 'ms-perdido-fim-mapa', dar: { 'ms-perdido-mapa': 1 }, lembra: { npc: 'ms-perdido-sana', fato: 'ms-perdido-aprendeu-mapa' } }],
    },
    { id: 'ms-perdido-fim-acompanhada', regiao, lugar: 'muensterplatz', objetivo: 'A prima acena perto da catedral. Sana agradece por você ter perguntado em alemão e caminhado ao lado dela até o encontro.', saidas: [] },
    { id: 'ms-perdido-fim-mapa', regiao, lugar: 'muensterplatz', objetivo: 'Sana encontra a prima e marca a chegada no papel. Agora que reconhece o caminho de volta, oferece a você o mapa dobrado.', saidas: [] },
  ],
}
export const PERDIDO: MissaoDef = {
  id, nome, tipo: 'Perdido na cidade', grupo: 'Gente e conversa', ...FREIBURG, def, items, npcs, lines,
  finais: { 'ms-perdido-fim-acompanhada': 'Pedir o caminho e acompanhar Sana', 'ms-perdido-fim-mapa': 'Usar o mapa e o Schwabentor como referência' },
  recompensas: 'A gratidão de Sana pelo acompanhamento ou seu mapa dobrado, com o trajeto marcado.',
  falhas: { 'ms-perdido-falha': { aconteceu: 'Vocês chegaram à Augustinerplatz, não à Münsterplatz.', reparo: 'Voltem à Gerberau pelo caminho percorrido. Peçam uma indicação ou sigam o mapa pelo Schwabentor.' } },
  fatos: { 'ms-perdido-outra-praca': 'a Augustinerplatz não é o local do encontro' },
  memoria: { 'ms-perdido-sana': {
    'ms-perdido-companhia': { de: 'Danke, dass Sie nach dem Weg gefragt haben und mit mir gegangen sind. Das hat mir Mut gemacht.', pt: 'Obrigada por perguntar o caminho e vir comigo. Isso me deu coragem.' },
    'ms-perdido-aprendeu-mapa': { de: 'Jetzt finde ich den Weg vom Schwabentor zum Münster auch allein.', pt: 'Agora também encontro sozinha o caminho do Schwabentor até a catedral.' },
  } },
  fim: 'O encontro aconteceu na praça certa. Veja a gratidão de Sana em Pessoas → Quem lembra de você. Se ganhou o mapa, ele está na Bolsa.',
}
