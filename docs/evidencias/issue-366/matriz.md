# Matriz do portão E2E (W26)

Build do site: `e5401f7-96b33e298a`. Build B: `b2e2e00-96b33e298a` (simulado: mesmo bundle, outra versão).

Artifact simulado não é o Artifact real. Cada linha usa um perfil descartável em Chromium.

| Caso | Idioma(s) | Viewport | Modo | Versão observada | Resultado | Tempo (s) |
|---|---|---|---|---|---|---:|
| 01-importar-alvo-card | de | 1280×900 | site-sem-ia | e5401f7-96b33e298a | verde | 14.4 |
| 01-importar-alvo-card | de | 390×844 | site-sem-ia | e5401f7-96b33e298a | verde | 9.3 |
| 02-revisar-recarregar | de | 1280×900 | site-sem-ia | e5401f7-96b33e298a | verde | 17.2 |
| 02-revisar-recarregar | de | 390×844 | site-sem-ia | e5401f7-96b33e298a | verde | 16.5 |
| 03-troca-idioma-sem-vazamento | de → ja → ar → de | 1280×900 | site-sem-ia | e5401f7-96b33e298a | verde | 17.0 |
| 03-troca-idioma-sem-vazamento | de → ja → ar → de | 390×844 | site-sem-ia | e5401f7-96b33e298a | verde | 12.2 |
| 04-offline | de | 1280×900 | site-offline | e5401f7-96b33e298a | verde | 25.2 |
| 05-retomada-de-rede | de | 1280×900 | site-offline-retomada | e5401f7-96b33e298a | verde | 27.0 |
| 06-atualizacao-com-resposta-em-curso | de | 1280×900 | site-atualizacao | e5401f7-96b33e298a → b2e2e00-96b33e298a | verde | 21.3 |
| 07-autoteste-do-portao | de | 1280×900 | site-autoteste | e5401f7-96b33e298a | verde | 65.8 |

10/10 execuções verdes; 0 exceções de página e 0 erros não esperados (total); 15 erros esperados registrados.
