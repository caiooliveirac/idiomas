// Homenagem: pequenas escolhas sociais com consequência visível na próxima visita a uma taverna.
// O empréstimo de guarda-chuva como contrato de confiança e a fila de abrigo são invenções daqui.
import type { Familia } from '../types'
import { acao, desafio, desfecho, fala, falaCena, loc, memoria, moradorNpc, no, origemDa, regiao, retrato, variante } from './cotidiano-barquinho'

const SELIN = 'cidade-res-selin', BRANDT = 'herr-brandt', KELLER = 'frau-keller', KUHN = 'cidade-res-kuhn'
const pessoas = [
  { id: SELIN, nome: 'Selin', motivacao: 'Odeia poças no chão do café e secretamente guarda cada guarda-chuva esquecido por um ano inteiro.' },
  { id: BRANDT, nome: 'Herr Brandt', motivacao: 'Tem medo de encharcar as caixas de livros; em contrapartida, acha que o próprio chapéu é à prova de tudo.' },
  { id: KELLER, nome: 'Frau Keller', motivacao: 'Quer que Luna chegue seca a casa, mas não suporta que outros decidam por ela.' },
  { id: KUHN, nome: 'Herr Kuhn', motivacao: 'Leva um guarda-chuva enorme mesmo sob sol. Não gosta de chuva e tem saudade de jogar conversa fora na calçada.' },
]
const coisas = [
  { id: 'sombrinha', nome: 'o guarda-chuva pequeno', pista: 'o fecho só prende pela metade', de: 'der kleine Schirm', acc: 'den kleinen Schirm', voltar: 'morgen früh', voltaPt: 'amanhã cedo',
    necessidade: 'Uma pessoa pode usar o guarda-chuva emprestado sem carregar a caixa junto.' },
  { id: 'longo', nome: 'o guarda-chuva comprido', pista: 'é comprido e pouco prático entre as mesas', de: 'der lange Schirm', acc: 'den langen Schirm', voltar: 'heute Abend', voltaPt: 'hoje à noite',
    necessidade: 'Duas pessoas conseguem andar juntas até a esquina, depois os caminhos se separam.' },
  { id: 'capa', nome: 'a capa de lona dobrável', pista: 'cobre o objeto, mas não uma pessoa de pé', de: 'die Plane', acc: 'die Plane', voltar: 'morgen früh', voltaPt: 'amanhã cedo',
    necessidade: 'Objetos podem ficar no local cobertos pela lona, liberando o guarda-chuva para quem precisa sair.' },
]
const familia: Familia = {
  id: 'dir-abrigo', versao: 1, lingua: 'de', regiao, natureza: 'ajuda', tom: 'dilema', modalidade: 'negociacao', intensidade: 2,
  duracao: 'curta', minutos: 4, cooldownDias: 2, ofertaDias: 2, requer: { horas: { de: 8, ate: 22 } }, origem: { padroes: [], fatos: [] },
  npcs: { [SELIN]: moradorNpc(SELIN), [KUHN]: moradorNpc(KUHN) },
  items: [{ id: 'dir-fita-de-chuva', kind: 'lembranca', nome: 'Regenschirmband', glosa: 'fita de guarda-chuva feita de retalhos, para identificar o seu', origem: 'cafe', usos: [], raridade: 'comum', unico: true }],
  slots: {
    incidentes: [
      { id: 'troca', nome: 'A chuva parou no cabide', necessidade: 'Duas pessoas saem com guarda-chuvas trocados. Um dos dois foi emprestado, e não se pode deixá-lo com qualquer um.', tom: 'dilema' },
      { id: 'revezar', nome: 'Um teto com dois donos', necessidade: 'Duas pessoas querem sair de um ponto coberto. Uma precisa proteger os pertences, outra tem pressa.', tom: 'afeto', modalidade: 'conversa' },
    ],
    pessoas, lugares: [loc('cafe'), loc('antiquariat'), loc('weinstube'), loc('stadtgarten')], objetos: coisas.map(({ id, nome, pista }) => ({ id, nome, pista })),
  },
  compor(s, c, g) {
    const p = s.pessoa, o = coisas.find(x => x.id === s.objeto.id)!, lugar = s.lugar.nome
    const troca = s.incidente.id === 'troca'
    if (troca && (o.id === 'capa' || s.lugar.id === 'stadtgarten')) return null
    if (!({ [SELIN]: ['cafe'], [BRANDT]: ['antiquariat', 'weinstube'], [KELLER]: ['cafe', 'stadtgarten'], [KUHN]: ['cafe', 'stadtgarten', 'weinstube'] })[p.id]?.includes(s.lugar.id)) return null
    if (c.hora < 8 || c.hora >= 22 || (g && g.prontoEm > c.dia)) return null
    const k = 'dir-abrigo:' + p.id
    const antigo = c.fatos[k]?.valor
    const resumo = `${retrato(p)} ${g ? 'O aviso do mural reuniu duas pessoas para combinar um abrigo. ' : ''}${antigo === 'molhado' ? 'Da última conversa restou a ideia de um ponto seco para deixar bilhetes. ' : ''}${s.incidente.necessidade} ${troca ? 'Os dois donos voltaram para esclarecer a troca; ninguém vai emprestar o objeto alheio.' : ''} Há ${o.nome}: ${o.pista}. Começa uma garoa passageira nesta cena ficcional. ${c.eventos.includes('weihnachtsmarkt') ? 'Os embrulhos de Natal agora precisam de um lugar seco. ' : 'A calçada está molhada, mas não há urgência médica. '}${falaCena(c, ['Wer hat Zeit?', 'Quem tem tempo?'], ['Ein Schirm ist eigentlich genug, wenn man sich vorher einigt.', 'Um guarda-chuva basta, na verdade, quando se combina antes.'])}`
    const origem = origemDa(this, s, c, { modalidade: ['negociacao', 'conversa'], tags: troca ? ['ambiguidade', 'consequencia', 'multirrota'] : ['relacao', 'escuta', 'colaboracao'] })
    const emprestimo = fala('emprestimo', 'falar', 'preocupado com a devolução, mas aberto a emprestar', variante(
      `${o.de}. Wann zurück?`, `${o.nome}. Quando devolve?`, ['de.A1.emprestar'], 'Como pedir emprestado com um compromisso concreto?',
      [`Kann ich ${o.acc} ausleihen? Ich bringe ihn ${o.voltar} zurück.`.replace('bringe ihn', o.id === 'capa' ? 'bringe sie' : 'bringe ihn'), 'Das gehört jetzt mir.', `Vielleicht bringe ich ${o.id === 'capa' ? 'sie' : 'ihn'} irgendwann zurück.`],
      ['Pede o empréstimo e combina quando será devolvido.', 'Empréstimo não muda o dono.', '„irgendwann“ é algum dia, sem compromisso.'], [`Posso pegar ${o.nome} emprestado? Devolvo ${o.voltaPt}.`, 'Agora isso é meu.', 'Talvez devolva algum dia.']),
      variante(`Ich kann ${o.acc} verleihen, wenn wir genau wissen, wann ${o.id === 'capa' ? 'sie' : 'er'} wieder hier ist.`, 'Posso emprestar se soubermos exatamente quando estará aqui de novo.', ['de.A1.emprestar', 'de.A2.propor'], 'Como propor um empréstimo sem impor que o outro aceite?', [
        `Dürften wir ${o.acc} ausleihen und ${o.id === 'capa' ? 'sie' : 'ihn'} ${o.voltar} zurückbringen?`, `Wir nehmen ${o.acc} einfach, Sie werden schon Ersatz finden.`, 'Wir schreiben Ihren Namen und Ihre Adresse für alle sichtbar auf.'],
      ['É uma proposta com devolução explícita.', 'Toma o objeto sem consentimento.', 'Exibir dados pessoais não garante a devolução.'], [`Poderíamos pegar ${o.nome} emprestado e devolvê-lo ${o.voltaPt}?`, 'Simplesmente levamos, você encontrará reposição.', 'Vamos expor seu nome e endereço para todos.']), p.id)
    const escuta = fala('prioridade', 'ouvir', 'voz baixa: tenta explicar sem fazer do outro um adversário',
      variante('Die Tasche muss trocken bleiben. Ich kann warten.', 'A bolsa precisa ficar seca. Posso esperar.', ['de.A1.cuidados'], 'Qual é a necessidade, não a solução pronta?', ['Manter a bolsa seca', 'Sair imediatamente', 'Comprar uma bolsa nova'],
        ['„trocken bleiben“ = continuar seca.', 'A pessoa diz que pode esperar.', 'Ela não pede compra.']),
      variante('Ich kann noch eine Weile hier bleiben, solange meine Tasche trocken bleibt. Die andere Person muss aber bald los.', 'Posso ficar um tempo aqui, desde que minha bolsa continue seca. A outra pessoa, porém, tem de partir logo.', ['de.A2.planejar', 'de.A1.cuidados'], 'Que dois compromissos podem coexistir?', ['Proteger a bolsa no local e deixar a outra pessoa sair logo', 'Mandar as duas pessoas embora já', 'Deixar a bolsa do lado de fora e esperar'],
        ['Uma aceita esperar; a outra precisa sair.', 'Não é preciso expulsar ninguém.', 'A condição de manter a bolsa seca seria violada.']), p.id)
    const gancho = { familia: 'dir-oficina', incidente: 'ajuste', esperaDias: 2, texto: 'A fita improvisada para distinguir os empréstimos virou uma conversa sobre como cuidar das pequenas coisas quebradas.' }
    return { origem,
      titulo: troca ? 'Seu guarda-chuva, minha pressa' : 'Um abrigo para dois', resumo,
      objetivos: ['Negociar um empréstimo com hora de devolução, sem expor dados de ninguém.', 'Ou reorganizar o abrigo para que cada necessidade seja atendida.'],
      inicio: 'coberto', alternativas: ['emprestado', 'partilhado', ...(troca ? ['identificado'] : [])], falas: [emprestimo, escuta],
      nos: [
        no('coberto', lugar, resumo, [desafio(emprestimo, 'Combinar um empréstimo explícito', 'emprestado', 'pedir e combinar devolução'),
          desafio(escuta, 'Ouvir o que a outra pessoa realmente precisa', 'prioridades', 'entender uma condição'),
          ...(troca ? [acao('distinguir', 'examinar', 'Distinguir os cabos com retalhos', 'identificado')] : []),
          acao('palpite', 'entregar', troca ? 'Presumir que o guarda-chuva parecido pertence ao freguês' : 'Prometer que o objeto cobre todas as necessidades', 'molhado')]),
        no('prioridades', lugar, `${o.necessidade} ${troca ? 'A pessoa que pegou o guarda-chuva errado voltou e quer esclarecer a troca sem fazer alarde.' : 'Um canto coberto fica livre.'}`,
          [acao('organizar', 'combinar', 'Reservar o canto seco e combinar a saída', 'partilhado'), acao('apressar', 'anotar', 'Resolver a saída antes de confirmar onde fica a bolsa', 'molhado')]),
        ...(troca ? [desfecho('identificado', lugar, 'A troca foi esclarecida, sem publicar nomes.')] : []),
        desfecho('emprestado', lugar, 'O objeto foi emprestado por acordo entre os donos.'), desfecho('partilhado', lugar, 'As duas necessidades cabem no mesmo abrigo.'), desfecho('molhado', lugar, 'Sobrou um problema pequeno e uma ideia boa.'),
      ],
      desfechos: {
        ...(troca ? { identificado: { estado: 'concluida' as const, texto: 'Os dois donos experimentaram retalhos diferentes no cabo e decidiram, com calma, quem ia usar cada guarda-chuva. A casa mantém um saquinho de fitas para quem quiser marcar o seu.',
          recompensa: { itens: { 'dir-fita-de-chuva': 1 }, conhecimentos: ['identificar-sem-expor'] }, fatos: [{ chave: k, valor: 'emprestado' }], memorias: memoria(p.id, 'dir-abrigo-emprestado'), gancho } } : {}),
        emprestado: { estado: 'concluida', texto: `O acordo ficou escrito como «${o.voltaPt}». ${p.nome} não precisou adivinhar a intenção de ninguém. Costurou uma fita de identificação com um retalho e fez outra para você.`,
          recompensa: { itens: { 'dir-fita-de-chuva': 1 }, skills: ['barganha'] }, fatos: [{ chave: k, valor: 'emprestado' }], memorias: memoria(p.id, 'dir-abrigo-emprestado') },
        partilhado: { estado: 'concluida', texto: 'Uma pessoa saiu, outra ficou com o café mais frio e a bolsa seca. O canto coberto se torna um lugar autorizado para aguardar sem consumir nada. Essa regra foi escrita pela casa, não pela prefeitura.',
          recompensa: { acessos: ['canto-seco'], conhecimentos: ['necessidade-antes-do-objeto'] }, fatos: [{ chave: k, valor: 'partilhado' }], memorias: memoria(p.id, 'dir-abrigo-partilhado'), gancho: g ? undefined : gancho },
        molhado: { estado: 'falhou', texto: 'O combinado era ambíguo e uma alça de pano ficou encharcada. Ninguém perdeu o objeto: a casa deixa uma toalha e pede ajuda para fazer uma identificação que resista à água. Isso inspira outra oficina.', fatos: [{ chave: k, valor: 'molhado' }], memorias: memoria(p.id, 'dir-abrigo-molhado'), gancho },
      },
      recusa: { texto: 'As duas pessoas combinam sem você, depois de algum silêncio. O canto coberto continua aberto a todos.', memorias: memoria(p.id, 'dir-abrigo-recusa') },
      abandono: { texto: 'O empréstimo não foi firmado por você. Os interessados tratam diretamente entre si; o relato fica no Diário.' },
      expiracao: { texto: 'A garoa passou. As duas pessoas resolveram a saída e uma delas voltou para buscar o guarda-chuva.', fatos: [{ chave: k, valor: 'partilhado' }] },
    }
  },
  memoria: Object.fromEntries(pessoas.map(p => [p.id, {
    'dir-abrigo-emprestado': { de: 'Das Band am Schirm war eine gute Idee.', pt: 'A fita no guarda-chuva foi uma boa ideia.' },
    'dir-abrigo-partilhado': { de: 'Hier darf man auch ohne Kaffee warten.', pt: 'Aqui pode esperar mesmo sem café.' },
    'dir-abrigo-molhado': { de: 'Nass geworden, aber nicht verloren!', pt: 'Molhou, mas não se perdeu!' },
    'dir-abrigo-recusa': { de: 'Schon gut. Wir haben uns geeinigt.', pt: 'Tudo bem. Chegamos a um acordo.' },
  }])),
}
export default familia
