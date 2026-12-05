// Ficção: não há culpado a punir; há informação velha e um objeto guardado.
import type { ItemDef } from '../../items'
import type { PilotLine } from '../../pilotLines'
import type { QuestDef } from '../../quest'
import type { Npc } from '../../stories'
import { FREIBURG, H, comAjuda, type MissaoDef } from './tipos'

const id = 'ms-investigacao'
const nome = 'A placa das aves'
const { lingua, regiao } = FREIBURG
const npcs: Record<string, Npc> = {
  'ms-investigacao-ilka': { nome: 'Ilka Baumann', papel: 'monitora de passeios de observação de aves', lingua },
  'ms-investigacao-gerd': { nome: 'Gerd Birk', papel: 'jardineiro do parque', lingua },
}
const items: ItemDef[] = [
  { id: 'ms-investigacao-guia', kind: 'lembranca', nome: 'Vogelheft von Gerd', glosa: 'caderninho de aves anotado pelo jardineiro', origem: 'ms-investigacao-gerd', usos: [], raridade: 'incomum', unico: true },
  { id: 'ms-investigacao-desenho', kind: 'lembranca', nome: 'Zeichnung der Vogeltafel', glosa: 'desenho original da placa de aves', origem: 'ms-investigacao-ilka', usos: [], raridade: 'incomum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: 'ms-investigacao-testemunha', npc: 'ms-investigacao-gerd', lingua, modalidade: 'ouvir', cena: 'jardineiro esclarece o que fez com a placa',
    nivel: {
      A0: { fala: 'Hallo! Es hat geregnet. Die Tafel liegt in der Kiste am Pavillon. Nicht im Schuppen!', glosa: 'Olá! Choveu. A placa está na caixa junto ao pavilhão. Não no galpão!', ensina: ['de.A1.onde'],
        pergunta: 'Onde está a placa, segundo Gerd?',
        opcoes: ['Na caixa junto ao pavilhão', 'No galpão', 'Na frente do pavilhão, fora da caixa'], certa: 0,
        porque: ['„in der Kiste am Pavillon“ indica a caixa do pavilhão.', '„Nicht im Schuppen“ exclui o galpão.', '„in der Kiste“ quer dizer dentro da caixa.'] },
      B1: { fala: 'Ach, die Vogeltafel! Ich habe sie heute früh abgenommen, weil es geregnet hat. Sie liegt in der Kiste am Pavillon. Der Schuppen wird gerade gestrichen, deshalb habe ich sie nicht dorthin gebracht.', glosa: 'Ah, a placa das aves! Eu a retirei hoje cedo porque choveu. Ela está na caixa junto ao pavilhão. O galpão está sendo pintado, por isso não a levei para lá.', ensina: ['de.A1.quando', 'de.A1.porque'],
        pergunta: 'Por que Gerd tirou a placa e onde a guardou?',
        opcoes: ['Por causa da chuva; na caixa junto ao pavilhão', 'Para pintar a própria placa; no galpão', 'Por causa da chuva; no galpão'], certa: 0,
        porque: ['„weil es geregnet hat“ dá o motivo; „in der Kiste am Pavillon“ dá o lugar.', 'É o galpão que está sendo pintado, não a placa.', 'O galpão está em pintura; ele não levou a placa para lá.'] },
    },
  },
  {
    id: 'ms-investigacao-registro', lingua, modalidade: 'ler', cena: 'folha de materiais do parque com entrada atual',
    nivel: {
      A0: { fala: 'Tafel 12: fehlt am Platz. Jetzt in der Kiste P. P = Pavillon. Nicht im Schuppen.', glosa: 'Placa 12: falta no lugar. Agora na caixa P. P = pavilhão. Não no galpão.', ensina: ['de.A1.falta', 'de.A1.onde'],
        pergunta: 'O registro atual indica qual destino para a placa 12?',
        opcoes: ['Caixa P, no pavilhão', 'Galpão', 'Ainda no suporte da praça'], certa: 0,
        porque: ['„Jetzt in der Kiste P“ é agora na caixa P, e P indica o pavilhão.', '„Nicht im Schuppen“ descarta o galpão.', '„fehlt am Platz“ indica que a placa não está no lugar habitual.'] },
      B1: { fala: 'Vogeltafel Nr. 12. Wegen des Regens vorübergehend abgenommen. Die Tafel liegt seit heute früh in der Kiste P (Pavillon). Der alte Eintrag „Schuppen“ gilt nicht mehr, weil dort gestrichen wird.', glosa: 'Placa de aves n.º 12. Retirada temporariamente devido à chuva. Está desde hoje cedo na caixa P (pavilhão). A entrada antiga “galpão” não vale mais porque estão pintando lá.', ensina: ['de.A1.onde', 'de.A2.causa'],
        pergunta: 'Qual conclusão combina o registro com o número no suporte?',
        opcoes: ['A placa 12 foi recolhida por causa da chuva e está na caixa P', 'A placa 12 está no galpão e vai ser pintada', 'A placa 12 foi descartada porque está molhada'], certa: 0,
        porque: ['„vorübergehend“ é temporariamente; „Kiste P“ confirma onde está a placa.', '„gilt nicht mehr“ invalida o registro antigo do galpão.', 'Não houve descarte: a placa foi guardada temporariamente.'] },
    },
  },
  {
    id: 'ms-investigacao-atalho', lingua, modalidade: 'ler', cena: 'etiqueta de inventário gravada no suporte metálico da placa',
    nivel: {
      A0: { fala: 'Code P12: Bei Regen liegt Tafel 12 in der Kiste P.', glosa: 'Código P12: com chuva, a placa 12 fica na caixa P.', ensina: ['de.A1.onde'],
        pergunta: 'O que o código gravado no suporte revela em dia de chuva?',
        opcoes: ['A placa 12 fica guardada na caixa P', 'A placa 12 foi levada para o galpão 12', 'O código P12 indica que a placa foi descartada'], certa: 0,
        porque: ['„Bei Regen liegt Tafel 12 in der Kiste P“ mostra direto onde guardar e buscar a placa.', '„Kiste P“ é a caixa P, não o galpão.', 'O código indica proteção contra chuva („Bei Regen“), não descarte.'] },
      B1: { fala: 'Inventarmarke P12: Wegen Feuchtigkeit wird Tafel 12 bei Regen abgenommen, sonst verblasst die Farbe. Sie liegt dann in der Kiste P neben dem Pavillon.', glosa: 'Marca de inventário P12: por causa da umidade, a placa 12 é retirada quando chove, senão a tinta desbota. Ela fica então na caixa P, ao lado do pavilhão.', ensina: ['de.A1.onde', 'de.A2.causa'],
        pergunta: 'Por que o código P12 manda retirar a placa na chuva e onde ela fica?',
        opcoes: ['Para a tinta não desbotar com a umidade; fica na caixa P ao lado do pavilhão', 'Porque o suporte P12 está sendo pintado; fica no galpão', 'Para trocar a numeração; fica dentro da bilheteria'], certa: 0,
        porque: ['„Wegen Feuchtigkeit … sonst verblasst die Farbe“ dá a causa, e „in der Kiste P neben dem Pavillon“ dá o lugar.', 'O aviso fala da umidade na tinta da placa, não de pintura no suporte.', 'A placa fica na caixa P ao lado do pavilhão, sem menção a bilheteria.'] },
    },
  },
]
const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'ms-investigacao-inicio', fins: ['ms-investigacao-fim-testemunha', 'ms-investigacao-fim-registro'],
  nos: [
    { id: 'ms-investigacao-inicio', regiao, lugar: 'stadtgarten', checkpoint: true,
      objetivo: 'Ilka chegou para conduzir um passeio no Stadtgarten. A placa ilustrada das aves sumiu do suporte. Descubra o que aconteceu, sem acusar ninguém antes de ter uma pista.',
      ajuda: H('Descubra o destino da placa.', 'Fale com Gerd ou examine o suporte vazio.', 'O suporte tem um número de inventário.', 'Tafel = placa; Schuppen = galpão.', 'Ouça o jardineiro ou localize o registro atual da placa.'),
      saidas: [
        ...comAjuda({ acao: 'perguntar', texto: 'Perguntar ao jardineiro Gerd o que aconteceu', para: 'ms-investigacao-testemunho' }, lines[0], 'entender relato e localização'),
        { id: 'ms-investigacao-suporte', acao: 'examinar', texto: 'Examinar o suporte e copiar o número 12', para: 'ms-investigacao-arquivo', marca: ['ms-investigacao-numero'] },
        ...comAjuda({ acao: 'examinar', texto: 'Decifrar a etiqueta P12 gravada no suporte e conferir direto a caixa P (Investigação 1)', para: 'ms-investigacao-localizada', skill: { id: 'investigacao', nivel: 1 }, marca: ['ms-investigacao-numero'] }, lines[2], 'decifrar etiqueta de inventário no suporte'),
        { id: 'ms-investigacao-pista-antiga', acao: 'examinar', texto: 'Seguir a seta desbotada que indica o galpão', para: 'ms-investigacao-falha', sem: ['ms-investigacao-seta-velha'] },
      ],
    },
    { id: 'ms-investigacao-falha', regiao, lugar: 'stadtgarten',
      objetivo: 'O galpão está vazio e coberto com lonas de pintura. A seta que você seguiu era de uma lista da semana passada.',
      ajuda: H('A pista antiga não vale para hoje.', 'Volte ao suporte no passeio das aves.', 'Compare o número do suporte com a lista atual.', 'Alt = antigo; heute = hoje.', 'Descarte a seta antiga e procure a lista atual ou Gerd.'),
      saidas: [{ id: 'ms-investigacao-descartar-pista', acao: 'anotar', texto: 'Anotar que a seta está desatualizada e voltar ao suporte', para: 'ms-investigacao-inicio', marca: ['ms-investigacao-seta-velha'] }],
    },
    { id: 'ms-investigacao-testemunho', regiao, lugar: 'stadtgarten',
      objetivo: 'Gerd explicou que a placa foi recolhida por causa da chuva. Ao abrir a caixa com ele, você confirma que está inteira. Ele deixa um caderninho de aves para você.',
      ajuda: H('Compartilhe a explicação com Ilka.', 'Use o mural do passeio de aves.', 'Gerd não perdeu a placa: guardou-a.', 'Wegen des Regens = por causa da chuva.', 'Registre o relato no mural e recolha o caderninho.'),
      saidas: [{ id: 'ms-investigacao-contar', acao: 'anotar', texto: 'Deixar o relato no mural de Ilka e pegar o caderninho', para: 'ms-investigacao-fim-testemunha', op: 'ms-investigacao-fecho', dar: { 'ms-investigacao-guia': 1 }, lembra: { npc: 'ms-investigacao-gerd', fato: 'ms-investigacao-ouviu' } }],
    },
    { id: 'ms-investigacao-arquivo', regiao, lugar: 'stadtgarten',
      objetivo: 'Número 12: a ficha correspondente está no quadro de materiais do jardim. Leia o registro de hoje e compare com o número anotado.',
      ajuda: H('Leia o registro da placa 12.', 'O quadro fica no caminho do pavilhão.', 'A entrada de hoje substitui a do galpão.', 'Kiste = caixa; jetzt = agora.', 'A placa 12 está na caixa P, não no galpão.'),
      saidas: [...comAjuda({ acao: 'ler', texto: 'Ler o registro de materiais atualizado', para: 'ms-investigacao-localizada', flags: ['ms-investigacao-numero'] }, lines[1], 'cruzar número e registro')],
    },
    { id: 'ms-investigacao-localizada', regiao, lugar: 'stadtgarten',
      objetivo: 'A caixa P contém a placa intacta. Registre a localização no mural da monitora. Há um desenho de reserva com a ficha para quem conferiu o material.',
      ajuda: H('Registre onde está a placa.', 'Use o mural do passeio.', 'O número da caixa confirma a ficha.', 'Vogeltafel = placa das aves.', 'Confirme a placa na caixa P e pegue o desenho de reserva.'),
      saidas: [{ id: 'ms-investigacao-conferir', acao: 'examinar', texto: 'Conferir a caixa P e registrar a descoberta no mural', para: 'ms-investigacao-fim-registro', op: 'ms-investigacao-fecho', dar: { 'ms-investigacao-desenho': 1 }, lembra: { npc: 'ms-investigacao-ilka', fato: 'ms-investigacao-conferiu' } }],
    },
    { id: 'ms-investigacao-fim-testemunha', regiao, lugar: 'stadtgarten', objetivo: 'Mistério resolvido pelo relato de Gerd; ninguém perdeu a placa. O jardineiro compartilhou seu caderno de observações.', saidas: [] },
    { id: 'ms-investigacao-fim-registro', regiao, lugar: 'stadtgarten', objetivo: 'Mistério resolvido pelo inventário. Ilka deixou o desenho de reserva com você; agora a localização atual consta no mural.', saidas: [] },
  ],
}

