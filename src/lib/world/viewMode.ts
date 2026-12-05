export type WorldView = '3d' | '2d' | 'beta'
const sessionViews = new Map<string, WorldView>()
const key = (code: string) => `l-${code}/game/world-view`
const legacyKey = 'idiomas.campanha.vista'

export function initialWorldView(code: string): WorldView {
  const session = sessionViews.get(code)
  if (session) return session
  try {
    const saved = localStorage.getItem(key(code))
    if (saved === 'beta' || saved === '3d' || saved === '2d') return saved
    if (localStorage.getItem(legacyKey) === '2d') return '2d'
  } catch { /* armazenamento bloqueado */ }
  return '3d'
}

export function rememberWorldView(code: string, view: WorldView) {
  sessionViews.set(code, view)
  try { localStorage.setItem(key(code), view) } catch { /* escolha disponível nesta sessão */ }
}

/** Atalho explícito “Mundo 3D” do manifest. */
export function preferir3d(code: string) {
  rememberWorldView(code, '3d')
  try { localStorage.setItem(legacyKey, '3d') } catch { /* clientes da vista antiga */ }
}
