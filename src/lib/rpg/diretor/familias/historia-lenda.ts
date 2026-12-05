// Não é um concurso para desmentir o morador: uma boa legenda preserva o relato oral
// sem transformar seu conteúdo em acontecimento comprovado.
import type { Familia } from '../types'
import { rotulo } from '../../cultura'
import { residente } from '../../residentes'
import { base, LENZ, loc, lugar, idFato, recuperar, dadoCaso, origem, caso, retorno, pausa, memoriasHistoricas,
  factual, ficcional, no, finais, acao, desafio, conhece, type Questao } from '../historia/autor'

const PAUL = 'cidade-res-schaefer', RUF = 'cidade-res-ruf'
interface Relato {
  tema: string
  fatoPar: string
  curta: Questao['curta']
  lugar: string
  pergunta: Questao['pergunta']
  opcoes: Questao['opcoes']
  porque: Questao['porque']
}
const relatos: Record<string, Relato> = {
  [idFato('baechle-casamento')]: {
    tema: 'O sapato e a promessa', fatoPar: idFato('baechle-funcoes'), lugar: 'Gerberau',
    curta: { de: 'Ein Spruch: Fuß im Bächle, Hochzeit in Freiburg!', pt: 'Um ditado: pé no Bächle, casamento em Freiburg!' },
    pergunta: 'Que tipo de frase é esta?', opcoes: ['Um dito popular sobre casamento', 'Uma lei do município', 'Uma garantia sobre o futuro de uma pessoa'],
    porque: ['Spruch é um dito; não é previsão.', 'Nenhuma lei é citada.', 'Um costume não determina com quem alguém se casa.'],
  },
  [idFato('baechle-barquinhos')]: {
    tema: 'O barco e o calendário', fatoPar: idFato('baechle-funcoes'), lugar: 'Gerberau',
    curta: { de: 'Ein Brauch: kleine Boote im Bächle. Es gibt auch ein Rennen.', pt: 'Um costume: pequenos barcos no Bächle. Há também uma corrida.' },
    pergunta: 'O que o relato permite afirmar?', opcoes: ['Há uma brincadeira tradicional de barquinhos', 'A corrida ocorre obrigatoriamente hoje', 'O canal foi construído para corridas'],
    porque: ['Brauch indica um costume, não um programa de hoje.', 'Não há data para a corrida na frase.', 'A função histórica é outra.'],
  },
  [idFato('schwabentor-mercador')]: {
    tema: 'Os barris do mercador', fatoPar: idFato('schwabentor-medieval'), lugar: 'Schwabentor',
    curta: { de: 'Eine Sage: Ein Händler will die Stadt kaufen. In den Fässern: Steine und Sand.', pt: 'Uma lenda: um mercador quer comprar a cidade. Nos barris: pedras e areia.' },
    pergunta: 'O que a frase diz que é a história do mercador?', opcoes: ['Uma lenda contada sobre o portão', 'Um contrato de compra da cidade', 'Um documento com a data da venda'],
    porque: ['Sage significa lenda; identifica um relato oral.', 'Não há contrato de compra.', 'Não apresenta documento ou data da suposta venda.'],
  },
  [idFato('advento-madeira')]: {
    tema: 'A colher da feira de Natal', fatoPar: idFato('advento-1973'), lugar: 'Rathausplatz',
    curta: { de: 'Ein Brauch am Weihnachtsmarkt: Dinge aus Holz, zum Beispiel Löffel.', pt: 'Um costume do mercado de Natal: objetos de madeira, por exemplo colheres.' },
    pergunta: 'Qual conclusão cabe sobre a colher?', opcoes: ['O artesanato de madeira faz parte da oferta tradicional', 'Toda colher veio de uma oficina de Freiburg', 'O mercado organizado existe desde a Idade Média'],
    porque: ['O costume diz respeito à oferta, não à origem de cada peça.', 'O relato não identifica a oficina.', 'Uma tradição não estabelece a data do mercado.'],
  },
}
const pares: Record<string, Questao> = {
  [idFato('baechle-funcoes')]: {
    curta: { de: 'Früher: Wasser für den Alltag und gegen Feuer.', pt: 'Antigamente: água para o dia a dia e para combater incêndios.' },
    pergunta: 'Qual função histórica os documentos sustentam?', opcoes: ['Usos cotidianos e combate a incêndios', 'Garantir casamentos', 'Organizar corridas todo dia'],
    porque: ['A referência fala de usos da água.', 'O casamento é apenas um dito.', 'A brincadeira não é a função histórica documentada.'],
  },
  [idFato('schwabentor-medieval')]: {
    curta: { de: 'Das Schwabentor: ein Tor in der Stadtmauer, 13. Jahrhundert.', pt: 'O Schwabentor: um portão na muralha da cidade, século XIII.' },
    pergunta: 'O que a referência documenta?', opcoes: ['O portão fazia parte da muralha medieval', 'Que o mercador comprou Freiburg', 'Que os barris guardavam pedras'],
    porque: ['A referência trata da arquitetura do portão.', 'O relato da compra pertence à lenda.', 'O conteúdo dos barris não é atestado por essa referência.'],
  },
  [idFato('advento-1973')]: {
    curta: { de: 'Der erste Weihnachtsmarkt in dieser Form: Dezember 1973.', pt: 'O primeiro mercado natalino nesse formato: dezembro de 1973.' },
    pergunta: 'A data de 1973 situa o quê?', opcoes: ['O mercado de Natal no formato organizado atual', 'A fabricação da colher do jogo', 'A invenção do artesanato em madeira'],
    porque: ['A referência situa o mercado, não cada artesão.', 'A colher desta aventura é inventada.', 'O artesanato é anterior ao mercado.'], unidades: ['de.A1.datas', 'de.B1.relato'],
  },
}

