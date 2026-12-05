import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { avaliarOrcamento, medirBytes, TETO_ARTIFACT } from './orcamento.mjs'

const bytes = (html = 100, artifact = 100, shell = 200) => ({
  'dist/index.html': html, 'dist/artifact.html': artifact, siteInicial: shell,
})
const base = (b = bytes(), justificativas = []) => ({ bytes: b, justificativas })
const avaliar = (atual, referencia = base()) => avaliarOrcamento(atual, referencia)
const justificativa = { metrica: 'dist/index.html', baseBytes: 100, bytesAprovados: 106,
  motivo: 'fixture', pr: '#0', revisadoPor: 'revisor fictício' }

describe('orçamento de bytes (#370)', () => {
  it('permite queda e exatamente +5%; reprova um byte além em cada métrica', () => {
    expect(avaliar(bytes(95, 105, 210)).every(r => r.ok)).toBe(true)
    expect(avaliar(bytes(106, 106, 211)).map(r => r.ok)).toEqual([false, false, false])
    expect(avaliar(bytes(104_999, 100, 200), base(bytes(100_000)))[0].ok).toBe(true)
    expect(avaliar(bytes(105_001, 100, 200), base(bytes(100_000)))[0].ok).toBe(false)
  })

  it('exige motivo, PR e revisor e vincula a autorização aos bytes e métrica', () => {
    const referencia = base(bytes(), [justificativa])
    expect(avaliar(bytes(106, 106, 200), referencia).map(r => r.ok)).toEqual([true, false, true])
    expect(avaliar(bytes(107), referencia)[0].ok).toBe(false)
    expect(avaliar(bytes(106), base(bytes(99), [justificativa]))[0].ok).toBe(false)
    for (const campo of ['motivo', 'pr', 'revisadoPor']) {
      expect(() => avaliar(bytes(106), base(bytes(), [{ ...justificativa, [campo]: ' ' }]))).toThrow('Justificativa inválida')
    }
    expect(() => avaliar(bytes(), base(bytes(0)))).toThrow('Bytes inválidos')
  })

  it('o teto é inclusivo na regra nova; nenhum motivo autoriza ultrapassá-lo', () => {
    const anterior = bytes(100, TETO_ARTIFACT)
    expect(avaliar(bytes(100, TETO_ARTIFACT), base(anterior))[1].ok).toBe(true)
    expect(avaliar(bytes(100, TETO_ARTIFACT + 1), base(anterior))[1]).toMatchObject({ teto: true, ok: false })
    const j = { ...justificativa, metrica: 'dist/artifact.html', baseBytes: 100, bytesAprovados: TETO_ARTIFACT + 1 }
    expect(avaliar(bytes(100, TETO_ARTIFACT + 1), base(bytes(), [j]))[1]).toMatchObject({ teto: true, ok: false })
  })

  it('soma os arquivos únicos pré-cacheados, não o restante de dist; falta de arquivo reprova', () => {
    const dir = mkdtempSync(join(tmpdir(), 'idiomas-orcamento-'))
    try {
      mkdirSync(join(dir, 'atalhos'))
      const manifest = JSON.stringify({ icons: [{ src: '/icone-32.png' }, { src: '/extra.png' }],
        shortcuts: [{ icons: [{ src: '/extra.png' }, { src: '/atalhos/a.png' }] }] })
      for (const [file, n] of Object.entries({ 'index.html': 100, 'artifact.html': 200,
        'apple-touch-icon.png': 10, 'icone-32.png': 20, 'extra.png': 30, 'atalhos/a.png': 40, 'sw.js': 300 })) {
        writeFileSync(join(dir, file), Buffer.alloc(n))
      }
      writeFileSync(join(dir, 'manifest.webmanifest'), manifest)
      expect(medirBytes(dir).bytes).toEqual(bytes(100, 200, 200 + Buffer.byteLength(manifest)))
      rmSync(join(dir, 'extra.png'))
      expect(() => medirBytes(dir)).toThrow('extra.png')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})
