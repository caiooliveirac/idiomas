// Encontro recorrente: ritual inventado pelos moradores, não uma tradição histórica alemã.
// A memória de um jogo de infância vira uma pequena coleção de gestos, com autoria do jogador.
import { buscarPadroes } from '../../biblioteca'
import type { Familia } from '../types'
import type { PilotLine } from '../../pilotLines'
import { LUGARES } from '../../routines'
import { residente } from '../../residentes'

const KUHN = 'cidade-res-kuhn', SOMMER = 'frau-sommer', BRANDT = 'herr-brandt'
const loc = (id: string) => ({ id, nome: LUGARES[id].nome })
const kuhn = residente(KUHN)!
const objetos = [
  { id: 'circulo', nome: 'um círculo de giz', pista: 'a figura não se fecha', de: 'ein Kreis', gesto: 'Mach einen Kreis.', gestoB1: 'Du zeichnest einen Kreis, lässt aber eine kleine Lücke.', pt: 'Desenhe um círculo.', ptB1: 'Você desenha um círculo, mas deixa uma pequena abertura.', correta: 'Desenhar um círculo (deixar uma abertura na versão longa)' },
  { id: 'batida', nome: 'duas batidas na mesa', pista: 'a segunda é bem leve', de: 'zwei Klopfer', gesto: 'Klopf zweimal.', gestoB1: 'Du klopfst zweimal auf den Tisch, das zweite Mal ganz leise.', pt: 'Bata duas vezes.', ptB1: 'Você bate duas vezes na mesa, sendo a segunda bem de leve.', correta: 'Bater duas vezes na mesa' },
  { id: 'losango', nome: 'um papel dobrado', pista: 'a figura fica com uma ponta levantada', de: 'ein Blatt Papier', gesto: 'Falte das Papier.', gestoB1: 'Du faltest das Blatt so, dass eine Ecke nach oben zeigt.', pt: 'Dobre o papel.', ptB1: 'Você dobra a folha de modo que uma ponta fique para cima.', correta: 'Dobrar o papel' },
]

