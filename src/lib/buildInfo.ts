// Versão no ar (D-86): commit curto e instante do build, gravados pelo `vite build`
// (vite.config.ts → define). Fora do Vite (vitest) as constantes não existem e viram 'dev'.

export type BuildInfo = { commit: string; time: string }

const fmt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })

/** Instante ISO → "dd/mm/aaaa hh:mm" no horário de Brasília, independente do fuso do aparelho. */
export function brasilia(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : fmt.format(d).replace(',', '')
}

/** Texto do rodapé: "versão a1b2c3d · 04/12/2026 14:32 (Brasília)". */
export function versionLabel(b: BuildInfo): string {
  const when = brasilia(b.time)
  return `versão ${b.commit || 'dev'}` + (when ? ` · ${when} (Brasília)` : '')
}

export const BUILD: BuildInfo = {
  commit: typeof __BUILD_COMMIT__ === 'string' ? __BUILD_COMMIT__ : 'dev',
  time: typeof __BUILD_TIME__ === 'string' ? __BUILD_TIME__ : '',
}
