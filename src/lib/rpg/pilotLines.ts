// Falas e desafios da missão-piloto (RPG-24): cada desafio tem uma fala real na língua do lugar, uma
// pergunta em português e opções. Ouvir e ler cobram compreensão; falar é escolher o que dizer entre
// frases na língua-alvo (a escolha certa é a que resolve a situação, não a única forma literal).
// O nível vem do perfil da língua do desafio, não do idioma de casa: quem é B2 em alemão e A0 em francês
// ouve a Frau Yilmaz em B1 e a Madame Laurent em A0. Proposta para curadoria (RPG-13): revisar com nativo.
// `fala` também é o id estável da entrada no audio/<lang>/npc/script.json (thread de vozes): piloto-mapa/<id>.
import type { PilotLevel } from './pilot'

export interface LineVariant {
  fala: string // o que o NPC diz, o texto lido, ou a deixa antes de você falar
  glosa: string // tradução em português, mostrada só com ajuda
  pergunta: string
  opcoes: string[] // em português para ouvir/ler; na língua-alvo para falar
  certa: number
  opcoesGlosa?: string[] // tradução das opções de fala, mostrada só com ajuda
}

export interface PilotLine {
  id: string // id da passagem sem o sufixo -ajuda
  npc?: string
  lingua: 'de' | 'fr'
  modalidade: 'ouvir' | 'ler' | 'falar'
  nivel: Record<PilotLevel, LineVariant>
}

