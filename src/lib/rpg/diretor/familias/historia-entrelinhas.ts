// Micro-história em dois capítulos. Pessoas, folhas e depoimentos são inteiramente
// inventados; a pequena biografia ocupa uma lacuna, nunca o livro de registros real.
// O caso inteiro (fato, data, opção de leitura) é recuperado pelo ID do recibo anterior.
import type { Familia } from '../types'
import { base, LENZ, BRANDT, YILMAZ, loc, lugar, idFato, recuperar, origem, caso, dadoCaso, retorno, pausa, memoriasHistoricas,
  factual, ficcional, cruzar, lembrete, acao, type Questao, type Bilingue } from '../historia/autor'

interface PessoaDoCaderno {
  nome: string
  ano: number
  local: string
  q: Questao
  oficio: Bilingue
  leitura: string
  extrapolacao: string
  carta: Bilingue
  motivo: string
  contramotivo: string
}
const vidas: Record<string, PessoaDoCaderno> = {
  [idFato('muenster-brotmasse')]: {
    nome: 'Elsbeth', ano: 1321, local: 'Münsterplatz',
    q: { curta: { de: 'Am Münster: Brotmaße von 1270, 1317 und 1320. Für die Brote.', pt: 'No Münster: medidas de pão de 1270, 1317 e 1320. Para os pães.' },
      pergunta: 'O que as marcas do Münster ajudavam a conferir?', opcoes: ['As dimensões dos pães', 'O comprimento de uma carta', 'O nome de quem vende pão'],
      porque: ['Brotmaße significa medidas de pão.', 'Não são medidas de uma carta.', 'A medida não identifica quem a usa.'] },
    oficio: { de: 'Für Elsbeth: zum Münster. Zwei Brote vergleichen. Nicht verkaufen.', pt: 'Para Elsbeth: ao Münster. Comparar dois pães. Não vender.' },
    leitura: 'Elsbeth pode ter levado os pães para uma comparação de tamanho', extrapolacao: 'Elsbeth era a fiscal oficial de todos os padeiros',
    carta: { de: 'Für meine Schwester. Ich will ihr zeigen, wie groß ein Brot ist. Meinen Namen braucht niemand.', pt: 'Para minha irmã. Quero mostrar a ela o tamanho de um pão. Ninguém precisa do meu nome.' },
    motivo: 'Queria explicar a medida à irmã; preferia não pôr seu nome no relato', contramotivo: 'Queria ser nomeada fiscal',
  },
  [idFato('padaria-agua-1425')]: {
    nome: 'Grete', ano: 1426, local: 'Gerberau',
    q: { curta: { de: 'Wasser für Brot: aus dem Brunnen, nicht aus dem Bächle.', pt: 'Água para o pão: da fonte ou do poço, não do Bächle.' },
      pergunta: 'Que regra histórica vale para o recado de pão?', opcoes: ['Água do poço/fonte', 'Água dos Bächle', 'Qualquer água da rua'],
      porque: ['Brunnen é a fonte/o poço; a ordem excluía o Bächle.', 'O recado histórico exclui essa água.', 'A regra histórica distinguiu as fontes.'] },
    oficio: { de: 'Für Grete: zwei Krüge Wasser für den Brotteig. Woher?', pt: 'Para Grete: dois jarros de água para a massa do pão. De onde?' },
    leitura: 'Grete pode ter recebido a tarefa de levar água da fonte para a massa', extrapolacao: 'Grete tinha a autorização oficial para mudar a regra da guilda',
    carta: { de: 'Für meinen Bruder. Er lernt das Backen. Ich will ihm helfen. Schreibt bitte nicht meinen Namen auf.', pt: 'Para meu irmão. Ele está aprendendo a assar. Quero ajudá-lo. Por favor, não anotem meu nome.' },
    motivo: 'Queria ajudar o irmão a aprender o ofício; pediu discrição', contramotivo: 'Queria mudar a ordem dos padeiros',
  },
  [idFato('baechle-funcoes')]: {
    nome: 'Jakob', ano: 1515, local: 'Gerberau',
    q: { curta: { de: 'Wasser im Bächle: früher für den Alltag und gegen Feuer.', pt: 'Água no Bächle: antigamente para o dia a dia e para combater incêndios.' },
      pergunta: 'Qual era uma utilidade histórica da água?', opcoes: ['Ajudar no combate a incêndios', 'Marcar os limites das propriedades', 'Sinalizar a hora da feira'],
      porque: ['A referência menciona apagar incêndios.', 'Não diz que a água era limite de propriedade.', 'A água não indica horários de mercado.'] },
    oficio: { de: 'Für Jakob: die Eimer nicht in die Küche. Neben die Tür. Für den Notfall.', pt: 'Para Jakob: os baldes não para a cozinha. Ao lado da porta. Para emergência.' },
    leitura: 'Jakob pode ter ajudado a manter utensílios reservados para uma emergência', extrapolacao: 'Jakob comandava oficialmente todo o serviço de incêndios',
    carta: { de: 'Die Nachbarin ist allein. Ich möchte ihr helfen, ohne meinen Namen an die Tür zu schreiben.', pt: 'A vizinha está sozinha. Quero ajudá-la, sem escrever meu nome na porta.' },
    motivo: 'Queria ajudar uma vizinha sem receber crédito público', contramotivo: 'Queria que o nome dele estivesse escrito em todas as portas',
  },
  [idFato('gerberau-oficios')]: {
    nome: 'Martin', ano: 1515, local: 'Gewerbekanal',
    q: { curta: { de: 'Müller und Gerber brauchten Wasser. Das war der Gewerbekanal.', pt: 'Moleiros e curtidores precisavam de água. Para isso havia o canal de trabalho.' },
      pergunta: 'Para que servia este curso de água?', opcoes: ['Para ofícios que precisavam de água', 'Para a decoração da sala do conselho', 'Para indicar o endereço de uma universidade'],
      porque: ['O texto liga o Gewerbekanal a atividades de trabalho.', 'Não se trata de decoração.', 'Não trata de endereços universitários.'] },
    oficio: { de: 'Für Martin: zur Mühle am Gewerbekanal. Mehl für morgen.', pt: 'Para Martin: ao moinho no canal de trabalho. Farinha para amanhã.' },
    leitura: 'Martin pode ter ido ao moinho buscar farinha no canal de trabalho', extrapolacao: 'Martin era proprietário de todos os moinhos do canal',
    carta: { de: 'Für die Nachbarn. Gemeinsam wollen wir Brot backen. Bitte ohne meinen Namen erzählen.', pt: 'Para os vizinhos. Queremos assar pão juntos. Por favor, contem sem meu nome.' },
    motivo: 'Queria participar de um preparo de pão entre vizinhos; não queria destaque', contramotivo: 'Queria comprar todos os moinhos do canal',
  },
  [idFato('kaufhaus-mercado')]: {
    nome: 'Hanne', ano: 1535, local: 'Münsterplatz',
    q: { curta: { de: 'Kaufhaus: früher Handel, Zoll und Geld.', pt: 'Kaufhaus: antigamente comércio, alfândega e finanças.' },
      pergunta: 'A que atividades o edifício estava ligado?', opcoes: ['Comércio e alfândega', 'Aulas de música', 'Fabricação de relógios'],
      porque: ['Handel e Zoll são comércio e alfândega.', 'Não se trata de uma escola de música.', 'A fonte não trata de fabricar relógios.'] },
    oficio: { de: 'Für Hanne: zum Kaufhaus. Mit der Ware und der Abrechnung.', pt: 'Para Hanne: ao Kaufhaus. Com a mercadoria e a conta.' },
    leitura: 'Hanne pode ter acompanhado uma mercadoria e sua conta', extrapolacao: 'Hanne era chefe das finanças de toda a cidade',
    carta: { de: 'Die Rechnung ist für meinen Vater. Ich helfe ihm gern. Bitte erzählt die Geschichte ohne meinen Namen.', pt: 'A conta é para meu pai. Gosto de ajudá-lo. Por favor, contem a história sem meu nome.' },
    motivo: 'Queria ajudar o pai com a conta; não buscava reconhecimento público', contramotivo: 'Queria tomar para si o cargo de chefe das finanças',
  },
}
const familia: Familia = {
  ...base, id: 'dir-historia-entrelinhas', tom: 'afeto', modalidade: 'investigacao', duracao: 'capitulos', minutos: 6,
  slots: {
    incidentes: [
      { id: 'primeira-pagina', nome: 'A linha que falta', necessidade: 'Uma folha de uma reconstrução literária ficou sem contexto; quem poderia ter escrito isto?' },
      { id: 'rever-pagina', nome: 'Uma margem para rever', necessidade: 'O papel recebeu uma certeza que a evidência não sustenta. Há tempo de emendar.' },
      { id: 'segunda-pagina', nome: 'A letra do outro lado', necessidade: 'A primeira leitura abriu uma segunda folha: agora a pergunta é pessoal.' },
      { id: 'rever-carta', nome: 'As entrelinhas pedem cuidado', necessidade: 'O relato ficou mais categórico do que a carta permite. É possível retificar.' },
    ],
    pessoas: [
      { id: LENZ, nome: 'Dr. Lenz', motivacao: 'Quer mostrar como contar uma vida comum sem fabricar uma biografia oficial.' },
      { id: YILMAZ, nome: 'Frau Yilmaz', motivacao: 'Quer ler histórias de gente que trabalhava na cidade, sem que só os grandes nomes apareçam.' },
      { id: BRANDT, nome: 'Herr Brandt', motivacao: 'Quer encadernar histórias em que as lacunas também tenham lugar.' },
    ],
    lugares: [loc('archiv'), loc('muensterplatz'), loc('antiquariat')],
    objetos: [
      { id: 'caderno', nome: 'caderno de reconstrução literária', pista: 'a primeira folha é costurada e a segunda está solta' },
      { id: 'envelope', nome: 'envelope de duas folhas narrativas', pista: 'as folhas têm títulos escritos a lápis' },
    ],
  },
  items: [{ id: 'dir-historia-caderno', kind: 'lembranca', nome: 'Heft der kleinen Geschichten', glosa: 'caderno de micro-histórias fictícias', origem: 'archiv', usos: [], raridade: 'incomum', unico: true }],
  memoria: memoriasHistoricas([LENZ, YILMAZ, BRANDT], {
    'dir-vida-recusa': { de: 'Kein Problem. Wir haben noch Zeit.', pt: 'Sem problema. Ainda temos tempo.' },
    'dir-vida-primeira-separada': { de: "Die Quelle und die erfundene Seite liegen getrennt.", pt: "A fonte e a página inventada ficam separadas." },
    'dir-vida-primeira-lida': { de: "Die Frage nach dem zweiten Blatt ist noch da.", pt: "A pergunta sobre a segunda folha continua aqui." },
    'dir-vida-carta-reservada': { de: "Wir haben die Stimme im Brief respektiert.", pt: "Respeitamos a voz da carta." },
    'dir-vida-leitura-anonima': { de: "Der Name ist nicht nötig, um die Geschichte zu erzählen.", pt: "O nome não é necessário para contar a história." },
    'dir-vida-rascunho-contestado': { de: "In unserem Heft bleibt Platz für eine Korrektur.", pt: "No caderno ainda há espaço para uma correção." },
  }),
  compor(s, c, g) {
    const incidente = s.incidente.id
    const primeiro = incidente === 'primeira-pagina', segundo = ['segunda-pagina','rever-carta'].includes(incidente)
    if (primeiro === !!g || ({ [LENZ]: 'archiv', [YILMAZ]: 'muensterplatz', [BRANDT]: 'antiquariat' })[s.pessoa.id] !== s.lugar.id) return null
    const ano = Number(c.dia.slice(0,4))
    const permitidos = Object.fromEntries(Object.entries(vidas).filter(([, vida]) => vida.ano <= ano))
    const r = recuperar(c, s, g, permitidos, { lugar: ['gerberau', 'muensterplatz', 'Gewerbekanal'], tema: ['água', 'pão', 'comércio'], classe: 'documentado' })
    if (!r) return null
    const { fato: f, carta: a } = r, p = s.pessoa.nome, local = s.lugar.nome
    const modo = dadoCaso(c, g, 'modo') === 'conversa' ? 'conversa' : 'arquivo'
    const historia = `${a.nome}, em ${a.ano} (pessoa e ano da trama inventados)`
    const resumo = segundo
      ? `Ficção do jogo. ${p} voltou com a segunda folha da história de ${historia}. ${modo === 'conversa' ? 'Depois da leitura em voz alta, alguém imaginou como a pessoa se sentiria ao ouvi-la.' : 'Ao separar a nota da referência histórica, surgiu a folha que estava dobrada.'} Agora o pequeno papel sugere por que ${a.nome} fez o que fez. A carta não é documento real.`
      : `Ficção do jogo. ${p} apresenta um ${s.objeto.nome} sobre ${historia}. ${s.objeto.pista[0].toUpperCase() + s.objeto.pista.slice(1)}. ${s.incidente.necessidade} ${s.pessoa.motivacao} A vida e os papéis são inventados; a história do lugar é pesquisada separadamente.`
    const q = {
      curta: segundo ? a.carta : a.oficio,
      longa: segundo ? { de: 'Auf dem zweiten Blatt steht als erfundene Stimme: ' + a.carta.de, pt: 'Na segunda folha está, como voz inventada: ' + a.carta.pt }
        : { de: 'Ein Zettel im Heft, als Spieltext geschrieben: ' + a.oficio.de, pt: 'Um bilhete no caderno, escrito como texto do jogo: ' + a.oficio.pt },
      pergunta: segundo ? 'Que desejo aparece na carta inventada?' : 'A quem o bilhete se dirige?',
      opcoes: (segundo ? [a.motivo, a.contramotivo, 'Queria transformar o papel em prova histórica'] : [a.nome, p, 'Ao prefeito']) as [string,string,string],
      porque: (segundo ? ['A carta associa uma pequena ajuda pessoal à vontade de não receber crédito público.', 'A carta não diz isso.', 'Uma carta inventada não é prova histórica.']
        : [`„Für ${a.nome}“ é a dedicatória da folha.`, 'A pessoa que mostra a folha não é o seu destinatário.', 'Nenhum prefeito é mencionado.']) as [string,string,string],
      unidades: ['de.A1.datas', 'de.A2.recado'] as [string,string],
    }
    const recado = ficcional('vida-folha', q)
    const memoria = lembrete(c, f, recado)
    const registro = (status: string, como = modo) => caso(c, g, f, status, { modo: como, etapa: segundo ? 2 : 1 })
    const proximo = retorno(familia.id, s, 'segunda-pagina', `${p} vai preparar a segunda folha de ${a.nome}. Depois de mais um dia jogado, há uma nova pergunta.`)
    const corrigir = retorno(familia.id, s, segundo ? 'rever-carta' : 'rever-pagina', `${p} deixou uma margem para rediscutir a história de ${a.nome}.`)
    return {
      titulo: `${segundo ? 'A letra do outro lado' : 'A linha que falta'} · ${a.nome}`, resumo,
      origem: origem(c, s, [f], ['bib-ficcao-nas-lacunas', 'bib-tema-do-bairro'], !!memoria),
      objetivos: segundo ? ['Ouvir ou ler a carta inventada e relembrar o chão histórico da primeira folha.', 'Respeitar a vontade expressa na carta, sem tratar invenção como documento.']
        : ['Cruzar a pequena tarefa da folha com a história do lugar.', 'Escolher como apresentar a primeira leitura e deixar a outra página em aberto.'],
      alternativas: ['mesa', 'voz'],
      ...cruzar({
        local, resumo, primeiro: factual('vida-contexto', f, a.q), recado,
        depoimento: ficcional('vida-depoimento', q, 'ouvir', s.pessoa.id), consulta: factual('vida-local', f, a.q),
        pontoArquivo: lugar('archiv'), pontoConsulta: a.local,
        depoisArquivo: segundo ? 'O contexto real está separado da reconstrução. Leia agora a voz imaginada da pessoa.' : 'O lugar tem uma história documentada. A folha que lhe deram tem uma dedicatória.',
        depoisDepoimento: 'O bilhete é uma pista inventada, não uma prova. Compare com o que a fonte histórica sustenta.',
        textoArquivo: 'Pesquisar o contexto real do lugar', textoConversa: segundo ? `Ouvir ${p} ler a carta inventada` : `Ouvir ${p} ler a primeira folha`,
        textoRecado: segundo ? 'Ler a carta do outro lado' : 'Ler a dedicatória fictícia', textoConsulta: 'Conferir a referência histórica do lugar',
        bancada: { linha: factual('vida-bancada-fonte', f, a.q), texto: 'Examinar a dobra da folha na bancada (Avaliação 1)', objetivo: `Uma dobra deixa visível a frase inteira. Ficção do jogo: ${q.curta.pt} Ainda é preciso conferir o contexto histórico.` },
        revisao: incidente.startsWith('rever-') ? { texto: 'Examinar a pergunta que outro leitor escreveu na margem', linha: ficcional('vida-emenda', {
          ...q, curta: { de: 'Eine Frage, kein Beweis. ' + q.curta.de, pt: 'Uma pergunta, não uma prova. ' + q.curta.pt },
          longa: { de: 'Ich habe an den Rand ein Fragezeichen gesetzt: Der Text ist erfunden, wir sollten bei einer möglichen Lesart bleiben. ' + q.curta.de, pt: 'Pus um ponto de interrogação na margem: o texto é inventado, deveríamos manter uma leitura possível. ' + q.curta.pt },
        }) } : undefined,
        memoria, conclusao: segundo ? 'A carta imaginada dá outra dimensão à primeira página. Como contar isso?' : 'O bilhete e a história local oferecem uma leitura possível, não uma certidão. Como interpretar a tarefa?',
        ajudaFinal: ['O documento histórico dá contexto, não confirma esta pessoa.', 'Leia o bilhete fictício como uma hipótese literária.', f.texto, q.curta.pt,
          segundo ? a.motivo + '. Conte sem atribuir uma identidade real.' : a.leitura + '. Não atribua um cargo sem prova.'],
        decidir: segundo ? [
          acao('vida-mesa', `Arquivar a carta fictícia em envelope privado: ${a.motivo}`, 'mesa'),
          acao('vida-voz', 'Compartilhar uma versão anônima, explicitamente inventada, com o pequeno grupo', 'voz', 'perguntar'),
          acao('vida-engano', 'Publicar o nome e a carta como prova de uma biografia histórica', 'engano'),
        ] : [
          acao('vida-mesa', `Anotar como reconstrução possível: ${a.leitura}`, 'mesa'),
          acao('vida-voz', `Ler em voz alta a hipótese “${a.leitura}”, mantendo a lacuna aberta`, 'voz', 'perguntar'),
          acao('vida-engano', `Afirmar como certeza: ${a.extrapolacao}`, 'engano'),
        ],
        finais: { mesa: segundo ? 'A carta tem um lugar privado.' : 'A primeira folha e a referência ficaram separadas.', voz: segundo ? 'A pequena história ficou anônima.' : 'A primeira leitura em voz alta deixou uma pergunta.', engano: 'O rascunho questionado ficou à espera de outra leitura.' },
      }),
      desfechos: {
        mesa: { estado: 'concluida', texto: segundo ? 'A carta fictícia fica com a própria voz, sem virar certidão pública. Você e o curador fecharam a história com um espaço em branco.' : `${p} deixou a primeira folha com a referência, assinalando a reconstrução como invenção. Ao dobrá-la, encontrou o título da segunda página.`,
          fatos: registro(segundo ? 'carta-reservada' : 'primeira-separada', 'arquivo'), memorias: [{ npc: s.pessoa.id, fato: segundo ? 'dir-vida-carta-reservada' : 'dir-vida-primeira-separada' }], recompensa: { conhecimentos: [f.id], ...(segundo ? { itens: { 'dir-historia-caderno': 1 } } : { skills: ['investigacao'] }) }, gancho: segundo ? undefined : proximo },
        voz: { estado: 'concluida', texto: segundo ? 'O grupo ouviu uma história anônima, explicitamente ficcional, sobre alguém que cuidava dos outros. No fim, uma pessoa deixou uma linha em branco para outra voz.' : `${p} e os ouvintes guardaram a tarefa de ${a.nome} como possibilidade literária. Alguém perguntou o que essa pessoa desejava para si.`,
          fatos: registro(segundo ? 'leitura-anonima' : 'primeira-lida', 'conversa'), memorias: [{ npc: s.pessoa.id, fato: segundo ? 'dir-vida-leitura-anonima' : 'dir-vida-primeira-lida' }], recompensa: { conhecimentos: [f.id], ...(segundo ? { acessos: ['roda-de-micro-historias'], itens: { euro: 2 } } : { itens: { euro: 1 } }) }, gancho: segundo ? undefined : proximo },
        engano: { estado: 'falhou', texto: 'A afirmação ficou no caderno sob a nota “rascunho ficcional contestado”, não como biografia. A pessoa que lê ao lado propõe comparar a outra margem na próxima visita.',
          fatos: registro('rascunho-contestado'), memorias: [{ npc: s.pessoa.id, fato: 'dir-vida-rascunho-contestado' }], gancho: corrigir },
      },
      ...pausa(p, 'O caderno', g ? { fatos: registro('folha-reservada'), gancho: retorno(familia.id, s, incidente, 'A folha continua reservada para sua próxima leitura.') } : undefined, { npc: s.pessoa.id, fato: 'dir-vida-recusa' }),
    }
  },
}
export default familia
