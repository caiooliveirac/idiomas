# Evidências da integração · #167

- [Registro da Campanha](campanha.json) e [praça com os seis moradores](x-praca.jpg). O navegador entrou pela aba Campanha no caderno alemão. O log guarda o URL e o SHA-256 do GLB, os clipes selecionados pelo controle da página e a troca no mesmo esqueleto.
- [Prova no build servido por `server/static.mjs`](campanha-build.json). O teste de rede repetiu as quatro entradas com `IDIOMAS_WORLD_DIR`.
- [Campanha sem parâmetro](controle-praca.jpg). O controle abriu pelo mesmo caminho e carregou o kit comum.
- [Medições da W22](w22.json), [praça Leve](w22-x-leve.jpg) e [praça Alto](w22-x-alto.jpg). A fábrica regional da #150 roda com o elenco de teste e contato agrupado dos seis moradores.
- [Pacote HD do piloto](pacote/hd/piloto-141/x/manifest.json). A pasta `pacote/` pode ser usada como `IDIOMAS_WORLD_DIR` para servir o GLB CC0 durante a revisão local. A árvore segue o mesmo formato da saída do gerador.
- [Integração, receitas e orçamentos](../issue-141/integracao.md).

## Repetir a medição regional

O ensaio usa `origin/mission/122` em `9a7536a56f7e6c10ca170ca6090c03b1fe5ff1cf` (veja a revisão completa em `w22.json`) e os scripts da #150. Em um checkout isolado dessa revisão, copie os arquivos abaixo da #167 e aplique o [patch do ensaio](w22-ensaio.patch), que afeta apenas o script de captura. O `build.ts` de W22 conserva seu carregador e recebe a mesma montagem de `pilotResidents` usada na Campanha desta parte.

```sh
export FONTE_PILOTO=/work/repo
cp "$FONTE_PILOTO"/src/lib/world/pilot{.ts,-contract.json} src/lib/world/
git apply --unidiff-zero "$FONTE_PILOTO"/docs/evidencias/issue-167/w22-ensaio.patch
node --input-type=module <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
const build = 'src/views/world3d/build.ts'
const pilot = readFileSync(new URL(build, 'file://' + process.env.FONTE_PILOTO + '/'), 'utf8')
const runtime = pilot.slice(pilot.indexOf('function animatedRig('), pilot.indexOf('/** Troca de animação'))
const region = readFileSync(build, 'utf8')
writeFileSync(build, pilot.split('\n').filter(line => /lib\/world\/pilot/.test(line)).join('\n') + '\n' +
  region.replace('/** Troca de animação', runtime + '/** Troca de animação'))
JS
```

Gere a arte regional com o [procedimento da W22](https://github.com/caiooliveirac/idiomas/blob/9a7536a56f7e6c10ca170ca6090c03b1fe5ff1cf/docs/specs/W22-mundo-conectado.md#gerar-e-instalar-o-pacote-da-região). Instale o `hd/` do pacote da #167 no mesmo `IDIOMAS_WORLD_DIR`. Sirva esse checkout com Vite em `5188` e `server/static.mjs` em `3188`. Use o mesmo diretório de saída nas duas chamadas para que o relatório tenha os dois cenários.

```sh
export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers
export SHOT_ORIGIN=http://127.0.0.1:5188 SHOT_ASSETS=http://127.0.0.1:3188
export SHOT_OUT=/tmp/medidas-167-w22 SHOT_PROFILE=desktop SHOT_VIEW=praca SHOT_QUICK=1
node scripts/world/shot_150.mjs controle
node scripts/world/shot_150.mjs piloto
```

O ensaio manteve a praça, as luzes, a câmera, os moradores e o avatar da W22. Acrescentou seis instâncias de X, cada uma com o seu mixer e com contato instanciado no chão. O mapa direcional da W22 ficou reservado ao cenário. O Alto inclui um quadro com renovação do mapa de sombra. O Chromium rodou com SwiftShader em Intel Xeon Ice Lake, sem GPU física. As contagens servem para orçamento. A amostra curta não estabelece FPS de aparelho ou desempenho em percurso.
