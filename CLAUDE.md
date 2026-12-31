# Memórias em Dia

Diário pessoal, de um único usuário: uma foto e uma frase por dia. Uso principal no celular. Faz parte da linha "em Dia" (Casa, Família e Séries).
Responda e escreva o código (nomes, comentários, textos da tela, commits) em português do Brasil.

## Arquitetura

- `app/`: interface estática em HTML, CSS e JavaScript puro (módulos ES), sem framework e sem etapa de build. Publicada no GitHub Pages.
- `apps-script/`: API em Google Apps Script. Lê e grava na planilha e na pasta de fotos do usuário.
- Planilha Google e pasta `Memórias em Dia` no Drive: única fonte dos dados. As fotos são particulares e só saem pela API.
- O aparelho guarda uma cópia dos textos, as miniaturas e uma fila de envio, para funcionar sem internet.

## Leia antes de programar

| Assunto | Arquivo |
|---|---|
| Telas e regras | `docs/especificacao.md` |
| Abas, pastas, ações da API e envio | `docs/dados-e-api.md` |
| Identidade comum dos apps "em Dia" | `docs/identidade-visual.md` |

`prototipo/index.html` é o protótipo aprovado: referência de telas, não de código nem de cores. As memórias dele são fictícias.
Se divergirem, valem a especificação e o guia visual.

## Regras que não podem ser quebradas

1. **O repositório é público.** Nunca grave em arquivo versionado: foto, frase, nome, e-mail, código de acesso, ID da planilha, da pasta ou do script, nem a URL da implantação. Antes de cada commit, confira o `git diff --staged`.
2. IDs e segredos ficam em Propriedades do script. O `CONFIG` guarda só o nome das chaves.
3. Nada é apagado de vez: a linha recebe `removido_em` e a foto vai para a lixeira do Drive.
4. Foto nunca fica pública nem com link compartilhado. O ID do Drive não sai do servidor.
5. Data é texto `AAAA-MM-DD`, no fuso America/Fortaleza. Nunca `new Date('AAAA-MM-DD')` nem `toISOString()` para saber o dia.
6. Dia passado pode ser registrado e editado; dia futuro, não. Um registro por dia.
7. Sem cobrança: nada de "sequência perdida" nem meta de dias.
8. O Log não copia frase, lugar nem pessoas.
9. Contas do diário ficam em `app/js/calculos.js`, em funções puras, sem tocar na tela.

## Como trabalhar neste projeto

- Mudanças pequenas e pontuais. Altere só o que foi pedido.
- Problema fora do pedido: aponte no final, não corrija por conta própria.
- Não instale dependência sem explicar o motivo e perguntar.
- Passo manual na conta Google ou no GitHub: explique clique a clique e espere a confirmação.
- Testes e prévia usam só dados fictícios.

## Comandos

- Testes: `node --test`
- Ver o app com dados fictícios: `node testes/apoio/servidor-local.mjs`
- Enviar a API: `cd apps-script && clasp push`
- Publicar na MESMA URL: `clasp create-version "descrição"` e `clasp update-deployment -V <n> <ID_DA_IMPLANTACAO>`. Só `push` não atualiza o app publicado.
- Publicar o app: `git push` na `main`. O GitHub testa, marca a versão e publica.
- Arquivo novo em `app/` entra na lista `ARQUIVOS` do `app/sw.js` (um teste confere).
