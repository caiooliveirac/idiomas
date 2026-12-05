// Profissão como universo (direção criativa §6): uma noite como assistente da astrônoma do observatório
// popular. A profissão chega pelo que se faz nela: preparar o telescópio, achar uma carta celeste,
// mostrar a Lua e Júpiter a uma turma de crianças e, no fim, aceitar (ou não) a chave do observatório,
// que faz do jogador assistente das quintas, com honorário. Cada passo tem mais de uma rota (ouvir ou ler,
// biblioteca, sebo, armário ou desenhar a carta à mão) e nenhuma exige skill ou evento.
// A língua participa onde o trabalho pede: entender o pedido, seguir instruções, pedir algo emprestado
// e explicar o céu a uma criança. Fatos de astronomia são reais (crateras de impacto, Júpiter ~11 vezes
// mais largo que a Terra, as quatro luas de Galileu); a Dr. Albrecht, o Herr Brenner e o observatório são ficção.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { Fala, Npc, StoryPack } from '../stories'

export const ASTRO_ID = 'astro-noite'

export const ASTRO_NPCS: Record<string, Npc> = {
  'astro-albrecht': { nome: 'Dr. Albrecht', papel: 'astrônoma do observatório popular', lingua: 'de' },
  'astro-vogt': { nome: 'Herr Brenner', papel: 'bibliotecário da Stadtbibliothek', lingua: 'de' },
}

export const ASTRO_ITEMS: ItemDef[] = [
  { id: 'astro-sternkarte', kind: 'documento', nome: 'die Sternkarte', glosa: 'carta celeste de dezembro, para mostrar o céu às crianças', origem: 'astro-albrecht', usos: [ASTRO_ID], raridade: 'comum', unico: true },
  { id: 'astro-mondfoto', kind: 'lembranca', nome: 'Foto vom Mond', glosa: 'a sua foto da Lua, tirada pela ocular do telescópio', origem: 'astro-albrecht', usos: [], raridade: 'incomum', unico: true },
  { id: 'astro-schluessel', kind: 'documento', nome: 'der Sternwarte-Schlüssel', glosa: 'a chave do observatório: você é assistente nas noites de quinta', origem: 'astro-albrecht', usos: [], raridade: 'raro', unico: true },
]

export const ASTRO_FATOS: Record<string, string> = {
  'astro-auftrag': 'saber o que a Dr. Albrecht precisa', 'astro-sucher': 'ajustar o buscador do telescópio',
  'astro-karte': 'conseguir uma carta celeste', 'astro-mond': 'mostrar a Lua às crianças', 'astro-jupiter': 'mostrar Júpiter às crianças',
}

