// Homenagem: os pequenos ofícios e as interações com coisas que contam a história de quem as usa.
// Nenhuma receita de crafting ou job copiada: avaliar, reordenar, consertar e preservar o desgaste.
import type { Familia } from '../types'
import { acao, desafio, desfecho, fala, falaCena, loc, memoria, no, origemDa, regiao, retrato, variante } from './cotidiano-barquinho'

const SOMMER = 'frau-sommer', BRANDT = 'herr-brandt', NICO = 'nico-brugger'
const pessoas = [
  { id: SOMMER, nome: 'Frau Sommer', motivacao: 'Resolve o que ninguém vê por dentro dos mecanismos, mas se incomoda com qualquer imperfeição externa.' },
  { id: BRANDT, nome: 'Herr Brandt', motivacao: 'Quer vender coisas bonitas. Acaba contando a história da mancha até ficar com pena de vender a peça.' },
  { id: NICO, nome: 'Nico Brugger', motivacao: 'Não quer perder tempo consertando; também se recusa a descartar uma peça que ainda serve para alguma coisa.' },
]
const pecas = [
  { id: 'fecho', nome: 'o fecho de uma bolsinha', pista: 'o botão está certo; a azelha de pano é que foi costurada pelo avesso', curta: 'Erst die Schlaufe drehen, dann schließen.', longa: 'Bevor Sie den Knopf austauschen, drehen Sie bitte die Stoffschlaufe um und prüfen Sie den Verschluss.',
    curtaPt: 'Primeiro vire a azelha, depois feche.', longaPt: 'Antes de trocar o botão, vire a azelha de pano e confira o fecho.', correta: 'Virar a azelha antes de fechar', invertida: 'Trocar o botão primeiro', outra: 'Cortar fora a azelha',
    nova: 'prendedor de bilhetes para o próximo mural', de: 'die Schlaufe' },
  { id: 'moldura', nome: 'a moldura de um cartão antigo', pista: 'uma marca em forma de meia-lua coincide com a dobra do suporte, não com a borda da imagem', curta: 'Erst die Stütze drehen, dann prüfen.', longa: 'Drehen Sie die Stütze so, dass die Kerbe nach unten zeigt. Prüfen Sie danach, ob die Karte fest sitzt.',
    curtaPt: 'Primeiro vire o suporte, depois confira.', longaPt: 'Vire o suporte de modo que o entalhe aponte para baixo. Depois confira se o cartão está firme.', correta: 'Virar o suporte e conferir o encaixe', invertida: 'Forçar o cartão antes de virar o suporte', outra: 'Cortar o cartão para caber',
    nova: 'suporte de recados em vez de suporte de uma imagem', de: 'die Stütze' },
  { id: 'placa', nome: 'a plaquinha removível de uma caixa', pista: 'a linha escura atravessa o papel de baixo, não a caixa; a tinta marca a posição antiga', curta: 'Erst das Papier lösen, dann wenden.', longa: 'Nehmen Sie das lose Papier ab, wenden Sie es und vergleichen Sie die alte Linie mit der Kante.',
    curtaPt: 'Primeiro solte o papel, depois vire.', longaPt: 'Solte o papel solto, vire-o e compare a linha antiga com a borda.', correta: 'Soltar e virar o papel antes de comparar', invertida: 'Pintar primeiro a borda da caixa', outra: 'Cortar a caixa para seguir a linha',
    nova: 'sinal de orientação para quem passa pelo balcão', de: 'das Papier' },
]
const familia: Familia = {
  id: 'dir-oficina', versao: 1, lingua: 'de', regiao, natureza: 'ajuda', tom: 'ciencia', modalidade: 'observacao', intensidade: 1, minutos: 4,
  duracao: 'curta', cooldownDias: 2, ofertaDias: 2, requer: { horas: { de: 8, ate: 20 } }, origem: { padroes: [], fatos: [] },
  items: [{ id: 'dir-chave-de-pano', nome: 'Stoffrest mit Naht', glosa: 'retalho com costura de demonstração', kind: 'lembranca', origem: 'werkstatt', usos: [], raridade: 'comum', unico: true }],
  slots: {
    incidentes: [
      { id: 'ajuste', nome: 'Uma peça quase perfeita', necessidade: 'A peça parece defeituosa, mas só funciona se a sua orientação for respeitada.', tom: 'ciencia' },
      { id: 'memoria', nome: 'A imperfeição que faz falta', necessidade: 'A pessoa quer limpar a marca do uso. Outra pessoa sugeriu que ali esteja justamente a pista do encaixe.', tom: 'nostalgia', modalidade: 'conversa' },
    ],
    pessoas, lugares: [loc('werkstatt'), loc('antiquariat'), loc('cafe'), loc('dreisam')], objetos: pecas.map(({ id, nome, pista }) => ({ id, nome, pista })),
  },
  compor(s, c, g) {
    const p = s.pessoa, o = pecas.find(x => x.id === s.objeto.id)!, lugar = s.lugar.nome
    if (!({ [SOMMER]: ['werkstatt'], [BRANDT]: ['antiquariat'], [NICO]: ['dreisam', 'cafe'] })[p.id]?.includes(s.lugar.id) || c.hora < 8 || c.hora >= 20) return null
    if (g && g.prontoEm > c.dia) return null
    const key = 'dir-oficina:' + o.id, anterior = c.fatos[key]?.valor
    const resumo = `${retrato(p)} ${g ? g.texto + ' ' : ''}${anterior === 'modelo' ? 'O primeiro modelo de vocês já serviu de exemplo a outra pessoa. ' : ''}${s.incidente.necessidade} Tem diante de si ${o.nome}. ${falaCena(c, ['Das passt fast!', 'Quase encaixa!'], ['Wenn es nur fast passt, hilft es selten, noch fester zu drücken.', 'Quando só quase encaixa, raramente adianta apertar com mais força.'])} Trata-se de uma amostra solta, sem mecanismo elétrico nem responsabilidade pela segurança de ninguém.`
    const origem = origemDa(this, s, c, { modalidade: ['observacao', 'conversa', 'producao'], tags: s.incidente.id === 'ajuste' ? ['ambiente', 'pista', 'oficio'] : ['colaboracao', 'objeto', 'memoria'] })
    const instrucoes = fala('sequencia', 'ler', 'instrução escrita em um retalho de papel para a peça de demonstração',
      variante(o.curta, o.curtaPt, ['de.A1.instrucoes'], 'Qual ordem o recado pede?', [o.correta, o.invertida, o.outra], ['„erst“ indica o primeiro passo; „dann“, o seguinte.', 'A sequência escrita começa antes desse passo.', 'Não pede cortar a peça.']),
      variante(o.longa, o.longaPt, ['de.A1.instrucoes', 'de.A2.conselhos'], 'Que instrução preserva a peça?', [o.correta, o.invertida, o.outra], ['É a ordem indicada pelo texto.', 'Forçar a troca antes de observar contraria a orientação.', 'O texto pede comparação, não corte.']))
    const propor = fala('outra-funcao', 'falar', 'a pessoa tem pena de jogar fora uma coisa que não funciona como antes',
      variante('Weg damit?', 'Jogamos fora?', ['de.A1.pedir'], 'Como pedir para reaproveitar sem tomar posse da peça?',
        ['Darf ich daraus etwas Neues machen?', 'Das ist jetzt mein Eigentum.', 'Ja, bitte wegwerfen.'], ['Pede autorização antes de transformar.', 'A peça pertence ao morador.', 'Não procura reaproveitar.'],
        ['Posso fazer algo novo com isso?', 'Agora é minha propriedade.', 'Sim, jogue fora, por favor.']),
      variante('Ich kann das Stück nicht mehr so benutzen wie früher. Aber wegwerfen möchte ich es auch nicht.', 'Já não consigo usar a peça como antes. Mas também não queria jogá-la fora.', ['de.A2.propor', 'de.A1.antigamente'], 'Como propor outro uso respeitando o dono?',
        ['Würden Sie es lieber als Muster behalten, damit wir anderen zeigen können, was nicht passt?', 'Ich nehme es mit, ohne Sie weiter zu fragen.', 'Wir müssen es unbedingt wieder wie früher benutzen.'],
        ['Um modelo preserva a lição com a autorização da pessoa.', 'É preciso consentimento.', 'A função antiga não é a única possível.'], ['Preferiria guardar como modelo, para mostrar a outros o que não encaixa?', 'Vou levar sem fazer mais perguntas.', 'Temos que usar exatamente como antes.']), p.id)
    return { origem,
      titulo: s.incidente.id === 'memoria' ? 'Não apague esta marca' : 'Quase encaixa não encaixa', resumo,
      objetivos: ['Observar a orientação da peça e testar uma montagem reversível.', 'Ou propor outro uso que mantenha a marca.'],
      inicio: 'amostra', alternativas: ['ajustado', 'modelo'], falas: [instrucoes, propor],
      nos: [
        no('amostra', lugar, resumo, [acao('olhar', 'examinar', 'Virar a peça e comparar as marcas', 'marca'),
          desafio(propor, 'Propor um novo uso para a peça', 'modelo', 'propor reaproveitamento'),
          acao('polir', 'trabalhar', 'Testar um acabamento numa sobra antes de marcar o encaixe', 'enganou')]),
        no('marca', lugar, `Você percebeu que ${o.pista}. O morador deixa uma instrução em alemão ao lado da amostra.`,
          [desafio(instrucoes, 'Seguir a instrução de montagem reversível', 'ajustado', 'seguir instruções'),
            acao('mostrar', 'anotar', `Usar como ${o.nova}, deixando a marca à vista`, 'modelo'),
            acao('olhar-so-frente', 'examinar', 'Conferir só a face bonita e ignorar a marca', 'enganou')],
          ['Não há obrigação de substituir a peça.', 'Observe o verso.', o.pista, o.curtaPt, o.correta]),
        desfecho('ajustado', lugar, 'Encaixe confirmado sem forçar.'), desfecho('modelo', lugar, 'A peça ganhou outro uso.'), desfecho('enganou', lugar, 'O modelo foi desmontado sem estrago.'),
      ],
      desfechos: {
        ajustado: { estado: 'concluida', texto: `Era a orientação da peça que importava! ${p.nome} se dá por vencido e prepara outra amostra com uma marca para orientar alguém. Você recebe €2 pelo tempo e aprende a comparar o rastro com o sentido de uso.`,
          recompensa: { itens: { euro: 2 }, skills: ['fabricacao'], conhecimentos: ['marcas-de-encaixe'] }, fatos: [{ chave: key, valor: 'ajustado' }], memorias: memoria(p.id, 'dir-oficina-ajustado') },
        modelo: { estado: 'concluida', texto: `${p.nome} deixa a peça visível como ${o.nova}. O primeiro retalho de demonstração fica com você. A partir de agora, visitantes podem olhar as sobras autorizadas em vez de pedir peças novas.`,
          recompensa: { itens: { 'dir-chave-de-pano': 1 }, acessos: ['mesa-de-restos-sommer'], skills: ['avaliacao'] }, fatos: [{ chave: key, valor: 'modelo' }], memorias: memoria(p.id, 'dir-oficina-modelo') },
        enganou: { estado: 'falhou', texto: 'As marcas não coincidiram. O morador não deixa forçar: separa a amostra e desenha as duas orientações para os próximos visitantes. A dificuldade inspira um convite para compartilhar pequenos modelos de ensino.', fatos: [{ chave: key, valor: 'rascunho' }], memorias: memoria(p.id, 'dir-oficina-enganou'),
          gancho: { familia: 'dir-mural', incidente: 'convite', objeto: 'amostras', esperaDias: 2, texto: 'O desenho das duas orientações inspirou um convite para uma mesa de amostras.' } },
      },
      recusa: { texto: 'A peça fica como está, sem pressa de torná-la perfeita. O morador agradece mesmo assim.', memorias: memoria(p.id, 'dir-oficina-recusa') },
      abandono: { texto: 'A amostra fica solta sobre a bancada. Voltar depois não exige comprar material.' },
      expiracao: { texto: 'O morador encontrou outra orientação após virar a peça. Não houve cobrança nem perda.', fatos: [{ chave: key, valor: 'ajustado' }] },
    }
  },
  memoria: Object.fromEntries(pessoas.map(p => [p.id, {
    'dir-oficina-ajustado': { de: 'Manchmal muss man nur die Rückseite ansehen.', pt: 'Às vezes basta olhar o verso.' },
    'dir-oficina-modelo': { de: 'Unser Muster hilft jetzt auch anderen.', pt: 'Nosso modelo agora ajuda outras pessoas.' },
    'dir-oficina-enganou': { de: 'Ohne Gewalt geht es besser.', pt: 'Sem forçar funciona melhor.' },
    'dir-oficina-recusa': { de: 'Das Stück kann warten.', pt: 'A peça pode esperar.' },
  }])),
}
export default familia
