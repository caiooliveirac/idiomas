// O objeto é uma peça inventada para o jogo; nunca uma reprodução de foto de acervo.
// A datação é um intervalo/compatibilidade, não um ano adivinhado pela silhueta.
import type { Familia } from '../types'
import { base, LENZ, BRANDT, loc, lugar, idFato, recuperar, origem, caso, retorno, pausa, memoriasHistoricas,
  factual, ficcional, cruzar, lembrete, acao, type Questao } from '../historia/autor'

interface Vista {
  assunto: string
  sinal: string
  questao: Questao
  legenda: string
  engano: string
}
const vistas: Record<string, Vista> = {
  [idFato('martinstor-reforma')]: {
    assunto: 'Martinstor', sinal: 'a torre alta e a passagem para o bonde',
    questao: { curta: { de: 'Früher: 22 Meter. Dann kam der Umbau für die Straßenbahn.', pt: 'Antes: 22 metros. Depois veio a reforma para o bonde.' },
      pergunta: 'A passagem do bonde pertence a qual fase do portão?', opcoes: ['À reforma moderna', 'À primeira construção medieval', 'A uma reforma ainda não realizada'],
      porque: ['O texto associa a alteração à chegada do bonde.', 'A torre medieval era bem mais baixa.', 'O passado da frase indica uma obra já feita.'] },
    legenda: 'Martinstor, compatível com a forma após a reforma', engano: 'Martinstor, a forma baixa anterior à reforma',
  },
  [idFato('schlossberg-bismarck')]: {
    assunto: 'Schlossberg', sinal: 'a Bismarckturm identificada pelo nome, sem confundi-la com a Schlossbergturm',
    questao: { curta: { de: 'Der Bismarckturm ist von 1906.', pt: 'A Bismarckturm é de 1906.' },
      pergunta: 'Se a torre está na vista, qual limite é seguro?', opcoes: ['1906 ou depois', 'Antes de 1906', 'Exatamente 1906'],
      porque: ['A torre já precisava existir; a foto não precisa ser do ano da construção.', 'Uma torre pronta não pode anteceder sua construção.', 'O ano da obra não data a imagem com precisão.'], unidades: ['de.A1.datas', 'de.B1.relato'] },
    legenda: 'Bismarckturm, vista não anterior a 1906', engano: 'Bismarckturm, vista de 1880',
  },
  [idFato('baechle-beira-rua')]: {
    assunto: 'Gerberau', sinal: 'um Bächle junto à lateral da rua, não no meio',
    questao: { curta: { de: 'Früher in der Mitte. Zwischen 1840 und 1858 kam das Bächle an den Rand.', pt: 'Antes no centro. Entre 1840 e 1858 o Bächle passou para a lateral.' },
      pergunta: 'O que a posição junto à calçada sugere?', opcoes: ['Compatibilidade com a mudança do século XIX', 'Que toda a cidade já tinha canais laterais em 1840', 'Que a foto é exatamente de 1858'],
      porque: ['A mudança ocorreu ao longo de um intervalo, não necessariamente simultaneamente.', 'A fonte não afirma isso sobre todas as ruas.', 'A posição não permite fixar um ano exato.'] },
    legenda: 'Bächle lateral, imagem compatível com a reforma oitocentista (data em aberto)', engano: 'Bächle lateral, prova de que a mudança inteira ocorreu em 1858',
  },
  [idFato('rathaus-universidade')]: {
    assunto: 'Rathausplatz', sinal: 'o prédio da atual Neues Rathaus e a anotação Universität',
    questao: { curta: { de: 'Heute Rathaus. Früher: Räume der Universität.', pt: 'Hoje prefeitura. Antes: salas da universidade.' },
      pergunta: 'Qual uso anterior explica a anotação Universität?', opcoes: ['Salas da universidade', 'Uma estação do trem', 'Uma residência do antigo prefeito'],
      porque: ['O texto documenta o uso universitário anterior do edifício.', 'Não descreve uma estação.', 'Não identifica uma residência particular.'] },
    legenda: 'O prédio da Neues Rathaus, referência ao antigo uso universitário', engano: 'A anotação prova que a prefeitura ainda é uma sala de aula',
  },
}

