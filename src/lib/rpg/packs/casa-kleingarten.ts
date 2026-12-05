// Frente "casa, imóveis e patrimônio" (DC-12): o primeiro imóvel do jogador, um Kleingarten com Laube.
// Coisa muito de Freiburg (e da Alemanha): jardins arrendados em associação, com regras (um terço para
// horta, não pode morar na casinha, horas de trabalho comunitário). Você não compra o terreno: paga a
// "Ablöse" ao antigo arrendatário pela casinha, pelas plantas e pelas ferramentas.
// Várias saídas, nenhuma prende:
// - pagar os 25 € pedidos;
// - achar a viga podre da Laube (Investigação 1) e apontar o defeito para baixar para 15 €;
// - pechinchar (Barganha 1) e pagar 20 €;
// - sem dinheiro: oferecer trabalho, esvaziar a Laube com o Herr Schwörer e ficar com o jardim.
// Depois da chave, o jardim vira ciclo de jogo na aba Casa (imoveis.ts): plantar, colher, vender na banca.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { Npc, StoryPack } from '../stories'
import { ERNTE_ITEMS, GARTEN_SCHLUESSEL } from '../imoveis'

export const GARTEN_ID = 'casa-kleingarten'

export const GARTEN_NPCS: Record<string, Npc> = {
  'casa-frau-gsell': { nome: 'Frau Gsell', papel: 'presidente da associação de jardins do Dietenbach', lingua: 'de' },
  'casa-herr-schwoerer': { nome: 'Herr Schwörer', papel: 'jardineiro aposentado que está entregando o jardim', lingua: 'de' },
}

export const GARTEN_ITEMS: ItemDef[] = [
  { id: GARTEN_SCHLUESSEL, kind: 'documento', nome: 'Schlüssel: Parzelle 14, Kleingartenanlage am Dietenbach', glosa: 'chave do jardim 14 no Dietenbach', origem: 'casa-herr-schwoerer', usos: ['casa'], raridade: 'incomum', protegido: true, unico: true },
  { id: 'casa-garten-schere', kind: 'lembranca', nome: 'Alte Rosenschere von Herrn Schwörer', glosa: 'tesoura de poda antiga do Herr Schwörer', origem: 'casa-herr-schwoerer', usos: [], raridade: 'incomum', unico: true },
  ...ERNTE_ITEMS,
]