export const INVESTIGACAO: MissaoDef = {
  id, nome, tipo: 'Investigação', grupo: 'Afazeres e ofícios', ...FREIBURG, def, items, npcs, lines,
  finais: { 'ms-investigacao-fim-testemunha': 'Entrevistar o jardineiro', 'ms-investigacao-fim-registro': 'Cruzar o número da placa com o registro' },
  recompensas: 'Caderninho de aves ou desenho da placa, além da gratidão de Gerd ou Ilka.',
  falhas: { 'ms-investigacao-falha': { aconteceu: 'A seta antiga levou a um galpão vazio.', reparo: 'Anote que a seta está desatualizada. Volte ao suporte e confira o registro atual ou pergunte a Gerd.' } },
  fatos: { 'ms-investigacao-numero': 'número 12 do suporte', 'ms-investigacao-seta-velha': 'a seta do galpão era antiga' },
  memoria: {
    'ms-investigacao-gerd': { 'ms-investigacao-ouviu': { de: 'Gut, dass Sie erst gefragt haben!', pt: 'Que bom que você perguntou primeiro!' } },
    'ms-investigacao-ilka': { 'ms-investigacao-conferiu': { de: 'Dank Ihrer Notiz finde ich die Tafel jetzt sofort.', pt: 'Graças à sua anotação encontro a placa imediatamente.' } },
  },
  fim: 'A localização ficou registrada. Sua lembrança da investigação está na bolsa.',
}
