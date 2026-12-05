import { perfil } from '../lib.mjs'
import { importCard } from '../estudo.mjs'

export default {
  id: '01-importar-alvo-card',
  titulo: 'Importar, marcar alvo e criar card com frase/fonte',
  perfis: [perfil('de', 'desktop'), perfil('de', 'celular')],
  async run(ctx) {
    await importCard(ctx, { screenshots: true, sabotage: process.env.PORTAO_SABOTAR === 'sem-card' })
  },
}
