// Pacote da frente de skills e classes: as ferramentas e os objetos que dá para comprar na bancada do
// Herr Brandt (bancada.ts). Não traz história no diário: a bancada é uma atividade repetível da aba Ofício.
import type { StoryPack } from '../stories'
import { bancadaItems } from '../bancada'
import { CASOS } from '../bancadaCasos'
import { oficinaItems } from '../oficina'

export const skillsBancada: StoryPack = {
  id: 'skills-bancada',
  items: [...bancadaItems(CASOS), ...oficinaItems],
  npcs: {},
  story: () => null,
}
