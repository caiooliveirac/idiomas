// #427: dois favores e um endereço antigo. A região do nó é o lugar do
// PRÓXIMO ato, não a localização do avatar. A aresta de custódia anuncia
// esse destino; estrada, atlas e trem não executam nenhuma aresta.
import type { ItemDef } from '../items'
import type { PilotLine, LineVariant } from '../pilotLines'
import type { Edge, QuestDef, QNode } from '../quest'
import type { StoryPack } from '../stories'

export const TRAVESSIA_ID = 'travessia-saint-claire'
export const TRAVESSIA_ITEMS = { caixa: 'tsc-caixote-odile', pote: 'tsc-pote-mirabelles' } as const
export const TRAVESSIA_FLAGS = { engano: 'tsc-endereco-antigo', corrigido: 'tsc-endereco-corrigido', odile: 'tsc-odile-recebeu', marcel: 'tsc-marcel-ajudou', yilmaz: 'tsc-yilmaz-recebeu' } as const
const I = TRAVESSIA_ITEMS, F = TRAVESSIA_FLAGS
const DE = 'de-altstadt', FR = 'fr-saint-claire'

// Referências ao elenco da #425, NÃO novas fichas/rotinas. Permitem ler o
// roteiro também na base anterior à integração do elenco francês.
export const TRAVESSIA_PESSOAS = {
  'sc-odile': { nome: 'Odile', papel: 'Feirante de Saint-Claire', lingua: 'fr' },
  'sc-marcel': { nome: 'Marcel', papel: 'Café des Tilleuls', lingua: 'fr' },
  lucie: { nome: 'Lucie', papel: 'Padaria de Saint-Claire', lingua: 'fr' },
} as const

const items: ItemDef[] = [
  { id: I.caixa, kind: 'objeto', nome: 'Kiste für Odile', glosa: 'Caixote de etiquetas de cerâmica para Odile', origem: 'frau-yilmaz', usos: [TRAVESSIA_ID], raridade: 'comum', protegido: true, unico: true },
  { id: I.pote, kind: 'objeto', nome: 'Pot de mirabelles', glosa: 'Pote de geleia de mirabelas para Frau Yilmaz', origem: 'sc-odile', usos: [TRAVESSIA_ID], raridade: 'comum', protegido: true, unico: true },
]

const H = (...a: NonNullable<QNode['ajuda']>) => a
const variant = (fala: string, glosa: string, ensina: string[], pergunta: string, opcoes: string[], certa: number, porque: string[]): LineVariant =>
  ({ fala, glosa, ensina, pergunta, opcoes, certa, porque })
const line = (id: string, npc: string, lingua: 'de' | 'fr', A0: LineVariant, B1: LineVariant): PilotLine =>
  ({ id, npc, lingua, modalidade: 'ler', nivel: { A0, B1 } })

