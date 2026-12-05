// Ficção: a família Rehm, um passatempo discreto e três formas de respeitar a confiança de Elke.
import type { ItemDef } from '../../items'
import type { PilotLine } from '../../pilotLines'
import type { QuestDef } from '../../quest'
import type { Npc } from '../../stories'
import { FREIBURG, H, comAjuda, type MissaoDef } from './tipos'

const id = 'ms-segredo'
const nome = 'As raposas de papel'
const { lingua, regiao } = FREIBURG
const npcs: Record<string, Npc> = {
  'ms-segredo-elke': { nome: 'Elke Rehm', papel: 'mãe de Ida, recém-chegada ao prédio', lingua },
  'ms-segredo-ida': { nome: 'Ida Rehm', papel: 'filha adulta de Elke, que a visita aos domingos', lingua },
}
const items: ItemDef[] = [
  { id: 'ms-segredo-caixinha', kind: 'objeto', nome: 'Elkes Papierschachtel', glosa: 'caixinha de papel de Elke', origem: 'casa', usos: [id], raridade: 'comum', protegido: true, unico: true },
  { id: 'ms-segredo-raposa', kind: 'lembranca', nome: 'Elkes Papierfuchs', glosa: 'raposinha de papel dobrada por Elke', origem: 'ms-segredo-elke', usos: [], raridade: 'incomum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: 'ms-segredo-permissao', npc: 'ms-segredo-elke', lingua, modalidade: 'falar', cena: 'Elke conta discretamente sobre as dobraduras, curiosa sobre como a filha reagiria',
    nivel: {
      A0: { fala: 'Die kleinen Füchse? Ja, die sind von mir. Ida weiß es nicht. Bitte sagen Sie es nicht allen.', glosa: 'As raposinhas? Sim, são feitas por mim. Ida não sabe. Por favor, não conte a todos.', ensina: ['de.A0.saudar'],
        pergunta: 'Peça permissão para contar a Ida em particular.',
        opcoes: ['Ich sage es allen. Danke!', 'Darf ich es nur Ida sagen?', 'Darf ich Ida die Schachtel schenken?'], certa: 1,
        opcoesGlosa: ['Vou contar a todos. Obrigado!', 'Posso contar só a Ida?', 'Posso dar a caixinha de presente para Ida?'],
        porque: ['Você anuncia que vai contar a todos, sem perguntar a Elke.', '„Darf ich …?“ pede permissão e „nur Ida“ limita a quem você conta.', 'A autorização deve ser para contar quem fez as raposinhas, não para presentear a caixa.'] },
      B1: { fala: 'Ich falte diese kleinen Füchse jeden Abend, weil mich das nach der Arbeit beruhigt. Ida denkt, ich hätte sie irgendwo gekauft. Es wäre schön, wenn sie wüsste, dass sie von mir sind. Aber vor den Nachbarn möchte ich nicht darüber sprechen.', glosa: 'Dobro essas raposinhas toda noite porque isso me acalma depois do trabalho. Ida acha que eu as comprei em algum lugar. Seria bom se ela soubesse que foram feitas por mim. Mas não quero falar sobre isso na frente dos vizinhos.', ensina: ['de.B1.negociar'],
        pergunta: 'Confirme que você pode falar só com Ida, sem expor Elke aos vizinhos.',
        opcoes: ['Darf ich es Ida unter vier Augen erzählen? Wenn Sie einverstanden sind, sage ich es nur ihr.', 'Dann sage ich es doch allen Nachbarn, weil sie bestimmt begeistert wären.', 'Ich erzähle Ida lieber, die Füchse seien gekauft. Einverstanden?'], certa: 0,
        opcoesGlosa: ['Posso contar a Ida em particular? Se você estiver de acordo, conto só a ela.', 'Então vou contar a todos os vizinhos, porque certamente ficariam encantados.', 'Prefiro contar a Ida que as raposas foram compradas. Combinado?'],
        porque: ['„unter vier Augen“ significa em particular; „wenn Sie einverstanden sind“ pede o consentimento dela.', 'Ela não quer falar sobre isso diante dos vizinhos, mesmo que gostem.', 'Isso manteria a origem falsa, em vez de perguntar se você pode dizer a verdade.'] },
    },
  },
  {
    id: 'ms-segredo-condicao', lingua, modalidade: 'ler', cena: 'recado reservado de Elke, escrito para você',
    nivel: {
      A0: { fala: 'Für Sie: ein Papierfuchs. Ich falte die Füchse selbst. Bitte niemandem erzählen! Bringen Sie die Schachtel bitte zurück. – Elke', glosa: 'Para você: uma raposinha de papel. Eu mesma as dobro. Por favor, não conte a ninguém! Traga a caixinha de volta, por favor. – Elke', ensina: ['de.A1.favor', 'de.A1.emprestar'],
        pergunta: 'O que Elke autorizou a pessoa que encontrar a caixa a fazer?',
        opcoes: ['Guardar uma raposinha em particular e devolver a caixa', 'Contar a todos que ela faz raposinhas e ficar com a caixa', 'Dar todas as raposinhas a Ida e devolver a caixa'], certa: 0,
        porque: ['„Für Sie: ein Papierfuchs“ oferece uma figura; „bitte zurück“ pede a caixa de volta.', '„niemandem erzählen“ pede discrição; a caixa deve voltar.', 'Ela oferece uma figura a você, não todas a Ida.'] },
      B1: { fala: 'Wenn Sie mir die Schachtel zurückbringen, dürfen Sie sich gern einen der Füchse aussuchen. Ich falte sie abends zum Entspannen. Bitte behalten Sie vorerst für sich, von wem sie sind. Bringen Sie sie bitte zurück und stellen Sie sie einfach vor meine Tür. – Elke', glosa: 'Se me trouxer a caixinha de volta, pode escolher uma das raposinhas. Eu as dobro à noite para relaxar. Por favor, por enquanto guarde para si de quem são. Traga-a de volta e coloque-a simplesmente em frente à minha porta. – Elke', ensina: ['de.A1.favor', 'de.A1.emprestar'],
        pergunta: 'Qual é o acordo proposto no recado de Elke?',
        opcoes: ['Escolher uma dobradura, não revelar a autoria por enquanto e devolver a caixa', 'Levar a caixa inteira, desde que não revele a autoria', 'Devolver a caixa e revelar aos vizinhos quem fez todas as dobraduras'], certa: 0,
        porque: ['„einen der Füchse“ autoriza uma figura; „für sich“ pede que guarde a informação; a caixa volta à porta.', 'Elke diz para recolocar a caixa junto à porta, não para levá-la.', '„behalten Sie vorerst für sich“ pede que a autoria fique em segredo por enquanto.'] },
    },
  },
]

