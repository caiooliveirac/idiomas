// Frente "casa, imóveis e patrimônio" (DC-12): uma loja na Altstadt. Freiburg, como muitas cidades alemãs,
// tem programa de uso temporário de lojas vazias (Zwischennutzung): a cidade empresta o ponto por uns meses,
// só com as despesas, a quem trouxer vida para a vitrine. Você assume o ponto na Konviktstraße (a rua da
// oficina de relógios da Frau Sommer) e escolhe quem vai operar. Rotas:
// - o balcão do inquilino antigo: comprar por 30 €, montar você mesmo com paletes (Fabricação 1) ou ficar sem;
// - três candidatos com prós e contras (imoveis.ts, LOJISTAS); a escolha é a consequência.
// Sem a Frau Dufner (prefeitura), o folheto do programa basta. Nenhuma rota exige dinheiro ou skill.
import type { ItemDef } from '../items'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { Npc, StoryPack } from '../stories'
import { LADEN_SCHLUESSEL, LADEN_THEKE, LOJISTAS } from '../imoveis'

export const LADEN_ID = 'casa-laden'

export const LADEN_NPCS: Record<string, Npc> = {
  'casa-frau-dufner': { nome: 'Frau Dufner', papel: 'cuida das lojas vazias na prefeitura', lingua: 'de' },
  'casa-lea-wehinger': { nome: 'Lea Wehinger', papel: 'torrefadora de café, candidata à sua loja', lingua: 'de' },
  'casa-herr-sutter': { nome: 'Herr Sutter', papel: 'encadernador, candidato à sua loja', lingua: 'de' },
  'casa-emre': { nome: 'Emre', papel: 'conserta celulares, candidato à sua loja', lingua: 'de' },
}

const NPC_DE: Record<string, string> = { lea: 'casa-lea-wehinger', sutter: 'casa-herr-sutter', emre: 'casa-emre' }

export const LADEN_ITEMS: ItemDef[] = [
  { id: LADEN_SCHLUESSEL, kind: 'documento', nome: 'Schlüssel: Ladenlokal Konviktstraße', glosa: 'chave da loja na Konviktstraße', origem: 'casa-frau-dufner', usos: ['casa'], raridade: 'incomum', protegido: true, unico: true },
  { id: LADEN_THEKE, kind: 'objeto', nome: 'Ladentheke', glosa: 'balcão da loja', origem: 'casa-laden', usos: ['casa'], raridade: 'comum', protegido: true, unico: true },
  ...LOJISTAS.map((l): ItemDef => ({ id: l.contrato, kind: 'documento', nome: `Nutzungsvertrag: ${l.negocio}`, glosa: `contrato com ${l.nome} (${l.negocio})`, origem: NPC_DE[l.id], usos: ['casa'], raridade: 'comum', protegido: true, unico: true })),
]

export const LADEN_FATOS: Record<string, string> = {
  'casa-laden-leu-lea': 'ler a candidatura da Lea', 'casa-laden-leu-sutter': 'ler a candidatura do Herr Sutter', 'casa-laden-leu-emre': 'ler a candidatura do Emre',
}

const H = (a: string, b: string, c: string, d: string, e: string): [string, string, string, string, string] => [a, b, c, d, e]
const desafio = (modalidade: 'ouvir' | 'ler' | 'falar', alvo: string) => ({ lingua: 'de', modalidade, alvo })
function comAjuda<T extends { id: string; texto: string }>(e: T, texto: string): [T, T & { assistida: true }] {
  return [e, { ...e, id: `${e.id}-ajuda`, texto, assistida: true }]
}
const R = 'de-altstadt'
const CHAVE = { [LADEN_SCHLUESSEL]: 1 }

