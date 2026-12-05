// Ficção: um Hoffest pequeno no pátio de um prédio. Não é um evento datado do calendário.
import type { ItemDef } from '../../items'
import type { PilotLine } from '../../pilotLines'
import type { QuestDef } from '../../quest'
import type { Npc } from '../../stories'
import { FREIBURG, H, comAjuda, type MissaoDef } from './tipos'

const id = 'ms-festa'
const nome = 'Um lugar no Hoffest'
const { lingua, regiao } = FREIBURG
const npcs: Record<string, Npc> = {
  'ms-festa-anja': { nome: 'Anja Kapp', papel: 'moradora que organiza o encontro do prédio', lingua },
  'ms-festa-dina': { nome: 'Dina Falk', papel: 'vizinha que faz xarope caseiro de sabugueiro', lingua },
  'ms-festa-milo': { nome: 'Milo Frank', papel: 'vizinho que chega tarde do trabalho e gosta de adivinhas', lingua },
}
const items: ItemDef[] = [
  { id: 'ms-festa-vidro', kind: 'lembranca', nome: 'Glas mit Holunderblütenmotiv', glosa: 'copo com desenho de flores de sabugueiro', origem: 'ms-festa-dina', usos: [], raridade: 'incomum', unico: true },
  { id: 'ms-festa-adivinhas', kind: 'lembranca', nome: 'Milos Rätselheft', glosa: 'livrinho de adivinhas de Milo', origem: 'ms-festa-milo', usos: [], raridade: 'incomum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: 'ms-festa-copos', lingua, modalidade: 'ler', cena: 'aviso de organização da mesa de bebidas do pátio',
    nivel: {
      A0: { fala: 'Für das Hoffest: Bringen Sie bitte Gläser mit! Dina bringt den Sirup. Keine Flaschen nötig.', glosa: 'Para a festa do pátio: traga copos, por favor! Dina traz o xarope. Não são necessárias garrafas.', ensina: ['de.A1.favor'],
        pergunta: 'O que você pode levar para que Dina monte a mesa de bebidas?',
        opcoes: ['Copos', 'Garrafas', 'Xarope'], certa: 0,
        porque: ['„Bringen Sie bitte Gläser mit“ pede que você traga copos; Dina traz a bebida.', '„Keine Flaschen nötig“ diz que não faltam garrafas.', '„Dina bringt den Sirup“ indica que Dina já traz o xarope.'] },
      B1: { fala: 'Dina würde gern ihren selbst gemachten Holunderblütensirup mitbringen, aber es fehlen noch Gläser. Erst die sauberen Gläser aus dem Schrank auf den Tisch stellen, dann kommt Dina mit dem Sirup. Getränke muss sonst niemand kaufen.', glosa: 'Dina gostaria de trazer seu xarope caseiro de flores de sabugueiro, mas ainda faltam copos. Primeiro colocar os copos limpos do armário sobre a mesa; depois Dina vem com o xarope. Ninguém mais precisa comprar bebidas.', ensina: ['de.A1.instrucoes'],
        pergunta: 'Qual contribuição permite que Dina participe com o xarope?',
        opcoes: ['Pôr os copos limpos na mesa antes de ela trazer o xarope', 'Comprar outras bebidas antes de Dina chegar', 'Esperar Dina trazer copos e xarope e só então abrir o armário'], certa: 0,
        porque: ['„erst die sauberen Gläser … dann kommt Dina“ estabelece o que você faz antes da chegada dela.', 'O aviso diz que ninguém mais precisa comprar bebidas.', 'É você quem põe os copos na mesa; Dina traz o xarope.'] },
    },
  },
  {
    id: 'ms-festa-combinar', npc: 'ms-festa-milo', lingua, modalidade: 'falar', cena: 'Milo passa pelo pátio antes de sair para o trabalho e quer contribuir quando voltar',
    nivel: {
      A0: { fala: 'Hallo! Ich arbeite bis sechs Uhr. Ich bin gern beim Rätselspiel dabei.', glosa: 'Olá! Trabalho até as seis horas. Participo com prazer do jogo de adivinhas.', ensina: ['de.A1.horas', 'de.A1.convite'],
        pergunta: 'Combine uma roda de adivinhas depois das seis.',
        opcoes: ['Um fünf Uhr, im Hof?', 'Dann um sieben Uhr im Hof? Ich mache gern mit.', 'Um sechs Uhr bei deiner Arbeit?'], certa: 1,
        opcoesGlosa: ['Às cinco horas, no pátio?', 'Então às sete, no pátio? Participo com prazer.', 'Às seis, no seu trabalho?'],
        porque: ['Ele trabalha até as seis; cinco é cedo demais.', '„um sieben Uhr“ marca depois das seis; „im Hof“ define o local.', 'O encontro deve ser no pátio, não no local de trabalho de Milo.'] },
      B1: { fala: 'Ich würde beim Hoffest gern eine kleine Rätselrunde leiten. Allerdings arbeite ich bis sechs. Und wenn es zu laut wird, versteht man bei den Rätseln kein Wort. Was meinst du?', glosa: 'Eu gostaria de conduzir uma pequena roda de adivinhas na festa do pátio. Só que trabalho até as seis. E, se ficar muito barulhento, não se entende uma palavra das adivinhas. O que você acha?', ensina: ['de.A2.planejar', 'de.A2.idee'],
        pergunta: 'Combine a hora e um jeito de todos ouvirem as adivinhas.',
        opcoes: ['Wollen wir heute Abend um sieben Uhr anfangen? Ich bin dabei und stelle die Stühle in einer ruhigen Ecke auf.', 'Ich bin dabei, aber lass uns schon um fünf anfangen, damit du früher gehen kannst.', 'Wollen wir um sieben anfangen? Die Musik drehen wir dabei ganz laut auf.'], certa: 0,
        opcoesGlosa: ['Vamos começar às sete da noite? Estou dentro e vou pôr as cadeiras num canto tranquilo.', 'Estou dentro, mas vamos começar já às cinco para você poder ir embora mais cedo.', 'Vamos começar às sete? Deixaremos a música bem alta durante o jogo.'],
        porque: ['„heute Abend um sieben“ é depois do trabalho, e „ruhige Ecke“ garante que se ouçam as adivinhas.', 'Milo ainda estará no trabalho às cinco.', 'O horário funciona, mas a música alta impediria a compreensão das adivinhas.'] },
    },
  },
]

