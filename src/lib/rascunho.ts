// W22 (D-88): rascunho do Falar e escrever guardado no aparelho a cada tecla.
// Uma atualização do app (ou o iPhone matando o app suspenso) não perde o texto que ainda não foi para o recast.
const key = (lang: string, k: string) => `idiomas:rascunho:${lang}:${k}`

export function lerRascunho(lang: string, k?: string): string {
  if (!k) return ''
  try { return localStorage.getItem(key(lang, k)) || '' } catch { return '' }
}

export function gravarRascunho(lang: string, k: string | undefined, texto: string) {
  if (!k) return
  try {
    if (texto.trim()) localStorage.setItem(key(lang, k), texto.slice(0, 20_000))
    else localStorage.removeItem(key(lang, k))
  } catch { /* sem storage: o rascunho fica só na tela */ }
}
