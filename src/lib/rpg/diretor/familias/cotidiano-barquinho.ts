// Homenagem: a ansiedade de seguir um objeto na água e o prazer de vê-lo reaparecer;
// a fábula antiga da lebre e da tartaruga inspira o prêmio por chegar, não pela pressa.
// Criança, regata de vizinhos, rotas e barcos são nossos; não reproduzem uma quest de outro jogo.
import { buscarPadroes, type ConsultaPadroes } from '../../biblioteca'
import { buscarFatos, type FatoCultural } from '../../cultura'
import { LUGARES } from '../../routines'
import { residente } from '../../residentes'
import type { LineVariant, PilotLine } from '../../pilotLines'
import type { Edge, QNode } from '../../quest'
import type { Contexto, Familia, GanchoPendente, Origem, Pessoa, Slots } from '../types'

// Pequenas ferramentas de autoria da t4 (sem estado de jogo, sem RNG, sem alterar o registro).
// A proveniência dinâmica é devolvida por valor no Roteiro (contrato t5/t6),
// sem mutar a família do registro global.
export const regiao = 'de-altstadt'
export const retrato = (p: Pessoa) => p.nome + ' ' + p.motivacao[0].toLocaleLowerCase('pt-BR') + p.motivacao.slice(1)
export const loc = (id: string) => ({ id, nome: LUGARES[id].nome })
export const momento = (c: Contexto) => new Date(c.dia + 'T' + String(c.hora).padStart(2, '0') + ':00:00')
export function origemDa(f: Familia, s: Slots, c: Contexto, consulta: ConsultaPadroes, fatos: FatoCultural[] = []): Origem {
  const seed = [c.dia, c.hora, c.nivel, s.incidente.id, s.pessoa.id, s.lugar.id, s.objeto.id, ...c.eventos].join(':')
  const mecanismos: Record<string, string[]> = {
    'dir-desenhista': ['bib-museu-cresce', 'bib-mesmo-rosto-outra-tarefa', 'bib-colecao-com-historia', 'bib-lembranca-materializada', 'bib-praca-de-reencontros'],
    'dir-walz': ['bib-rito-de-oficio', 'bib-viagem-com-motivo', 'bib-comico-e-competente', 'bib-resposta-expressiva', 'bib-lembranca-materializada'],
    'dir-vestigios': ['bib-gentileza-sem-assinatura', 'bib-resposta-expressiva', 'bib-obra-comum', 'bib-lembranca-materializada'],
  }
  const permitidos = mecanismos[f.id]
  return { padroes: buscarPadroes({ natureza: f.natureza === 'ajuda' ? 'cotidiano' : 'recorrente', n: 48, seed, ...consulta }).filter(p => !permitidos || permitidos.includes(p.id)).slice(0, 2).map(p => p.id),
    fatos: fatos.map(f => f.id) }
}
export const procurarFatos = (c: Contexto, ids: string[], tema: string | string[]) =>
  buscarFatos({ lingua: c.lingua, cidade: c.regiao, data: c.dia, anoDaCena: Number(c.dia.slice(0, 4)), tema, n: 56, seed: c.dia }).filter(f => ids.includes(f.id))
export const moradorNpc = (id: string) => {
  const r = residente(id)!
  return { nome: r.nome, papel: r.papel, lingua: 'de' }
}
export const memoria = (npc: string, fato: string) => [{ npc, fato }]
export const falaCena = (c: Contexto, a0: [string, string], b1: [string, string]) => {
  const [de, pt] = c.nivel === 'A0' ? a0 : b1
  return `„${de}“ (${pt})`
}
export function variante(fala: string, glosa: string, ensina: string[], pergunta: string, opcoes: string[], porque: string[], opcoesGlosa?: string[]): LineVariant {
  return { fala, glosa, ensina, pergunta, opcoes, porque, certa: 0, opcoesGlosa }
}
export const fala = (id: string, modalidade: PilotLine['modalidade'], cena: string, A0: LineVariant, B1: LineVariant, npc?: string): PilotLine =>
  ({ id, modalidade, cena, lingua: 'de', nivel: { A0, B1 }, npc })
