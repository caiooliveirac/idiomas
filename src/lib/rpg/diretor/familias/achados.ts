// Ajuda cotidiana: não é preciso correr atrás do objeto. O problema é decidir como devolver,
// respeitando a vontade de quem o perdeu e sem expor seus pertences à cidade inteira.
import { buscarFatos } from '../../cultura'
import { buscarPadroes } from '../../biblioteca'
import type { Familia, Objeto } from '../types'
import type { PilotLine } from '../../pilotLines'
import { LUGARES } from '../../routines'
import { residente } from '../../residentes'

const PAUL = 'cidade-res-schaefer', SELIN = 'cidade-res-selin', MAURER = 'cidade-res-maurer'
const objetos = [
  { id: 'barco', nome: 'barquinho de madeira', pista: 'uma estrela azul na vela', de: 'das Holzboot', ac: 'das Holzboot', marca: 'ein blauer Stern', marcaPt: 'uma estrela azul' },
  { id: 'luva', nome: 'luva de lã', pista: 'um botão vermelho', de: 'der Handschuh', ac: 'den Handschuh', marca: 'ein roter Knopf', marcaPt: 'um botão vermelho' },
  { id: 'caderno', nome: 'caderno de desenhos', pista: 'uma flor desenhada na capa', de: 'das Heft', ac: 'das Heft', marca: 'eine gemalte Blume', marcaPt: 'uma flor desenhada' },
  { id: 'sacola', nome: 'sacola de pano', pista: 'um pequeno gato bordado', de: 'die Tasche', ac: 'die Tasche', marca: 'eine gestickte Katze', marcaPt: 'um gato bordado' },
] satisfies (Objeto & { de: string; ac: string; marca: string; marcaPt: string })[]
const loc = (id: string) => ({ id, nome: LUGARES[id].nome })
const npcs = Object.fromEntries([PAUL, SELIN, MAURER].map(id => { const r = residente(id)!; return [id, { nome: r.nome, papel: r.papel, lingua: 'de' }] }))

