// Uma exposição universitária imaginária (não uma programação real do Uniseum).
// A ficha da universidade é factual; as peças e solicitações de montagem são ficção.
import type { Familia } from '../types'
import { base, LENZ, loc, lugar, idFato, recuperar, origem, caso, retorno, pausa,
  factual, ficcional, etiquetar, cruzar, lembrete, acao, desafio, type Questao, type Bilingue } from '../historia/autor'
import { residente } from '../../residentes'

const VOGT = 'cidade-res-vogt'
interface Painel {
  tema: string
  q: Questao
  certo: Bilingue
  errado: Bilingue
}
const paineis: Record<string, Painel> = {
  [idFato('universidade-1457')]: {
    tema: 'a fundação',
    q: { curta: { de: 'Gründung der Universität: 21. September 1457.', pt: 'Fundação da universidade: 21 de setembro de 1457.' },
      pergunta: 'O que ocorreu em 1457?', opcoes: ['A fundação', 'O início das aulas', 'A adoção do nome Ludwig'],
      porque: ['„Gründung“ é fundação.', 'Fundação não significa primeiro dia de aula.', 'Ludwig não é o fundador indicado.'], unidades: ['de.A1.datas', 'de.B1.relato'] },
    certo: { de: 'Gründung, 1457. Kein Original.', pt: 'Fundação, 1457. Não é um original.' },
    errado: { de: 'Erster Unterricht, 1457.', pt: 'Primeiras aulas, 1457.' },
  },
  [idFato('universidade-aulas')]: {
    tema: 'os primeiros estudantes',
    q: { curta: { de: 'Unterricht ab 1460. 214 Studenten.', pt: 'Aulas a partir de 1460. 214 estudantes.' },
      pergunta: 'A que se referem os 214?', opcoes: ['Aos estudantes quando começaram as aulas', 'Aos professores no dia da fundação', 'Aos documentos da biblioteca'],
      porque: ['Studenten são estudantes; Unterricht são as aulas.', 'A frase não conta professores.', 'O número não é de documentos.'], unidades: ['de.A1.datas', 'de.B1.relato'] },
    certo: { de: 'Beginn des Unterrichts, 1460. Kein Original.', pt: 'Início das aulas, 1460. Não é um original.' },
    errado: { de: 'Gründung der Universität, 1460.', pt: 'Fundação da universidade, 1460.' },
  },
  [idFato('universidade-ludwig')]: {
    tema: 'um nome que mudou',
    q: { curta: { de: 'Ludwig half der Universität 1818. Daher der Name.', pt: 'Ludwig ajudou a universidade em 1818. Daí o nome.' },
      pergunta: 'Qual é a relação de Ludwig com a universidade?', opcoes: ['Ajudou a universidade a continuar', 'Fundou a universidade medieval', 'Era um dos primeiros estudantes'],
      porque: ['„half“ indica ajuda; a instituição já existia.', 'Não foi a fundação medieval.', 'O texto não o identifica como estudante.'], unidades: ['de.A1.datas', 'de.B1.relato'] },
    certo: { de: 'Ludwig half 1818. Kein Original.', pt: 'Ludwig ajudou em 1818. Não é um original.' },
    errado: { de: 'Ludwig gründete die Universität 1818.', pt: 'Ludwig fundou a universidade em 1818.' },
  },
  [idFato('rathaus-universidade')]: {
    tema: 'uma sala que mudou de uso',
    q: { curta: { de: 'Heute Rathaus. Früher Universität, auch Medizin.', pt: 'Hoje prefeitura. Antes universidade, inclusive medicina.' },
      pergunta: 'O que a ficha diz do prédio?', opcoes: ['Já abrigou salas universitárias', 'Só abrigou a administração municipal', 'É atualmente uma faculdade de medicina'],
      porque: ['Früher indica o uso anterior.', 'Houve outro uso.', 'Heute Rathaus: não é o uso atual da prefeitura.'] },
    certo: { de: 'Das heutige Rathaus: früher Universität. Kein Original.', pt: 'A prefeitura atual: antes universidade. Não é um original.' },
    errado: { de: 'Das Rathaus ist heute eine Universität.', pt: 'A prefeitura hoje é uma universidade.' },
  },
}

