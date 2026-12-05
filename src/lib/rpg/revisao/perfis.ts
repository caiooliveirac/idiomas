// Curadoria semântica por idioma (não há perfil genérico traduzido de Freiburg).
// As raízes também casam compostos alemães; assunto/fonte/contexto só reforçam o casamento.
import { LUGARES, ondeEsta, rotinaDe, type Lugar, type Paradeiro } from '../routines'
import { REVISAO, type Agenda, type Perfil } from './dados'
import { eventById, inWindow } from '../calendar'

export type { ModalidadeCena, Perfil } from './dados'

// Perfis e agendas moram em src/data/rpg/revisao/<lingua>.json (dados.ts). Um idioma sem arquivo não tem reencontro.
export const PERFIS: Readonly<Partial<Record<string, readonly Perfil[]>>> = Object.fromEntries(Object.entries(REVISAO).map(([l, d]) => [l, d.perfis]))

function agendaDe(npc: string): Agenda | undefined {
  for (const d of Object.values(REVISAO)) if (Object.hasOwn(d.agendas, npc)) return d.agendas[npc]
  return undefined
}
const lugarDe = (l: Agenda['lugar']): Lugar => typeof l === 'string' ? LUGARES[l] : l

export function disponivel(p: Perfil, d: Date): Paradeiro | null {
  const h = d.getHours() + d.getMinutes() / 60
  if (rotinaDe(p.npc)) {
    const o = ondeEsta(p.npc, d)
    if (!o) return null
    if (p.npc === 'frau-keller') return h >= 8 && h < 20 && o.lugar.id === 'casa' ? o : null
    // Não interromper folga, passeio, almoço ou banca fechada com um pedido profissional.
    return o.trabalhando && o.lugar.id === p.trabalho ? o : null
  }
  const f = agendaDe(p.npc)
  if (!f || !f.dias.includes(d.getDay()) || h < f.de || h >= f.ate) return null
  if (f.evento) { const ev = eventById(f.evento); if (!ev || !inWindow(ev, d)) return null }
  return { npc: p.npc, trabalhando: true, lugar: lugarDe(f.lugar), faz: f.faz }
}
