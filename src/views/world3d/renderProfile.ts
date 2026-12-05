// Perfis de render do mundo 3D (luz e render, 2026-12-05). Puro e testado: o motor só lê o que sai daqui.
// Antes o celular desenhava a 1x numa tela 3x (390 px de verdade esticados em 1170), sem serrilhado corrigido e sem
// sombra: a imagem ficava borrada e chapada. Agora o celular começa em 2x com MSAA e sombra curta e a resolução
// se ajusta sozinha ao tempo de quadro (resolução dinâmica), antes de desligar qualquer efeito.

export type Quality = 'alta' | 'leve'

export interface RenderProfile {
  /** Teto e piso do pixel ratio; a resolução dinâmica anda entre os dois. */
  maxPr: number
  minPr: number
  shadow: boolean
  /** Lado do mapa de sombra e meia largura (m) da área sombreada em volta do jogador. */
  shadowSize: number
  shadowSpan: number
  /** Pós-processamento (oclusão de ambiente, brilho, MSAA no buffer). */
  post: boolean
}

export function renderProfile(q: Quality, coarse: boolean, dpr: number): RenderProfile {
  const d = Math.max(1, dpr || 1)
  // Celular (Caio, 05/12: "roda bem", não economizar): o alto do celular é o mesmo do desktop, com pós (AO, brilho,
  // vinheta) e sombra macia 2048, até 2,5x. A resolução dinâmica ainda desce até 1,25x e só depois corta o pós.
  if (coarse) {
    return q === 'alta'
      ? { maxPr: Math.min(d, 2.5), minPr: Math.min(d, 1.25), shadow: true, shadowSize: 2048, shadowSpan: 20, post: true }
      : { maxPr: Math.min(d, 1.5), minPr: 1, shadow: true, shadowSize: 1024, shadowSpan: 15, post: false }
  }
  // ART-BIBLE v2 (tetos altos): sombra 4096 no computador; monitor 1x no alto: supersampling 1,5x (a imagem sai mais fina que a tela); a resolução dinâmica desce se pesar
  return q === 'alta'
    ? { maxPr: Math.max(1.5, Math.min(d, 2)), minPr: 1, shadow: true, shadowSize: 4096, shadowSpan: 24, post: true }
    : { maxPr: Math.min(d, 1.25), minPr: 1, shadow: true, shadowSize: 1024, shadowSpan: 20, post: false }
}

/** Orçamento: acima de ~32 ms (abaixo de 31 fps) a resolução desce; abaixo de ~21 ms (48 fps) ela volta a subir. */
export const SLOW_MS = 32
export const FAST_MS = 21
export const PR_STEP = 0.125

export interface DynRes {
  pr: number
  /** Média móvel do tempo de quadro (ms). */
  avg: number
  /** Quadros desde o último ajuste (espera a média assentar). */
  since: number
  /** Quantas janelas seguidas o quadro ficou lento já no piso: o motor usa para desligar efeitos. */
  floorSlow: number
}

export const startDynRes = (p: RenderProfile): DynRes => ({ pr: p.maxPr, avg: 16.7, since: 0, floorSlow: 0 })

/** Um passo da resolução dinâmica. `ms` é o tempo real entre quadros (sem o teto do passo de física). */
export function stepDynRes(s: DynRes, ms: number, p: RenderProfile): DynRes {
  const raw = Math.min(250, Math.max(1, ms))
  const avg = s.avg + (raw - s.avg) * 0.05
  const since = s.since + 1
  if (since < 45) return { ...s, avg, since }
  if (avg > SLOW_MS) {
    if (s.pr > p.minPr + 1e-6) return { pr: Math.max(p.minPr, s.pr - PR_STEP * (avg > SLOW_MS * 1.6 ? 2 : 1)), avg, since: 0, floorSlow: 0 }
    return { ...s, avg, since: 0, floorSlow: s.floorSlow + 1 }
  }
  if (avg < FAST_MS && s.pr < p.maxPr - 1e-6) return { pr: Math.min(p.maxPr, s.pr + PR_STEP), avg, since: -45, floorSlow: 0 }
  return { ...s, avg, since: 0, floorSlow: 0 }
}

/** Cabe o pixel ratio no novo perfil (troca de qualidade) sem pular para o teto de novo. */
export const clampDynRes = (s: DynRes, p: RenderProfile): DynRes => ({ ...s, pr: Math.min(p.maxPr, Math.max(p.minPr, s.pr)), since: 0, floorSlow: 0 })
