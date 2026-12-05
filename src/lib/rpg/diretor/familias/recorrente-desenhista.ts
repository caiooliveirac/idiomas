// Homenagem: o estranho com uma obra própria que cresce entre episódios, não uma lista de tarefas.
// Iris e seu álbum de trajetórias da chuva são ficção; sem reconstituição de personagem, foto,
// enredo ou coleção de outro RPG. As gárgulas reais são tratadas somente pelo fato curado.
import type { Familia } from '../types'
import { paradeiro, type Rotina } from '../../routines'
import { diasEntre } from '../contexto'
import { acao, desafio, desfecho, fala, falaCena, loc, memoria, momento, no, origemDa, procurarFatos, regiao, retrato, variante } from './cotidiano-barquinho'

const IRIS = 'dir-iris-bender', CHAVE = 'dir-desenhista:iris'
export const ROTINA_IRIS: Rotina = {
  npc: IRIS, folga: { lugar: 'cafe', faz: 'legendando esboços com um lápis sempre mal apontado' },
  blocos: [
    { dias: [0, 1, 3, 5], de: '08:00', ate: '14:30', lugar: 'muensterplatz', faz: 'observando a direção das gárgulas do Münster do chão' },
    { dias: [2, 4, 6], de: '08:00', ate: '14:30', lugar: 'cafe', faz: 'passando esboços para o caderno e conferindo o que esqueceu' },
    { dias: [0, 1, 2, 3, 4, 5, 6], de: '14:30', ate: '18:30', lugar: 'stadtgarten', faz: 'desenhando a partir de anotações, na ponta do banco' },
  ],
}
const objetos = [
  { id: 'agua', nome: 'um desenho de saída de água', pista: 'a seta que parte da boca aponta para longe da parede', de: 'das Wasser', curta: 'Das Wasser fließt von der Wand weg.', longa: 'Die Linie soll zeigen, wie das Wasser von der Mauer weggeleitet wird, nicht wie ein Tier aussieht.',
    pt: 'A água corre para longe da parede.', ptLonga: 'A linha deve mostrar como a água é conduzida para longe da parede, não como um animal se parece.',
    legenda: 'Wasser weg von der Wand – Skizze von Iris.', legendaPt: 'Água para longe da parede – esboço de Iris.', detalhe: 'A direção da água', errado: 'A altura da torre', outro: 'A espécie do animal' },
  { id: 'ornamento', nome: 'um desenho de duas silhuetas', pista: 'uma das silhuetas mostra só decoração, sem boca que conduza água', de: 'zwei Figuren', curta: 'Nur diese Figur leitet Wasser ab.', longa: 'Nicht jede Figur ist ein Wasserspeier; nur bei der linken zeigt meine Skizze eine Öffnung, durch die Wasser abfließen kann.',
    pt: 'Só esta figura conduz água para fora.', ptLonga: 'Nem toda figura é uma gárgula; só na da esquerda meu esboço mostra uma abertura por onde a água pode escoar.',
    legenda: 'Zwei Figuren, zwei Aufgaben. Welche leitet Wasser ab?', legendaPt: 'Duas figuras, duas funções. Qual conduz água para fora?', detalhe: 'A diferença de função, não apenas de aparência', errado: 'A data em que as duas foram instaladas', outro: 'Qual animal é mais antigo' },
  { id: 'borda', nome: 'um desenho da borda de um telhado', pista: 'a linha de água contorna a parede em vez de descer pela fachada', de: 'die Dachkante', curta: 'Nicht an der Wand hinunter. Weg von der Wand!', longa: 'Der Pfeil zeigt nicht auf die Wand, sondern von ihr weg. So bleibt der Unterschied zwischen Schmuck und Wasserführung sichtbar.',
    pt: 'Não descer pela parede. Para longe dela!', ptLonga: 'A seta não aponta para a parede, mas para longe dela. Assim a diferença entre adorno e condução de água fica visível.',
    legenda: 'Nicht die schönste Linie, sondern der Weg des Wassers.', legendaPt: 'Não a linha mais bonita, mas o caminho da água.', detalhe: 'A seta que aponta para fora da parede', errado: 'A seta que aponta para baixo pela parede', outro: 'A cor mais escura' },
]
const familia: Familia = {
  id: 'dir-desenhista', versao: 1, lingua: 'de', regiao, natureza: 'encontro', tom: 'cultura', modalidade: 'observacao', intensidade: 1,
  duracao: 'capitulos', minutos: 5, cooldownDias: 1, ofertaDias: 2, origem: { padroes: [], fatos: [] },
  npcs: { [IRIS]: { nome: 'Iris Bender', lingua: 'de', papel: 'desenhista técnica em férias; faz um álbum de percursos da chuva, um desenho por dia de visita' } },
  items: [{ id: 'dir-iris-copia', kind: 'lembranca', nome: 'Regenweg, kleine Kopie', glosa: 'cópia de um estudo dos caminhos da chuva, assinada por Iris', origem: IRIS, usos: [], raridade: 'incomum', unico: true }],
  slots: {
    incidentes: [
      { id: 'contorno', nome: 'Uma desenhista sem borracha', necessidade: 'Iris quer fazer o próximo desenho de seu álbum, mas seus olhos estão cansados de confundir linhas.', tom: 'cultura', requer: { horas: { de: 7, ate: 22 } } },
      { id: 'paginas', nome: 'O álbum que continuou crescendo', necessidade: 'Há páginas novas; é preciso decidir como compartilhá-las sem chamar um desenho de fato histórico.', tom: 'afeto', modalidade: 'producao' },
    ],
    pessoas: [{ id: IRIS, nome: 'Iris Bender', motivacao: 'Se impôs a regra de nunca apagar um traço. No entanto, desenha uma seta em cada erro para ninguém pensar que foi distração.' }],
    lugares: [loc('muensterplatz'), loc('cafe'), loc('stadtgarten')], objetos: objetos.map(({ id, nome, pista }) => ({ id, nome, pista })),
  },
  compor(s, c, g) {
    const p = s.pessoa, o = objetos.find(x => x.id === s.objeto.id)!, lugar = s.lugar.nome
    const segundo = s.incidente.id === 'paginas', ant = c.fatos[CHAVE]?.valor
    const anteriorLugar = c.fatos[CHAVE + ':lugar']?.valor, anteriorObjeto = c.fatos[CHAVE + ':objeto']?.valor
    if (segundo) {
      if (!g || g.incidente !== 'paginas' || g.prontoEm > c.dia || !ant || ant === 'fim' || anteriorLugar === s.lugar.id || anteriorObjeto === o.id) return null
    } else {
      if (g || ant) return null
      if (paradeiro(ROTINA_IRIS, momento(c)).lugar.id !== s.lugar.id) return null
    }
    const fatos = procurarFatos(c, ['fato-fr-muenster-gargulas'], 'catedral')
    if (!fatos.length) return null
    const origem = origemDa(this, s, c, segundo ? { modalidade: ['producao', 'observacao', 'conversa'], tags: ['colecao', 'memoria', 'reencontro'] } :
      { modalidade: ['observacao', 'investigacao', 'conversa'], tags: ['lugar', 'colecao', 'ambiente', 'reencontro'] }, fatos)
    const gancho = { familia: this.id, pessoa: IRIS, incidente: 'paginas', esperaDias: 1, texto: 'Iris levará o álbum ampliado a outra parte da cidade. Continua desenhando por conta própria.' }
    const marcar = (valor: string) => [{ chave: CHAVE, valor }, { chave: CHAVE + ':lugar', valor: s.lugar.id }, { chave: CHAVE + ':objeto', valor: o.id }, { chave: CHAVE + ':inicio', valor: c.dia }]
    const mem = (valor: string) => memoria(IRIS, 'dir-desenhista-' + valor)
    const lugarDesenho = s.lugar.id === 'muensterplatz' ? 'Da praça, Iris compara a própria folha com o alto do Münster, sempre do chão.' :
      'Ela trabalha numa reprodução de seus próprios esboços do Münster, trazida na pasta; não afirma que uma gárgula esteja fisicamente aqui.'
    const entender = fala('entender-traco', 'ouvir', 'fala concentrada, aponta a linha do próprio esboço',
      variante(o.curta, o.pt, ['de.A1.onde', 'de.A0.direcoes'], 'O que a linha do desenho deve mostrar?', [o.detalhe, o.errado, o.outro], ['É a função que Iris indica ao falar da água e da parede.', 'Não é uma medida de idade, tamanho ou outro dado sobre o edifício.', 'Isso não é o sentido da fala.']),
      variante(o.longa, o.ptLonga, ['de.A2.explicar', 'de.A1.onde'], 'Qual distinção Iris tenta preservar?', [o.detalhe, o.errado, o.outro], ['A linha está associada à água e sua direção.', 'Essa informação não foi indicada no desenho.', 'A função hidráulica não se deduz pelo enfeite.']), IRIS)
    if (!segundo) {
      const resumo = `${retrato(p)} ${lugarDesenho} Abre ${o.nome}. O plano pessoal é fazer um desenho por visita, mesmo quando ninguém passa. Fato documentado: ${fatos[0].texto} O álbum e os desenhos descritos são ficcionais. ${falaCena(c, ['Nicht nur schön. Wohin fließt das Wasser?', 'Não só bonito. Para onde corre a água?'], ['Ich suche nicht die schönste Figur, sondern eine Linie, der das Wasser folgen könnte.', 'Não procuro a figura mais bonita, mas uma linha que a água poderia seguir.'])}`
      return { origem,
        titulo: 'O caminho que a chuva desenha', resumo, objetivos: ['Observar o sentido de escoamento no esboço.', 'Ou ouvir Iris sobre o desenho e escolher uma legenda de função, não de aparência.'],
        inicio: 'esboco', alternativas: ['observado', 'legendado'], falas: [entender],
        nos: [
          no('esboco', lugar, resumo, [acao('examinar-rastro', 'examinar', 'Conferir no esboço a direção das linhas', 'linha'),
            desafio(entender, 'Ouvir a explicação de Iris sobre a linha', 'legenda', 'entender direção e função'),
            acao('inventar', 'anotar', 'Batizar a figura como gárgula pela aparência antes de conferir', 'confundiu')]),
          no('linha', lugar, `No esboço fictício de Iris, ${o.pista}. A folha tem a direção da água representada, não uma data ou legenda de arquivo.`,
            [acao('guardar-rastro', 'anotar', 'Anotar a direção da água', 'observado'), acao('so-bonito', 'anotar', 'Escolher a linha mais bonita, sem olhar o sentido', 'confundiu')]),
          no('legenda', lugar, `Iris deixou espaço para uma legenda pequena: „${o.legenda}“ (${o.legendaPt}).`, [
            acao('escrever-legenda', 'anotar', 'Escrever a legenda do esboço', 'legendado'), acao('inventar-data', 'anotar', 'Incluir uma data que o desenho não informa', 'confundiu')]),
          desfecho('observado', lugar, 'O olhar passa a seguir a água.'), desfecho('legendado', lugar, 'O desenho tem uma legenda honesta.'), desfecho('confundiu', lugar, 'A pergunta vai para o rodapé, não para o lixo.'),
        ],
        desfechos: {
          observado: { estado: 'concluida', texto: 'Iris não apagou a linha: fez outra seta, mais clara. Você aprendeu a seguir a direção da água; essa observação poderá explicar um recado que não parece um recado. Ela continua o álbum sem encomendar o próximo desenho a você.',
            recompensa: { conhecimentos: ['linha-da-agua'], skills: ['investigacao'] }, fatos: marcar('observado'), memorias: mem('observado'), gancho },
          legendado: { estado: 'concluida', texto: `Iris escreveu „${o.legenda}“ e desenhou um pequeno ponto de interrogação ao lado da figura. O álbum vai crescer com legendas que distinguem esboços e fatos verificados.`, recompensa: { conhecimentos: ['legenda-honesta'] }, fatos: marcar('legendado'), memorias: mem('legendado'), gancho },
          confundiu: { estado: 'falhou', texto: 'A legenda não correspondia ao detalhe observado. Iris deixa a pergunta, com uma seta apontando para o espaço em branco: na próxima visita vai trazer uma comparação em vez de exigir que se adivinhe.', fatos: marcar('confundiu'), memorias: mem('confundiu'), gancho },
        },
        recusa: { texto: 'Iris agradece: também veio passear sozinha. Continuará seu álbum no próprio ritmo.', fatos: marcar('recusa'), memorias: mem('recusa'), gancho },
        abandono: { texto: 'Iris deixa a anotação a lápis para vocês voltarem ao desenho quando fizer sentido.' },
        expiracao: { texto: 'Iris desenhou por conta própria. A capa tem outra mancha de grafite; o álbum não parou esperando ajuda.', fatos: marcar('cidade'), gancho },
      }
    }
    const inicio = c.fatos[CHAVE + ':inicio']?.valor
    const dias = typeof inicio === 'string' ? Math.max(1, diasEntre(inicio, c.dia)) : 1
    const novas = Math.min(12, dias)
    const antiga = objetos.find(x => x.id === anteriorObjeto)?.nome || 'o primeiro esboço'
    const volta = ant === 'recusa' ? falaCena(c, ['Du musst nicht helfen. Schau gern!', 'Você não precisa ajudar. Pode olhar!'], ['Letztes Mal wolltest du weitergehen. Das war in Ordnung. Mein Heft ist trotzdem voller geworden.', 'Da outra vez você quis seguir caminho. Tudo bem. Meu caderno ficou mais cheio de qualquer jeito.']) :
      ant === 'observado' ? falaCena(c, ['Dein Pfeil ist noch da.', 'Sua seta continua aqui.'], ['Dein Blick für die Richtung des Wassers hat die neue Seite verändert.', 'Seu olhar para a direção da água mudou a nova página.']) :
      ant === 'legendado' ? falaCena(c, ['Deine Bildunterschrift ist hier.', 'Sua legenda está aqui.'], ['Die neue Seite hat genauso Platz für eine ehrliche Bildunterschrift wie die alte.', 'A nova página tem espaço para uma legenda honesta, assim como a antiga.']) :
      ant === 'confundiu' ? falaCena(c, ['Zwei Figuren, nicht eine!', 'Duas figuras, não uma!'], ['Seit unserem Irrtum zeichne ich immer auch die Stellen, bei denen ich mir nicht sicher bin.', 'Desde nosso engano também desenho os lugares sobre os quais não tenho certeza.']) :
      falaCena(c, ['Das Heft ist voller geworden.', 'O caderno ficou mais cheio.'], ['Ich habe einfach weitergezeichnet. Jetzt kann ich zwei Blätter miteinander vergleichen.', 'Simplesmente continuei desenhando. Agora posso comparar duas folhas.'])
    const agenda = paradeiro(ROTINA_IRIS, momento(c))
    const encontro = agenda.lugar.id === s.lugar.id ? `Em ${lugar}, Iris` : `Iris combina com você outro ponto para folhear o álbum: ${lugar}. Lá, ela`
    const resumo = `${encontro} vira a pasta com cuidado: há ${novas === 1 ? 'um novo esboço feito' : novas + ' novos esboços feitos'} por ela desde a primeira visita, além de ${antiga}. Apresenta ${o.nome}. ${volta} A desenhista pensa em mostrar duas páginas numa pequena exposição de vizinhos (ficção), com a indicação de que não é um levantamento completo do Münster. Fato documentado: ${fatos[0].texto}`
    return { origem,
      titulo: 'As páginas que você não desenhou', resumo, objetivos: ['Organizar duas páginas por função e montar uma legenda para visitantes.', 'Ou ouvir Iris e escolher quais dúvidas devem continuar abertas.'],
      inicio: 'album', alternativas: ['exposto', 'duvidas'], falas: [entender],
      nos: [
        no('album', lugar, resumo, [acao('ordenar', 'examinar', 'Comparar a primeira página e a nova pela função da linha', 'comparacao'),
          desafio(entender, 'Ouvir Iris explicar o que ainda não sabe', 'duvidas', 'entender direção e contraste'),
          acao('completo', 'anotar', 'Anunciar que o álbum explica todas as figuras do Münster', 'ressalva')]),
        no('comparacao', lugar, `A página nova traz ${o.pista}; a antiga é ${antiga}. Iris prefere um par que deixe visível a diferença. Legenda proposta: „${o.legenda}“ (${o.legendaPt}).`,
          [acao('legendar', 'anotar', 'Legendar como «esboços da autora»', 'exposto'),
            acao('tirar-ressalva', 'anotar', 'Apagar a indicação de esboço para que pareça estudo completo', 'ressalva')]),
        desfecho('exposto', lugar, 'A mostra tem duas páginas, não uma tese inteira.'), desfecho('duvidas', lugar, 'As perguntas ficaram abertas para outros visitantes.'), desfecho('ressalva', lugar, 'Uma leitora pede que a apresentação seja mais honesta.'),
      ],
      desfechos: {
        exposto: { estado: 'concluida', texto: 'Iris colocou as páginas lado a lado e convidou os vizinhos a sugerir outras linhas. Deu-lhe uma pequena cópia assinada, não uma peça histórica. Quando passar pela cidade, o álbum continuará tendo páginas novas.', recompensa: { itens: { 'dir-iris-copia': 1 }, conhecimentos: ['legenda-honesta'], acessos: ['mostra-de-esbocos'] }, fatos: marcar('fim'), memorias: mem('exposto') },
        duvidas: { estado: 'concluida', texto: 'Iris deixou uma terceira folha com perguntas e distribuiu lápis. Aprendeu com você que um álbum não precisa prometer totalidade. Ensina o truque de seguir a linha da água; pode ser útil noutro lugar.', recompensa: { conhecimentos: ['linha-da-agua'], acessos: ['mostra-de-esbocos'] }, fatos: marcar('fim'), memorias: mem('duvidas') },
        ressalva: { estado: 'falhou', texto: 'Uma visitante apontou que o álbum não podia descrever todo o edifício. Iris retirou a placa exagerada, não os desenhos. Lena vai testar uma frase mais precisa no mural comunitário.', fatos: marcar('fim'), memorias: mem('confundiu'),
          gancho: { familia: 'dir-mural', incidente: 'convite', objeto: 'mostra', esperaDias: 2, texto: 'Iris quer um recado pequeno para convidar visitantes a deixar perguntas, sem anunciar um catálogo completo.' } },
      },
      recusa: { texto: 'Iris agradece o breve reencontro e escolhe sozinha as primeiras páginas. Não há lista de colaboradores obrigatórios.', fatos: marcar('fim'), memorias: mem('recusa') },
      abandono: { texto: 'O álbum ganha outras páginas enquanto a escolha da sua legenda fica em aberto.' },
      expiracao: { texto: 'Iris fez uma pequena mostra com os vizinhos. Continua desenhando, sem esperar por uma visita específica.', fatos: marcar('fim') },
    }
  },
  memoria: { [IRIS]: {
    'dir-desenhista-observado': { de: 'Du hast gesehen, wohin das Wasser fließt.', pt: 'Você viu para onde a água corre.' },
    'dir-desenhista-legendado': { de: 'Die Skizze hat jetzt eine ehrliche Beschriftung.', pt: 'O esboço agora tem uma legenda honesta.' },
    'dir-desenhista-confundiu': { de: 'Unsere Frage bleibt im Heft.', pt: 'Nossa pergunta fica no caderno.' },
    'dir-desenhista-recusa': { de: 'Du kannst jederzeit einfach schauen.', pt: 'Você pode simplesmente observar quando quiser.' },
    'dir-desenhista-exposto': { de: 'Die zwei Seiten hängen nebeneinander.', pt: 'As duas páginas estão penduradas lado a lado.' },
    'dir-desenhista-duvidas': { de: 'Das Fragezeichen hat auch einen Platz.', pt: 'O ponto de interrogação também tem lugar.' },
  } },
}
export default familia