const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'ms-festa-inicio',
  fins: ['ms-festa-fim-bebidas', 'ms-festa-fim-adivinhas'],
  nos: [
    { id: 'ms-festa-inicio', regiao, lugar: 'casa', checkpoint: true,
      objetivo: 'Anja está organizando um Hoffest, uma pequena festa para quem mora no prédio. Há uma mesa comprida no pátio e uma caixa de som. Não é preciso esperar uma data especial: o encontro começa quando vocês acertarem os preparativos.',
      ajuda: H('Prepare uma festa que caiba na rotina dos moradores.', 'Anja deixou uma folha de sugestões junto à mesa.', 'Milo gosta de adivinhas; Dina pode trazer bebida.', 'Hoffest = festa no pátio.', 'Consulte as sugestões ou veja se ligar a música ajuda a reunir as pessoas.'),
      saidas: [
        { id: 'ms-festa-planejar', acao: 'examinar', texto: 'Abrir a folha de sugestões da Anja e escolher uma contribuição', para: 'ms-festa-plano' },
        { id: 'ms-festa-som-alto', acao: 'combinar', texto: 'Ligar a caixa de som bem alto para chamar os moradores', para: 'ms-festa-falha' },
      ],
    },
    { id: 'ms-festa-falha', regiao, lugar: 'casa',
      objetivo: 'Anja faz sinal para baixar o volume. As janelas do pátio ficam abertas, e há gente que ainda está trabalhando em casa. Uma festa pequena não precisa acordar o prédio inteiro.',
      ajuda: H('A festa não foi cancelada.', 'A caixa de som ainda está ao seu alcance.', 'Com menos barulho, dá para se ouvir e conversar.', 'Leise = baixo, silencioso.', 'Baixe a música e prepare a mesa ou a roda de adivinhas.'),
      saidas: [{ id: 'ms-festa-baixar', acao: 'combinar', texto: 'Baixar a música, agradecer o aviso e consultar as sugestões', para: 'ms-festa-plano', marca: ['ms-festa-som-baixo'] }],
    },
    { id: 'ms-festa-plano', regiao, lugar: 'casa', checkpoint: true,
      objetivo: 'A mesa de Dina pode ganhar copos do armário comum. Milo, por sua vez, toparia conduzir um jogo de adivinhas se o horário e o lugar fossem combinados antes de ele sair. Escolha qual encontro quer preparar.',
      ajuda: H('Escolha quem você quer receber no pátio.', 'O aviso na mesa explica a contribuição para Dina; Milo está de saída para o trabalho.', 'Uma boa combinação traz pessoas diferentes para a festa.', 'Gläser = copos; Rätsel = adivinhas.', 'Leia o pedido de copos ou combine uma roda de adivinhas com Milo.'),
      saidas: [
        ...comAjuda({ acao: 'ler', texto: 'Ler o aviso da mesa de bebidas e providenciar o que falta', para: 'ms-festa-bebidas' }, lines[0], 'compreender pedido e sequência de preparativos'),
        ...comAjuda({ acao: 'combinar', texto: 'Combinar com Milo o horário e o lugar das adivinhas', para: 'ms-festa-roda' }, lines[1], 'negociar hora e ambiente para uma atividade'),
      ],
    },
    { id: 'ms-festa-bebidas', regiao, lugar: 'casa',
      objetivo: 'Os copos limpos estão no armário. À vista da mesa pronta, Dina virá com seu xarope de sabugueiro e água para misturar. Anja já tem espaço para as duas jarras.',
      ajuda: H('Leve apenas o que está faltando.', 'O armário comum fica ao lado da mesa.', 'Dina cuida da bebida, você cuida dos copos.', 'Gläser aus dem Schrank = copos do armário.', 'Leve os copos à mesa e receba Dina.'),
      saidas: [{ id: 'ms-festa-receber-dina', acao: 'entregar', texto: 'Levar os copos à mesa; receber Dina com o xarope', para: 'ms-festa-fim-bebidas', op: 'ms-festa-fecho', dar: { 'ms-festa-vidro': 1 }, lembra: { npc: 'ms-festa-dina', fato: 'ms-festa-preparou-mesa' } }],
    },
    { id: 'ms-festa-roda', regiao, lugar: 'casa',
      objetivo: 'Milo virá às sete, depois do trabalho, e trará o livrinho de adivinhas. Reserve um canto afastado da música e cadeiras suficientes para quem quiser escutar.',
      ajuda: H('Prepare o canto de conversa como combinado.', 'Afaste as cadeiras da caixa de som.', 'O grupo se reúne depois das seis.', 'Um sieben Uhr = às sete horas.', 'Monte a roda e receba Milo na hora combinada.'),
      saidas: [
        { id: 'ms-festa-receber-milo', acao: 'combinar', texto: 'Montar a roda de cadeiras e receber Milo às sete', npc: 'ms-festa-milo', para: 'ms-festa-fim-adivinhas', op: 'ms-festa-fecho', dar: { 'ms-festa-adivinhas': 1 }, lembra: { npc: 'ms-festa-milo', fato: 'ms-festa-respeitou-hora' } },
        { id: 'ms-festa-mudar-plano', acao: 'examinar', texto: 'Se a roda não puder acontecer, voltar à folha de sugestões', para: 'ms-festa-plano' },
      ],
    },
    { id: 'ms-festa-fim-bebidas', regiao, lugar: 'casa', objetivo: 'Dina aparece com as jarras e fica conversando à mesa de bebidas. Os vizinhos provam o refresco. No fim, ela lhe dá um copo que pintou com flores de sabugueiro.', saidas: [] },
    { id: 'ms-festa-fim-adivinhas', regiao, lugar: 'casa', objetivo: 'Milo chega do trabalho e puxa uma cadeira. A roda se diverte tentando entender as adivinhas em alemão. Ele lhe dá um livrinho com cópias das suas preferidas.', saidas: [] },
  ],
}

