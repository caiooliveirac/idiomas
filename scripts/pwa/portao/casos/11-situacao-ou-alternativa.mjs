import assert from 'node:assert/strict'
import { perfil, noSiteAI, provePersisted } from '../lib.mjs'
import { goTab, textVisible } from '../estudo.mjs'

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
    await ctx.open('#missoes')
    await page.getByRole('button', { name: /^Mala perdida no aeroporto/ }).click()
    await textVisible(page.getByRole('heading', { name: 'Mala perdida no aeroporto' }))
    await textVisible(page.getByText('As missões precisam do Claude: abra a página no claude.ai.'))
    assert.equal(await page.getByRole('button', { name: 'Começar a missão' }).isDisabled(), true)
    ctx.note('Missão W06: aviso e botão indisponível; não conta como missão concluída. Alternativa existente na navegação: Cenas.')
    await ctx.shot('missao-sem-ia')
    await goTab(page, 'Cenas')
    await textVisible(page.getByText('Disponível com a página aberta no claude.ai.', { exact: true }))
    assert.equal(await page.getByRole('button', { name: 'Criar cena', exact: true }).isDisabled(), true)
    await page.getByRole('button', { name: /^Aeroporto ·/ }).click()
    await page.getByRole('button', { name: 'Seguir instrução', exact: true }).click()
    await textVisible(page.getByText('Leia ou ouça a frase e toque no que ela descreve.'))
    const prompt = page.locator('.panel p.font-read[dir]')
    await textVisible(prompt)
    const seen = []
    const scene = page.getByRole('img', { name: 'Aeroporto', exact: true })
    for (let i = 0; i < Object.keys(respostas).length; i++) {
      await textVisible(page.getByText((i + 1) + ' de 11 · ' + i + ' certos', { exact: true }))
      const frase = await prompt.innerText()
      assert.ok(!seen.some(s => s.frase === frase), 'Instrução repetida')
      const alvo = respostas[frase]
      assert.ok(alvo, 'Instrução desconhecida no cenário: ' + frase)
      await scene.scrollIntoViewIfNeeded()
      const [x, y] = pontos[alvo]
      const rect = await scene.boundingBox()
      await scene.click({ position: { x: x * rect.width / 800, y: y * rect.height / 500 } })
      seen.push({ frase, alvo })
    }
    await textVisible(page.getByText('Tudo certo.', { exact: true }))
    await textVisible(page.getByText('11/11', { exact: true }))
    const check = d => {
      const drills = d.events.filter(e => e.kind === 'drill' && e.src === 'cenas')
      assert.equal(drills.length, seen.length, 'DADO_AUSENTE: passos da cena em l-de')
      assert.deepEqual(drills.map(e => e.item).sort(), seen.map(s => 'aeroporto:' + s.alvo).sort())
      for (const event of drills) {
        assert.equal(event.lang, 'de')
        assert.equal(event.result, 'ok')
        assert.equal(event.modality, 'read')
        assert.equal(event.meta.act, 'instrucao')
        assert.equal(event.hints, 0)
      }
      assert.equal(new Set(drills.map(e => e.id)).size, seen.length)
      assert.equal(d.days.reduce((n, x) => n + (x.drills || 0), 0), seen.length)
      assert.equal(d.events.filter(e => e.kind === 'roleplay_turn').length, 0)
      assert.equal(Object.keys(d.docs).filter(k => k.startsWith('l-de/scn/')).length, 0)
    }
    await provePersisted(ctx, 'de', check, d => Object.keys(d.docs).find(k => k.startsWith('l-de/events/') && d.docs[k].events.some(e => e.kind === 'drill')))
    await noAI()
    ctx.note('Cena embutida: 11/11 instruções corretas sem pista e 11 eventos drill de leitura (não missão W06): ' + JSON.stringify(seen))
  },
}
