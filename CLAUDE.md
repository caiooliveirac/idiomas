# Instruções para o Claude neste repositório

- O dono (Caio) deu autonomia total aqui: commit, push, PR e merge sem pedir confirmação.
- O app é publicado como Artifact: `npm run build` e depois publicar `dist/artifact.html` com a ferramenta Artifact na URL https://claude.ai/artifact/2hz6NSeRahsasC4CzMDDsz, sempre com a lista canônica completa de capacidades da D-37 em `DECISIONS.md` (o parâmetro `capabilities` substitui tudo: uma lista incompleta desliga funções). Hoje: `{"db": {}, "user": {}, "sample": {}, "tts": {}, "dictation": {}, "downloads": true, "mcp": {"servers": [{"server": "host:claude_browser", "tools": ["preview_start", "get_page_text"]}]}}`.
- A UI fica em português. O conteúdo vem sempre no idioma-alvo, e as glosas ficam em português até o A2.
- Toda funcionalidade é parametrizada pelo código do idioma (`src/lib/languages.ts`) e pelo nível CEFR. Nunca misture dados entre idiomas: use os caminhos `l-<lang>/…`.
- Os prompts ficam em `src/lib/prompts.ts`. Mantenha o método: i+1 com ~98% de cobertura, narrow input, FSRS, recast e escuta diária.
- Programa de evolução: leia `ROADMAP.md`, `DECISIONS.md` e `FINDINGS.md` antes de começar qualquer workstream. Cada workstream mantém `docs/specs/Wnn-*.md` com checklist e só fecha quando todos os itens estão feitos ou rejeitados com motivo (D-07). Medicina não entra aqui: registre em `docs/residencia-ideias.md`.
- Dados linguísticos (W10, D-38): os pacotes `lang/<código>.json` são arquivos extras do mesmo Artifact. Publicar só a página os mantém; nunca mande `files` com `lang/*` em `null`. Ao regerar um pacote (`scripts/data/build_pack.py`), publique com `files: {"lang/<c>.json": "src/data/lang/packs/<c>.json"}`.
