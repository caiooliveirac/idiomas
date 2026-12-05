# W22 · PWA de verdade: estudo offline, atualização segura, iPhone e lembrete (2026-12-04)

Pedido do Caio (issue #126): o site idiomas.mnrs.com.br vira PWA de verdade. O ícone e o manifest já entraram no #125. Decisão: D-88. Ideias: I-175 a I-180. Desenho e alternativas descartadas: [docs/missoes/issue-126/t1.md](../missoes/issue-126/t1.md).

Só o site ganha service worker. O Artifact é o mesmo bundle, mas nunca registra o SW (item 5 da issue).

## Onde está hoje (main em 716f397)

| Peça | Hoje | Problema para o PWA |
|---|---|---|
| Shell | `dist/index.html` único (JS e CSS embutidos), 2,1 MB (650 KB gzip), servido com `no-store` | baixa tudo a cada abertura e não abre sem rede |
| `manifest.webmanifest` e ícones | caem no ramo genérico do `static.mjs`: `immutable` por 1 ano e `application/octet-stream` | manifest novo não chega; o tipo MIME está errado |
| `sw.js` | não existe; o fallback do `static.mjs` devolveria `index.html` | |
| Pacotes `/lang/<c>.json` e `.lex.json` | `max-age=86400`; a página usa `fetch(…, {cache:'force-cache'})` | o cache HTTP do navegador não garante nada offline |
| `/audio/…`, `/media/corpus/…` | arquivo inteiro com 200; o servidor não entende `Range` | Safari pede `Range: bytes=0-1` ao tocar áudio |
| `/world/…` | `max-age=604800`; kit de ~4 MB e pacote HD de `IDIOMAS_WORLD_DIR` | pesado; não pode entrar inteiro no cache |
| Fontes | `fonts.googleapis.com` (CSS) e `fonts.gstatic.com` (woff2), `display=swap` | o `<link>` sem `crossorigin` gera resposta opaca, que o Chrome conta como ~7 MB na cota |
| Fila offline | `events.ts`: fila em `localStorage`, flush idempotente por id. `sync.ts`: caminhos sujos, rodada idempotente, nova tentativa em `online`, `visibilitychange` e a cada 90 s | o estado do sync (`dirty`) é gravado com 800 ms de atraso; se o iPhone matar o app nessa janela, a marca de "sujo" se perde |
| Login | Cloudflare Access na frente do site (D-75); `/mcp` e `/health` em bypass | com a sessão vencida, qualquer `fetch` volta como redirecionamento para a tela de login |

## Desenho (resumo da D-88)

### 1. Service worker escrito à mão, gerado no build

- Fonte em TypeScript: `src/sw/policy.ts` (puro: rota → estratégia, LRU, `Range`, o que pode ir para o cache), `src/sw/handlers.ts` (estratégias com `caches`, `fetch` e índice injetados, testáveis no Node) e `src/sw/sw.ts` (só os listeners).
- `scripts/sw.mjs` roda depois do `vite build`. (1) Calcula `VER = <commit>-<sha256(dist/index.html)[0..10]>`. (2) Insere `<meta name="idiomas-build" content="VER">` no `dist/index.html`. (3) Compila `src/sw/sw.ts` com a API `build()` do próprio Vite (lib, `iife`, sem dependência nova) para `dist/sw.js`, com `__SW_VERSION__ = VER`. O `build` do `package.json` vira `vite build && node scripts/sw.mjs && node scripts/artifact.mjs`.
- Um rebuild do mesmo commit e conteúdo não pede atualização. Para manter o horário real no rodapé (D-86), o Vite emite um marcador estável e o pós-build insere o horário do HTML depois de calcular o hash. O `sw.js` muda de bytes junto com o `index.html`, e é isso que dispara a atualização no navegador.
- Na instalação, o SW baixa `/` com `cache: 'reload'`. Só grava se o `<meta name="idiomas-build">` do HTML bater com a própria `VER`. Se não bater (deploy no meio, página de login do Cloudflare Access), a instalação falha e o navegador tenta de novo depois. O meta é conferido em vez do hash do corpo porque o Cloudflare pode reescrever o HTML.
- Workbox foi descartado: `workbox-expiration` limita por número de entradas e idade, não por MB. Além disso, `vite-plugin-pwa` traz `workbox-build` e dezenas de dependências para um SW de ~300 linhas.

### 2. Caches

| Cache | O que guarda | Estratégia | Teto | Despejo |
|---|---|---|---|---|
| `idiomas-shell-<VER>` | `/` (o `index.html`), `/manifest.webmanifest`, ícones do manifest, `/apple-touch-icon.png` | pré-cache no `install`; navegação cache-first | — (~3 MB) | caches `idiomas-shell-*` de outra versão saem no `activate` |
| `idiomas-fontes-v1` | CSS de `fonts.googleapis.com` e woff2 de `fonts.gstatic.com` | CSS stale-while-revalidate; woff2 cache-first (a URL é versionada) | 30 MB | LRU |
| `idiomas-lang-v1` | `/lang/<c>.json`, `/lang/<c>.lex.json`, `/audio/<xx>/human.json` | cache-first enquanto a entrada tiver a `VER` atual. Depois de uma atualização, a primeira leitura vai à rede e, offline, usa a cópia antiga | 60 MB (25 idiomas × ~1,2 MB cabem) | LRU |
| `idiomas-audio-v1` | `/audio/**/*.mp3`, `/media/corpus/**` | cache-first, só o que o aluno tocou; `Range` respondido do cache | 60 MB; arquivo acima de 2 MB não entra | LRU |
| `idiomas-mundo-v1` | `/world/**` (kit `.glb`, texturas, HDR, `manifest.json` do HD) | cache-first, só o que a Campanha abriu | 150 MB; arquivo acima de 30 MB não entra | LRU |
| `idiomas-meta-v1` | `/__sw/agenda.json` e `/__sw/lembrete.json`, escritos pela página para o lembrete | só a página escreve; o SW lê | 1 entrada cada | — |

- **Índice LRU.** Fica no IndexedDB `idiomas-sw`, store `lru`, com chave na URL e valor `{cache, bytes, at}`. `bytes` vem do `content-length` ou do `blob().size`. `at` é atualizado no acerto, no máximo uma gravação por URL a cada 10 min. Depois de cada `put`, sai a entrada mais antiga até o cache ficar abaixo do teto.
- **Cota.** Se `navigator.storage.estimate().quota` for menor que 600 MB, os tetos de fontes, áudio e mundo caem na proporção `quota / 600 MB`, com piso de 10 MB cada. Se um `put` der `QuotaExceededError`, o cache em questão cai para 50 % do teto e a resposta segue sem cache. A página pede `navigator.storage.persist()` uma vez, só no modo instalado (`display-mode: standalone`). Na primeira instalação, a página repassa ao SW as URLs de fontes e pacotes já solicitadas antes de ganhar controle.
- **Só entra no cache** uma resposta `ok`, com `status 200`, `!redirected`, `type` `basic` (ou `cors` nas fontes) e `content-type` esperado: `text/html` no shell, `json` em `lang` e `meta`, `audio/*` (ou `octet-stream` do corpus) no áudio, e `model/*`, `image/*` ou `json` no mundo. A tela de login do Cloudflare Access, um 206 parcial e uma resposta opaca nunca entram.
- **Fontes sem resposta opaca.** O CSS do Google é pedido em modo `no-cors` porque o `<link>` não tem `crossorigin`. O SW busca a mesma URL com `mode: 'cors', credentials: 'omit'`. A resposta CORS serve ao pedido `no-cors` e entra no cache sem o preenchimento de ~7 MB de resposta opaca. O `index.html` não muda.

### 3. Rotas

| Rota | O que o SW faz |
|---|---|
| Navegação para `/` ou `/index.html` (qualquer query, como `?aba=…`) | shell do cache atual. Sem cache: rede |
| Navegação com `?entrar` | só rede: escape para refazer o login do Cloudflare Access |
| Navegação para qualquer outro caminho (ex.: `/audio/de/` da D-76) | só rede, sem `respondWith` |
| `/manifest.webmanifest`, ícones | shell (cache-first); a rede renova na próxima versão |
| `/lang/*`, `/audio/<xx>/human.json` | `idiomas-lang-v1` |
| `/audio/**/*.mp3`, `/media/corpus/**` | `idiomas-audio-v1` (com `Range`) |
| `/world/**` | `idiomas-mundo-v1` |
| `fonts.googleapis.com`, `fonts.gstatic.com` | `idiomas-fontes-v1` |

**Nunca passam pelo SW.** Nesses casos, sem `respondWith`, o navegador segue sozinho:
- qualquer método diferente de `GET`;
- `/api/*`, incluindo `/api/sync`, `/api/speak` e `/api/corpus/*`;
- `/mcp` e `/mcp/*`;
- `/health` e `/sw.js`;
- pedido com cabeçalho `Authorization`;
- qualquer outra origem: os mp3 de Forvo, Wikimedia, Tatoeba, Shtooka e dictionaryapi.dev que o `/api/speak` aponta. As D-80, D-82 e D-87 dizem que não se copia esse arquivo, e ele também seria resposta opaca;
- `/audio/**` que não é mp3 nem `human.json`, como as páginas HTML do teste de ouvido.

**Range.** Para um pedido com `Range` (Safari, `<audio>`), o SW procura a URL sem `Range` no cache. Se ela não estiver, baixa o arquivo inteiro sem o cabeçalho, grava se couber e então responde `206` com `Content-Range` e `Content-Length`, recortando o blob. `bytes=a-`, `bytes=a-b` e `bytes=-n` são aceitos. Um intervalo fora do arquivo responde `416`. Uma resposta `206` da rede nunca vai para o cache. O servidor também passa a entender `Range` em `/audio` e `/media`, porque o Safari sem SW (primeira visita) também pede.

### 4. Fila offline: o que já existe e o que falta

Já cobre, sem mudar `events.ts` nem `src/contracts`:
- Revisar offline grava o card no `localStorage` (`store`) e o evento na fila `id:evq:<uid>`. O flush do `events.ts` grava no próprio `localStorage` (no site, o `db` é local) e não depende de rede.
- O gancho de gravação do `store` marca o caminho como sujo no `sync.ts`. A rodada falha offline e o caminho continua sujo. `online`, `visibilitychange` (visível) e o intervalo de 90 s tentam de novo.
- Não duplica: evento une por id (`mergeEvents` e `syncMerge` no servidor), e card funde pelo número de revisões. Mandar a mesma rodada duas vezes é inofensivo (ciclos 2 e 4 da W19).
- O SW não toca em `POST /api/sync`. Não há reenvio de corpo pelo SW nem Background Sync de pedidos: a fila mora no `localStorage`, que o SW não lê, e quem decide o que mandar é o `SyncEngine`.

Integração da parte A:
- Gravar o estado do sync (`dirty`) na hora em `pagehide` e em `visibilitychange → hidden`, além do atraso de 800 ms. No iPhone, o sistema mata o app suspenso e a marca de sujo se perderia. O card ficaria só no aparelho até a próxima gravação do mesmo caminho.
- Tentar a rodada em `pageshow` com `persisted` (volta do bfcache, comum no iOS instalado).
- Quando o SW ativar uma versão nova, ele avisa a página por `postMessage({type:'sw-ativo', ver})`. A página não sincroniza por causa disso; o aviso serve só à UI da parte B.
- Rodada que falha com `navigator.onLine === true` e `TypeError` (redirecionamento do Cloudflare Access barrado por CORS) ganha `syncStatus.code === 'login'`. Assim o painel mostra "Sessão do site expirou: toque para entrar", que navega para `/?entrar` (parte B mostra).

`events.ts` e `src/contracts/**` não mudam. Se a parte A achar que precisa mudar, para e registra o motivo aqui antes, porque o PR passa a seguir a D-43.

### 5. Atualização segura

1. `src/lib/pwa.ts` registra `/sw.js` (escopo `/`) depois do `load`. Na abertura, em `visibilitychange → visible` (no máximo uma vez a cada 30 min) e a cada 60 min com a aba visível, chama `registration.update()`.
2. O SW novo instala e fica em `waiting`. Ele nunca chama `skipWaiting()` sozinho. Na primeira instalação (sem `controller`) não há aviso, e o `activate` faz `clients.claim()`.
3. `pwa.ts` expõe `onUpdate(cb)` com `{atual, nova}` (o meta da página e a `VER` do SW novo, pedida por `postMessage`). A faixa da parte B diz "Nova versão. Toque para atualizar."
4. Tocar na faixa chama `applyUpdate()`:
   - se há sessão em andamento (`sessionGuard.busy()`, parte B), a faixa vira "Atualizo quando você terminar esta sessão", e a atualização roda quando a última sessão fechar e o aluno estiver fora dela;
   - antes de recarregar: `await flushEvents()`, `await db.idle()`, gravação imediata do estado do sync, rascunho de texto do Falar e escrever já no `store`. A aba atual fica no `#hash`, que `go()` já mantém;
   - `postMessage({type:'SKIP_WAITING'})` para o SW em `waiting`. Ao receber `controllerchange`, só a aba que pediu recarrega (marca em `sessionStorage`). As outras abas mostram "Versão nova ativa; recarregue quando terminar" e não recarregam.
5. Nunca recarrega sozinho. Nada de `skipWaiting` no `install`, nem de `location.reload()` sem o toque do aluno.
6. Como o shell é um arquivo só (o `three` também vai embutido), uma aba antiga controlada pelo SW novo não pede pedaço de JS que sumiu. O risco de versão misturada é só de dado (pacote novo numa tela velha), e o formato do pacote é validado (`validPack`).

**Desligar em emergência.** `/?sw=0` desregistra o SW e apaga os caches `idiomas-*` na própria página. Para todos os aparelhos, publicar um `sw.js` que, no `activate`, apaga os caches, chama `registration.unregister()` e recarrega os clientes com `sw=0` na URL para impedir um novo registro (`scripts/sw-kill.js`, guardado no repositório e não usado no build).

### 6. Artifact e servidor

- `pwa.ts` só registra quando todas as condições abaixo valem. Teste unitário com cada caso:
  - não há `globalThis.claude` (Artifact);
  - não há `window.__IDIOMAS_KIT`;
  - `window.top === window`;
  - `isSecureContext`;
  - `location.protocol` é `https:` ou o host é `localhost`/`127.0.0.1`;
  - `'serviceWorker' in navigator`;
  - não há `?sw=0`.
- `scripts/artifact.mjs` tira do `artifact.html` o `<link rel="manifest">` e os `apple-touch-startup-image`, que lá não servem. Teste: o `artifact.html` não tem `rel="manifest"` nem `/sw.js` fora do código guardado pela condição.
- `server/static.mjs`:
  - `/sw.js`: `text/javascript; charset=utf-8`, `Cache-Control: no-cache`, `Service-Worker-Allowed: /`. Se `dist/sw.js` não existir, responde 404, não o `index.html`;
  - `/manifest.webmanifest`: `application/manifest+json`, `no-cache`;
  - ícones e telas de abertura (`/icone-*.png`, `/apple-touch-icon.png`, `/splash/*`, `/atalhos/*`): `public, max-age=86400`, porque o nome não tem hash;
  - `index.html` continua `no-store` (o SW usa `cache: 'reload'` mesmo assim);
  - `Range` (`206`, `416`, `Accept-Ranges: bytes`) em `/audio/**/*.mp3` e `/media/**`.

### 7. iPhone

- `<meta name="mobile-web-app-capable" content="yes">` e `<meta name="apple-mobile-web-app-capable" content="yes">`. O iOS 16.4+ lê o manifest; a meta antiga cobre o iOS 15.
- `<meta name="apple-mobile-web-app-status-bar-style" content="default">`. Com `black-translucent`, o texto da barra fica branco sobre o fundo claro (`#fbf9f4`) e some. `default` não põe conteúdo embaixo da barra e o cabeçalho já usa `env(safe-area-inset-top)`. Gatilho: se o Caio quiser tela cheia, `black-translucent` com uma faixa na cor do tema.
- `apple-touch-startup-image` em retrato, claro (`#fbf9f4`) e escuro (`#141310`), com o ícone no centro a 28 % da largura. Os tamanhos estão na tabela abaixo. Paisagem e iPad ficam de fora (gatilho: o Caio usar o iPad).

| Pontos CSS × DPR | PNG | Aparelhos |
|---|---|---|
| 440×956 @3 | 1320×2868 | 16 Pro Max, 17 Pro Max |
| 430×932 @3 | 1290×2796 | 14 Pro Max, 15 Plus/Pro Max, 16 Plus |
| 428×926 @3 | 1284×2778 | 12/13 Pro Max, 14 Plus |
| 420×912 @3 | 1260×2736 | iPhone Air (conferir na parte B) |
| 414×896 @3 | 1242×2688 | XS Max, 11 Pro Max |
| 414×896 @2 | 828×1792 | XR, 11 |
| 402×874 @3 | 1206×2622 | 16 Pro, 17, 17 Pro |
| 393×852 @3 | 1179×2556 | 14 Pro, 15, 15 Pro, 16 |
| 390×844 @3 | 1170×2532 | 12, 13, 14, 16e |
| 375×812 @3 | 1125×2436 | X, XS, 11 Pro, 12/13 mini |
| 375×667 @2 | 750×1334 | 8, SE 2.ª e 3.ª |

- São 22 PNG em `public/splash/<w>x<h>-<claro|escuro>.png`, gerados por `scripts/pwa/splash.mjs` com o `magick` do ImageMagick (já usado no repositório; nenhuma dependência npm nova) e commitados. A paleta é indexada, com meta de < 60 KB cada e < 1 MB no total. Cada `<link>` tem `media="screen and (device-width: Wpx) and (device-height: Hpx) and (-webkit-device-pixel-ratio: R) and (orientation: portrait) and (prefers-color-scheme: light|dark)"`.
- **Armazenamento separado.** No iPhone, o app instalado tem `localStorage` próprio, diferente do Safari. A primeira abertura instalada não tem o token do sync. Se `display-mode: standalone` e não há token, o Hoje mostra um aviso único "Cole o token em Progresso › Sincronização para trazer seu progresso", e a primeira rodada só puxa (W19, ciclo 3).

### 8. Atalhos do manifest

```json
"shortcuts": [
  { "name": "Estudar agora", "short_name": "Estudar", "url": "/?aba=estudar", "icons": [{ "src": "/atalhos/estudar-96.png", "sizes": "96x96", "type": "image/png" }] },
  { "name": "Campanha", "url": "/?aba=campanha", "icons": [{ "src": "/atalhos/campanha-96.png", "sizes": "96x96", "type": "image/png" }] },
  { "name": "Mundo 3D", "short_name": "Mundo", "url": "/?aba=mundo", "icons": [{ "src": "/atalhos/mundo-96.png", "sizes": "96x96", "type": "image/png" }] }
]
```

- O `App.tsx` lê `?aba=` uma vez na abertura, depois do boot do idioma:
  - `estudar` abre `cards` se `queueFor()` tem card vencido; se não tem, abre `hoje`, onde está o diretor do dia;
  - `campanha` abre `campanha` com a preferência 3D/2.5D guardada;
  - `mundo` abre `campanha` com a preferência `3d` (grava o `PREF` do `World3D.tsx`).
- Depois troca a URL por `/#<aba>` com `history.replaceState`, para que recarregar não repita o atalho. A aba desconhecida é ignorada. O `#hash` atual continua valendo.
- Os atalhos não existem no iOS (a Apple não lê `shortcuts`). No Android e no desktop, eles aparecem no toque longo e no clique direito.
- O SW serve o shell para `/?aba=…` porque a navegação para `/` ignora a query.

### 9. Lembrete de estudo (em camadas)

Regras comuns:
- o pedido de permissão só sai do toque no botão "Ativar lembrete" em Progresso;
- o aluno escolhe o horário (padrão 19:00, fuso do aparelho);
- só notifica se houver revisão vencida (FSRS, `state !== 'new'` e `due ≤ agora`) em algum idioma estudado;
- no máximo uma notificação por dia;
- o texto vem em português, ex.: "12 revisões esperando · alemão 8, japonês 4";
- o toque na notificação abre `/?aba=estudar`, focando a janela aberta se houver;
- o lembrete não grava evento, não mexe em card, não escreve na caixa de entrada (`docs/agent-api.md`), e nenhum agente externo dispara notificação. A D-52 continua valendo para o E01, que segue pelo `.ics`.

**Camada 1 (entra agora, parte B, sem servidor):**
- A página grava `/__sw/agenda.json` no `idiomas-meta-v1` com o formato `{v:1, at, langs: {de: [due1, due2, …]}}`. São até 500 próximos vencimentos por idioma estudado, em ms. A gravação acontece em `visibilitychange → hidden`, `pagehide` e depois de cada revisão, com atraso de 5 s.
- `/__sw/lembrete.json` guarda `{on, hora, ultimo}`. A preferência fica no aparelho, em `localStorage` `idiomas:lembrete`, porque a permissão também é do aparelho; não vai para o sync.
- O SW conta os vencidos no momento sem ler o `localStorage`. Ele dispara em:
  - **`periodicsync`** (Chromium instalado: Android e desktop). Registro `idiomas-lembrete`, `minInterval` de 1 h. O SW só notifica se `agora ≥ hora de hoje` e `ultimo` não é hoje. A hora é aproximada, porque o navegador decide quando acorda;
  - **página aberta ou em segundo plano**: um `setTimeout` até a hora escolhida chama `registration.showNotification` (desktop com a aba aberta).
- No iPhone, a camada 1 não alcança o app fechado. O painel diz isso e oferece "Adicionar ao calendário": um `.ics` diário na hora escolhida, no padrão da D-52, com o mesmo UID para atualizar. O `.ics` não sabe se há revisão vencida, e o painel avisa.

**Camada 2 (depois, issue própria): Web Push com VAPID**, o único caminho que alcança o iPhone instalado (iOS 16.4+):
- `db/migrations/004_push.sql` com a tabela `push_sub` (endpoint, chaves, hora, fuso, `ultimo`);
- `POST /api/push` com o Bearer do sync, só a partir de toque do aluno;
- chaves VAPID no `.env`;
- agendador a cada 5 min no `static.mjs`, que conta os cards vencidos em `sync_doc` (W19) por idioma e manda o push se `> 0`;
- criptografia `aes128gcm` e JWT VAPID com `node:crypto`, ou o pacote `web-push` se a parte provar que o código próprio é frágil.

A camada 2 fica para depois porque pede migration manual e chave no magalu (fora do auto-promote, D-74), depende de o sync estar ligado no aparelho e manda dado de agenda para um serviço de push da Apple ou do Google. Gatilho: o Caio confirmar o uso do PWA instalado no iPhone e o `.ics` não bastar.

## Checklist

Parte A = núcleo do SW, servidor e testes (t2). Parte B = UI, iPhone, atalhos e lembrete (t3). Parte C = revisão com teste offline real (t4).

### Item 1 da issue: service worker com estudo offline
- [x] (A) `src/sw/policy.ts`: rota → estratégia (tabela da seção 3), `cacheable(resp, kind)`, `parseRange`/`sliceRange`, `evictLru(entradas, teto)`, nomes dos caches e tetos como constantes exportadas
- [x] (A) `src/sw/handlers.ts`: shell cache-first, fontes (CSS SWR em modo CORS, woff2 cache-first), `lang` versionado, áudio e mundo só do que foi aberto com LRU por bytes e teto por arquivo, `Range` com `206`/`416`
- [x] (A) `src/sw/sw.ts`: `install` (pré-cache com conferência do meta), `activate` (apaga `idiomas-shell-*` antigos e `claim`), `fetch`, `message` (`SKIP_WAITING`, `VERSION`), `notificationclick` e `periodicsync` delegando para funções da parte B (`src/sw/lembrete.ts`)
- [x] (A) `scripts/sw.mjs` com `VER`, meta no `index.html` e `dist/sw.js` pela API `build()` do Vite; o `build` do `package.json` roda o passo; `scripts/sw-kill.js` guardado
- [x] (A) `src/lib/pwa.ts`: guarda do Artifact, registro, `update()` periódico, `onUpdate`, `applyUpdate` (com o gancho `beforeReload` da parte B), `/?sw=0`, `storage.persist()` no modo instalado
- [x] (A) `src/main.tsx`: chamar `registerPwa()` (uma linha)
- [x] (A) `server/static.mjs`: cabeçalhos do `sw.js`, do manifest, dos ícones e das telas; 404 sem `sw.js`; `Range` em `/audio` e `/media`
- [x] (A) `sync.ts`: estado do sync gravado na hora em `pagehide`/`hidden`, rodada em `pageshow` persistido, código `login`
- [x] (A) Testes vitest: `policy.test.ts` (cada linha da tabela de rotas, incluindo as excluídas), `handlers.test.ts` com `caches`/`fetch` falsos (shell offline, sem cache de opaca/redirecionada/206/login, LRU por bytes, `Range`, `lang` renovado após versão nova), `pwa.test.ts` (não registra no Artifact, em iframe, em http), `sync.test.ts` (offline mantém sujo; volta da rede manda uma vez; a mesma revisão mandada duas vezes não duplica), teste do servidor para `Range` e cabeçalhos
- [x] (A) `scripts/pwa/offline-e2e.mjs` (Chromium do Playwright via `npx -p playwright-core`, fora do `npm run check`): servir o build pelo `static.mjs`, abrir, esperar o SW, ficar offline, recarregar, revisar um card, voltar a rede e conferir que a rodada mandou o evento uma vez; capturas em `docs/evidencias/`

### Item 2 da issue: atualização segura
- [x] (B) `src/lib/sessionGuard.ts`: `hold(chave)`/`release(chave)`/`busy()`/`onIdle(cb)`; `Cards`, `Train`, `Missions`, `Produce` e a missão embutida no `World3D` seguram durante a sessão
- [x] (B) `src/views/UpdateBanner.tsx`: "Nova versão. Toque para atualizar.", estado "Atualizo quando você terminar esta sessão" e aviso para as outras abas; montado no `App.tsx`
- [x] (B) `beforeReload`: `flushEvents`, `db.idle`, estado do sync, rascunho do Falar e escrever; teste de que nada recarrega sem toque

### Item 3 da issue: iPhone e atalhos
- [x] (B) `index.html`: metas `mobile-web-app-capable`, `apple-mobile-web-app-capable` e `apple-mobile-web-app-status-bar-style=default`, e os 22 `apple-touch-startup-image`
- [x] (B) `scripts/pwa/splash.mjs` e `public/splash/*.png` (11 tamanhos × claro/escuro, < 1 MB no total)
- [x] (B) `public/manifest.webmanifest`: `shortcuts` (Estudar agora, Campanha, Mundo) e `public/atalhos/*-96.png`
- [x] (B) `App.tsx`: `?aba=estudar|campanha|mundo` com `replaceState` para `#<aba>`; teste da função pura de resolução (`src/lib/atalho.ts`)
- [x] (B) Aviso único de token no app instalado sem token; aviso "Sessão do site expirou" com o código `login` no `SyncPanel`

### Item 4 da issue: lembrete
- [x] (B) `src/lib/lembrete.ts` (puro: contar vencidos de `agenda.json` agora, decidir se notifica hoje, texto em português) com teste em de, ja e ar
- [x] (B) Página grava `agenda.json` e `lembrete.json` no `idiomas-meta-v1`; `src/sw/lembrete.ts` (o SW importa) com `periodicsync` e `notificationclick`
- [x] (B) `src/views/ReminderPanel.tsx` em Progresso: ativar só pelo toque, horário, estado da permissão, `.ics` diário para o iPhone, e o texto do que cada aparelho consegue
- [x] (—) Camada 2 (Web Push com VAPID): rejeitada nesta W, com motivo na D-88. Gatilho anotado e I-179 aberto

### Item 5 da issue: Artifact intacto
- [x] (A) Guarda no `pwa.ts` e limpeza do `artifact.mjs`, com teste; `dist/artifact.html` abre sem SW e sem erro de console

### Item 6 da issue: verificação
- [x] (A) `npm run check && npm run build` verdes na parte A
- [x] (B) `npm run check && npm run build` verdes na parte B
- [x] (C) Revisão independente no Chromium (`scripts/pwa/revisao-e2e.mjs`, issue #151):
  - instalar;
  - offline com o shell, as fontes e o pacote do idioma;
  - revisar 3 cards offline e voltar a rede: a rodada manda os eventos uma vez (testado com 503 real do `static.mjs` sem token e depois `runSync` + `memStore` sem duplicar);
  - áudio tocado antes toca offline, áudio novo falha com aviso;
  - mundo aberto antes abre offline;
  - deploy de versão nova: a faixa aparece, nada recarrega no meio de uma revisão, e o toque atualiza sem perder a resposta dada (Build A `0061652` → Build B `46e07c8` com rodapé D-86 atualizado);
  - `/api/*` e `/mcp` nunca no Cache Storage;
  - teto do áudio respeitado com 72 MiB forçados (59,4 MiB em 33 itens, arquivo de 2,5 MiB fora do cache);
  - `artifact.html` sem SW e sem erro de console.
  Laudo em [docs/reviews/2026-12-04-W22-pwa.md](../reviews/2026-12-04-W22-pwa.md)
- [x] (C) DevTools "Installable" (`Page.getAppManifest` + `Page.getInstallabilityErrors`) e painel Application (`Manifest`, `Service workers`, `Cache storage`) sem erro (capturas em `docs/evidencias/issue-151/`; Lighthouse CLI ausente no container, validado via CDP/DevTools); o que não dá para testar sem iPhone (telas de abertura, barra de status, Safari `Range`, `.ics` e armazenamento isolado) listado no laudo e em Pendências para o Caio conferir

### Como a parte B ficou (t3, issue #136)

- **Guarda de sessão.** `src/lib/sessionGuard.ts` (`hold`/`release`/`busy`/`onIdle` e o hook `useSessionHold`). Seguram: `Cards` (da primeira resposta ou do card virado até a fila acabar), ditado e ciclo do `Train` (texto digitado sem conferir), `Missions` (`Play`, que também cobre a missão embutida), `World3D` (conversa ou missão aberta), fluência do `Produce` (cronômetro correndo) e a caixa de recast do Falar e escrever (texto sem recast ou recast a caminho). `onIdle` só avisa depois de 1,2 s sem ninguém segurando, para a pausa entre dois cards não contar como fim de sessão.
- **Fluxo do toque.** `src/lib/updateFlow.ts` é puro: `aviso` → (`adiada`) → `aplicando`. Só `tap()` chama `applyUpdate()`. A troca adiada pode ser cancelada. A outra aba mostra "Versão nova ativa. Toque para recarregar quando terminar." e recarrega só no toque, com a mesma guarda.
- **Antes de recarregar.** `store.flushDelayed()` (novo) enfileira já as gravações que esperavam atraso (`saveDay` com 1,5 s, perfil, leitura em andamento), e depois o `applyUpdate` da parte A espera a fila, os eventos e o estado do sync. O rascunho do Falar e escrever é gravado a cada tecla em `localStorage` (`idiomas:rascunho:<idioma>:<tarefa>`, `src/lib/rascunho.ts`) e volta na próxima abertura.
- **Atalhos.** `src/lib/atalho.ts`. "Estudar agora" olha a fila do dia (`queueFor`, que inclui os novos liberados pela agenda) do idioma aberto e, se ela estiver vazia, a dos outros idiomas em foco ou manutenção, trocando de idioma. Sem fila em nenhum, abre o Hoje. Os outros parâmetros da URL (ex.: `sw=0`) ficam. Os ícones saem em 96 e 192 px.
- **Telas de abertura.** `scripts/pwa/splash.mjs` gera os 22 PNG, os 6 ícones dos atalhos e reescreve o bloco `splash:início … splash:fim` do `index.html`. Usa `magick` (ImageMagick 7) ou `convert` (6). Paleta indexada sem pontilhado, para o fundo ficar na cor exata do tema: 683 KB no total, o maior com 40 KB. Rodar duas vezes dá os mesmos bytes. O tamanho do iPhone Air (420×912 @3, 1260×2736) foi conferido.
- **Lembrete.** `src/lib/lembrete.ts` (puro, usado pela página e pelo SW), `src/lib/lembreteRun.ts` (preferência, agenda, timer, `periodicsync`), `src/sw/lembrete.ts` e `src/views/ReminderPanel.tsx`. Com o lembrete desligado, nada é gravado no `idiomas-meta-v1` e não há timer. O toque na notificação com o app aberto manda `postMessage({type:'lembrete-abrir'})` e o app troca de aba sem navegar, para não derrubar uma sessão. Mudar a hora zera o "já avisei hoje". Aberto ou de volta à frente depois da hora sem aviso no dia, a página confere já e, sem revisão vencida, de novo a cada 15 min. No Artifact o painel só oferece o `.ics`.
- **Avisos.** `SyncPanel` mostra "Sessão do site expirou: toque para entrar." (código `login`), que grava tudo e navega para `/?entrar`. O Hoje mostra uma vez "App instalado: cole o token…" quando o app roda instalado e sem token.
- **Teste no navegador.** `scripts/pwa/parte-b-e2e.mjs` (fora do `npm run check`, como o da parte A): atalhos, manifest pelo DevTools (`Page.getAppManifest` sem erro), lembrete com `periodicsync` disparado pelo DevTools, faixa de atualização com sessão em andamento e duas abas, tela de abertura escolhida pela media query e Artifact.

## Arquivos por parte (sem sobreposição)

| Parte A (t2) | Parte B (t3) |
|---|---|
| `src/sw/policy.ts`, `src/sw/handlers.ts`, `src/sw/sw.ts`, testes `src/sw/*.test.ts` | `src/sw/lembrete.ts` (o `sw.ts` da A importa e chama) |
| `src/lib/pwa.ts`, `src/lib/pwa.test.ts` | `src/lib/sessionGuard.ts`, `src/lib/lembrete.ts`, `src/lib/atalho.ts` e testes |
| `scripts/sw.mjs`, `scripts/sw-kill.js`, `scripts/pwa/offline-e2e.mjs` | `scripts/pwa/splash.mjs`, `public/splash/*`, `public/atalhos/*` |
| `scripts/artifact.mjs` | `index.html` |
| `server/static.mjs` (+ teste) | `public/manifest.webmanifest` |
| `src/lib/sync.ts` (+ teste) | `src/views/UpdateBanner.tsx`, `src/views/ReminderPanel.tsx`, `src/views/SyncPanel.tsx` (só o aviso `login`) |
| `src/main.tsx` (uma linha) | `src/App.tsx` (faixa e `?aba=`), `Progress.tsx` (painel), `Cards`/`Train`/`Missions`/`Produce`/`World3D` (só `hold`/`release`) |
| `package.json` (script `build`) e `vite.config.ts` (horário do rodapé após calcular a versão do shell) | `src/lib/updateFlow.ts`, `src/lib/lembreteRun.ts`, `src/lib/rascunho.ts`, `src/lib/pwaAssets.test.ts`, `scripts/pwa/parte-b-e2e.mjs`; `src/lib/store.ts` (só `flushDelayed`), `Recast.tsx` (rascunho), `Today.tsx` (aviso de token) |

- **Contrato entre A e B.** `pwa.ts` exporta `registerPwa()`, `onUpdate(cb)`, `applyUpdate()`, `setBeforeReload(fn)`, `pwaState` (`{controlled, waiting, atual, nova}`) e `writeMeta(path, json)`, que grava no `idiomas-meta-v1`. `sw.ts` importa `onPeriodicSync` e `onNotificationClick` de `src/sw/lembrete.ts`. Para a A não esperar a B, ela cria esse arquivo com funções vazias, e a B o preenche.
- A parte B começa depois do merge da A em `mission/126`. A validação de A usou o servidor estático e a rotina real de fusão com um banco em memória, conforme o comando em `scripts/pwa/offline-e2e.mjs`.

## Ciclos de crítica

### Ciclo 1 (navegação network-first contra a faixa de atualização)
A primeira ideia era network-first na navegação, com o cache como fallback. Isso quebra o aviso. Com rede, a página nova já chega pelo SW velho, e a faixa "Nova versão" apareceria numa página que já é a nova. Quando a rede é lenta (o metrô), o timeout decide a versão ao acaso. Também baixaria 650 KB a cada abertura, como hoje. Refinado: o shell é cache-first e preso à `VER` do SW, e a única porta de versão nova é o SW em `waiting`. O custo é uma abertura de atraso para ver a versão nova, que a faixa explica.

### Ciclo 2 (Cloudflare Access e o pré-cache)
Na segunda versão, o `install` gravava `/` se `response.ok`. Com a sessão do Access vencida, `fetch('/')` segue o redirecionamento e volta `200` com a tela de login de outra origem. O app instalado abriria a tela de login para sempre, mesmo offline. Comparar o hash do corpo também falha, porque o Cloudflare pode reescrever o HTML. Refinado: o meta `idiomas-build` precisa bater com a `VER`, resposta `redirected` nunca entra, e há o escape `/?entrar` (só rede) e o código `login` no sync.

### Ciclo 3 (áudio no Safari e teto em MB)
O cache-first simples de áudio guardaria a resposta inteira e a devolveria com `200` a um pedido `Range: bytes=0-1`. O Safari não toca. Sem teto em bytes, o pacote HD do mundo (dezenas de MB) encheria a cota do iPhone, e o sistema apagaria tudo junto, inclusive o shell. Refinado: `206` montado do blob, teto por cache e por arquivo, LRU por bytes no IndexedDB e `persist()` no app instalado. O Workbox caiu aqui, porque o `workbox-expiration` não limita por bytes.

### Ciclo 4 (lembrete sem servidor contra o iPhone)
O `periodicsync` resolve o Android e o desktop, mas não existe no Safari. O único caminho até o iPhone fechado é o Web Push. Ele pede migration, chave VAPID, agendador no servidor e o sync ligado, e não cabe nesta W sem o Caio no magalu. Refinado: camada 1 agora, com o `.ics` diário honesto no iPhone (padrão D-52), e a camada 2 desenhada com gatilho (I-179).

### Ciclo 5 (parte B no navegador: o que o teste real mostrou)
A primeira versão da faixa confiava no `db.idle()` antes de recarregar. O teste no Chromium mostrou o furo: `saveDay` grava com 1,5 s de atraso, e a troca adiada dispara 1,2 s depois do último card, então o contador do dia podia ficar para trás. Refinado: `flushDelayed()` antes de esperar a fila. O mesmo teste mostrou que uma segunda aba aberta regrava o registro do dia com a cópia dela a cada 15 s (o tempo por habilidade), por cima das revisões feitas na primeira. Isso já existia antes do PWA e vale para qualquer documento local com duas abas; ficou registrado como I-181, fora desta W. Na tela de 390 px, a faixa herdava a largura do contêiner dos avisos (metade da tela) e quebrava em três linhas; passou a medir o próprio texto. O campo de hora cortava o "PM" nos aparelhos em formato de 12 horas e foi alargado.

### Ciclo 6 (parte C: revisão independente no Chromium real, #151)
O teste real sem reload prévio e contra o `server/static.mjs` sem `IDIOMAS_TOKEN` expôs falhas que os testes unitários e os roteiros anteriores não tinham visto: (1) `apiSync` checava `tokenOk` antes de `!TOKEN`, devolvendo `401` em vez de `503`; (2) sem `crossorigin` no `<link>` do Google Fonts, o Resource Timing ocultava os `.woff2` na 1ª visita e `retainLoadedResources()` só retinha o CSS; (3) `/?sw=0` e `sw-kill.js` não apagavam o IndexedDB `idiomas-sw` (deixando entradas fantasmas no LRU) e sub-recursos de `/?sw=0` reabriam o banco antes do reload; (4) `store()` gravava no IndexedDB antes de `cache.put()` e empatava `Date.now()` no LRU; (5) `trazerUltimo()` do lembrete podia reverter `mudarHora()`, `WordSheet` silenciava erro de áudio offline, `UpdateBanner` podia piscar após `✕` durante `refresh()`, e `RecastBox` sem `draftKey` não segurava `ask.busy`/edições. Todos os 9 achados foram corrigidos com testes e revalidados no Chromium real (laudo em `docs/reviews/2026-12-04-W22-pwa.md`).

## Marcas

- [INSPIRADO EM: GoogleChrome/workbox, MIT, `workbox-range-requests` (206 a partir do blob em cache) e `workbox-expiration` (índice no IndexedDB); copiado só o desenho, sem a dependência, porque a expiração não limita por bytes]
- [INSPIRADO EM: vite-pwa/vite-plugin-pwa, MIT, `registerType: 'prompt'` e o componente ReloadPrompt: `waiting` → aviso → `SKIP_WAITING` → `controllerchange`]
- [INSPIRADO EM: jakearchibald/svgomg, MIT, SW à mão com cache nomeado pela versão e apagado no `activate`]
- [INSPIRADO EM: elegantapp/pwa-asset-generator, MIT, tabela de `apple-touch-startup-image` por aparelho com `prefers-color-scheme`; descartado como dependência (Puppeteer)]
- [INSPIRADO EM: web-push-libs/web-push, MIT, VAPID e `aes128gcm` para a camada 2]

## Ideias (FINDINGS)

I-175 SW à mão com versão do shell. I-176 caches por tipo com teto em MB e LRU. I-177 `Range` 206 do cache. I-178 telas de abertura e atalhos. I-179 Web Push com VAPID (camada 2). I-180 aviso de sessão do Access vencida no app instalado. I-181 duas abas regravam o registro do dia.

## Próxima ação

W22 fechada no código (D-07): todos os itens do checklist estão marcados ou rejeitados com motivo (camada 2 / I-179). Laudo e evidências em [docs/reviews/2026-12-04-W22-pwa.md](../reviews/2026-12-04-W22-pwa.md) e `docs/evidencias/issue-151/`. Roteiros reexecutáveis: `scripts/pwa/offline-e2e.mjs`, `scripts/pwa/parte-b-e2e.mjs` e `scripts/pwa/revisao-e2e.mjs`. Restam apenas as conferências em aparelho real/produção listadas em Pendências.

## Pendências

- Conferir num iPhone real: telas de abertura (claro e escuro), barra de status, áudio offline com `Range` no Safari e armazenamento separado do app instalado. Isso só o Caio consegue fazer.
- Medir no Android médio quanto o teto de 150 MB do mundo ocupa de verdade com o HD.
- Camada 2 do lembrete (I-179).
- Num aparelho real: notificação do lembrete no Android instalado (o `periodicsync` depende do engajamento que o Chrome mede) e o `.ics` diário no Calendário do iPhone.
- Duas abas abertas regravam o registro do dia uma por cima da outra (I-181).
