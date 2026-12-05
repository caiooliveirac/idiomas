// Curadoria semântica por idioma (não há perfil genérico traduzido de Freiburg).
// As raízes também casam compostos alemães; assunto/fonte/contexto só reforçam o casamento.
import { LUGARES, ondeEsta, rotinaDe, type Paradeiro } from '../routines'
import { eventById, inWindow } from '../calendar'

export type ModalidadeCena = 'pedido-falado' | 'pedido-escrito' | 'identificar' | 'descrever' | 'compra-entrega' | 'escuta'

export interface Perfil {
  npc: string
  assuntos: readonly string[]
  raizes: readonly string[]
  trabalho: string
  modalidades: readonly ModalidadeCena[]
  /** Cena de trabalho, sem nomes dos possíveis alvos. */
  motivo: string
  sucesso: string
  reparo: string
}

const de: Perfil[] = [
  {
    npc: 'frau-hug', assuntos: ['pao', 'padaria', 'panificacao', 'backerei', 'backen'],
    raizes: ['brot', 'bröt', 'brezel', 'mehl', 'teig', 'hefe', 'back', 'kruste', 'sauerteig', 'brötchen', 'kuchen', 'waage', 'wiegen'],
    trabalho: 'muensterplatz', modalidades: ['pedido-falado', 'compra-entrega', 'pedido-escrito'],
    motivo: 'Uma cliente apressada deixou uma encomenda. Frau Hug pede sua ajuda para completar o recado antes de preparar o pedido.',
    sucesso: 'Ela completa o recado e separa a encomenda para a cliente.',
    reparo: 'Ela corrige o recado antes de separar a encomenda, sem deixar a cliente esperando.',
  },
  {
    npc: 'frau-yilmaz', assuntos: ['fruta', 'frutas', 'obst', 'feira', 'markt', 'hortifruti'],
    raizes: ['apfel', 'äpfel', 'birne', 'erdbeer', 'obst', 'traube', 'kirsche', 'gemüse', 'korb', 'tomate', 'kartoffel', 'gurke'],
    trabalho: 'muensterplatz', modalidades: ['compra-entrega', 'pedido-falado', 'identificar'],
    motivo: 'Uma cesta já está reservada. Frau Yilmaz confere o recado do freguês antes de organizar a entrega.',
    sucesso: 'Ela termina de conferir a cesta e deixa o recado junto dela.',
    reparo: 'Ela ajusta o recado e termina de conferir a cesta com você.',
  },
  {
    npc: 'herr-meier', assuntos: ['feira', 'markt', 'comercio', 'compras', 'preis'],
    raizes: ['preis', 'wechselgeld', 'geld', 'kasse', 'angebot', 'quittung', 'rabatt', 'wiegen', 'gewicht', 'sack', 'tüte'],
    trabalho: 'muensterplatz', modalidades: ['pedido-escrito', 'compra-entrega'],
    motivo: 'Herr Meier está conferindo as anotações do caixa antes da próxima entrega.',
    sucesso: 'A anotação fica pronta; ele guarda o papel junto ao caixa.',
    reparo: 'Ele ajusta a anotação para não haver engano na próxima entrega.',
  },
  {
    npc: 'astro-albrecht', assuntos: ['astronomia', 'astronomie', 'observatorio', 'sternwarte', 'ceu', 'espaco'],
    raizes: ['stern', 'planet', 'mond', 'krater', 'teleskop', 'linse', 'galax', 'sonne', 'jupiter', 'himmel', 'umlaufbahn'],
    trabalho: 'observatorio', modalidades: ['escuta', 'descrever', 'pedido-escrito'],
    motivo: 'Antes da visita de uma turma, Dr. Albrecht prepara uma explicação para as crianças.',
    sucesso: 'Ela anota o termo para a explicação da próxima visita.',
    reparo: 'Ela completa a anotação e mostra como vai explicar o assunto às crianças.',
  },
  {
    npc: 'astro-vogt', assuntos: ['biblioteca', 'bibliothek', 'livro', 'literatura', 'leitura'],
    raizes: ['buch', 'büch', 'seite', 'regal', 'ausleih', 'bibliothek', 'roman', 'lese', 'lesen', 'karte', 'katalog'],
    trabalho: 'biblioteca', modalidades: ['pedido-escrito', 'identificar'],
    motivo: 'Herr Brenner está atualizando as etiquetas para que os leitores encontrem o que procuram.',
    sucesso: 'Ele guarda a anotação com as novas etiquetas.',
    reparo: 'Ele corrige a anotação antes de guardar as etiquetas.',
  },
  {
    npc: 'frau-keller', assuntos: ['casa', 'wohnen', 'familia', 'tier', 'animais', 'passeio', 'caes'],
    raizes: ['hund', 'hünd', 'leine', 'napf', 'näpf', 'decke', 'tasse', 'becher', 'wohnung', 'fenster', 'schlüssel', 'garten', 'spazier', 'fütter'],
    trabalho: 'casa', modalidades: ['identificar', 'descrever', 'pedido-falado'],
    motivo: 'Frau Keller está organizando as coisas de casa e pede sua ajuda com um pequeno recado.',
    sucesso: 'Ela guarda o recado e agradece a ajuda.',
    reparo: 'Ela explica como completar o recado e guarda a versão corrigida.',
  },
  {
    npc: 'toni-wehrle', assuntos: ['artesanato', 'handwerk', 'holz', 'weihnachtsmarkt', 'natal', 'lembranca'],
    raizes: ['holz', 'schnitz', 'kuckuck', 'uhr', 'werkzeug', 'hammer', 'hämmer', 'tasse', 'becher', 'maske', 'pfand', 'keramik'],
    trabalho: 'rathausplatz', modalidades: ['identificar', 'descrever', 'pedido-escrito'],
    motivo: 'Toni Wehrle está preparando as etiquetas das peças que guarda na banca.',
    sucesso: 'Ele guarda a anotação no caderno das peças e volta à bancada.',
    reparo: 'Ele ajusta a anotação no caderno antes de voltar à bancada.',
  },
  {
    npc: 'frau-sommer', assuntos: ['oficina', 'werkstatt', 'relogio', 'reparo', 'handwerk'],
    raizes: ['uhr', 'pendel', 'zahnrad', 'feder', 'schraub', 'werkzeug', 'hammer', 'hämmer', 'draht', 'lupe'],
    trabalho: 'werkstatt', modalidades: ['identificar', 'pedido-escrito', 'descrever'],
    motivo: 'Frau Sommer faz o inventário de uma bandeja antes de começar um conserto.',
    sucesso: 'Ela anota o termo e põe o recado na bandeja.',
    reparo: 'Ela ajusta a anotação para não misturar as peças.',
  },
]

