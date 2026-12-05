import assert from 'node:assert/strict'
import { perfil, noSiteAI, provePersisted } from '../lib.mjs'
import { textVisible } from '../estudo.mjs'

// Oráculo explícito da cena de viagem embutida W07; não lê estado do motor.
// A ordem é sorteada pelo app: resolver a instrução realmente visível.
const respostas = {
  'Tipp auf das Dokument, das man an der Grenze zeigt.': 'passport',
  'Tipp auf das, was fliegt.': 'airplane',
  'Tipp auf die Person, die am Schalter arbeitet.': 'clerk',
  'Die Mitarbeiterin kontrolliert den Reisepass.': 'clerk',
  'Der Passagier wartet in der Schlange.': 'passenger',
  'Durch das Fenster sieht man das Flugzeug.': 'airplane',
  'Das Schild hängt über dem Check-in-Schalter.': 'sign',
  'Der Reisepass liegt auf dem Schalter.': 'passport',
  'Der Koffer steht neben dem Passagier.': 'suitcase',
  'Der Passagier steht links vom Schalter.': 'passenger',
  'Das Fenster ist links vom Schild.': 'window',
}
// Pontos interiores do desenho 800×500: evitam objetos sobrepostos.
const pontos = {
  passport: [528, 241], airplane: [240, 125], clerk: [618, 208],
  passenger: [358, 336], sign: [620, 82], suitcase: [413, 394], window: [62, 70],
}

export default {
  id: '11-situacao-ou-alternativa',
  titulo: 'Situação Aeroporto em alemão: seguir instrução por texto sem IA',
  perfis: [perfil('de', 'desktop')],
  async run(ctx) {
    const { page } = ctx
    const noAI = await noSiteAI(ctx)
    await ctx.seed({ langs: { de: { status: 'focus', level: 'A1' } } })
    await ctx.open('#cenas')
    await textVisible(page.getByText('Disponível com a página aberta no claude.ai.', { exact: true }))
    assert.equal(await page.getByRole('button', { name: 'Criar cena', exact: true }).isDisabled(), true)
    await page.getByRole('button', { name: /^Aeroporto ·/ }).click()
    await page.getByRole('button', { name: 'Seguir instrução', exact: true }).click()
    await textVisible(page.getByText('Leia ou ouça a frase e toque no que ela descreve.'))
    const prompt = page.locator('.panel p.font-read[dir]')
    await textVisible(prompt)
    const frase = await prompt.innerText()
    const alvo = respostas[frase]
    assert.ok(alvo, 'Instrução desconhecida no cenário: ' + frase)
    const scene = page.getByRole('img', { name: 'Aeroporto', exact: true })
    await scene.scrollIntoViewIfNeeded()
    const [x, y] = pontos[alvo]
    const rect = await scene.boundingBox()
    await scene.click({ position: { x: x * rect.width / 800, y: y * rect.height / 500 } })
    await textVisible(page.getByText('2 de 11 · 1 certos', { exact: true }))
    const check = d => {
      const drills = d.events.filter(e => e.kind === 'drill' && e.src === 'cenas')
      assert.equal(drills.length, 1, 'DADO_AUSENTE: passo da cena em l-de')
      assert.equal(drills[0].lang, 'de')
      assert.equal(drills[0].item, 'aeroporto:' + alvo)
      assert.equal(drills[0].result, 'ok')
      assert.equal(drills[0].modality, 'read')
      assert.equal(drills[0].meta.act, 'instrucao')
      assert.equal(drills[0].hints, 0)
      assert.equal(d.days.reduce((n, x) => n + (x.drills || 0), 0), 1)
      assert.equal(d.events.filter(e => e.kind === 'mission_done').length, 0)
    }
    await provePersisted(ctx, 'de', check, d => Object.keys(d.docs).find(k => k.startsWith('l-de/events/') && d.docs[k].events.some(e => e.kind === 'drill')))
    await noAI()
    ctx.note('Cena embutida: ' + frase + ' → ' + alvo + '; avançou para passo 2/11, acerto sem pista e evento drill de leitura (não missão W06).')
  },
}
