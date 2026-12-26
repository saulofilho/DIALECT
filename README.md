# DIALECT

Mostra onde um repositório se contradiz sobre a versão do Node.

```bash
node bin/dialect.mjs ../secscan
```

Saída 0 se o repositório concorda, 1 se discorda, 2 se algo deu errado. `--json` serve para outros programas. A versão desta máquina aparece, mas sozinha não reprova; use `--sem-maquina` para deixá-la de fora (padrão no CI).

## Onde ele procura

| Lugar | O que lê |
| --- | --- |
| `.nvmrc`, `.node-version`, `.tool-versions`, `mise.toml`, `netlify.toml` | a versão escolhida |
| `package.json` | `engines`, `devEngines`, `volta`, `@types/node` |
| Dockerfile, compose, GitLab CI, CircleCI | a imagem `node:X`, inclusive com `ARG` |
| GitHub Actions | `node-version`, inclusive com matriz e `env` |
| Markdown | frases como "Node.js 22" ou "Node 20 ou mais" |

`>=20` e `22` concordam. `>=22` e `20` discordam. Exemplos em bloco de código, pastas de teste, changelogs e versões que mudam sozinhas (`lts/*`) não contam, mas são listados.

## Limites

- O texto é lido por padrão de escrita, não por sentido: "não funciona no Node 18" ainda conta como 18.
- O mapa tem sete arquiteturas. Um repositório com mais de sete versões repete desenho.
- Acima de 6.000 arquivos, o mapa fica com os maiores e avisa.

## Mapa

![A cidade do secscan: bairros, torres com a versão e muros vermelhos onde há desacordo](media/mapa.png)

```bash
node bin/dialect.mjs ../secscan --mapa
```

Grava `dialect-secscan.html`, um arquivo só, que abre sem servidor e sem internet. `--saida` escolhe o nome.

| No repositório | No mapa |
| --- | --- |
| Pasta | Bairro, separado por avenida |
| Arquivo | Casa, mais alta quando tem mais linhas |
| Arquivo de teste | Árvore |
| Lockfile | Lago |
| Quem declara uma versão | Torre; cada versão tem sua arquitetura |
| Desacordo | Muro vermelho |
| Esta máquina | Ilha |

Quem não declara versão herda a do pacote mais próximo, subindo as pastas. O arquivo gerado contém os nomes dos seus arquivos: pense nisso antes de compartilhar o mapa de um repositório privado.

`moodboard/` guarda os estudos de visual, com dados do secscan.

## Créditos

Formato inspirado no [CarDOSgraphy](https://lab.mektxt.com/cardosgraphy/). Nenhum tile, letra ou código veio de lá. Letras PRECINCT e MARQUEE, do COLD CASE, sob a [SIL OFL 1.1](map/fonts/OFL.txt).

Precisa de Node 22 ou mais. Testes: `npm test`. Sem dependências.