export const desafio = (l: PilotLine, texto: string, para: string, alvo: string): Edge =>
  ({ id: l.id, texto, para, acao: l.modalidade === 'falar' ? 'perguntar' : l.modalidade === 'escrever' ? 'anotar' : l.modalidade, desafio: { lingua: l.lingua, modalidade: l.modalidade, alvo } })
export const no = (id: string, lugar: string, objetivo: string, saidas: Edge[], ajuda?: QNode['ajuda']): QNode =>
  ({ id, regiao, lugar, objetivo, saidas, ajuda: ajuda || (saidas.length ? [
    'Este é um encontro com mais de um caminho; veja a necessidade antes de escolher.',
    `Você está em ${lugar}. Leia o objetivo deste passo: ${objetivo}`,
    `Uma possibilidade é: ${saidas[0].texto}.`,
    'Se houver uma fala ou recado em alemão, você pode abrir a tradução no desafio. Nas outras ações, a escolha está descrita em português.',
    `Para seguir por um caminho seguro, escolha «${saidas[0].texto}».`,
  ] : undefined) })
export const acao = (id: string, acao: Edge['acao'], texto: string, para: string): Edge => ({ id, acao, texto, para })
export const desfecho = (id: string, lugar: string, objetivo: string): QNode => no(id, lugar, objetivo, [])

