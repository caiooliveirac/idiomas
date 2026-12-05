// Referência; a fonte da verdade é src/lib/rpg. Proposta de 12/2026, não implementada como está; onde divergir do código, vale o código.
import { defineConfig } from 'vitest/config'

// Verificação das fixtures da W24 (documento, fora do `npm run check`). Rodar da raiz do repositório:
//   npx vitest run --config docs/specs/W24/fixtures/vitest.config.ts
export default defineConfig({
  test: { root: new URL('../../../../', import.meta.url).pathname, include: ['docs/specs/W24/fixtures/*.check.ts'], environment: 'node' },
})
