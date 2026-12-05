// Falas e desafios da missão-piloto, escritas pelas regras do arquiteto das falas
// (docs/rpg-arquiteto-falas.md, src/lib/rpg/curriculum.ts):
// - cada fala serve a uma ação da quest e ensina 1–2 unidades "eu consigo…" do currículo da língua dela;
// - a mesma situação existe em A0 e B1, e sobe de faixa quando o jogador domina as unidades da faixa baixa;
// - as opções erradas são erros plausíveis (número parecido, registro errado, inversão), nunca absurdos,
//   e cada uma traz o porquê, como o feedback do Busuu;
// - ouvir e ler cobram compreensão; falar é escolher o que dizer na língua-alvo.
// O nível parte do perfil da língua do desafio (não do idioma de casa). Revisar com nativo (RPG-13).
// `id` é a chave estável da entrada no audio/<lang>/npc/script.json (thread de vozes): piloto-mapa/<id>/<faixa>.
import type { PilotLevel } from './pilot'
import { bandIx, unitById, type UnitState } from './curriculum'

export interface LineVariant {
  fala: string // o que o NPC diz, o texto lido, ou a deixa antes de você falar
  glosa: string // tradução em português, mostrada só com ajuda
  ensina: string[] // ids de unidades do currículo
  pergunta: string
  opcoes: string[] // em português para ouvir/ler; na língua-alvo para falar
  certa: number
  porque: string[] // por que cada opção está certa ou errada (feedback)
  opcoesGlosa?: string[] // tradução das opções de fala, mostrada só com ajuda
}

export interface PilotLine {
  id: string // id da passagem sem o sufixo -ajuda
  npc?: string
  lingua: 'de' | 'fr'
  modalidade: 'ouvir' | 'ler' | 'falar' | 'escrever' // escrever: frase-modelo guiada do Diretor
  /** Lacuna de produção escrita controlada; alternativas ficam disponíveis como ajuda. */
  respostaDigitada?: boolean
  cena?: string // intenção da cena, para a direção de voz
  nivel: Record<PilotLevel, LineVariant>
}

