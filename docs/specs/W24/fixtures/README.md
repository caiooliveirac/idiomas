# Fixtures de referência (W24)

> Referência; a fonte da verdade é src/lib/rpg. Esta pasta reúne propostas e exemplos de 12/2026, não implementados como estão; onde divergirem do código, vale o código.

Este aviso vale para todos os arquivos desta pasta (arquivos JSON não aceitam comentários). Os exemplos ilustram os contratos de proposta em [contratos-exploracao-complemento.md](../contratos-exploracao-complemento.md) e [contratos-multirrota-vinculos.md](../contratos-multirrota-vinculos.md).

`contratos.check.ts` e `vitest.config.ts` verificam apenas os invariantes dessas fixtures em modo isolado (`npx vitest run --config docs/specs/W24/fixtures/vitest.config.ts`) e não fazem parte do `npm run check` nem do app.
