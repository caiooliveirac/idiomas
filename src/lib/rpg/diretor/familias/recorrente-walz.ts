// Homenagem transformativa: o momento social em que um aprendiz de RPG ganha um título de ofício.
// A graça é ganhar um apelido por saber quando NÃO usar uma ferramenta. Joris, objetos, rito e
// regras são originais; não há classe liberada por força, uniforme copiado ou rito real de associação.
import type { Familia } from '../types'
import { paradeiro } from '../../routines'
import { acao, desafio, desfecho, fala, falaCena, loc, memoria, momento, no, origemDa, procurarFatos, regiao, retrato, variante } from './cotidiano-barquinho'

const JORIS = 'dir-joris-beck', CHAVE = 'dir-walz:joris'
export { ROTINA_JORIS } from '../rotinas'
import { ROTINA_JORIS } from '../rotinas'
const objetos = [
  { id: 'regua', nome: 'o metro dobrável', pista: 'uma amostra basta para explicar a medida', de: 'der Zollstock', ac: 'den Zollstock',
    instru: 'Erst messen, dann markieren.', instrucao: 'Primeiro medir, depois marcar.', longa: 'Messen Sie das Reststück, bevor Sie die Markierung anbringen; sägen müssen wir heute nichts.', longaPt: 'Meça a sobra antes de marcar; hoje não precisamos serrar nada.',
    certa: 'Medir antes de marcar, sem serrar', errada: 'Marcar antes de medir', outra: 'Serrar antes de conferir', titulo: 'Hüter der Reststücke', tituloPt: 'guardião das sobras', gesto: 'medir um retalho de madeira sem cortar nada' },
  { id: 'cunha', nome: 'a cunha de madeira', pista: 'as duas faces não são iguais; o encaixe cede quando se gira a amostra', de: 'der Holzkeil', ac: 'den Holzkeil',
    instru: 'Erst drehen, dann prüfen.', instrucao: 'Primeiro virar, depois conferir.', longa: 'Drehen Sie den Keil einmal um und prüfen Sie den Sitz, bevor Sie überhaupt daran denken, ihn festzudrücken.', longaPt: 'Vire a cunha e confira o encaixe antes mesmo de pensar em apertá-la.',
    certa: 'Girar a cunha e conferir o encaixe', errada: 'Empurrar a cunha antes de virar', outra: 'Trocar a amostra por uma nova', titulo: 'Meister der anderen Seite', tituloPt: 'mestre do outro lado', gesto: 'mostrar os dois lados da cunha sem forçá-la' },
  { id: 'lapis', nome: 'o lápis de carpinteiro', pista: 'dois traços distinguem a amostra da sobra', de: 'der Zimmermannsbleistift', ac: 'den Zimmermannsbleistift',
    instru: 'Erst fragen, dann zeichnen.', instrucao: 'Primeiro perguntar, depois desenhar.', longa: 'Fragen Sie zuerst, welches Stück zum Üben gedacht ist, und zeichnen Sie erst dann darauf eine Linie.', longaPt: 'Pergunte primeiro qual peça é para praticar, e só então trace uma linha nela.',
    certa: 'Perguntar qual peça se pode marcar', errada: 'Marcar a caixa do viajante sem perguntar', outra: 'Guardar o lápis sem mostrar o uso', titulo: 'Großmeister des kleinen Strichs', tituloPt: 'grão-mestre do pequeno traço', gesto: 'traçar uma linha apenas na sobra autorizada' },
]
const familia: Familia = {
  id: 'dir-walz', versao: 1, lingua: 'de', regiao, natureza: 'encontro', tom: 'descoberta', modalidade: 'conversa', intensidade: 1,
  duracao: 'capitulos', minutos: 5, cooldownDias: 2, ofertaDias: 2, origem: { padroes: [], fatos: [] },
  npcs: { [JORIS]: { nome: 'Joris Beck', lingua: 'de', papel: 'carpinteiro já formado, oficial em andança (Wandergeselle); atualmente hóspede de colegas em Freiburg' } },
  items: [{ id: 'dir-joris-placa', kind: 'lembranca', nome: 'Schildchen der Restekiste', glosa: 'plaquinha da caixa de sobras, com o título de brincadeira', origem: JORIS, usos: [], raridade: 'incomum', unico: true }],
  slots: {
    incidentes: [
      { id: 'chegada', nome: 'O oficial que viaja leve', necessidade: 'O carpinteiro quer uma demonstração de ofício que não precise comprar material.', requer: { horas: { de: 7, ate: 22 } } },
      { id: 'ritual', nome: 'A solenidade da caixa de sobras', necessidade: 'Um rito de iniciação inteiramente inventado pelo viajante e os feirantes, para quem quer experimentar uma habilidade.', tom: 'humor', modalidade: 'producao' },
    ],
    pessoas: [{ id: JORIS, nome: 'Joris Beck', motivacao: 'Quer ser lembrado pelo que sabe fazer, não pela roupa. Coleciona despedidas no caderno, embora alegue viajar leve.' }],
    lugares: [loc('werkstatt'), loc('gerberau'), loc('cafe'), loc('muensterplatz')],
    objetos: objetos.map(({ id, nome, pista }) => ({ id, nome, pista })),
  },
  compor(s, c, g) {
    const p = s.pessoa, o = objetos.find(x => x.id === s.objeto.id)!, lugar = s.lugar.nome
    const segundo = s.incidente.id === 'ritual'
    const anterior = c.fatos[CHAVE]?.valor, anteriorObjeto = c.fatos[CHAVE + ':objeto']?.valor
    if (segundo) {
      if (!g || g.incidente !== 'ritual' || g.prontoEm > c.dia || !anterior || anterior === 'fim' || anteriorObjeto !== o.id || s.lugar.id !== 'muensterplatz') return null
    } else {
      // Um encontro só por oficial nesta viagem. Uma falha de oficina pode amadurecer esta chegada.
      if (anterior || g && (g.incidente !== 'chegada' || g.prontoEm > c.dia) || s.lugar.id === 'muensterplatz') return null
      if (paradeiro(ROTINA_JORIS, momento(c)).lugar.id !== s.lugar.id) return null
    }
    const fatos = procurarFatos(c, ['fato-fr-walz-andanca', 'fato-fr-walz-vestes'], 'tradição')
    if (!fatos.some(f => f.id === 'fato-fr-walz-andanca')) return null
    const origem = origemDa(this, s, c, segundo ? { modalidade: ['producao', 'conversa'], tags: ['oficio', 'tradicao', 'nostalgia'] } :
      { modalidade: ['conversa', 'observacao'], tags: ['viagem', 'oficio', 'reencontro', 'objeto'] }, fatos)
    const gancho = { familia: this.id, esperaDias: 2, incidente: 'ritual', pessoa: JORIS, objeto: o.id, lugar: 'muensterplatz', texto: 'Joris vai montar uma demonstração em uma banca emprestada na feira. Você pode ir até sem ter ajudado no primeiro encontro.' }
    const etiqueta = c.fatos['dir-exposicao:etiqueta']?.valor
    const legendaFeira = etiqueta === 'cuidada'
      ? falaCena(c, ['Ein Muster, kein Meisterbrief!', 'Uma amostra, não um certificado de mestre!'], ['Dr. Lenz hat mir von deiner Beschriftung erzählt. Ein Muster ist kein Meisterbrief!', 'Dr. Lenz me contou da sua etiqueta. Uma amostra não é um certificado de mestre!'])
      : etiqueta === 'contestada'
      ? falaCena(c, ['Ist das ein Original? Nein, ein Reststück!', 'É um original? Não, uma sobra!'], ['Dr. Lenz erzählte mir von der umstrittenen Beschriftung. Hier steht absichtlich: Original-Reststück, kein Meisterbrief.', 'Dr. Lenz me contou da etiqueta contestada. Aqui está escrito de propósito: sobra original, não certificado de mestre.'])
      : ''
    const marcar = (valor: string) => [{ chave: CHAVE, valor }, { chave: CHAVE + ':objeto', valor: o.id }]
    const mem = (valor: string) => [...(segundo ? memoria(JORIS, 'dir-walz-partida') : []), ...memoria(JORIS, 'dir-walz-' + valor)]
    if (!segundo) {
      const conheceRegata = c.fatos['memoria:dir-joris-beck:dir-barquinho-regata-artesao']?.valor === true
      const lembranca = conheceRegata ? falaCena(c, ['Du warst beim Bootsrennen!', 'Você estava na corrida de barquinhos!'], ['Du warst doch bei den kleinen Booten. Heute habe ich noch ein Reststück dabei.', 'Você estava lá com os barquinhos. Hoje trouxe mais uma sobra de madeira.']) + ' ' : ''
      const resumo = `${retrato(p)} ${lembranca}${legendaFeira ? 'A curadora contou a história da vitrine. Joris experimenta uma legenda: ' + legendaFeira + ' ' : ''}${g ? 'Soube da amostra que não encaixou na oficina e veio trocar ideias. ' : ''}Ele abre uma trouxa, tira ${o.nome} e um caderno de paradas, com a letra surpreendentemente pequena. ${falaCena(c, ['Ich bin Geselle. Ich bin auf der Walz.', 'Sou oficial artesão. Estou na Walz.'], ['Meine Lehre ist vorbei, aber unterwegs lerne ich ständig weiter.', 'Meu aprendizado formal terminou, mas na estrada continuo aprendendo.'])} Tradição documentada (não exclusiva de Freiburg): ${fatos.map(f => f.texto).join(' ')} Joris e sua demonstração são ficção do jogo.`
      const perguntar = fala('escolher-demonstracao', 'falar', 'Joris sabe muito de carpintaria, mas não sabe como convidar uma pessoa tímida',
        variante('Was zeigen wir den Leuten?', 'O que mostramos às pessoas?', ['de.A1.pedir', 'de.A0.saudar'], 'Como pedir uma sobra para demonstrar, sem comprar nada?',
          ['Haben Sie ein Reststück übrig?', 'Ich kaufe das teuerste Holz.', 'Kann ich Ihr Reisebuch behalten?'], ['„Reststück“ = sobra; „übrig“ = sobrando.', 'Não há necessidade de compra.', 'O caderno é pessoal.'],
          ['Tem uma sobra de madeira?', 'Compro a madeira mais cara.', 'Posso ficar com seu caderno de viagem?']),
        variante('Viele denken, sie müssten schon etwas können, bevor sie mitmachen dürfen.', 'Muita gente acha que já precisa saber algo antes de poder participar.', ['de.A2.propor', 'de.A2.argumentar'], 'Como convidar iniciantes sem promessa de título real?',
          ['Würden Sie ein Reststück zeigen, an dem jeder ohne Vorkenntnisse üben darf?', 'Lassen Sie nur ausgebildete Leute mitmachen.', 'Versprechen Sie allen einen richtigen Meisterbrief.'],
          ['A proposta oferece prática, não certificação.', 'Exclui iniciantes.', 'A brincadeira não certifica ninguém.'], ['Mostraria uma sobra em que todos possam praticar sem conhecimento prévio?', 'Deixe só os formados participarem.', 'Prometa a todos um certificado real de mestre.']), JORIS)
      return { origem,
        titulo: 'O homem que carrega poucas coisas', resumo, objetivos: ['Escolher uma demonstração simples com Joris.', 'Ou ouvir sua história de estrada e preparar um convite sem pré-requisito.'],
        inicio: 'chegou', alternativas: ['amostra', 'escutou'], falas: [perguntar],
        nos: [
          no('chegou', lugar, resumo, [desafio(perguntar, 'Combinar uma demonstração para iniciantes', 'amostra', 'propor atividade'),
            acao('historia', 'ouvir', 'Ouvir sem interromper enquanto Joris conta uma despedida', 'conversa'),
            acao('etiqueta', 'anotar', 'Anotar a ferramenta como se fosse o próprio ofício', 'engano')]),
          no('conversa', lugar, falaCena(c, ['Ich gehe gern. Abschied ist schwer.', 'Gosto de partir. Despedir-se é difícil.'],
            ['In jeder Stadt möchte ich einen Freund finden. Leider bin ich besser im Weitergehen als im Abschiednehmen.', 'Em cada cidade quero encontrar um amigo. Infelizmente sou melhor em seguir viagem que em me despedir.']),
            [acao('convidar', 'combinar', 'Convidar para uma demonstração em que observar também conte', 'escutou'), acao('errado', 'anotar', 'Anotar só o nome da ferramenta e não o que ele quis mostrar', 'engano')]),
          desfecho('amostra', lugar, 'A caixa de sobras ganhou uma função.'), desfecho('escutou', lugar, 'O convite dispensa experiência prévia.'), desfecho('engano', lugar, 'A legenda ficou tecnicamente engraçada.'),
        ],
        desfechos: {
          amostra: { estado: 'concluida', texto: `Joris anota no caderno: ${o.nome}, sem obrigação de comprar a ferramenta. Ele adora ensinar, mas pede para não dizerem que é professor. Quer ver o que vocês inventam daqui a uns dias.`, recompensa: { skills: ['fabricacao'], acessos: ['mesa-de-joris'] }, fatos: marcar('amostra'), memorias: mem('amostra'), gancho },
          escutou: { estado: 'concluida', texto: 'Joris deixa o nome do seu personagem no caderno só se você quiser assinar. Vai chamar a demonstração de «a oficina de quem está só olhando». Descobriu que convite e despedida podem caber na mesma folha.',
            recompensa: { conhecimentos: ['oficio-como-convite'] }, fatos: marcar('escutou'), memorias: mem('escutou'), gancho },
          engano: { estado: 'falhou', texto: 'A legenda dizia que a ferramenta era a profissão de Joris. Ele riu: finalmente uma profissão que cabe na trouxa! Em vez de corrigir em segredo, usará a legenda como brincadeira de abertura na feira.', fatos: marcar('engano'), memorias: mem('engano'), gancho },
        },
        recusa: { texto: 'Joris fecha a caixa. Diz que em viagem aprendeu a aceitar um não sem tomar como despedida. Montará a demonstração de qualquer jeito.', fatos: marcar('recusa'), memorias: mem('recusa'), gancho },
        abandono: { texto: 'Joris leva a anotação consigo. Ele pode repetir a demonstração quando você retomar.' },
        expiracao: { texto: 'Joris fez um rascunho com os colegas, sem esperar por você. A primeira demonstração está prevista para a feira.', fatos: marcar('cidade'), gancho },
      }
    }
    const conheceMarcas = c.fatos['conhecimento:marcas-de-encaixe']?.valor === true
    const reencontro = anterior === 'recusa' ? falaCena(c, ['Damals keine Zeit? Heute nur zuschauen?', 'Da outra vez, sem tempo? Hoje, só observar?'],
      ['Beim letzten Mal hattest du keine Zeit. Du darfst heute einfach zuschauen; eine Zusage von damals brauche ich nicht.', 'Da outra vez você não tinha tempo. Hoje pode só observar; não preciso de compromisso anterior.']) :
      anterior === 'engano' ? falaCena(c, [`Heute heißt mein Beruf wieder Zimmerer!`, 'Hoje meu ofício voltou a se chamar carpinteiro!'], [`Du hast damals den Werkzeugnamen mit meinem Beruf verwechselt. Heute machen wir daraus eine Auszeichnung.`, 'Da outra vez você confundiu o papel da ferramenta com meu ofício. Hoje faremos disso uma honraria.']) :
      anterior === 'cidade' ? falaCena(c, ['Schön, dass du da bist!', 'Que bom que você está aqui!'], ['Wir haben ohne dich angefangen. Für Zuschauer ist immer Platz.', 'Começamos sem você. Há sempre lugar para observadores.']) :
      anterior === 'escutou' ? falaCena(c, ['Du hast mir zugehört.', 'Você me ouviu.'], ['Du hast gefragt, was ich unterwegs vermisse. Heute muss ich nicht allein aufbrechen.', 'Você perguntou do que sinto falta na estrada. Hoje não preciso partir sozinho.']) :
      falaCena(c, ['Das Reststück kennst du schon!', 'Você já conhece essa sobra!'], ['Deine Idee steht noch in meinem Reisebuch. Heute zeigen wir das Reststück zusammen.', 'Sua ideia continua no meu caderno. Hoje mostramos a sobra juntos.'])
    const feira = c.eventos.includes('aberto:muenstermarkt')
      ? 'Na feira aberta, Frau Yilmaz cede a ponta da mesa enquanto atende os clientes.'
      : 'A praça está sem feira aberta agora; pelo Diário você acompanha o encontro combinado para a próxima manhã de feira, quando Yilmaz cederá a ponta da mesa.'
    const resumo = `${feira} Joris reconhece você: ${reencontro} Mostra ${o.nome} e uma caixa de retalhos. ${legendaFeira ? 'Na caixa escreveu: ' + legendaFeira + ' ' : ''} Propõe a «solenidade» de conceder um título inventado, ${o.titulo} (${o.tituloPt}). Tradição documentada: ${fatos[0].texto} O rito de hoje não é parte da Walz, exame de guilda nem troca de classe real: é uma brincadeira pública dele, com consentimento dos participantes. O título não obriga ninguém a trabalhar.`
    const pratica = fala('demonstrar', 'ouvir', 'solene como se anunciasse uma cerimônia gigantesca, diante de uma caixa minúscula',
      variante(o.instru, o.instrucao, ['de.A1.instrucoes'], 'Qual é o primeiro passo da demonstração?', [o.certa, o.errada, o.outra],
        ['„erst“ marca o primeiro passo.', 'A instrução pede outra ordem.', 'Não é a ação pedida.']),
      variante(o.longa, o.longaPt, ['de.A1.instrucoes', 'de.A2.conselhos'], 'O que o oficial quer ensinar?', [o.certa, o.errada, o.outra],
        ['Esta ação respeita a ordem e a peça.', '„bevor“ / „zuerst“ estabelece a precedência.', 'Não é preciso executar uma ação diferente.']), JORIS)
    return { origem,
      titulo: 'A solenidade da caixa de sobras', resumo, objetivos: [`Demonstrar como ${o.gesto}.`, 'Ou tornar-se testemunha do gesto de outra pessoa e decidir o que fica no caderno.'],
      inicio: 'mesa', alternativas: ['demonstrou', 'testemunha', ...(conheceMarcas ? ['orientou'] : [])], falas: [pratica],
      nos: [
        no('mesa', lugar, resumo, [desafio(pratica, 'Ouvir Joris e ensaiar o pequeno gesto', 'ensaio', 'seguir instrução de oficina'),
          acao('testemunhar', 'examinar', 'Apresentar quem fez a demonstração', 'testemunha'),
          ...(etiqueta === 'cuidada' ? [acao('etiqueta-amostra', 'anotar', 'Reservar o título de brincadeira e escrever «Muster, kein Meisterbrief» (modelo, não certificado)', 'testemunha')] : []),
          ...(conheceMarcas ? [acao('ensinar-versa', 'examinar', 'Ensinar o que aprendeu na oficina', 'orientou')] : []),
          acao('cerimonia', 'anotar', 'Começar pelo discurso de posse antes de conferir a amostra', 'brincadeira')]),
        no('ensaio', lugar, `A prova é ${o.gesto}. Joris põe um pedaço de papel sob a peça; não haverá serragem nem juramento.`,
          [acao('cumprir', 'trabalhar', 'Demonstrar e deixar outra pessoa tentar', 'demonstrou'), acao('solene', 'anotar', 'Trocar a demonstração por uma reverência enorme', 'brincadeira')]),
        ...(conheceMarcas ? [desfecho('orientou', lugar, 'Agora outra pessoa sabe observar o verso.')] : []),
        desfecho('demonstrou', lugar, 'O título é concedido entre palmas e risadas.'), desfecho('testemunha', lugar, 'A outra pessoa foi vista, e Joris se sentiu em casa.'), desfecho('brincadeira', lugar, 'Os títulos de brincadeira precisam de testemunhas, não medalhas.'),
      ],
      desfechos: {
        ...(conheceMarcas ? { orientou: { estado: 'concluida' as const, texto: 'Você apontou as marcas como na oficina de antes. Joris batizou isso de «dar a volta sem sair do lugar»: olhar o outro lado já muda o trabalho. Ele colocou seu exemplo no caderno de viagem e abriu a caixa ao próximo visitante.',
          recompensa: { conhecimentos: ['oficio-como-convite'], skills: ['fabricacao'], acessos: ['demonstracoes-de-oficio'] }, fatos: marcar('fim'), memorias: mem('testemunha') } } : {}),
        demonstrou: { estado: 'concluida', texto: `Joris escreveu „${o.titulo}“ (${o.tituloPt}) numa plaquinha de sobra. A dignidade do ofício está em não estragar o que já funciona. Você leva a plaquinha, não uma classificação profissional. A Frau Yilmaz bate palmas sem largar as maçãs.`,
          recompensa: { itens: { 'dir-joris-placa': 1 }, skills: ['fabricacao'], acessos: ['demonstracoes-de-oficio'] }, fatos: marcar('fim'), memorias: mem('titulo') },
        testemunha: { estado: 'concluida', texto: 'Joris pede que você anuncie a próxima pessoa. No caderno anota o nome do lugar, não um ranking de candidatos. Ensina como oferecer sobras a quem quer aprender e promete mandar notícias de outra cidade.',
          recompensa: { conhecimentos: ['oficio-como-convite'], acessos: ['demonstracoes-de-oficio'] }, fatos: marcar('fim'), memorias: mem('testemunha') },
        brincadeira: { estado: 'falhou', texto: 'A reverência ficou tão comprida que a fila achou que vocês estavam fechando a banca. Joris muda o programa: na próxima oficina, primeiro haverá uma amostra que qualquer pessoa possa girar. Você não precisa repetir o rito.', fatos: marcar('fim'), memorias: mem('brincadeira'),
          gancho: { familia: 'dir-oficina', incidente: 'memoria', esperaDias: 2, texto: 'A oficina receberá uma amostra de ensino que Joris deixou antes de continuar viagem.' } },
      },
      recusa: { texto: 'Joris faz a brincadeira com os voluntários; o caderno de viagem não é uma lista de presença. Deseja-lhe um bom caminho.', fatos: marcar('fim'), memorias: mem('recusa') },
      abandono: { texto: 'A plaquinha fica sem nome; pode terminar a demonstração depois pelo Diário.' },
      expiracao: { texto: 'Joris realizou a demonstração com outros moradores e continuou sua viagem. A brincadeira foi fotografada pelos participantes; você não perdeu nenhum recurso.', fatos: marcar('fim') },
    }
  },
  memoria: { [JORIS]: {
    'dir-barquinho-regata-artesao': { de: 'Mein kleines Reststück hat dem Boot geholfen.', pt: 'Minha pequena sobra de madeira ajudou o barquinho.' },
    'dir-walz-amostra': { de: 'Deine Idee steht im Reisebuch.', pt: 'Sua ideia está no caderno de viagem.' },
    'dir-walz-escutou': { de: 'Danke fürs Zuhören.', pt: 'Obrigado por ouvir.' },
    'dir-walz-engano': { de: 'Heute ist das Werkzeug wieder Werkzeug.', pt: 'Hoje a ferramenta voltou a ser ferramenta.' },
    'dir-walz-recusa': { de: 'Nein ist auch eine Antwort. Gute Reise!', pt: 'Não também é resposta. Boa viagem!' },
    'dir-walz-titulo': { de: 'Ein Titel nur zum Spaß, eine gute Erinnerung!', pt: 'Um título só de brincadeira, uma boa lembrança!' },
    'dir-walz-testemunha': { de: 'Ohne Zuschauer gibt es kein Fest.', pt: 'Sem espectadores não há festa.' },
    'dir-walz-brincadeira': { de: 'Erst arbeiten, dann die große Rede!', pt: 'Primeiro trabalhar, depois o grande discurso!' },
  } },
}
export default familia