export const GARTEN_FATOS: Record<string, string> = {
  'casa-garten-aushang': 'ler o aviso no quadro da associação', 'casa-garten-gesehen': 'ver o jardim com o Herr Schwörer',
  'casa-garten-morsch': 'achar o defeito da casinha',
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const R = 'de-altstadt'
const CHAVE = { [GARTEN_SCHLUESSEL]: 1 }
const COMPRA = { ...CHAVE, 'casa-garten-schere': 1 }

export function gartenQuest(): QuestDef {
  return {
    id: GARTEN_ID, version: 1, titulo: 'Um jardim no Dietenbach', casa: R, inicio: 'aushang', fins: ['fim-kauf', 'fim-arbeit'],
    nos: [
      {
        id: 'aushang', regiao: R, lugar: 'quadro de avisos da Kleingartenanlage am Dietenbach',
        objetivo: 'Um jardim com casinha está livre. Leia o aviso da associação.',
        ajuda: H('O aviso diz qual jardim, quanto custa e com quem falar.', 'O quadro fica no portão da associação.', 'Procure o número do jardim, o valor da "Ablöse" e o nome da presidente.', '"Parzelle" = lote; "Ablöse" = o que se paga ao antigo arrendatário.', 'Leia com glosas.'),
        saidas: comAjuda({ id: 'garten-aushang', acao: 'ler' as const, texto: 'Ler o aviso', para: 'vorstand', marca: ['casa-garten-aushang'], desafio: desafio('ler', 'achar o jardim, o preço e com quem falar') }, 'Ler o aviso, com glosas'),
      },
      {
        id: 'vorstand', regiao: R, lugar: 'sede da associação', checkpoint: true,
        objetivo: 'A Frau Gsell, presidente da associação, explica as regras antes de mostrar o jardim.',
        ajuda: H('Ela só entrega jardim a quem entende as regras.', 'Ela está na sede, com uma pasta de regulamento.', 'São três regras: o que plantar, onde dormir, quantas horas ajudar.', '"Drittel" = um terço; "übernachten" = passar a noite.', 'Ouça com legenda.'),
        saidas: [
          ...comAjuda({ id: 'gsell-regeln', acao: 'ouvir' as const, texto: 'Ouvir as regras da Frau Gsell', npc: 'casa-frau-gsell', para: 'parzelle', desafio: desafio('ouvir', 'entender as regras do jardim') }, 'Ouvir a Frau Gsell, com legenda'),
          ...comAjuda({ id: 'gartenordnung-lesen', acao: 'ler' as const, texto: 'A sede está fechada: ler o regulamento pendurado na porta', para: 'parzelle', desafio: desafio('ler', 'entender as regras do jardim') }, 'Ler o regulamento, com glosas'),
        ],
      },
      {
        id: 'parzelle', regiao: R, lugar: 'jardim 14, com a casinha de madeira',
        objetivo: 'O Herr Schwörer cuidou deste jardim por trinta anos. Ele mostra tudo e diz o que está incluído.',
        ajuda: H('Preste atenção no que vem junto e no estado da casinha.', 'Ele está na porta da Laube.', 'Ferramentas, árvore, telhado: o que ele diz de cada um?', '"dicht" = vedado, sem goteira; "inklusive" = incluído.', 'Ouça com legenda.'),
        saidas: [
          ...comAjuda({ id: 'schwoerer-fuehrung', acao: 'ouvir' as const, texto: 'Ouvir o Herr Schwörer mostrar o jardim', npc: 'casa-herr-schwoerer', para: 'abloese', marca: ['casa-garten-gesehen'], treina: ['avaliacao'], desafio: desafio('ouvir', 'entender o que está incluído') }, 'Ouvir o Herr Schwörer, com legenda'),
          ...comAjuda({ id: 'inventar-lesen', acao: 'ler' as const, texto: 'Ele não veio: ler a lista que ele deixou presa na porta', para: 'abloese', marca: ['casa-garten-gesehen'], desafio: desafio('ler', 'entender o que está incluído') }, 'Ler a lista, com glosas'),
          { id: 'laube-pruefen', acao: 'examinar', texto: 'Olhar a casinha por dentro e bater nas vigas (Investigação 1)', skill: { id: 'investigacao', nivel: 1 }, para: 'abloese', marca: ['casa-garten-gesehen', 'casa-garten-morsch'], treina: ['investigacao'] },
        ],
      },
      {
        id: 'abloese', regiao: R, lugar: 'banco na frente da Laube',
        objetivo: 'Hora de acertar a Ablöse com o Herr Schwörer: 25 € pela casinha, plantas e ferramentas.',
        ajuda: H('Dá para pagar, negociar, ou oferecer trabalho no lugar do dinheiro.', 'Ele está sentado no banco, com a chave na mão.', 'Se você viu um defeito, ele é argumento; sem dinheiro, ofereça ajuda.', '"morsch" = podre; "helfen" = ajudar; "räumen" = esvaziar.', 'Ofereça ajuda com frase-modelo.'),
        saidas: [
          { id: 'abloese-zahlen', acao: 'comprar', texto: 'Pagar os 25 € da Ablöse', para: 'fim-kauf', op: 'casa-garten-kauf', tomar: { euro: 25 }, dar: COMPRA },
          ...comAjuda({ id: 'abloese-morsch', acao: 'perguntar' as const, texto: 'Mostrar a viga podre e propor 15 €', flags: ['casa-garten-morsch'], para: 'fim-kauf', op: 'casa-garten-kauf', tomar: { euro: 15 }, dar: COMPRA, treina: ['barganha'], desafio: desafio('falar', 'apontar o defeito com educação e propor um preço') }, 'Mostrar a viga podre, com frase-modelo'),
          { id: 'abloese-handeln', acao: 'perguntar', texto: 'Pechinchar com jeito: 20 € e você cuida das roseiras dele (Barganha 1)', skill: { id: 'barganha', nivel: 1 }, para: 'fim-kauf', op: 'casa-garten-kauf', tomar: { euro: 20 }, dar: COMPRA, treina: ['barganha'] },
          ...comAjuda({ id: 'abloese-arbeit', acao: 'perguntar' as const, texto: 'Oferecer trabalho no lugar do dinheiro', para: 'arbeit', desafio: desafio('falar', 'oferecer ajuda em troca da Ablöse') }, 'Oferecer trabalho, com frase-modelo'),
        ],
      },
      {
        id: 'arbeit', regiao: R, lugar: 'dentro da Laube, entre caixas e vasos',
        objetivo: 'Combinado: você ajuda a esvaziar a casinha e o jardim fica com você. Siga as instruções dele.',
        ajuda: H('Ele diz o que vai para onde.', 'As caixas estão na Laube; o carro dele está no portão.', 'Uma coisa vai para o carro, outra fica, outra vai para o lixo verde.', '"bleibt" = fica; "Kompost" = composteira.', 'Ouça com legenda.'),
        saidas: [
          ...comAjuda({ id: 'laube-raeumen', acao: 'trabalhar' as const, texto: 'Esvaziar a Laube com o Herr Schwörer', npc: 'casa-herr-schwoerer', para: 'fim-arbeit', op: 'casa-garten-arbeit', dar: CHAVE, treina: ['fabricacao'], desafio: desafio('ouvir', 'entender o que vai para onde') }, 'Esvaziar a Laube, com legenda'),
          ...comAjuda({ id: 'raeum-zettel', acao: 'trabalhar' as const, texto: 'Ele teve de sair: esvaziar sozinho, pelo bilhete que ele deixou', para: 'fim-arbeit', op: 'casa-garten-arbeit', dar: CHAVE, treina: ['fabricacao'], desafio: desafio('ler', 'entender o que vai para onde') }, 'Esvaziar pelo bilhete, com glosas'),
        ],
      },
      { id: 'fim-kauf', regiao: R, lugar: 'jardim 14', objetivo: 'O jardim é seu, com a tesoura de poda antiga do Herr Schwörer. Plante na aba Casa.', saidas: [] },
      { id: 'fim-arbeit', regiao: R, lugar: 'jardim 14', objetivo: 'O jardim é seu, pelo trabalho. Plante na aba Casa.', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const GARTEN_LINES: PilotLine[] = [
  {
    id: 'garten-aushang', lingua: 'de', modalidade: 'ler', cena: 'aviso plastificado no quadro do portão, com foto da casinha',
    nivel: {
      A0: V({ fala: 'Garten frei! Parzelle 14, mit Laube. Ablöse: 25 Euro. Bitte bei Frau Gsell melden.', glosa: 'Jardim livre! Lote 14, com casinha. Valor de repasse: 25 euros. Por favor, procurar a Frau Gsell.', ensina: ['de.A1.garten', 'de.A0.preco'], pergunta: 'O que diz o aviso?',
        opcoes: ['Jardim 14, com casinha, 25 €; falar com a Frau Gsell', 'Jardim 14, sem casinha, 25 €; falar com a Frau Gsell', 'Jardim 25, com casinha, 14 €; falar com o Herr Gsell'], certa: 0,
        porque: ['Isso: "Parzelle 14, mit Laube", "25 Euro", "bei Frau Gsell".', '"mit Laube" = com casinha.', 'O lote é o 14 e a Ablöse é 25 Euro; e é Frau (senhora) Gsell.'] }),
      B1: V({ fala: 'Parzelle 14 wird zum Frühjahr frei: Laube aus Holz, Obstbaum, Werkzeug inklusive. Ablöse nach Schätzung 25 €. Interessenten melden sich bitte bei der Vorsitzenden, Frau Gsell. Die Gartenordnung ist einzuhalten.', glosa: 'O lote 14 fica livre na primavera: casinha de madeira, árvore frutífera, ferramentas incluídas. Repasse por avaliação: 25 €. Interessados, por favor, procurar a presidente, Frau Gsell. É preciso seguir o regulamento do jardim.', ensina: ['de.B1.kleingarten', 'de.A1.garten'], pergunta: 'O que está incluído e o que é exigido?',
        opcoes: ['Casinha, árvore e ferramentas; seguir o regulamento', 'Casinha e ferramentas; morar no jardim', 'Só o terreno; pagar ao município'], certa: 0,
        porque: ['Isso: "Laube, Obstbaum, Werkzeug inklusive" e "Die Gartenordnung ist einzuhalten".', 'O aviso não fala em morar; o regulamento até proíbe.', 'A Ablöse vai para o antigo arrendatário, e há casinha, árvore e ferramentas.'] }),
    },
  },
  {
    id: 'gsell-regeln', npc: 'casa-frau-gsell', lingua: 'de', modalidade: 'ouvir', cena: 'simpática e firme, abrindo a pasta do regulamento',
    nivel: {
      A0: V({ fala: 'Willkommen! Im Garten pflanzen Sie auch Gemüse. In der Laube schlafen Sie nicht. Und Sie helfen im Verein, zehn Stunden im Jahr.', glosa: 'Bem-vindo! No jardim você planta também verdura. Na casinha você não dorme. E você ajuda na associação, dez horas por ano.', ensina: ['de.A1.garten'], pergunta: 'Quais são as regras?',
        opcoes: ['Plantar verdura, não dormir na casinha, ajudar 10 horas por ano', 'Plantar só flores, dormir na casinha, ajudar 10 horas por ano', 'Plantar verdura, dormir na casinha, ajudar 10 horas por mês'], certa: 0,
        porque: ['Isso: "Gemüse", "schlafen Sie nicht", "zehn Stunden im Jahr".', '"Gemüse" = verdura; "schlafen Sie nicht" = não durma.', '"im Jahr" = por ano, e dormir na casinha não pode.'] }),
      B1: V({ fala: 'Drei Dinge, bevor ich Ihnen die Parzelle zeige: Mindestens ein Drittel der Fläche ist für Obst und Gemüse. In der Laube übernachten ist nicht erlaubt. Und jedes Mitglied leistet zehn Stunden Gemeinschaftsarbeit im Jahr – oder zahlt dafür.', glosa: 'Três coisas antes de eu mostrar o lote: pelo menos um terço da área é para frutas e verduras. Não é permitido passar a noite na casinha. E cada membro faz dez horas de trabalho comunitário por ano, ou paga por elas.', ensina: ['de.B1.kleingarten'], pergunta: 'O que você precisa cumprir?',
        opcoes: ['Um terço de horta, não pernoitar, dez horas de trabalho comunitário', 'Metade de horta, pernoitar só no verão, dez horas de trabalho', 'Um terço de flores, não pernoitar, pagar dez euros por ano'], certa: 0,
        porque: ['Isso: "ein Drittel … Obst und Gemüse", "übernachten ist nicht erlaubt", "zehn Stunden Gemeinschaftsarbeit".', '"ein Drittel" = um terço, e pernoitar não é permitido nunca.', 'O terço é de frutas e verduras ("Obst und Gemüse"), e são horas de trabalho, pagas só se você faltar.'] }),
    },
  },
  {
    id: 'schwoerer-fuehrung', npc: 'casa-herr-schwoerer', lingua: 'de', modalidade: 'ouvir', cena: 'orgulhoso e um pouco triste, a mão no tronco da macieira',
    nivel: {
      A0: V({ fala: 'Das ist mein Garten. Der Apfelbaum ist alt, aber gut. Das Werkzeug bleibt hier. Das Dach von der Laube ist nicht mehr ganz dicht.', glosa: 'Este é o meu jardim. A macieira é velha, mas boa. As ferramentas ficam aqui. O telhado da casinha já não está bem vedado.', ensina: ['de.A1.garten'], pergunta: 'O que ele conta?',
        opcoes: ['As ferramentas ficam, e o telhado da casinha tem goteira', 'As ferramentas vão com ele, e o telhado está ótimo', 'A macieira é nova, e as ferramentas ficam'], certa: 0,
        porque: ['Isso: "Das Werkzeug bleibt hier" e "nicht mehr ganz dicht".', '"bleibt hier" = fica aqui; "nicht dicht" = com goteira.', '"alt" = velha, não nova.'] }),
      B1: V({ fala: 'Dreißig Jahre habe ich hier gegärtnert. Der Apfelbaum trägt jedes zweite Jahr, das Werkzeug lasse ich Ihnen da. Ehrlich gesagt: Das Dach der Laube müsste man mal neu machen, aber sonst ist alles in Schuss.', glosa: 'Trinta anos eu cuidei deste jardim. A macieira dá frutos ano sim, ano não; as ferramentas eu deixo para você. Sinceramente: o telhado da casinha precisaria ser refeito, mas fora isso está tudo em ordem.', ensina: ['de.B1.kleingarten', 'de.A1.garten'], pergunta: 'O que está incluído e o que precisa de reparo?',
        opcoes: ['Ferramentas incluídas; o telhado precisa ser refeito', 'Ferramentas incluídas; a macieira precisa ser cortada', 'Nada incluído; o telhado está novo'], certa: 0,
        porque: ['Isso: "das Werkzeug lasse ich Ihnen da" e "Das Dach … müsste man mal neu machen".', 'A macieira só dá fruto ano sim, ano não ("jedes zweite Jahr"); ninguém fala em cortar.', 'Ele deixa as ferramentas, e o telhado precisa de reparo.'] }),
    },
  },
  {
    id: 'abloese-morsch', lingua: 'de', modalidade: 'falar', cena: 'você, com a lanterna do celular apontada para a viga',
    nivel: {
      A0: V({ fala: 'Herr Schwörer: „Also, 25 Euro für alles. Einverstanden?“', glosa: 'Herr Schwörer: "Então, 25 euros por tudo. Combinado?"', ensina: ['de.A1.garten', 'de.A0.preco'], pergunta: 'Mostre a viga podre e proponha 15 euros.',
        opcoes: ['Hier, der Balken in der Laube ist morsch. Ich biete fünfzehn Euro.', 'Hier, der Balken in der Laube ist schön. Ich biete fünfzehn Euro.', 'Hier, der Balken in der Laube ist morsch. Ich biete fünfzig Euro.'], certa: 0,
        porque: ['Isso: "morsch" = podre, e "fünfzehn" = quinze.', '"schön" = bonito: aí não há motivo para baixar.', '"fünfzig" = cinquenta, mais do que ele pediu.'],
        opcoesGlosa: ['Olha, a viga da casinha está podre. Eu ofereço quinze euros.', 'Olha, a viga da casinha está bonita. Eu ofereço quinze euros.', 'Olha, a viga da casinha está podre. Eu ofereço cinquenta euros.'] }),
      B1: V({ fala: 'Herr Schwörer: „Fünfundzwanzig Euro für Laube, Obstbaum und Werkzeug – das ist ein fairer Preis, finde ich. Was meinen Sie?“', glosa: 'Herr Schwörer: "Vinte e cinco euros pela casinha, a árvore e as ferramentas: é um preço justo, acho eu. O que acha?"', ensina: ['de.B1.kleingarten'], pergunta: 'Aponte o defeito sem ofender quem cuidou do jardim por trinta anos e proponha 15 € por causa do conserto.',
        opcoes: ['Der Garten ist wunderbar gepflegt, aber der Dachbalken ist leider morsch. Wegen der Reparatur würde ich Ihnen 15 € als Ablöse anbieten.', 'Die Laube ist eine Ruine und der Balken ist morsch. Mehr als 15 € als Ablöse zahle ich nicht.', 'Der Garten ist wunderbar gepflegt, und der Dachbalken ist morsch. Deshalb würde ich Ihnen 35 € als Ablöse anbieten.'], certa: 0,
        porque: ['Isso: elogia o cuidado ("wunderbar gepflegt"), mostra o defeito ("morsch") e liga o preço ao conserto ("wegen der Reparatur").', 'Verdade dita com grosseria ("eine Ruine"): ele cuidou trinta anos e vai se fechar.', '35 € é mais do que os 25 € pedidos: o defeito deveria baixar o preço.'],
        opcoesGlosa: ['O jardim está maravilhosamente cuidado, mas a viga do telhado infelizmente está podre. Por causa do conserto, eu lhe ofereceria 15 € de repasse.', 'A casinha é uma ruína e a viga está podre. Mais de 15 € de repasse eu não pago.', 'O jardim está maravilhosamente cuidado, e a viga do telhado está podre. Por isso eu lhe ofereceria 35 € de repasse.'] }),
    },
  },
  {
    id: 'abloese-arbeit', lingua: 'de', modalidade: 'falar', cena: 'você, sem dinheiro no bolso, mas com tempo',
    nivel: {
      A0: V({ fala: 'Herr Schwörer: „Die Ablöse ist 25 Euro. Haben Sie das Geld?“', glosa: 'Herr Schwörer: "O repasse é 25 euros. Você tem o dinheiro?"', ensina: ['de.A1.garten', 'de.A0.preco'], pergunta: 'Diga que não tem o dinheiro e ofereça ajuda com a casinha.',
        opcoes: ['Ich habe das Geld nicht. Aber ich helfe Ihnen, die Laube zu räumen.', 'Ich habe das Geld. Ich helfe Ihnen, die Laube zu räumen.', 'Ich habe das Geld nicht. Bitte räumen Sie die Laube.'], certa: 0,
        porque: ['Isso: "Ich habe das Geld nicht" e "ich helfe Ihnen" = eu ajudo o senhor.', '"Ich habe das Geld" = eu tenho o dinheiro: não é o caso.', 'Aí você manda ele esvaziar ("Bitte räumen Sie"), em vez de oferecer ajuda.'],
        opcoesGlosa: ['Não tenho o dinheiro. Mas eu ajudo o senhor a esvaziar a casinha.', 'Tenho o dinheiro. Ajudo o senhor a esvaziar a casinha.', 'Não tenho o dinheiro. Por favor, esvazie a casinha.'] }),
      B1: V({ fala: 'Herr Schwörer: „Ich muss die Laube bis Samstag räumen, und meine Stunden Gemeinschaftsarbeit habe ich dieses Jahr auch nicht geschafft. Also: 25 Euro?“', glosa: 'Herr Schwörer: "Tenho que esvaziar a casinha até sábado, e as minhas horas de trabalho comunitário deste ano eu também não cumpri. Então: 25 euros?"', ensina: ['de.B1.kleingarten'], pergunta: 'Proponha trocar o repasse pela sua ajuda na mudança e pelas horas comunitárias dele.',
        opcoes: ['Statt der Ablöse könnte ich Ihnen beim Räumen helfen und Ihre Stunden Gemeinschaftsarbeit für dieses Jahr übernehmen.', 'Statt der Ablöse könnten Sie mir beim Räumen helfen und meine Stunden Gemeinschaftsarbeit übernehmen.', 'Zusätzlich zur Ablöse könnte ich Ihnen beim Räumen helfen und Ihre Stunden Gemeinschaftsarbeit übernehmen.'], certa: 0,
        porque: ['Isso: "Statt der Ablöse" = em vez do repasse; "ich … übernehmen" = eu assumo.', 'Os papéis se inverteram: "könnten Sie mir … helfen" pede que ele ajude você.', '"Zusätzlich zur Ablöse" = além do repasse: você pagaria e ainda trabalharia.'],
        opcoesGlosa: ['Em vez do repasse, eu poderia ajudar o senhor a esvaziar e assumir as suas horas de trabalho comunitário deste ano.', 'Em vez do repasse, o senhor poderia me ajudar a esvaziar e assumir as minhas horas de trabalho comunitário.', 'Além do repasse, eu poderia ajudar o senhor a esvaziar e assumir as suas horas de trabalho comunitário.'] }),
    },
  },
  {
    id: 'laube-raeumen', npc: 'casa-herr-schwoerer', lingua: 'de', modalidade: 'ouvir', cena: 'apontando caixa por caixa, de luvas',
    nivel: {
      A0: V({ fala: 'Die Kisten kommen in mein Auto. Die Gießkanne bleibt hier. Die alten Blumentöpfe kommen auf den Kompost.', glosa: 'As caixas vão para o meu carro. O regador fica aqui. Os vasos velhos vão para a composteira.', ensina: ['de.A1.garten'], pergunta: 'O que fica no jardim?',
        opcoes: ['O regador', 'As caixas', 'Os vasos velhos'], certa: 0,
        porque: ['Isso: "Die Gießkanne bleibt hier".', 'As caixas ("Kisten") vão para o carro dele.', 'Os vasos velhos vão para a composteira ("Kompost").'] }),
      B1: V({ fala: 'Die Kisten mit den Einmachgläsern kommen ins Auto, die nehme ich mit. Die Gießkanne und die Leiter bleiben, die brauchen Sie fürs Dach. Und die kaputten Tontöpfe bitte nicht auf den Kompost, die kommen in den Bauschutt.', glosa: 'As caixas com os potes de conserva vão para o carro, essas eu levo. O regador e a escada ficam, você vai precisar delas para o telhado. E os vasos de barro quebrados, por favor, não na composteira: vão para o entulho.', ensina: ['de.B1.kleingarten', 'de.A1.garten'], pergunta: 'O que fica e por quê?',
        opcoes: ['O regador e a escada, porque você vai precisar para o telhado', 'Os potes de conserva, porque ele não tem espaço', 'Os vasos de barro, porque vão para a composteira'], certa: 0,
        porque: ['Isso: "Die Gießkanne und die Leiter bleiben, die brauchen Sie fürs Dach".', 'Os potes ("Einmachgläser") vão com ele: "die nehme ich mit".', 'Os vasos quebrados vão para o entulho ("Bauschutt"), justamente não para a composteira.'] }),
    },
  },
  {
    id: 'gartenordnung-lesen', lingua: 'de', modalidade: 'ler', cena: 'folha amarelada atrás de um plástico, na porta da sede',
    nivel: {
      A0: V({ fala: 'Regeln im Garten: Pflanzen Sie Obst und Gemüse. Nicht in der Laube schlafen. Zehn Stunden Hilfe im Jahr.', glosa: 'Regras do jardim: plante frutas e verduras. Não dormir na casinha. Dez horas de ajuda por ano.', ensina: ['de.A1.garten'], pergunta: 'O que o regulamento pede?',
        opcoes: ['Frutas e verduras, não dormir na casinha, dez horas de ajuda por ano', 'Só flores, não dormir na casinha, dez horas de ajuda por ano', 'Frutas e verduras, pode dormir na casinha, dez horas por semana'], certa: 0,
        porque: ['Isso: "Obst und Gemüse", "Nicht in der Laube schlafen", "Zehn Stunden … im Jahr".', '"Obst und Gemüse" = frutas e verduras, não flores.', '"Nicht … schlafen" = não dormir; e é "im Jahr", por ano.'] }),
      B1: V({ fala: 'Auszug aus der Gartenordnung: §3 Mindestens ein Drittel der Gartenfläche dient dem Anbau von Obst und Gemüse. §5 Das dauerhafte Wohnen oder Übernachten in der Laube ist untersagt. §8 Jedes Mitglied leistet jährlich zehn Stunden Gemeinschaftsarbeit; nicht geleistete Stunden werden berechnet.', glosa: 'Trecho do regulamento: §3 Pelo menos um terço da área serve ao cultivo de frutas e verduras. §5 É proibido morar ou pernoitar na casinha. §8 Cada membro faz por ano dez horas de trabalho comunitário; horas não feitas são cobradas.', ensina: ['de.B1.kleingarten'], pergunta: 'O que acontece se você não fizer as dez horas?',
        opcoes: ['As horas que faltarem são cobradas', 'Você perde o jardim na hora', 'Nada: são só recomendadas'], certa: 0,
        porque: ['Isso: "nicht geleistete Stunden werden berechnet" = horas não feitas são cobradas.', 'O texto não fala em perder o jardim por isso.', '"leistet jährlich" é obrigação, e o que falta é cobrado.'] }),
    },
  },
  {
    id: 'inventar-lesen', lingua: 'de', modalidade: 'ler', cena: 'bilhete escrito à mão, preso com tachinha na porta da casinha',
    nivel: {
      A0: V({ fala: 'Liebe Nachfolger! Das Werkzeug bleibt im Garten. Die Gießkanne auch. Achtung: Das Dach ist nicht dicht. Gruß, Schwörer', glosa: 'Queridos sucessores! As ferramentas ficam no jardim. O regador também. Atenção: o telhado tem goteira. Abraço, Schwörer', ensina: ['de.A1.garten'], pergunta: 'O que o bilhete avisa?',
        opcoes: ['Ferramentas e regador ficam; o telhado tem goteira', 'Ferramentas vão com ele; o telhado está bom', 'Só o regador fica; a porta está quebrada'], certa: 0,
        porque: ['Isso: "Das Werkzeug bleibt", "Die Gießkanne auch", "nicht dicht".', '"bleibt im Garten" = fica no jardim; "nicht dicht" = com goteira.', 'As ferramentas também ficam, e o aviso é do telhado ("Dach").'] }),
      B1: V({ fala: 'An die Nachfolger von Parzelle 14: Werkzeug, Gießkanne und Leiter bleiben da, die Ablöse deckt das ab. Der Apfelbaum trägt jedes zweite Jahr. Und ehrlich: Das Dach der Laube müsste neu gemacht werden. Melden Sie sich bei Frau Gsell. M. Schwörer', glosa: 'Aos sucessores do lote 14: ferramentas, regador e escada ficam, o repasse cobre isso. A macieira dá fruto ano sim, ano não. E sinceramente: o telhado da casinha precisaria ser refeito. Procurem a Frau Gsell. M. Schwörer', ensina: ['de.B1.kleingarten', 'de.A1.garten'], pergunta: 'O que a Ablöse cobre?',
        opcoes: ['Ferramentas, regador e escada', 'Ferramentas e um telhado novo', 'Só a macieira'], certa: 0,
        porque: ['Isso: "Werkzeug, Gießkanne und Leiter bleiben da, die Ablöse deckt das ab".', 'O telhado precisaria ser refeito ("müsste neu gemacht werden"): não vem novo.', 'A macieira é citada, mas o que a Ablöse cobre são as ferramentas, o regador e a escada.'] }),
    },
  },
  {
    id: 'raeum-zettel', lingua: 'de', modalidade: 'ler', cena: 'bilhete na mesa da casinha, com setas desenhadas',
    nivel: {
      A0: V({ fala: 'Die Kisten bitte ans Tor. Die Gießkanne bleibt in der Laube. Alte Blätter auf den Kompost. Danke!', glosa: 'As caixas, por favor, no portão. O regador fica na casinha. Folhas velhas na composteira. Obrigado!', ensina: ['de.A1.garten', 'de.A0.saudar'], pergunta: 'O que fica na casinha?',
        opcoes: ['O regador', 'As caixas', 'As folhas velhas'], certa: 0,
        porque: ['Isso: "Die Gießkanne bleibt in der Laube".', 'As caixas vão para o portão ("ans Tor").', 'As folhas vão para a composteira ("auf den Kompost").'] }),
      B1: V({ fala: 'Musste leider weg, mein Sohn holt die Sachen ab. Kisten mit Einmachgläsern bitte ans Tor stellen. Leiter und Gießkanne bleiben, die brauchen Sie fürs Dach. Kaputte Tontöpfe nicht auf den Kompost, sondern zum Bauschutt. Schlüssel liegt unter dem Blumentopf.', glosa: 'Infelizmente tive de sair, meu filho busca as coisas. Caixas com potes de conserva, por favor, no portão. Escada e regador ficam, você vai precisar para o telhado. Vasos de barro quebrados não na composteira, e sim no entulho. A chave está debaixo do vaso.', ensina: ['de.B1.kleingarten', 'de.A1.garten'], pergunta: 'Onde vão os vasos quebrados, e onde está a chave?',
        opcoes: ['No entulho; a chave está debaixo do vaso', 'Na composteira; a chave está com o filho', 'No portão; a chave está na porta'], certa: 0,
        porque: ['Isso: "nicht auf den Kompost, sondern zum Bauschutt" e "unter dem Blumentopf".', '"nicht auf den Kompost" = justamente não na composteira.', 'No portão ficam as caixas; a chave está "unter dem Blumentopf".'] }),
    },
  },
]

export const gartenLineFor = (edgeId: string): PilotLine | undefined => GARTEN_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

export const gartenPack: StoryPack = {
  id: 'casa-kleingarten', items: GARTEN_ITEMS, npcs: GARTEN_NPCS,
  diario: [{ id: GARTEN_ID, nome: 'Um jardim no Dietenbach' }],
  fatos: GARTEN_FATOS,
  story: id => id === GARTEN_ID ? { id, def: gartenQuest(), lineFor: gartenLineFor, fim: 'A chave do jardim está na sua Bolsa. Na aba Casa, leia os saquinhos de sementes, plante, volte outro dia para colher e leve a colheita para a banca.' } : null,
}