export const TRAVESSIA_LINES: PilotLine[] = [
  line('tsc-retirar', 'frau-yilmaz', 'de',
    variant('Ein Paket für Odile, nicht für mich. Sie ist in Saint-Claire, auf dem Markt. Bringen Sie es ihr, bitte!', 'Uma encomenda para Odile, não para mim. Ela está em Saint-Claire, na feira. Leve para ela, por favor!', ['de.A0.saudar', 'de.A1.onde'],
      'Para quem é o caixote?', ['Para Yilmaz, em Freiburg', 'Para Odile, em Saint-Claire', 'Para o motorista do trem'], 1,
      ['Yilmaz diz “nicht für mich”: não é para ela.', 'Isso: “für Odile” e “in Saint-Claire”.', 'Não há motorista nem trem no pedido.']),
    variant('Beim Abladen ist eine Kiste mit Keramikschildern bei mir gelandet. Eigentlich gehört sie Odile auf dem Markt in Saint-Claire. Könnten Sie sie ihr bringen? Ob zu Fuß oder mit dem Zug, ist egal.', 'Ao descarregar, um caixote de placas de cerâmica veio parar comigo. Na verdade pertence a Odile, na feira de Saint-Claire. Poderia levá-lo a ela? Tanto faz a pé ou de trem.', ['de.B1.relato', 'de.A1.pedir'],
      'O que aconteceu com a encomenda?', ['Yilmaz comprou cerâmica para decorar a estação', 'Odile pediu a Yilmaz que vendesse as placas', 'O caixote chegou à banca errada e deve ser entregue a Odile'], 2,
      ['Ela não comprou a caixa; “bei mir gelandet” indica que foi parar com ela.', 'As placas pertencem a Odile; não estão à venda em Freiburg.', 'Isso: “eigentlich gehört sie Odile” esclarece a destinatária.'])),
  line('tsc-endereco', 'lucie', 'fr',
    variant('Ce n’est pas pour moi. Odile travaille au marché, pas ici.', 'Não é para mim. Odile trabalha na feira, não aqui.', ['fr.A0.lugares', 'fr.A1.onde'],
      'O que Lucie explica?', ['Odile trabalha na feira', 'Odile trabalha na padaria', 'Odile saiu de Saint-Claire'], 0,
      ['Isso: “au marché”.', '“Pas ici” indica que não é aqui.', 'Ela não diz que Odile saiu da cidade.']),
    variant('Cette ancienne étiquette prête à confusion : le kiosque servait autrefois de dépôt. Ces panneaux ne sont pas pour la boulangerie. Demandez à Odile au marché, ou à Marcel au café des Tilleuls.', 'Esta etiqueta antiga dá margem a confusão: o quiosque antigamente servia de depósito. Estas placas não são para a padaria. Pergunte a Odile na feira ou a Marcel no Café des Tilleuls.', ['fr.A1.onde', 'fr.B1.tempo'],
      'Por que a etiqueta levou ao lugar errado?', ['O café mudou para Freiburg', 'O quiosque era um antigo depósito; o destino não é a padaria', 'Lucie comprou as placas'], 1,
      ['O café continua em Saint-Claire.', 'Isso: “autrefois de dépôt” e “pas pour la boulangerie”.', 'Lucie nega que sejam para a padaria.'])),
  line('tsc-corrigir', 'sc-odile', 'fr',
    variant('Odile : au marché, près de la fontaine. Si je suis absente, laissez le colis au café chez Marcel.', 'Odile: na feira, perto da fonte. Se eu estiver ausente, deixe o pacote no café com Marcel.', ['fr.A1.onde', 'fr.A0.lugares'],
      'Qual é a alternativa se Odile estiver fora?', ['Deixar na estação', 'Voltar com a caixa para Freiburg', 'Deixar com Marcel no café'], 2,
      ['A estação não é mencionada.', 'A caixa deve ficar em Saint-Claire.', 'Isso: “au café chez Marcel”.']),
    variant('Nouvelle adresse : mon étal donne sur la fontaine. En mon absence, Marcel est chargé de réceptionner mes colis au café. Il a aussi le pot destiné à Frau Yilmaz. — Odile', 'Novo endereço: minha banca dá para a fonte. Na minha ausência, Marcel está encarregado de receber minhas encomendas no café. Ele também tem o pote destinado a Frau Yilmaz. — Odile', ['fr.A1.onde', 'fr.B1.tempo'],
      'O que Marcel está autorizado a fazer?', ['Receber a encomenda e entregar o pote para Yilmaz', 'Devolver a encomenda ao correio', 'Guardar o pote só para ele'], 0,
      ['Isso: “réceptionner mes colis” e “le pot destiné à Frau Yilmaz”.', 'Não fala em correio.', 'O pote é para Yilmaz.'])),
  line('tsc-odile', 'sc-odile', 'fr',
    variant('Ah, mes étiquettes ! Merci. Ce pot de confiture est pour Frau Yilmaz. Vous pouvez le lui apporter ?', 'Ah, minhas etiquetas! Obrigada. Este pote de geleia é para Frau Yilmaz. Pode levá-lo a ela?', ['fr.A0.saudar', 'fr.A0.origem'],
      'O que Odile pede em troca?', ['Levar mais etiquetas da feira', 'Levar um pote de geleia a Yilmaz', 'Ficar com a geleia'], 1,
      ['As etiquetas já chegaram.', 'Isso: “pour Frau Yilmaz”.', 'O pote tem destinatária.']),
    variant('Enfin mes étiquettes en céramique ! Le fournisseur a interverti les adresses. J’avais promis à votre feirante un pot de confiture de mirabelles ; si vous repassez par Freiburg, pourriez-vous le lui remettre ?', 'Enfim minhas etiquetas de cerâmica! O fornecedor trocou os endereços. Eu tinha prometido à sua feirante um pote de geleia de mirabelas; se passar novamente por Freiburg, poderia entregá-lo a ela?', ['fr.B1.tempo', 'fr.A2.bilhete'],
      'Que favor Odile pede agora?', ['Cobrar o fornecedor pela troca dos endereços', 'Vender a geleia em Saint-Claire', 'Entregar a Yilmaz o pote que Odile havia prometido'], 2,
      ['Ela explica o engano, não pede cobrança.', 'O pote já foi prometido.', 'Isso: “j’avais promis” e “le lui remettre”.'])),
  line('tsc-marcel', 'sc-marcel', 'fr',
    variant('Odile m’a laissé un pot pour Frau Yilmaz. Laissez la caisse ici, s’il vous plaît. Prenez le pot. — Marcel', 'Odile me deixou um pote para Frau Yilmaz. Deixe o caixote aqui, por favor. Leve o pote. — Marcel', ['fr.A0.origem', 'fr.A1.onde'],
      'Qual é a combinação com Marcel?', ['Deixar o caixote e levar o pote a Freiburg', 'Levar caixote e pote de volta', 'Pagar pelo pote'], 0,
      ['Isso: “laissez la caisse”, “prenez le pot”.', 'O caixote fica no café para Odile.', 'Não há preço.']),
    variant('Odile m’a confié ce pot de mirabelles pour son amie de Freiburg. Déposez sa caisse dans le casier des livraisons ; je la lui remettrai. Le pot vous attend dans le compartiment du haut. — Marcel', 'Odile me confiou este pote de mirabelas para a amiga de Freiburg. Deposite o caixote dela no armário de entregas; eu o entregarei a ela. O pote espera você no compartimento de cima. — Marcel', ['fr.B1.tempo', 'fr.A2.bilhete'],
      'Como a entrega pode ser concluída sem esperar Odile?', ['Deixar tudo no quiosque antigo', 'Pôr a caixa no armário do café e retirar o pote de cima', 'Aguardar o fornecedor'], 1,
      ['O quiosque é o endereço antigo.', 'Isso: “casier des livraisons” e “compartiment du haut”.', 'Marcel está encarregado da entrega.'])),
  line('tsc-fechar', 'frau-yilmaz', 'de',
    variant('Oh, Marmelade von Odile! Danke! Das ist für mich, oder?', 'Ah, geleia de Odile! Obrigada! É para mim, não é?', ['de.A0.saudar', 'de.A1.pedir'],
      'Quem recebe o pote?', ['O fornecedor', 'Frau Yilmaz', 'O viajante'], 1,
      ['Ela agradece a Odile.', 'Isso: “für mich”.', 'O pedido foi para Yilmaz.']),
    variant('Das sind ja Mirabellen! Odile hatte mir das Glas schon vor Wochen versprochen. Wie schön, dass die Kiste endlich richtig angekommen ist. Danke, dass Sie den Umweg für uns gemacht haben.', 'São mirabelas! Odile havia me prometido o pote semanas atrás. Que bom que o caixote finalmente chegou ao lugar certo. Obrigada por ter feito esse desvio por nós.', ['de.B1.relato', 'de.A1.pedir'],
      'Por que Yilmaz está contente?', ['O pote chegou e a encomenda encontrou a destinatária', 'Agora pode vender as placas de Odile', 'O pote era uma encomenda da padaria'], 0,
      ['Isso: a promessa cumprida e a caixa entregue.', 'As placas ficaram em Saint-Claire.', 'O pote pertence a Yilmaz, não à padaria.'])),
]

