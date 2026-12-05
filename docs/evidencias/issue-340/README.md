# Evidências da revisão t5 — issue #340 (missão #137)

**Data:** 2026-12-05 · **Branch:** `agente/340-revisar-o-roadmap-de-fronteira-fatos-con` · **Base:** `mission/137` (`1890978`) · **`origin/main` conferida:** `4c08f5e`.  
**Escopo:** exclusivamente documental; zero alterações em `src/`, `server/`, `scripts/`, `public/` ou `package.json`.

## 1. Recálculo independente dos 25 idiomas e contagens do repositório

Executado via Python 3 diretamente sobre `src/lib/languages.ts`, `src/data/lang/packs/*.json`, `src/data/lang/lex/*.json`, `src/data/scenes/{packs,packs-latin}.ts`, `src/lib/cefr/{calib,estimate}.ts`, `src/lib/world/worlds.ts`, `audio/`, `docs/specs/`, `docs/INSIGHTS-CHECKLIST.md` e `FINDINGS.md`:

- **Packs e léxicos (50 arquivos JSON):** `329.210` lemas, `46.268` vínculos `tx`, `13.485` vínculos PT, **`12.654` frases PT únicas** (NFC + casefold + normalização de espaços).
- **Distribuição do piso PT:** `12/25` idiomas ≥ 300 frases PT únicas (déficit mínimo somado nos outros 13 = **`2.338`**); `19/25` ≥ 100 (`th` 2, `sr` 10, `vi` 14, `cs` 36, `ar` 41, `ko` 54).
- **Bytes e metadados:** `19.831.199` B em `src/data/lang/packs/` + `6.542.753` B em `src/data/lang/lex/`; `rg = 0` e `cx = 0` nos 25 idiomas; IPA presente em 9 idiomas (`de, es, fr, it, ru, nl, sv, da, pl`); KELLY `lv` em 6 (`en, it, zh, ar, ru, sv`) e CEFR-J `lv` em `en` = **6 idiomas distintos**; CEFR texto próprio em 6 (`ar, de, en, fr, ja, ru`), emprestado em 16, nenhum em 3 (`zh, ko, th`); 56 pares cena/idioma em 7 idiomas (`de, ja, ar, en, es, fr, it`); 59 MP3 versionados apenas em `de`; 2 cidades próprias W21 (`de` Altstadt, `es` Plaza Mayor).
- **Comparação célula por célula com `docs/fronteira/diagnostico.md`:** `0` divergências numéricas nas 25 linhas.
- **Specs e checklist:** 20 specs históricas (W01–W21, sem W14) somam `41` ocorrências literais de `[ ]` e **`39` caixas reais** (`W06:1, W09:1, W10:1, W13:1, W18:1, W19:9, W20:14, W21:11`); `docs/INSIGHTS-CHECKLIST.md` tem **`35` linhas `[ ]` abertas**; `FINDINGS.md` tem **`620` linhas**; `src/views/` tem **`38` arquivos `.tsx`**; `src/App.tsx:26` define **`15` abas**.

## 2. Reprodução das sondas puras em Node 24

Executado o bloco de sondas de `docs/fronteira/diagnostico.md:128–144` via `node --input-type=module`:

```text
mergeDay: { reviews: 4, sec: { cards: 80 } }
dictationScore de extra: { score: 1, missed: [] }
dictationScore ja 1 char: { score: 0, missed: [ '今日は雨です' ] }
success7: ok = true (real: 1 na semana, i1: 5 frases, cen: 7 de 7 dias, rec: 100% via proxy sem experimentos)
```

## 3. Conferência de numeração D/W/I e estado de `origin/main` (`4c08f5e`)

Conferidas `origin/main` (`4c08f5e`) e `origin/mission/{141,168,258,287,317,318,342}` com `git show`, `git ls-tree` e `git grep`:

- Maior workstream ocupado em `origin/main`: **W24** (`origin/main:docs/specs/W22-mundo-conectado.md`, D-94); `origin/mission/168` também usa pasta `origin/mission/168:docs/specs/W24/` (colisão pré-existente a reconciliar pela #168).
- Maior ADR ocupado em `origin/main`: **D-94** (`D-88, D-89, D-90, D-91, D-93, D-94`).
- Maior insight ocupado em `origin/main`: **I-181** em `FINDINGS.md` (`I-187` citado em `origin/main:docs/program-state.json`).
- **Conclusão:** `W25` e `D-95…D-102` têm **zero colisão**.
- **Saves RPG em `origin/main` (`4c08f5e`):** `origin/main:src/lib/rpg/{save,casa,banca,imoveis,bancadaSave,acontecimentos,arcosSave}.ts` gravam `rpg/inv`, `rpg/quest-*`, `rpg/bonds`, `rpg/skills`, `rpg/prov`, `rpg/skills/{bancada,classe,oficina}`, `rpg/casa/{estado,banca,garten}`, `rpg/cidade/visto`, `rpg/historias/arcos`, enquanto `origin/main:src/lib/sync.ts:55` mantém `GLOBAL_COLS = ['visual/scenes']`.
- **`src/data/lang/lex.test.ts`:** na `origin/main` (`4c08f5e`) já usa `it.each` + `readFileSync` + timeout `60_000` ms.

## 4. Validação de caminhos de arquivo e links Markdown

Script Python executou varredura sobre todos os 9 documentos finais (`docs/fronteira/{diagnostico,debate,visao-metas}.md`, `docs/missoes-propostas.md`, `ROADMAP.md`, `DECISIONS.md` D-95…D-102, `docs/specs/W25-roadmap-fronteira.md`, `docs/reviews/2026-12-04-roadmap-fronteira.md`, `docs/evidencias/issue-340/README.md` e `docs/program-state.json`):

- **Antes das correções:** encontrados caminhos sem pasta ou errados (editor de oclusão fora de `src/views/`, relatório futuro de corpus listado como existente, referência a arquivo separado de arquitetura fora de `docs/fronteira/`, globs imprecisos, nomes soltos e referências da `origin/main` sem prefixo de ref).
- **Depois das correções:** **0 caminhos inexistentes**, **0 links ou âncoras quebrados**, **0 linhas fora de faixa**, `docs/program-state.json` válido.

## 5. Preservação do histórico e verificação `npm run check && npm run build`

- `git diff 716f397..HEAD -- DECISIONS.md`: **0 linhas apagadas**.
- `git diff 716f397..HEAD -- ROADMAP.md`: todas as linhas históricas preservadas (W19 e W21 apenas anotadas preservando o registro anterior).
- `npm run check && npm run build` no commit `8c7ba6c` (Node v24.23.0, npm 11.21.3):
  - `tsc -p .`: exit 0
  - `oxlint`: `0 warnings, 0 errors` em 288 arquivos (`2.0s`)
  - `vitest run`: **75/75 arquivos**, **949 passaram | 3 pulados (952)**, `55.60s` (`src/lib/specs.test.ts`: 22/22)
  - `vite build && node scripts/artifact.mjs`: 625 módulos (`5.46s`), `dist/index.html` = `2.133.143 bytes` (`649,86 kB` gzip), `dist/artifact.html` = `7.705.655 bytes` (`7525 KB`).
- Nenhum código de produto foi tocado nesta parte (`git diff --name-only mission/137 HEAD -- src server scripts public package.json package-lock.json`: vazio). Relatório completo em [`docs/reviews/2026-12-04-roadmap-fronteira.md`](../../reviews/2026-12-04-roadmap-fronteira.md).
