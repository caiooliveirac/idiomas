import { perfil } from '../lib.mjs'
import { offlineReview } from '../estudo.mjs'

export default {
  id: '04-offline',
  titulo: 'Reabrir pelo SW e gravar duas revisões sem rede',
  perfis: [perfil('de', 'desktop', 'site-offline')],
  async run(ctx) { await offlineReview(ctx) },
}
