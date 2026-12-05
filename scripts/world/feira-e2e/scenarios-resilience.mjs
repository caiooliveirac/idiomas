// Cenários 7–12 do E2E da Feira de Freiburg: sem voz/rede, reload pós-recompensa, falhas de persistência,
// repetição sem duplicação, reuso pelo relógio cuco/StoryPack e compatibilidade de saves antigos.
import assert from 'node:assert/strict'
import {
  assertNoPageErrors,
  button,
  click,
  loadFixture,
  openFairShortcut,
  playWorkbench,
  readDeEvents,
  readSave,
  saveCapture,
  seedStorageOnce,
  waitForFlushedDeEvents,
  withContext,
} from './helpers.mjs'

export const RESILIENCE_SCENARIOS = [
  {
    id: 'sem-voz-sem-rede',
    numero: 7,
    titulo: 'Microfone negado/indisponível e modo offline (conversa jogável por texto)',
    webgl: false,
    async run({ browser, url, captureDir }) {
      // 7A: microfone negado (NotAllowedError) com status de transcrição simulado ativo → degrada para texto sem erro.
      await withContext(browser, {}, async ({ page, errors }) => {
        await page.addInitScript(() => {
          localStorage.setItem('idiomas:sync-token', 'e2e-token-simulado')
          Object.defineProperty(navigator, 'mediaDevices', {
            configurable: true,
            value: {
              getUserMedia: () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')),
            },
          })
        })
        await page.route('**/api/sync', route =>
          route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'sync_off' }) }),
        )
        await page.route('**/api/feira/voz/status', route =>
          route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ on: true }) }),
        )
        await page.goto(url)
        await openFairShortcut(page)
        await click(page, 'Conversar com Brandt')
        await button(page, 'Gravar fala').waitFor()
        await click(page, 'Gravar fala')
        await page.getByText(/Microfone indisponível\. Você pode escrever\./).waitFor()
        assert.equal(await button(page, 'Gravar fala').count(), 0, 'Botão de gravação deve sair após negação do microfone')
        await page.getByLabel('Sua fala').fill('Welches Glas passt?')
        await click(page, 'Dizer')
        await page.getByText(/flache Scheibe/).first().waitFor()
        assertNoPageErrors(errors)
      })

      // 7B: offline completo (context.setOffline(true)) + bancada mobile + conversa por texto/áudio autoral.
      await withContext(browser, {}, async ({ context, page, errors }) => {
        await page.addInitScript(() => {
          Object.defineProperty(navigator, 'mediaDevices', {
            configurable: true,
            value: {
              getUserMedia: () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')),
            },
          })
        })
        await page.goto(url)
        await openFairShortcut(page)
        await click(page, /Receber o estojo/)
        await click(page, /Trocar o broche/)
        await context.setOffline(true)
        await playWorkbench(page, {
          wrongFirst: true,
          capturePath: captureDir ? `${captureDir}/oficina-mobile.png` : undefined,
        })
        await click(page, /Ceder a bússola/)
        await click(page, 'Conversar com Brandt')
        const fairDialog = page.getByRole('dialog', { name: 'A feira das descobertas' })
        await fairDialog.getByRole('button', { name: 'Ouvir', exact: true }).click()
        await fairDialog.getByRole('button', { name: 'Interromper voz', exact: true }).click()
        await fairDialog.getByRole('button', { name: 'Tradução', exact: true }).click()
        await page.getByText(/pessoas param diante da vitrine/).waitFor()
        await page.getByLabel('Sua fala').fill('Was zeigt das alte Foto?')
        await click(page, 'Dizer')
        await page.getByText(/Riss unten rechts/).first().waitFor()
        await page.getByLabel('Sua fala').fill('Warum?')
        await click(page, 'Dizer')
        await page.getByText(/17 auf beiden lesen/).first().waitFor()
        await context.setOffline(false)
        assertNoPageErrors(errors)
      })

      return 'Microfone negado exibiu aviso em português e liberou texto; offline completou bancada, destino e conversa multi-turno com Brandt sem pageerror.'
    },
  },
  {
    id: 'reload-pos-recompensa',
    numero: 8,
    titulo: 'Reload imediatamente após cliques de recompensa (itens, W01 e euros)',
    webgl: false,
    async run({ browser, url }) {
      return withContext(browser, {}, async ({ page, errors }) => {
        await page.goto(url)
        await openFairShortcut(page)

        // 1) Reload imediato logo após receber o estojo e o broche.
        await click(page, /Receber o estojo/)
        await button(page, /Virar a ficha/).waitFor()
        await page.reload()
        await openFairShortcut(page)
        let saved = await readSave(page)
        assert.equal(saved.runs['feira-bussola'].no, 'pecas')
        assert.equal(saved.inv.items['corpo-b17'], 1)
        assert.equal(saved.inv.items['broche-feira'], 1)
        assert.equal(saved.inv.ops.filter(op => op === 'quest:feira-bussola@1:estojo').length, 1)

        // 2) Reload imediato logo após separar-vidro (antes do debounce de 4 s do flush do W01!).
        await click(page, /Virar a ficha/)
        await click(page, /Guardar a medida/)
        await click(page, /Procurar B 17/)
        await click(page, /Guardar a anotação/)
        await click(page, /Comparar as três/)
        await click(page, '38 mm · flach')
        await button(page, /Puxar o calço/).waitFor()
        await page.reload()
        await openFairShortcut(page)
        saved = await readSave(page)
        assert.equal(saved.runs['feira-bussola'].no, 'oficina')
        assert.equal(saved.inv.items['vidro-b17'], 1)
        assert.equal(saved.inv.ops.filter(op => op === 'quest:feira-bussola@1:visor').length, 1)
        const flushedAfterGlass = await waitForFlushedDeEvents(page, 1, 'feira-bussola')
        const glassEvents = flushedAfterGlass.filter(e => e.item === 'feira-bussola/separar-vidro')
        assert.equal(glassEvents.length, 1, 'Reload imediato não pode perder nem duplicar o evento W01 na fila')

        // 3) Reload imediato logo após a venda de € 8.
        await playWorkbench(page)
        await click(page, /Aceitar a oferta de € 8/)
        await page.getByText(/€ 8 da venda estão na sua carteira/).waitFor()
        await page.reload()
        await openFairShortcut(page)
        saved = await readSave(page)
        assert.equal(saved.runs['feira-bussola'].no, 'vendida')
        assert.equal(saved.inv.items.euro, 8, 'Reload após venda deve manter exatamente € 8')
        assert.equal(saved.inv.items['bussola-b17'], undefined)
        assert.equal(saved.inv.ops.filter(op => op === 'quest:feira-bussola@1:vender-bussola').length, 1)
        assertNoPageErrors(errors)
        return 'Reload imediato após estojo, vidro (+ evento W01 antes do timer de 4 s) e venda (€ 8) preservou tudo sem perda nem duplicação.'
      })
    },
  },
  {
    id: 'falha-persistencia',
    numero: 9,
    titulo: 'Falha simulada de persistência (quota, resposta perdida sem 2º pagamento, JSON corrompido)',
    webgl: false,
    async run({ browser, url, captureDir }) {
      const wallet8 = loadFixture('carteira-inicial').localStorage

      // 9A: QuotaExceededError ao salvar compra de € 4 → alerta em português, € 8 preservados, repetição cobra € 4 uma vez.
      await withContext(browser, {}, async ({ page, errors }) => {
        await seedStorageOnce(page, wallet8)
        await page.goto(url)
        await openFairShortcut(page)
        await click(page, /Receber o estojo/)
        await page.evaluate(() => {
          const orig = Storage.prototype.setItem
          window.__restoreSetItem = () => { Storage.prototype.setItem = orig }
          Storage.prototype.setItem = function failOnce(key, value) {
            if (String(key).includes('rpg/aventura')) {
              Storage.prototype.setItem = orig
              throw new DOMException('QuotaExceededError', 'QuotaExceededError')
            }
            return orig.call(this, key, value)
          }
        })
        await click(page, /Comprar o visor/)
        const alertBox = page.getByRole('alert')
        await alertBox.getByText(/Não foi possível salvar\. Sua última ação pode ser repetida\./).waitFor()
        await saveCapture(page.getByRole('dialog'), captureDir, 'erro-persistencia.png')
        await page.getByLabel('Carteira').getByText('€ 8').waitFor()
        const mid = await readSave(page)
        assert.equal(mid.inv.items.euro, 8, 'Falha de quota não pode debitar euros')
        assert.equal(mid.runs['feira-bussola'].no, 'pecas')
        // Repetição após liberar escrita funciona normalmente.
        await click(page, /Comprar o visor/)
        await page.getByLabel('Carteira').getByText('€ 4').waitFor()
        assert.equal(await alertBox.count(), 0, 'Alerta deve limpar após salvar com sucesso')
        const after = await readSave(page)
        assert.equal(after.inv.items.euro, 4)
        assert.equal(after.inv.items['vidro-b17'], 1)
        assert.equal(after.runs['feira-bussola'].no, 'oficina')
        assert.equal(after.inv.ops.filter(op => op === 'quest:feira-bussola@1:visor').length, 1)
        await saveCapture(page.getByRole('dialog'), captureDir, 'persistencia-recuperada.png')
        assertNoPageErrors(errors)
      })

      // 9B: resposta perdida APÓS gravar no banco → repetir ação reconcilia via AdventureConflict sem cobrar segunda vez (€ 8 → € 4, nunca € 0).
      await withContext(browser, {}, async ({ page, errors }) => {
        await seedStorageOnce(page, wallet8)
        await page.goto(url)
        await openFairShortcut(page)
        await click(page, /Receber o estojo/)
        await page.evaluate(() => {
          const orig = Storage.prototype.setItem
          Storage.prototype.setItem = function writeThenThrow(key, value) {
            if (String(key).includes('rpg/aventura')) {
              Storage.prototype.setItem = orig
              orig.call(this, key, value)
              throw new Error('conexão interrompida')
            }
            return orig.call(this, key, value)
          }
        })
        await click(page, /Comprar o visor/)
        await page.getByRole('alert').getByText(/Não foi possível salvar\. Sua última ação pode ser repetida\./).waitFor()
        // Repete o mesmo clique: precisa reconciliar conflito de revisão sem segundo pagamento!
        await click(page, /Comprar o visor/)
        await page.getByRole('alert').getByText(/O diário mudou em outra janela/).waitFor()
        await page.getByLabel('Carteira').getByText('€ 4').waitFor()
        const reconciled = await readSave(page)
        assert.equal(reconciled.runs['feira-bussola'].no, 'oficina')
        assert.equal(reconciled.inv.items.euro, 4, 'Recuperação após resposta perdida nunca pode cobrar € 4 duas vezes')
        assert.equal(reconciled.inv.items['vidro-b17'], 1)
        assert.equal(reconciled.inv.ops.filter(op => op === 'quest:feira-bussola@1:visor').length, 1)
        assertNoPageErrors(errors)
      })

      // 9C: save corrompido injetado → alerta em português com botão Reabrir o diário, sem sobrescrever silenciosamente.
      await withContext(browser, {}, async ({ page, errors }) => {
        await seedStorageOnce(page, { 'id:local/rpg/aventura': '{json-corrompido' })
        await page.goto(url)
        await openFairShortcut(page)
        await page.getByRole('alert').getByText(/Não foi possível abrir o diário salvo/).waitFor()
        await button(page, 'Reabrir o diário').waitFor()
        assert.equal(
          await page.evaluate(() => localStorage.getItem('id:local/rpg/aventura')),
          '{json-corrompido',
          'Save corrompido não pode ser sobrescrito silenciosamente por um jogo novo',
        )
        // Restaura save válido e reabre sem perder itens.
        const valid = wallet8['id:local/rpg/aventura']
        await page.evaluate(doc => localStorage.setItem('id:local/rpg/aventura', JSON.stringify(doc)), valid)
        await click(page, 'Reabrir o diário')
        await page.getByLabel('Carteira').getByText('€ 8').waitFor()
        await button(page, /Receber o estojo/).waitFor()
        assertNoPageErrors(errors)
      })

      return 'Falha de quota, resposta perdida sem 2º pagamento (€ 8 → € 4) e JSON corrompido com recuperação verificados com alertas em português.'
    },
  },
  {
    id: 'repeticao-sem-duplicacao',
    numero: 10,
    titulo: 'Clique duplo, concorrência, reabertura e repetição de aresta (itens, euros e W01)',
    webgl: false,
    async run({ browser, url }) {
      // 10A: clique duplo rápido nas recompensas + reabertura da quest terminada (sem duplicar item/euros/evento).
      const firstRunEvent = await withContext(browser, {}, async ({ page, errors }) => {
        await page.goto(url)
        await openFairShortcut(page)
        await button(page, /Receber o estojo/).dblclick()
        await button(page, /Virar a ficha/).waitFor()
        let s = await readSave(page)
        assert.equal(s.inv.items['corpo-b17'], 1)
        assert.equal(s.inv.items['broche-feira'], 1)
        assert.equal(s.inv.ops.filter(o => o === 'quest:feira-bussola@1:estojo').length, 1)

        await click(page, /Virar a ficha/)
        await click(page, /Guardar a medida/)
        await click(page, /Procurar B 17/)
        await click(page, /Guardar a anotação/)
        await click(page, /Comparar as três/)
        await button(page, '38 mm · flach').dblclick()
        await button(page, /Puxar o calço/).waitFor()

        await playWorkbench(page)
        await button(page, /Aceitar a oferta de € 8/).dblclick()
        await page.getByText(/€ 8 da venda estão na sua carteira/).waitFor()

        // Arquivo fotográfico + reabertura da quest já terminada após recarga.
        await click(page, /Abrir o arquivo fotográfico/)
        await click(page, /Abrir o envelope/)
        await button(page, 'B 17 · Riss rechts unten').dblclick()
        await page.getByText(/segunda tiragem/).waitFor()
        const flushed = await waitForFlushedDeEvents(page, 2, 'feira-')
        assert.equal(flushed.filter(e => e.meta?.rpg?.startsWith('feira-')).length, 2)

        await click(page, 'Voltar à praça')
        await page.reload()
        await openFairShortcut(page)
        assert.equal(await button(page, /Aceitar a oferta/).count(), 0, 'Quest terminada não deve oferecer recompensa novamente')
        await click(page, /Abrir o arquivo fotográfico/)
        assert.equal(await button(page, 'B 17 · Riss rechts unten').count(), 0)
        s = await readSave(page)
        assert.equal(s.inv.items.euro, 8)
        assert.equal(s.inv.items['foto-b17'], 1)
        assert.equal(s.inv.items['broche-feira'], 1)
        const afterReopen = await readDeEvents(page)
        assert.equal(afterReopen.filter(e => e.meta?.rpg?.startsWith('feira-')).length, 2)
        assertNoPageErrors(errors)
        return flushed.find(e => e.item === 'feira-bussola/separar-vidro')
      })

      // 10B: concorrência real entre duas abas no mesmo nó vitrine tentando vender a bússola ao mesmo tempo.
      await withContext(browser, {}, async ({ context, page: page1, errors }) => {
        await page1.goto(url)
        await openFairShortcut(page1)
        await click(page1, /Receber o estojo/)
        await click(page1, /Trocar o broche/)
        await playWorkbench(page1)
        await button(page1, /Aceitar a oferta de € 8/).waitFor()

        const page2 = await context.newPage()
        const errors2 = []
        page2.on('pageerror', err => errors2.push(err.message))
        await page2.goto(url)
        await openFairShortcut(page2)
        await button(page2, /Aceitar a oferta de € 8/).waitFor()

        await click(page1, /Aceitar a oferta de € 8/)
        await page1.getByText(/€ 8 da venda estão na sua carteira/).waitFor()
        await click(page2, /Aceitar a oferta de € 8/)
        await page2.getByRole('alert').getByText(/O diário mudou em outra janela/).waitFor()

        const saved = await readSave(page1)
        assert.equal(saved.inv.items.euro, 8, 'Duas abas vendendo a mesma bússola nunca podem gerar € 16')
        assert.equal(saved.inv.ops.filter(o => o === 'quest:feira-bussola@1:vender-bussola').length, 1)
        assertNoPageErrors(errors)
        assertNoPageErrors(errors2)
      })

      // 10C: repetição real da mesma aresta de desafio + estabilidade do ID do evento W01.
      // (1) Confere se o ID do evento W01 de separar-vidro é estável entre duas execuções idênticas em contextos isolados.
      const secondRunEvent = await withContext(browser, {}, async ({ page, errors }) => {
        await page.goto(url)
        await openFairShortcut(page)
        await click(page, /Receber o estojo/)
        await click(page, /Virar a ficha/)
        await click(page, /Guardar a medida/)
        await click(page, /Procurar B 17/)
        await click(page, /Guardar a anotação/)
        await click(page, /Comparar as três/)
        await click(page, '38 mm · flach')
        const flushed = await waitForFlushedDeEvents(page, 1, 'feira-bussola')
        assertNoPageErrors(errors)
        return flushed.find(e => e.item === 'feira-bussola/separar-vidro')
      })

      // (2) Repete a mesma aresta de desafio na UI real do relógio cuco via "Recomeçar esta história do início".
      await withContext(browser, {}, async ({ page, errors }) => {
        await page.goto(url)
        await openFairShortcut(page)
        await click(page, 'Visitar a banca do relógio cuco')
        await page.getByRole('dialog', { name: 'O relógio cuco do Herr Brandt' }).waitFor()
        const readZettel = async () => {
          await click(page, /Ler o bilhete no balcão/)
          await click(page, 'Ele volta já; o relógio é seu se funcionar até a exposição')
          await click(page, 'Continuar')
          await button(page, /Examinar a marca no verso/).waitFor()
        }
        await readZettel()
        const item = 'feira-relogio/brandt-zettel'
        const first = (await waitForFlushedDeEvents(page, 1, 'feira-relogio', 12_000, item)).filter(e => e.item === item)
        assert.equal(first.length, 1)
        assert.equal(first[0].id, 'rpg:quest:feira-relogio@1:brandt-zettel')
        assert.equal(first[0].meta.categoria, 'reconhecimento')
        const firstSave = await readSave(page)
        assert.equal(firstSave.runs['feira-relogio'].evidencias.length, 1)
        await click(page, /Recomeçar esta história do início/)
        await readZettel()
        const saved = await readSave(page)
        assert.equal(saved.inv.items['uhr-defekt'], 1, 'Item único uhr-defekt não deve duplicar ao repetir a aresta')
        assert.deepEqual(saved.runs['feira-relogio'].evidencias, firstSave.runs['feira-relogio'].evidencias, 'Repetição não é uma nova evidência no diário')
        const zettelEvents = (await readDeEvents(page)).filter(e => e.item === item)
        assert.equal(zettelEvents.length, 1, 'Repetição da aresta não pode duplicar o W01')
        assert.deepEqual(zettelEvents, first, 'Primeira observação do bilhete deve ser conservada')
        const pending = await page.evaluate(itemId => JSON.parse(localStorage.getItem('id:evq:local') || '[]').filter(e => e.item === itemId), item)
        assert.equal(pending.length, 0, 'Não deve reenfileirar a observação já confirmada')
        assertNoPageErrors(errors)
      })

      assert.equal(firstRunEvent?.id, 'rpg:quest:feira-bussola@1:visor')
      assert.equal(secondRunEvent?.id, firstRunEvent.id, 'ID do vidro B 17 deve ser estável entre execuções isoladas')

      return 'Clique duplo, concorrência em duas abas, reabertura e repetição de aresta preservam itens, euros e eventos W01 com IDs estáveis.'
    },
  },
  {
    id: 'reuso-cuco-storypack',
    numero: 11,
    titulo: 'Reuso bidirecional entre Feira B 17 e relógio cuco (StoryPack, bolsa, estante, skills)',
    webgl: false,
    async run({ browser, url }) {
      return withContext(browser, {}, async ({ page, errors }) => {
        await page.goto(url)
        await openFairShortcut(page)

        // Direção 1 (Feira → Cuco): faz investigação + exposição + arquivo fotográfico.
        await click(page, /Receber o estojo/)
        await click(page, /Virar a ficha/)
        await click(page, /Guardar a medida/)
        await click(page, /Procurar B 17/)
        await click(page, /Guardar a anotação/)
        await click(page, /Comparar as três/)
        await click(page, '38 mm · flach')
        await playWorkbench(page)
        await click(page, /Ceder a bússola/)
        await click(page, /Abrir o arquivo fotográfico/)
        await click(page, /Abrir o envelope/)
        await click(page, 'B 17 · Riss rechts unten')
        await page.getByText(/segunda tiragem/).waitFor()

        // Volta à banca principal e entra no relógio cuco pela própria Feira.
        await click(page, 'Voltar à praça')
        await click(page, 'Visitar a feira das descobertas')
        await click(page, 'Visitar a banca do relógio cuco')
        await page.getByRole('dialog', { name: 'O relógio cuco do Herr Brandt' }).waitFor()

        // Confere itens e proveniência da Feira dentro da Bolsa e da Estante/Skills (Casa) do relógio cuco.
        await click(page, 'Bolsa')
        await page.getByRole('listitem').filter({ hasText: 'Ausstellungskatalog' }).waitFor()
        await page.getByRole('listitem').filter({ hasText: 'Anstecknadel' }).waitFor()
        await page.getByRole('listitem').filter({ hasText: 'Werkstattabzug B 17' }).waitFor()
        await click(page, 'Casa')
        await page.getByRole('listitem').filter({ hasText: 'Ausstellungskatalog' }).filter({ hasText: 'Feira das descobertas' }).waitFor()
        await page.getByRole('listitem').filter({ hasText: 'Werkstattabzug B 17' }).waitFor()

        // Direção 2 (Cuco → Feira): conclui o relógio cuco guardando o relógio e volta à Bolsa da Feira.
        await click(page, 'Diário')
        await click(page, /Ler o bilhete no balcão/)
        await click(page, 'Ele volta já; o relógio é seu se funcionar até a exposição')
        await click(page, 'Continuar')
        await click(page, /Levar o relógio à oficina da Frau Sommer/)
        await click(page, /Seguir o manual ilustrado/)
        await click(page, /Pedir à Frau Sommer um cuco simples/)
        await click(page, /Montar com o cuco simples/)
        await click(page, /Guardar o relógio na estante/)
        await page.getByText(/Missão concluída/).waitFor()

        await click(page, 'Fechar (Esc)')
        await click(page, 'Visitar a feira das descobertas')
        await page.getByRole('dialog', { name: 'A feira das descobertas' }).waitFor()
        await click(page, 'Bolsa')
        await page.getByRole('listitem').filter({ hasText: '1 × die Kuckucksuhr von 1887' }).filter({ hasText: /oficina da Frau Sommer/ }).waitFor()
        await page.getByRole('listitem').filter({ hasText: '1 × Ausstellungskatalog' }).waitFor()

        const saved = await readSave(page)
        assert.equal(saved.runs['feira-bussola'].no, 'exposta')
        assert.equal(saved.runs['feira-fotografia'].no, 'catalogada')
        assert.equal(saved.runs['feira-relogio'].no, 'fim')
        assert.equal(saved.inv.items['kuckucksuhr'], 1)
        assert.equal(saved.inv.items['catalogo-b17'], 1)
        assert.equal(saved.inv.items['foto-b17'], 1)
        assert.equal(saved.provenance['kuckucksuhr']?.quest, 'feira-relogio')
        assert.equal(saved.provenance['catalogo-b17']?.quest, 'feira-bussola')
        assert(saved.skills.investigacao?.includes('feira-bussola:separar-vidro'))
        assert(saved.skills.fabricacao?.includes('feira-relogio:einbauen-werkstatt'))
        assertNoPageErrors(errors)
        return 'Bolsa, proveniência, estante e skills compartilhadas nos dois sentidos entre B 17 e relógio cuco num único rpg/aventura.'
      })
    },
  },
  {
    id: 'compatibilidade-saves',
    numero: 12,
    titulo: 'Compatibilidade de saves existentes (#205, #250 relógio da main e rpg/aventura antigo)',
    webgl: false,
    async run({ browser, url }) {
      // 12A: fixture #205 (rpg/inv + rpg/quest-piloto-mapa).
      await withContext(browser, {}, async ({ page, errors }) => {
        await seedStorageOnce(page, loadFixture('legacy-205').localStorage)
        await page.goto(url)
        await openFairShortcut(page)
        await page.getByLabel('Carteira').getByText('€ 6').waitFor()
        await click(page, 'Bolsa')
        await page.getByText('1 × Kartenstück (Nord)').waitFor()
        await page.getByText('2 × Erdbeeren').waitFor()
        await click(page, 'Diário')
        await click(page, /Receber o estojo/)
        await click(page, /Comprar o visor/)
        await page.getByLabel('Carteira').getByText('€ 2').waitFor()
        await page.reload()
        await openFairShortcut(page)
        const s = await readSave(page)
        assert.equal(s.inv.items.euro, 2)
        assert.equal(s.inv.items['karte-nord'], 1)
        assert.equal(s.inv.items.erdbeeren, 2)
        assert.equal(s.inv.items['vidro-b17'], 1)
        assert.equal(s.runs['piloto-mapa']?.no, 'pedido', 'Diário do piloto #205 deve migrar intacto')
        assertNoPageErrors(errors)
      })

      // 12B: fixture #250 da main (rpg/inv + rpg/quest-feira-relogio + rpg/prov + rpg/skills + rpg/bonds).
      await withContext(browser, {}, async ({ page, errors }) => {
        await seedStorageOnce(page, loadFixture('legacy-relogio-main').localStorage)
        await page.goto(url)
        await openFairShortcut(page)
        await page.getByLabel('Carteira').getByText('€ 5').waitFor()
        await click(page, 'Bolsa')
        await page.getByRole('listitem').filter({ hasText: '1 × die Kuckucksuhr von 1887' }).filter({ hasText: /oficina da Frau Sommer/ }).waitFor()
        await page.getByRole('listitem').filter({ hasText: '1 × Tasse vom Weihnachtsmarkt' }).waitFor()
        await click(page, 'Diário')
        await click(page, /Receber o estojo/)
        await click(page, /Comprar o visor/)
        // click() só despacha a ação; a recarga de um save migrado precisa ocorrer
        // depois que o diário confirma a transação, não enquanto a gravação está pendente.
        await page.getByLabel('Carteira').getByText('€ 1', { exact: true }).waitFor()
        await button(page, 'Puxar o calço de papel').waitFor()
        await page.reload()
        await openFairShortcut(page)
        const s = await readSave(page)
        assert.equal(s.inv.items.euro, 1)
        assert.equal(s.inv.items['vidro-b17'], 1)
        assert.equal(s.runs['feira-bussola'].no, 'oficina')
        assert.equal(s.inv.ops.filter(op => op === 'quest:feira-bussola@1:visor').length, 1)
        assert.equal(s.inv.items['kuckucksuhr'], 1)
        assert.equal(s.inv.items.tasse, 1)
        assert.equal(s.runs['feira-relogio']?.terminada, true)
        assert.equal(s.provenance['kuckucksuhr']?.quando, '2026-12-01')
        assert(s.skills.avaliacao?.includes('feira-relogio:marke'))
        assert(s.skills.barganha?.includes('feira-bussola:comprar-vidro'))
        assert(s.bonds.bonds['herr-brandt']?.memoria?.some(m => m.fato === 'guardou'))
        assertNoPageErrors(errors)
      })

      // 12C: fixture rpg/aventura v1 antigo do relógio (com proveniência at/place/region/quest).
      await withContext(browser, {}, async ({ page, errors }) => {
        await seedStorageOnce(page, loadFixture('aventura-relogio').localStorage)
        await page.goto(url)
        await openFairShortcut(page)
        await page.getByLabel('Carteira').getByText('€ 4').waitFor()
        await click(page, 'Bolsa')
        await page.getByRole('listitem').filter({ hasText: '1 × Plakette: Leihgabe zur Uhrenausstellung' }).filter({ hasText: /Antiquariat Brandt/ }).waitFor()
        await click(page, 'Diário')
        await click(page, /Receber o estojo/)
        await click(page, /Comprar o visor/)
        await page.getByLabel('Carteira').getByText('€ 0', { exact: true }).waitFor()
        await button(page, 'Puxar o calço de papel').waitFor()
        await page.reload()
        await openFairShortcut(page)
        const s = await readSave(page)
        assert.equal(s.inv.items.euro, undefined, '€ 4 gastos na compra não devem sobrar nem negativar')
        assert.equal(s.inv.items['vidro-b17'], 1)
        assert.equal(s.runs['feira-bussola'].no, 'oficina')
        assert.equal(s.inv.ops.filter(op => op === 'quest:feira-bussola@1:visor').length, 1)
        assert.equal(s.inv.items.plakette, 1)
        assert.equal(s.runs['feira-relogio']?.terminada, true)
        assert.equal(s.provenance.plakette?.lugar, 'Antiquariat Brandt')
        assert.equal(s.provenance.plakette?.regiao, 'de-altstadt')
        assertNoPageErrors(errors)
      })

      return 'Fixtures de save #205, #250 da main e rpg/aventura antigo abriram na Feira, migraram proveniência/skills/bonds e sobreviveram à recarga sem perda.'
    },
  },
]
