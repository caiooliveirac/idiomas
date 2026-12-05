# Passagem de bastão: frente de conteúdo do RPG

Leia antes: [DECISOES.md](DECISOES.md) e a skill [criar-historia](../../.claude/skills/criar-historia/SKILL.md).

## Fatias

1. [x] **Pipeline de histórias em JSON** (05/12/2026): formato `historia/1`, compilador, validador, exportador, registro automático, portão `npm run conteudo`; a Madrugada na padaria migrada com prova de identidade; skills `criar-historia` e `migrar-historia`.
2. [x] **Falas e áudio** (05/12/2026): `src/lib/rpg/conteudo/falas.ts` lista as 727 falas do jogo; relatório `docs/conteudo/falas-e-audio.md` (`npm run conteudo:relatorio`): 116 com mp3, 0 com áudio pago perdido. Portão em pacote de dado: nenhuma fala com mp3 muda de texto; toda unidade em `ensina` tem chunk na fala. Padaria corrigida (2 unidades que a fala não ensinava saíram; chunks "Nur mit" e "um halb" no currículo). Skill `escrever-falas`. Ficaram 24 falas sem chunk nos pacotes em código (lista no relatório), consertar ao migrar cada um.
3. [x] **Revisão espaçada no enredo em dado** (05/12/2026): modelos de pedido, lembrança de procedência, pistas de sentido, grupos, perfis e agendas dos reencontros (#325) saíram do código para `src/data/rpg/revisao/de.json`, com validador (dica que entrega a resposta, NPC fora do elenco, perfil que nunca estaria disponível) e prova de identidade. Amostra de conteúdo: 6 termos da padaria (Salz, Lauge, Handschuh, Schürze, Rezept, Waage) viram pedido da Frau Hug. Skill `criar-reencontro`. Sem tocar em FSRS/schedule.
4. [ ] **Arcos de enredo em JSON**: `arcos` no formato (CT-08), migrar `misterio-pao` como modelo.
5. [ ] **Uma quest nova feita só pelo pipeline**, como amostra para o sim do Caio antes de escalar (candidatas já previstas: #496 carreira do café, #495 encomendas entre moradores, #424 Saint-Claire).

## Próximo passo exato

Fatia 4 (arcos em dado). Ler `src/lib/rpg/arcos.ts` (93 linhas) e `src/lib/rpg/packs/misterio-pao.ts`; acrescentar `arcos` ao formato `historia/1` (capítulos com quest, espera em dias jogados, gancho, fios soltos) com ida e volta no exportador; migrar `misterio-pao` com fixture congelada (ele tem 28 mp3: o portão de áudio protege). Depois, candidata a 3b: `fr.json` de reencontros para Saint-Claire (um perfil, amostra).

## Pacotes TS ainda por migrar (elegíveis primeiro)

Profissões com o mesmo formato da padaria: `astronomo`, `solar`, `guia`. Depois os que usam campos ainda fora do formato (vínculos, arcos, festivais, cenas).
