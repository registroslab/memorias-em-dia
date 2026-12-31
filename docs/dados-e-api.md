# Dados e API

## Planilha

Aba `Memorias`, uma linha por dia. Colunas achadas pelo nome do cabeçalho.

| Coluna | Formato |
|---|---|
| `data` | texto `AAAA-MM-DD` |
| `autor` | `dono`; existe para a família poder entrar depois |
| `frase`, `lugar`, `pessoas` | texto; pessoas separadas por vírgula |
| `humor` | 0 a 4 ou vazio |
| `foto_chave` | identificador da foto, criado no aparelho |
| `foto_id`, `mini_id` | IDs no Drive; nunca saem do servidor |
| `cor` | `#rrggbb` |
| `criado_em`, `atualizado_em`, `removido_em` | data e hora em UTC |

Aba `Log`: `quando`, `acao`, `resultado`, `mensagem` (só a data do dia).

Pasta: `Memórias em Dia/2027/01/2027-01-01.jpg`, com `2027-01-01 (miniatura).jpg` ao lado. Cópia semanal da planilha em pasta própria, com as 8 últimas.

## Propriedades do script

`PLANILHA_ID`, `PASTA_ID`, `ACESSO_TOKEN`, `COPIAS_PASTA_ID`, `COPIAS_IDS`. Todas criadas por `instalar()`.

## Pedidos

`POST` com `{ acesso, acao, dados }`. Resposta: `{ ok: true, dados }` ou `{ ok: false, erro: { codigo, mensagem } }`.

| Ação | Dados | Resposta |
|---|---|---|
| `carregar` | | `memorias`, `horario` |
| `guardar` | o dia inteiro; `foto` e `mini` em base64 só se a foto for nova | `memoria` |
| `apagar` | `data` | `data` |
| `fotos` | `chaves`, `tamanho`: `mini` (até 40) ou `grande` (até 4) | `fotos`: chave → base64 |

Repetir um pedido tem o mesmo efeito de fazê-lo uma vez. Guardar um dia apagado com a mesma `foto_chave` tira a foto da lixeira.

Erros: `ACESSO_NEGADO`, `DADOS_INVALIDOS`, `FALTA_FOTO`, `OCUPADO`, `INTERNO`.

## Ordem da gravação

1. A foto nova é criada no Drive, fora da trava.
2. Com a trava, a linha é gravada.
3. Só então a foto antiga vai para a lixeira. Se a linha falhar, quem vai é a foto nova.

## No aparelho

`localStorage` (`memorias-em-dia:`): credenciais, fila, recusadas e rascunhos. IndexedDB: cópia dos textos, miniaturas e as últimas 80 fotos inteiras. Foto ainda não enviada nunca é descartada.
