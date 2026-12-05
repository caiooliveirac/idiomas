# Matriz do portão E2E (W26)

Build do site: `c5e4048-ba7e46cb27`. Build B: `b2e2e00-ba7e46cb27` (simulado: mesmo bundle, outra versão).

Artifact simulado não é o Artifact real. Cada linha usa um perfil descartável em Chromium.

| Caso | Idioma(s) | Viewport | Modo | Versão observada | Resultado | Tempo (s) |
|---|---|---|---|---|---|---:|
| 01-importar-alvo-card | de | 1280×900 | site-sem-ia | c5e4048-ba7e46cb27 | verde | 12.3 |
| 01-importar-alvo-card | de | 390×844 | site-sem-ia | c5e4048-ba7e46cb27 | verde | 11.5 |
| 02-revisar-recarregar | de | 1280×900 | site-sem-ia | c5e4048-ba7e46cb27 | verde | 19.4 |
| 02-revisar-recarregar | de | 390×844 | site-sem-ia | c5e4048-ba7e46cb27 | verde | 18.7 |
| 03-troca-idioma-sem-vazamento | de → ja → ar → de | 1280×900 | site-sem-ia | c5e4048-ba7e46cb27 | verde | 13.7 |
| 03-troca-idioma-sem-vazamento | de → ja → ar → de | 390×844 | site-sem-ia | c5e4048-ba7e46cb27 | verde | 8.9 |
| 04-offline | de | 1280×900 | site-offline | c5e4048-ba7e46cb27 | verde | 18.2 |
| 05-retomada-de-rede | de | 1280×900 | site-offline-retomada | c5e4048-ba7e46cb27 | verde | 25.4 |
| 06-atualizacao-com-resposta-em-curso | de | 1280×900 | site-atualizacao | c5e4048-ba7e46cb27 → b2e2e00-ba7e46cb27 | verde | 13.6 |
| 07-autoteste-do-portao | de | 1280×900 | site-autoteste | c5e4048-ba7e46cb27 | verde | 57.3 |
| 08-site-sem-ia | de | 1280×900 | site-sem-ia | c5e4048-ba7e46cb27 | verde | 10.2 |
| 08-site-sem-ia | de | 390×844 | site-sem-ia | c5e4048-ba7e46cb27 | verde | 10.6 |
| 09-artifact-sem-sample | de | 1280×900 | artifact-simulado-sem-sample | c5e4048-ba7e46cb27 | verde | 20.5 |
| 10-artifact-sem-voz | de | 390×844 | artifact-simulado-sem-tts-dictation | c5e4048-ba7e46cb27 | verde | 12.8 |
| 11-situacao-ou-alternativa | de | 1280×900 | site-sem-ia | c5e4048-ba7e46cb27 | verde | 24.4 |
| 12-campanha-ida-e-volta | de | 1280×900 | site-sem-ia | c5e4048-ba7e46cb27 | verde | 164.0 |
| 12-campanha-ida-e-volta | de | 390×844 | site-sem-ia | c5e4048-ba7e46cb27 | verde | 137.3 |
| 13-arabe-rtl-celular | ar | 390×844 | site-sem-ia | c5e4048-ba7e46cb27 | verde | 10.2 |
| 14-japones-celular | ja | 390×844 | site-sem-ia | c5e4048-ba7e46cb27 | verde | 15.6 |

19/19 execuções verdes; 0 exceções de página e 0 erros não esperados (total); 32 erros esperados registrados.
