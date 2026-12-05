// Cenários 1–6 do E2E da Feira de Freiburg: percurso no mundo 3D, rotas e saves separados,
// destinos distintos na praça, alternativa 2.5D, perfil A0 com ajuda e zero euros / visitante ausente.
import assert from 'node:assert/strict'
import {
  assertNoPageErrors,
  button,
  click,
  enterPlaza3D,
  getExhibitVisibility,
  loadFixture,
  measureSwiftShaderFps,
  openFairShortcut,
  playWorkbench,
  readDeEvents,
  readSave,
  saveCapture,
  seedStorageOnce,
  waitForFlushedDeEvents,
  walkToBrandt,
  withContext,
} from './helpers.mjs'

async function collectCluesAndFailOnce(page) {
  await click(page, /Virar a ficha/)
  await click(page, /Guardar a medida/)
  await click(page, /Procurar B 17/)
  await click(page, /Guardar a anotação/)
  await click(page, /Comparar as três/)
  await click(page, '38 mm · gewölbt')
  await page.getByText(/tampa do estojo encosta/).waitFor()
  await click(page, /Devolver o vidro ao molde/)
  await click(page, '38 mm · flach')
}

export const CORE_SCENARIOS = [
  {
    id: 'percurso-mundo',
    numero: 1,
    titulo: 'Percurso principal pelo mundo 3D até Herr Brandt',
    webgl: true,
    async run({ browser, url, captureDir }) {
      return withContext(browser, { viewport: { width: 820, height: 560 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, async ({ page, errors }) => {
        await enterPlaza3D(page, url)
        const fps = await measureSwiftShaderFps(page)
        await walkToBrandt(page)
        assert.equal(await getExhibitVisibility(page), false, 'Vitrine B 17 deve começar vazia antes da restauração')
        await click(page, 'Visitar a feira')
        await page.getByRole('dialog', { name: 'A feira das descobertas' }).waitFor()
        await click(page, /Receber o estojo/)
        await collectCluesAndFailOnce(page)
        await playWorkbench(page, { wrongFirst: true })
        await click(page, /Ceder a bússola/)
        await page.getByText(/ocupa a marca redonda/).waitFor()
        await click(page, 'Voltar à praça')
        await page.waitForFunction(() => {
          const scenes = window.fairScenes || []
          return scenes.some(scene => scene.getObjectByName('B 17')?.visible === true)
        }, undefined, { timeout: 30_000 })
        const saved = await readSave(page)
        assert.equal(saved.runs['feira-bussola'].no, 'exposta')
        assert.equal(saved.runs['feira-bussola'].terminada, true)
        assert.equal(saved.inv.items['catalogo-b17'], 1)
        assert.equal(saved.inv.items['broche-feira'], 1)
        assertNoPageErrors(errors)
        await saveCapture(page, captureDir, 'praca.png')
        return `Caminhou até Herr Brandt em WebGL por software/SwiftShader (~${fps} FPS), abriu a banca pelo NPC, investigou com erro recuperável e expôs a bússola na vitrine 3D.`
      })
    },
  },
  {
    id: 'rotas-saves-separados',
    numero: 2,
    titulo: 'Duas rotas substancialmente diferentes em saves separados + restauração',
    webgl: false,
    async run({ browser, url }) {
      const seedWallet = {
        'id:local/rpg/aventura': {
          v: 1,
          revision: 'seed-4-euros',
          t: 1764864000000,
          inv: { items: { euro: 4 }, ops: ['fixture:saldo-inicial'] },
          runs: {},
          arcLog: {},
          provenance: {},
          skills: {},
          bancada: { abertos: {}, feitos: {}, rodada: 0, certos: 0 },
          classe: { modelo: 'sem' },
          bonds: { dia: 1, ultimaData: '2026-12-04', bonds: {} },
        },
      }

      // Rota A: investigação gratuita conserva € 4 e o broche, gera evidência de leitura independente e treina investigação/avaliação.
      const exportedA = await withContext(browser, {}, async ({ page, errors }) => {
        await seedStorageOnce(page, seedWallet)
        await page.goto(url)
        await openFairShortcut(page)
        await click(page, /Receber o estojo/)
        await click(page, /Virar a ficha/)
        await click(page, /Guardar a medida/)
        await click(page, /Procurar B 17/)
        await click(page, /Guardar a anotação/)
        await click(page, /Comparar as três/)
        await click(page, '38 mm · flach')
        await playWorkbench(page)
        await click(page, /Guardar a bússola/)
        await page.getByText(/leva a bússola/).waitFor()
        const saveA = await readSave(page)
        assert.equal(saveA.inv.items.euro, 4, 'Rota A gratuita deve manter € 4')
        assert.equal(saveA.inv.items['broche-feira'], 1, 'Rota A deve manter o broche')
        assert.equal(saveA.inv.items['bussola-b17'], 1)
        assert.equal(saveA.runs['feira-bussola'].no, 'guardada')
        assert.equal(saveA.runs['feira-bussola'].evidencias[0]?.tipo, 'independente')
        assert(saveA.skills.investigacao?.includes('feira-bussola:separar-vidro'))
        assert(saveA.skills.avaliacao?.includes('feira-bussola:separar-vidro'))
        assert.equal(saveA.provenance['vidro-b17']?.com, undefined)
        assertNoPageErrors(errors)
        return saveA
      })

      // Rota B: compra por € 4 consome € 4 (0 antes da venda, 8 depois de vender), conserva broche e treina barganha.
      const exportedB = await withContext(browser, {}, async ({ page, errors }) => {
        await seedStorageOnce(page, seedWallet)
        await page.goto(url)
        await openFairShortcut(page)
        await click(page, /Receber o estojo/)
        assert.equal(await button(page, /Comprar o visor/).isDisabled(), false, 'Com € 4, comprar o visor deve ficar habilitado')
        await click(page, /Comprar o visor/)
        await page.getByLabel('Carteira').getByText('€ 0').waitFor()
        await playWorkbench(page)
        await click(page, /Aceitar a oferta de € 8/)
        await page.getByLabel('Carteira').getByText('€ 8').waitFor()
        const saveB = await readSave(page)
        assert.equal(saveB.inv.items.euro, 8, 'Rota B deve gastar € 4 na compra e receber € 8 na venda')
        assert.equal(saveB.inv.items['broche-feira'], 1)
        assert.equal(saveB.inv.items['bussola-b17'], undefined)
        assert.equal(saveB.runs['feira-bussola'].no, 'vendida')
        assert.equal(saveB.runs['feira-bussola'].evidencias.length, 0, 'Compra direta não fabrica evidência de leitura')
        assert(saveB.skills.barganha?.includes('feira-bussola:comprar-vidro'))
        assert.equal(saveB.provenance['vidro-b17']?.com, 'herr-meier')
        assertNoPageErrors(errors)
        return saveB
      })

      // Rota C (troca do broche): confere também consumo do broche preservando os € 4.
      await withContext(browser, {}, async ({ page, errors }) => {
        await seedStorageOnce(page, seedWallet)
        await page.goto(url)
        await openFairShortcut(page)
        await click(page, /Receber o estojo/)
        await click(page, /Trocar o broche/)
        await page.getByLabel('Carteira').getByText('€ 4').waitFor()
        await playWorkbench(page)
        await click(page, /Ceder a bússola/)
        const saveC = await readSave(page)
        assert.equal(saveC.inv.items.euro, 4)
        assert.equal(saveC.inv.items['broche-feira'], undefined, 'Troca deve consumir o broche')
        assert.equal(saveC.inv.items['catalogo-b17'], 1)
        assertNoPageErrors(errors)
      })

      // Restaura cada save exportado + fixtures commitadas em contextos completamente novos e isolados.
      for (const [label, payload, expectedEnd, expectedEuro, expectedBagItem, expectedBrandt] of [
        ['exportado-A', { 'id:local/rpg/aventura': exportedA }, 'guardada', '€ 4', '1 × Vermessungskompass B 17', /bei Ihnen bleibt/],
        ['exportado-B', { 'id:local/rpg/aventura': exportedB }, 'vendida', '€ 8', '1 × Anstecknadel', /Kompass ist verkauft/],
        ['fixture-A', loadFixture('rota-a-investigacao').localStorage, 'guardada', '€ 4', '1 × Vermessungskompass B 17', /bei Ihnen bleibt/],
        ['fixture-B', loadFixture('rota-b-compra').localStorage, 'vendida', '€ 8', '1 × Anstecknadel', /Kompass ist verkauft/],
      ]) {
        await withContext(browser, {}, async ({ page, errors }) => {
          await seedStorageOnce(page, payload)
          await page.goto(url)
          await openFairShortcut(page)
          await page.getByLabel('Carteira').getByText(expectedEuro).waitFor()
          await click(page, 'Bolsa')
          await page.getByText(expectedBagItem).waitFor()
          await click(page, 'Conversar com Brandt')
          await page.getByText(expectedBrandt).first().waitFor()
          const restored = await readSave(page)
          assert.equal(restored.runs['feira-bussola'].no, expectedEnd, `Restauração ${label} deve preservar o fim ${expectedEnd}`)
          assertNoPageErrors(errors)
        })
      }

      return 'Rotas A (investigação grátis), B (compra € 4) e C (troca do broche) verificadas em contextos isolados, com exportação e restauração fiel em novos contextos.'
    },
  },
  {
    id: 'destinos-distintos',
    numero: 3,
    titulo: 'Dois destinos distintos na praça 3D (exposta × vendida), posse e retorno ao NPC',
    webgl: true,
    async run({ browser, url, captureDir }) {
      const memories = []
      const runDestination = async ({ action, endId, expectVisible, expectPlazaLine, expectChatLine, captureName, checkBag }) => {
        await withContext(browser, { viewport: { width: 820, height: 560 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, async ({ page, errors }) => {
          await enterPlaza3D(page, url)
          await walkToBrandt(page)
          await click(page, 'Visitar a feira')
          const dialog = page.getByRole('dialog', { name: 'A feira das descobertas' })
          await dialog.waitFor()
          await dialog.getByRole('button', { name: /Receber o estojo/ }).click()
          await dialog.getByRole('button', { name: /Trocar o broche/ }).click()
          await playWorkbench(page)
          await dialog.getByRole('button', { name: action }).click()
          await dialog.getByRole('button', { name: 'Bolsa', exact: true }).click()
          await checkBag(page)
          await dialog.getByRole('button', { name: 'Conversar com Brandt', exact: true }).click()
          await dialog.getByText(expectChatLine).first().waitFor()
          await dialog.getByRole('button', { name: 'Diário', exact: true }).click()
          await dialog.getByRole('button', { name: 'Voltar à praça', exact: true }).click()

          await page.waitForFunction(
            want => {
              const scenes = window.fairScenes || []
              for (let i = scenes.length - 1; i >= 0; i--) {
                const obj = scenes[i].getObjectByName('B 17')
                if (obj) return obj.visible === want
              }
              return false
            },
            expectVisible,
            { timeout: 30_000 },
          )

          // Reencontra Herr Brandt na praça (já próximo à banca) e confere a fala diferente por destino.
          const talkBtn = page.locator('.hud-balloon-a').filter({ hasText: 'Falar' })
          await talkBtn.waitFor({ state: 'visible', timeout: 25_000 })
          await talkBtn.click()
          await page.getByText(expectPlazaLine).first().waitFor({ timeout: 25_000 })
          // Aguarda o texto terminar de digitar (classe .tap) sem clicar em palavras (o que abriria o WordSheet).
          await page.locator('.hud-balloon-t.tap').waitFor({ state: 'visible', timeout: 15_000 }).catch(() => {})
          memories.push(await page.getByText(expectPlazaLine).first().innerText())
          await saveCapture(page, captureDir, captureName)

          const saved = await readSave(page)
          assert.equal(saved.runs['feira-bussola'].no, endId)
          assert.equal(await getExhibitVisibility(page), expectVisible)
          assertNoPageErrors(errors)
        })
      }

      await runDestination({
        action: /Ceder a bússola/,
        endId: 'exposta',
        expectVisible: true,
        expectPlazaLine: /Heute früh stand ein Junge vor Ihrer Vitrine/,
        expectChatLine: /Seit der Kompass in der Ausstellung liegt/,
        captureName: 'praca-exposta.png',
        async checkBag(page) {
          await page.getByRole('listitem')
            .filter({ hasText: '1 × Ausstellungskatalog' })
            .filter({ hasText: /Banca de Herr Brandt · Münsterplatz/ })
            .waitFor()
          const s = await readSave(page)
          assert.equal(s.inv.items['catalogo-b17'], 1)
          assert.equal(s.inv.items['bussola-b17'], undefined)
          assert.equal(s.inv.items.euro, undefined)
          assert.equal(s.provenance['catalogo-b17']?.quest, 'feira-bussola')
        },
      })

      await runDestination({
        action: /Aceitar a oferta de € 8/,
        endId: 'vendida',
        expectVisible: false,
        expectPlazaLine: /Die Käuferin hat mir ihre Wanderkarte gezeigt/,
        expectChatLine: /Der Kompass ist verkauft/,
        captureName: 'praca-vendida.png',
        async checkBag(page) {
          await page.getByText('8 × Euro').waitFor()
          const s = await readSave(page)
          assert.equal(s.inv.items.euro, 8)
          assert.equal(s.inv.items['bussola-b17'], undefined)
          assert.equal(s.inv.items['catalogo-b17'], undefined)
          assert.equal(s.provenance.euro, undefined)
        },
      })

      assert.equal(new Set(memories).size, 2, 'Brandt deve dizer falas diferentes na praça para exposta × vendida')
      return 'Destinos exposta (vitrine B 17 visível + catálogo + fala da exposição) e vendida (vitrine vazia + € 8 + fala da compradora) verificados na praça 3D.'
    },
  },
  {
    id: 'alternativa-25d',
    numero: 4,
    titulo: 'Alternativa 2.5D com --disable-webgl e com o botão 2.5D',
    webgl: 'both',
    async run({ browserNoWebgl, browserWebgl, url, captureDir }) {
      // 4A: sem WebGL (--disable-webgl) cai automaticamente em 2.5D com acesso à Feira e a Brandt (inclusive pela âncora na lista 2.5D).
      await withContext(browserNoWebgl, { viewport: { width: 390, height: 844 } }, async ({ page, errors }) => {
        await page.goto(url)
        await click(page, 'Campanha')
        await page.getByText(/sem WebGL|Mostrando a cidade 2\.5D/i).waitFor()
        assert.equal(await button(page, '2.5D').getAttribute('aria-pressed'), 'true')
        await button(page, 'Visitar a feira das descobertas').waitFor()
        await saveCapture(page, captureDir, 'alternativa-25d.png')
        await page.getByText('Lista de prédios e desafios').click()
        const brandtRow = page.getByRole('listitem').filter({ hasText: /Herr Brandt:/ })
        await brandtRow.waitFor()
        await brandtRow.getByRole('button', { name: 'Ir', exact: true }).click()
        await page.getByRole('dialog', { name: 'A feira das descobertas' }).waitFor()
        await click(page, 'Conversar com Brandt')
        await page.getByLabel('Sua fala').fill('Was heißt B 17?')
        await click(page, 'Dizer')
        await page.getByText(/Inventarnummer/).first().waitFor()
        assertNoPageErrors(errors)
      })

      // 4B: com WebGL ligado, alterna pelo botão 2.5D, persiste após reload e acessa Feira + Brandt.
      await withContext(browserWebgl, { viewport: { width: 820, height: 560 }, isMobile: false, hasTouch: true }, async ({ page, errors }) => {
        await page.goto(url)
        await click(page, 'Campanha')
        await button(page, '2.5D').waitFor({ timeout: 30_000 })
        await click(page, '2.5D')
        assert.equal(await button(page, '2.5D').getAttribute('aria-pressed'), 'true')
        assert.equal(await page.evaluate(() => localStorage.getItem('idiomas.campanha.vista')), '2d')
        await page.reload()
        await click(page, 'Campanha')
        assert.equal(await button(page, '2.5D').getAttribute('aria-pressed'), 'true')
        await click(page, 'Visitar a feira das descobertas')
        await page.getByRole('dialog', { name: 'A feira das descobertas' }).waitFor()
        await click(page, 'Conversar com Brandt')
        await page.getByLabel('Sua fala').fill('Was heißt B 17?')
        await click(page, 'Dizer')
        await page.getByText(/Inventarnummer/).first().waitFor()
        assertNoPageErrors(errors)
      })

      return 'Acesso à Feira e a Herr Brandt confirmado tanto no fallback --disable-webgl quanto pelo botão 2.5D (com persistência após recarga).'
    },
  },
  {
    id: 'a0-com-ajuda',
    numero: 5,
    titulo: 'Perfil alemão A0 com escada de ajuda e Traduzir → registro assistido, nunca produção',
    webgl: false,
    async run({ browser, url, captureDir }) {
      return withContext(browser, {}, async ({ page, errors }) => {
        await seedStorageOnce(page, {
          'id:local/global': {
            current: 'de',
            minutes: 60,
            langs: { de: { status: 'focus', level: 'A0' } },
          },
          'id:local/l-de': {
            level: 'A0',
            minutes: 30,
            newPerDay: 10,
            retention: 0.9,
            examDate: '',
            series: { title: 'Diagnose: Gründer', folge: 1, summary: '' },
            gaps: {},
            gapEx: [],
            analysis: null,
          },
        })
        await page.goto(url)
        await openFairShortcut(page)
        // Verifica microcopy alemã do nível A0 (diferente de B1).
        await page.getByText(/Mein Kompass\. Sehen Sie den Sprung im Glas\?/).waitFor()
        await click(page, /Receber o estojo/)
        await click(page, /Virar a ficha/)
        await page.getByText('B 17. Öffnung: 38 mm.').waitFor()

        // Escada completa de ajuda (níveis 1 a 5): nível 4 já revela tradução.
        for (const expectedHint of [
          /extremidades da linha/,
          /passa pelo centro/,
          /descreve só a medida/,
          /Öffnung é a abertura/,
          /Anote 38 mm/,
        ]) {
          await click(page, 'Pedir uma pista')
          await page.getByText(expectedHint).waitFor()
        }
        await page.getByText('B 17. Abertura de 38 mm.').waitFor()
        await saveCapture(page.getByRole('dialog'), captureDir, 'a0-ajuda.png')
        await click(page, /Guardar a medida/)

        // No caderno, usa o botão Traduzir explicitamente.
        await click(page, /Procurar B 17/)
        await page.getByText('B 17, Kompass: flaches Glas. Taschenuhr: gewölbtes Glas.').waitFor()
        await click(page, 'Traduzir')
        await page.getByText('B 17, bússola com vidro plano. Relógio de bolso com vidro curvo.').waitFor()
        await click(page, /Guardar a anotação/)

        // Acerta de primeira (sem erro), provando que ajuda + Traduzir sozinhos já classificam como assistida.
        await click(page, /Comparar as três/)
        await click(page, '38 mm · flach')
        await button(page, /Puxar o calço/).waitFor()

        // Conversa com Brandt em A0: fala lenta ativa por padrão e texto A0; conversar não fabrica evento de produção.
        await click(page, 'Conversar com Brandt')
        assert.equal(await button(page, 'Fala lenta').getAttribute('aria-pressed'), 'true')
        await page.getByText(/Hier lag der Kompass/).waitFor()
        await click(page, 'Tradução')
        await page.getByText(/A bússola ficava aqui/).waitFor()
        await page.getByLabel('Sua fala').fill('Was heißt B 17?')
        await click(page, 'Dizer')
        await page.getByText(/Am Rand steht B 17/).first().waitFor()

        const flushed = await waitForFlushedDeEvents(page, 1, 'feira-bussola', 12_000, 'feira-bussola/separar-vidro')
        const fairEvents = flushed.filter(e => e.meta?.rpg === 'feira-bussola')
        const readingEvents = fairEvents.filter(e => e.item === 'feira-bussola/separar-vidro')
        const fallbackEvents = fairEvents.filter(e => e.item === 'feira-bussola/conversa-brandt')
        assert.equal(readingEvents.length, 1, 'Deve registrar exatamente 1 evento W01 para separar-vidro')
        assert.equal(readingEvents[0].modality, 'read', 'Seleção na feira nunca pode virar produção (speak/write)')
        assert.equal(readingEvents[0].result, 'done')
        assert.equal(readingEvents[0].hints, 1)
        assert.equal(readingEvents[0].cefr, 'A0')
        assert.equal(readingEvents[0].meta?.tipo, 'assistida')
        assert.equal(readingEvents[0].meta?.categoria, 'ajuda')
        assert.equal(readingEvents[0].meta?.formato, 'selecao')
        for (const ev of fallbackEvents) {
          assert.equal(ev.modality, 'read', 'Fallback da conversa nunca pode virar produção')
          assert.equal(ev.meta?.categoria, 'fallback')
          assert.equal(ev.meta?.tipo, 'fallback')
        }
        assert.equal(
          readingEvents.length + fallbackEvents.length,
          fairEvents.length,
          'Eventos da feira em A0 devem ser apenas leitura assistida e fallback da conversa',
        )
        const allDe = await readDeEvents(page)
        for (const ev of allDe.filter(e => e.item === 'feira-bussola/conversa-brandt')) {
          assert.equal(ev.modality, 'read', 'Fallback da conversa nunca pode virar produção')
          assert.equal(ev.meta?.categoria, 'fallback')
          assert.equal(ev.meta?.tipo, 'fallback')
        }
        assert.equal(
          allDe.some(e => e.modality === 'speak' || e.modality === 'write' || e.meta?.categoria === 'producao'),
          false,
          'Nunca registrar produção sem fala/escrita validada',
        )
        assert.equal(allDe.some(e => e.kind === 'review'), false, 'Feira não deve fabricar revisão FSRS')
        assertNoPageErrors(errors)
        return `Perfil A0 usou escada de ajuda 1–5 e Traduzir; W01 registrou 1 leitura assistida (cefr=A0, hints=1, categoria=ajuda) e ${fallbackEvents.length} fallback(s) de conversa, zero produção e zero FSRS.`
      })
    },
  },
  {
    id: 'zero-euros-ausente',
    numero: 6,
    titulo: 'Carteira zerada + rota sem NPC na Feira + visitante sazonal ausente no relógio',
    webgl: false,
    async run({ browser, url }) {
      // Parte A: € 0 + rota que não depende de Herr Brandt nem de Herr Meier (conforme validate.ts).
      await withContext(browser, {}, async ({ page, errors }) => {
        await page.goto(url)
        await openFairShortcut(page)
        await page.getByLabel('Carteira').getByText('€ 0').waitFor()
        // Rota sem herr-brandt: autorização presa à alça.
        await click(page, /Retirar o estojo com a autorização/)
        const buyBtn = button(page, /Comprar o visor/)
        assert.equal(await buyBtn.isDisabled(), true, 'Com € 0, Comprar o visor deve ficar desabilitado')
        await page.getByText(/Frau Yilmaz paga € 8/).waitFor()
        assert.equal(await button(page, 'Abrir O mapa da feirante').isDisabled(), false, 'Com € 0 em pecas, atalho para O mapa da feirante deve estar acessível mesmo em 2.5D')
        assert.equal(await button(page, /Trocar o broche/).isDisabled(), false, 'Troca deve permanecer disponível com € 0')
        // Rota sem herr-meier e sem euros: ficha + caderno + gavetas + separar-vidro.
        await click(page, /Virar a ficha/)
        await click(page, /Guardar a medida/)
        await click(page, /Procurar B 17/)
        await click(page, /Guardar a anotação/)
        await click(page, /Comparar as três/)
        await click(page, '38 mm · flach')
        await playWorkbench(page)
        await click(page, /Guardar a bússola/)
        await page.getByText(/leva a bússola/).waitFor()
        const saved = await readSave(page)
        assert.equal(saved.runs['feira-bussola'].terminada, true)
        assert.equal(saved.inv.items.euro, undefined)
        assert.equal(saved.inv.items['bussola-b17'], 1)
        assert.equal(saved.inv.items['broche-feira'], 1)
        assertNoPageErrors(errors)
      })

      // Parte B: visitante sazonal ausente (Toni Wehrle fora do Weihnachtsmarkt, em 15/07/2026) via banca do relógio.
      await withContext(browser, {}, async ({ page, errors }) => {
        await page.clock.install({ time: new Date('2026-07-15T12:00:00') })
        await page.goto(url)
        await openFairShortcut(page)
        await click(page, 'Visitar a banca do relógio cuco')
        await page.getByRole('dialog', { name: 'O relógio cuco do Herr Brandt' }).waitFor()
        await click(page, 'Cidade')
        await page.getByText(/Toni Wehrle.*fora da cidade; volta no Mercado de Natal/).waitFor()
        await click(page, 'Diário')
        // Rota sem Herr Brandt no relógio: ler o bilhete no balcão.
        await click(page, /Ler o bilhete no balcão/)
        await click(page, 'Ele volta já; o relógio é seu se funcionar até a exposição')
        await click(page, 'Continuar')
        await click(page, /Ir ao mercado de Natal/)
        const toniBuy = button(page, /Comprar um cuco \(12 €\)/)
        assert.equal(await toniBuy.isDisabled(), true, 'Fora do Mercado de Natal, Toni Wehrle deve ficar bloqueado')
        await page.getByText(/Toni Wehrle não está aqui agora/).first().waitFor()
        // Reprise opcional existe sem softlock; primeiro confirma conclusão sem o visitante (oficina da Frau Sommer).
        await button(page, /Visitar o Mercado de Natal em reprise/).waitFor()
        await click(page, /Voltar ao antiquário/)
        await click(page, /Levar o relógio à oficina da Frau Sommer/)
        await click(page, /Seguir o manual ilustrado/)
        await click(page, /Pedir à Frau Sommer um cuco simples/)
        await click(page, /Montar com o cuco simples/)
        await click(page, /Guardar o relógio na estante/)
        await page.getByText(/Missão concluída/).waitFor()
        assertNoPageErrors(errors)
      })

      return '€ 0 desabilitou compra mantendo troca/investigação (rota sem NPCs concluída); visitante Toni Wehrle ausente em julho bloqueou sua banca sem impedir conclusão.'
    },
  },
]
