// Ficção: três maneiras de aliviar um pequeno trabalho de casa, sem obrigar ninguém a aceitar ajuda.
import type { ItemDef } from '../../items'
import type { PilotLine } from '../../pilotLines'
import type { QuestDef } from '../../quest'
import type { Npc } from '../../stories'
import { FREIBURG, H, comAjuda, type MissaoDef } from './tipos'

const id = 'ms-vizinho'
const nome = 'Um canto para os vasos'
const { lingua, regiao } = FREIBURG
const npcs: Record<string, Npc> = {
  'ms-vizinho-marlene': { nome: 'Marlene Hager', papel: 'vizinha que cultiva ervas na janela', lingua },
  'ms-vizinho-oskar': { nome: 'Oskar Reuter', papel: 'morador do andar térreo', lingua },
}
const items: ItemDef[] = [
  { id: 'ms-vizinho-carrinho', kind: 'objeto', nome: 'Klappwagen', glosa: 'carrinho dobrável do armário de casa', origem: 'casa', usos: [id], raridade: 'comum', unico: true },
  { id: 'ms-vizinho-hortela', kind: 'lembranca', nome: 'Minzableger von Marlene', glosa: 'muda de hortelã de Marlene', origem: 'ms-vizinho-marlene', usos: [], raridade: 'comum', unico: true },
  { id: 'ms-vizinho-plaquinha', kind: 'lembranca', nome: 'Kräuterschild aus Ton', glosa: 'plaquinha de barro para ervas', origem: 'ms-vizinho-marlene', usos: [], raridade: 'incomum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: 'ms-vizinho-local', lingua, modalidade: 'ler', cena: 'recado de Marlene ao lado dos vasos no patamar',
    nivel: {
      A0: { fala: 'Bringen Sie bitte die kleinen Töpfe in den Hof. Nicht vor die Tür. Danke!', glosa: 'Leve os vasinhos para o pátio, por favor. Não em frente à porta. Obrigada!', ensina: ['de.A1.favor'],
        pergunta: 'Onde Marlene quer deixar os vasos?',
        opcoes: ['No pátio', 'Na frente da porta', 'No patamar da escada'], certa: 0,
        porque: ['„in den Hof“ indica que os vasos devem ir para o pátio.', '„nicht vor die Tür“ exclui o espaço em frente à porta.', 'Ela indica o pátio (Hof), não a escada (Treppe).'] },
      B1: { fala: 'Bringen Sie bitte die kleinen Töpfe vorsichtig in den Hof. Unter dem Vordach bleiben sie trocken, und niemand muss im Treppenhaus um die Töpfe herumgehen. Alles andere bleibt oben am Fenster.', glosa: 'Por favor, leve os vasinhos com cuidado para o pátio. Sob a cobertura ficam secos, e ninguém precisa desviar dos vasos na escada. O resto fica lá em cima, junto à janela.', ensina: ['de.A1.favor', 'de.A1.instrucoes'],
        pergunta: 'Quais vasos devem mudar de lugar, e para onde?',
        opcoes: ['Os pequenos, para o pátio coberto', 'Os grandes, para o pátio coberto', 'Todos, para junto da porta da escada'], certa: 0,
        porque: ['„die kleinen Töpfe“ são os pequenos; „unter dem Vordach“ é sob a cobertura.', '„Alles andere bleibt oben“: o resto fica em cima.', 'Marlene quer liberar a escada, não ocupar a frente da porta.'] },
    },
  },
  {
    id: 'ms-vizinho-convidar', npc: 'ms-vizinho-oskar', lingua, modalidade: 'falar', cena: 'Oskar está livre por alguns minutos, mas tem outros compromissos',
    nivel: {
      A0: { fala: 'Hallo! Ich habe zehn Minuten Zeit. Was ist los?', glosa: 'Olá! Tenho dez minutos. O que foi?', ensina: ['de.A1.favor'],
        pergunta: 'Peça a Oskar ajuda para levar os vasos de Marlene ao pátio.',
        opcoes: ['Könnten Sie mir bitte mit den Töpfen helfen? Sie müssen in den Hof.', 'Bitte, bringen Sie die Töpfe zu mir nach Hause.', 'Danke, ich brauche keine Hilfe.'], certa: 0,
        opcoesGlosa: ['O senhor poderia me ajudar com os vasos, por favor? Eles precisam ir para o pátio.', 'Por favor, leve os vasos para a minha casa.', 'Obrigado, não preciso de ajuda.'],
        porque: ['„mir … helfen“ pede ajuda; „in den Hof“ indica o destino.', 'A sua casa não é o lugar combinado para os vasos.', 'Você recusa ajuda em vez de fazer o pedido.'] },
      B1: { fala: 'Guten Tag! Ich hätte noch zehn Minuten, bevor ich losmuss. Brauchen Sie Hilfe mit den Töpfen von Marlene?', glosa: 'Bom dia! Ainda teria dez minutos antes de precisar sair. Precisa de ajuda com os vasos de Marlene?', ensina: ['de.A1.favor', 'de.B1.negociar'],
        pergunta: 'Proponha dividir o trabalho, respeitando o tempo dele.',
        opcoes: ['Könnten Sie die Hälfte der Töpfe in den Hof tragen? Ich nehme die andere Hälfte. Einverstanden?', 'Würden Sie alle Töpfe morgen früh abholen? Ich bin dann nicht da.', 'Einverstanden, Marlene soll die Töpfe allein nach oben tragen.'], certa: 0,
        opcoesGlosa: ['O senhor levaria metade dos vasos para o pátio? Eu levo a outra metade. Combinado?', 'O senhor buscaria todos os vasos amanhã cedo? Não estarei aqui.', 'Combinado, Marlene que leve os vasos sozinha para cima.'],
        porque: ['„die Hälfte“ divide a tarefa e „Einverstanden?“ confere se ele aceita.', 'Oskar ofereceu dez minutos agora, não um favor amanhã.', 'Você devolve todo o trabalho a Marlene e ainda troca o destino.'] },
    },
  },
  {
    id: 'ms-vizinho-emprestar', npc: 'ms-vizinho-marlene', lingua, modalidade: 'falar', cena: 'Marlene vê o carrinho dobrável que você guarda no armário do prédio',
    nivel: {
      A0: { fala: 'Ihr Wagen ist praktisch! Kann ich ihn ausleihen?', glosa: 'Seu carrinho é prático! Posso pegá-lo emprestado?', ensina: ['de.A1.emprestar'],
        pergunta: 'Empreste o carrinho até amanhã.',
        opcoes: ['Ja, gern! Morgen bitte zurück.', 'Ja, gern! Sie können ihn behalten.', 'Leider nicht. Ich brauche ihn heute.'], certa: 0,
        opcoesGlosa: ['Sim, com prazer! Amanhã de volta, por favor.', 'Sim, com prazer! Pode ficar com ele.', 'Infelizmente não. Preciso dele hoje.'],
        porque: ['„morgen zurück“ combina a devolução para amanhã.', '„Sie können ihn behalten“ dá o carrinho de presente, não empresta.', 'Você não está emprestando o carrinho nessa resposta.'] },
      B1: { fala: 'Mit Ihrem Klappwagen könnte ich die kleinen Töpfe selbst in den Hof bringen. Dürfte ich ihn bis morgen ausleihen? Ich stelle ihn gleich nach Gebrauch wieder in den Schrank.', glosa: 'Com o seu carrinho dobrável, eu poderia levar os vasinhos ao pátio sozinha. Poderia pegá-lo emprestado até amanhã? Vou colocá-lo de volta no armário logo após o uso.', ensina: ['de.A1.emprestar', 'de.A1.porque'],
        pergunta: 'Aceite o empréstimo e explique quando vai precisar do carrinho.',
        opcoes: ['Gern. Bringen Sie ihn bitte bis morgen zurück, weil ich ihn morgen zum Einkaufen brauche.', 'Gern. Bringen Sie ihn erst nächste Woche zurück, weil ich im Urlaub bin.', 'Nein, aber Sie können ihn mir abkaufen.'], certa: 0,
        opcoesGlosa: ['Com prazer. Devolva-o até amanhã, por favor, porque amanhã preciso dele para fazer compras.', 'Com prazer. Devolva-o só na semana que vem, porque estou de férias.', 'Não, mas a senhora pode comprá-lo de mim.'],
        porque: ['„bis morgen zurück“ fixa o prazo; „weil“ introduz o motivo.', '„nächste Woche“ muda o combinado para a semana que vem.', '„abkaufen“ propõe venda, não empréstimo.'] },
    },
  },
]