const familia: Familia = {
  id: 'dir-achados', versao: 1, lingua: 'de', regiao: 'de-altstadt',
  natureza: 'ajuda', tom: 'cotidiano', modalidade: 'observacao', intensidade: 1, duracao: 'curta', minutos: 3,
  origem: { padroes: [], fatos: [] }, // cena original; t2/t3 fornecem os ids recuperáveis
  slots: {
    incidentes: [
      { id: 'perdido', nome: 'Perdido e achado', necessidade: 'Descobrir quem deixou o objeto para trás.' },
      { id: 'disputa', nome: 'De quem é?', necessidade: 'Duas pessoas disseram que o mesmo objeto era delas; evitar uma entrega errada.', tom: 'dilema', modalidade: 'conversa', intensidade: 2 },
    ],
    pessoas: [
      { id: PAUL, nome: 'Paul Schäfer', motivacao: 'Quer devolver o achado sem interromper a limpeza do canal.' },
      { id: SELIN, nome: 'Selin', motivacao: 'Quer liberar o balcão do café sem que o objeto vá parar nas mãos erradas.' },
      { id: MAURER, nome: 'Frau Maurer', motivacao: 'Quer devolver o achado antes de recolher a banca.' },
    ],
    lugares: [loc('gerberau'), loc('cafe'), loc('muensterplatz')],
    objetos,
  },
  npcs,
  items: [{ id: 'dir-cartao-achados', kind: 'lembranca', nome: 'Karte vom Fundtisch', glosa: 'cartão do balcão de achados', origem: 'gerberau', usos: [], raridade: 'comum', unico: true }],
  compor(s, ctx, gancho) {
    const { pessoa: p, lugar: l, incidente: inc } = s
    const o = objetos.find(x => x.id === s.objeto.id)!
    if (({ [PAUL]: 'gerberau', [SELIN]: 'cafe', [MAURER]: 'muensterplatz' })[p.id] !== l.id) return null
    if (o.id === 'barco' && p.id !== PAUL) return null
    if (gancho?.objeto && gancho.objeto !== o.id) return null
    const lugar = l.nome
    const memoriaChave = `dir-achados:${p.id}:ultima`
    const anterior = ctx.fatos[memoriaChave]?.valor
    const recado = gancho
      ? anterior === 'aviso-no-balcao' ? 'O aviso discreto da última vez atraiu alguém que trouxe uma descrição. ' : 'O mesmo achado ficou guardado; chegou um recado novo. '
      : anterior === 'aviso-no-balcao' ? 'O balcão já usa a regra de não expor a pista. ' : ''
    const momento = l.id === 'muensterplatz' && ctx.eventos.includes('aberto:muenstermarkt') ? 'Entre as bancas abertas do Münstermarkt, '
      : l.id === 'gerberau' && ctx.hora < 15 ? 'Na ronda do canal, ' : ''
    // Paul pode relacionar um achado no canal à cidade real sem confundi-lo
    // com o barco de Mia: o achado é de outra pessoa, com estrela azul.
    const fonte = l.id === 'gerberau' && o.id === 'barco' ? buscarFatos({ lingua: ctx.lingua, cidade: ctx.regiao, data: ctx.dia, anoDaCena: Number(ctx.dia.slice(0, 4)), tema: 'água', n: 56, seed: ctx.dia }).find(f => f.id === 'fato-fr-baechle-dreisam') : undefined
    const resumo = `${recado}${momento}${p.nome} guardou um achado: ${o.nome}. ${inc.necessidade} ${p.motivacao}${fonte ? ' Fato documentado: ' + fonte.texto : ''}`
    const objetoChave = `dir-achados:${p.id}:${o.id}:${ctx.dia}`
    const fatos = (valor: string) => [{ chave: objetoChave, valor }, { chave: memoriaChave, valor }]
    const volta = { familia: 'dir-achados', esperaDias: 2, pessoa: p.id, lugar: l.id, objeto: o.id, incidente: inc.id, texto: `${p.nome} vai preparar um aviso de achados; talvez precise de você para conferi-lo.` }
    const ler: PilotLine = {
      id: 'pista', lingua: 'de', modalidade: 'ler',
      nivel: {
        A0: { fala: `Gesucht: ${o.de}. Merkmal: ${o.marca}.`, glosa: `Procura-se: ${o.nome}. Característica: ${o.marcaPt}.`,
          ensina: ['de.A1.falta'], pergunta: 'Que detalhe a pessoa menciona no recado?',
          opcoes: [o.marcaPt, 'Uma fita amarela', 'Um número escrito a lápis'], certa: 0,
          porque: ['É a característica escrita depois de „Merkmal“.', 'Não há fita no recado.', 'Não há número no recado.'] },
        B1: { fala: `Ich suche ${o.ac}. Das Fundstück erkennt man an diesem Merkmal: ${o.marca}. Bitte nicht wegwerfen!`, glosa: `Procuro ${o.nome}. Pode ser reconhecido por ${o.marcaPt}. Por favor, não joguem fora!`,
          ensina: ['de.A1.falta', 'de.A2.recado'], pergunta: 'Como confirmar que o objeto é o procurado?',
          opcoes: [`Conferir se tem ${o.marcaPt}`, 'Verificar se há uma fita amarela', 'Perguntar pelo preço'], certa: 0,
          porque: ['„diesem Merkmal“ (esta característica) indica pelo que reconhecer o objeto.', 'Não há menção a fita.', 'A pessoa não está comprando nada.'] },
      },
    }
    const propor: PilotLine = {
      id: 'aviso', npc: p.id, lingua: 'de', modalidade: 'falar',
      nivel: {
        A0: { fala: 'Was machen wir jetzt?', glosa: 'O que fazemos agora?', ensina: ['de.A0.saudar'], pergunta: 'Como propor que o dono descreva o achado?',
          opcoes: ['Bitte, fragen Sie: Wie sieht es aus?', 'Ich nehme es. Danke!', 'Bitte, werfen Sie es weg.'], opcoesGlosa: ['Por favor, pergunte: como ele é?', 'Eu vou levar. Obrigado!', 'Por favor, jogue fora.'], certa: 0,
          porque: ['Você pede uma descrição, não entrega o objeto a qualquer pessoa.', 'Levar não ajuda a encontrar o dono.', 'Descartar não devolve o objeto.'] },
        B1: { fala: 'Sollen wir ein Foto ans schwarze Brett hängen?', glosa: 'Devemos pendurar uma foto no mural?', ensina: ['de.A2.propor'], pergunta: 'Como preservar a pista para que só o dono possa confirmar?',
          opcoes: ['Würden Sie lieber einen Zettel ohne Foto aufhängen? Der Besitzer soll das Fundstück beschreiben.', 'Hängen Sie ein Foto mit allen Einzelheiten auf!', 'Wir brauchen keinen Besitzer, ich nehme es mit.'],
          opcoesGlosa: ['Preferiria pendurar um recado sem foto? O dono deve descrever o achado.', 'Pendure uma foto com todos os detalhes!', 'Não precisamos de dono, eu levo.'], certa: 0,
          porque: ['A proposta protege a pista e permite conferir a descrição.', 'A foto revelaria a pista a todos.', 'O objeto não é seu.'] },
      },
    }
    const dono = inc.id === 'disputa' ? 'a pessoa que descreveu a marca corretamente' : 'quem escreveu o recado'
    return {
      origem: { padroes: buscarPadroes({ natureza: 'cotidiano', tags: ['objeto', 'privacidade', 'falha-produtiva'], n: 2,
        seed: [ctx.geracao?.semente, p.id, o.id, inc.id].join(':') }).map(x => x.id), fatos: fonte ? [fonte.id] : [] },
      titulo: o.id === 'barco' ? 'O barco da estrela azul' : `${inc.nome}: ${o.nome}`,
      resumo, objetivos: ['Confirmar a identidade do dono sem divulgar a pista.', 'Ou deixar um aviso que permita a devolução segura.'],
      alternativas: ['devolvido', 'mural'],
      inicio: 'achado', falas: [ler, propor],
      nos: [
        { id: 'achado', regiao: familia.regiao, lugar, objetivo: resumo,
          ajuda: ['Não basta alguém dizer que o objeto é seu.', `Há um recado sobre ${o.nome}.`, `A marca é ${o.pista}.`, '„Merkmal“ = característica; „gesucht“ = procurado.', 'Leia o recado e compare a marca, ou proponha um aviso sem foto.'],
          saidas: [
            { id: 'pista', acao: 'ler', texto: 'Ler o recado e comparar a marca', para: 'confirmar', desafio: { lingua: 'de', modalidade: 'ler', alvo: 'identificar uma característica' } },
            { id: 'aviso', acao: 'perguntar', texto: 'Propor um aviso que não revele a pista', para: 'mural', desafio: { lingua: 'de', modalidade: 'falar', alvo: 'propor uma solução cortês' } },
            { id: 'incerto', acao: 'anotar', texto: 'Não tenho certeza; deixar o achado sob guarda', para: 'duvida' },
          ] },
        { id: 'confirmar', regiao: familia.regiao, lugar, checkpoint: true,
          objetivo: `O recado indica ${o.pista}. A marca confere. O que fazer?`,
          ajuda: ['A pista confere.', 'A pessoa que descreveu a marca pode receber o objeto.', 'Preserve os detalhes da marca.', '„Danke“ = obrigado.', 'Encaminhe o objeto ao dono por meio de quem o guardou.'],
          saidas: [
            { id: 'devolver', acao: 'entregar', texto: 'Confirmar a descrição e encaminhar a devolução', para: 'devolvido', treina: [] },
            { id: 'guardar', acao: 'anotar', texto: 'Ainda há dúvida: combinar uma nova conferência', para: 'duvida' },
          ] },
        { id: 'devolvido', regiao: familia.regiao, lugar, objetivo: 'O achado encontrou seu dono.', saidas: [] },
        { id: 'mural', regiao: familia.regiao, lugar, objetivo: 'Um aviso discreto ficou no balcão.', saidas: [] },
        { id: 'duvida', regiao: familia.regiao, lugar, objetivo: 'A identificação fica para outra visita.', saidas: [] },
      ],
      desfechos: {
        devolvido: { estado: 'concluida', texto: `${p.nome} devolveu ${o.nome} ${dono.startsWith('a ') ? 'à ' + dono.slice(2) : 'a ' + dono}. A pessoa agradeceu sem nem precisar revelar seu nome. ${o.id === 'barco' ? 'Já planeja pôr a pequena vela de volta na água.' : 'O balcão ficou livre de novo.'}`,
          fatos: fatos('com-dono'), memorias: [{ npc: p.id, fato: 'dir-achados-devolvido' }],
          recompensa: { itens: { euro: 2 }, skills: ['investigacao'], conhecimentos: ['identificar-achado'] } },
        mural: { estado: 'concluida', texto: `${p.nome} deixou o aviso sem a imagem de ${o.nome}. O dono terá de descrever a marca; sua ideia virou a regra do balcão.`,
          fatos: fatos('aviso-no-balcao'), memorias: [{ npc: p.id, fato: 'dir-achados-aviso' }],
          recompensa: { itens: { euro: 1, 'dir-cartao-achados': 1 }, acessos: ['balcao-achados'] }, gancho: gancho ? undefined : volta },
        duvida: { estado: 'falhou', texto: `Não houve identificação segura. ${p.nome} guardou ${o.nome}. ${gancho ? 'O balcão confia no seu cuidado: pode deixar um recado lá sem expor nomes.' : 'Vai deixar um aviso no balcão. Você pode ajudar de outro modo.'}`,
          fatos: [...fatos('sob-guarda'), ...(gancho ? [{ chave: 'acesso:balcao-achados', valor: true }] : [])], memorias: [{ npc: p.id, fato: 'dir-achados-duvida' }], gancho: gancho ? undefined : volta },
      },
      recusa: { texto: `${p.nome} agradeceu por você avisar. O achado fica sob sua guarda; outra pessoa pode ajudar.`, fatos: fatos('sob-guarda'), memorias: [{ npc: p.id, fato: 'dir-achados-recusa' }] },
      abandono: { texto: `${p.nome} guarda ${o.nome} até nova conferência; você pode voltar sem custo.`, fatos: fatos('conferencia-pausada'), memorias: [{ npc: p.id, fato: 'dir-achados-pausa' }] },
      expiracao: { texto: `Enquanto você passeava por outros lugares, ${p.nome} colocou ${o.nome} no balcão de achados. Nada mudou na sua bolsa.`, fatos: fatos('no-balcao') },
    }
  },
  memoria: Object.fromEntries([PAUL, SELIN, MAURER].map(id => [id, {
    'dir-achados-devolvido': { de: 'Das Fundstück ist wieder beim Besitzer. Danke für Ihre Hilfe!', pt: 'O achado voltou ao dono. Obrigado pela ajuda!' },
    'dir-achados-duvida': { de: 'Gut, dass Sie nicht geraten haben. Wir fragen noch einmal nach.', pt: 'Ainda bem que não chutou a resposta. Vamos perguntar de novo.' },
    'dir-achados-recusa': { de: 'Keine Sorge, wir kümmern uns um das Fundstück.', pt: 'Não se preocupe, nós cuidamos do achado.' },
    'dir-achados-pausa': { de: 'Das Fundstück liegt noch sicher hier.', pt: 'O achado ainda está guardado aqui.' },
    'dir-achados-aviso': { de: 'Auf unserem Zettel steht jetzt nur das Nötigste. Gute Idee!', pt: 'No nosso recado agora só está o necessário. Boa ideia!' },
  }])),
}
export default familia
