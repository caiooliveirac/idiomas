// Ficção contemporânea: os programas do ensaio de sopros. Uma entrega, dois comprovantes.
import type { ItemDef } from '../../items'
import type { PilotLine } from '../../pilotLines'
import type { QuestDef } from '../../quest'
import type { Npc } from '../../stories'
import { FREIBURG, H, comAjuda, type MissaoDef } from './tipos'

const id = 'ms-entrega'
const nome = 'Os programas do coreto'
const { lingua, regiao } = FREIBURG
const npcs: Record<string, Npc> = {
  'ms-entrega-nora': { nome: 'Nora Eberle', papel: 'impressora de pequenos concertos', lingua },
  'ms-entrega-hannes': { nome: 'Hannes Vetter', papel: 'organizador do ensaio de sopros', lingua },
}
const items: ItemDef[] = [
  { id: 'ms-entrega-pacote', kind: 'objeto', nome: 'Paket mit Konzertprogrammen', glosa: 'pacote de programas do concerto', origem: 'ms-entrega-nora', usos: [id], raridade: 'comum', unico: true, protegido: true },
  { id: 'ms-entrega-broche', kind: 'lembranca', nome: 'Anstecker der Bläsergruppe', glosa: 'broche da banda de sopros', origem: 'ms-entrega-hannes', usos: [], raridade: 'incomum', unico: true },
  { id: 'ms-entrega-gravura', kind: 'lembranca', nome: 'Illustriertes Konzertprogramm', glosa: 'programa ilustrado do coreto', origem: 'stadtgarten', usos: [], raridade: 'incomum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: 'ms-entrega-confirmar', npc: 'ms-entrega-hannes', lingua, modalidade: 'falar', cena: 'organizador conferindo as entregas do ensaio',
    nivel: {
      A0: { fala: 'Guten Tag! Was haben Sie da?', glosa: 'Bom dia! O que o senhor tem aí?', ensina: ['de.A0.saudar'],
        pergunta: 'Confirme se os programas são para a banda de sopros.',
        opcoes: ['Guten Tag! Sind die Programme für Ihre Bläsergruppe?', 'Guten Tag! Haben Sie Programme für mich?', 'Guten Tag! Sind die Programme für das Café?'], certa: 0,
        opcoesGlosa: ['Bom dia! Os programas são para a sua banda de sopros?', 'Bom dia! O senhor tem programas para mim?', 'Bom dia! Os programas são para o café?'],
        porque: ['Você pergunta se a banda dele é a destinatária: „für Ihre Bläsergruppe“.', 'Você pede programas para si, em vez de confirmar a entrega.', 'Você pergunta pelo café, não pela banda.'] },
      B1: { fala: 'Guten Tag! Es kommt heute einiges an. Uns fehlt allerdings noch das Paket mit den Programmen für den Auftritt. Was bringen Sie?', glosa: 'Bom dia! Hoje chegam muitas coisas. Mas ainda faltam os programas da apresentação. O que o senhor traz?', ensina: ['de.A1.falta', 'de.A1.datas'],
        pergunta: 'Confirme o destino antes de passar o pacote de Nora.',
        opcoes: ['Ich bringe ein Paket von Nora Eberle. Ist es für Ihre Bläsergruppe bestimmt?', 'Ich habe ein Paket für Nora Eberle gesucht. Haben Sie es bekommen?', 'Ich bringe ein Paket von der Bläsergruppe. Ist es für Nora Eberle bestimmt?'], certa: 0,
        opcoesGlosa: ['Trago um pacote de Nora Eberle. É destinado à sua banda de sopros?', 'Procurei um pacote para Nora Eberle. O senhor o recebeu?', 'Trago um pacote da banda de sopros. É destinado a Nora Eberle?'],
        porque: ['„von Nora“ indica a remetente; „für Ihre Bläsergruppe“ confirma o destinatário.', '„gesucht“ indica que você estava procurando o pacote, mas ele já está com você.', 'Você inverte a origem (von) e o destino (für).'] },
    },
  },
  {
    id: 'ms-entrega-etiqueta', lingua, modalidade: 'ler', cena: 'etiqueta na embalagem e indicação de entrega',
    nivel: {
      A0: { fala: 'Für die Bläsergruppe. Stadtgarten: in die blaue Box. Nicht ins Café!', glosa: 'Para a banda de sopros. Stadtgarten: na caixa azul. Não no café!', ensina: ['de.A0.cores', 'de.A1.datas'],
        pergunta: 'Onde deixar o pacote se não entregar em mãos?',
        opcoes: ['Na caixa azul do Stadtgarten', 'Na caixa verde do Stadtgarten', 'No café'], certa: 0,
        porque: ['„in die blaue Box“ é para dentro da caixa azul.', '„blau“ é azul; verde seria „grün“.', '„Nicht ins Café“ exclui a entrega no café.'] },
      B1: { fala: 'Für die Bläsergruppe, nicht für das Café am Platz. Falls Hannes beim Proben ist, dürfen Sie das Paket in die blaue Box neben der Tür zum Pavillon legen. Dort liegt auch ein Exemplar zum Mitnehmen.', glosa: 'Para a banda de sopros, não para o café da praça. Se Hannes estiver ensaiando, o senhor pode colocar o pacote na caixa azul ao lado da porta do pavilhão. Lá também há um exemplar para levar.', ensina: ['de.A1.onde', 'de.A1.datas'],
        pergunta: 'Qual é o destino autorizado enquanto Hannes ensaia?',
        opcoes: ['Caixa azul junto à porta do pavilhão', 'Caixa azul dentro do café', 'Porta do pavilhão, mas só se Hannes estiver ali'], certa: 0,
        porque: ['„neben der Tür zum Pavillon“ localiza a caixa; „dürfen“ permite a entrega.', 'O texto diz que o pacote não é para o café.', '„Falls Hannes beim Proben ist“ permite a entrega justamente na ausência dele.'] },
    },
  },
]