const familia: Familia = {
  ...base, id: 'dir-historia-lenda', tom: 'cultura', modalidade: 'conversa', duracao: 'curta', minutos: 5,
  npcs: Object.fromEntries([PAUL, RUF].map(id => { const r = residente(id)!; return [id, { nome: r.nome, papel: r.papel, lingua: 'de' }] })),
  slots: {
    incidentes: [
      { id: 'duas-vozes', nome: 'Duas vozes para uma placa', necessidade: 'Um morador quer uma frase viva; a historiadora quer mostrar de que tipo de fonte ela veio.' },
      { id: 'retificar', nome: 'Duas vozes de volta', necessidade: 'O rascunho da placa misturou relato e prova. A discussão ficou em aberto.' },
    ],
    pessoas: [
      { id: PAUL, nome: residente(PAUL)!.nome, motivacao: 'Quer que a história não perca a graça quando entrar numa placa.' },
      { id: RUF, nome: residente(RUF)!.nome, motivacao: 'Quer que a próxima visita guiada tenha uma boa história e uma fonte clara.' },
    ],
    lugares: [loc('gerberau'), loc('muensterplatz'), loc('rathausplatz')],
    objetos: [
      { id: 'placa', nome: 'placa de passeio (rascunho)', pista: 'duas mãos escreveram títulos diferentes' },
      { id: 'folheto', nome: 'folheto de passeio (rascunho)', pista: 'um título foi riscado e substituído por outro' },
    ],
  },
  items: [{ id: 'dir-historia-duas-vozes', kind: 'lembranca', nome: 'Heft mit zwei Stimmen', glosa: 'folheto das duas vozes, do jogo', origem: 'muensterplatz', usos: [], raridade: 'comum', unico: true }],
  memoria: memoriasHistoricas([PAUL, RUF], {
    'dir-lenda-recusa': { de: 'Kein Problem. Wir haben noch Zeit.', pt: 'Sem problema. Ainda temos tempo.' },
    'dir-lenda-classes-separadas': { de: "Jetzt haben der Brauch und der Beleg beide Platz.", pt: "Agora a tradição e a evidência têm lugar." },
    'dir-lenda-relato-atribuido': { de: "Ich erzähle die Geschichte als Geschichte.", pt: "Conto a história como história." },
    'dir-lenda-rascunho-contestado': { de: "Wir sollten noch einmal über die Überschrift sprechen.", pt: "Devíamos conversar de novo sobre o título." },
  }),
  compor(s, c, g) {
    const revisao = s.incidente.id === 'retificar'
    if (revisao !== !!g || (s.pessoa.id === PAUL ? s.lugar.id !== 'gerberau' : s.lugar.id === 'gerberau')) return null
    // O guia pode levar seu folheto da feira a outros lugares; Paul fala dos canais.
    const permitidos = Object.fromEntries(Object.entries(relatos).filter(([, v]) => s.pessoa.id === PAUL ? v.lugar === 'Gerberau' : s.lugar.id === 'rathausplatz' ? v.lugar !== 'Gerberau' : v.lugar !== 'Rathausplatz'))
    const r = recuperar(c, s, g, permitidos, { lugar: ['gerberau', 'Schwabentor', 'rathausplatz'], tema: ['água', 'lenda', 'advento'], classe: ['tradicao', 'lenda'] })
    if (!r) return null
    const { fato: f, carta: a } = r
    const data = dadoCaso(c, g, 'data')
    const real = recuperar({ ...c, dia: typeof data === 'string' ? data : c.dia }, s, undefined, { [a.fatoPar]: pares[a.fatoPar] },
      { lugar: ['gerberau', 'Schwabentor', 'rathausplatz'], tema: ['água', 'arquitetura', 'advento'], classe: 'documentado' })
    if (!real) return null
    const doc = real.fato, p = s.pessoa.nome, local = s.lugar.nome, classe = rotulo(f.classe)
    const q: Questao = { ...a, unidades: ['de.A1.guia', 'de.B1.relato'] }
    const narrar = factual('lenda-voz', f, q, 'ouvir', s.pessoa.id)
    const ler = factual('lenda-texto', f, q)
    const fonte = factual('lenda-documento', doc, real.carta)
    const lenz = factual('lenda-lenz', doc, real.carta, 'ouvir', LENZ)
    const textoDasVozes = {
      curta: { de: 'Ich will „wahre Geschichte“ auf dem Schild. Dr. Lenz fragt: „Haben wir dafür einen Beleg?“', pt: 'Quero “história verdadeira” na placa. Dr. Lenz pergunta: “Temos evidência disso?”' },
      longa: { de: 'Ich kenne die Geschichte seit meiner Kindheit und wollte sie als Tatsache aufschreiben. Dr. Lenz sagt, man könne die Geschichte erzählen, ohne sie als Tatsache auszugeben.', pt: 'Conheço a história desde a infância e queria escrevê-la como fato. Dr. Lenz diz que se pode contar a história sem apresentá-la como fato.' },
      pergunta: 'Qual é a discordância dos dois?', opcoes: ['Como contar a história deixando claro o tipo de fonte', 'Se o passeio deve ser cancelado', 'Se a placa deve ser vendida'] as [string,string,string],
      porque: ['Os dois querem a história; divergem na forma de atribuição.', 'Nenhum pediu cancelar o passeio.', 'Nenhum pediu venda.'] as [string,string,string],
      unidades: ['de.A1.guia', 'de.B1.relato'] as [string,string],
    }
    const pedido = ficcional('lenda-rascunho', textoDasVozes)
    const emenda = ficcional('lenda-emenda', { ...textoDasVozes,
      curta: { de: 'Zwei Überschriften, bitte. Eine für die Erzählung, eine für den Beleg.', pt: 'Dois títulos, por favor. Um para o relato, um para a evidência.' },
      longa: { de: 'Ich will die Geschichte nicht verlieren. Wie wäre es mit zwei Überschriften? Dann bleibt die Erzählung da, und der Beleg steht für sich.', pt: 'Não quero perder a história. Que tal dois títulos? Assim o relato fica lá e a evidência fica separada.' },
    })
    const resumo = `Ficção do jogo. ${p} e Dr. Lenz discordam sobre o título do rascunho de passeio (${s.objeto.nome}) para ${a.lugar}. ${s.objeto.pista[0].toUpperCase() + s.objeto.pista.slice(1)}. ${s.incidente.necessidade} ${s.pessoa.motivacao} O passeio e o rascunho são inventados.`
    const memoria = conhece(c, doc)
    const registro = (status: string) => caso(c, g, f, status, { documentado: doc.id })
    const gancho = retorno(familia.id, s, 'retificar', `${p} deixou espaço para reescrever a legenda com as duas vozes preservadas.`)
    const marcas = ['relato-oral', 'registro-historico', 'pedido']
    const escolhas = [
      acao('lenda-duas-legendas', `Escrever dois títulos: “${classe}” para o relato e “Fato documentado” para o registro`, 'placa'),
      acao('lenda-contar', `Contar a história como ${classe.toLowerCase()}, citando separadamente o que a fonte histórica prova`, 'passeio', 'perguntar'),
      acao('lenda-confundir', 'Pôr “acontecimento comprovado” acima do relato popular', 'engano'),
      acao('lenda-apagar', 'Apagar o relato porque não é prova de um acontecimento', 'engano'),
    ].map(e => ({ ...e, flags: marcas }))
    return {
      titulo: `${revisao ? 'A placa tem outra chance' : 'Duas vozes'} · ${a.tema}`, resumo,
      origem: origem(c, s, [f, doc], ['bib-lenda-em-duas-vozes', 'bib-fontes-que-discordam'], memoria),
      objetivos: ['Ouvir ou ler o relato popular e conferir a referência histórica do lugar.', 'Atender às duas pessoas sem confundir a classe das fontes.'],
      alternativas: ['placa', 'passeio'], inicio: 'inicio', falas: [narrar, ler, fonte, lenz, pedido, ...(revisao ? [emenda] : [])],
      nos: [
        no('inicio', local, resumo, [
          desafio(narrar, `Ouvir ${p} contar a história popular`, 'voz', ['relato-oral']),
          desafio(fonte, 'Começar pela fonte histórica do lugar', 'arquivo', ['registro-historico']),
          ...(memoria ? [acao('lenda-almanaque', 'Relembrar o contexto histórico já aprendido no Almanaque', 'lembranca', 'anotar', { marca: ['registro-historico'] })] : []),
        ], undefined, true),
        no('voz', a.lugar, `A voz popular tem um nome: ${classe}. Agora escute a historiadora sobre o registro do lugar.`,
          [desafio(lenz, 'Ouvir Dr. Lenz explicar o que está documentado', 'rascunho', ['registro-historico'])]),
        no('arquivo', lugar('archiv'), 'A referência do lugar não é a mesma coisa que o relato. Leia a versão popular com seu rótulo.',
          [desafio(ler, 'Ler o relato popular, como foi registrado', 'rascunho', ['relato-oral'])]),
        ...(memoria ? [no('lembranca', local, 'Fato documentado: ' + doc.texto,
          [acao('lenda-ir-relato', 'Voltar ao relato popular', 'arquivo', 'examinar')])] : []),
        no('rascunho', local, 'As duas fontes estão identificadas. Mas o folheto tem um problema: o que os dois moradores querem preservar?',
          [desafio(pedido, 'Ler a proposta de título (ficção do jogo)', 'decidir', ['pedido']),
            ...(revisao ? [desafio(emenda, 'Ler a nova sugestão escrita ao lado da rasura', 'decidir', ['pedido'])] : []),
            acao('lenda-bancada', 'Examinar a rasura na bancada (Avaliação 1)', 'rasura', 'examinar', { skill: { id: 'avaliacao', nivel: 1 } })]),
        no('rasura', lugar('werkstatt'), 'Ficção do jogo. Sob a rasura há duas propostas de título, “história verdadeira” e “história contada”. A divisão é editorial, não prova de nenhum acontecimento.',
          [acao('lenda-rasura-lida', 'Levar a leitura da margem à mesa de edição', 'decidir', 'anotar', { marca: ['pedido'] })]),
        no('decidir', local, 'As duas vozes esperam uma legenda. A história popular pode continuar no passeio?',
          escolhas, ['Uma tradição não é um erro a apagar.', 'O relato e o documento têm funções diferentes.', doc.texto, f.texto, `Dê ao relato o título “${classe}”. Não o anuncie como prova.`], true),
        ...finais(local, { placa: 'As duas classes de fonte ganharam espaço.', passeio: 'O passeio conserva a história, com a atribuição correta.', engano: 'O rascunho está contestado; a conversa pode continuar.' }),
      ],
      desfechos: {
        placa: { estado: 'concluida', texto: 'O folheto fictício ficou com dois títulos lado a lado. A história não perdeu a graça; a fonte do fato ficou indicada.', fatos: registro('classes-separadas'), memorias: [{ npc: s.pessoa.id, fato: 'dir-lenda-classes-separadas' }], recompensa: { itens: { 'dir-historia-duas-vozes': 1 }, conhecimentos: [f.id, doc.id] } },
        passeio: { estado: 'concluida', texto: `${p} ensaiou a próxima fala: ${classe} como ${classe.toLowerCase()}, fato com referência. Dr. Lenz aceitou a proposta sem pedir que a história popular desaparecesse.`, fatos: registro('relato-atribuido'), memorias: [{ npc: s.pessoa.id, fato: 'dir-lenda-relato-atribuido' }], recompensa: { itens: { euro: 1 }, conhecimentos: [f.id, doc.id], acessos: ['passeio-duas-vozes'] } },
        engano: { estado: 'falhou', texto: 'O título proposto não entrou na placa pública do jogo. Os moradores deixaram o rascunho contestado na mesa e convidam você a reconsiderar o que um relato pode contar.', fatos: registro('rascunho-contestado'), memorias: [{ npc: s.pessoa.id, fato: 'dir-lenda-rascunho-contestado' }], gancho },
      },
      ...pausa(p, 'O rascunho', revisao ? { fatos: registro('rascunho-contestado'), gancho } : undefined, { npc: s.pessoa.id, fato: 'dir-lenda-recusa' }),
    }
  },
}
export default familia