export function ladenQuest(): QuestDef {
  return {
    id: LADEN_ID, version: 1, titulo: 'Uma loja na Altstadt', casa: R, inicio: 'plakat', fins: ['fim-lea', 'fim-sutter', 'fim-emre'],
    nos: [
      {
        id: 'plakat', regiao: R, lugar: 'vitrine vazia na Konviktstraße',
        objetivo: 'Uma loja vazia, com um cartaz da prefeitura colado no vidro. Leia.',
        ajuda: H('O cartaz diz o que a cidade oferece e para quem.', 'Está colado na vitrine, ao lado da oficina de relógios.', 'Procure: por quanto tempo, quanto custa, o que se pede em troca.', '"Zwischennutzung" = uso temporário; "Nebenkosten" = despesas.', 'Leia com glosas.'),
        saidas: comAjuda({ id: 'laden-plakat', acao: 'ler' as const, texto: 'Ler o cartaz', para: 'amt', desafio: desafio('ler', 'entender a oferta da cidade') }, 'Ler o cartaz, com glosas'),
      },
      {
        id: 'amt', regiao: R, lugar: 'prefeitura, setor de comércio', checkpoint: true,
        objetivo: 'A Frau Dufner cuida das lojas vazias. Entenda as condições antes de pegar a chave.',
        ajuda: H('São poucas condições, mas ela leva a sério.', 'Ela está no balcão do setor de comércio.', 'Prazo, vitrine, horário.', '"befristet" = com prazo; "Schaufenster" = vitrine; "geöffnet" = aberto.', 'Ouça com legenda.'),
        saidas: [
          ...comAjuda({ id: 'dufner-bedingungen', acao: 'ouvir' as const, texto: 'Ouvir as condições da Frau Dufner', npc: 'casa-frau-dufner', para: 'laden', op: 'casa-laden-chave', dar: CHAVE, desafio: desafio('ouvir', 'entender prazo e obrigações') }, 'Ouvir a Frau Dufner, com legenda'),
          ...comAjuda({ id: 'merkblatt-lesen', acao: 'ler' as const, texto: 'Ela está em reunião: ler o folheto do programa e deixar a ficha', para: 'laden', op: 'casa-laden-chave', dar: CHAVE, desafio: desafio('ler', 'entender prazo e obrigações') }, 'Ler o folheto, com glosas'),
        ],
      },
      {
        id: 'laden', regiao: R, lugar: 'dentro da loja vazia, com um balcão velho num canto',
        objetivo: 'A chave é sua. O inquilino antigo deixou um balcão e pede 30 € por ele. Com balcão, a loja rende 1 € a mais por dia.',
        ajuda: H('O balcão é opcional: dá para comprar, montar um ou seguir sem.', 'O balcão está num canto; há paletes no pátio.', 'Sem dinheiro, siga sem balcão e escolha quem opera.', '"Theke" = balcão.', 'Siga sem o balcão.'),
        saidas: [
          { id: 'theke-kaufen', acao: 'comprar', texto: 'Comprar o balcão por 30 €', para: 'bewerbungen', op: 'casa-laden-theke', tomar: { euro: 30 }, dar: { [LADEN_THEKE]: 1 } },
          { id: 'theke-bauen', acao: 'trabalhar', texto: 'Montar um balcão com os paletes do pátio (Fabricação 1)', skill: { id: 'fabricacao', nivel: 1 }, para: 'bewerbungen', op: 'casa-laden-theke', dar: { [LADEN_THEKE]: 1 }, treina: ['fabricacao'] },
          { id: 'theke-ohne', acao: 'anotar', texto: 'Seguir sem balcão', para: 'bewerbungen' },
        ],
      },
      {
        id: 'bewerbungen', regiao: R, lugar: 'a mesa da loja, com três envelopes',
        objetivo: 'Três pessoas querem operar a loja. Leia as candidaturas e escolha uma: cada uma muda o seu jogo.',
        ajuda: H('Ninguém é perfeito: veja quanto cada um paga e o que vem junto.', 'Os envelopes estão na mesa.', 'Uma paga mais e falha; outra paga pouco e não falha; outra ajuda o seu jardim.', '"zuverlässig" = confiável; "geschlossen" = fechado.', 'Leia a Lea com glosas e escolha.'),
        saidas: [
          ...LOJISTAS.flatMap(l => comAjuda({ id: `bewerbung-${l.id}`, acao: 'ler' as const, texto: `Ler a candidatura: ${l.negocio}`, para: 'bewerbungen', sem: [`casa-laden-leu-${l.id}`], marca: [`casa-laden-leu-${l.id}`], desafio: desafio('ler', 'entender quanto paga e o que vem junto') }, `Ler: ${l.negocio}, com glosas`)),
          ...LOJISTAS.map(l => ({ id: `waehlen-${l.id}`, acao: 'entregar' as const, texto: `Entregar a chave a ${l.nome} (${l.negocio})`, flags: [`casa-laden-leu-${l.id}`], para: `fim-${l.id}`, op: 'casa-laden-betreiber', dar: { [l.contrato]: 1 } })),
        ],
      },
      ...LOJISTAS.map(l => ({ id: `fim-${l.id}`, regiao: R, lugar: 'Konviktstraße', objetivo: `${l.nome} abriu a ${l.negocio}. ${l.efeito} Receba a sua parte na aba Casa.`, saidas: [] })),
    ],
  }
}

