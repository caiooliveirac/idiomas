// Prateleira do curador: acrescente famílias em familias/, valide lotes da biblioteca e
// cultura pelos scripts/rpg, e ligue recibos reais a novas situações aqui. Pesos mudam
// ofertas futuras, nunca os snapshots. Fio é uma possibilidade, não uma tarefa obrigatória.
import type { Contexto, EstadoDiretor, Natureza, Tom } from './types'

export const DIRECAO = {
  orcamento: { novasPorDia: 2, abertas: 3 }, // 2 é também o teto do ID/partição do save
  cooldown: { familia: 2, pessoa: 2, lugar: 2, tom: 2 },
  natureza: { ajuda: 0, misterio: 1, encontro: 3 } satisfies Record<Natureza, number>,
  tom: { cotidiano: 0, afeto: 1, humor: 1, misterio: 0, descoberta: 0, dilema: -1,
    ciencia: 0, cultura: 0, nostalgia: 1 } satisfies Record<Tom, number>,
  familia: {
    'dir-achados': -4, 'dir-caderno': -3, // coadjuvantes, não a voz dominante da cidade
    'dir-barquinho': 3, 'dir-walz': 5, 'dir-desenhista': 4, 'dir-vestigios': 6,
    'dir-advento': 5,
  } as Readonly<Record<string, number>>,
  janelaDiversidade: 7,
  pesoNaturezaAusente: 7,
  pesoFamiliaNova: 5,
  pesoFio: 8,
  // Reservar espaço para um incidente novo quando há vários capítulos prontos.
  // Uma promessa atrasada ganha novamente prioridade sobre o espontâneo.
  esperaPreferencial: 2,
} as const

export interface Fio {
  id: string
  de: readonly string[]
  para: string
  fato: string
  valor: string | boolean
  encontro: string
}
export const FIOS: readonly Fio[] = [
  { id: 'balcao-dos-gestos', de: ['dir-achados'], para: 'dir-caderno', fato: 'acesso:balcao-achados', valor: true, encontro: 'Uma página sem nome no balcão de achados.' },
  { id: 'linha-da-agua', de: ['dir-barquinho', 'dir-desenhista'], para: 'dir-vestigios', fato: 'conhecimento:linha-da-agua', valor: true, encontro: 'A linha da água vira um correio de versos.' },
  { id: 'oficio-de-dois-lados', de: ['dir-oficina'], para: 'dir-walz', fato: 'conhecimento:marcas-de-encaixe', valor: true, encontro: 'Ensinar a olhar o verso na caixa de sobras.' },
  { id: 'fila-no-mural', de: ['dir-balcao'], para: 'dir-mural', fato: 'acesso:balcao-reservas', valor: true, encontro: 'As duas filas ganham um recado.' },
  { id: 'caderno-publico', de: ['dir-vestigios', 'dir-caderno'], para: 'dir-mural', fato: 'acesso:mural-de-vizinhos', valor: true, encontro: 'Duas versões de um recado lado a lado.' },
  { id: 'fonte-de-agua', de: ['dir-historia-lenda'], para: 'dir-historia-entrelinhas', fato: 'conhecimento:fato-fr-baechle-funcoes', valor: true, encontro: 'A referência sobre a água ajuda a ler a tarefa de Jakob.' },
  { id: 'etiqueta-do-viajante', de: ['dir-historia-exposicao'], para: 'dir-walz', fato: 'dir-exposicao:etiqueta', valor: 'cuidada', encontro: 'O viajante usa a ideia de rotular uma amostra, não um título.' },
  { id: 'etiqueta-de-emenda', de: ['dir-historia-exposicao'], para: 'dir-walz', fato: 'dir-exposicao:etiqueta', valor: 'contestada', encontro: 'Joris transforma a etiqueta exagerada numa piada de ofício.' },
  { id: 'flores-de-papel', de: ['dir-balcao'], para: 'dir-advento', fato: 'acesso:balcao-reservas', valor: true, encontro: 'O balcão empresta o método de reservas para a mesa de enfeites.' },
  { id: 'flores-da-banca', de: ['dir-balcao'], para: 'dir-advento', fato: 'memoria:cidade-res-maurer:dir-balcao-horario', valor: true, encontro: 'Maurer lembra quem anotou a hora da encomenda.' },
  { id: 'flores-da-fila', de: ['dir-balcao'], para: 'dir-advento', fato: 'memoria:cidade-res-maurer:dir-balcao-dividido', valor: true, encontro: 'Maurer lembra quem separou as filas.' },
  { id: 'montagem-honesta', de: ['dir-desenhista'], para: 'dir-historia-exposicao', fato: 'conhecimento:legenda-honesta', valor: true, encontro: 'A curadora aproveita a legenda de Iris para distinguir esboço e fato.' },
]

export const TEMPORADAS: Readonly<Record<string, string>> = { 'dir-advento': 'weihnachtsmarkt' }

export const SEGREDOS = [
  { familia: 'dir-vestigios', chave: 'conhecimento:linha-da-agua', lugares: ['gerberau', 'muensterplatz', 'cafe', 'antiquariat'] },
] as const

/** Um fio ganha relevo só enquanto nenhuma nova instância do destino teve chance de usá-lo.
 * O autor verifica o fato no roteiro; isto apenas orienta o encontro. */
export function fiosAbertos(w: EstadoDiretor, c: Contexto, familia: string): Fio[] {
  return FIOS.filter(f => {
    const fato = c.fatos[f.fato]
    return f.para === familia && fato?.valor === f.valor &&
      w.instancias.some(i => i.id === fato.instancia && f.de.includes(i.familia) && i.familia !== familia) &&
      !w.instancias.some(i => i.familia === familia && i.momento.dia > fato.dia)
  })
}