const familia: Familia = {
  id: 'dir-caderno', versao: 1, lingua: 'de', regiao: 'de-altstadt', natureza: 'encontro', tom: 'nostalgia',
  modalidade: 'producao', intensidade: 1, duracao: 'capitulos', minutos: 4, origem: { padroes: [], fatos: [] },
  npcs: { [KUHN]: { nome: kuhn.nome, papel: kuhn.papel, lingua: 'de' } },
  items: [{ id: 'dir-folha-gestos', kind: 'lembranca', nome: 'Seite mit kleinen Zeichen', glosa: 'folha dos pequenos gestos', origem: 'cafe', usos: [], raridade: 'incomum', unico: true }],
  slots: {
    incidentes: [
      { id: 'primeira', nome: 'O caderno dos pequenos gestos', necessidade: 'Uma página está em branco: recuperar uma brincadeira ou inventar um sinal novo.' },
      { id: 'resposta', nome: 'Uma página reaparece', necessidade: 'Alguém transformou o gesto da última visita; descubra a nova variante.', tom: 'humor', modalidade: 'investigacao', intensidade: 2, requer: { encontros: ['dir-caderno'] } },
    ],
    pessoas: [
      { id: KUHN, nome: kuhn.nome, motivacao: 'Quer guardar uma memória de infância que não cabe numa fotografia.' },
      { id: SOMMER, nome: 'Frau Sommer', motivacao: 'Quer inventar um cumprimento secreto para quem passa pela oficina.' },
      { id: BRANDT, nome: 'Herr Brandt', motivacao: 'Quer salvar o caderno de ficar esquecido numa gaveta.' },
    ],
    lugares: [loc('cafe'), loc('stadtgarten'), loc('werkstatt'), loc('antiquariat'), loc('muensterplatz')],
    objetos: objetos.map(({ id, nome, pista }) => ({ id, nome, pista })),
  },
  compor(s, ctx, gancho) {
    const p = s.pessoa, l = s.lugar, i = s.incidente, o = objetos.find(x => x.id === s.objeto.id)!
    if (!({ [KUHN]: ['cafe', 'stadtgarten'], [SOMMER]: ['werkstatt', 'muensterplatz'], [BRANDT]: ['antiquariat', 'muensterplatz'] })[p.id]?.includes(l.id)) return null
    if ((i.id === 'resposta') !== !!gancho) return null
    const lugar = l.nome
    const novo = i.id === 'resposta'
    const key = `dir-caderno:${p.id}`
    const anterior = ctx.fatos[key + ':gesto']?.valor
    if (!novo && anterior) return null
    if (novo && anterior === o.id) return null // o próximo capítulo não repete literalmente o gesto
    const gestoAnterior = objetos.find(x => x.id === anterior)?.nome
    const encontro = ctx.paradeiros[p.id] === l.id ? 'trouxe' : 'deixou'
    const contexto = l.id === 'muensterplatz' && ctx.eventos.includes('aberto:muenstermarkt') ? 'O burburinho da feira acompanha o encontro. ' : ''
    const resumo = `${contexto}${p.nome} ${encontro} um caderno de brincadeiras pessoais neste lugar. ${p.motivacao} ${novo ? (gestoAnterior ? 'Depois de ' + gestoAnterior + ', veio a resposta:' : 'Reconhece sua contribuição anterior e mostra a resposta:') : 'Desta vez, a página traz'} ${o.nome}. ${i.necessidade}`
    const fatos = (valor: string) => [{ chave: key, valor }, { chave: key + ':gesto', valor: o.id }]
    // Uma ajuda de outra família deixa acesso real, não só um enfeite no histórico.
    const usaMural = ctx.fatos['acesso:balcao-achados']?.valor === true
    const proximo = { familia: familia.id, esperaDias: 1, pessoa: p.id, incidente: 'resposta', texto: `${p.nome} levará a página para alguém completar. Na próxima visita haverá uma resposta.` }
    const ler: PilotLine = {
      id: 'ler-gesto', lingua: 'de', modalidade: 'ler',
      nivel: {
        A0: { fala: o.gesto, glosa: o.pt, ensina: ['de.A0.comandos'], pergunta: 'O que o caderno pede?',
          opcoes: [o.correta.split(' (')[0], 'Escrever o próprio nome', 'Virar a folha sem fazer nada'], certa: 0,
          porque: ['É o gesto escrito na instrução.', 'A instrução não pede um nome.', 'Há um gesto a realizar, não só virar a folha.'] },
        B1: { fala: o.gestoB1, glosa: o.ptB1, ensina: ['de.A1.instrucoes'], pergunta: 'Qual detalhe diferencia esta variante?',
          opcoes: [s.objeto.pista, 'É preciso escrever a data', 'É preciso fazer tudo muito depressa'], certa: 0,
          porque: ['Esse é o detalhe descrito na segunda parte da frase.', 'Não pede data.', 'Não há indicação de pressa.'] },
      },
    }
    const falar: PilotLine = {
      id: 'inventar', npc: p.id, lingua: 'de', modalidade: 'falar',
      nivel: {
        A0: { fala: 'Noch eine Idee?', glosa: 'Mais uma ideia?', ensina: ['de.A0.saudar'], pergunta: 'Como convidar a pessoa a inventar algo junto?',
          opcoes: ['Ja! Machen wir das zusammen!', 'Nein, das ist mein Buch.', 'Das kostet fünf Euro.'],
          opcoesGlosa: ['Sim! Vamos fazer isso juntos!', 'Não, esse livro é meu.', 'Isso custa cinco euros.'], certa: 0,
          porque: ['„zusammen“ = juntos: é um convite.', 'Você não está reivindicando o caderno.', 'Não há venda.'] },
        B1: { fala: 'Die Seite ist noch nicht ganz fertig. Was fehlt?', glosa: 'A página ainda não está totalmente pronta. O que falta?', ensina: ['de.A2.propor'], pergunta: 'Como sugerir um gesto de resposta em vez de copiar o anterior?',
          opcoes: ['Wie wäre es, wenn wir beim nächsten Treffen ein neues Zeichen dazuerfinden?', 'Lassen Sie uns die Seite einfach abschreiben.', 'Wir sollten das Heft besser wegwerfen.'],
          opcoesGlosa: ['Que tal inventarmos um sinal novo no próximo encontro?', 'Vamos simplesmente copiar a página.', 'É melhor jogar o caderno fora.'], certa: 0,
          porque: ['„ein neues Zeichen dazuerfinden“ acolhe uma contribuição nova.', 'Copiar não amplia a brincadeira.', 'A ideia é preservar o caderno.'] },
      },
    }
    return {
      origem: { padroes: buscarPadroes({ natureza: 'recorrente', tags: ['memoria', 'reencontro', 'nostalgia', 'comunidade'],
        n: 2, seed: [ctx.geracao?.semente, p.id, o.id, i.id].join(':') }).map(x => x.id), fatos: [] },
      titulo: novo ? 'O caderno tem uma resposta' : i.nome, resumo,
      objetivos: ['Entender o pequeno gesto que está desenhado.', 'Ou propor, em alemão, uma variante em parceria.', ...(usaMural ? ['O balcão de achados já confia em você: pode deixar lá uma página-convite.'] : [])],
      alternativas: ['recuperado', 'novo', ...(usaMural ? ['mural-gestos'] : [])], inicio: 'caderno', falas: [ler, falar],
      nos: [
        { id: 'caderno', regiao: familia.regiao, lugar, objetivo: resumo,
          ajuda: ['A página é um jogo, não uma prova.', 'Leia a instrução ou proponha uma ideia.', `Preste atenção ao detalhe: ${s.objeto.pista}.`, '„zusammen“ = juntos. „Zeichen“ = sinal.', 'Experimente o gesto descrito; ou convide a pessoa a inventar outro.'],
          saidas: [
            { id: 'ler-gesto', acao: 'ler', texto: 'Decifrar as instruções da página', para: 'gesto', desafio: { lingua: 'de', modalidade: 'ler', alvo: 'entender instruções' } },
            { id: 'inventar', acao: 'perguntar', texto: 'Inventar um cumprimento em parceria', para: 'novo', desafio: { lingua: 'de', modalidade: 'falar', alvo: 'propor ideia em parceria' } },
            ...(usaMural ? [{ id: 'mural-gestos', acao: 'anotar' as const, texto: 'Deixar um convite no balcão de achados (acesso conquistado)', para: 'mural-gestos' }] : []),
            { id: 'risada', acao: 'anotar', texto: 'Improvisar: o gesto sai totalmente diferente', para: 'engano' },
          ] },
        { id: 'gesto', regiao: familia.regiao, lugar, checkpoint: true,
          objetivo: `Você entendeu: ${o.pt} ${s.objeto.pista}. O caderno espera o gesto.`,
          ajuda: ['O gesto é pequeno.', 'A página dá as instruções.', o.pt, o.ptB1, 'Repita o gesto conforme a página, e deixe espaço para uma resposta.'],
          saidas: [{ id: 'executar', acao: 'trabalhar', texto: 'Fazer o gesto e assinar a página', para: 'recuperado' }, { id: 'improvisar', acao: 'anotar', texto: 'Fazer uma variante sem querer', para: 'engano' }] },
        { id: 'recuperado', regiao: familia.regiao, lugar, objetivo: 'O gesto está registrado.', saidas: [] },
        { id: 'novo', regiao: familia.regiao, lugar, objetivo: 'Uma nova brincadeira nasceu.', saidas: [] },
        ...(usaMural ? [{ id: 'mural-gestos', regiao: familia.regiao, lugar, objetivo: 'Um pequeno sinal ficou ao alcance dos moradores.', saidas: [] }] : []),
        { id: 'engano', regiao: familia.regiao, lugar, objetivo: 'O engano também virou uma página.', saidas: [] },
      ],
      desfechos: {
        recuperado: { estado: 'concluida', texto: `${p.nome} sorriu ao ver ${o.nome}. ${novo ? 'A página anterior e a resposta ficaram juntas no caderno.' : 'Agora a página tem duas assinaturas.'}`,
          fatos: fatos('gesto-recuperado'), memorias: [{ npc: p.id, fato: 'dir-caderno-lembranca' }],
          recompensa: { itens: { 'dir-folha-gestos': 1 }, conhecimentos: ['gestos-do-caderno'], skills: ['investigacao'] }, gancho: novo ? undefined : proximo },
        novo: { estado: 'concluida', texto: `${p.nome} aceitou sua ideia. Até inventou um nome para o gesto: o cumprimento dos dois autores. Não é uma tradição de Freiburg, é uma brincadeira de vocês.`,
          fatos: fatos('coautoria'), memorias: [{ npc: p.id, fato: 'dir-caderno-coautoria' }],
          recompensa: { itens: { 'dir-folha-gestos': 1 }, acessos: ['caderno-coautoria'] }, gancho: novo ? undefined : proximo },
        ...(usaMural ? { 'mural-gestos': { estado: 'concluida' as const, texto: `${p.nome} deixou uma página-convite no balcão que você ajudou a organizar. O sinal está desenhado, sem nomes nem dados pessoais; quem o reconhecer pode acrescentar um gesto.`, fatos: fatos('pagina-no-mural'),
          memorias: [{ npc: p.id, fato: 'dir-caderno-mural' }], recompensa: { conhecimentos: ['sinal-no-mural'] }, gancho: novo ? undefined : proximo } } : {}),
        engano: { estado: 'falhou', texto: `${p.nome} caiu na risada: não era o gesto da página! ${novo ? 'O engano virou o cumprimento de quem chega sem saber a regra. Agora você pode pôr duas versões de um recado no mural dos vizinhos.' : 'O engano vai chegar ao caderno antes da resposta.'}`,
          fatos: [...fatos('gesto-imprevisto'), ...(novo ? [{ chave: 'acesso:mural-de-vizinhos', valor: true }] : [])], memorias: [{ npc: p.id, fato: 'dir-caderno-engano' }], gancho: novo ? undefined : proximo },
      },
      recusa: { texto: `${p.nome} fechou o caderno sem ressentimento. A página pode esperar por outra companhia.`, fatos: fatos('convite-recusado'), memorias: [{ npc: p.id, fato: 'dir-caderno-recusa' }] },
      abandono: { texto: `${p.nome} marcou a página com uma fita. Quando quiser voltar, ela ainda estará lá.`, fatos: fatos('pagina-marcada'), memorias: [{ npc: p.id, fato: 'dir-caderno-pausa' }] },
      expiracao: { texto: `${p.nome} passou a página adiante; outro morador deixou um gesto no caderno. Você ainda poderá encontrá-lo pela cidade.`, fatos: fatos('outro-autor') },
    }
  },
  memoria: Object.fromEntries([KUHN, SOMMER, BRANDT].map(id => [id, {
    'dir-caderno-lembranca': { de: 'Weißt du noch, das kleine Zeichen im Heft?', pt: 'Lembra daquele pequeno sinal no caderno?' },
    'dir-caderno-engano': { de: 'Das falsche Zeichen war fast noch lustiger!', pt: 'O sinal errado foi quase mais engraçado!' },
    'dir-caderno-recusa': { de: 'Das Heft läuft nicht weg.', pt: 'O caderno não vai fugir.' },
    'dir-caderno-pausa': { de: 'Ich habe die Seite markiert. Wir können später weitermachen.', pt: 'Marquei a página. Podemos continuar depois.' },
    'dir-caderno-mural': { de: 'Jetzt kann jeder ein kleines Zeichen dalassen.', pt: 'Agora qualquer pessoa pode deixar um pequeno sinal.' },
    'dir-caderno-coautoria': { de: 'Das ist unser Zeichen, das haben wir zusammen erfunden.', pt: 'Esse é o nosso sinal, nós o inventamos juntos.' },
  }])),
}
export default familia