const PAUL = 'cidade-res-schaefer', MIA = 'mia-hoffmann', SOMMER = 'frau-sommer', NICO = 'nico-brugger', LENA = 'cidade-res-vogt'
const barcos = [
  { id: 'vela', nome: 'o barco de vela azul', pista: 'a vela azul se dobra quando molha', de: 'Das Boot mit dem blauen Segel', detalhe: 'uma vela azul', sinal: 'blau', pt: 'azul', errado: 'vermelho' },
  { id: 'chamine', nome: 'o barco de chaminé vermelha', pista: 'a chaminé vermelha aparece acima das folhas', de: 'Das Boot mit dem roten Schornstein', detalhe: 'uma chaminé vermelha', sinal: 'rot', pt: 'vermelho', errado: 'amarelo' },
  { id: 'proa', nome: 'o barco de proa amarela', pista: 'a proa amarela aparece por baixo da espuma', de: 'Das Boot mit dem gelben Bug', detalhe: 'uma proa amarela', sinal: 'gelb', pt: 'amarelo', errado: 'azul' },
]
const chave = (objeto: string) => 'dir-barquinho:' + objeto
const familia: Familia = {
  id: 'dir-barquinho', versao: 1, lingua: 'de', regiao, natureza: 'ajuda', tom: 'afeto', modalidade: 'busca',
  intensidade: 1, duracao: 'capitulos', minutos: 5, cooldownDias: 2, ofertaDias: 2,
  origem: { padroes: [], fatos: [] },
  npcs: { [PAUL]: moradorNpc(PAUL), [LENA]: moradorNpc(LENA) },
  items: [{ id: 'dir-barco-desde-a-ponte', kind: 'lembranca', nome: 'Holzboot mit Flickstelle', glosa: 'barquinho de madeira com remendo à vista, feito para você', origem: 'werkstatt', usos: [], raridade: 'incomum', unico: true }],
  slots: {
    incidentes: [
      { id: 'fugiu', nome: 'O capitão sem navio', necessidade: 'A Mia perdeu seu barquinho no Bächle da Gerberau.' },
      { id: 'rachou', nome: 'O barco que não sabe boiar', necessidade: 'O barquinho está rachado e inclinado. Uma solução que esconda o remendo não agrada à capitã.', tom: 'ciencia', modalidade: 'observacao' },
      { id: 'corrida', nome: 'O campeonato dos que chegam', necessidade: 'Uma corrida de vizinhos, inventada pela Mia: até quem não tiver barco tem função.', tom: 'humor', modalidade: 'negociacao' },
    ],
    pessoas: [
      { id: MIA, nome: 'Mia', motivacao: 'Batiza todos os barcos de Freitag, com números diferentes; segundo ela, sexta-feira é dia de voltar para casa.' },
      { id: PAUL, nome: 'Paul Schäfer', motivacao: 'Gosta do trabalho bem-feito e teme que o rodo esmague mais um brinquedo.' },
      { id: SOMMER, nome: 'Frau Sommer', motivacao: 'Conserta mecanismos minúsculos, mas tem dificuldade de aceitar um remendo que fique à vista.' },
      { id: NICO, nome: 'Nico Brugger', motivacao: 'Entrega encomendas o dia todo e quer competir uma vez sem que velocidade signifique eficiência.' },
      { id: LENA, nome: 'Lena Vogt', motivacao: 'Quer cronometrar a corrida, embora deteste perder até no cara ou coroa.' },
    ],
    lugares: [loc('gerberau'), loc('werkstatt')],
    objetos: barcos.map(({ id, nome, pista }) => ({ id, nome, pista })),
  },
  compor(s, c, g) {
    const { pessoa: p, lugar: l, incidente: inc } = s, o = barcos.find(b => b.id === s.objeto.id)!
    const fase = inc.id, lugar = l.nome, k = chave(o.id)
    const ant = c.fatos[k]?.valor
    const corrida = fase === 'corrida'
    if (corrida) {
      if (!g || g.incidente !== 'corrida' || g.prontoEm > c.dia || !ant || ant === 'regata' || ![NICO, LENA].includes(p.id) || l.id !== 'gerberau') return null
    } else {
      if (g || ant) return null
      if (fase === 'fugiu' && (l.id !== 'gerberau' || ![MIA, PAUL].includes(p.id))) return null
      if (fase === 'rachou' && (l.id !== 'werkstatt' || p.id !== SOMMER)) return null
      // O passeio é de dia; não há missão com criança sozinha à noite.
      if (c.hora < 8 || c.hora >= 19) return null
    }
    const fatos = procurarFatos(c, [fase === 'fugiu' ? 'fato-fr-baechle-limpeza' : 'fato-fr-baechle-barquinhos'], 'água')
    const cultura = fatos.map(f => `${f.classe === 'tradicao' ? 'Tradição documentada' : 'Fato documentado'}: ${f.texto}`).join(' ')
    const origem = origemDa(this, s, c, { modalidade: corrida ? ['negociacao', 'producao'] : ['busca', 'observacao'], tags: corrida ? ['colaboracao', 'multirrota'] : ['lugar', 'objeto', 'falha-produtiva'] }, fatos)
    const gancho = { familia: this.id, incidente: 'corrida', objeto: o.id, esperaDias: 2, texto: 'Daqui a uns dias, Mia convidará novos pilotos para uma corrida entre vizinhos na Gerberau.' }
    const marcar = (valor: string) => [{ chave: k, valor }]
    const mem = (resultado: string) => [...memoria(p.id, 'dir-barquinho-' + resultado),
      ...(p.id === MIA ? [] : memoria(MIA, 'dir-barquinho-' + resultado)),
      ...(fase === 'fugiu' && p.id !== PAUL ? memoria(PAUL, 'dir-barquinho-' + resultado) : []),
      ...(corrida && resultado !== 'recusa' && c.fatos['dir-walz:joris']?.valor !== 'fim' ? memoria('dir-joris-beck', 'dir-barquinho-regata-artesao') : []),
    ]
    if (corrida) {
      const jorisViajou = c.fatos['dir-walz:joris']?.valor === 'fim'
      const artesao = jorisViajou ? 'Frau Sommer' : ant === 'sumiu' ? 'Joris' : 'Joris Beck, oficial carpinteiro em visita à cidade,'
      const volta = ant === 'sumiu' ? `${jorisViajou ? 'Nico recebeu da Sommer' : 'O carpinteiro Joris Beck encontrou'} ${o.nome} mais adiante e o trouxe consertado. Mia declara que o remendo é uma medalha. ` :
        ant === 'recusa' || ant === 'cidade' ? 'Mia e Paul resolveram o incidente sem você; guardaram um lugar de observador, não uma dívida. ' :
        `Mia ergue ${o.nome} ao reconhecer você; o remendo e a sua solução viraram assunto da largada. `
      const diaClaro = c.hora < 8 || c.hora >= 19 ? 'O Diário guarda o encontro combinado para a próxima hora de luz do dia. ' : ''
      const resumo = `${diaClaro}${volta}${retrato(p)} Jonas acompanha as crianças. ${artesao} apresenta aos novos pilotos uma amostra de madeira e conta como se fez o remendo. As bandeirinhas são de papel na calçada, longe da água. ${cultura} A regata de hoje é ficção do jogo.`
      const acordo = fala('acordo', 'falar', 'animado, quer vencer mas aceita uma regra justa',
        variante('Wer gewinnt?', 'Quem ganha?', ['de.A0.saudar'], 'Como sugerir que todos ganhem se chegarem?', ['Alle Boote sollen ankommen. Dann gewinnen alle.', 'Nur mein Boot zählt.', 'Wir starten ohne die anderen.'],
          ['Você valoriza a chegada de todos.', 'Exclui os demais barcos.', 'A largada ficaria injusta.'], ['Todos os barcos devem chegar. Então todos ganham.', 'Só o meu barco conta.', 'Começamos sem os outros.']),
        variante('Wenn wir schon messen, dann bitte ganz genau!', 'Já que vamos medir, que seja com toda a precisão!', ['de.A2.propor', 'de.B1.negociar'], 'Como propor duas categorias sem desvalorizar ninguém?',
          ['Könnten wir zwei Preise vergeben, einen fürs Ankommen und einen für die Zeit?', 'Entscheiden wir erst nach dem Rennen, wer starten durfte.', 'Die langsameren Boote zählen einfach nicht.'],
          ['A proposta reconhece chegada e tempo.', 'Mudar as regras depois seria injusto.', 'A exclusão resolve só o problema de quem quer ganhar.'], ['Poderíamos dar dois prêmios, um pela chegada e outro pelo tempo?', 'Decidimos depois da corrida quem pôde largar.', 'Os barcos mais lentos simplesmente não contam.']), p.id)
      return { origem,
        titulo: 'Regata dos remendos', resumo, objetivos: ['Combinar regras que incluam quem não tem barco.', 'Ou orientar a largada e registrar os tempos como voluntário.'],
        inicio: 'largada', alternativas: ['acertado', 'cronica'], falas: [acordo],
        nos: [
          no('largada', lugar, resumo, [desafio(acordo, 'Propor prêmios pela chegada e pelo tempo', 'acertado', 'negociar uma regra'),
            acao('cronometro', 'examinar', 'Observar a corrente e cronometrar', 'cronica'),
            acao('sem-regra', 'anotar', 'Anotar só a ordem, sem combinar o critério', 'empate')]),
          desfecho('acertado', lugar, 'Todos atravessam a linha simbólica.'), desfecho('cronica', lugar, 'O relatório tem espaço até para quem não correu.'), desfecho('empate', lugar, 'Dois barcos chegam grudados. A correnteza venceu.'),
        ],
        desfechos: {
          acertado: { estado: 'concluida', texto: 'Mia entrega os dois prêmios, que são palmas. Paul empresta um pedaço de madeira à Sommer, que faz um barco só para você; o remendo é deliberado. Paul lembra uma velha fábula: a lebre não ensinou ninguém a chegar junto. Mia dá palmas até para o barco mais lento. Lena e Nico combinaram voltar para jogar sem pressa.', recompensa: { itens: { 'dir-barco-desde-a-ponte': 1 }, skills: ['barganha'] }, fatos: marcar('regata'), memorias: mem('regata') },
          cronica: { estado: 'concluida', texto: 'O barco mais lento trouxe duas folhas grudadas. Paul diz que ganhou na categoria transporte de carga. Você passa a ser convidado a observar as próximas brincadeiras, sem obrigação de competir.', recompensa: { acessos: ['amigos-da-regata'], conhecimentos: ['linha-da-agua'] }, fatos: marcar('regata'), memorias: mem('regata') },
          empate: { estado: 'falhou', texto: 'O critério não separou os dois barcos. Mia inventa um troféu compartilhado. Quando a notícia chegar ao mural do café, talvez alguém queira aprender a ler a linha deixada pela água.', fatos: marcar('regata'), memorias: mem('empate'), gancho: { familia: 'dir-mural', incidente: 'convite', objeto: 'regata', esperaDias: 2, texto: 'Lena prepara um recado no mural do café para a próxima brincadeira.' } },
        },
        recusa: { texto: 'Mia acena e Nico assume o cronômetro. Não é preciso estar presente para continuar amigo deles.', fatos: marcar('regata'), memorias: mem('recusa') },
        abandono: { texto: 'Jonas guarda as anotações; dá para continuar pelo relato, mesmo depois da festa.' },
        expiracao: { texto: 'A regata aconteceu entre os vizinhos. Mia levou Freitag para casa. Não houve placar oficial.', fatos: marcar('regata') },
      }
    }
    const passeio = c.paradeiros[p.id] !== l.id ? 'O encontro está combinado para uma parada depois da rotina de hoje. ' : ''
    const resumo = fase === 'fugiu'
      ? `${passeio}${retrato(p)} Mia, acompanhada de Jonas, viu ${o.nome} escapar entre duas folhas. Jonas chama Paul, que conhece a grade e o rodo. Mia reclama: ${falaCena(c, ['Mein Boot! Es ist zu schnell!', 'Meu barco! Está rápido demais!'], ['Es fährt einfach los, ohne auf mich zu warten!', 'Ele simplesmente parte sem esperar por mim!'])} ${c.eventos.includes('weihnachtsmarkt') ? 'Mia fez uma minúscula bandeira de papel do calendário do Advento. ' : 'O barco tem um nome, mas nenhuma ideia de como frear. '}${cultura}`
      : `Mia trouxe ${o.nome} à oficina com Jonas. ${retrato(p)} Um lado afunda mais que o outro. Mia acha que isso é vontade própria do barco. ${cultura}`
    const perguntar = fala('rio-abaixo', 'ouvir', 'Paul fala sem parar de olhar o canal, mas aponta com cuidado',
      variante(`Da vorne, am Gitter! ${o.de}!`, `Lá na frente, junto à grade! ${o.nome}!`, ['de.A0.direcoes', 'de.A0.cores'], 'Onde Paul viu o barquinho?', ['Lá na frente, junto à grade', 'Atrás de vocês', 'Do outro lado da praça'],
        ['„da vorne“ = lá na frente; „am Gitter“ = junto à grade.', 'Atrás seria „hinten“.', 'Não há indicação de atravessar a praça.']),
      variante(`Ich habe es weiter unten am Gitter gesehen. ${o.de} trieb an den Blättern vorbei.`, `Eu o vi mais abaixo junto à grade. ${o.nome} flutuou passando pelas folhas.`, ['de.B1.relato', 'de.A1.onde'], 'Que trecho vale conferir?', ['O trecho mais abaixo, junto à grade', 'O trecho antes das folhas, mais acima', 'A caixa de ferramentas do Paul'],
        ['„weiter unten am Gitter“ situa o barco a jusante.', 'Ele passou pelas folhas; não voltou.', 'A caixa não é mencionada.']), PAUL)
    const emprestar = fala('rodo', 'falar', 'Paul está com receio de esmagar o brinquedo; mostra o cabo do rodo',
      variante('Mein Schieber ist hier.', 'Meu rodo está aqui.', ['de.A1.emprestar'], 'Como pedir para usar o rodo com a ajuda do Paul?',
        ['Kann ich den Schieber kurz ausleihen? Helfen Sie mir bitte.', 'Ich schenke Ihnen den Schieber.', 'Ich nehme den Schieber mit nach Hause.'],
        ['Pede empréstimo e ajuda, sem se apropriar da ferramenta.', 'Paul já é o dono do rodo.', 'O rodo é ferramenta de trabalho.'], ['Posso pegar o rodo emprestado um instante? Ajude-me, por favor.', 'Eu lhe dou o rodo de presente.', 'Levo o rodo para casa.']),
      variante('Der Schieber ist schwer. Das Boot darf dabei nicht kaputtgehen.', 'O rodo é pesado. O barco não pode se quebrar nisso.', ['de.A1.emprestar', 'de.A2.propor'], 'Como pedir cooperação sem tirar Paul do trabalho à força?',
        ['Dürfte ich den Schieber kurz mit Ihrer Hilfe benutzen? Ich gebe ihn sofort zurück.', 'Ich brauche den Schieber den ganzen Tag.', 'Lassen Sie das Boot lieber ganz allein treiben.'],
        ['Pede ajuda breve e combina a devolução.', 'O dia inteiro compromete a manutenção.', 'Deixar seguir não atende ao pedido.'], ['Poderia usar brevemente o rodo com sua ajuda? Devolvo imediatamente.', 'Preciso do rodo o dia inteiro.', 'Melhor deixar o barco navegar sozinho.']), PAUL)
    const oficina = fala('reparo', 'falar', 'Sommer quer fazer o melhor acabamento; Mia protesta',
      variante('Ein Stück Holz fehlt.', 'Falta um pedaço de madeira.', ['de.A1.pedir', 'de.A1.falta'], 'Como pedir uma sobra, não uma peça nova?',
        ['Haben Sie ein Stück Holz übrig?', 'Haben Sie mein Boot gesehen?', 'Das Holz gehört mir.'], ['„übrig“ = sobrando.', 'O barco está na bancada.', 'A sobra não pertence a você.'],
        ['Tem um pedaço de madeira sobrando?', 'Viu meu barco?', 'A madeira é minha.']),
      variante('Ich könnte die Stelle glatt übermalen, dann sieht man die Reparatur nicht mehr.', 'Eu poderia pintar por cima, então não se veria mais o reparo.', ['de.A2.argumentar', 'de.A2.propor'], 'Como propor um reparo visível, respeitando a escolha da dona?',
        ['Würden Sie ein Reststück nehmen und die Stelle sichtbar lassen? Mia möchte die Geschichte behalten.', 'Malen Sie alles über, dann muss Mia es nicht wissen.', 'Werfen wir das Boot weg und kaufen ein neues.'],
        ['A proposta preserva o barco e a vontade da Mia.', 'Esconder contradiz o pedido da dona.', 'Substituir não preserva aquela história.'], ['Usaria uma sobra e deixaria o local visível? Mia quer guardar a história.', 'Pinte tudo por cima, assim Mia não precisa saber.', 'Vamos jogar fora o barco e comprar um novo.']), SOMMER)
    const perdido = fase === 'fugiu'
    return { origem,
      titulo: perdido ? 'O barquinho de Mia no Bächle' : 'A cicatriz do capitão', resumo,
      objetivos: perdido ? ['Perguntar rio abaixo, pedir o rodo emprestado ou observar a grade a partir da calçada.', 'Devolver o barco sem entrar no canal.'] : ['Recuperar a estabilidade do barco ou combinar um remendo que faça parte da história.'],
      alternativas: perdido ? ['resgate', 'ferramenta', 'observado'] : ['ferramenta', 'observado'],
      inicio: 'pedido', falas: perdido ? [perguntar, emprestar] : [oficina],
      nos: [
        no('pedido', lugar, resumo, perdido ? [
          desafio(perguntar, 'Perguntar a Paul pelo trecho rio abaixo', 'grade', 'ouvir uma direção'),
          desafio(emprestar, 'Pedir o rodo com Paul ao lado', 'ferramenta', 'combinar um empréstimo'),
          acao('olhar-grade', 'examinar', 'Observar a grade sem sair da calçada', 'observacao'),
          acao('sombra', 'viajar', 'Seguir a sombra sem conferir', 'sumiu'),
        ] : [desafio(oficina, 'Pedir uma sobra de madeira e combinar o remendo', 'ferramenta', 'propor um reparo'), acao('olhar', 'examinar', 'Examinar a linha molhada do casco num recipiente na bancada', 'observacao'), acao('pintar', 'trabalhar', 'Pintar a amostra antes de conferir', 'sumiu')],
        ['Mia quer o mesmo barco, não um substituto.', 'Paul conhece a água; Sommer conhece a madeira.', o.pista, `„Boot“ = barco; „${o.sinal}“ = ${o.pt}.`, 'Compare a marca e deixe o adulto cuidar da ferramenta.']),
        ...(perdido ? [no('grade', lugar, `Paul indica um trecho onde se vê ${o.detalhe}. Jonas fica com Mia. Peça ao Paul que intercepte o barco.`, [
          acao('confirmar', 'entregar', 'Confirmar a marca e indicar o barco ao Paul', 'resgate'), acao('perder-vista', 'anotar', 'Perder o barco de vista atrás das folhas', 'sumiu')])] : []),
        no('observacao', lugar, perdido ? `A grade retém folhas; ${o.pista}. Compare onde elas se acumulam com a borda úmida no sentido em que a água corre. Qual pista quer guardar?` :
          'Na bacia de teste, a linha molhada sobe de um lado. Uma sobra equilibrada do outro lado resolve sem cobrir o remendo.', [
          acao('rastro', 'anotar', perdido ? 'Mostrar a marca e o rastro ao Paul' : 'Marcar a linha e equilibrar a sobra', 'observado'),
          acao('engano', 'anotar', perdido ? 'Confundir uma folha com o barco' : 'Confundir a sombra com a linha molhada', 'sumiu'),
        ]),
        ...(perdido ? [desfecho('resgate', lugar, 'Paul alcançou o barco a partir da calçada.')] : []),
        desfecho('ferramenta', lugar, 'O trabalho foi feito a dois.'),
        desfecho('observado', lugar, 'Uma pequena observação evitou trabalho à toa.'),
        desfecho('sumiu', lugar, 'A avaria exigirá outra visita.'),
      ],
      desfechos: {
        ...(perdido ? { resgate: { estado: 'concluida' as const, texto: 'Paul levantou o pequeno Freitag com cuidado. Jonas oferece dois euros pela ajuda; Mia oferece um cargo: almirante sem chapéu. A Sommer se dispõe a conferir o casco.', recompensa: { itens: { euro: 2 }, skills: ['investigacao'] }, fatos: marcar('resgatado'), memorias: mem('resgate'), gancho } } : {}),
        ferramenta: { estado: 'concluida', texto: perdido ? 'Paul segura o cabo enquanto você indica a posição; o rodo volta ao serviço, o barco à Mia. Sommer promete deixar o remendo à vista.' : 'Sommer encaixa a sobra com Mia olhando. A cicatriz ficou bonita demais para ser escondida.', recompensa: { skills: ['fabricacao'], acessos: ['mesa-de-restos-sommer'] }, fatos: marcar('feito-a-dois'), memorias: mem('resgate'), gancho },
        observado: { estado: 'concluida', texto: 'O barco está seguro com Mia. Você guardou uma ideia que não pesa na bolsa: uma linha molhada, comparada com a direção da corrente, pode mostrar por onde passou a água. Paul a chama de mapa de água, uma expressão dele, não um termo técnico.', recompensa: { conhecimentos: ['linha-da-agua'], skills: ['investigacao'] }, fatos: marcar('rastro'), memorias: mem('rastro'), gancho },
        sumiu: { estado: 'falhou', texto: perdido ? 'O barco sumiu além da curva. Paul não deixa ninguém entrar na água: anota a marca para conversar com os colegas. Dias depois, um vizinho pode reaparecer com ele consertado.' : 'A sombra enganou vocês e a pintura de teste não ajudou. Sommer guarda o casco, vai experimentar de outro jeito e o manda de volta pelas mãos de um vizinho.', fatos: marcar('sumiu'), memorias: mem('sumiu'), gancho },
      },
      recusa: { texto: 'Jonas agradece por você dizer que não pode. Ele e Paul cuidarão do barco. O convite para brincar vale mesmo assim.', fatos: marcar('recusa'), memorias: mem('recusa'), gancho },
      abandono: { texto: 'A marca do barco ficou anotada. Se quiser, retome a busca pelo relato de Paul; ninguém ficou esperando na água.' },
      expiracao: { texto: 'Jonas e Paul procuraram pelo barco e Sommer conferiu o casco. Mia prefere brincar a ficar contando quem veio ajudar.', fatos: marcar('cidade'), gancho },
    }
  },
  memoria: Object.fromEntries([MIA, PAUL, SOMMER, NICO, LENA].map(id => [id, {
    'dir-barquinho-resgate': { de: 'Das Boot ist wieder da!', pt: 'O barco voltou!' },
    'dir-barquinho-rastro': { de: 'Wir haben auf die Wasserspur geachtet.', pt: 'Prestamos atenção ao rastro da água.' },
    'dir-barquinho-regata': { de: 'Auch langsame Boote kommen an.', pt: 'Até os barcos lentos chegam.' },
    'dir-barquinho-empate': { de: 'Zwei Sieger mit einem Preis!', pt: 'Dois vencedores com um prêmio!' },
    'dir-barquinho-sumiu': { de: 'Wir suchen weiter. Keine Eile.', pt: 'Continuamos procurando. Sem pressa.' },
    'dir-barquinho-recusa': { de: 'Nächstes Mal kannst du einfach zuschauen.', pt: 'Da próxima vez você pode só assistir.' },
  }])),
}
export default familia