const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'ms-vizinho-inicio',
  fins: ['ms-vizinho-fim-proprio', 'ms-vizinho-fim-juntos', 'ms-vizinho-fim-emprestimo'],
  nos: [
    { id: 'ms-vizinho-inicio', regiao, lugar: 'casa', checkpoint: true,
      objetivo: 'Marlene, do andar de cima, precisa tirar seis vasinhos do patamar da escada. Ela deixou um recado ao lado deles. Oskar está pelo térreo. Seu carrinho dobrável, se você quiser emprestá-lo, fica guardado no armário comum.',
      ajuda: H('Libere a escada sem estragar as plantas.', 'O recado diz onde Marlene quer os vasos; Oskar pode dar uma mão.', 'O carrinho do armário é uma alternativa para Marlene fazer o serviço no ritmo dela.', 'Topf = vaso; Hof = pátio; ausleihen = pegar emprestado.', 'Leia o recado, peça ajuda a Oskar ou combine o empréstimo do carrinho.'),
      saidas: [
        ...comAjuda({ acao: 'ler', texto: 'Ler o recado e organizar o trabalho por conta própria', para: 'ms-vizinho-proprio' }, lines[0], 'entender destino e instrução doméstica'),
        ...comAjuda({ acao: 'perguntar', texto: 'Pedir a Oskar que divida o trabalho com você', para: 'ms-vizinho-juntos' }, lines[1], 'pedido de ajuda e acordo de tempo'),
        { id: 'ms-vizinho-buscar-carrinho', acao: 'pegar', texto: 'Conferir seu carrinho dobrável no armário e pegá-lo para emprestar', para: 'ms-vizinho-carrinho', dar: { 'ms-vizinho-carrinho': 1 } },
        { id: 'ms-vizinho-encostar', acao: 'trabalhar', texto: 'Encostar os vasinhos na porta do térreo, para liberar a escada logo', para: 'ms-vizinho-falha', sem: ['ms-vizinho-passagem-livre'] },
      ],
    },
    { id: 'ms-vizinho-falha', regiao, lugar: 'casa',
      objetivo: 'A porta do térreo abre para fora. Um vaso fica no caminho da folha da porta. Você o segura antes que caia; a escada ainda não está livre.',
      ajuda: H('Nenhum vaso quebrou.', 'Afaste-os da porta, para perto do banco do patamar.', 'A solução precisa liberar tanto a porta quanto a escada.', 'Tür = porta; Hof = pátio.', 'Recoloque os vasinhos junto ao banco e escolha outro modo de ajudar.'),
      saidas: [{ id: 'ms-vizinho-desobstruir', acao: 'trabalhar', texto: 'Afastar os vasos da porta e voltar ao recado de Marlene', para: 'ms-vizinho-inicio', marca: ['ms-vizinho-passagem-livre'] }],
    },
    { id: 'ms-vizinho-proprio', regiao, lugar: 'casa',
      objetivo: 'O recado aponta o canto coberto do pátio. Marlene deixou uma muda de hortelã ali para agradecer a quem fizesse as viagens.',
      ajuda: H('Faça as viagens com os vasos pequenos.', 'O canto fica sob a cobertura do pátio.', 'Deixe as plantas grandes na janela.', 'Unter dem Vordach = sob a cobertura.', 'Leve só os seis vasinhos ao pátio e retire a muda de agradecimento.'),
      saidas: [{ id: 'ms-vizinho-levar', acao: 'trabalhar', texto: 'Levar os seis vasinhos ao pátio e recolher a muda de hortelã', para: 'ms-vizinho-fim-proprio', op: 'ms-vizinho-fecho', dar: { 'ms-vizinho-hortela': 1 }, lembra: { npc: 'ms-vizinho-marlene', fato: 'ms-vizinho-fez' } }],
    },
    { id: 'ms-vizinho-juntos', regiao, lugar: 'casa',
      objetivo: 'Oskar aceitou dividir o trabalho. Três vasos para cada um, e ainda sobra tempo para ele sair. Se precisar, você também pode terminar por conta própria.',
      ajuda: H('Cumpra o acordo com Oskar.', 'Vocês vão ao pátio, não ao apartamento.', 'A metade para cada um não exige outra ferramenta.', 'Die Hälfte = a metade.', 'Levem juntos os vasinhos ao canto coberto.'),
      saidas: [
        { id: 'ms-vizinho-dividir', acao: 'combinar', texto: 'Levar os vasos juntos e deixar a passagem livre', npc: 'ms-vizinho-oskar', para: 'ms-vizinho-fim-juntos', lembra: { npc: 'ms-vizinho-oskar', fato: 'ms-vizinho-dividiu' } },
        { id: 'ms-vizinho-sem-oskar', acao: 'examinar', texto: 'Liberar Oskar do favor e voltar ao recado', para: 'ms-vizinho-inicio' },
      ],
    },
    { id: 'ms-vizinho-carrinho', regiao, lugar: 'casa',
      objetivo: 'Emprestar o carrinho deixa Marlene livre para organizar os vasos do jeito dela. Se ela sair ou você não estiver com o carrinho, ainda pode ajudar pelo recado.',
      ajuda: H('Combine o empréstimo, não uma doação.', 'Mostre o carrinho a Marlene.', 'Diga até quando ela pode usá-lo.', 'Bis morgen = até amanhã; zurück = de volta.', 'Confirme que ela pode usar o carrinho e devolvê-lo até amanhã.'),
      saidas: [
        ...comAjuda({ acao: 'entregar', texto: 'Emprestar o carrinho a Marlene e combinar a devolução', para: 'ms-vizinho-fim-emprestimo', op: 'ms-vizinho-fecho', tomar: { 'ms-vizinho-carrinho': 1 }, dar: { 'ms-vizinho-plaquinha': 1 }, lembra: { npc: 'ms-vizinho-marlene', fato: 'ms-vizinho-emprestou' } }, lines[2], 'emprestar um objeto e combinar devolução'),
        { id: 'ms-vizinho-guardar-carrinho', acao: 'examinar', texto: 'Deixar o empréstimo para outra ocasião e voltar ao recado', para: 'ms-vizinho-inicio' },
      ],
    },
    { id: 'ms-vizinho-fim-proprio', regiao, lugar: 'casa', objetivo: 'Os seis vasos estão no pátio, e a escada está livre. Junto à sua muda de hortelã, Marlene deixou um agradecimento.', saidas: [] },
    { id: 'ms-vizinho-fim-juntos', regiao, lugar: 'casa', objetivo: 'Seis vasos, duas viagens a dois. Oskar se despede a tempo do compromisso e fica contente por vocês terem dividido o trabalho.', saidas: [] },
    { id: 'ms-vizinho-fim-emprestimo', regiao, lugar: 'casa', objetivo: 'Marlene arruma os vasos com o carrinho, devolve-o ao armário após o uso e oferece uma das plaquinhas de barro que usa para marcar as ervas.', saidas: [] },
  ],
}

