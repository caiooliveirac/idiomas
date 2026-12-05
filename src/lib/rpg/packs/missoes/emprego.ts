// Ficção: um turno no guarda-volumes de uma sessão de leitura ao ar livre.
// Salário em euro, pelo ledger único de items.ts (mesma economia da banca e padaria).
import type { ItemDef } from '../../items'
import type { PilotLine } from '../../pilotLines'
import type { QuestDef } from '../../quest'
import type { Npc } from '../../stories'
import { FREIBURG, H, comAjuda, type MissaoDef } from './tipos'

const id = 'ms-emprego'
const nome = 'O turno dos guarda-chuvas'
const { lingua, regiao } = FREIBURG
const npcs: Record<string, Npc> = {
  'ms-emprego-rike': { nome: 'Rike Vogt', papel: 'coordena o guarda-volumes da sessão de leitura', lingua },
  'ms-emprego-dietz': { nome: 'Herr Dietz', papel: 'frequenta a sessão de leitura do parque', lingua },
}
const items: ItemDef[] = [
  { id: 'ms-emprego-elogio', kind: 'lembranca', nome: 'Dankeskarte von der Garderobe', glosa: 'cartão de agradecimento pelo atendimento no guarda-volumes', origem: 'ms-emprego-dietz', usos: [], raridade: 'incomum', unico: true },
  { id: 'ms-emprego-marcador', kind: 'lembranca', nome: 'Lesezeichen mit Regenschirm', glosa: 'marcador de livro com desenho de guarda-chuva', origem: 'ms-emprego-rike', usos: [], raridade: 'incomum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: 'ms-emprego-cliente', npc: 'ms-emprego-dietz', lingua, modalidade: 'falar', cena: 'visitante com pressa procura o guarda-chuva correto',
    nivel: {
      A0: { fala: 'Guten Tag! Mein Schirm, bitte. Nummer zwölf. Danke!', glosa: 'Bom dia! Meu guarda-chuva, por favor. Número doze. Obrigado!', ensina: ['de.A0.saudar'],
        pergunta: 'Confirme o número e peça que espere um pouco.',
        opcoes: ['Nummer zwölf? Einen Moment, bitte.', 'Nummer zwanzig? Einen Moment, bitte.', 'Nummer zwölf? Kommen Sie morgen, bitte.'], certa: 0,
        opcoesGlosa: ['Número doze? Um instante, por favor.', 'Número vinte? Um instante, por favor.', 'Número doze? Venha amanhã, por favor.'],
        porque: ['Você confirma „zwölf“ e pede um instante para buscar.', '„zwanzig“ é vinte, não doze.', 'O visitante quer retirar o guarda-chuva agora, não amanhã.'] },
      B1: { fala: 'Guten Tag! Ich hatte den grünen Schirm mit der Nummer zwölf abgegeben, aber mir hat vorhin jemand einen blauen gebracht. Könnten Sie noch einmal nachsehen?', glosa: 'Bom dia! Eu tinha deixado o guarda-chuva verde com o número doze, mas há pouco alguém me trouxe um azul. Poderia verificar novamente?', ensina: ['de.A1.desculpa', 'de.A0.cores'],
        pergunta: 'Peça desculpa, confirme a cor e o número e prometa conferir.',
        opcoes: ['Tut mir leid. Sie hatten den grünen Schirm Nummer zwölf? Ich sehe gleich nach.', 'Tut mir leid. Sie hatten den blauen Schirm Nummer zwölf? Ich sehe gleich nach.', 'Tut mir leid. Sie hatten den grünen Schirm Nummer zwanzig? Ich sehe gleich nach.'], certa: 0,
        opcoesGlosa: ['Sinto muito. O senhor tinha o guarda-chuva verde número doze? Vou conferir já.', 'Sinto muito. O senhor tinha o guarda-chuva azul número doze? Vou conferir já.', 'Sinto muito. O senhor tinha o guarda-chuva verde número vinte? Vou conferir já.'],
        porque: ['„Tut mir leid“ repara o mal-entendido, e você confirma „grün“ e „zwölf“.', 'Azul („blau“) é o guarda-chuva que entregaram por engano.', '„zwanzig“ significa vinte, o visitante disse doze.'] },
    },
  },
  {
    id: 'ms-emprego-lista', lingua, modalidade: 'ler', cena: 'instruções escritas pela responsável no suporte do guarda-volumes',
    nivel: {
      A0: { fala: 'Erst Nummer lesen. Dann den grünen Schirm zu Nummer 12, den blauen zu Nummer 20.', glosa: 'Primeiro ler o número. Depois o guarda-chuva verde no número 12, o azul no número 20.', ensina: ['de.A1.instrucoes', 'de.A0.cores'],
        pergunta: 'Em quais espaços colocar os dois guarda-chuvas?',
        opcoes: ['Verde no 12 e azul no 20', 'Verde no 20 e azul no 12', 'Os dois no 12'], certa: 0,
        porque: ['„grünen … 12“ e „blauen … 20“ são as instruções de organização.', 'A associação de cor e número está invertida.', 'A lista dá um lugar diferente para cada um.'] },
      B1: { fala: 'Bitte erst die Nummer auf jeder Marke mit der Liste vergleichen. Der grüne Schirm gehört an Platz 12, der blaue an Platz 20. Falls die Plätze vertauscht wurden, korrigieren Sie sie, bevor die Besucher kommen.', glosa: 'Por favor, primeiro compare o número de cada ficha com a lista. O guarda-chuva verde pertence ao lugar 12, o azul ao lugar 20. Caso os lugares tenham sido trocados, corrija-os antes que cheguem os visitantes.', ensina: ['de.A1.instrucoes', 'de.A0.cores'],
        pergunta: 'Que ordem de trabalho evita uma nova troca de guarda-chuvas?',
        opcoes: ['Comparar as fichas, pôr verde no 12 e azul no 20, antes da retirada', 'Corrigir só quando os visitantes já tiverem levado os guarda-chuvas', 'Comparar as fichas e pôr verde no 20 e azul no 12'], certa: 0,
        porque: ['„erst … vergleichen“ pede a conferência inicial; „bevor“ indica que a correção é antes das chegadas.', '„bevor die Besucher kommen“ indica antes da chegada, não depois.', 'A cor verde pertence ao 12; azul ao 20.'] },
    },
  },
]

