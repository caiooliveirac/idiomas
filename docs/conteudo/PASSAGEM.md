# Passagem de bastão: frente de conteúdo do RPG

Leia antes: [DECISOES.md](DECISOES.md) e a skill [criar-historia](../../.claude/skills/criar-historia/SKILL.md).

## Fatias

1. [x] **Pipeline de histórias em JSON** (05/12/2026): formato `historia/1`, compilador, validador, exportador, registro automático, portão `npm run conteudo`; a Madrugada na padaria migrada com prova de identidade; skills `criar-historia` e `migrar-historia`.
2. [x] **Falas e áudio** (05/12/2026): `src/lib/rpg/conteudo/falas.ts` lista as 727 falas do jogo; relatório `docs/conteudo/falas-e-audio.md` (`npm run conteudo:relatorio`): 116 com mp3, 0 com áudio pago perdido. Portão em pacote de dado: nenhuma fala com mp3 muda de texto; toda unidade em `ensina` tem chunk na fala. Padaria corrigida (2 unidades que a fala não ensinava saíram; chunks "Nur mit" e "um halb" no currículo). Skill `escrever-falas`. Ficaram 24 falas sem chunk nos pacotes em código (lista no relatório), consertar ao migrar cada um.
3. [ ] **Revisão espaçada no enredo**: termos que cada história ensina viram itens de revisão em JSON, ligados aos reencontros que já existem (`src/lib/rpg/revisao/`, #325). Sem novo SRS: a nota sai por `rateCard` (D-43 se tocar FSRS/schedule).
4. [ ] **Arcos de enredo em JSON**: `arcos` no formato (CT-08), migrar `misterio-pao` como modelo.
5. [ ] **Uma quest nova feita só pelo pipeline**, como amostra para o sim do Caio antes de escalar (candidatas já previstas: #496 carreira do café, #495 encomendas entre moradores, #424 Saint-Claire).

## Próximo passo exato

Fatia 3 (revisão espaçada no enredo). Ler `src/lib/rpg/revisao/README.md` e `adaptador.ts` (encontros de revisão a partir da fila FSRS existente; nota só por `rateCard`). Definir no formato `historia/1` um campo opcional `revisao` por história: termos que ela ensina (lema, forma, glosa, fala de origem) e o NPC/lugar do reencontro; o compilador gera os perfis que `perfis.ts` hoje tem à mão. Não tocar em `fsrs.ts`/`schedule/**` (D-43). Amostra na padaria; teste de que um card nascido na padaria vira encontro com a Frau Hug.

## Pacotes TS ainda por migrar (elegíveis primeiro)

Profissões com o mesmo formato da padaria: `astronomo`, `solar`, `guia`. Depois os que usam campos ainda fora do formato (vínculos, arcos, festivais, cenas).
