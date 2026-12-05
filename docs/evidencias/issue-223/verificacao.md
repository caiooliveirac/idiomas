# Verificação documental da #223

As amostras desta proposta ficam nos [contratos](../../specs/W24/contratos-mundo-vivo.md) e no [arquivo de rotas](../../specs/W24/fixtures/mundo-vivo.rotas.json).

| Verificação | Resultado |
|---|---|
| Extrair os seis blocos cercados por `json` da spec e ler o arquivo de rotas com `json.loads`, rejeitando chaves repetidas e constantes fora do JSON | Sete fixtures válidas. |
| Declarar cada literal extraído com `satisfies` e executar `node_modules/.bin/tsc --ignoreConfig --noEmit --strict --target es2022 --module esnext --moduleResolution bundler` em um arquivo temporário | Os sete literais correspondem aos tipos propostos, combinados com as definições de RPG-01, #176, RPG-22/24 e `QuestDef` existente. Os dois eventos contemporâneos têm os mesmos campos, gatilho e variantes de modificador. |
| Em cópia temporária de `src/lib/rpg/` de `origin/main@a0f5e6c`, chamar `validate` e executar as passagens via `start` e `step` | Seis rotas atingem a convergência e o fato final esperado em três grafos. Cada fallback foi exercitado com inventário vazio e sem a feirante. As passagens de recuperação dispensam desafio e chegam ao fim sem emitir evidência. |
| Cruzar IDs entre as fixtures | Referências recíprocas de episódio e evento, rotas e desafio, fontes e entradas do debrief, pedido/memória do vínculo do vizinho e laço NPC–NPC resolvidos. |
| Conferir links relativos e `git diff mission/168 --check` | Destinos e âncoras da spec e do parecer conferidos. Diff documental limpo. |

Os ensaios do núcleo cobrem as passagens dos grafos de apoio. Ocorrências, overlays, save da visita, transações de compromisso e entrega de aviso são contratos de referência. Seus oráculos numerados alimentam r6r6t7 e a revisão do Caio. Falas, manifesto visual, balanceamento e comportamento em aparelho ficam para a curadoria e playtest autorizados.

## Check e build do repositório

- `npm run check && npm run build` com `VITEST_MAX_WORKERS=2` passou por TypeScript e lint. O Vitest encerrou com três timeouts em testes existentes, dois em `src/lib/events.test.ts` e um em `src/data/lang/lex.test.ts`. O build aguardou a verificação verde.
- `npm run check -- --config /tmp/issue223-verificacao.Ehl7To/vitest-tempo.mjs && npm run build`, com o mesmo limite de trabalhadores, passou. A configuração temporária usou o limite de 120 s para o Vitest e ampliou em memória os dois limites explícitos de 30 s nesses arquivos. As asserções e a seleção de testes foram preservadas. Nenhuma configuração foi incluída no diff.
- Resultado completo da segunda execução. TypeScript e lint passaram, com 78 arquivos de teste verdes, 971 testes aprovados e 3 pulados. O build gerou localmente `dist/index.html` (2.225,61 kB) e `dist/artifact.html` (7.615 KB).
