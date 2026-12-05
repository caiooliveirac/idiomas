// Homenagem: ler placas como parte da exploração e perceber que a cidade tem vida por trás do texto.
// A república, os recados e a economia de espaço no mural são ficcionais; sem texto de jogo preexistente.
import type { Familia } from '../types'
import { acao, desafio, desfecho, fala, falaCena, loc, memoria, moradorNpc, no, origemDa, regiao, retrato, variante } from './cotidiano-barquinho'

const LENA = 'cidade-res-vogt', SELIN = 'cidade-res-selin', NICO = 'nico-brugger'
const pessoas = [
  { id: LENA, nome: 'Lena Vogt', motivacao: 'Adora que o mural reúna gente, desde que não precise explicar a mesma abreviação pela sétima vez.' },
  { id: SELIN, nome: 'Selin', motivacao: 'Quer proteger a mesa do café de anúncios intermináveis. Também não consegue jogar fora o primeiro recado de ninguém.' },
  { id: NICO, nome: 'Nico Brugger', motivacao: 'Faz desenhos mais legíveis que a própria caligrafia; reclama de abreviações usando outras abreviações.' },
]
const recados = [
  { id: 'quarto', nome: 'um anúncio de quarto', pista: 'o aluguel inclui despesas; o quarto só está livre na segunda-feira', fase: 'wg',
    curto: 'Zimmer frei ab Montag. 430 € warm.', longo: 'Zi. in 3er-WG, 430 € Warmmiete. Einzug frühestens am Montag; Besichtigung nach Absprache.', pt: 'Quarto livre a partir de segunda. €430 com despesas.',
    ptLongo: 'Quarto numa WG de três pessoas, €430 com despesas. Mudança a partir de segunda; visita a combinar.',
    certa: '€430 com despesas; quarto livre na segunda', enganosa: '€430 mais despesas; quarto livre hoje', errada: '€430 de caução; visita na segunda',
    parteA: 'Zimmer ab Montag,', parteAPt: 'Quarto a partir de segunda,', parteB: '430 € inkl. Nebenkosten. Termin bitte absprechen.', parteBPt: '€430 incluindo as despesas indicadas. Combine a hora.',
    bilhete: 'Zimmer ab Montag, 430 € inkl. Nebenkosten. Termin bitte absprechen.', glosa: 'Quarto a partir de segunda, €430 incluindo despesas. Combine a hora.', ambigua: '430 € kalt. Zimmer sofort frei.', glosaRuim: '€430 sem despesas. Quarto livre imediatamente.' },
  { id: 'cozinha', nome: 'um anúncio de república', pista: 'a visita é sexta, não a mudança', fase: 'wg',
    curto: 'Besichtigung am Freitag. Zimmer ab Mai.', longo: 'Besichtigung am Fr. möglich; Zimmer wird erst im Mai frei. Keine Zahlung vor der Besichtigung.', pt: 'Visita na sexta. Quarto a partir de maio.',
    ptLongo: 'Visita possível na sexta; quarto só fica livre em maio. Nenhum pagamento antes da visita.',
    certa: 'A visita é sexta; o quarto fica livre em maio', enganosa: 'Mudança sexta; visita em maio', errada: 'É preciso pagar para visitar',
    parteA: 'Fr.: Besichtigung.', parteAPt: 'Sexta: visita.', parteB: 'Ab Mai: Einzug. Keine Vorkasse.', parteBPt: 'Maio em diante: mudança. Sem pagamento adiantado.',
    bilhete: 'Fr.: Besichtigung. Ab Mai: Einzug. Keine Vorkasse.', glosa: 'Sexta: visita. Maio em diante: mudança. Sem pagamento adiantado.', ambigua: 'Fr.: Einzug. Mai: Besichtigung.', glosaRuim: 'Sexta: mudança. Maio: visita.' },
  { id: 'mesa', nome: 'um convite para dividir uma mesa', pista: 'às quinze horas qualquer pessoa pode trazer um texto; não é aula paga', fase: 'convite',
    curto: 'Lesen um 15 Uhr. Kostenlos.', longo: 'Ab 15 Uhr gemeinsames Lesen am Tisch. Eigene Texte willkommen, keine Anmeldung, kostenlos.', pt: 'Leitura às 15h. Gratuito.',
    ptLongo: 'A partir das 15h leitura em conjunto à mesa. Textos próprios bem-vindos, sem inscrição, gratuito.',
    certa: 'Leitura gratuita às 15h', enganosa: 'Uma aula paga às 15h', errada: 'Levar um formulário de inscrição',
    parteA: '15 Uhr: Lesetisch.', parteAPt: '15h: mesa de leitura.', parteB: 'Eigene Texte gern! Kostenlos.', parteBPt: 'Textos próprios são bem-vindos! Gratuito.',
    bilhete: '15 Uhr: Lesetisch. Eigene Texte gern! Kostenlos.', glosa: '15h: mesa de leitura. Textos próprios são bem-vindos! Gratuito.', ambigua: 'Lesekurs, 15 €. Anmeldung nötig.', glosaRuim: 'Curso de leitura, €15. Inscrição necessária.' },
  { id: 'retirada', nome: 'um aviso de retirada', pista: 'retirar a encomenda não é o mesmo que entrar na fila para comprar', fase: 'retirada',
    curto: 'Abholung am Dienstag, ab 10 Uhr.', longo: 'Am Dienstag ab 10 Uhr können reservierte Bestellungen abgeholt werden. Für neue Bestellungen bitte wie gewohnt anstellen.', pt: 'Retirada na terça, a partir das 10h.',
    ptLongo: 'Na terça, a partir das 10h, podem ser retiradas as encomendas reservadas. Para novos pedidos, entre na fila como de costume.',
    certa: 'Encomendas reservadas podem ser retiradas a partir das 10h de terça', enganosa: 'Todas as compras devem ser feitas antes das 10h', errada: 'A banca não atende novos clientes',
    parteA: 'Di., ab 10 Uhr: Abholung.', parteAPt: 'Terça, a partir das 10h: retirada.', parteB: 'Neue Bestellung? Bitte anstellen.', parteBPt: 'Pedido novo? Entre na fila.',
    bilhete: 'Di., ab 10 Uhr: Abholung. Neue Bestellung? Bitte anstellen.', glosa: 'Terça, a partir das 10h: retirada. Pedido novo? Entre na fila.', ambigua: 'Di., bis 10 Uhr: alles abholen!', glosaRuim: 'Terça, até as 10h: retirar tudo!' },
  { id: 'regata', nome: 'um convite para uma nova regata de vizinhos', pista: 'pode vir sem barco; o papel do observador faz parte da brincadeira', fase: 'convite',
    curto: 'Bootsrennen morgen. Auch ohne Boot!', longo: 'Morgen machen die Nachbarn ein kleines Bootsrennen. Auch wer kein Boot hat, darf die Ankunft notieren; es geht nicht nur um die Zeit.', pt: 'Corrida de barcos amanhã. Mesmo sem barco!',
    ptLongo: 'Amanhã os vizinhos farão uma pequena corrida de barcos. Até quem não tem barco pode registrar as chegadas; não é só pelo tempo.',
    certa: 'Pode participar sem barco e ajudar a registrar a chegada', enganosa: 'Cada pessoa precisa trazer o próprio barco', errada: 'Só o barco mais rápido interessa',
    parteA: 'Morgen: Bootsrennen der Nachbarn.', parteAPt: 'Amanhã: corrida de barcos dos vizinhos.', parteB: 'Auch ohne Boot – zum Zuschauen und Notieren!', parteBPt: 'Mesmo sem barco – para observar e anotar!',
    bilhete: 'Morgen: Bootsrennen der Nachbarn. Auch ohne Boot – zum Zuschauen und Notieren!', glosa: 'Amanhã: corrida de barcos dos vizinhos. Mesmo sem barco – para observar e anotar!', ambigua: 'Morgen: Rennen. Eigenes Boot nötig.', glosaRuim: 'Amanhã: corrida. Barco próprio obrigatório.' },
  { id: 'mostra', nome: 'um convite para ver os esboços de Iris', pista: 'são desenhos pessoais; as perguntas dos visitantes continuarão abertas', fase: 'convite',
    curto: 'Zwei Skizzen von Iris. Fragen willkommen.', longo: 'Iris zeigt zwei persönliche Skizzen der Wasserwege. Es ist keine vollständige Bestandsaufnahme. Besucher dürfen Fragen dazuschreiben.', pt: 'Dois esboços da Iris. Perguntas são bem-vindas.',
    ptLongo: 'Iris mostra dois esboços pessoais dos caminhos da água. Não é um levantamento completo. Visitantes podem acrescentar perguntas.',
    certa: 'Esboços pessoais incompletos, abertos a perguntas', enganosa: 'Um catálogo completo das figuras do Münster', errada: 'Uma aula com todas as respostas',
    parteA: 'Skizzen von Iris, keine Bestandsaufnahme.', parteAPt: 'Esboços da Iris, não um levantamento completo.', parteB: 'Platz für Fragen!', parteBPt: 'Espaço para perguntas!',
    bilhete: 'Skizzen von Iris, keine Bestandsaufnahme. Platz für Fragen!', glosa: 'Esboços da Iris, não um levantamento completo. Espaço para perguntas!', ambigua: 'Alle Figuren erklärt. Vollständiger Katalog!', glosaRuim: 'Todas as figuras explicadas. Catálogo completo!' },
  { id: 'versos', nome: 'um recado ao lado do caderno de versos', pista: 'ler já é participar; assinar e escrever são escolhas voluntárias', fase: 'convite',
    curto: 'Lesen erlaubt. Name nicht nötig.', longo: 'Das Heft gehört allen Lesern. Wer möchte, kann einen Vers schreiben. Eine Unterschrift ist freiwillig; auch ohne eigenen Vers darf man lesen.', pt: 'Leitura permitida. Nome não é necessário.',
    ptLongo: 'O caderno pertence a todos os leitores. Quem quiser pode escrever um verso. A assinatura é voluntária; mesmo sem verso próprio é possível ler.',
    certa: 'Escrever e assinar são opcionais; todos podem ler', enganosa: 'Só quem assina pode ler', errada: 'Cada leitor deve escrever um verso',
    parteA: 'Lesen oder schreiben.', parteAPt: 'Ler ou escrever.', parteB: 'Mit oder ohne Namen. Für alle!', parteBPt: 'Com ou sem nome. Para todos!',
    bilhete: 'Lesen oder schreiben. Mit oder ohne Namen. Für alle!', glosa: 'Ler ou escrever. Com ou sem nome. Para todos!', ambigua: 'Erst unterschreiben, dann lesen.', glosaRuim: 'Primeiro assinar, depois ler.' },
  { id: 'amostras', nome: 'um convite para ver pequenos modelos de oficina', pista: 'há sobras para experimentar, não é preciso comprar nem saber um ofício', fase: 'convite',
    curto: 'Reststücke zum Üben. Kostenlos.', longo: 'Am Tisch liegen Modelle aus Reststücken. Man darf zuschauen oder selbst ausprobieren. Vorkenntnisse und Kauf sind nicht nötig.', pt: 'Sobras para praticar. Gratuito.',
    ptLongo: 'Na mesa há modelos de sobras. Pode observar ou experimentar. Não são necessários conhecimento prévio nem compra.',
    certa: 'Experimentar ou observar sem compra ou experiência', enganosa: 'É preciso trazer e comprar madeira', errada: 'Só artesãos formados podem participar',
    parteA: 'Reststücke zum Ausprobieren.', parteAPt: 'Sobras para experimentar.', parteB: 'Ohne Kauf, ohne Vorkenntnisse!', parteBPt: 'Sem compra, sem conhecimento prévio!',
    bilhete: 'Reststücke zum Ausprobieren. Ohne Kauf, ohne Vorkenntnisse!', glosa: 'Sobras para experimentar – sem compra, sem conhecimento prévio!', ambigua: 'Nur für Profis. Material kaufen.', glosaRuim: 'Só para profissionais. Comprar material.' },
]
const familia: Familia = {
  id: 'dir-mural', versao: 1, lingua: 'de', regiao, natureza: 'ajuda', tom: 'humor', modalidade: 'producao',
  intensidade: 1, duracao: 'curta', minutos: 4, cooldownDias: 2, ofertaDias: 2, requer: { horas: { de: 8, ate: 22 } }, origem: { padroes: [], fatos: [] },
  npcs: { [LENA]: moradorNpc(LENA), [SELIN]: moradorNpc(SELIN) },
  items: [{ id: 'dir-ficha-rascunho', kind: 'lembranca', nome: 'Zettel mit Platz für Fragen', glosa: 'bilhete com espaço reservado para perguntas', origem: 'cafe', usos: [], raridade: 'comum', unico: true }],
  slots: {
    incidentes: [
      { id: 'wg', nome: 'República em código', necessidade: 'Um anúncio de WG (república) está atraindo visitas na hora errada.', tom: 'humor' },
      { id: 'convite', nome: 'O mural impossível', necessidade: 'O recado precisa caber no quadro sem perder o detalhe que torna o convite honesto.', tom: 'cotidiano' },
      { id: 'retirada', nome: 'A placa que veio de outra banca', necessidade: 'O sistema de reservas ganhou um cartaz num segundo ponto de encontro; é preciso tornar a diferença entre filas visível.', tom: 'descoberta' },
    ],
    pessoas, lugares: [loc('cafe'), loc('weinstube'), loc('stadtgarten')], objetos: recados.map(({ id, nome, pista }) => ({ id, nome, pista })),
  },
  compor(s, c, g) {
    const p = s.pessoa, o = recados.find(x => x.id === s.objeto.id)!, lugar = s.lugar.nome
    if (s.incidente.id !== o.fase || c.hora < 8 || c.hora >= 22) return null
    if (!g && !['quarto', 'cozinha', 'mesa'].includes(o.id)) return null
    if (p.id === SELIN && s.lugar.id !== 'cafe' || p.id === LENA && s.lugar.id === 'stadtgarten' || p.id === NICO && s.lugar.id === 'weinstube') return null
    if (g && (g.prontoEm > c.dia || g.incidente && g.incidente !== o.fase)) return null
    const chave = 'dir-mural:' + o.id
    const antes = c.fatos[chave]?.valor
    const temMural = c.fatos['acesso:mural-de-vizinhos']?.valor === true
    if (antes === 'claro' && !g) return null
    const suporte = s.lugar.id === 'stadtgarten' ? 'na prancheta que Nico trouxe ao banco do parque' : 'no quadro de avisos autorizado pela casa'
    const resumo = `${retrato(p)} Está aqui ${o.nome}, ${suporte}. ${g ? g.texto + ' ' : ''}${antes === 'torto' ? 'A versão anterior trouxe pessoas antes do horário; temos uma chance de publicar uma errata. ' : ''}${falaCena(c, ['Zu klein. Zu viele Wörter!', 'Pequeno demais. Palavras demais!'], ['Auf dem Zettel ist kein Platz mehr, dabei fehlt gerade das Wichtigste.', 'Não há mais espaço no bilhete, justo quando falta o mais importante.'])}`
    const origem = origemDa(this, s, c, { modalidade: ['producao', 'conversa'], tags: o.fase === 'wg' ? ['escuta', 'falha-produtiva', 'acessibilidade'] : ['colaboracao', 'comunidade', 'consequencia'] })
    const ler = fala('ler-miudos', 'ler', 'aviso rascunhado, abreviações que mudam o sentido',
      variante(o.curto, o.pt, [o.fase === 'wg' ? 'de.A1.moradia' : 'de.A1.favor'], 'O que o aviso combina?', [o.certa, o.enganosa, o.errada], ['É o compromisso escrito no aviso.', 'As indicações de horário ou valor não dizem isso.', 'O aviso não contém essa exigência.']),
      variante(o.longo, o.ptLongo, [o.fase === 'wg' ? 'de.A2.anuncio' : 'de.A2.recado'], 'Qual informação precisa sobreviver quando encurtarmos o texto?', [o.certa, o.enganosa, o.errada], ['A versão longa confirma este sentido, que o texto curto não pode perder.', 'A abreviação não autoriza trocar o compromisso.', 'Não há essa condição no texto.']))
    const conversar = fala('perguntar-autor', 'falar', 'a pessoa que escreveu está mais interessada no público que na gramática',
      variante('Was soll ich schreiben?', 'O que devo escrever?', ['de.A1.favor', 'de.A0.saudar'], 'Como pedir para confirmar a hora?',
        ['Wann genau, bitte?', 'Wie viel kostet das Papier?', 'Das ist mein Zettel.'], ['Pergunta quando exatamente.', 'O preço do papel não está em questão.', 'O anúncio não é seu.'],
        ['Quando exatamente, por favor?', 'Quanto custa o papel?', 'Esse bilhete é meu.']),
      variante('Alle wissen doch, was ich gemeint habe. Oder?', 'Todo mundo sabe o que eu quis dizer. Ou não?', ['de.A2.argumentar', 'de.A2.planejar'], 'Como mostrar o problema sem humilhar quem escreveu?',
        ['Ich glaube, wir sollten die Zeit noch einmal ausschreiben, damit es keine Missverständnisse gibt.', 'Ich glaube, niemand kann hier lesen.', 'Wir brauchen überhaupt keine Zeitangabe.'],
        ['Explica a necessidade de clareza, não culpa o autor nem o leitor.', 'Julga as pessoas em vez de revisar o texto.', 'A hora é justamente o ponto em disputa.'], ['Acho que deveríamos escrever a hora por extenso, para não haver mal-entendidos.', 'Acho que ninguém aqui sabe ler.', 'Não precisamos indicar hora alguma.']), p.id)
    return { origem,
      titulo: o.fase === 'wg' ? 'Uma WG que cabe num papel' : 'O preço de uma palavra a menos', resumo,
      objetivos: ['Preparar um bilhete que preserve o compromisso; escolher o texto que realmente ficará no mural.', 'Ou transformar a explicação em uma conversa aberta com o autor.'],
      inicio: 'mural', alternativas: ['publicado', 'conversa', ...(temMural ? ['dupla'] : [])], falas: [ler, conversar],
      nos: [
        no('mural', lugar, resumo, [desafio(ler, 'Ler o rascunho e preparar um texto mais claro', 'bilhete', 'entender anúncio ou recado'),
          desafio(conversar, 'Pedir ao autor que esclareça a mensagem pessoalmente', 'conversa', 'pedir esclarecimento'),
          ...(temMural ? [acao('dupla', 'anotar', 'Usar o mural: publicar as duas versões', 'dupla')] : []),
          acao('atalho', 'anotar', 'Cortar a informação mais difícil para caber', 'torto')],
        ['O objetivo não é escrever o menor texto possível.', 'Preserve a data, a hora e o que está incluído.', o.pista, o.pt, 'Escolha o bilhete que respeita o compromisso.']),
        // O contrato t1 só registra ler/ouvir/falar. Montagem do bilhete em dois passos por
        // escolhas de escrita; não alegamos escrita livre nem evidência de escrita independente.
        no('bilhete', lugar, `Monte o cabeçalho. Abertura A: „${o.parteA}“ (${o.parteAPt}). Rascunho B: „${o.ambigua}“ (${o.glosaRuim}). A ideia da primeira linha é reservar espaço para completar a mensagem.`,
          [acao('texto-claro', 'anotar', 'Escrever a abertura A', 'complemento'),
            acao('texto-torto', 'anotar', 'Publicar o rascunho B', 'torto')]),
        no('complemento', lugar, `Você escreveu „${o.parteA}“ (${o.parteAPt}). Falta a condição que evita confusão: ${o.pista}. Escreva a linha seguinte: „${o.parteB}“ (${o.parteBPt}).`,
          [acao('completar', 'anotar', 'Acrescentar a segunda linha', 'publicado'),
            acao('omitir', 'anotar', 'Publicar sem a condição', 'torto')]),
        ...(temMural ? [desfecho('dupla', lugar, 'O aviso curto ganhou uma explicação ao lado.')] : []),
        desfecho('publicado', lugar, 'O texto foi publicado com autorização.'), desfecho('conversa', lugar, 'O autor ficou disponível para perguntas.'), desfecho('torto', lugar, 'O aviso precisa de uma errata.'),
      ],
      desfechos: {
        ...(temMural ? { dupla: { estado: 'concluida' as const, texto: `Seu acesso ao mural de vizinhos permitiu reservar espaço para a versão curta e a longa. O leitor escolhe quanto detalhe quer: „${o.curto}“ (${o.pt}) ao lado de „${o.longo}“ (${o.ptLongo}).`,
          recompensa: { conhecimentos: ['recado-sem-ambiguidade'] }, fatos: [{ chave, valor: 'claro' }], memorias: memoria(p.id, 'dir-mural-claro') } } : {}),
        publicado: { estado: 'concluida', texto: `O leitor compreendeu o aviso de primeira. ${p.nome} acrescentou uma pergunta em branco no rodapé: é o primeiro bilhete que ficou maior ao ser encurtado. A versão escolhida foi „${o.bilhete}“ (${o.glosa}).`, recompensa: { itens: { 'dir-ficha-rascunho': 1 }, conhecimentos: ['recado-sem-ambiguidade'] }, fatos: [{ chave, valor: 'claro' }], memorias: memoria(p.id, 'dir-mural-claro') },
        conversa: { estado: 'concluida', texto: `${p.nome} ficou junto do quadro por alguns minutos. As dúvidas revelaram uma informação que parecia óbvia só para quem escreveu: ${o.pista}. O dono deixa você usar o mural autorizado para próximos convites.`,
          recompensa: { acessos: ['mural-de-vizinhos'], skills: ['barganha'] }, fatos: [{ chave, valor: 'claro' }], memorias: memoria(p.id, 'dir-mural-conversa'),
          gancho: g ? undefined : { familia: 'dir-abrigo', incidente: 'revezar', esperaDias: 2, texto: 'As pessoas que leram o convite querem combinar como partilhar um abrigo quando o tempo virar.' } },
        torto: { estado: 'falhou', texto: 'Uma pessoa apareceu na hora errada com a maior boa vontade. O autor pediu desculpas e deixou uma tira de papel para a errata. O próximo aviso já começa com uma pergunta ao leitor.', fatos: [{ chave, valor: 'torto' }], memorias: memoria(p.id, 'dir-mural-torto'), gancho: { familia: 'dir-mural', incidente: o.fase, objeto: o.id, pessoa: p.id, esperaDias: 2, texto: 'O mural está com uma tira reservada para a errata.' } },
      },
      recusa: { texto: 'O autor vai pedir uma segunda leitura a outra pessoa; ninguém precisa transformar todo passeio em revisão de cartazes.', memorias: memoria(p.id, 'dir-mural-recusa') },
      abandono: { texto: 'O rascunho ficou na prancheta; nenhum texto saiu sem sua confirmação.' },
      expiracao: { texto: 'Uma leitora riscou a abreviação e anotou a hora por extenso. O anúncio pôde ser entendido sem você.', fatos: [{ chave, valor: 'claro' }] },
    }
  },
  memoria: Object.fromEntries(pessoas.map(p => [p.id, {
    'dir-mural-claro': { de: 'Seit dem neuen Zettel fragen weniger Leute nach der Uhrzeit.', pt: 'Desde o novo bilhete, menos gente pergunta a hora.' },
    'dir-mural-conversa': { de: 'Eine Frage ist besser als ein falscher Termin.', pt: 'Uma pergunta é melhor que uma data errada.' },
    'dir-mural-torto': { de: 'Zum Glück ist noch Platz für eine Korrektur.', pt: 'Ainda bem que há espaço para uma correção.' },
    'dir-mural-recusa': { de: 'Wir können auch jemand anderen fragen.', pt: 'Podemos perguntar a outra pessoa.' },
  }])),
}
export default familia
