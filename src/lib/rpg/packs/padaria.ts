// Profissão como universo (direção criativa §6): uma madrugada de aprendiz na padaria da Frau Hug.
// A profissão chega pelo que se faz nela: sovar a massa pela receita, trançar Brezeln, mergulhar na
// solução de soda com cuidado, abrir a loja às seis, atender o primeiro freguês e anotar por telefone a
// encomenda de Dambedei do jardim de infância para o dia de São Nicolau. No fim, a Frau Hug oferece o
// sábado como ajudante (com salário), a receita dela, ou só um obrigado.
// Cada passo tem mais de uma rota (ouvir ou ler, devagar ou com Fabricação, perguntar ou deixar a Frau Hug
// atender) e nenhuma exige skill, evento ou dinheiro. A Frau Hug e o Herr Gruber são os mesmos do mistério
// do pão (reaproveitados pelo id, elenco único).
// Fatos reais: "Weckle" é como se diz pãozinho em Baden; "Dambedei" é o boneco de massa doce de São
// Nicolau (6/12) no sul de Baden; Brezeln vão na solução de soda (Natronlauge), que pede luvas.
// Ficção: as pessoas, a padaria, a receita e o Kinderhaus.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { Fala, Npc, StoryPack } from '../stories'

export const PADARIA_ID = 'pad-madrugada'

// frau-hug e herr-gruber já estão no elenco (misterio-pao); só a voz do telefone é nova
export const PADARIA_NPCS: Record<string, Npc> = {
  'pad-ziegler': { nome: 'Frau Ziegler', papel: 'educadora do Kinderhaus Herdern', lingua: 'de' },
}

export const PADARIA_ITEMS: ItemDef[] = [
  { id: 'pad-brezel', kind: 'lembranca', nome: 'die erste eigene Brezel', glosa: 'a primeira Brezel que você trançou, torta e deliciosa', origem: 'frau-hug', usos: [], raridade: 'comum', unico: true },
  { id: 'pad-dambedei', kind: 'lembranca', nome: 'ein Dambedei', glosa: 'boneco de massa doce de São Nicolau, com olhos de passa', origem: 'frau-hug', usos: [], raridade: 'incomum', unico: true },
  { id: 'pad-rezept', kind: 'documento', nome: 'Frau Hugs Dambedei-Rezept', glosa: 'a receita da Frau Hug, escrita à mão num cartão sujo de farinha', origem: 'frau-hug', usos: [], raridade: 'raro', unico: true },
  { id: 'pad-schuerze', kind: 'documento', nome: 'die Schürze der Bäckerei Hug', glosa: 'o avental da padaria: você é ajudante aos sábados', origem: 'frau-hug', usos: [], raridade: 'raro', unico: true },
]

export const PADARIA_FATOS: Record<string, string> = {
  'pad-teig': 'preparar a massa pela receita', 'pad-brezel': 'trançar as Brezeln', 'pad-lauge': 'saber mexer na soda com segurança',
  'pad-bedient': 'atender o primeiro freguês', 'pad-bestellung': 'anotar a encomenda do Kinderhaus',
}