const familia: Familia = {
  ...base, id: 'dir-historia-achado', tom: 'misterio', modalidade: 'investigacao', duracao: 'curta', minutos: 5,
  slots: {
    incidentes: [
      { id: 'atribuir', nome: 'Duas vistas, um envelope', necessidade: 'Um envelope perdeu sua legenda e só uma das duas cópias corresponde ao pedido.' },
      { id: 'rever', nome: 'O verso da etiqueta', necessidade: 'Uma etiqueta provisória está contestada; há espaço no verso para uma retificação.' },
    ],
    pessoas: [
      { id: BRANDT, nome: 'Herr Brandt', motivacao: 'Quer devolver ao álbum doméstico a vista certa, sem inventar a data.' },
      { id: LENZ, nome: 'Dr. Lenz', motivacao: 'Quer deixar uma legenda auditável na mesa de consulta.' },
    ],
    lugares: [loc('antiquariat'), loc('archiv')],
    objetos: [
      { id: 'postal', nome: 'cartão-postal sem data', pista: 'um pequeno círculo desenhado a lápis' },
      { id: 'foto', nome: 'fotografia sem data', pista: 'dois riscos no canto inferior' },
    ],
  },
  items: [{ id: 'dir-historia-vista', kind: 'lembranca', nome: 'Ansichtenblatt', glosa: 'folha de vistas do jogo', origem: 'antiquariat', usos: [], raridade: 'incomum', unico: true }],
  memoria: memoriasHistoricas([LENZ, BRANDT], {
    'dir-vista-recusa': { de: 'Kein Problem. Wir haben noch Zeit.', pt: 'Sem problema. Ainda temos tempo.' },
    'dir-vista-etiqueta-corrigida': { de: "Die Beschriftung sagt nur, was wir wissen.", pt: "A etiqueta só diz o que sabemos." },
    'dir-vista-album': { de: "Rosa hat jetzt das richtige Bild im Album.", pt: "Rosa agora tem a vista certa no álbum." },
    'dir-vista-etiqueta-contestada': { de: "Eine falsche Beschriftung darf eine neue Frage werden.", pt: "Uma etiqueta errada pode virar uma nova pergunta." },
  }),
  compor(s, c, g) {
    const rever = s.incidente.id === 'rever'
    if (rever !== !!g || (s.pessoa.id === BRANDT) !== (s.lugar.id === 'antiquariat')) return null
    // Não situar cartões fotográficos modernos em cenas anteriores ao século XX.
    if (Number(c.dia.slice(0, 4)) < 1900 && s.objeto.id === 'postal') return null
    const r = recuperar(c, s, g, vistas, { lugar: ['Martinstor', 'schlossberg', 'gerberau', 'rathausplatz'], tema: ['fotografia', 'arquitetura'], classe: 'documentado' })
    if (!r) return null
    const { fato: f, carta: v } = r
    const p = s.pessoa.nome, o = s.objeto.nome, local = s.lugar.nome
    const nota = s.objeto.id === 'postal'
      ? { de: 'Für Rosa: das Bild mit dem Kreis. Nicht die Kopie ohne Kreis.', pt: 'Para Rosa: a imagem com o círculo. Não a cópia sem círculo.' }
      : { de: 'Für Rosa: das Bild mit zwei Strichen. Nicht das andere.', pt: 'Para Rosa: a imagem com dois riscos. Não a outra.' }
    const notaLonga = { de: 'Für Rosa ist nur das markierte Bild bestimmt; die andere Kopie bleibt im Umschlag. Auf eine Jahreszahl habe ich verzichtet. ' + nota.de,
      pt: 'Só a imagem marcada é destinada a Rosa; a outra cópia fica no envelope. Deixei de escrever um ano. ' + nota.pt }
    const q = { curta: nota, longa: notaLonga,
      pergunta: 'O que identifica o exemplar destinado ao envelope de Rosa?',
      opcoes: [s.objeto.pista, 'O exemplar sem marca', 'As duas cópias'] as [string, string, string],
      porque: ['A dedicatória identifica a cópia marcada.', 'O bilhete exclui a outra cópia.', 'Há só uma imagem destinada à pessoa.'] as [string, string, string],
      unidades: ['de.A1.datas', 'de.A2.recado'] as [string, string] }
    const doc = factual('vista-fonte', f, v.questao)
    const recado = ficcional('vista-verso', q)
    const fala = ficcional('vista-rosa', {
      ...q,
      curta: s.objeto.id === 'postal'
        ? { de: 'Rosa sucht das Bild mit dem Kreis. Das andere bleibt hier.', pt: 'Rosa procura a imagem com o círculo. A outra fica aqui.' }
        : { de: 'Rosa sucht das Bild mit zwei Strichen. Das andere bleibt hier.', pt: 'Rosa procura a imagem com dois riscos. A outra fica aqui.' },
      longa: { de: 'Rosa war vorhin hier und hat mir gezeigt, welche Kopie sie möchte. ' + nota.de, pt: 'Rosa esteve aqui há pouco e me mostrou qual cópia deseja. ' + nota.pt },
    }, 'ouvir', s.pessoa.id)
    const memoria = lembrete(c, f, recado)
    const resumo = `Ficção do jogo. ${rever ? 'Na moldura de rascunhos contestados apareceu um bilhete novo de Rosa.' : s.incidente.necessidade} ${p} mostra a peça (${o}): nela se vê ${v.sinal}. As duas cópias parecem iguais, exceto pela marca a lápis. ${s.pessoa.motivacao}`
    const gancho = retorno(familia.id, s, 'rever', `${p} guardou a etiqueta contestada de ${v.assunto}. Em outra visita você poderá corrigi-la.`)
    const registro = (status: string) => caso(c, g, f, status)
    return {
      titulo: `${rever ? 'Retificar a vista' : 'Uma vista sem data'} · ${v.assunto}`, resumo,
      origem: origem(c, s, [f], ['bib-fotografia-sem-data', 'bib-margem-do-documento'], !!memoria),
      objetivos: ['Distinguir a vista que Rosa pediu da outra cópia.', 'Cruzar o sinal da imagem com a história do lugar, sem inventar o ano.'],
      alternativas: ['etiqueta', 'album'],
      ...cruzar({
        local, resumo, primeiro: doc, recado, depoimento: fala, consulta: factual('vista-observar', f, v.questao),
        pontoArquivo: lugar('archiv'), pontoConsulta: v.assunto,
        depoisArquivo: 'A cronologia está anotada. Qual cópia a dedicatória destina a Rosa?',
        depoisDepoimento: `Você sabe qual cópia procurar. Compare ${v.sinal} com a ficha histórica do lugar.`,
        textoArquivo: 'Consultar a referência histórica no arquivo', textoConversa: 'Ouvir o que está escrito no bilhete de Rosa',
        textoRecado: 'Ler o verso da cópia', textoConsulta: 'Comparar o detalhe da vista com o registro do lugar',
        bancada: { linha: factual('vista-lupa-fonte', f, v.questao), texto: 'Examinar a marca sob a lupa (Avaliação 1)', objetivo: `Na bancada, a luz de lado revela ${s.objeto.pista}. Pelo bilhete reproduzido no envelope, esta é a cópia de Rosa. Ainda falta situar a vista.` },
        revisao: rever ? { texto: 'Ler o comentário novo deixado por Rosa na etiqueta contestada', linha: ficcional('vista-retificacao', {
          ...q, curta: { de: 'Bitte keine falsche Jahreszahl. ' + nota.de, pt: 'Por favor, nada de ano errado. ' + nota.pt },
          longa: { de: 'Die Jahreszahl kenne ich nicht sicher. Bitte prüft noch einmal, was auf der Ansicht zu sehen ist. ' + nota.de, pt: 'Não sei o ano com certeza. Por favor, confiram mais uma vez o que aparece na vista. ' + nota.pt },
        }) } : undefined,
        memoria, conclusao: 'Duas pistas na mesa: a forma do lugar e a dedicatória. O que vai no envelope?',
        ajudaFinal: ['Uma foto não prova o ano exato.', 'Compare com a fonte histórica e com a marca.', f.texto, nota.pt,
          `Use a vista marcada para Rosa; ${v.legenda}.`],
        decidir: [
          acao('vista-etiquetar', `Expor etiqueta: ${v.legenda}; cópia marcada de Rosa`, 'etiqueta'),
          acao('vista-album', `Devolver a Rosa a cópia marcada com a ficha “${v.legenda}” (sem expor)`, 'album'),
          acao('vista-erro', `Propor a etiqueta ${v.engano}`, 'engano'),
          acao('vista-erro-copia', 'Usar a cópia sem marca de Rosa', 'engano'),
        ],
        finais: { etiqueta: 'Uma etiqueta com limites claros acompanha a vista.', album: 'A vista volta ao álbum de Rosa, com uma referência.', engano: 'A etiqueta provisória ficou contestada.' },
      }),
      desfechos: {
        etiqueta: { estado: 'concluida', texto: `${p} ${rever ? 'trocou a etiqueta contestada' : 'montou a etiqueta'} da vista fictícia. O intervalo histórico tem fonte; a data da fotografia continua incerta.`, fatos: registro('etiqueta-corrigida'), memorias: [{ npc: s.pessoa.id, fato: 'dir-vista-etiqueta-corrigida' }], recompensa: { itens: { euro: 2 }, conhecimentos: [f.id], skills: ['investigacao'] } },
        album: { estado: 'concluida', texto: `Rosa (personagem fictícia) preferiu o álbum à vitrine. ${p} lhe entregou a vista marcada e deixou uma cópia da referência para você.`, fatos: registro('album'), memorias: [{ npc: s.pessoa.id, fato: 'dir-vista-album' }], recompensa: { itens: { 'dir-historia-vista': 1 }, conhecimentos: [f.id] } },
        engano: { estado: 'falhou', texto: `${p} deixou a etiqueta na moldura de rascunhos com uma faixa “contestada — não é uma referência”. Rosa não reconheceu a legenda e pendurou seu comentário no verso. Você pode usar essa nova pista numa retificação, sem custo.`, fatos: registro('etiqueta-contestada'), memorias: [{ npc: s.pessoa.id, fato: 'dir-vista-etiqueta-contestada' }], gancho },
      },
      ...pausa(p, 'A vista', rever ? { fatos: registro('etiqueta-contestada'), gancho } : undefined, { npc: s.pessoa.id, fato: 'dir-vista-recusa' }),
    }
  },
}
export default familia