const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'ms-emprego-inicio', fins: ['ms-emprego-fim-atendimento', 'ms-emprego-fim-organizacao'],
  nos: [
    { id: 'ms-emprego-inicio', regiao, lugar: 'stadtgarten', checkpoint: true,
      objetivo: 'Rike precisa de uma pessoa por um turno no guarda-volumes da sessão de leitura ao ar livre. Paga 8 € por concluir o serviço. Você pode atender o público ou organizar as retiradas pela lista.',
      ajuda: H('Conclua um turno de trabalho.', 'O guarda-volumes fica junto ao pavilhão.', 'Confira os números das fichas antes de passar um guarda-chuva.', 'Schirm = guarda-chuva; Nummer = número.', 'Escolha atendimento ou organização pela lista.'),
      saidas: [
        ...comAjuda({ acao: 'trabalhar', texto: 'Atender o visitante Herr Dietz e confirmar a ficha', para: 'ms-emprego-atendimento' }, lines[0], 'atender e confirmar número'),
        ...comAjuda({ acao: 'ler', texto: 'Ler a lista de fichas para trabalhar na organização', para: 'ms-emprego-organizacao' }, lines[1], 'seguir instruções de trabalho'),
        { id: 'ms-emprego-trocar-fichas', acao: 'trabalhar', texto: 'Organizar rapidamente pelos números sem consultar a lista', para: 'ms-emprego-falha', sem: ['ms-emprego-corrigido'] },
      ],
    },
    { id: 'ms-emprego-falha', regiao, lugar: 'stadtgarten',
      objetivo: 'Rike encontra o verde no espaço do azul e o azul no espaço do verde. Ainda não foram entregues a ninguém. Ela pede que corrija os lugares antes de continuar o serviço.',
      ajuda: H('Ninguém levou o item errado.', 'A lista está no suporte do guarda-volumes.', 'Compare a cor com a ficha do dono.', 'Grün = verde; blau = azul.', 'Separe de novo pelas fichas e consulte a lista.'),
      saidas: [{ id: 'ms-emprego-reparar', acao: 'examinar', texto: 'Separar os dois guarda-chuvas e voltar à lista para conferir as fichas', para: 'ms-emprego-inicio', marca: ['ms-emprego-corrigido'] }],
    },
    { id: 'ms-emprego-atendimento', regiao, lugar: 'stadtgarten',
      objetivo: 'Herr Dietz mostrou a ficha 12. Você conferiu o guarda-chuva verde e pode entregá-lo ao dono, com os demais itens do turno já separados.',
      ajuda: H('Entregue o guarda-chuva do número confirmado.', 'Procure o visitante da ficha 12.', 'O azul é de outra pessoa.', 'Grüner Schirm = guarda-chuva verde.', 'Conclua o atendimento com a ficha 12 e receba o salário.'),
      saidas: [
        { id: 'ms-emprego-atender', acao: 'trabalhar', texto: 'Entregar os itens conferidos aos visitantes e encerrar o turno (8 €)', npc: 'ms-emprego-dietz', para: 'ms-emprego-fim-atendimento', op: 'ms-emprego-salario', dar: { euro: 8, 'ms-emprego-elogio': 1 }, lembra: { npc: 'ms-emprego-dietz', fato: 'ms-emprego-atendeu' } },
        { id: 'ms-emprego-voltar-lista', acao: 'examinar', texto: 'Voltar à mesa para concluir o turno pela lista', para: 'ms-emprego-inicio' },
      ],
    },
    { id: 'ms-emprego-organizacao', regiao, lugar: 'stadtgarten',
      objetivo: 'Com a ordem de serviço em mãos, organize os objetos e prepare o balcão para que Rike possa devolver cada um pelo número certo.',
      ajuda: H('Organize os itens e termine o turno.', 'Use os espaços numerados do guarda-volumes.', 'Verde no 12 e azul no 20; depois confira o resto pela lista.', 'Erst … dann = primeiro … depois.', 'Coloque cada guarda-chuva no espaço correto e registre o turno concluído.'),
      saidas: [{ id: 'ms-emprego-organizar', acao: 'trabalhar', texto: 'Organizar as retiradas pela lista e encerrar o turno (8 €)', para: 'ms-emprego-fim-organizacao', op: 'ms-emprego-salario', dar: { euro: 8, 'ms-emprego-marcador': 1 }, lembra: { npc: 'ms-emprego-rike', fato: 'ms-emprego-organizou' } }],
    },
    { id: 'ms-emprego-fim-atendimento', regiao, lugar: 'stadtgarten', objetivo: 'Turno pago: 8 €. Herr Dietz saiu com seu guarda-chuva e deixou um cartão de agradecimento pelo atendimento.', saidas: [] },
    { id: 'ms-emprego-fim-organizacao', regiao, lugar: 'stadtgarten', objetivo: 'Turno pago: 8 €. As fichas ficaram organizadas e Rike lhe deu um marcador da sessão de leitura.', saidas: [] },
  ],
}