export const FESTA: MissaoDef = {
  id, nome, tipo: 'Festa', grupo: 'Gente e conversa', ...FREIBURG, def, items, npcs, lines,
  finais: { 'ms-festa-fim-bebidas': 'Preparar a mesa de bebidas com Dina', 'ms-festa-fim-adivinhas': 'Combinar uma roda de adivinhas com Milo' },
  recompensas: 'Copo pintado de Dina ou livrinho de adivinhas de Milo, conforme quem vier à festa.',
  falhas: { 'ms-festa-falha': { aconteceu: 'O som chegou às janelas de quem ainda trabalha em casa. Anja pede menos volume.', reparo: 'Baixe a música. A mesa de bebidas e a roda de adivinhas continuam sendo boas opções.' } },
  fatos: { 'ms-festa-som-baixo': 'o volume da festa foi reduzido' },
  memoria: {
    'ms-festa-dina': { 'ms-festa-preparou-mesa': { de: 'Mit den Gläsern haben Sie mir sehr geholfen. Beim nächsten Hoffest bringe ich wieder Sirup mit.', pt: 'Você me ajudou muito com os copos. Na próxima festa do pátio trago xarope de novo.' } },
    'ms-festa-milo': { 'ms-festa-respeitou-hora': { de: 'Danke, dass du auf mich gewartet hast. Endlich konnte ich mal beim Hoffest mitmachen!', pt: 'Obrigado por me esperar. Finalmente deu para eu participar da festa do pátio!' } },
  },
  fim: 'Cada pessoa trouxe um pouco para a festa. Confira na Bolsa o presente que recebeu e em Pessoas quem se lembra do encontro.',
}