const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'ms-entrega-inicio', fins: ['ms-entrega-maos', 'ms-entrega-caixa-fim'],
  nos: [
    { id: 'ms-entrega-inicio', regiao, lugar: 'muensterplatz', checkpoint: true,
      objetivo: 'Nora imprimiu os programas para um ensaio no Stadtgarten. Na praça, ela deixou um pacote identificado para você levar ao grupo.',
      ajuda: H('Recolha o pacote antes de sair.', 'A mesa de Nora está na Münsterplatz.', 'O pacote tem a etiqueta da banda.', 'Paket = pacote; für = para.', 'Pegue o pacote e siga para o Stadtgarten.'),
      saidas: [{ id: 'ms-entrega-recolher', acao: 'pegar', texto: 'Recolher o pacote de Nora e seguir para o Stadtgarten', para: 'ms-entrega-triagem', dar: { 'ms-entrega-pacote': 1 } }],
    },
    { id: 'ms-entrega-triagem', regiao, lugar: 'stadtgarten', checkpoint: true,
      objetivo: 'Há um café com música e um pavilhão de ensaio. Como você vai confirmar o destinatário dos programas?',
      ajuda: H('Confirme o destinatário antes de entregar.', 'Procure Hannes no pavilhão ou examine a etiqueta.', 'A etiqueta distingue a banda do café.', 'Bläsergruppe = banda de sopros; blau = azul.', 'Pergunte a Hannes ou leia a etiqueta e procure a caixa azul.'),
      saidas: [
        ...comAjuda({ acao: 'perguntar', texto: 'Confirmar com Hannes, o organizador', para: 'ms-entrega-pessoal' }, lines[0], 'confirmar destinatário'),
        ...comAjuda({ acao: 'ler', texto: 'Ler a etiqueta e localizar a caixa de entregas', para: 'ms-entrega-caixa' }, lines[1], 'ler destino de entrega'),
        { id: 'ms-entrega-destino-errado', acao: 'entregar', texto: 'Tentar entregar no café com música', para: 'ms-entrega-falha', sem: ['ms-entrega-reparada'] },
      ],
    },
    { id: 'ms-entrega-falha', regiao, lugar: 'cafe',
      objetivo: 'O café não encomendou programas. A atendente recusa o pacote e o devolve intacto.',
      ajuda: H('O pacote não se perdeu.', 'Volte ao pavilhão no Stadtgarten.', 'Os programas são da banda, não do café.', 'Nicht für das Café = não é para o café.', 'Recolha o pacote recusado e confirme o destinatário.'),
      saidas: [{ id: 'ms-entrega-reparar', acao: 'pegar', texto: 'Recolher o pacote recusado e voltar ao pavilhão', para: 'ms-entrega-triagem', marca: ['ms-entrega-reparada'] }],
    },
    { id: 'ms-entrega-pessoal', regiao, lugar: 'stadtgarten',
      objetivo: 'Hannes confirmou que é para o grupo. Entregue em mãos ou, se ele voltar para o ensaio, use a instrução da etiqueta.',
      ajuda: H('O destinatário foi confirmado.', 'Entregue a Hannes ou consulte a etiqueta.', 'O pacote ainda está na sua bolsa.', 'Die Programme = os programas.', 'Passe o pacote a Hannes; a caixa autorizada também serve.'),
      saidas: [
        { id: 'ms-entrega-em-maos', acao: 'entregar', texto: 'Entregar pessoalmente a Hannes', npc: 'ms-entrega-hannes', para: 'ms-entrega-maos', op: 'ms-entrega-fecho', tomar: { 'ms-entrega-pacote': 1 }, dar: { 'ms-entrega-broche': 1 }, lembra: { npc: 'ms-entrega-hannes', fato: 'ms-entrega-pessoal-feita' } },
        { id: 'ms-entrega-voltar-etiqueta', acao: 'examinar', texto: 'Voltar à etiqueta para usar a caixa autorizada', para: 'ms-entrega-triagem' },
      ],
    },
    { id: 'ms-entrega-caixa', regiao, lugar: 'stadtgarten',
      objetivo: 'A caixa azul do pavilhão está identificada. O grupo deixou exemplares ilustrados para quem faz a entrega por ali.',
      ajuda: H('Deixe os programas no lugar autorizado.', 'A caixa fica ao lado da porta do pavilhão.', 'A caixa tem a cor azul indicada no pacote.', 'Neben der Tür = ao lado da porta.', 'Deposite o pacote na caixa azul e pegue o exemplar de agradecimento.'),
      saidas: [{ id: 'ms-entrega-depositar', acao: 'entregar', texto: 'Depositar o pacote e pegar o programa ilustrado', para: 'ms-entrega-caixa-fim', op: 'ms-entrega-fecho', tomar: { 'ms-entrega-pacote': 1 }, dar: { 'ms-entrega-gravura': 1 }, lembra: { npc: 'ms-entrega-nora', fato: 'ms-entrega-caixa-feita' } }],
    },
    { id: 'ms-entrega-maos', regiao, lugar: 'stadtgarten', objetivo: 'Os músicos já têm os programas. Hannes prende um broche da banda na sua bolsa.', saidas: [] },
    { id: 'ms-entrega-caixa-fim', regiao, lugar: 'stadtgarten', objetivo: 'Entrega registrada na caixa azul. Você guarda um exemplar ilustrado do concerto.', saidas: [] },
  ],
}