export const PERFIS: Readonly<Partial<Record<string, readonly Perfil[]>>> = { de }

// Hug, Albrecht e Brenner já existem nos StoryPacks, mas ainda não em ROTINAS/LUGARES.
// Horários locais de convites, conservadores e fictícios, até a rotina compartilhada ganhar esses NPCs.
// Não substituem uma rotina existente e não dizem que um estabelecimento real abre nesses horários.
const FALTANTES: Record<string, { dias: number[]; de: number; ate: number; lugar: Paradeiro['lugar']; faz: string; evento?: string }> = {
  'frau-hug': { dias: [1, 2, 3, 4, 5, 6], de: 7.5, ate: 13, lugar: LUGARES.muensterplatz, faz: 'atendendo na banca da padaria', evento: 'muenstermarkt' },
  'astro-vogt': { dias: [2, 3, 4, 5, 6], de: 10, ate: 17, lugar: { id: 'biblioteca', nome: 'Stadtbibliothek, sala de leitura', de: 'Stadtbibliothek' }, faz: 'organizando as etiquetas' },
  'astro-albrecht': { dias: [3, 5, 6], de: 17, ate: 21, lugar: { id: 'observatorio', nome: 'observatório popular', de: 'Sternwarte' }, faz: 'preparando a visita ao observatório' },
}

export function disponivel(p: Perfil, d: Date): Paradeiro | null {
  const h = d.getHours() + d.getMinutes() / 60
  if (rotinaDe(p.npc)) {
    const o = ondeEsta(p.npc, d)
    if (!o) return null
    if (p.npc === 'frau-keller') return h >= 8 && h < 20 && o.lugar.id === 'casa' ? o : null
    // Não interromper folga, passeio, almoço ou banca fechada com um pedido profissional.
    return o.trabalhando && o.lugar.id === p.trabalho ? o : null
  }
  const f = FALTANTES[p.npc]
  if (!f || !f.dias.includes(d.getDay()) || h < f.de || h >= f.ate) return null
  if (f.evento) { const ev = eventById(f.evento); if (!ev || !inWindow(ev, d)) return null }
  return { npc: p.npc, trabalhando: true, lugar: f.lugar, faz: f.faz }
}
