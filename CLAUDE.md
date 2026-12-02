# Instruções para o Claude neste repositório

- O dono (Caio) deu autonomia total aqui: commit, push, PR e merge sem pedir confirmação.
- O app é publicado como Artifact: `npm run build` e depois publicar `dist/artifact.html` com a ferramenta Artifact na URL https://claude.ai/artifact/2hz6NSeRahsasC4CzMDDsz, com as capacidades db, user, sample, tts e dictation.
- A UI fica em português. O conteúdo vem sempre no idioma-alvo, e as glosas ficam em português até o A2.
- Toda funcionalidade é parametrizada pelo código do idioma (`src/lib/languages.ts`) e pelo nível CEFR. Nunca misture dados entre idiomas: use os caminhos `l-<lang>/…`.
- Os prompts ficam em `src/lib/prompts.ts`. Mantenha o método: i+1 com ~98% de cobertura, narrow input, FSRS, recast e escuta diária.
