// Fachada única da vida dos moradores (RPG-03 / #385).
// Mantida em módulo próprio (`vidaMoradores/`) para evitar conflito de merge com t1 (`src/lib/rpg/npc/`)
// enquanto t1 e t2 rodam em paralelo; a revisão t4 pode apontar esta fachada para `src/lib/rpg/npc/` se desejar.
export * from './types'
export * from './cast'
export * from './clock'
export * from './schedule'
export * from './memory'