export const PADARIA_MEMORIA: Record<string, Record<string, Fala>> = {
  'frau-hug': {
    'pad-aushilfe': { de: 'Samstag um vier, nicht vergessen! Die Schürze hängt an Ihrem Haken.', pt: 'Sábado às quatro, não esquece! O avental está no seu gancho.' },
    'pad-rezept': { de: 'Und? Haben Sie den Dambedei zu Hause nachgebacken? Mehr Butter, das ist das Geheimnis.', pt: 'E aí? Você refez o Dambedei em casa? Mais manteiga, esse é o segredo.' },
    'pad-danke': { de: 'Schön, Sie zu sehen! Eine Brezel geht aufs Haus.', pt: 'Que bom te ver! Uma Brezel é por conta da casa.' },
  },
  'herr-gruber': {
    'pad-bedient': { de: 'Ah, der neue Lehrling! Diesmal stimmt das Wechselgeld hoffentlich wieder.', pt: 'Ah, o aprendiz novo! Desta vez o troco está certo de novo, espero.' },
  },
  'pad-ziegler': {
    'pad-bestellung': { de: 'Die Kinder haben die Dambedei geliebt! Einer hatte sogar drei Rosinenaugen.', pt: 'As crianças adoraram os Dambedei! Um tinha até três olhos de passa.' },
  },
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const feito = (f: string) => ({ marca: [f], sem: [f] })

export function padariaQuest(): QuestDef {
  return {
    id: PADARIA_ID, version: 1, titulo: 'Uma madrugada na padaria', casa: 'de-altstadt', inicio: 'backstube', fins: ['fim'],
    nos: [
      {
        id: 'backstube', regiao: 'de-altstadt', lugar: 'padaria Hug, 4 h da manhã', checkpoint: true,
        objetivo: 'Antes das seis: massa pronta, Brezeln trançadas e banhadas. A Frau Hug ensina.',
        ajuda: H('Três tarefas antes de abrir: massa, Brezeln e o banho de soda.', 'A Frau Hug explica tudo; a receita e o aviso da soda estão na parede.', 'Na receita, olhe os números e "Gramm"; no aviso, "Handschuhe".', '"kneten" = sovar; "Lauge" = solução de soda; "Handschuhe" = luvas.', 'Leia a receita, trance devagar e leia o aviso.'),
        saidas: [
          ...comAjuda({ id: 'hug-teig', acao: 'ouvir' as const, texto: 'Ouvir a Frau Hug ditar a massa', npc: 'frau-hug', para: 'backstube', ...feito('pad-teig'), treina: ['fabricacao'], desafio: desafio('ouvir', 'entender quantidades e a ordem') }, 'Ouvir a Frau Hug, com legenda'),
          ...comAjuda({ id: 'rezept-wand', acao: 'ler' as const, texto: 'Ler a receita pregada na parede', para: 'backstube', ...feito('pad-teig'), desafio: desafio('ler', 'ler quantidades de uma receita') }, 'Ler a receita com glosas'),
          { id: 'brezel-langsam', acao: 'trabalhar', texto: 'Trançar as Brezeln devagar, olhando a Frau Hug (a primeira sai torta)', flags: ['pad-teig'], para: 'backstube', ...feito('pad-brezel'), op: 'pad-brezel', dar: { 'pad-brezel': 1 }, treina: ['fabricacao'] },
          { id: 'brezel-schnell', acao: 'trabalhar', texto: 'Trançar de primeira, com o "nó" no ar (Fabricação 1)', flags: ['pad-teig'], skill: { id: 'fabricacao', nivel: 1 }, para: 'backstube', ...feito('pad-brezel'), op: 'pad-brezel', dar: { 'pad-brezel': 1 } },
          ...comAjuda({ id: 'lauge-warnung', acao: 'ler' as const, texto: 'Ler o aviso na bacia da soda', para: 'backstube', ...feito('pad-lauge'), desafio: desafio('ler', 'entender um aviso de segurança') }, 'Ler o aviso com glosas'),
          { id: 'lauge-zeigen', acao: 'perguntar', texto: 'Pedir que a Frau Hug mostre o banho uma vez', npc: 'frau-hug', para: 'backstube', ...feito('pad-lauge') },
          { id: 'lauge-allein', acao: 'examinar', texto: 'Olhar o desenho do aviso: luvas, óculos, mergulhar e tirar', para: 'backstube', ...feito('pad-lauge') },
          { id: 'zum-laden', acao: 'trabalhar', texto: 'Seis horas: abrir a loja', flags: ['pad-teig', 'pad-brezel', 'pad-lauge'], para: 'laden' },
        ],
      },
      {
        id: 'laden', regiao: 'de-altstadt', lugar: 'loja da padaria Hug, 6 h', checkpoint: true,
        objetivo: 'Atender o primeiro freguês. Se o telefone tocar, anotar a encomenda.',
        ajuda: H('O Herr Gruber chega sempre às seis. O telefone também vai tocar.', 'Ele pede no balcão; quem liga é o Kinderhaus.', 'No pedido, preste atenção em quantos e quanto custa; no telefone, quantos, o quê e quando.', '"Weckle" = pãozinho (em Baden); "abholen" = buscar.', 'Atenda com a frase-modelo; a Frau Hug também pode atender enquanto você embala.'),
        saidas: [
          ...comAjuda({ id: 'gruber-kauf', acao: 'trocar' as const, texto: 'Atender o Herr Gruber', npc: 'herr-gruber', para: 'laden', ...feito('pad-bedient'), lembra: { npc: 'herr-gruber', fato: 'pad-bedient' }, treina: ['barganha'], desafio: desafio('falar', 'atender: repetir o pedido e dizer o preço') }, 'Atender, com frase-modelo'),
          { id: 'hug-bedient', acao: 'trabalhar', texto: 'Embalar enquanto a Frau Hug atende', npc: 'frau-hug', para: 'laden', ...feito('pad-bedient') },
          { id: 'einpacken-allein', acao: 'trabalhar', texto: 'Apontar o preço na lousa e embalar sem dizer nada', para: 'laden', ...feito('pad-bedient') },
          ...comAjuda({ id: 'telefon-kita', acao: 'ouvir' as const, texto: 'Atender o telefone e anotar a encomenda', npc: 'pad-ziegler', para: 'laden', ...feito('pad-bestellung'), lembra: { npc: 'pad-ziegler', fato: 'pad-bestellung' }, desafio: desafio('ouvir', 'anotar quantos, o quê e quando') }, 'Atender o telefone, com legenda'),
          { id: 'laden-ende', acao: 'examinar', texto: 'Oito horas: a fila acabou', flags: ['pad-bedient'], para: 'ende' },
        ],
      },
      {
        id: 'ende', regiao: 'de-altstadt', lugar: 'balcão da padaria Hug', checkpoint: true,
        objetivo: 'A Frau Hug precisa de alguém aos sábados. Aceitar, levar a receita ou só agradecer?',
        ajuda: H('A madrugada deu certo.', 'Aceitar o sábado dá avental e salário; a receita fica com você; agradecer também está bem.', 'Ninguém cobra depois: dá para voltar outro dia.', '"Aushilfe" = ajudante; "samstags" = aos sábados.', 'Qualquer escolha termina a história.'),
        saidas: [
          { id: 'aushilfe', acao: 'pegar', texto: 'Aceitar o avental: ajudante aos sábados (12 € por esta madrugada)', npc: 'frau-hug', para: 'fim', op: 'pad-destino', dar: { 'pad-schuerze': 1, euro: 12 }, lembra: { npc: 'frau-hug', fato: 'pad-aushilfe' } },
          { id: 'rezept-nehmen', acao: 'pegar', texto: 'Pedir a receita do Dambedei e levar um para casa', npc: 'frau-hug', para: 'fim', op: 'pad-destino', dar: { 'pad-rezept': 1, 'pad-dambedei': 1 }, lembra: { npc: 'frau-hug', fato: 'pad-rezept' } },
          { id: 'danke-gehen', acao: 'examinar', texto: 'Agradecer e ir dormir', para: 'fim', op: 'pad-destino', lembra: { npc: 'frau-hug', fato: 'pad-danke' } },
          { id: 'zettel-hug', acao: 'anotar', texto: 'Deixar um bilhete de obrigado no balcão', para: 'fim', op: 'pad-destino' },
        ],
      },
      { id: 'fim', regiao: 'de-altstadt', lugar: 'padaria Hug', objetivo: 'Freiburg acordou com pão que você ajudou a fazer.', saidas: [] },
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const PADARIA_LINES: PilotLine[] = [
  {
    id: 'hug-teig', npc: 'frau-hug', lingua: 'de', modalidade: 'ouvir', cena: 'mãos na massa, rápida e bem-humorada, 4 h da manhã',
    nivel: {
      A0: V({ fala: 'Erst das Mehl, dann das Wasser. Zehn Gramm Salz. Und jetzt kneten!', glosa: 'Primeiro a farinha, depois a água. Dez gramas de sal. E agora sovar!', ensina: ['de.A1.receita', 'de.A1.instrucoes'], pergunta: 'Qual é a ordem, e quanto sal?',
        opcoes: ['Farinha, água, 10 g de sal, sovar', 'Água, farinha, 10 g de sal, sovar', 'Farinha, água, 100 g de sal, sovar'], certa: 0,
        porque: ['Isso: "Erst das Mehl, dann das Wasser" e "Zehn Gramm Salz".', '"Erst" vem antes: primeiro a farinha ("Mehl").', '"Zehn" = dez; cem seria "hundert".'] }),
      B1: V({ fala: 'Ein Kilo Mehl, gut sechshundert Milliliter kaltes Wasser, zwanzig Gramm Salz und ein halber Würfel Hefe. Die Hefe nie direkt aufs Salz, sonst geht der Teig nicht auf. Dann zehn Minuten kneten, bis er nicht mehr klebt.', glosa: 'Um quilo de farinha, uns bons seiscentos mililitros de água fria, vinte gramas de sal e meio tablete de fermento. O fermento nunca direto no sal, senão a massa não cresce. Depois sovar dez minutos, até não grudar mais.', ensina: ['de.A1.receita', 'de.A1.instrucoes'], pergunta: 'Qual é o cuidado com o fermento, e até quando sovar?',
        opcoes: ['Não pôr o fermento direto no sal; sovar até a massa não grudar', 'Não pôr o fermento direto na água; sovar até a massa não grudar', 'Não pôr o fermento direto no sal; sovar até a massa grudar'], certa: 0,
        porque: ['Isso: "nie direkt aufs Salz" e "bis er nicht mehr klebt".', 'O problema é o sal ("Salz"), não a água.', '"nicht mehr klebt" = não gruda mais.'] }),
    },
  },
  {
    id: 'rezept-wand', lingua: 'de', modalidade: 'ler', cena: 'cartão de receita amarelado, preso com fita na parede',
    nivel: {
      A0: V({ fala: 'Brezelteig: 1 kg Mehl · 600 ml Wasser · 20 g Salz · ½ Würfel Hefe · 10 Min. kneten', glosa: 'Massa de Brezel: 1 kg de farinha · 600 ml de água · 20 g de sal · ½ tablete de fermento · sovar 10 min', ensina: ['de.A1.receita', 'de.A1.peso'], pergunta: 'Quanta farinha e quanto sal?',
        opcoes: ['1 kg de farinha e 20 g de sal', '600 g de farinha e 20 g de sal', '1 kg de farinha e 10 g de sal'], certa: 0,
        porque: ['Isso: "1 kg Mehl" e "20 g Salz".', '600 é a água, em mililitros ("ml Wasser").', 'O sal é 20 g; 10 são os minutos de sovar.'] }),
      B1: V({ fala: 'Brezelteig (für ca. 20 Stück): 1 kg Weizenmehl Type 550, 600 ml kaltes Wasser, 20 g Salz, 21 g frische Hefe. Hefe im Wasser auflösen, nicht mit dem Salz in Berührung bringen. 10 Min. kneten, 30 Min. ruhen lassen.', glosa: 'Massa de Brezel (umas 20 unidades): 1 kg de farinha de trigo tipo 550, 600 ml de água fria, 20 g de sal, 21 g de fermento fresco. Dissolver o fermento na água, sem encostar no sal. Sovar 10 min, descansar 30 min.', ensina: ['de.A1.receita', 'de.A1.peso'], pergunta: 'O que fazer com o fermento, e quanto tempo a massa descansa?',
        opcoes: ['Dissolver na água, longe do sal; descansar 30 min', 'Dissolver no sal; descansar 30 min', 'Dissolver na água, longe do sal; descansar 10 min'], certa: 0,
        porque: ['Isso: "Hefe im Wasser auflösen" e "30 Min. ruhen lassen".', '"nicht mit dem Salz in Berührung bringen" = não deixar encostar no sal.', '10 min é sovar ("kneten"); descansar ("ruhen") é 30.'] }),
    },
  },
  {
    id: 'lauge-warnung', lingua: 'de', modalidade: 'ler', cena: 'etiqueta laranja com símbolo de perigo, na bacia de inox',
    nivel: {
      A0: V({ fala: 'Achtung! Lauge! Nur mit Handschuhen und Brille.', glosa: 'Atenção! Soda! Só com luvas e óculos.', ensina: ['de.A1.placas', 'de.A1.receita'], pergunta: 'O que o aviso exige?',
        opcoes: ['Luvas e óculos', 'Luvas e avental', 'Só cuidado, sem nada'], certa: 0,
        porque: ['Isso: "Handschuhen und Brille".', '"Brille" = óculos; avental seria "Schürze".', '"Nur mit…" = só com: é obrigatório.'] }),
      B1: V({ fala: 'Vorsicht, Natronlauge 4 %! Nur mit Schutzhandschuhen und Schutzbrille arbeiten. Brezeln höchstens fünf Sekunden eintauchen. Bei Hautkontakt sofort mit viel Wasser abspülen.', glosa: 'Cuidado, soda cáustica 4 %! Só trabalhar com luvas e óculos de proteção. Mergulhar as Brezeln no máximo cinco segundos. Em contato com a pele, lavar logo com bastante água.', ensina: ['de.A1.placas', 'de.A1.receita'], pergunta: 'Quanto tempo no banho, e o que fazer se respingar na pele?',
        opcoes: ['No máximo 5 segundos; lavar logo com bastante água', 'No máximo 5 minutos; lavar logo com bastante água', 'No máximo 5 segundos; passar manteiga'], certa: 0,
        porque: ['Isso: "höchstens fünf Sekunden" e "sofort mit viel Wasser abspülen".', '"Sekunden" = segundos, não minutos.', 'O aviso manda água ("Wasser"), nunca gordura.'] }),
    },
  },
  {
    id: 'gruber-kauf', npc: 'herr-gruber', lingua: 'de', modalidade: 'falar', cena: 'primeiro freguês do dia, de chapéu, conferindo as moedas',
    nivel: {
      A0: V({ fala: 'Herr Gruber: „Zwei Brezeln, bitte.“ Eine Brezel kostet ein Euro zwanzig.', glosa: 'Herr Gruber: "Duas Brezeln, por favor." Uma Brezel custa um euro e vinte.', ensina: ['de.A0.preco', 'de.A1.lojas'], pergunta: 'Repita o pedido e diga o preço.',
        opcoes: ['Zwei Brezeln, das macht zwei Euro vierzig.', 'Zwei Brezeln, das macht ein Euro zwanzig.', 'Drei Brezeln, das macht zwei Euro vierzig.'], certa: 0,
        porque: ['Isso: duas a 1,20 dá 2,40 ("zwei Euro vierzig").', '1,20 é o preço de uma; ele pediu duas.', '"Drei" = três; ele pediu "zwei".'],
        opcoesGlosa: ['Duas Brezeln, dá dois euros e quarenta.', 'Duas Brezeln, dá um euro e vinte.', 'Três Brezeln, dá dois euros e quarenta.'] }),
      B1: V({ fala: 'Herr Gruber: „Morgen! Zwei Brezeln und ein Weckle, aber bitte eins von gestern, die sind billiger. Ich hab’s nicht eilig.“ Brezel 1,20 €, Weckle 0,60 €, vom Vortag halber Preis.', glosa: 'Herr Gruber: "Bom dia! Duas Brezeln e um pãozinho, mas, por favor, um de ontem, que é mais barato. Não estou com pressa." Brezel 1,20 €, pãozinho 0,60 €, do dia anterior pela metade.', ensina: ['de.A0.preco', 'de.A1.lojas'], pergunta: 'Confirme o pedido com o pãozinho de ontem e diga o total.',
        opcoes: ['Zwei Brezeln und ein Weckle von gestern, das macht zwei Euro siebzig.', 'Zwei Brezeln und ein Weckle von gestern, das macht drei Euro.', 'Zwei Brezeln und ein frisches Weckle, das macht zwei Euro siebzig.'], certa: 0,
        porque: ['Isso: 2 × 1,20 + 0,30 (metade de 0,60) = 2,70.', '3,00 seria com o pãozinho do dia; o de ontem custa metade.', 'Ele pediu o de ontem ("von gestern"), não um fresco ("frisch").'],
        opcoesGlosa: ['Duas Brezeln e um pãozinho de ontem, dá dois euros e setenta.', 'Duas Brezeln e um pãozinho de ontem, dá três euros.', 'Duas Brezeln e um pãozinho fresco, dá dois euros e setenta.'] }),
    },
  },
  {
    id: 'telefon-kita', npc: 'pad-ziegler', lingua: 'de', modalidade: 'ouvir', cena: 'ao telefone, com crianças fazendo barulho ao fundo',
    nivel: {
      A0: V({ fala: 'Guten Morgen! Hier ist das Kinderhaus Herdern. Ich möchte zwanzig Dambedei bestellen. Für Freitag, bitte.', glosa: 'Bom dia! Aqui é o Kinderhaus Herdern. Eu queria encomendar vinte Dambedei. Para sexta, por favor.', ensina: ['de.A1.telefone', 'de.A0.saudar'], pergunta: 'O que você anota?',
        opcoes: ['20 Dambedei para sexta, Kinderhaus Herdern', '12 Dambedei para sexta, Kinderhaus Herdern', '20 Dambedei para hoje, Kinderhaus Herdern'], certa: 0,
        porque: ['Isso: "zwanzig Dambedei" e "Für Freitag".', '"zwanzig" = vinte; doze seria "zwölf".', '"Freitag" = sexta-feira, não hoje ("heute").'] }),
      B1: V({ fala: 'Guten Morgen, Ziegler vom Kinderhaus Herdern. Wir feiern am Sechsten Nikolaus und bräuchten zwanzig Dambedei, gern zwei davon ohne Rosinen, wir haben eine Allergie in der Gruppe. Ich hole sie um halb neun ab, wenn das passt.', glosa: 'Bom dia, Ziegler, do Kinderhaus Herdern. No dia seis a gente comemora São Nicolau e precisaria de vinte Dambedei, dois deles sem passas, temos uma alergia na turma. Eu busco às oito e meia, se der.', ensina: ['de.A1.telefone', 'de.A1.quando'], pergunta: 'O que entra no caderno de encomendas?',
        opcoes: ['20 Dambedei para o dia 6, dois sem passas; ela busca às 8h30', '20 Dambedei para o dia 6, dois sem passas; ela busca às 9h30', '20 Dambedei para o dia 6, todos sem passas; ela busca às 8h30'], certa: 0,
        porque: ['Isso: "zwanzig Dambedei", "zwei davon ohne Rosinen" e "um halb neun".', '"halb neun" = meia hora antes das nove: 8h30.', '"zwei davon" = dois deles; não todos.'] }),
    },
  },
]

export const padariaLineFor = (edgeId: string): PilotLine | undefined => PADARIA_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

export const PADARIA_PACK: StoryPack = {
  id: 'padaria', items: PADARIA_ITEMS, npcs: PADARIA_NPCS,
  diario: [{ id: PADARIA_ID, nome: 'Madrugada na padaria' }],
  fatos: PADARIA_FATOS, memoria: PADARIA_MEMORIA,
  story: id => id === PADARIA_ID ? { id, def: padariaQuest(), lineFor: padariaLineFor, fim: 'A Brezel, a receita ou o avental ficam com você. Com o avental, você é ajudante aos sábados: volte de madrugada.' } : null,
}
