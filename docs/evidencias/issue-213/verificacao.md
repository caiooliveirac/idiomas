# Issue #213 · Verificação da proposta

## Parse dos quatro fixtures

Comando executado da raiz do repositório com Node 24.23.0.

```bash
node -e 'const fs = require("node:fs"); for (const file of process.argv.slice(1)) { JSON.parse(fs.readFileSync(file, "utf8")); console.log("OK " + file); }' docs/specs/W24/fixtures/*.json
```

```text
OK docs/specs/W24/fixtures/bond-cao.exemplo.json
OK docs/specs/W24/fixtures/bond-vizinho.exemplo.json
OK docs/specs/W24/fixtures/challenge-recado.exemplo.json
OK docs/specs/W24/fixtures/quest-multirrota.exemplo.json
```

## Tipos, referências e compatibilidade

Em arquivos temporários, extraí os blocos de tipos desta spec e os tipos `LearningEvidenceV1` e `DirectorQuestV1` da ref `53ece70`. Usei `satisfies` para conferir 16 trechos de fixtures. `tsc --ignoreConfig --noEmit --strict --target esnext` encerrou com código 0.

A checagem pontual em Node usou `validate` e `step` do núcleo em `b471adf`, materializando a forma existente de `QuestDef` a partir do fixture novo. Conferiu separadamente referências, custos declarados e resultados esperados dos seis caminhos. Passou os dois exemplos de evento nas funções reais `validateEvent`, `xpFor`, `xpLedger`, `tracks.evidence` e `fromEvents`.

```text
Referências: rotas, fallbacks, combinação, combinado e versões do desafio conferidos.
Projeção QuestDef aceita pelo validate do núcleo: 151 estados.
Caminhos declarados: 6 de 6 chegam ao quadro instalado, inclusive saldo zero com 2 NPCs ausentes.
texto-a0: EventInput válido, 0 XP, 0 avanço de trilha e 0 evidência W09.
texto-b1: EventInput válido, 0 XP, 0 avanço de trilha e 0 evidência W09.
Contraprova W08: ok com hints paga XP; done fica com zero e não consome primeira tentativa.
Vínculos e arcos: referências, memória e expectativa de atendimento do fixture coerentes.
```

Os 151 estados são da projeção compatível com o núcleo atual. A checagem de vínculo e atendimento é estrutural, com as expectativas declaradas dos exemplos. A simulação completa de relógio, consentimento, concorrência e efeitos novos pertence à r5r5t6.

## Verificação completa do repositório

```bash
VITEST_MAX_WORKERS=2 npm run check && npm run build
```

```text
TypeScript e oxlint concluídos, código 0
Test Files  78 passed (78)
     Tests  971 passed | 3 skipped (974)
✓ 635 modules transformed.
✓ built in 4.81s
dist/artifact.html 7615 KB
```

Build local. `git diff --check` sem erros.
