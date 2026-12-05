// Homenagem: a satisfação de trabalhar ao lado dos comerciantes queridos de um hub de RPG.
// Nada de lista de compras ou moedas copiadas: a fila, as reservas e a escolha da feirante são originais.
import type { Familia } from '../types'
import { acao, desafio, desfecho, fala, falaCena, loc, memoria, moradorNpc, no, origemDa, regiao, retrato, variante } from './cotidiano-barquinho'

const YILMAZ = 'frau-yilmaz', MAURER = 'cidade-res-maurer', SELIN = 'cidade-res-selin', JONAS = 'jonas-hoffmann'
const pessoas = [
  { id: YILMAZ, nome: 'Frau Yilmaz', motivacao: 'Quer conversar com todos os fregueses, mas inventou a própria regra de não conversar durante a fila.' },
  { id: MAURER, nome: 'Frau Maurer', motivacao: 'Faz arranjos lindos e bilhetes terríveis. A palavra «gleich» serve para qualquer duração em sua cabeça.' },
  { id: SELIN, nome: 'Selin', motivacao: 'Tem orgulho da memória para pedidos. O orgulho não admite que ela confunda dois clientes chamados Thomas.' },
  { id: JONAS, nome: 'Jonas Hoffmann', motivacao: 'Quer ensinar a filha a não ter pressa, mas toca o sininho da banca a cada dez segundos.' },
]
const produtos = [
  { id: 'macas', nome: 'o cesto de maçãs', pista: 'o cesto tem uma etiqueta de nome, não de preço', dono: YILMAZ, de: 'die Äpfel', falta: 'a maçã da amostra', hora: 'elf', horaPt: '11h' },
  { id: 'peras', nome: 'a caixa de peras', pista: 'as peras menores estão separadas para uma encomenda', dono: YILMAZ, de: 'die Birnen', falta: 'uma pera grande', hora: 'zwölf', horaPt: '12h' },
  { id: 'flores', nome: 'o maço de flores', pista: 'um barbante verde identifica a encomenda, não o preço', dono: MAURER, de: 'die Blumen', falta: 'uma flor da amostra', hora: 'elf', horaPt: '11h' },
  { id: 'vasos', nome: 'o vaso na caixa', pista: 'a caixa pequena não tem a tampa que a pessoa pediu', dono: MAURER, de: 'die Vase', falta: 'a tampa', hora: 'zwölf', horaPt: '12h' },
  { id: 'cafe', nome: 'a bandeja de café', pista: 'as duas canecas são iguais e só uma é para levar', dono: SELIN, de: 'den Kaffee', falta: 'uma tampa de copo', hora: 'elf', horaPt: '11h' },
  { id: 'canela', nome: 'a cesta de rolinhos de canela', pista: 'a porção encomendada já foi separada em um saco', dono: SELIN, de: 'die Zimtschnecken', falta: 'uma porção da vitrine', hora: 'zwölf', horaPt: '12h' },
  { id: 'brezel', nome: 'as Brezel no saco', pista: 'a encomenda está anotada atrás do saco, não na etiqueta da banca', dono: JONAS, de: 'die Brezeln', falta: 'uma Brezel da amostra', hora: 'elf', horaPt: '11h' },
  { id: 'pao', nome: 'o pacote de pãezinhos', pista: 'o pacote grande não é a porção da encomenda', dono: JONAS, de: 'die Brötchen', falta: 'um pãozinho da amostra', hora: 'zwölf', horaPt: '12h' },
]
const familia: Familia = {
  id: 'dir-balcao', versao: 1, lingua: 'de', regiao, natureza: 'ajuda', tom: 'cotidiano', modalidade: 'audio',
  intensidade: 1, duracao: 'curta', minutos: 4, cooldownDias: 2, ofertaDias: 1,
  requer: { horas: { de: 8, ate: 16 } },
  origem: { padroes: [], fatos: [] },
  npcs: { [MAURER]: moradorNpc(MAURER), [SELIN]: moradorNpc(SELIN) },
  items: [{ id: 'dir-cartao-balcao', kind: 'lembranca', nome: 'Kärtchen für die Abholung', glosa: 'cartão de retirada, com um espaço para anotar a hora', origem: 'muensterplatz', usos: [], raridade: 'comum', unico: true }],
  slots: {
    incidentes: [
      { id: 'reserva', nome: 'Dez minutos no balcão', necessidade: 'Quem atende precisa falar com o fornecedor; um cliente confunde encomenda com produto à venda.' },
      { id: 'fila', nome: 'A fila que se dobrou', necessidade: 'Um freguês tem pressa; outro veio porque tinha tempo de conversar. O balcão virou um cruzamento.', tom: 'dilema', modalidade: 'negociacao' },
    ],
    pessoas, lugares: [loc('muensterplatz'), loc('cafe')], objetos: produtos.map(({ id, nome, pista }) => ({ id, nome, pista })),
  },
  compor(s, c, g) {
    const p = s.pessoa, o = produtos.find(x => x.id === s.objeto.id)!, lugar = s.lugar.nome
    const fila = s.incidente.id === 'fila'
    if (o.dono !== p.id || (p.id === SELIN ? s.lugar.id !== 'cafe' : s.lugar.id !== 'muensterplatz')) return null
    // Só aberta e no turno de trabalho; o encontro aceito permanece no Diário depois do fechamento.
    if (c.paradeiros[p.id] !== s.lugar.id || p.id !== SELIN && !c.eventos.includes('aberto:muenstermarkt')) return null
    if (g && g.prontoEm > c.dia) return null
    const key = 'dir-balcao:' + p.id, anterior = c.fatos[key]?.valor
    const novidade = anterior === 'confusao' ? 'Na última vez, o cliente acabou deixando um bilhete. Hoje o dono trouxe etiquetas maiores. ' :
      anterior === 'dividido' ? 'Você reconhece na ponta do balcão o sistema de duas filas que ajudou a inventar. ' : ''
    const amanha = c.hora >= Number(o.horaPt.replace('h', ''))
    const depoisDoFimDaSemana = amanha && p.id !== SELIN && new Date(c.dia + 'T12:00:00Z').getUTCDay() === 6
    const horaDe = (depoisDoFimDaSemana ? 'am Montag um ' : amanha ? 'morgen um ' : 'um ') + o.hora
    const horaPt = (depoisDoFimDaSemana ? 'na segunda, às ' : amanha ? 'amanhã, às ' : 'às ') + o.horaPt
    const cliente = p.id === YILMAZ || p.id === SELIN ? { id: 'herr-brandt', nome: 'Herr Brandt' } : { id: 'frau-keller', nome: 'Frau Keller' }
    const resumo = `${novidade}${retrato(p)} ${s.incidente.necessidade} Diante de você: ${o.nome} (${o.pista}). ${cliente.nome} está de passagem e tem uma encomenda. ${p.nome} fica por perto e responde pelo caixa: você só organiza os pedidos, sem cobrar. ${falaCena(c,
      ['Nur zehn Minuten! Bitte!', 'Só dez minutos! Por favor!'],
      ['Wenn jemand fragt, wann ich zurück bin, sagen Sie bitte nicht „gleich“.', 'Se alguém perguntar quando volto, por favor não diga “já”.'])}`
    const origem = origemDa(this, s, c, { modalidade: fila ? ['negociacao', 'conversa'] : ['audio', 'observacao', 'conversa'],
      tags: fila ? ['consequencia', 'acessibilidade', 'multirrota'] : ['escuta', 'calendario', 'oficio'] })
    const ouvir = fala('ouvir-cliente', 'ouvir', 'com pressa, tenta não soar irritado',
      variante(`${horaDe[0].toUpperCase() + horaDe.slice(1)}, nicht jetzt. Bitte reservieren.`, `${horaPt}, não agora. Por favor, reserve.`, ['de.A1.favor', 'de.A1.quando'], 'O cliente quer retirar quando?',
        [horaPt, 'Agora mesmo', amanha ? 'Hoje, às ' + o.horaPt : 'Amanhã'], ['„um“ antes da hora marca o momento combinado.', 'Ele disse „nicht jetzt“.', depoisDoFimDaSemana ? '„am Montag“ indica segunda, não hoje.' : amanha ? '„morgen“ não é hoje.' : 'Amanhã seria „morgen“.']),
      variante(`Ich habe ${o.de} schon reserviert. Kann ich die Bestellung ${horaDe} abholen? Jetzt habe ich keine Zeit.`, `Já reservei ${o.nome}. Posso retirar a encomenda ${horaPt}? Agora não tenho tempo.`, ['de.B1.relato', 'de.A1.favor'], 'Qual compromisso deve ser anotado?',
        [`Retirada ${horaPt}; a reserva já existe`, 'Nova compra para levar imediatamente', 'Cancelar a encomenda'], ['„schon reserviert“ confirma a reserva; „abholen“ é retirar.', 'Ele não tem tempo agora.', 'Pergunta sobre a hora, não pede cancelamento.']), cliente.id)
    const combinar = fala('acordo-fila', 'falar', 'quer atender as duas pessoas sem desautorizar quem chegou antes',
      variante('Ich habe es eilig. Und jetzt?', 'Estou com pressa. E agora?', ['de.A0.saudar', 'de.A1.favor'], 'Como oferecer a retirada mais tarde?',
        ['Kommen Sie später wieder? Ich reserviere es für Sie.', 'Warten Sie hier den ganzen Tag.', 'Das ist alles für mich.'],
        ['Propõe uma reserva sem furar a fila.', 'Não resolve a pressa.', 'Você não está comprando.'], ['Pode voltar mais tarde? Reservo para você.', 'Espere aqui o dia inteiro.', 'É tudo para mim.']),
      variante('Ich kann nicht warten, aber ich möchte auch niemandem den Platz wegnehmen.', 'Não posso esperar, mas também não quero tomar o lugar de ninguém.', ['de.B1.negociar', 'de.A2.propor'], 'Como conciliar quem quer conversar e quem só quer retirar?',
        ['Würden Sie kurz Ihre Abholzeit notieren? Dann kann die andere Person in Ruhe bestellen.', 'Dann gehen Sie einfach an allen vorbei.', 'Die anderen müssen eben nach Hause gehen.'],
        ['Reserva uma retirada sem retirar o direito de atendimento dos demais.', 'Ignora a ordem de chegada.', 'Expulsa o outro cliente sem necessidade.'], ['Poderia anotar sua hora de retirada? Assim a outra pessoa pode pedir com calma.', 'Então passe na frente de todos.', 'Os outros simplesmente precisam ir para casa.']), cliente.id)
    const gancho = { familia: 'dir-mural', incidente: 'retirada', objeto: 'retirada',
      // A nova placa atravessa um balcão: o convite não repete imediatamente o lugar ou o tom.
      lugar: s.lugar.id === 'cafe' ? 'weinstube' : 'cafe', esperaDias: 1, texto: 'O balcão quer divulgar o novo sistema de reservas num recado que qualquer pessoa consiga entender.' }
    return { origem,
      titulo: fila ? 'Quem tem pressa, quem tem tempo' : `Dez minutos com ${p.nome}`, resumo, objetivos: ['Ouvir a hora da retirada e separar o que já está reservado.', 'Ou combinar uma retirada posterior sem furar a fila.'],
      inicio: 'balcao', alternativas: ['horario', 'reserva', ...(fila ? ['senhas'] : [])], falas: [ouvir, combinar],
      nos: [
        no('balcao', lugar, resumo, [desafio(ouvir, 'Ouvir o cliente antes de mexer na encomenda', 'etiqueta', 'entender horário de retirada'),
          desafio(combinar, 'Negociar uma retirada para quem está com pressa', 'reserva', 'combinar uma reserva'),
          ...(fila ? [acao('organizar-senhas', 'combinar', 'Separar filas e oferecer assento', 'senhas')] : []),
          acao('supor', 'anotar', 'Supor que a etiqueta é de venda e juntar tudo', 'confusao')],
        ['A encomenda está separada.', `${p.nome} cuida do dinheiro; você coordena as pessoas.`, o.pista, '„abholen“ = retirar; „reservieren“ = reservar.', 'Combine uma hora ou anote a retirada pedida.']),
        no('etiqueta', lugar, `A pessoa virá ${horaPt}. ${p.nome} encontra ${o.falta} sem abrir a encomenda. Etiqueta: „Abholung: ${horaDe}“ (retirada ${horaPt}).`, [
          acao('escrever-hora', 'anotar', 'Fixar a etiqueta de retirada', 'horario'),
          acao('misturar', 'entregar', 'Misturar encomenda e amostra, sem etiqueta', 'confusao')]),
        ...(fila ? [desfecho('senhas', lugar, 'Cada pessoa sabe onde esperar.')] : []),
        desfecho('horario', lugar, 'Horário anotado, conversa preservada.'), desfecho('reserva', lugar, 'A fila ficou mais curta sem cortar ninguém.'), desfecho('confusao', lugar, 'Os pedidos voltam para o dono conferir.'),
      ],
      desfechos: {
        ...(fila ? { senhas: { estado: 'concluida' as const, texto: 'Duas tiras de papel na mesa bastam para separar retiradas e pedidos novos. Quem veio conversar encontra uma cadeira; quem só veio retirar continua com seu lugar. A banca mantém as senhas para quem quiser usar, sem obrigação.',
          recompensa: { conhecimentos: ['separar-filas'], acessos: ['balcao-reservas'] }, fatos: [{ chave: key, valor: 'dividido' }], memorias: memoria(p.id, 'dir-balcao-dividido'), gancho } } : {}),
        horario: { estado: 'concluida', texto: `${p.nome} voltou e conferiu a encomenda. A etiqueta da retirada ${horaPt} ficou legível até de longe. Pagou €2 pela ajuda, não pela venda. ${amanha ? 'O pedido ficou reservado para a retirada combinada, sem parar o atendimento.' : 'O apressado levou a porção certa; o outro cliente ainda tinha três histórias para contar.'}`,
          recompensa: { itens: { euro: 2 }, skills: ['investigacao'], acessos: ['balcao-reservas'] }, fatos: [{ chave: key, valor: 'horario' }], memorias: memoria(p.id, 'dir-balcao-horario'), gancho: g ? undefined : gancho },
        reserva: { estado: 'concluida', texto: `O cliente foi embora tranquilo e voltou depois. ${p.nome} desenhou uma segunda coluna no cartão: «só retirada». A ideia será usada no próximo atendimento. Você ganha o primeiro cartão em reconhecimento.`,
          recompensa: { itens: { 'dir-cartao-balcao': 1 }, skills: ['barganha'], acessos: ['balcao-reservas'] }, fatos: [{ chave: key, valor: 'dividido' }], memorias: memoria(p.id, 'dir-balcao-dividido'), gancho: g ? undefined : gancho },
        confusao: { estado: 'falhou', texto: `${p.nome} recompôs o pedido; ninguém ficou sem o que pagou. Dois fregueses se chamavam do mesmo jeito! ${p.nome} decide testar um aviso com hora e número em vez de nome. Você poderá ajudar com o texto, não com o caixa.`, fatos: [{ chave: key, valor: 'confusao' }], memorias: memoria(p.id, 'dir-balcao-confusao'), gancho },
      },
      recusa: { texto: `${p.nome} agradece a sinceridade e chama um vizinho de banca. Ainda deixa você escolher se quer passar mais tarde para contar como foi o dia.`, fatos: [{ chave: key, valor: 'recusa' }], memorias: memoria(p.id, 'dir-balcao-recusa') },
      abandono: { texto: 'A pessoa responsável assume a organização enquanto você resolve suas coisas. Se voltar, o cartão está aqui.' },
      expiracao: { texto: 'A fila andou sem intervenção. Um cliente deixou a hora de retirada escrita atrás da lista de compras.', fatos: [{ chave: key, valor: 'horario' }] },
    }
  },
  memoria: Object.fromEntries(pessoas.map(p => [p.id, {
    'dir-balcao-dividido': { de: 'Die Abholzeiten funktionieren gut!', pt: 'Os horários de retirada estão funcionando bem!' },
    'dir-balcao-horario': { de: 'Unsere Bestellung war pünktlich fertig.', pt: 'Nossa encomenda ficou pronta na hora.' },
    'dir-balcao-confusao': { de: 'Zwei gleiche Namen, zwei Bestellungen. Jetzt nehme ich Nummern!', pt: 'Dois nomes iguais, duas encomendas. Agora uso números!' },
    'dir-balcao-recusa': { de: 'Heute habe ich wieder genug Zeit.', pt: 'Hoje tenho tempo de novo.' },
  }])),
}
export default familia