export const VIZINHO: MissaoDef = {
  id, nome, tipo: 'Ajudar vizinho', grupo: 'Gente e conversa', ...FREIBURG, def, items, npcs, lines,
  finais: { 'ms-vizinho-fim-proprio': 'Ler o recado e levar os vasos', 'ms-vizinho-fim-juntos': 'Dividir o favor com Oskar', 'ms-vizinho-fim-emprestimo': 'Emprestar o carrinho a Marlene' },
  recompensas: 'Muda de hortelã, gratidão de Oskar ou plaquinha de barro, conforme a ajuda.',
  falhas: { 'ms-vizinho-falha': { aconteceu: 'Os vasos atrapalham a abertura da porta. Nenhum quebrou.', reparo: 'Afaste os vasos e volte ao recado. Há espaço no pátio coberto.' } },
  fatos: { 'ms-vizinho-passagem-livre': 'os vasos foram afastados da porta' },
  memoria: {
    'ms-vizinho-marlene': {
      'ms-vizinho-fez': { de: 'Die Töpfe stehen jetzt wunderbar im Hof. Danke fürs Tragen!', pt: 'Os vasos estão muito bem no pátio agora. Obrigada por carregá-los!' },
      'ms-vizinho-emprestou': { de: 'Mit Ihrem Wagen ging das ganz leicht. Er steht wieder im Schrank.', pt: 'Com seu carrinho foi bem fácil. Ele está de volta no armário.' },
    },
    'ms-vizinho-oskar': { 'ms-vizinho-dividiu': { de: 'Zu zweit ging das schnell. Beim nächsten Mal helfe ich gern wieder.', pt: 'A dois foi rápido. Da próxima vez ajudo de novo com prazer.' } },
  },
  fim: 'A escada ficou livre. Confira sua lembrança na Bolsa ou o agradecimento em Pessoas → Quem lembra de você.',
}
