# #165 · França, mapa-múndi e Mundo (beta)

As capturas e as medidas de renderização fazem parte do dossiê da missão. [Capturas da França e do atlas](../issue-122/franca/)

- [Travessias, isolamento de caderno, fallback e atalhos de missões em francês](travessias.json)
- [Artifact com a rede bloqueada](artifact.json)
- [Manifesto francês e créditos](../issue-122/franca/manifest.json)
- [Guia para criar outra região](../../mundo-regioes.md)

Para reproduzir as verificações, gere e sirva o pacote francês conforme o guia. Inicie o Vite na porta 5165, execute o build do Artifact e use o Chromium do Playwright.

```sh
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/world/shot_165.mjs capturas
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/world/shot_165.mjs visitas
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/world/shot_165.mjs artifact
```

Os argumentos podem ser omitidos para executar os três cenários em sequência. `medir` atualiza somente o JSON de medições. O cenário `visitas` usa o site sem o pacote opcional e um caderno em foco por sessão. A auditoria começa após a inicialização da Campanha e inclui a contagem de tempo no diário do caderno ativo. O argumento `missoes` roda isoladamente a abertura dos três atalhos de Saint-Claire e verifica os acessos ao caderno francês. O cenário `capturas` carrega os arquivos regionais pelo servidor local. O Chromium usa ANGLE/SwiftShader por software.