export const PILOT_LINES: PilotLine[] = [
  {
    id: 'ouvir-pedido', npc: 'frau-yilmaz', lingua: 'de', modalidade: 'ouvir', cena: 'aliviada ao ver você, um pouco aflita com o mapa',
    nivel: {
      A0: { fala: 'Hallo! Bitte, helfen Sie mir? Meine Karte … ein Stück fehlt.', glosa: 'Olá! Por favor, você me ajuda? Meu mapa… falta um pedaço.', ensina: ['de.A0.saudar', 'de.A1.falta'], pergunta: 'O que a feirante pede?',
        opcoes: ['Ajuda para achar um pedaço do mapa dela', 'Ajuda para carregar as caixas da banca', 'Que você compre um mapa novo'], certa: 0,
        porque: ['Isso: "ein Stück fehlt" = falta um pedaço; "Karte" = mapa.', 'Ela pede ajuda ("helfen Sie mir"), mas fala do mapa ("Karte"), não de caixas.', 'Não há compra ("kaufen") na fala: ela diz que falta um pedaço.'] },
      B1: { fala: 'Ach, gut, dass Sie da sind! Mir fehlt ein Stück von meiner alten Karte – mein Großvater hat sie gezeichnet. Ein Stück hat Herr Brandt im Antiquariat, das letzte ist bei meiner Freundin in Frankreich.', glosa: 'Ah, que bom que você está aqui! Falta um pedaço do meu mapa antigo, que meu avô desenhou. Um pedaço está com o Herr Brandt no antiquário, o último com uma amiga minha na França.', ensina: ['de.A1.falta', 'de.B1.relato'], pergunta: 'Onde estão as peças que faltam?',
        opcoes: ['Uma no antiquário do Herr Brandt, a última com uma amiga na França', 'As duas com o avô dela, que desenhou o mapa', 'Uma no antiquário, a outra perdida na feira'], certa: 0,
        porque: ['Isso: "hat Herr Brandt im Antiquariat" e "bei meiner Freundin in Frankreich".', 'O avô desenhou o mapa ("hat sie gezeichnet"), não guarda as peças.', 'A segunda está "bei meiner Freundin in Frankreich", com a amiga na França.'] },
    },
  },
  {
    id: 'vizinho', npc: 'herr-meier', lingua: 'de', modalidade: 'ouvir', cena: 'prestativo, com pressa para atender um cliente',
    nivel: {
      A0: { fala: 'Frau Yilmaz ist nicht da. Hier, bitte – ein Brief für Sie.', glosa: 'A Frau Yilmaz não está. Aqui, por favor, uma carta para você.', ensina: ['de.A0.saudar'], pergunta: 'O que o vizinho faz?',
        opcoes: ['Entrega uma carta que ela deixou para você', 'Diz que ela volta amanhã', 'Pede que você espere na banca'], certa: 0,
        porque: ['Isso: "Hier, bitte – ein Brief für Sie" = aqui, uma carta para você.', 'Ele não fala de amanhã ("morgen"); diz só que ela não está ("nicht da").', 'Ele não pede para esperar ("warten"): entrega a carta.'] },
      B1: { fala: 'Frau Yilmaz? Die ist kurz zum Großmarkt gefahren. Sie hat mir einen Umschlag für Sie dagelassen, mit einem Kartenstück und einem Zettel auf Französisch.', glosa: 'A Frau Yilmaz? Ela foi rapidinho ao atacadão. Deixou comigo um envelope para você, com um pedaço de mapa e um bilhete em francês.', ensina: ['de.B1.relato'], pergunta: 'O que tem no envelope?',
        opcoes: ['Um pedaço de mapa e um bilhete em francês', 'Dinheiro para o trem e o endereço da amiga', 'Um pedaço de mapa e uma lista de compras do atacadão'], certa: 0,
        porque: ['Isso: "mit einem Kartenstück und einem Zettel auf Französisch".', 'Não há dinheiro na fala; "Zettel auf Französisch" é um bilhete em francês.', 'O atacadão ("Großmarkt") é aonde ela foi; o papel é um bilhete em francês.'] },
    },
  },
  {
    id: 'banca', npc: 'frau-yilmaz', lingua: 'de', modalidade: 'ouvir', cena: 'prática e simpática, dando instruções enquanto desmonta a banca',
    nivel: {
      A0: { fala: 'Die Kisten hier, bitte. Danke! Acht Euro für Sie.', glosa: 'As caixas aqui, por favor. Obrigada! Oito euros para você.', ensina: ['de.A0.preco', 'de.A0.saudar'], pergunta: 'Quanto ela paga?',
        opcoes: ['8 euros', '18 euros', '80 euros'], certa: 0,
        porque: ['Isso: "acht" = 8.', '18 seria "achtzehn".', '80 seria "achtzig".'] },
      B1: { fala: 'Die Kisten kommen hinten in den Wagen, die Waage bitte vorsichtig in die rote Tasche. Danach bekommen Sie acht Euro.', glosa: 'As caixas vão lá atrás, na van; a balança, com cuidado, na bolsa vermelha. Depois você recebe oito euros.', ensina: ['de.A1.instrucoes', 'de.A0.preco'], pergunta: 'Onde vai a balança?',
        opcoes: ['Na bolsa vermelha, com cuidado', 'Na van, junto com as caixas', 'Fica em cima da banca'], certa: 0,
        porque: ['Isso: "die Waage … vorsichtig in die rote Tasche".', '"hinten in den Wagen" é para as caixas ("die Kisten"), não para a balança ("die Waage").', 'Ela manda guardar tudo; nada fica na banca.'] },
    },
  },
  {
    id: 'troca-sued', npc: 'herr-brandt', lingua: 'de', modalidade: 'falar', cena: 'antiquário cordial e curioso com o cliente novo',
    nivel: {
      A0: { fala: 'Guten Tag! Was suchen Sie?', glosa: 'Bom dia! O que o senhor procura?', ensina: ['de.A1.falta', 'de.A0.saudar'], pergunta: 'O que você diz para propor a troca?',
        opcoes: ['Guten Tag! Ich suche ein Stück Karte. Erdbeeren für Sie?', 'Gib mir die Karte!', 'Ich suche Erdbeeren, bitte.'], certa: 0,
        opcoesGlosa: ['Bom dia! Procuro um pedaço de mapa. Morangos para o senhor?', 'Me dá o mapa!', 'Procuro morangos, por favor.'],
        porque: ['Funciona: cumprimenta, diz o que procura e oferece os morangos.', 'Rude: "gib mir" é ordem no "tu"; com um desconhecido, use "Sie" e "bitte".', 'Invertido: você procura o mapa e oferece os morangos.'] },
      B1: { fala: 'Guten Tag! Kann ich Ihnen helfen?', glosa: 'Bom dia! Posso ajudar?', ensina: ['de.A2.propor', 'de.A1.falta'], pergunta: 'O que você diz para propor a troca?',
        opcoes: ['Ich suche das Südstück von Frau Yilmaz’ Karte. Würden Sie es gegen frische Erdbeeren tauschen?', 'Ich will das Kartenstück. Die Erdbeeren sind für Sie.', 'Würden Sie mir frische Erdbeeren verkaufen?'], certa: 0,
        opcoesGlosa: ['Procuro o pedaço sul do mapa da Frau Yilmaz. O senhor trocaria por morangos frescos?', 'Eu quero o pedaço do mapa. Os morangos são para o senhor.', 'O senhor me venderia morangos frescos?'],
        porque: ['Funciona: diz o que procura e propõe a troca com o "Würden Sie …?" educado.', 'Dá para entender, mas "Ich will" soa exigente; prefira "Würden Sie …?" ou "Ich hätte gern".', 'Pedido educado, mas ao contrário: você quer trocar morangos pela peça, não comprar morangos.'] },
    },
  },
  {
    id: 'compra-sued', npc: 'herr-brandt', lingua: 'de', modalidade: 'falar', cena: 'pechincha bem-humorada, valorizando a peça',
    nivel: {
      A0: { fala: 'Das Kartenstück? Sechs Euro.', glosa: 'O pedaço do mapa? Seis euros.', ensina: ['de.A0.preco'], pergunta: 'O que você responde para comprar?',
        opcoes: ['Gut, hier sind sechs Euro. Danke!', 'Sechzig Euro? Nein, danke.', 'Sieben Euro, hier bitte.'], certa: 0,
        opcoesGlosa: ['Certo, aqui estão seis euros. Obrigado!', 'Sessenta euros? Não, obrigado.', 'Sete euros, aqui, por favor.'],
        porque: ['Isso: aceita, paga e agradece.', 'Ele disse "sechs" (6), não "sechzig" (60).', 'O preço é "sechs" (6), não "sieben" (7).'] },
      B1: { fala: 'Das Kartenstück? Das ist alt und selten … sagen wir sechs Euro.', glosa: 'O pedaço do mapa? É antigo e raro… digamos seis euros.', ensina: ['de.B1.negociar', 'de.A0.preco'], pergunta: 'O que você responde para fechar a compra?',
        opcoes: ['Sechs Euro, einverstanden. Hier, bitte – und vielen Dank!', 'Sechzehn Euro? Das ist mir zu teuer.', 'Sagen wir sechzig – einverstanden?'], certa: 0,
        opcoesGlosa: ['Seis euros, combinado. Aqui está, e muito obrigado!', 'Dezesseis euros? Está caro para mim.', 'Digamos sessenta, combinado?'],
        porque: ['Isso: "einverstanden" fecha o acordo, e você paga.', 'Ele disse "sechs" (6), não "sechzehn" (16).', '"sechzig" é 60: você ofereceria dez vezes o preço.'] },
    },
  },
  {
    id: 'favor-sued', npc: 'herr-brandt', lingua: 'de', modalidade: 'ler', cena: 'comovido ao ouvir a dedicatória lida em voz alta',
    nivel: {
      A0: { fala: 'Für Anna. Von Karl. Im Mai 1952.', glosa: 'Para Anna. De Karl. Em maio de 1952.', ensina: ['de.A1.datas'], pergunta: 'Quem escreveu?',
        opcoes: ['Karl, para a Anna', 'Anna, para o Karl', 'O Herr Brandt, em maio'], certa: 0,
        porque: ['Isso: "Von Karl" = de Karl; "Für Anna" = para Anna.', '"Für" marca quem recebe: a dedicatória é para a Anna.', 'Quem assina é Karl ("Von Karl").'] },
      B1: { fala: 'Für meine liebe Anna, zum Abschied – Freiburg, im Mai 1952. Dein Karl', glosa: 'Para minha querida Anna, na despedida. Freiburg, maio de 1952. Seu Karl', ensina: ['de.A1.datas'], pergunta: 'Quem escreveu para quem, e quando?',
        opcoes: ['Karl para Anna, numa despedida em maio de 1952', 'Anna para Karl, num aniversário em maio de 1952', 'Karl para Anna, num encontro em maio de 1925'], certa: 0,
        porque: ['Isso: "Dein Karl" assina; "zum Abschied" = na despedida.', '"Für meine liebe Anna" mostra que é para a Anna, e "zum Abschied" é despedida.', 'O ano é 1952, e "zum Abschied" é despedida, não encontro.'] },
    },
  },
  {
    id: 'aviso', lingua: 'de', modalidade: 'ler',
    nivel: {
      A0: { fala: 'Geschlossen. Die Karte ist in der Kiste an der Tür.', glosa: 'Fechado. O mapa está na caixa junto à porta.', ensina: ['de.A1.onde'], pergunta: 'Onde está a peça?',
        opcoes: ['Na caixa junto à porta', 'Dentro da loja fechada', 'Com a Frau Yilmaz'], certa: 0,
        porque: ['Isso: "in der Kiste an der Tür".', 'A loja está fechada ("Geschlossen"), mas a peça ficou do lado de fora, na caixa.', 'O aviso não fala dela; diz onde está o mapa: "in der Kiste".'] },
      B1: { fala: 'Bin gleich zurück! Das Kartenstück für Frau Yilmaz liegt in der Kiste neben der Tür. – K. Brandt', glosa: 'Volto já! O pedaço de mapa da Frau Yilmaz está na caixa ao lado da porta. K. Brandt', ensina: ['de.A2.recado', 'de.A1.onde'], pergunta: 'Onde ele deixou a peça?',
        opcoes: ['Na caixa ao lado da porta', 'No balcão, dentro da loja', 'Com a vizinha de banca da Frau Yilmaz'], certa: 0,
        porque: ['Isso: "liegt in der Kiste neben der Tür".', 'Ele saiu ("Bin gleich zurück") e deixou a peça do lado de fora, na caixa.', '"für Frau Yilmaz" diz para quem é a peça, não com quem está.'] },
    },
  },
  {
    id: 'bilhete', lingua: 'fr', modalidade: 'ler',
    nivel: {
      A0: { fala: 'Boulangerie Laurent, place Saint-Claire. Merci ! Claire', glosa: 'Padaria Laurent, praça Saint-Claire. Obrigada! Claire', ensina: ['fr.A0.lugares', 'fr.A0.saudar'], pergunta: 'Para onde você precisa ir?',
        opcoes: ['Padaria Laurent, na praça Saint-Claire', 'Feira da praça Saint-Claire', 'Café Laurent, em Freiburg'], certa: 0,
        porque: ['Isso: "boulangerie" = padaria; "place" = praça.', '"place" é a praça, mas o lugar é a "boulangerie", a padaria.', '"boulangerie" é padaria, e a praça Saint-Claire fica na França.'] },
      B1: { fala: 'Chère Ayşe, le dernier morceau de la carte t’attend à la boulangerie Laurent, place Saint-Claire. Envoie-moi quelqu’un de confiance – et des fraises, si possible ! Bises, Claire', glosa: 'Querida Ayşe, o último pedaço do mapa te espera na padaria Laurent, praça Saint-Claire. Mande alguém de confiança, e morangos, se possível! Beijos, Claire', ensina: ['fr.A2.bilhete', 'fr.A0.lugares'], pergunta: 'Onde está o último pedaço, e o que a Claire gostaria de receber?',
        opcoes: ['Na padaria Laurent; ela gostaria de morangos', 'Na padaria Laurent; ela quer que a Ayşe vá pessoalmente', 'Na feira da praça; ela gostaria de morangos'], certa: 0,
        porque: ['Isso: "t’attend à la boulangerie Laurent" e "des fraises, si possible".', 'Ela pede "quelqu’un de confiance", alguém de confiança, não a própria Ayşe.', 'O lugar é "la boulangerie", a padaria; "place Saint-Claire" é só o endereço.'] },
    },
  },
  {
    id: 'laurent', npc: 'mme-laurent', lingua: 'fr', modalidade: 'falar', cena: 'padeira calorosa, atarefada no balcão',
    nivel: {
      A0: { fala: 'Bonjour ! Vous désirez ?', glosa: 'Bom dia! O que deseja?', ensina: ['fr.A0.saudar', 'fr.A0.origem'], pergunta: 'O que você diz?',
        opcoes: ['Bonjour madame ! Je viens de Freiburg, pour la carte.', 'Salut ! La carte, vite !', 'Bonjour ! Une baguette, s’il vous plaît.'], certa: 0,
        opcoesGlosa: ['Bom dia, senhora! Venho de Freiburg, por causa do mapa.', 'Oi! O mapa, rápido!', 'Bom dia! Uma baguete, por favor.'],
        porque: ['Isso: cumprimenta, diz de onde vem e por quê.', '"Salut" é para amigos, e "vite" (rápido) soa grosseiro numa loja.', 'Educado, mas você veio pelo mapa, não por pão.'] },
      B1: { fala: 'Bonjour ! Qu’est-ce que je vous sers ?', glosa: 'Bom dia! O que vai ser?', ensina: ['fr.A2.servir', 'fr.A0.origem'], pergunta: 'Como você se apresenta e explica o pedido?',
        opcoes: ['Bonjour madame, je viens de Freiburg de la part d’Ayşe, pour le morceau de carte.', 'Je voudrais une baguette et deux croissants, s’il vous plaît.', 'Bonjour, je viens chercher Ayşe, elle est ici ?'], certa: 0,
        opcoesGlosa: ['Bom dia, senhora. Venho de Freiburg da parte da Ayşe, pelo pedaço do mapa.', 'Eu queria uma baguete e dois croissants, por favor.', 'Bom dia, vim buscar a Ayşe, ela está aqui?'],
        porque: ['Isso: "de la part d’Ayşe" explica quem mandou você e por quê.', 'Resposta perfeita para uma padaria, mas você veio pelo mapa.', 'A Ayşe ficou em Freiburg; você veio "de la part de" (da parte dela), não buscá-la.'] },
    },
  },
  {
    id: 'theo', npc: 'theo-laurent', lingua: 'fr', modalidade: 'ouvir', cena: 'jovem, simpático, falando rápido entre um café e outro',
    nivel: {
      A0: { fala: 'Maman est au marché. Voilà la carte !', glosa: 'A mamãe está na feira. Aqui está o mapa!', ensina: ['fr.A1.onde', 'fr.A0.lugares'], pergunta: 'O que o Théo diz?',
        opcoes: ['A mãe está na feira, e ele entrega o mapa', 'A mãe está na padaria, esperando você', 'O mapa está na feira, com a mãe'], certa: 0,
        porque: ['Isso: "est au marché" e "Voilà la carte".', '"au marché" é na feira, não na padaria.', '"Voilà la carte" = aqui está o mapa: está com o Théo.'] },
      B1: { fala: 'Ma mère est au marché jusqu’à midi, mais elle m’a laissé le morceau de carte pour vous. Le voilà !', glosa: 'Minha mãe está na feira até o meio-dia, mas deixou comigo o pedaço do mapa para você. Aqui está!', ensina: ['fr.B1.tempo', 'fr.A1.onde'], pergunta: 'Onde está a Madame Laurent e o que ela deixou?',
        opcoes: ['Na feira até o meio-dia; deixou o pedaço com o Théo para você', 'Na feira desde o meio-dia; levou o pedaço junto', 'Na padaria até o meio-dia; o pedaço está com ela'], certa: 0,
        porque: ['Isso: "jusqu’à midi" e "elle m’a laissé … pour vous".', '"jusqu’à" é até, não desde; e "m’a laissé" = deixou comigo.', '"au marché" é na feira, e o pedaço ficou com o Théo.'] },
    },
  },
  {
    id: 'receita', npc: 'mme-laurent', lingua: 'fr', modalidade: 'ler', cena: 'nostálgica, procurando os óculos',
    nivel: {
      A0: { fala: 'Farine : 500 g. Œufs : 3. Lait : 20 cl.', glosa: 'Farinha: 500 g. Ovos: 3. Leite: 20 cl.', ensina: ['fr.A1.receita'], pergunta: 'Quantos ovos?',
        opcoes: ['3', '2', '20'], certa: 0,
        porque: ['Isso: "Œufs : 3".', 'Leia de novo a linha "Œufs".', '20 é o leite ("Lait : 20 cl"), não os ovos.'] },
      B1: { fala: 'Pâte à kouglof : 500 g de farine, 3 œufs, 20 cl de lait tiède. Laisser lever deux heures près du four.', glosa: 'Massa de kouglof: 500 g de farinha, 3 ovos, 20 cl de leite morno. Deixar crescer duas horas perto do forno.', ensina: ['fr.B1.processo', 'fr.A1.receita'], pergunta: 'Quanto tempo a massa descansa, e onde?',
        opcoes: ['Duas horas, perto do forno', 'Duas horas, dentro do forno', 'Vinte minutos, perto do forno'], certa: 0,
        porque: ['Isso: "deux heures près du four".', '"près du four" é perto do forno, não dentro ("dans le four").', '20 é o leite (20 cl); o tempo é "deux heures".'] },
    },
  },
]

export const lineFor = (edgeId: string): PilotLine | undefined => PILOT_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

// Faixa de partida pelo perfil da língua do desafio: até A1 começa no A0; do A2 para cima, B1.
export const levelForCefr = (cefr: string | undefined): PilotLevel => (bandIx(cefr) <= 1 ? 'A0' : 'B1')

// O jogo cresce: quem domina as unidades da versão A0 de uma fala passa a ouvir a versão B1 dela,
// mesmo com o perfil ainda em A0/A1 (as unidades vêm do log, por língua).
export function levelFor(line: PilotLine, cefr: string | undefined, states: Map<string, UnitState>): PilotLevel {
  const base = levelForCefr(cefr)
  if (base === 'B1') return 'B1'
  return line.nivel.A0.ensina.every(id => states.get(id) === 'dominada') ? 'B1' : 'A0'
}

export const unitsOf = (v: LineVariant) => v.ensina.map(unitById).filter(Boolean)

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
