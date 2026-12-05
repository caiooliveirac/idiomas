import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { perfil } from '../lib.mjs'
import { importCard } from '../estudo.mjs'

const exec = promisify(execFile)
const runner = fileURLToPath(new URL('../../portao-e2e.mjs', import.meta.url))

export default {
  id: '07-autoteste-do-portao',
  titulo: 'Provar que o portão falha com card ausente após UI correta',
  perfis: [perfil('de', 'desktop', 'site-autoteste')],
  async run(ctx) {
    // Controle positivo no mesmo build. O filho executa o MESMO caso 01, não uma asserção falsa.
    await importCard(ctx)
    const dir = await mkdtemp(join(tmpdir(), 'portao-sabotagem-'))
    try {
      let failure
      try {
        await exec(process.execPath, [runner], {
          env: { ...process.env, PORTAO_CASOS: '01-importar-alvo-card', PORTAO_SABOTAR: 'sem-card', PORTAO_EVIDENCIAS: dir },
          timeout: 180000,
        })
      } catch (e) { failure = e }
      assert.ok(failure, 'BUG DO PORTÃO: caso real passou com card removido')
      assert.equal(failure.code, 1, 'runner filho não saiu por falha de asserção')
      assert.match(failure.stdout, /SABOTAGEM: removido id:local\/l-de\/cards\//)
      assert.match(failure.stderr, /DADO_AUSENTE: card de Lampe em l-de/)
      const report = JSON.parse(await readFile(join(dir, 'resultado.json'), 'utf8'))
      assert.equal(report.buildA, ctx.build.a.version)
      assert.equal(report.distinctCases, 1)
      assert.equal(report.green, 0)
      assert.equal(report.results.length, 2)
      assert.equal(report.unexpectedErrors, 0, 'falha filho incluiu erro de página/console/proxy')
      for (const r of report.results) {
        assert.equal(r.status, 'vermelho')
        assert.ok(r.notes.some(n => n.startsWith('Tela: alvo marcado')))
        assert.match(r.failure, /DADO_AUSENTE: card de Lampe em l-de/)
      }
      ctx.note('Autoteste (runner filho, código de saída ' + failure.code + '):\n' + failure.stdout.trim() + '\n' + failure.stderr.trim())
    } finally { await rm(dir, { recursive: true, force: true }) }
  },
}
