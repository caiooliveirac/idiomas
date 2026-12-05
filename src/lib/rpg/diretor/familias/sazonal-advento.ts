// O calendário pertence a calendar.ts; a mesa comunitária e os moradores são ficção.
// O objeto recorda as mãos de quem o fez, não uma coleta de objetos raros.
import type { Familia } from '../types'
import { buscarPadroes } from '../../biblioteca'
import { acao, desafio, desfecho, fala, falaCena, loc, memoria, moradorNpc, no, procurarFatos, regiao, variante } from './cotidiano-barquinho'

const MAURER = 'cidade-res-maurer', RUF = 'cidade-res-ruf'
const objetos = [
  { id: 'estrela', nome: 'uma estrela de madeira', pista: 'um furo sem fita', de: 'der Stern', plural: 'Sterne', pt: 'estrelas' },
  { id: 'passaro', nome: 'um pássaro de madeira', pista: 'uma asa sem pintura', de: 'der Vogel', plural: 'Vögel', pt: 'pássaros' },
  { id: 'lua', nome: 'uma lua de madeira', pista: 'um lado ainda áspero', de: 'der Mond', plural: 'Monde', pt: 'luas' },
]
const familia: Familia = {
  id: 'dir-advento', versao: 1, lingua: 'de', regiao, natureza: 'encontro', tom: 'afeto', modalidade: 'negociacao',
  duracao: 'sazonal', intensidade: 1, minutos: 4, ofertaDias: 2, origem: { padroes: [], fatos: [] },
  requer: { eventos: ['weihnachtsmarkt'] },
  npcs: { [MAURER]: moradorNpc(MAURER), [RUF]: moradorNpc(RUF) },
  items: [{ id: 'dir-advento-madeira', kind: 'lembranca', nome: 'Anhänger vom Nachbartisch', glosa: 'enfeite da mesa dos vizinhos', origem: 'rathausplatz', usos: [], unico: true, raridade: 'incomum' }],
  slots: {
    incidentes: [
      { id: 'mesa', nome: 'Uma mesa sem preço', necessidade: 'Uma vizinha deixou enfeites inacabados para quem quiser ajudar. Mas alguns visitantes pensam que só podem participar se comprarem algo.' },
      { id: 'silencio', nome: 'Um lugar para as mãos vazias', necessidade: 'Alguém trouxe um enfeite, mas não quer assiná-lo. Os vizinhos discutem como expor sem transformar a mesa numa lista de doadores.', tom: 'nostalgia', modalidade: 'conversa' },
    ],
    pessoas: [
      { id: MAURER, nome: 'Frau Maurer', motivacao: 'Trouxe fitas de sua banca; não quer que ninguém precise gastar para deixar um gesto.' },
      { id: RUF, nome: 'Herr Ruf', motivacao: 'Coleciona histórias de gente que só parou cinco minutos na festa.' },
    ],
    lugares: [loc('rathausplatz')], objetos,
  },
  compor(s, c) {
    if (!c.eventos.includes('weihnachtsmarkt')) return null
    const ano = c.dia.slice(0, 4), o = objetos.find(o => o.id === s.objeto.id)!, p = s.pessoa, lugar = s.lugar.nome
    const chave = 'dir-advento:' + ano
    if (c.fatos[chave]) return null
    const fatos = procurarFatos(c, ['fato-fr-advento-madeira', 'fato-fr-advento-1973'], 'advento')
    if (fatos.length !== 2) return null
    const conheceBalcao = c.fatos['acesso:balcao-reservas']?.valor === true
    const conheceFlorista = c.fatos['memoria:cidade-res-maurer:dir-balcao-horario']?.valor === true ||
      c.fatos['memoria:cidade-res-maurer:dir-balcao-dividido']?.valor === true
    const encontro = conheceFlorista ? 'Maurer reconhece você da banca de flores; trouxe o cartão de retirada que vocês inventaram. ' :
      conheceBalcao ? 'Na mesa está o método de reservas que você ajudou a criar em outro balcão. ' : ''
    const resumo = `Na beira da feira de Natal, ${p.nome} põe ${o.nome} sobre um pano. ${p.motivacao} ${encontro}${s.incidente.necessidade} ${falaCena(c, ['Nur mitmachen. Nichts kaufen!', 'Só participar. Nada de comprar!'], ['Wer nichts kaufen möchte, soll trotzdem etwas hinterlassen dürfen.', 'Quem não quiser comprar nada deve poder deixar algo mesmo assim.'])} Tradição documentada: ${fatos.find(f => f.classe === 'tradicao')!.texto} Ruf está ao lado e trouxe uma lembrança documentada: ${fatos.find(f => f.classe === 'documentado')!.texto} A mesa dos vizinhos é ficção do jogo.`
    const convite = fala('mesa-convite', 'falar', 'o cartaz precisa incluir quem só quer olhar',
      variante('Nur für Käufer?', 'Só para compradores?', ['de.A1.pedir'], 'Como convidar sem exigir compra?', ['Alle dürfen mitmachen.', 'Nur mit Geld.', 'Kaufen Sie alles!'],
        ['Alle inclui todos.', 'Exige dinheiro.', 'Não é um convite.'], ['Todos podem participar.', 'Só com dinheiro.', 'Compre tudo!']),
      variante('Wir haben noch Platz am Tisch. Aber wie laden wir Leute ein, die nichts kaufen wollen?', 'Ainda temos espaço na mesa. Mas como convidar as pessoas que não querem comprar?', ['de.A2.propor'], 'Como fazer um convite aberto?', ['Wir könnten schreiben: Schauen Sie gern zu, auch ohne etwas zu kaufen.', 'Wir brauchen eine Liste aller Käufer.', 'Ohne Einkauf darf niemand bleiben.'],
        ['Deixa espaço para observar.', 'Exige compra.', 'Exclui quem veio só olhar.'], ['Poderíamos escrever: fique à vontade para observar, mesmo sem comprar.', 'Precisamos de uma lista de todos os compradores.', 'Sem compra ninguém pode ficar.']), p.id)
    const marcar = (valor: string) => [{ chave, valor }]
    return {
      titulo: 'A mesa dos enfeites sem nome', resumo,
      origem: { padroes: buscarPadroes({ natureza: 'sazonal', tags: ['calendario', 'comunidade', 'nostalgia', 'acessibilidade'], n: 2,
        seed: [c.dia, p.id, o.id, s.incidente.id].join(':') }).map(p => p.id), fatos: fatos.map(f => f.id) },
      objetivos: ['Fazer o convite sem preço ou organizar um lugar para os enfeites anônimos.'],
      alternativas: ['convite', 'anonimo', ...(conheceBalcao || conheceFlorista ? ['duas-filas'] : [])],
      inicio: 'mesa', falas: [convite],
      nos: [
        no('mesa', lugar, resumo, [
          desafio(convite, 'Combinar um cartaz para quem só quer observar', 'convite', 'convidar'),
          acao('sem-nome', 'examinar', 'Deixar um espaço para enfeites sem assinatura', 'anonimo'),
          ...(conheceBalcao || conheceFlorista ? [acao('reservas', 'combinar', 'Reaproveitar o cartão da banca: uma coluna para deixar enfeites e outra para retirar lembranças', 'duas-filas')] : []),
          acao('lista', 'anotar', 'Pôr uma lista de preços ao lado das peças doadas', 'malentendido'),
        ]),
        desfecho('convite', lugar, 'Há uma cadeira livre para quem chegou de mãos vazias.'),
        desfecho('anonimo', lugar, 'As peças estão juntas sem assinatura.'),
        ...(conheceBalcao || conheceFlorista ? [desfecho('duas-filas', lugar, 'O método da banca ganhou outra vida.')] : []),
        desfecho('malentendido', lugar, 'A lista de preços virou um novo cartaz.'),
      ],
      desfechos: {
        convite: { estado: 'concluida', texto: 'Maurer amarrou a fita no seu enfeite. A pequena mesa não vende nada; a lembrança é das mãos que a fizeram. Ruf conta que o mercado organizado de Freiburg começou em dezembro de 1973 (fato documentado).', recompensa: { itens: { 'dir-advento-madeira': 1 }, conhecimentos: fatos.map(f => f.id) }, fatos: marcar('convite'), memorias: memoria(p.id, 'dir-advento-convite') },
        anonimo: { estado: 'concluida', texto: 'A estrela de quem não quis assinar ficou ao lado da lua de uma criança. Ruf apagou a lista, não os nomes: nenhum era necessário. A próxima visita já tem uma história para ouvir.', recompensa: { conhecimentos: fatos.map(f => f.id), acessos: ['mesa-de-enfeites'] }, fatos: marcar('anonimo'), memorias: memoria(p.id, 'dir-advento-anonimo') },
        ...(conheceBalcao || conheceFlorista ? { 'duas-filas': { estado: 'concluida' as const, texto: 'O cartão de retirada da banca, agora com duas colunas, separa quem traz uma peça de quem só veio olhar. Maurer dá o primeiro enfeite a quem sugeriu a ideia.', recompensa: { itens: { 'dir-advento-madeira': 1 }, conhecimentos: fatos.map(f => f.id), acessos: ['mesa-de-enfeites'] }, fatos: marcar('reservas'), memorias: memoria(p.id, 'dir-advento-convite') } } : {}),
        malentendido: { estado: 'falhou', texto: 'Um visitante estendeu uma moeda; foi devagar que perceberam o equívoco. Ruf vira o papel e escreve „Nicht zu verkaufen“ (não está à venda). Lena quer um recado igualmente claro no mural.', fatos: marcar('emenda'), memorias: memoria(p.id, 'dir-advento-emenda'),
          gancho: { familia: 'dir-mural', incidente: 'convite', objeto: 'amostras', esperaDias: 2, texto: 'A experiência da mesa dos enfeites inspirou uma mostra de amostras sem venda nem inscrição.' } },
      },
      recusa: { texto: 'A florista deixa a cadeira livre. Você não precisa contribuir para passear na feira.', fatos: marcar('recusa'), memorias: memoria(p.id, 'dir-advento-anonimo') },
      abandono: { texto: 'O enfeite fica na lembrança da feira. Você pode voltar a ele em reprise sem obrigação.' },
      expiracao: { texto: 'A mesa ganhou fitas e enfeites sem você. A lembrança da feira fica em reprise no Diário, sem cobrança.' },
    }
  },
  memoria: Object.fromEntries([MAURER, RUF].map(id => [id, {
    'dir-advento-convite': { de: 'An unserem Tisch ist immer noch ein Platz frei.', pt: 'Ainda há um lugar livre na nossa mesa.' },
    'dir-advento-anonimo': { de: 'Ein Stern braucht keinen Namen.', pt: 'Uma estrela não precisa de nome.' },
    'dir-advento-emenda': { de: 'Nicht zu verkaufen! Jetzt ist es klar.', pt: 'Não está à venda! Agora está claro.' },
  }])),
}
export default familia
