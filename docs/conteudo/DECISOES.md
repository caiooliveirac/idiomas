# Conteúdo do RPG: decisões travadas

Frente de conteúdo e sistemas de texto (missões, quests, falas, revisão espaçada, enredo), sem parte gráfica. Aberta pelo Caio em 05/12/2026, rodando só no Claude Code da VPS (o Mac fica fora do ar). Uma decisão aqui só muda com pedido do Caio por escrito.

| ID | Decisão | Desde |
|---|---|---|
| CT-01 | Conteúdo vive em **dado com esquema validado**, não em código. História = `src/data/rpg/historias/<pack>.json` no formato `historia/1` (`src/lib/rpg/conteudo/formato.ts`). O compilador gera o `StoryPack`; o validador reprova antes de entrar no jogo. | 05/12/2026 |
| CT-02 | **Portão único**: `npm run conteudo` (forma + anti-softlock do motor + elenco único + currículo + ida e volta). JSON novo é validado sem escrever teste novo. | 05/12/2026 |
| CT-03 | Migração de pacote TS → JSON só com **prova de identidade** (fixture congelada da versão em código + ida e volta). Nenhuma fala muda na migração, porque o mp3 da ElevenLabs é achado pelo texto exato. | 05/12/2026 |
| CT-04 | Todo fluxo que deu certo vira **skill curta no repo** (`.claude/skills/<nome>/SKILL.md`): `criar-historia`, `migrar-historia`. Poucas skills, carregadas sob demanda. | 05/12/2026 |
| CT-05 | **Uma sessão, fatias pequenas, uma por vez**, sem orquestração multiagente nem Mission Control (as missões do Idiomas lá foram canceladas de propósito). Cada fatia = um PR com critério de pronto checável. | 05/12/2026 |
| CT-06 | **Sem navegador nem captura** nesta frente: prova = teste de lógica e validação de dados. Julgamento visual é do Caio. | 05/12/2026 |
| CT-07 | **Sem gasto novo**: reaproveitar áudio ElevenLabs, textos e vocabulário existentes; não gerar áudio, modelo ou chamada paga por uso sem pedido explícito. | 05/12/2026 |
| CT-08 | Os açúcares do formato são só três (`feito`, `comAjuda`, língua padrão). Campo novo do motor (arcos, vínculos, coleções, cenas) entra no formato numa fatia própria, com teste de ida e volta, antes de migrar pacote que o use. | 05/12/2026 |
| CT-09 | O app está em produção com o progresso do Caio: trabalhar em worktree em `~/git`, nunca em `~/idiomas` (LIVE); não apagar dado; build e testes um por vez, com `nice` e `--maxWorkers=3` (a VPS também roda o SAMU). | 05/12/2026 |
| CT-10 | Revisão espaçada dentro do enredo = **dado por idioma** em `src/data/rpg/revisao/<lingua>.json` (formato `revisao/1`). Idioma sem arquivo não ganha reencontro (revisão direta), nunca texto de outro idioma. O jogo não cria card nem calcula vencimento: só escolhe quem pede o termo da fila FSRS. | 05/12/2026 |