const V = (x: PilotLine['nivel']['A0']) => x

export const LADEN_LINES: PilotLine[] = [
  {
    id: 'laden-plakat', lingua: 'de', modalidade: 'ler', cena: 'cartaz colorido da prefeitura, colado por dentro do vidro',
    nivel: {
      A0: V({ fala: 'Dieser Laden ist leer. Sie haben eine Idee? Sie bekommen den Laden für sechs Monate. Sie zahlen nur Strom und Wasser.', glosa: 'Esta loja está vazia. Você tem uma ideia? Você ganha a loja por seis meses. Você paga só luz e água.', ensina: ['de.A1.laden'], pergunta: 'O que a cidade oferece?',
        opcoes: ['A loja por seis meses, pagando só luz e água', 'A loja para sempre, de graça', 'A loja por seis meses, com aluguel cheio'], certa: 0,
        porque: ['Isso: "für sechs Monate" e "nur Strom und Wasser".', '"für sechs Monate" = por seis meses, não para sempre.', '"nur Strom und Wasser" = só luz e água, sem aluguel.'] }),
      B1: V({ fala: 'Leerstand beleben! Im Rahmen der Zwischennutzung stellt die Stadt Freiburg dieses Ladenlokal befristet auf sechs Monate zur Verfügung – Sie tragen lediglich die Nebenkosten. Gesucht werden Konzepte, die das Schaufenster beleben.', glosa: 'Dar vida às lojas vazias! No programa de uso temporário, a cidade de Freiburg disponibiliza esta loja por seis meses: você arca só com as despesas. Procuram-se ideias que deem vida à vitrine.', ensina: ['de.B1.gewerbe', 'de.A2.anuncio'], pergunta: 'O que se pede em troca?',
        opcoes: ['Uma ideia que dê vida à vitrine; você paga só as despesas', 'Seis meses de aluguel adiantado', 'Comprar a loja depois de seis meses'], certa: 0,
        porque: ['Isso: "Konzepte, die das Schaufenster beleben" e "lediglich die Nebenkosten".', 'Não há aluguel: "lediglich die Nebenkosten" = apenas as despesas.', '"befristet auf sechs Monate" = por seis meses; ninguém fala em comprar.'] }),
    },
  },
  {
    id: 'dufner-bedingungen', npc: 'casa-frau-dufner', lingua: 'de', modalidade: 'ouvir', cena: 'simpática, com pressa, carimbando a ficha',
    nivel: {
      A0: V({ fala: 'Hier ist der Schlüssel. Der Laden ist sechs Monate Ihr Laden. Aber bitte: Er ist jeden Tag geöffnet, und das Fenster ist schön.', glosa: 'Aqui está a chave. A loja é sua por seis meses. Mas, por favor: ela abre todo dia, e a vitrine fica bonita.', ensina: ['de.A1.laden'], pergunta: 'O que ela pede?',
        opcoes: ['Abrir todo dia e deixar a vitrine bonita', 'Abrir só no fim de semana', 'Fechar a vitrine com papel'], certa: 0,
        porque: ['Isso: "jeden Tag geöffnet" e "das Fenster ist schön".', '"jeden Tag" = todo dia.', '"schön" = bonita: a vitrine tem de aparecer.'] }),
      B1: V({ fala: 'Der Vertrag ist befristet, sechs Monate, mit Option auf Verlängerung. Wichtig ist uns nur: Das Schaufenster darf nicht zugeklebt sein, und der Laden sollte mindestens vier Tage die Woche geöffnet haben. Untervermieten dürfen Sie, solange jemand ihn betreibt.', glosa: 'O contrato é por seis meses, com opção de renovar. Para nós só importa: a vitrine não pode estar tapada, e a loja deve abrir pelo menos quatro dias por semana. Sublocar pode, desde que alguém a opere.', ensina: ['de.B1.gewerbe'], pergunta: 'Você pode passar a loja para outra pessoa operar?',
        opcoes: ['Pode, desde que alguém a opere e ela abra pelo menos quatro dias', 'Não pode, só você opera', 'Pode, e ela pode ficar fechada'], certa: 0,
        porque: ['Isso: "Untervermieten dürfen Sie, solange jemand ihn betreibt" e "mindestens vier Tage".', '"Untervermieten dürfen Sie" = sublocar o senhor pode.', '"mindestens vier Tage die Woche geöffnet" = aberta pelo menos quatro dias.'] }),
    },
  },
  {
    id: 'merkblatt-lesen', lingua: 'de', modalidade: 'ler', cena: 'folheto dobrado na bandeja do balcão',
    nivel: {
      A0: V({ fala: 'Zwischennutzung: sechs Monate. Der Laden ist jeden Tag geöffnet. Das Fenster ist nicht leer. Den Schlüssel bekommen Sie hier.', glosa: 'Uso temporário: seis meses. A loja abre todo dia. A vitrine não fica vazia. A chave você recebe aqui.', ensina: ['de.A1.laden'], pergunta: 'Quais são as regras?',
        opcoes: ['Seis meses, abrir todo dia, vitrine não vazia', 'Seis semanas, abrir todo dia, vitrine vazia', 'Seis meses, abrir quando quiser'], certa: 0,
        porque: ['Isso: "sechs Monate", "jeden Tag geöffnet", "nicht leer".', '"Monate" = meses, e a vitrine "nicht leer" = não vazia.', '"jeden Tag" = todo dia, não quando quiser.'] }),
      B1: V({ fala: 'Merkblatt Zwischennutzung: Laufzeit befristet auf sechs Monate. Das Schaufenster darf nicht zugeklebt werden. Öffnung an mindestens vier Tagen pro Woche. Untervermietung an Betreiber ist zulässig. Schlüsselübergabe nach Abgabe dieses Formulars.', glosa: 'Folheto do uso temporário: prazo de seis meses. A vitrine não pode ser tapada. Abertura em pelo menos quatro dias por semana. A sublocação a quem opere é permitida. Entrega da chave depois de entregar este formulário.', ensina: ['de.B1.gewerbe'], pergunta: 'Como você consegue a chave?',
        opcoes: ['Entregando o formulário', 'Esperando seis meses', 'Pagando uma caução'], certa: 0,
        porque: ['Isso: "Schlüsselübergabe nach Abgabe dieses Formulars".', 'Seis meses é o prazo de uso, não a espera.', 'O folheto não fala em caução ("Kaution").'] }),
    },
  },
  {
    id: 'bewerbung-lea', lingua: 'de', modalidade: 'ler', cena: 'carta com cheiro de café e um saquinho de grãos de amostra',
    nivel: {
      A0: V({ fala: 'Hallo! Ich bin Lea. Ich röste Kaffee. Ich zahle drei Euro am Tag. Und ich kaufe gern Gemüse aus Ihrem Garten für mein Café.', glosa: 'Olá! Sou a Lea. Eu torro café. Pago três euros por dia. E compro com prazer verduras do seu jardim para o meu café.', ensina: ['de.A1.laden', 'de.A1.garten'], pergunta: 'O que a Lea oferece?',
        opcoes: ['Três euros por dia e compra verduras do seu jardim', 'Cinco euros por dia e mais nada', 'Três euros por dia e vende flores'], certa: 0,
        porque: ['Isso: "drei Euro am Tag" e "Gemüse aus Ihrem Garten".', '"drei" = três, e ela fala do seu jardim.', '"Gemüse" = verduras, não flores.'] }),
      B1: V({ fala: 'Ich betreibe eine kleine Kaffeerösterei und suche ein Schaufenster in der Altstadt. Ich könnte drei Euro pro Tag abgeben. Außerdem koche ich mittags mit regionalem Gemüse – wenn Sie einen Garten haben, nehme ich Ihre Ernte zum vollen Preis.', glosa: 'Tenho uma pequena torrefação e procuro uma vitrine na Altstadt. Eu poderia repassar três euros por dia. Além disso, cozinho no almoço com verdura da região: se você tem um jardim, levo a sua colheita pelo preço cheio.', ensina: ['de.B1.gewerbe', 'de.A1.garten'], pergunta: 'O que ela faz com a colheita do seu jardim?',
        opcoes: ['Compra pelo preço cheio, para o almoço', 'Troca por café', 'Revende pela metade do preço'], certa: 0,
        porque: ['Isso: "nehme ich Ihre Ernte zum vollen Preis".', 'Ela paga em dinheiro, não em café.', '"zum vollen Preis" = pelo preço cheio, não pela metade.'] }),
    },
  },
  {
    id: 'bewerbung-sutter', lingua: 'de', modalidade: 'ler', cena: 'carta à mão, papel grosso, letra caprichada',
    nivel: {
      A0: V({ fala: 'Guten Tag. Ich bin Buchbinder. Ich mache alte Bücher wieder schön. Ich zahle zwei Euro am Tag, jeden Tag.', glosa: 'Bom dia. Sou encadernador. Deixo livros velhos bonitos de novo. Pago dois euros por dia, todo dia.', ensina: ['de.A1.laden', 'de.A0.saudar'], pergunta: 'Como o Herr Sutter paga?',
        opcoes: ['Dois euros por dia, todo dia', 'Dois euros por semana', 'Vinte euros por dia, às vezes'], certa: 0,
        porque: ['Isso: "zwei Euro am Tag, jeden Tag".', '"am Tag" = por dia, não por semana.', '"zwei" = dois, e "jeden Tag" = todo dia.'] }),
      B1: V({ fala: 'Sehr geehrte Damen und Herren, seit vierzig Jahren binde und restauriere ich Bücher. Viel abgeben kann ich nicht, zwei Euro pro Tag, aber darauf können Sie sich verlassen: Ich war in meinem Leben keinen Tag zu spät mit einer Zahlung.', glosa: 'Prezados, há quarenta anos encaderno e restauro livros. Não consigo repassar muito, dois euros por dia, mas nisso o senhor pode confiar: nunca na vida atrasei um pagamento.', ensina: ['de.B1.gewerbe'], pergunta: 'Qual é o ponto forte do Herr Sutter?',
        opcoes: ['É confiável: nunca atrasou um pagamento', 'Paga mais do que todos', 'Abre só no fim de semana'], certa: 0,
        porque: ['Isso: "darauf können Sie sich verlassen" e "keinen Tag zu spät".', '"Viel abgeben kann ich nicht" = não consigo repassar muito.', 'Ele não fala em horário reduzido.'] }),
    },
  },
  {
    id: 'bewerbung-emre', lingua: 'de', modalidade: 'ler', cena: 'e-mail curto, enviado do celular',
    nivel: {
      A0: V({ fala: 'Hi, ich bin Emre. Ich repariere Handys. Ich zahle fünf Euro am Tag! Manchmal ist der Laden zu, wenn Teile fehlen.', glosa: 'Oi, sou o Emre. Conserto celulares. Pago cinco euros por dia! Às vezes a loja fica fechada, quando faltam peças.', ensina: ['de.A1.laden', 'de.A0.preco'], pergunta: 'Qual é o porém com o Emre?',
        opcoes: ['Paga cinco por dia, mas às vezes fecha por falta de peças', 'Paga pouco e nunca fecha', 'Paga cinco por dia e nunca fecha'], certa: 0,
        porque: ['Isso: "fünf Euro am Tag" e "Manchmal ist der Laden zu".', '"fünf" = cinco: é o que mais paga.', '"Manchmal ist der Laden zu" = às vezes a loja fica fechada.'] }),
      B1: V({ fala: 'Moin! Handyreparatur läuft super, ich könnte fünf Euro pro Tag abgeben. Einziger Haken: Meine Ersatzteile kommen aus dem Ausland, und wenn eine Lieferung beim Zoll hängt, bleibt der Laden auch mal einen Tag geschlossen.', glosa: 'Oi! Conserto de celular vai muito bem, eu poderia repassar cinco euros por dia. Único porém: minhas peças vêm do exterior, e quando uma entrega fica presa na alfândega, a loja às vezes fica um dia fechada.', ensina: ['de.B1.gewerbe'], pergunta: 'Por que a loja dele às vezes fecha?',
        opcoes: ['Porque as peças ficam presas na alfândega', 'Porque ele viaja muito', 'Porque os vizinhos reclamam'], certa: 0,
        porque: ['Isso: "wenn eine Lieferung beim Zoll hängt".', 'Ele não fala em viajar.', 'Nada de vizinhos: o problema é o "Zoll" (alfândega).'] }),
    },
  },
]

export const ladenLineFor = (edgeId: string): PilotLine | undefined => LADEN_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))

export const ladenPack: StoryPack = {
  id: 'casa-laden', items: LADEN_ITEMS, npcs: LADEN_NPCS,
  diario: [{ id: LADEN_ID, nome: 'Uma loja na Altstadt' }],
  fatos: LADEN_FATOS,
  story: id => id === LADEN_ID ? { id, def: ladenQuest(), lineFor: ladenLineFor, fim: 'O contrato está na sua Bolsa. Receba a sua parte da loja na aba Casa, um dia de cada vez.' } : null,
}