export const EMPREGO: MissaoDef = {
  id, nome, tipo: 'Emprego de um dia', grupo: 'Afazeres e ofícios', ...FREIBURG, def, items, npcs, lines,
  finais: { 'ms-emprego-fim-atendimento': 'Conferir fichas e atender os visitantes', 'ms-emprego-fim-organizacao': 'Organizar os guarda-chuvas pela lista' },
  recompensas: 'Salário de 8 € pelo turno, mais cartão de agradecimento ou marcador de livro.',
  falhas: { 'ms-emprego-falha': { aconteceu: 'Dois guarda-chuvas ficaram nos lugares trocados, mas ainda não foram retirados.', reparo: 'Separe os dois e confira as fichas com o visitante ou pela lista antes de concluir o turno.' } },
  fatos: { 'ms-emprego-corrigido': 'os guarda-chuvas foram separados para a conferência' },
  memoria: {
    'ms-emprego-dietz': { 'ms-emprego-atendeu': { de: 'Auf Sie konnte ich mich verlassen. Mein Schirm war gleich da!', pt: 'Pude contar com você. Meu guarda-chuva apareceu logo!' } },
    'ms-emprego-rike': { 'ms-emprego-organizou': { de: 'Mit Ihrer Ordnung ging die Ausgabe viel schneller.', pt: 'Com a sua organização a retirada foi bem mais rápida.' } },
  },
  fim: 'O turno terminou. O salário entrou na carteira pela operação única de pagamento; a lembrança fica na bolsa.',
}