const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'ms-segredo-inicio',
  fins: ['ms-segredo-fim-contar', 'ms-segredo-fim-guardar', 'ms-segredo-fim-devolver'],
  nos: [
    { id: 'ms-segredo-inicio', regiao, lugar: 'casa', checkpoint: true,
      objetivo: 'Na mudança dos Rehm, Elke pediu que você levasse uma caixinha de papel do banco do pátio até a porta do apartamento dela. Deixou um recado dobrado para você ao lado da caixa. Ida, sua filha, comenta que sempre encontra raposinhas de origami na cozinha e nunca soube de onde vinham.',
      ajuda: H('Cuide da caixinha antes de descobrir qualquer coisa.', 'O objeto está no banco do pátio.', 'Elke deixou um recado reservado, destinado a você.', 'Schachtel = caixinha.', 'Recolha a caixa e o recado e decida com calma o que fazer com a curiosidade de Ida.'),
      saidas: [{ id: 'ms-segredo-recolher', acao: 'pegar', texto: 'Recolher a caixinha fechada e o recado de Elke', para: 'ms-segredo-escolha', dar: { 'ms-segredo-caixinha': 1 } }],
    },
    { id: 'ms-segredo-escolha', regiao, lugar: 'casa', checkpoint: true,
      objetivo: 'A caixinha pertence a Elke. Você pode conversar com ela a sós sobre a pergunta de Ida, ler em particular o recado que ela deixou para você ou simplesmente devolver o objeto fechado, junto à porta dela.',
      ajuda: H('Decida quanto quer saber, respeitando Elke.', 'Ela está no pátio, mas há um banco mais reservado. O recado também pode ajudar.', 'Não é preciso descobrir o segredo para ser gentil.', 'Darf ich …? = posso…?; zurück = de volta.', 'Peça permissão em particular, leia o recado reservado ou devolva a caixa fechada.'),
      saidas: [
        ...comAjuda({ acao: 'perguntar', texto: 'Conversar com Elke a sós e pedir permissão para contar a Ida', para: 'ms-segredo-autorizado', marca: ['ms-segredo-consentimento'] }, lines[0], 'pedir consentimento antes de revelar algo pessoal'),
        ...comAjuda({ acao: 'ler', texto: 'Ler em particular o recado de Elke', para: 'ms-segredo-discreto' }, lines[1], 'compreender um limite de privacidade por escrito'),
        { id: 'ms-segredo-devolver', acao: 'entregar', texto: 'Devolver a caixinha fechada à porta de Elke e deixar o assunto com ela', para: 'ms-segredo-fim-devolver', op: 'ms-segredo-fecho', tomar: { 'ms-segredo-caixinha': 1 }, lembra: { npc: 'ms-segredo-elke', fato: 'ms-segredo-devolveu' } },
        { id: 'ms-segredo-abrir-na-roda', npc: 'ms-segredo-elke', acao: 'examinar', texto: 'Começar a abrir a caixa ali no pátio, perto dos vizinhos', para: 'ms-segredo-falha', sem: ['ms-segredo-recolheu-caixa'] },
      ],
    },
    { id: 'ms-segredo-falha', regiao, lugar: 'casa',
      objetivo: 'Elke apoia a mão na tampa antes que a caixa se abra. Com delicadeza, pede que a deixe fechada ali. Ninguém chegou a ver o conteúdo; ela só prefere que não seja assunto da roda toda.',
      ajuda: H('Você ainda pode respeitar o pedido.', 'Leve a caixa para fora da roda.', 'Nada foi revelado aos vizinhos.', 'Unter vier Augen = em particular.', 'Feche a tampa, peça desculpa pelo impulso e escolha como proceder em particular.'),
      saidas: [{ id: 'ms-segredo-respeitar', acao: 'combinar', texto: 'Fechar a tampa, pedir desculpa e sair da roda com a caixa', para: 'ms-segredo-escolha', marca: ['ms-segredo-recolheu-caixa'] }],
    },
    { id: 'ms-segredo-autorizado', regiao, lugar: 'casa',
      objetivo: 'Elke concorda: você pode contar só a Ida, em particular. Ela gostaria que a filha soubesse que as raposinhas são feitas à mão e não compradas. Devolva a caixa a Elke e preserve o combinado.',
      ajuda: H('A autorização vale apenas para Ida, em particular.', 'A caixa deve voltar a Elke.', 'Não precisa mostrar as dobraduras aos demais moradores.', 'Nur Ida = só Ida.', 'Devolva a caixa e diga a Ida, a sós, que a mãe faz as raposinhas.'),
      saidas: [
        { id: 'ms-segredo-contar', acao: 'entregar', texto: 'Devolver a caixa a Elke e contar só a Ida, em particular', npc: 'ms-segredo-ida', para: 'ms-segredo-fim-contar', flags: ['ms-segredo-consentimento'], op: 'ms-segredo-fecho', tomar: { 'ms-segredo-caixinha': 1 }, lembra: { npc: 'ms-segredo-ida', fato: 'ms-segredo-contou-com-cuidado' } },
        { id: 'ms-segredo-mudar-ideia', acao: 'examinar', texto: 'Se preferir esperar por outra ocasião, reconsiderar o que fazer com a caixa', para: 'ms-segredo-escolha' },
      ],
    },
    { id: 'ms-segredo-discreto', regiao, lugar: 'casa',
      objetivo: 'Elke escreveu que faz as raposinhas para relaxar e oferece uma a você. Ela pediu que a autoria ficasse em segredo por enquanto. Junto à porta dela há um banco reservado para devolução.',
      ajuda: H('Aceite a lembrança sem contar o segredo.', 'A caixa volta ao banco junto à porta de Elke.', 'Ela autoriza uma dobradura, não a caixa inteira.', 'Einen der Füchse = uma das raposinhas.', 'Escolha uma raposinha, guarde-a e devolva a caixa.'),
      saidas: [{ id: 'ms-segredo-guardar', acao: 'entregar', texto: 'Guardar uma raposinha e devolver a caixa com as demais', para: 'ms-segredo-fim-guardar', op: 'ms-segredo-fecho', tomar: { 'ms-segredo-caixinha': 1 }, dar: { 'ms-segredo-raposa': 1 }, lembra: { npc: 'ms-segredo-elke', fato: 'ms-segredo-guardou' } }],
    },
    { id: 'ms-segredo-fim-contar', regiao, lugar: 'casa', objetivo: 'Ida sorri quando descobre que as raposinhas são feitas pela mãe. Diz que vai pedir para aprender uma dobradura com ela, só as duas. Ela lembra que você respeitou o limite de Elke.', saidas: [] },
    { id: 'ms-segredo-fim-guardar', regiao, lugar: 'casa', objetivo: 'Elke encontra a caixa devolvida com uma raposinha a menos. Mais tarde, agradece baixinho. A dobradura ficou com você; o segredo ficou entre vocês.', saidas: [] },
    { id: 'ms-segredo-fim-devolver', regiao, lugar: 'casa', objetivo: 'A caixa volta fechada à sua dona. Elke agradece por você ter deixado o assunto nas mãos dela. Ida poderá perguntar à mãe quando quiser, sem que você tome a iniciativa por elas.', saidas: [] },
  ],
}

