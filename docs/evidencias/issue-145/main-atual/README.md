# Nova validação do PR #158 — 05/12/2026

Base: `0b79fa1` (`origin/main` disponível no checkout). Depois: `4bc6818`, com a main incorporada por merge. A base já inclui câmera de acompanhamento, resolução dinâmica, sombras de contato, correção de cor e mudanças de renderização no celular.

A comparação mantém a mesma câmera e o mesmo conjunto de assets para as duas revisões: apenas os 12 mapas 2K regenerados pelo gerador de chão HD, com os demais modelos nos fallbacks do kit. As [evidências originais](../README.md) com fachadas fotográficas e objetos HD permanecem válidas como referência da primeira entrega; esta rodada não usa uma cópia do pacote externo de produção.

| Cidade e vista | Antes (main) | Depois (PR atualizado) |
| --- | --- | --- |
| Altstadt, praça | [Captura](altstadt-antes-praca.jpg) | [Captura](altstadt-depois-praca.jpg) |
| Altstadt, rua leste | [Captura](altstadt-antes-rua.jpg) | [Captura](altstadt-depois-rua.jpg) |
| Altstadt, limite norte | [Captura](altstadt-antes-limite.jpg) | [Captura](altstadt-depois-limite.jpg) |
| Plaza Mayor, praça | [Captura](plaza-mayor-antes-praca.jpg) | [Captura](plaza-mayor-depois-praca.jpg) |
| Plaza Mayor, rua leste | [Captura](plaza-mayor-antes-rua.jpg) | [Captura](plaza-mayor-depois-rua.jpg) |
| Plaza Mayor, limite norte | [Captura](plaza-mayor-antes-limite.jpg) | [Captura](plaza-mayor-depois-limite.jpg) |

Na conciliação, o piso voltou ao nível de 1 cm da praça original (a rua continua 4,3 cm mais baixa e existe meio-fio elevado). Assim, os discos de sombra de contato introduzidos na main, a 1,5 cm, ficam acima das quatro zonas e dos decals. Mantivemos a sombra PCF do HD nas trocas de qualidade, os perfis de render, a câmera, a correção de cor e os modelos/locais da main. O bloom fica restrito às altas luzes da cena HD para não encobrir o detalhe das fachadas claras. Confira também o Alto com o pós completo: [Altstadt](altstadt-depois-praca-post.jpg) e [Plaza Mayor](plaza-mayor-depois-praca-post.jpg).

## Orçamento e verificações

O gerador reproduziu os 12 hashes SHA-256 da rodada anterior: **12.670.225 bytes** (12,67 MB decimais). O pacote reduzido de teste contém 0 → 12,67 MB em arquivos HD (sem contar o manifest); o ensaio original, com outros assets HD, registrou 76,07 → 88,74 MB. Não há novos GLBs nem peso dos mapas HD no Artifact ou no celular.

| Draw calls por quadro | Praça | Rua leste | Limite norte |
| --- | ---: | ---: | ---: |
| Altstadt | 378 → 393 | 269 → 289 | 230 → 303 |
| Plaza Mayor | 382 → 397 | 255 → 276 | 228 → 301 |

O comparativo principal usa Chromium 159, 1060 × 640, DPR 1, WebGL por software (ANGLE/SwiftShader), Alto, sombra PCF e pós desligado para comparar o desenho; inclui o passe de sombras e a sobreposição. A resolução dinâmica fica travada durante a medição. Com o pós completo, os dois quadros adicionais da praça registraram 406 e 410 chamadas, respectivamente. Não há medida de FPS nem GPU física.

- Os quatro materiais 2K (cor, normal, ARM compartilhado entre roughness e AO) foram conferidos nas duas cidades.
- Os 1.296 raios horizontais amostrados por cidade foram todos interceptados pelo entorno; copa a 6,38 m. Zonas sem sobreposição nas áreas amostradas. Disco de sombra acima das superfícies.
- Desktop Leve: mantém a geometria das zonas, usa os mapas de 512 px e retorna aos 2K no Alto.
- Celular emulado, Artifact simulado e site sem pacote: sem chão e entorno novos, sem transferir os mapas de 2K. O perfil de renderização e os demais assets seguem a main.
- Erro 404 no normal do asfalto: só o asfalto usa seu fallback, as outras três zonas continuam com 2K.

O relatório [medidas.json](medidas.json) contém as chamadas, triângulos, hashes e verificações.

## Reprodução

Com o `origin/main` numa instância Vite dev na porta 5145 e esta branch na porta 5146, execute:

```sh
node scripts/world/hd_ground.mjs /tmp/issue145-world
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 docs/evidencias/issue-145/captura.py /tmp/issue145-world --out docs/evidencias/issue-145/main-atual --com-post
```

O roteiro aceita `--city`, `--only`, `--fallbacks-only` e `--fallback` para repetir apenas uma etapa quando houver restrição de CPU.

## Verificação completa

`npm run check && npm run build` no commit `7fbe3a1`: sucesso (140 s no container; 156 arquivos de testes, 1.900 testes passando, 3 pulados). O Artifact ficou em 9.984.917 bytes, abaixo dos 16 MB do workflow. [Log](check-build.txt).