export const PILOT_LINES: PilotLine[] = [
  {
    id: 'ouvir-pedido', npc: 'frau-yilmaz', lingua: 'de', modalidade: 'ouvir',
    nivel: {
      A0: { fala: 'Hallo! Meine Karte … ein Stück fehlt. Helfen Sie mir, bitte?', glosa: 'Olá! Meu mapa… falta um pedaço. Você me ajuda, por favor?', pergunta: 'O que a feirante precisa?', opcoes: ['Achar o pedaço que falta do mapa dela', 'Vender morangos', 'Comprar um mapa novo'], certa: 0 },
      B1: { fala: 'Ach, gut, dass Sie da sind! Mir fehlt ein Stück von meiner alten Karte – mein Großvater hat sie gezeichnet. Ein Stück hat Herr Brandt im Antiquariat, das letzte ist bei meiner Freundin in Frankreich.', glosa: 'Ah, que bom que você está aqui! Falta um pedaço do meu mapa antigo, que meu avô desenhou. Um pedaço está com o Herr Brandt no antiquário, o último com uma amiga minha na França.', pergunta: 'Onde estão as peças que faltam?', opcoes: ['Uma no antiquário, outra com uma amiga na França', 'As duas com o avô dela', 'Uma na banca vizinha, outra na estação'], certa: 0 },
    },
  },
  {
    id: 'vizinho', npc: 'herr-meier', lingua: 'de', modalidade: 'ouvir',
    nivel: {
      A0: { fala: 'Frau Yilmaz ist nicht da. Hier – ein Brief für Sie.', glosa: 'A Frau Yilmaz não está. Aqui, uma carta para você.', pergunta: 'O que o vizinho entrega?', opcoes: ['Uma carta deixada para você', 'Um quilo de morangos', 'A chave da banca'], certa: 0 },
      B1: { fala: 'Frau Yilmaz? Die ist kurz zum Großmarkt gefahren. Sie hat mir einen Umschlag für Sie dagelassen, mit einem Kartenstück und einem Zettel auf Französisch.', glosa: 'A Frau Yilmaz? Ela foi rapidinho ao atacadão. Deixou comigo um envelope para você, com um pedaço de mapa e um bilhete em francês.', pergunta: 'O que tem no envelope?', opcoes: ['Um pedaço de mapa e um bilhete em francês', 'Dinheiro para o trem', 'Uma lista de compras do atacadão'], certa: 0 },
    },
  },
  {
    id: 'banca', npc: 'frau-yilmaz', lingua: 'de', modalidade: 'ouvir',
    nivel: {
      A0: { fala: 'Die Kisten hier, bitte. Danke! Acht Euro für Sie.', glosa: 'As caixas aqui, por favor. Obrigada! Oito euros para você.', pergunta: 'Quanto ela paga?', opcoes: ['8 euros', '18 euros', '80 euros'], certa: 0 },
      B1: { fala: 'Die Kisten kommen hinten in den Wagen, die Waage bitte vorsichtig in die rote Tasche. Danach bekommen Sie acht Euro.', glosa: 'As caixas vão lá atrás, na van; a balança, com cuidado, na bolsa vermelha. Depois você recebe oito euros.', pergunta: 'Onde vai a balança?', opcoes: ['Na bolsa vermelha', 'Na van, com as caixas', 'Fica na banca'], certa: 0 },
    },
  },
  {
    id: 'troca-sued', npc: 'herr-brandt', lingua: 'de', modalidade: 'falar',
    nivel: {
      A0: { fala: 'Guten Tag!', glosa: 'Bom dia!', pergunta: 'O que você diz para propor a troca?', opcoes: ['Die Karte, bitte. Erdbeeren für Sie!', 'Ich heiße Karte.', 'Tschüss!'], opcoesGlosa: ['O mapa, por favor. Morangos para o senhor!', 'Meu nome é Mapa.', 'Tchau!'], certa: 0 },
      B1: { fala: 'Guten Tag! Kann ich Ihnen helfen?', glosa: 'Bom dia! Posso ajudar?', pergunta: 'O que você diz para propor a troca?', opcoes: ['Ich suche das Südstück von Frau Yilmaz’ Karte. Würden Sie es gegen frische Erdbeeren tauschen?', 'Ich möchte Ihre Erdbeeren kaufen.', 'Entschuldigung, wo ist der Bahnhof?'], opcoesGlosa: ['Procuro o pedaço sul do mapa da Frau Yilmaz. O senhor trocaria por morangos frescos?', 'Quero comprar os seus morangos.', 'Com licença, onde fica a estação?'], certa: 0 },
    },
  },
  {
    id: 'compra-sued', npc: 'herr-brandt', lingua: 'de', modalidade: 'falar',
    nivel: {
      A0: { fala: 'Das Kartenstück? Sechs Euro.', glosa: 'O pedaço do mapa? Seis euros.', pergunta: 'O que você responde para comprar?', opcoes: ['Ja, hier sind sechs Euro.', 'Ich bin sechs.', 'Nein, die Karte ist rot.'], opcoesGlosa: ['Sim, aqui estão seis euros.', 'Eu tenho seis anos (literalmente: sou seis).', 'Não, o mapa é vermelho.'], certa: 0 },
      B1: { fala: 'Das Kartenstück? Das ist alt und selten … sagen wir sechs Euro.', glosa: 'O pedaço do mapa? É antigo e raro… digamos seis euros.', pergunta: 'O que você responde para fechar a compra?', opcoes: ['Sechs Euro, einverstanden. Hier, bitte – und vielen Dank!', 'Sechs Euro sind zu billig, ich zahle sechzig.', 'Ich habe leider keine Karte.'], opcoesGlosa: ['Seis euros, combinado. Aqui está, e muito obrigado!', 'Seis euros é barato demais, pago sessenta.', 'Infelizmente não tenho mapa.'], certa: 0 },
    },
  },
  {
    id: 'favor-sued', npc: 'herr-brandt', lingua: 'de', modalidade: 'ler',
    nivel: {
      A0: { fala: 'Für Anna. Von Karl. Mai 1952.', glosa: 'Para Anna. De Karl. Maio de 1952.', pergunta: 'Quem escreveu?', opcoes: ['Karl', 'Anna', 'Herr Brandt'], certa: 0 },
      B1: { fala: 'Für meine liebe Anna, zum Abschied – Freiburg, im Mai 1952. Dein Karl', glosa: 'Para minha querida Anna, na despedida. Freiburg, maio de 1952. Seu Karl', pergunta: 'Quem escreveu para quem, e quando?', opcoes: ['Karl para Anna, em maio de 1952', 'Anna para Karl, em 1925', 'Herr Brandt para Anna, em maio'], certa: 0 },
    },
  },
  {
    id: 'aviso', lingua: 'de', modalidade: 'ler',
    nivel: {
      A0: { fala: 'Geschlossen. Die Karte ist in der Kiste an der Tür.', glosa: 'Fechado. O mapa está na caixa junto à porta.', pergunta: 'Onde está a peça?', opcoes: ['Na caixa junto à porta', 'Com a Frau Yilmaz', 'Na estação'], certa: 0 },
      B1: { fala: 'Bin gleich zurück! Das Kartenstück für Frau Yilmaz liegt in der Kiste neben der Tür. – K. Brandt', glosa: 'Volto já! O pedaço de mapa da Frau Yilmaz está na caixa ao lado da porta. K. Brandt', pergunta: 'Onde ele deixou a peça?', opcoes: ['Na caixa ao lado da porta', 'No balcão, dentro da loja', 'Com a vizinha de banca'], certa: 0 },
    },
  },
  {
    id: 'bilhete', lingua: 'fr', modalidade: 'ler',
    nivel: {
      A0: { fala: 'Boulangerie Laurent, place Saint-Claire. Merci ! Claire', glosa: 'Padaria Laurent, praça Saint-Claire. Obrigada! Claire', pergunta: 'Para onde você precisa ir?', opcoes: ['Padaria Laurent, praça Saint-Claire', 'Estação de Freiburg', 'Antiquário Brandt'], certa: 0 },
      B1: { fala: 'Chère Ayşe, le dernier morceau de la carte t’attend à la boulangerie Laurent, place Saint-Claire. Envoie-moi quelqu’un de confiance – et des fraises, si possible ! Bises, Claire', glosa: 'Querida Ayşe, o último pedaço do mapa te espera na padaria Laurent, praça Saint-Claire. Mande alguém de confiança, e morangos, se possível! Beijos, Claire', pergunta: 'Onde está o último pedaço, e o que a Claire gostaria de receber?', opcoes: ['Na padaria Laurent; ela gostaria de morangos', 'No café da praça; ela quer dinheiro', 'Na estação; ela quer uma carta de volta'], certa: 0 },
    },
  },
  {
    id: 'laurent', npc: 'mme-laurent', lingua: 'fr', modalidade: 'falar',
    nivel: {
      A0: { fala: 'Bonjour !', glosa: 'Bom dia!', pergunta: 'O que você diz?', opcoes: ['Bonjour ! Je viens de Freiburg, pour la carte.', 'Merci, au revoir.', 'Je suis une carte.'], opcoesGlosa: ['Bom dia! Venho de Freiburg, por causa do mapa.', 'Obrigado, tchau.', 'Eu sou um mapa.'], certa: 0 },
      B1: { fala: 'Bonjour ! Qu’est-ce que je vous sers ?', glosa: 'Bom dia! O que vai ser?', pergunta: 'Como você se apresenta e explica o pedido?', opcoes: ['Bonjour madame, je viens de Freiburg de la part d’Ayşe, pour le morceau de carte.', 'Je voudrais une baguette, s’il vous plaît.', 'Au revoir, madame, à demain !'], opcoesGlosa: ['Bom dia, senhora. Venho de Freiburg da parte da Ayşe, pelo pedaço do mapa.', 'Eu queria uma baguete, por favor.', 'Até logo, senhora, até amanhã!'], certa: 0 },
    },
  },
  {
    id: 'theo', npc: 'theo-laurent', lingua: 'fr', modalidade: 'ouvir',
    nivel: {
      A0: { fala: 'Maman est au marché. Voilà la carte !', glosa: 'A mamãe está na feira. Aqui está o mapa!', pergunta: 'O que o Théo faz?', opcoes: ['Entrega o pedaço do mapa', 'Vende um café', 'Pede morangos'], certa: 0 },
      B1: { fala: 'Ma mère est au marché jusqu’à midi, mais elle m’a laissé le morceau de carte pour vous. Le voilà !', glosa: 'Minha mãe está na feira até o meio-dia, mas deixou comigo o pedaço do mapa para você. Aqui está!', pergunta: 'Onde está a Madame Laurent e o que ela deixou?', opcoes: ['Na feira até o meio-dia; deixou o pedaço com o Théo', 'Em Freiburg; levou o pedaço junto', 'Na padaria; quer falar com você antes'], certa: 0 },
    },
  },
  {
    id: 'receita', npc: 'mme-laurent', lingua: 'fr', modalidade: 'ler',
    nivel: {
      A0: { fala: 'Farine : 500 g. Œufs : 3. Lait : 20 cl.', glosa: 'Farinha: 500 g. Ovos: 3. Leite: 20 cl.', pergunta: 'Quantos ovos?', opcoes: ['3', '5', '20'], certa: 0 },
      B1: { fala: 'Pâte à kouglof : 500 g de farine, 3 œufs, 20 cl de lait tiède. Laisser lever deux heures près du four.', glosa: 'Massa de kouglof: 500 g de farinha, 3 ovos, 20 cl de leite morno. Deixar crescer duas horas perto do forno.', pergunta: 'Quanto tempo a massa descansa, e onde?', opcoes: ['Duas horas, perto do forno', 'Vinte minutos, na geladeira', 'Três horas, na janela'], certa: 0 },
    },
  },
]

export const lineFor = (edgeId: string): PilotLine | undefined => PILOT_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

// Nível do desafio pelo perfil da língua dele: até A1 cai no A0; do A2 para cima, B1.
export const levelForCefr = (cefr: string | undefined): PilotLevel => (!cefr || /^A0|^A1/.test(cefr) ? 'A0' : 'B1')

// A resposta certa não pode ser sempre a primeira na tela: embaralha com semente estável por passagem.
export function shuffled(edgeId: string, n: number): number[] {
  let h = 2166136261
  for (const c of edgeId) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const idx = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    const j = Math.abs(h) % (i + 1)
    ;[idx[i], idx[j]] = [idx[j], idx[i]]
  }
  return idx
}
