// Um anúncio de bairro, escrito e corrigido no estúdio; nenhum serviço externo.
import type { ItemDef } from '../../../items'
import type { PilotLine } from '../../../pilotLines'
import type { QuestDef } from '../../../quest'
import type { Npc } from '../../../stories'
import { SAINT_CLAIRE, H, comAjuda, type MissaoDef } from '../tipos'

const id = 'ms-fr-radio'
const nome = 'On change de salle — Mudança de local'
const { lingua, regiao } = SAINT_CLAIRE
const npcs: Record<string, Npc> = {
  'sc-yasmine': { nome: 'Yasmine', papel: 'treinadora do ginásio', lingua },
  'sc-theo': { nome: 'Théo', papel: 'locutor da rádio', lingua },
}
const items: ItemDef[] = [
  { id: id + '-aimant', kind: 'lembranca', nome: 'Aimant de Radio Saint-Claire', glosa: 'ímã da rádio de Saint-Claire', origem: 'sc-theo', usos: ['casa'], raridade: 'comum', unico: true },
  { id: id + '-programme', kind: 'documento', nome: 'Programme des ateliers de quartier', glosa: 'programação das oficinas do bairro', origem: 'sc-yasmine', usos: [], raridade: 'comum', unico: true },
]
const lines: PilotLine[] = [
  {
    id: id + '-lire', lingua, modalidade: 'ler', cena: 'recado de Yasmine na porta do ginásio',
    nivel: {
      A0: { fala: 'Aujourd’hui : le cours de gym a lieu sur la place, à dix-huit heures. Le gymnase est fermé. Le cours n’est pas annulé.', glosa: 'Hoje: a aula de ginástica acontece na praça, às dezoito horas. O ginásio está fechado. A aula não foi cancelada.', ensina: ['fr.A1.annonce'],
        pergunta: 'Que mudança precisa ser anunciada?', opcoes: ['A aula continua às 18h, agora na praça.', 'A aula foi cancelada.', 'A aula mudou para amanhã, no ginásio.'], certa: 0,
        porque: ['A lieu sur la place indica onde ocorre; dix-huit heures são 18h.', 'N’est pas annulé nega o cancelamento.', 'Aujourd’hui é hoje, não amanhã; o ginásio está fechado.'] },
      B1: { fala: 'À cause du sol encore humide, le cours prévu au gymnase se tiendra exceptionnellement sur la place du Marché. L’heure ne change pas : dix-huit heures. Merci de préciser que la séance est maintenue, afin que personne ne reste chez soi par erreur.', glosa: 'Por causa do piso ainda úmido, a aula prevista no ginásio será excepcionalmente na praça do Mercado. O horário não muda: dezoito horas. Por favor, esclareça que a aula está mantida, para ninguém ficar em casa por engano.', ensina: ['fr.A1.annonce', 'fr.A0.lugares'],
        pergunta: 'O que o público precisa entender, além do novo local?', opcoes: ['A aula está mantida no mesmo horário; só o lugar mudou.', 'O piso está úmido, então a aula foi adiada para outro dia.', 'A aula continua no ginásio, porém mais tarde.'], certa: 0,
        porque: ['L’heure ne change pas e séance maintenue indicam continuidade apesar da mudança de local.', 'Exceptionnellement sur la place indica mudança de lugar, não adiamento.', 'O aviso exclui o ginásio e preserva o horário.'] },
    },
  },
  {
    id: id + '-studio', npc: 'sc-theo', lingua, modalidade: 'escrever', respostaDigitada: true, cena: 'Théo prepara a frase curta para o microfone',
    nivel: {
      A0: { fala: 'Le cours de gym a lieu ___, à dix-huit heures. Nouveau lieu : la place (pas le gymnase).', glosa: 'A aula de ginástica acontece ___, às dezoito horas. Novo local: a praça (não o ginásio).', ensina: ['fr.A1.annonce'],
        pergunta: 'Complete por escrito a lacuna: “na praça” (use sur + la place).',
        opcoes: ['sur la place', 'au gymnase', 'à la radio'], certa: 0,
        opcoesGlosa: ['na praça', 'no ginásio', 'na rádio'],
        porque: ['Sur la place completa corretamente o novo local do anúncio.', 'Au gymnase é o local fechado, que deve ficar fora do recado.', 'À la radio localiza a redação, não o curso.'] },
      B1: { fala: 'Phrase à diffuser : « En raison du sol humide, le cours de gym ___ sur la place du Marché. » Indication : séance maintenue, futur simple du verbe se tenir.', glosa: 'Frase a transmitir: “Devido ao piso úmido, a aula de ginástica ___ na praça do Mercado.” Indicação: aula mantida, futuro simples do verbo se tenir (realizar-se).', ensina: ['fr.A1.annonce'],
        pergunta: 'Complete por escrito a lacuna com se tenir no futuro simples (sujeito le cours).',
        opcoes: ['se tiendra', 'se tenait', 'est annulé'], certa: 0,
        opcoesGlosa: ['será realizada', 'era realizada', 'está cancelada'],
        porque: ['Se tiendra é o futuro simples de se tenir, terceira pessoa do singular; anuncia o que ocorrerá.', 'Se tenait é imperfeito, descreve um evento no passado.', 'Est annulé contradiz a informação de que a aula continua.'] },
    },
  },
  {
    id: id + '-affiche', lingua, modalidade: 'escrever', respostaDigitada: true, cena: 'formulário de recados escritos da rádio',
    nivel: {
      A0: { fala: 'Cours de gym : sur la place, à dix-huit heures. Le cours est ___. (Il a bien lieu.)', glosa: 'Aula de ginástica: na praça, às dezoito horas. A aula está ___. (Ela acontece mesmo.)', ensina: ['fr.A1.annonce'],
        pergunta: 'Complete por escrito com o particípio de maintenir: “mantida”.',
        opcoes: ['maintenu', 'annulé', 'reporté'], certa: 0,
        opcoesGlosa: ['mantida', 'cancelada', 'adiada'],
        porque: ['Le cours est maintenu: a aula continua; cours é masculino singular, portanto maintenu.', 'Annulé diz que a aula não acontece.', 'Reporté anuncia adiamento, que não ocorreu.'] },
      B1: { fala: 'Bulletin écrit : « Le lieu change, mais l’horaire ___. Rendez-vous sur la place du Marché à dix-huit heures. » Verbe rester, présent, adjectif inchangé.', glosa: 'Boletim escrito: “O local muda, mas o horário ___. Encontro na praça do Mercado às dezoito horas.” Verbo rester, presente, adjetivo inchangé.', ensina: ['fr.A1.annonce'],
        pergunta: 'Complete por escrito: “permanece inalterado” (rester + inchangé, com l’horaire).',
        opcoes: ['reste inchangé', 'restent inchangés', 'est reporté'], certa: 0,
        opcoesGlosa: ['permanece inalterado', 'permanecem inalterados', 'foi adiado'],
        porque: ['L’horaire é masculino singular; reste inchangé concorda e preserva a hora.', 'Restent inchangés seria plural, mas l’horaire está no singular.', 'Est reporté informa adiamento, não manutenção do horário.'] },
    },
  },
]
const def: QuestDef = {
  id, version: 1, titulo: nome, casa: regiao, inicio: 'gymnase', fins: ['antenne', 'bulletin'],
  nos: [
    { id: 'gymnase', regiao, lugar: 'fr-gymnase', checkpoint: true,
      objetivo: 'Yasmine lavou o piso do ginásio e ele ainda está úmido. Um cartaz à porta informa onde será a aula. A rádio aguarda uma atualização antes de divulgar a programação.',
      ajuda: H('Leia a mudança antes de escrever.', 'O recado de Yasmine está na porta.', 'Há um horário mantido e um lugar diferente.', 'A lieu = acontece; maintenu = mantido.', 'Leia o cartaz e identifique a praça como novo local.'),
      saidas: [
        ...comAjuda({ acao: 'ler', texto: 'Ler o recado de Yasmine', para: 'radio' }, lines[0], 'compreender uma alteração na programação'),
        { id: id + '-cancelar', acao: 'anotar', texto: 'Rascunhar um anúncio de cancelamento sem conferir', para: 'erreur', sem: [id + '-reparada'] },
      ],
    },
    { id: 'erreur', regiao, lugar: 'fr-radio',
      objetivo: 'O rascunho diz « Cours annulé ». Théo não transmite: há gente a caminho do ginásio e o cartaz original indica apenas mudança de local.',
      ajuda: H('O anúncio ainda não foi ao ar.', 'Volte ao cartaz original no ginásio.', 'O curso está mantido.', 'Annulé = cancelado; maintenu = mantido.', 'Apague o rascunho incorreto e leia a informação de Yasmine.'),
      saidas: [{ id: id + '-reparar', acao: 'examinar', texto: 'Riscar o cancelamento e conferir o cartaz com Yasmine', para: 'gymnase', marca: [id + '-reparada'] }],
    },
    { id: 'radio', regiao, lugar: 'fr-radio', checkpoint: true,
      objetivo: 'Você tem a informação correta. No estúdio, Théo deixa a frase do microfone em aberto. Há também uma caixa de boletins escritos para ouvintes que passam pela porta.',
      ajuda: H('O anúncio precisa preservar lugar e horário.', 'Escolha a frase do microfone ou o boletim escrito.', 'A mudança não cancela a aula.', 'Sur la place = na praça; l’heure ne change pas = o horário não muda.', 'Complete por escrito a frase que escolher e confirme os dados.'),
      saidas: [
        ...comAjuda({ acao: 'combinar', texto: 'Escrever a frase de locução com Théo', para: 'studio' }, lines[1], 'completar a frase para anúncio oral'),
        ...comAjuda({ acao: 'anotar', texto: 'Escrever a atualização no boletim da rádio', para: 'affiche' }, lines[2], 'redigir confirmação da atividade'),
      ],
    },
    { id: 'studio', regiao, lugar: 'fr-radio',
      objetivo: 'Théo lê a frase para conferir o sentido. O microfone está pronto; um ímã com o logotipo da rádio está reservado a quem colaborou.',
      ajuda: H('A frase tem a informação correta.', 'Entregue o texto ao locutor.', 'O anúncio mantém a aula às 18h na praça.', 'À dix-huit heures = às 18h.', 'Confirme a locução; se o estúdio fechar, use o boletim.'),
      saidas: [
        { id: id + '-difundir', acao: 'entregar', texto: 'Entregar a frase a Théo para a transmissão', npc: 'sc-theo', para: 'antenne', op: id + '-fecho', dar: { [items[0].id]: 1 }, lembra: { npc: 'sc-theo', fato: id + '-theo' } },
        { id: id + '-alternativa', acao: 'examinar', texto: 'Voltar ao boletim escrito', para: 'radio' },
      ],
    },
    { id: 'affiche', regiao, lugar: 'fr-radio',
      objetivo: 'O boletim agora confirma o local e o horário. Você o coloca na caixa de recados; Yasmine deixou uma programação das próximas aulas em agradecimento.',
      ajuda: H('Deixe o boletim para a atualização.', 'A caixa de recados fica na rádio.', 'Preserve as 18h e a praça.', 'La séance est maintenue = a aula está mantida.', 'Deposite o recado escrito e guarde a programação.'),
      saidas: [{ id: id + '-publicar', acao: 'entregar', texto: 'Depositar o boletim na caixa de recados', para: 'bulletin', op: id + '-fecho', dar: { [items[1].id]: 1 }, lembra: { npc: 'sc-yasmine', fato: id + '-yasmine' } }],
    },
    { id: 'antenne', regiao, lugar: 'fr-radio', objetivo: '« À dix-huit heures sur la place ! » A frase vai ao ar no jogo. Você recebe o ímã da rádio.', saidas: [] },
    { id: 'bulletin', regiao, lugar: 'fr-radio', objetivo: '« Séance maintenue. » O recado escrito está atualizado. Você guarda a programação das aulas.', saidas: [] },
  ],
}
export const RADIO_FR: MissaoDef = {
  id, nome, tipo: 'Anúncio da rádio', grupo: 'Afazeres e ofícios', ...SAINT_CLAIRE, def, items, npcs, lines,
  finais: { antenne: 'Escrever para o microfone e entregar a Théo', bulletin: 'Redigir e deixar o boletim escrito' },
  recompensas: 'Ímã da rádio ou programação das aulas de Yasmine.',
  falhas: { erreur: { aconteceu: 'O rascunho anunciou um cancelamento inexistente. Théo não o transmitiu.', reparo: 'Corrija o rascunho, confira o aviso original e escreva a informação certa.' } },
  fatos: { [id + '-reparada']: 'o cancelamento incorreto foi riscado antes da transmissão' },
  memoria: {
    'sc-theo': { [id + '-theo']: { de: 'Votre annonce était claire et concise ; tout le monde a compris le changement.', pt: 'Seu anúncio estava claro e conciso; todos entenderam a mudança.' } },
    'sc-yasmine': { [id + '-yasmine']: { de: 'Grâce à votre bulletin, mes élèves ont trouvé le bon endroit.', pt: 'Graças ao seu boletim, meus alunos encontraram o lugar certo.' } },
  },
  fim: 'A aula foi mantida e ninguém precisou esperar diante do ginásio fechado.',
}