export const ENTREGA: MissaoDef = {
  id, nome, tipo: 'Entrega', grupo: 'Afazeres e ofícios', ...FREIBURG, def, items, npcs, lines,
  finais: { 'ms-entrega-maos': 'Confirmar com Hannes e entregar em mãos', 'ms-entrega-caixa-fim': 'Ler a etiqueta e usar a caixa azul' },
  recompensas: 'Broche da banda ou programa ilustrado, além do agradecimento dos moradores.',
  falhas: { 'ms-entrega-falha': { aconteceu: 'O café não encomendou os programas. O pacote voltou intacto.', reparo: 'Recolha o pacote e volte ao pavilhão. Confirme o destino com Hannes ou pela etiqueta.' } },
  fatos: { 'ms-entrega-reparada': 'o café já recusou o pacote' },
  memoria: {
    'ms-entrega-hannes': { 'ms-entrega-pessoal-feita': { de: 'Danke, dass Sie die Programme persönlich gebracht haben!', pt: 'Obrigado por trazer os programas pessoalmente!' } },
    'ms-entrega-nora': { 'ms-entrega-caixa-feita': { de: 'Die Programme sind gut angekommen. Danke!', pt: 'Os programas chegaram bem. Obrigada!' } },
  },
  fim: 'Você ajudou o ensaio. A lembrança ficou na Bolsa; ao expô-la na Casa, você verá a procedência.',
}