export const ASTRO_MEMORIA: Record<string, Record<string, Fala>> = {
  'astro-albrecht': {
    assistente: { de: 'Donnerstag ist wieder Führung. Der Schlüssel passt noch, oder? Ich bringe Tee mit.', pt: 'Quinta tem visita de novo. A chave ainda serve, né? Eu levo chá.' },
    visitante: { de: 'Lena hat ihrer Mutter alles über die Krater erzählt. Kommen Sie wieder, wann Sie wollen!', pt: 'A Lena contou tudo sobre as crateras para a mãe dela. Volte quando quiser!' },
  },
  'astro-vogt': {
    ausgeliehen: { de: 'Na, haben die Kinder den Jupiter gefunden? Die Sternkarte wartet morgen früh auf ihren Platz.', pt: 'E aí, as crianças acharam Júpiter? A carta celeste espera o lugar dela amanhã cedo.' },
  },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const karte = { op: 'astro-karte', dar: { 'astro-sternkarte': 1 }, marca: ['astro-karte'], sem: ['astro-karte'] }
const sucher = { marca: ['astro-sucher'], sem: ['astro-sucher'] }

export function astroQuest(): QuestDef {
  return {
    id: ASTRO_ID, version: 1, titulo: 'Uma noite no observatório', casa: 'de-altstadt', inicio: 'tor', fins: ['fim'],
    nos: [
      {
        id: 'tor', regiao: 'de-altstadt', lugar: 'portão do observatório popular', objetivo: 'Descobrir por que a astrônoma pediu ajuda hoje.',
        ajuda: H('A astrônoma do observatório precisa de alguém esta noite.', 'Ela está no portão; se não estiver, deixou um aviso.', 'Preste atenção em "Kinder" e "Sternkarte".', '"Sternkarte" = carta celeste; "Sucher" = buscador (a lunetinha do telescópio).', 'Ouça com legenda: vêm crianças, falta a carta e o buscador está torto.'),
        saidas: [
          ...comAjuda({ id: 'albrecht-auftrag', acao: 'ouvir' as const, texto: 'Ouvir a Dr. Albrecht', npc: 'astro-albrecht', para: 'kuppel', marca: ['astro-auftrag'], desafio: desafio('ouvir', 'entender o que falta para a noite') }, 'Ouvir a Dr. Albrecht, com legenda'),
          ...comAjuda({ id: 'tuer-zettel', acao: 'ler' as const, texto: 'Ler o aviso no portão', para: 'kuppel', marca: ['astro-auftrag'], desafio: desafio('ler', 'entender o aviso: hora, tarefa e o que sumiu') }, 'Ler o aviso com glosas'),
        ],
      },
      {
        id: 'kuppel', regiao: 'de-altstadt', lugar: 'cúpula do observatório', checkpoint: true,
        objetivo: 'Preparar a noite: ajustar o buscador do telescópio e conseguir uma carta celeste.',
        ajuda: H('Duas coisas antes das crianças: o buscador e a carta.', 'A Dr. Albrecht explica o buscador; o manual está na parede. A carta pode estar na biblioteca.', 'Sem carta? A biblioteca empresta, o Herr Brandt vende, e dá para desenhar uma à mão.', '"justieren" = ajustar; "ausleihen" = pegar emprestado.', 'Ajuste o buscador pelo manual e desenhe a carta com o planisfério.'),
        saidas: [
          ...comAjuda({ id: 'sucher-anleitung', acao: 'ouvir' as const, texto: 'Ouvir como ajustar o buscador', npc: 'astro-albrecht', para: 'kuppel', ...sucher, treina: ['fabricacao'], desafio: desafio('ouvir', 'entender a ordem e o cuidado') }, 'Ouvir a explicação, com legenda'),
          { id: 'sucher-handbuch', acao: 'examinar', texto: 'Seguir o manual com figuras pregado na parede', para: 'kuppel', ...sucher },
          { id: 'sucher-schnell', acao: 'trabalhar', texto: 'Ajustar o buscador de primeira, mão firme (Fabricação 1)', skill: { id: 'fabricacao', nivel: 1 }, para: 'kuppel', ...sucher },
          { id: 'karte-schrank', acao: 'examinar', texto: 'Achar no armário uma carta velha que ainda serve (Investigação 1)', skill: { id: 'investigacao', nivel: 1 }, para: 'kuppel', ...karte, treina: ['investigacao'] },
          { id: 'karte-selbst', acao: 'trabalhar', texto: 'Desenhar uma carta à mão, com o planisfério da sala', para: 'kuppel', ...karte, treina: ['fabricacao'] },
          { id: 'zur-bibliothek', acao: 'examinar', texto: 'Correr à Stadtbibliothek', para: 'bibliothek' },
          { id: 'kuppel-auf', acao: 'trabalhar', texto: 'Abrir a cúpula: as crianças chegaram', flags: ['astro-sucher', 'astro-karte'], para: 'fuehrung' },
        ],
      },
      {
        id: 'bibliothek', regiao: 'de-altstadt', lugar: 'Stadtbibliothek, sala de leitura', objetivo: 'Conseguir a carta celeste grande.',
        ajuda: H('A carta grande pode estar aqui.', 'O Herr Brenner cuida do balcão; o Herr Brandt vende cartas velhas no antiquário.', 'Biblioteca empresta; peça com "Kann ich…?" e diga quando devolve.', '"ausleihen" = pegar emprestado; "zurückbringen" = devolver.', 'Peça emprestado com a frase-modelo.'),
        saidas: [
          ...comAjuda({ id: 'bib-ausleihe', acao: 'perguntar' as const, texto: 'Pedir a carta emprestada ao Herr Brenner', npc: 'astro-vogt', para: 'kuppel', ...karte, lembra: { npc: 'astro-vogt', fato: 'ausgeliehen' }, desafio: desafio('falar', 'pedir emprestado, dizer para quê e quando devolve') }, 'Pedir emprestado, com frase-modelo'),
          { id: 'karte-brandt', acao: 'comprar', texto: 'Comprar uma carta usada no antiquário do Herr Brandt (6 €)', npc: 'herr-brandt', para: 'kuppel', ...karte, tomar: { euro: 6 }, treina: ['barganha'] },
          { id: 'bib-zurueck', acao: 'examinar', texto: 'Voltar ao observatório', para: 'kuppel' },
        ],
      },
      {
        id: 'fuehrung', regiao: 'de-altstadt', lugar: 'cúpula, com a turma 4b', checkpoint: true,
        objetivo: 'Mostrar o céu às crianças: a Lua, Júpiter, ou os dois.',
        ajuda: H('Vinte crianças querem ver o céu.', 'O telescópio já aponta para a Lua; Júpiter está mais baixo.', 'Fale simples: "Das ist…", e diga o porquê com "weil".', '"Krater" = cratera; "weit weg" = longe.', 'Escolha a explicação que uma criança entenderia.'),
        saidas: [
          ...comAjuda({ id: 'kinder-mond', acao: 'perguntar' as const, texto: 'Mostrar a Lua e responder à pergunta da Lena', para: 'fuehrung', marca: ['astro-mond'], sem: ['astro-mond'], treina: ['investigacao'], desafio: desafio('falar', 'explicar o que se vê a uma criança') }, 'Mostrar a Lua, com frase-modelo'),
          ...comAjuda({ id: 'kinder-jupiter', acao: 'ouvir' as const, texto: 'Ouvir a Dr. Albrecht explicar Júpiter (e ajudar na fila)', npc: 'astro-albrecht', para: 'fuehrung', marca: ['astro-jupiter'], sem: ['astro-jupiter'], desafio: desafio('ouvir', 'entender por que Júpiter parece pequeno') }, 'Ouvir sobre Júpiter, com legenda'),
          { id: 'mondfoto', acao: 'trabalhar', texto: 'Encostar o celular na ocular e fotografar a Lua', flags: ['astro-mond'], para: 'fuehrung', op: 'astro-mondfoto', dar: { 'astro-mondfoto': 1 }, treina: ['fabricacao'] },
          { id: 'fuehrung-ende-mond', acao: 'examinar', texto: 'Fechar a cúpula: a turma vai embora', flags: ['astro-mond'], para: 'ende' },
          { id: 'fuehrung-ende-jupiter', acao: 'examinar', texto: 'Fechar a cúpula: a turma vai embora', flags: ['astro-jupiter'], sem: ['astro-mond'], para: 'ende' },
        ],
      },
      {
        id: 'ende', regiao: 'de-altstadt', lugar: 'escada do observatório', checkpoint: true,
        objetivo: 'A Dr. Albrecht precisa de alguém às quintas. Aceitar a chave ou só agradecer?',
        ajuda: H('A noite deu certo. Ela quer você de volta.', 'Aceitar faz de você assistente das quintas, com honorário.', 'Recusar também está bem: ninguém cobra depois.', '"Schlüssel" = chave; "donnerstags" = às quintas.', 'Qualquer escolha termina a história.'),
        saidas: [
          { id: 'schluessel', acao: 'pegar', texto: 'Aceitar a chave e o honorário da noite (15 €)', npc: 'astro-albrecht', para: 'fim', op: 'astro-destino', dar: { 'astro-schluessel': 1, euro: 15 }, lembra: { npc: 'astro-albrecht', fato: 'assistente' } },
          { id: 'danke', acao: 'examinar', texto: 'Agradecer, ficar com a carta e voltar quando der', npc: 'astro-albrecht', para: 'fim', op: 'astro-destino', lembra: { npc: 'astro-albrecht', fato: 'visitante' } },
          { id: 'zettel-gehen', acao: 'anotar', texto: 'Deixar um bilhete de agradecimento e ir para casa', para: 'fim', op: 'astro-destino' },
        ],
      },
      { id: 'fim', regiao: 'de-altstadt', lugar: 'observatório popular', objetivo: 'O céu de Freiburg tem mais uma pessoa que sabe mostrá-lo.', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const ASTRO_LINES: PilotLine[] = [
  {
    id: 'albrecht-auftrag', npc: 'astro-albrecht', lingua: 'de', modalidade: 'ouvir', cena: 'apressada e animada, com a tampa da lente na mão',
    nivel: {
      A0: V({ fala: 'Guten Abend! Heute Nacht kommen Kinder. Wir brauchen eine Sternkarte. Und das Fernrohr ist nicht gut.', glosa: 'Boa noite! Hoje à noite vêm crianças. Precisamos de uma carta celeste. E o telescópio não está bom.', ensina: ['de.A1.ceu', 'de.A1.falta'], pergunta: 'O que ela precisa para hoje à noite?',
        opcoes: ['Uma carta celeste e o telescópio em ordem, porque vêm crianças', 'Uma carta celeste e um telescópio novo, porque vêm crianças', 'O telescópio em ordem, porque vem chuva'], certa: 0,
        porque: ['Isso: "Wir brauchen eine Sternkarte" e "das Fernrohr ist nicht gut".', 'Ela não fala em comprar ("kaufen") um novo: o dela "não está bom".', '"Kinder" = crianças; não há chuva ("Regen") na fala.'] }),
      B1: V({ fala: 'Gut, dass Sie kommen! Um sieben kommt eine vierte Klasse zur Führung, und ausgerechnet heute ist der Sucher verstellt. Die große Sternkarte hat auch jemand mitgenommen. Wenn Sie mir helfen, zeige ich Ihnen danach, wie man den Jupiter findet.', glosa: 'Que bom que você veio! Às sete vem uma turma de quarto ano para a visita, e justo hoje o buscador está desregulado. A carta celeste grande alguém também levou. Se você me ajudar, depois eu te mostro como achar Júpiter.', ensina: ['de.A1.ceu', 'de.B1.relato'], pergunta: 'O que deu errado, e o que ela oferece?',
        opcoes: ['O buscador está desregulado e a carta sumiu; depois ela ensina a achar Júpiter', 'O buscador está desregulado e a carta sumiu; depois ela paga um jantar', 'A turma cancelou e a carta sumiu; depois ela ensina a achar Júpiter'], certa: 0,
        porque: ['Isso: "der Sucher verstellt", "hat … jemand mitgenommen" e "wie man den Jupiter findet".', 'A oferta é mostrar Júpiter ("zeige ich Ihnen … den Jupiter").', 'A turma vem ("kommt eine vierte Klasse"); ninguém cancelou.'] }),
    },
  },
  {
    id: 'tuer-zettel', lingua: 'de', modalidade: 'ler', cena: 'aviso preso no portão, escrito com caneta vermelha',
    nivel: {
      A0: V({ fala: 'Heute 19 Uhr: Kinder-Führung. Bitte Sucher justieren! Sternkarte fehlt. – M. Albrecht', glosa: 'Hoje, 19 h: visita das crianças. Por favor, ajustar o buscador! A carta celeste sumiu. – M. Albrecht', ensina: ['de.A1.falta', 'de.A1.ceu'], pergunta: 'O que o aviso diz?',
        opcoes: ['Visita às 19 h; ajustar o buscador; a carta celeste sumiu', 'Visita às 19 h; ajustar o buscador; a carta celeste está na mesa', 'Visita às 9 h; ajustar o buscador; a carta celeste sumiu'], certa: 0,
        porque: ['Isso: "19 Uhr", "Sucher justieren" e "Sternkarte fehlt".', '"fehlt" = falta, sumiu; não diz onde ela está.', '"19 Uhr" = 19 h, de noite.'] }),
      B1: V({ fala: 'Liebe Helferin, lieber Helfer! Führung für die 4b heute um 19 Uhr. Der Sucher am großen Teleskop ist verstellt, bitte am Polarstern justieren. Die Sternkarte ist leider verschwunden, vielleicht in der Bibliothek? Bin um halb sieben da. – M. Albrecht', glosa: 'Querida ajudante, querido ajudante! Visita da 4b hoje às 19 h. O buscador do telescópio grande está desregulado, por favor ajustar pela Estrela Polar. A carta celeste infelizmente sumiu, talvez esteja na biblioteca? Chego às seis e meia. – M. Albrecht', ensina: ['de.A2.recado', 'de.A1.ceu'], pergunta: 'Onde a carta pode estar, e quando ela chega?',
        opcoes: ['Talvez na biblioteca; ela chega às 18h30', 'Talvez na biblioteca; ela chega às 19h30', 'Talvez no armário; ela chega às 18h30'], certa: 0,
        porque: ['Isso: "vielleicht in der Bibliothek" e "halb sieben" = seis e meia.', 'Cuidado: "halb sieben" é meia hora ANTES das sete, 18h30.', 'O aviso fala da biblioteca ("Bibliothek"), não do armário.'] }),
    },
  },
  {
    id: 'sucher-anleitung', npc: 'astro-albrecht', lingua: 'de', modalidade: 'ouvir', cena: 'calma, com uma lanterna vermelha na mão',
    nivel: {
      A0: V({ fala: 'Erst den Polarstern im Fernrohr suchen. Dann in den Sucher schauen. Ist der Stern in der Mitte? Gut!', glosa: 'Primeiro achar a Estrela Polar no telescópio. Depois olhar no buscador. A estrela está no meio? Ótimo!', ensina: ['de.A1.instrucoes', 'de.A1.ceu'], pergunta: 'Qual é a ordem?',
        opcoes: ['Achar a estrela no telescópio, olhar no buscador, conferir se está no meio', 'Olhar no buscador, achar a estrela no telescópio, conferir se está no meio', 'Achar a estrela no telescópio, conferir se está no meio, olhar no buscador'], certa: 0,
        porque: ['Isso: "Erst … suchen. Dann in den Sucher schauen."', '"Erst" vem antes: primeiro o telescópio ("Fernrohr").', 'Só dá para conferir o meio depois de olhar no buscador.'] }),
      B1: V({ fala: 'Zuerst stellen wir das große Teleskop auf einen hellen Stern ein, am besten auf den Polarstern, der steht immer im Norden. Dann drehen Sie an den kleinen Schrauben, bis der Stern im Sucher genau im Kreuz steht. Nicht zu fest, sonst wackelt nachher alles.', glosa: 'Primeiro apontamos o telescópio grande para uma estrela brilhante, de preferência a Estrela Polar, que fica sempre no norte. Depois você gira os parafusinhos até a estrela ficar bem na cruz do buscador. Sem apertar demais, senão depois tudo balança.', ensina: ['de.A1.instrucoes', 'de.A1.ceu'], pergunta: 'Como ajustar, e qual é o cuidado?',
        opcoes: ['Mirar a Estrela Polar e girar os parafusos até ela ficar na cruz, sem apertar demais', 'Mirar a Lua e girar os parafusos até ela ficar na cruz, sem apertar demais', 'Mirar a Estrela Polar e apertar bem os parafusos para nada balançar'], certa: 0,
        porque: ['Isso: "auf den Polarstern", "bis der Stern … im Kreuz steht" e "Nicht zu fest".', 'Ela fala de uma estrela ("Stern"), a Polar; não da Lua ("Mond").', '"Nicht zu fest, sonst wackelt" = não aperte demais, senão balança.'] }),
    },
  },
  {
    id: 'bib-ausleihe', npc: 'astro-vogt', lingua: 'de', modalidade: 'falar', cena: 'falando baixo, é biblioteca',
    nivel: {
      A0: V({ fala: 'Die Sternkarte liegt hinter der Theke.', glosa: 'A carta celeste está atrás do balcão.', ensina: ['de.A1.emprestar'], pergunta: 'Peça a carta emprestada.',
        opcoes: ['Kann ich die Sternkarte ausleihen, bitte?', 'Kann ich die Sternkarte kaufen, bitte?', 'Ich leihe die Sternkarte aus.'], certa: 0,
        porque: ['Isso: "Kann ich … ausleihen?" = posso pegar emprestado?', 'Biblioteca empresta: "kaufen" = comprar.', 'Sem a pergunta vira aviso ("eu pego"), não pedido.'],
        opcoesGlosa: ['Posso pegar a carta celeste emprestada, por favor?', 'Posso comprar a carta celeste, por favor?', 'Eu pego a carta celeste emprestada.'] }),
      B1: V({ fala: 'Herr Brenner: „Die große Sternkarte? Die ist eigentlich nur für den Lesesaal.“', glosa: 'Herr Brenner: "A carta celeste grande? Na verdade ela é só para a sala de leitura."', ensina: ['de.A1.emprestar', 'de.A1.pedir'], pergunta: 'Peça mesmo assim: diga para quê e quando devolve.',
        opcoes: ['Könnte ich sie nur für heute Abend ausleihen? Wir haben eine Kinderführung, und ich bringe sie morgen früh zurück.', 'Könnte ich sie nur für heute Abend ausleihen? Wir haben eine Kinderführung, und ich bringe sie nächsten Monat zurück.', 'Ich brauche sie heute Abend. Die Kinder warten.'], certa: 0,
        porque: ['Isso: pedido gentil ("Könnte ich"), o motivo e a devolução de manhã ("morgen früh").', 'Só esta noite, e devolver no mês que vem ("nächsten Monat")? Não fecha.', 'Sem pedido nem prazo, soa como exigência; ele tem uma regra a cumprir.'],
        opcoesGlosa: ['Eu poderia pegá-la só para hoje à noite? Temos uma visita de crianças, e devolvo amanhã cedo.', 'Eu poderia pegá-la só para hoje à noite? Temos uma visita de crianças, e devolvo mês que vem.', 'Preciso dela hoje à noite. As crianças estão esperando.'] }),
    },
  },
  {
    id: 'kinder-mond', lingua: 'de', modalidade: 'falar', cena: 'vinte crianças em fila na escada da cúpula',
    nivel: {
      A0: V({ fala: 'Ein Kind schaut ins Fernrohr und fragt: „Was ist das da?“', glosa: 'Uma criança olha no telescópio e pergunta: "O que é isso aí?"', ensina: ['de.A1.ceu', 'de.A2.explicar'], pergunta: 'O telescópio aponta para a Lua. Responda.',
        opcoes: ['Das ist der Mond. Schau mal, die Krater!', 'Das ist die Sonne. Schau mal, die Krater!', 'Das ist ein Stern. Schau mal, die Krater!'], certa: 0,
        porque: ['Isso: "der Mond" = a Lua, e as crateras ("Krater").', 'À noite não há Sol ("Sonne"), e nunca se aponta telescópio para ele sem filtro.', 'Estrela no telescópio é só um ponto: crateras são da Lua.'],
        opcoesGlosa: ['É a Lua. Olha só as crateras!', 'É o Sol. Olha só as crateras!', 'É uma estrela. Olha só as crateras!'] }),
      B1: V({ fala: 'Lena, neun Jahre, fragt: „Warum hat der Mond so viele Löcher?“', glosa: 'A Lena, nove anos, pergunta: "Por que a Lua tem tantos buracos?"', ensina: ['de.A2.explicar', 'de.A1.ceu'], pergunta: 'Explique de um jeito que uma criança entenda (e que seja verdade).',
        opcoes: ['Das sind Krater. Vor langer Zeit sind dort Steine aus dem All eingeschlagen.', 'Das sind Krater. Dort wohnen ganz kleine Tiere.', 'Das sind Löcher, weil der Mond schon alt ist.'], certa: 0,
        porque: ['Isso: crateras de rochas do espaço que caíram lá ("eingeschlagen"), simples e verdadeiro.', 'Fofo, mas falso: a Lena vai repetir na escola.', 'Gramática certa ("weil … ist"), mas não explica nada: idade não faz buraco.'],
        opcoesGlosa: ['São crateras. Há muito tempo caíram pedras do espaço lá.', 'São crateras. Lá moram bichinhos bem pequenos.', 'São buracos, porque a Lua já é velha.'] }),
    },
  },
  {
    id: 'kinder-jupiter', npc: 'astro-albrecht', lingua: 'de', modalidade: 'ouvir', cena: 'agachada na altura das crianças, falando devagar',
    nivel: {
      A0: V({ fala: 'Ein Kind: „Der Jupiter ist so klein!“ Frau Albrecht: „Nein, er ist sehr groß. Aber er ist sehr weit weg.“', glosa: 'Uma criança: "Júpiter é tão pequeno!" A Dr. Albrecht: "Não, ele é muito grande. Mas está muito longe."', ensina: ['de.A2.explicar', 'de.A1.ceu'], pergunta: 'O que a astrônoma explica?',
        opcoes: ['Júpiter é grande; parece pequeno porque está muito longe', 'Júpiter é pequeno e está muito longe', 'Júpiter é grande e está bem perto'], certa: 0,
        porque: ['Isso: "er ist sehr groß" e "sehr weit weg".', '"Nein, er ist sehr groß": ela corrige a criança.', '"weit weg" = longe, o contrário de perto.'] }),
      B1: V({ fala: 'Jupiter ist elfmal so breit wie die Erde. Er sieht nur so klein aus, weil er Hunderte Millionen Kilometer weit weg ist. Und die vier Pünktchen daneben? Das sind seine großen Monde.', glosa: 'Júpiter é onze vezes mais largo que a Terra. Ele só parece tão pequeno porque está a centenas de milhões de quilômetros. E os quatro pontinhos do lado? São as luas grandes dele.', ensina: ['de.A2.explicar', 'de.A1.ceu'], pergunta: 'O que as crianças aprendem?',
        opcoes: ['Júpiter é umas onze vezes mais largo que a Terra; parece pequeno pela distância; os pontinhos são luas', 'Júpiter é umas onze vezes mais largo que a Terra; parece pequeno pela distância; os pontinhos são estrelas', 'Júpiter é do tamanho da Terra; parece pequeno pela distância; os pontinhos são luas'], certa: 0,
        porque: ['Isso: "elfmal so breit wie die Erde", "weil er … weit weg ist" e "seine großen Monde".', '"Monde" = luas; estrela seria "Sterne".', '"elfmal so breit" = onze vezes mais largo; "so … wie" compara.'] }),
    },
  },
]

export const astroLineFor = (edgeId: string): PilotLine | undefined => ASTRO_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

export const ASTRO_PACK: StoryPack = {
  id: 'astronomo', items: ASTRO_ITEMS, npcs: ASTRO_NPCS,
  diario: [{ id: ASTRO_ID, nome: 'Noite no observatório' }],
  fatos: ASTRO_FATOS, memoria: ASTRO_MEMORIA,
  story: id => id === ASTRO_ID ? { id, def: astroQuest(), lineFor: astroLineFor, fim: 'A carta, a foto ou a chave ficam com você. Com a chave, você é assistente do observatório nas quintas: volte outra noite.' } : null,
}