const vogt = residente(VOGT)!
const familia: Familia = {
  ...base, id: 'dir-historia-exposicao', tom: 'descoberta', modalidade: 'producao', duracao: 'curta', minutos: 5,
  npcs: { [VOGT]: { nome: vogt.nome, papel: vogt.papel, lingua: 'de' } },
  slots: {
    incidentes: [
      { id: 'vitrine', nome: 'A legenda que falta', necessidade: 'A mostra universitária fictícia precisa de uma etiqueta que diferencie contexto histórico e peça didática.' },
      { id: 'emenda', nome: 'Uma emenda na vitrine', necessidade: 'Um visitante deixou uma pergunta na etiqueta provisória: o que ali é original?' },
    ],
    pessoas: [
      { id: LENZ, nome: 'Dr. Lenz', motivacao: 'É a curadora convidada da pequena mostra e quer que uma criança possa entender a etiqueta.' },
      { id: VOGT, nome: vogt.nome, motivacao: 'Ajuda a curadora Dr. Lenz a preparar uma mesa para os colegas e não quer que a peça pareça autêntica.' },
    ],
    lugares: [loc('archiv'), loc('cafe'), loc('muensterplatz')],
    objetos: [
      { id: 'folha', nome: 'folha manuscrita de demonstração', pista: 'a marca “Muster” (modelo)' },
      { id: 'cartao', nome: 'cartão de catálogo de demonstração', pista: 'o verso diz “Muster” (modelo)' },
    ],
  },
  items: [{ id: 'dir-historia-mostruario', kind: 'lembranca', nome: 'Kleiner Ausstellungskatalog', glosa: 'catálogo da exposição fictícia', origem: 'archiv', usos: [], raridade: 'incomum', unico: true }],
  memoria: Object.fromEntries([LENZ, VOGT].map(id => [id, {
    'dir-expo-recusa': { de: 'Kein Problem. Wir haben noch Zeit.', pt: 'Sem problema. Ainda temos tempo.' },
    'dir-expo-cuidada': { de: 'Unser Muster ist jetzt gut beschriftet.', pt: 'Agora nosso modelo tem uma boa etiqueta.' },
    'dir-expo-contestada': { de: 'Die Frage nach dem Original war wichtig.', pt: 'A pergunta sobre o original foi importante.' },
  }])),
  compor(s, c, g) {
    const emenda = s.incidente.id === 'emenda'
    if (emenda !== !!g || (s.pessoa.id === LENZ ? s.lugar.id === 'cafe' : s.lugar.id === 'archiv')) return null
    const r = recuperar(c, s, g, paineis, { lugar: ['Alte Universität', 'rathausplatz', 'muensterplatz'], tema: 'universidade', classe: 'documentado' })
    if (!r) return null
    const { fato: f, carta: a } = r, p = s.pessoa.nome
    const q = { curta: { de: 'Muster. Für die Ausstellung. Kein Original.', pt: 'Modelo. Para a exposição. Não é um original.' },
      longa: { de: 'Für die Ausstellung haben wir dieses Muster angefertigt. Es soll den Zusammenhang erklären, ist aber kein historisches Original.', pt: 'Fizemos este modelo para a exposição. Ele deve explicar o contexto, mas não é um original histórico.' },
      pergunta: 'Qual estatuto deve aparecer na etiqueta?', opcoes: ['Modelo didático do jogo', 'Documento original da universidade', 'Cópia certificada de uma peça do acervo'] as [string, string, string],
      porque: ['Muster e kein Original indicam uso didático.', 'O recado nega explicitamente a autenticidade.', 'Não diz que foi copiado de uma peça real.'] as [string, string, string],
      unidades: ['de.A1.datas', 'de.A2.recado'] as [string, string] }
    const ficha = ficcional('expo-ficha', q)
    const memoria = lembrete(c, f, ficha)
    const aprendeuComIris = c.fatos['conhecimento:legenda-honesta']?.valor === true
    const iris = aprendeuComIris ? 'Iris emprestou a ideia da legenda honesta: um esboço não precisa fingir que é um documento. Você pode montar a mesa pelo método dela. ' : ''
    const pergunta = emenda ? 'Uma etiqueta provisória voltou à mesa com uma pergunta a lápis.' : 'Uma criança aponta para a vitrine: „Ist das echt?“ (É de verdade?)'
    const resumo = `Ficção do jogo. ${p} mostra ${s.objeto.id === 'folha' ? 'uma' : 'um'} ${s.objeto.nome}. ${pergunta} No verso está escrito „Muster“ (modelo). O tema da mostra é ${a.tema} da universidade de Freiburg. ${iris}A curadora quer que todos possam tocar a peça e entender a sua história, sem confundi-la com um original. Que legenda fica na mesa?`
    const gancho = retorno(familia.id, s, 'emenda', 'A curadora reservou uma etiqueta nova para corrigir a vitrine de demonstração.')
    const registro = (status: string) => [...caso(c, g, f, status),
      { chave: 'dir-exposicao:etiqueta', valor: status === 'etiqueta-contestada' ? 'contestada' : 'cuidada' }]
    const fala = etiquetar('expo-legenda',
      [a.certo, { de: a.errado.de + ' Kein Original.', pt: a.errado.pt + ' Não é um original.' },
        { de: 'Ein historisches Original.', pt: 'Um original histórico.' }],
      ['A formulação conserva o contexto documentado e o estatuto do modelo.', 'Essa formulação não corresponde à referência histórica.', 'O objeto do jogo não é um original.'], s.pessoa.id)
    const grafo = cruzar({
      local: s.lugar.nome, resumo, primeiro: factual('expo-referencia', f, a.q),
      recado: ficha, depoimento: ficcional('expo-curadora', {
        ...q,
        curta: { de: 'Das ist unser Muster. Wir zeigen es den Besuchern. Es ist kein Original.', pt: 'Este é nosso modelo. Mostramos aos visitantes. Não é um original.' },
        longa: { de: 'Wir wollen, dass die Leute das Stück in die Hand nehmen dürfen. Deshalb haben wir ein Muster für die Ausstellung gemacht, kein Original aus der Geschichte der Universität.', pt: 'Queremos que as pessoas possam pegar a peça nas mãos. Por isso fizemos um modelo para a exposição, não um original da história da universidade.' },
      }, 'ouvir', s.pessoa.id),
      consulta: factual('expo-cronologia', f, a.q),
      pontoArquivo: lugar('archiv'), pontoConsulta: 'mesa da mostra universitária (ficção)',
      depoisArquivo: 'A referência institucional está na mesa. O papel que você recebeu tem uma ficha própria: o que ela diz?',
      depoisDepoimento: 'A curadoria esclareceu o estatuto da peça. Resta situar o tema na história da instituição.',
      textoArquivo: 'Ler uma referência da universidade', textoConversa: `Ouvir ${p} explicar a peça`,
      textoRecado: 'Ler a ficha fictícia da montagem', textoConsulta: 'Conferir a cronologia institucional',
      bancada: { linha: factual('expo-bancada-fonte', f, a.q), texto: 'Examinar o verso sob a lupa (Avaliação 1)', objetivo: `A luz mostra ${s.objeto.pista}. Não é documento histórico. Agora consulte o contexto real.` },
      revisao: emenda ? { texto: 'Ler a pergunta do visitante que levou à emenda', linha: ficcional('expo-pergunta', {
        ...q,
        curta: { de: 'Ist das ein Original? Hinten steht doch „Muster“.', pt: 'É um original? Mas no verso está escrito “modelo”.' },
        longa: { de: 'Ich konnte das Stück anfassen. Auf der Rückseite habe ich „Muster“ gelesen. Bitte schreibt auf die Karte, ob ich ein Original oder ein Modell vor mir habe.', pt: 'Pude pegar a peça na mão. No verso li “modelo”. Por favor, escrevam na etiqueta se tenho diante de mim um original ou um modelo.' },
      }) } : undefined,
      memoria, conclusao: 'A referência institucional e a ficha fictícia estão lado a lado. O que irá para a mesa do público?',
      ajudaFinal: ['Uma data não torna autêntico um papel.', 'Olhe o uso de Muster na ficha.', f.texto, q.curta.pt, a.certo.pt],
      decidir: [
        desafio(fala, 'Escrever em alemão a legenda da peça para a curadoria', 'legenda'),
        ...(aprendeuComIris ? [acao('expo-iris', 'Montar a mesa como Iris: desenho de um lado, fonte do outro', 'consulta')] : []),
        acao('expo-dossie', 'Organizar uma mesa de consulta com a referência e o modelo separados, sem atribuir autenticidade ao papel', 'consulta'),
        acao('expo-erro', `Pendurar a etiqueta “${a.errado.pt}”`, 'engano'),
        acao('expo-autentico', 'Classificar a peça inventada como original histórico', 'engano'),
      ],
      finais: { legenda: 'A etiqueta vai para a vitrine de demonstração.', consulta: 'A mesa recebe dois documentos explicitamente distintos.', engano: 'Uma pergunta do público pede revisão.' },
    })
    return {
      titulo: `${emenda ? 'A vitrine pede uma emenda' : 'Mostra de papel'} · ${a.tema}`, resumo,
      origem: origem(c, s, [f], ['bib-micro-historia-do-objeto', 'bib-traducao-revisavel'], !!memoria),
      objetivos: ['Distinguir a referência histórica do modelo feito para a mostra.', 'Escrever uma legenda ou montar a mesa de consulta.'],
      alternativas: ['legenda', 'consulta'],
      ...grafo, falas: [...grafo.falas, fala],
      desfechos: {
        legenda: { estado: 'concluida', texto: 'A curadora pôs a etiqueta recomendada na mostra fictícia. O visitante agora sabe por que a peça está ali, sem confundi-la com um original.', fatos: registro('etiqueta-corrigida'), memorias: [{ npc: s.pessoa.id, fato: 'dir-expo-cuidada' }], recompensa: { itens: { euro: 3 }, conhecimentos: [f.id], acessos: ['mesa-universitaria'] } },
        consulta: { estado: 'concluida', texto: 'Dois separadores ficaram na mesa: “referência histórica” e “modelo do jogo”. Lena anotou sua ideia para a apresentação da turma.', fatos: registro('fontes-separadas'), memorias: [{ npc: s.pessoa.id, fato: 'dir-expo-cuidada' }], recompensa: { itens: { 'dir-historia-mostruario': 1 }, conhecimentos: [f.id], skills: ['investigacao'] } },
        engano: { estado: 'falhou', texto: 'A curadora retirou a etiqueta e a guardou como rascunho contestado. Um visitante perguntou se a ficha da peça e a fonte histórica eram a mesma coisa. Sua pergunta pode guiar a revisão.', fatos: registro('etiqueta-contestada'), memorias: [{ npc: s.pessoa.id, fato: 'dir-expo-contestada' }], gancho },
      },
      ...pausa(p, 'O modelo didático', emenda ? { fatos: registro('etiqueta-contestada'), gancho } : undefined, { npc: s.pessoa.id, fato: 'dir-expo-recusa' }),
    }
  },
}
export default familia