export const SEGREDO: MissaoDef = {
  id, nome, tipo: 'Segredo de família', grupo: 'Gente e conversa', ...FREIBURG, def, items, npcs, lines,
  finais: { 'ms-segredo-fim-contar': 'Contar só a Ida, com permissão', 'ms-segredo-fim-guardar': 'Guardar a dobradura e o segredo', 'ms-segredo-fim-devolver': 'Devolver a caixa e deixar o assunto com Elke' },
  recompensas: 'Ida ou Elke lembrará da sua escolha. Ao guardar o segredo, você também leva uma raposinha de papel.',
  falhas: { 'ms-segredo-falha': { aconteceu: 'Elke não quer abrir a caixa diante dos vizinhos. O conteúdo continua privado.', reparo: 'Feche a caixa e saia da roda. Você pode pedir permissão, ler o recado reservado ou simplesmente devolver o objeto.' } },
  fatos: { 'ms-segredo-consentimento': 'Elke autorizou contar apenas a Ida em particular', 'ms-segredo-recolheu-caixa': 'a caixa voltou a ficar fechada, longe da roda' },
  memoria: {
    'ms-segredo-ida': { 'ms-segredo-contou-com-cuidado': { de: 'Mama hat mir gezeigt, wie sie die Füchse faltet. Danke, dass Sie es nur mir erzählt haben.', pt: 'Mamãe me mostrou como dobra as raposinhas. Obrigada por contar só a mim.' } },
    'ms-segredo-elke': {
      'ms-segredo-guardou': { de: 'Der kleine Fuchs ist bei Ihnen gut aufgehoben. Danke, dass das unter uns geblieben ist.', pt: 'A raposinha está em boas mãos com você. Obrigada por manter isso entre nós.' },
      'ms-segredo-devolveu': { de: 'Danke, dass Sie mir die Schachtel einfach zurückgebracht haben. Das hat mir gutgetan.', pt: 'Obrigada por simplesmente devolver a caixinha para mim. Isso me fez bem.' },
    },
  },
  fim: 'Você decidiu como lidar com a confiança de Elke. Encontre a consequência em Pessoas → Quem lembra de você e, se ganhou uma dobradura, na Bolsa.',
}
