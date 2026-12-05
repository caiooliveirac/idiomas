// Calendário do mundo (RPG-26/31, direção §15 e §17). Um evento muda o que existe para fazer (visitantes,
// bancas, lembranças, rotas), não só a decoração; o overlay visual é da thread do 3D, que lê activeEvents.
// Ninguém perde conteúdo por compromisso da vida real: fora da janela, o evento pode ser jogado em reprise,
// e as lembranças guardam a procedência (provenance.ts).
export interface WorldEvent {
  id: string
  nome: string // em português (UI)
  de: string // nome na língua da região
  regiao: string
  janela: { de: string; ate: string } // MM-DD, inclusive
  fonte: string // de onde vêm as datas
  muda: string[] // o que o evento acrescenta ao jogo
  reprise: boolean
}

export const WORLD_EVENTS: WorldEvent[] = [
  {
    id: 'weihnachtsmarkt', nome: 'Mercado de Natal', de: 'Weihnachtsmarkt', regiao: 'de-altstadt',
    // 2025: de 20/11 a 23/12 (FWTM, comunicado "Freiburger Weihnachtsmarkt öffnet am 20.11."); a janela do
    // jogo segue esse padrão anual, sem prometer as datas oficiais de cada ano
    janela: { de: '11-20', ate: '12-23' },
    fonte: 'https://fwtm.freiburg.de/fileadmin/user_upload/FWTM/PR/2025/Freiburger_Weihnachtsmarkt_oeffnet_am_20.11.pdf',
    muda: ['banca do entalhador visitante Toni Wehrle', 'caneca de Kinderpunsch como lembrança (Pfand)', 'exposição de relógios no Kaufhaus'],
    reprise: true,
  },
]

const mmdd = (d: Date) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function inWindow(ev: WorldEvent, d: Date): boolean {
  const x = mmdd(d)
  const { de, ate } = ev.janela
  return de <= ate ? x >= de && x <= ate : x >= de || x <= ate // janela que vira o ano
}

// Eventos ativos agora: os da janela mais os que o jogador abriu em reprise.
export function activeEvents(d: Date, reprises: readonly string[] = []): string[] {
  return WORLD_EVENTS.filter(e => inWindow(e, d) || (e.reprise && reprises.includes(e.id))).map(e => e.id)
}

export const eventById = (id: string) => WORLD_EVENTS.find(e => e.id === id)