export const travessiaLineFor = (edge: string) => TRAVESSIA_LINES.find(l => l.id === edge.replace(/-ajuda$/, ''))
function comFala(e: Edge): Edge[] {
  const l = travessiaLineFor(e.id)!
  const base = { ...e, op: e.op || e.id, desafio: { lingua: l.lingua, modalidade: l.modalidade, alvo: l.npc || e.id } }
  return [base, { ...base, id: e.id + '-ajuda', assistida: true }]
}

export function travessiaQuest(): QuestDef {
  const entrega = { acao: 'entregar' as const, para: 'volta', tomar: { [I.caixa]: 1 }, dar: { [I.pote]: 1 }, op: 'deixar-caixa', viagem: { de: FR, para: DE } }
  return {
    id: TRAVESSIA_ID, version: 1, titulo: 'A encomenda das mirabelas', casa: DE, inicio: 'pedido', fins: ['fim'],
    nos: [
      { id: 'pedido', regiao: DE, lugar: 'Freiburg · banca da Frau Yilmaz', checkpoint: true,
        objetivo: 'Na feira de Freiburg, um caixote chegou à banca errada. Fale com Frau Yilmaz ou leia seu recado na banca.',
        ajuda: H('Descubra de quem é a caixa.', 'Procure a banca de frutas de Frau Yilmaz.', 'Leia o destino na etiqueta antiga.', '“für Odile” = para Odile; “Markt” = feira.', 'Leve a caixa para Odile, em Saint-Claire. A viagem é livre.'),
        saidas: comFala({ id: 'tsc-retirar', acao: 'pegar', texto: 'Aceitar a encomenda de Frau Yilmaz', para: 'entrega', dar: { [I.caixa]: 1 }, viagem: { de: DE, para: FR } }) },
      { id: 'entrega', regiao: FR, lugar: 'Saint-Claire · Odile, Place du Marché', checkpoint: true,
        objetivo: 'Leve o caixote a Odile na Place du Marché, em Saint-Claire. Se ela estiver fora, Marcel recebe no Café des Tilleuls. A etiqueta antiga também aponta para o lado da padaria.',
        ajuda: H('A caixa pertence a Odile, não a Yilmaz.', 'Procure a banca de Odile ou o café de Marcel.', 'A banca fica na Place du Marché, junto à fonte.', '“Laissez la caisse” = deixe o caixote; “prenez le pot” = leve o pote.', 'Entregue a caixa a Odile ou no armário de Marcel e leve o pote de volta.'),
        saidas: [
          ...comFala({ ...entrega, id: 'tsc-odile', npc: 'sc-odile', texto: 'Entregar o caixote a Odile', marca: [F.odile] }),
          ...comFala({ ...entrega, id: 'tsc-marcel', texto: 'Entregar pelo Café de Marcel', marca: [F.odile, F.marcel] }),
          ...comFala({ id: 'tsc-endereco', acao: 'perguntar', texto: 'Seguir a etiqueta antiga até a padaria', para: 'pista', sem: [F.corrigido], marca: [F.engano] }),
        ] },
      { id: 'pista', regiao: FR, lugar: 'Saint-Claire · quiosque da Place du Marché', checkpoint: true,
        objetivo: 'Lucie não é a destinatária. O caixote continua na Bolsa. Leia a nova indicação deixada por Odile no quiosque.',
        ajuda: H('A caixa está intacta.', 'Vá ao quiosque da Place du Marché.', 'Procure a indicação da banca e do café.', '“en mon absence” = na minha ausência.', 'Odile está na feira; Marcel pode receber a caixa no café.'),
        saidas: comFala({ id: 'tsc-corrigir', acao: 'ler', texto: 'Ler o endereço corrigido de Odile', para: 'entrega', marca: [F.corrigido] }) },
      { id: 'volta', regiao: DE, lugar: 'Freiburg · Frau Yilmaz, Münsterplatz', checkpoint: true,
        objetivo: 'Odile recebeu a encomenda (em mãos ou pelo café). Leve o pote de mirabelas à Frau Yilmaz em Freiburg, por qualquer caminho.',
        ajuda: H('Agora a caixa ficou na França.', 'Volte à banca da Frau Yilmaz em Freiburg.', 'O pote de mirabelas pertence a ela.', '“Marmelade von Odile” = geleia de Odile.', 'Entregue o pote na banca de Yilmaz.'),
        saidas: comFala({ id: 'tsc-fechar', acao: 'entregar', texto: 'Entregar o pote a Frau Yilmaz', para: 'fim', tomar: { [I.pote]: 1 }, marca: [F.yilmaz] }) },
      { id: 'fim', regiao: DE, lugar: 'Freiburg · Münsterplatz', checkpoint: true,
        objetivo: 'Uma encomenda no lugar certo, uma amizade renovada. Frau Yilmaz e Odile agradecem o favor; volte a visitá-las quando quiser.', saidas: [] },
    ],
  }
}

export const TRAVESSIA_PACK: StoryPack = {
  id: TRAVESSIA_ID, items, npcs: {}, referencias: TRAVESSIA_PESSOAS,
  diario: [{ id: TRAVESSIA_ID, nome: 'A encomenda das mirabelas' }],
  story: id => id === TRAVESSIA_ID ? { id, def: travessiaQuest(), lineFor: travessiaLineFor, fim: 'Odile e Frau Yilmaz lembram do favor. Saint-Claire continua aberta a visitas.' } : null,
}
