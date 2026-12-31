# Memórias em Dia

Diário pessoal: uma foto e uma frase por dia, com calendário, "neste dia" e busca.

- Interface: GitHub Pages (`app/`)
- API e dados: Google Apps Script, planilha e pasta particular no Google Drive (`apps-script/`)

As fotos e as frases não ficam neste repositório.

## Instalar

1. `npm install -g @google/clasp` e `clasp login`, na conta Google pessoal.
2. Em `apps-script/`: `clasp create-script --title "Memórias em Dia"`, `clasp push`, `clasp create-version "1"` e `clasp create-deployment -V 1`.
3. No editor (`clasp open-script`), execute `instalar` e autorize. Ele cria a planilha, a pasta das fotos, a cópia semanal e o código de acesso, que aparece uma vez no registro de execução.
4. No GitHub: Settings > Pages > Source > GitHub Actions.
5. Abra o app e informe o endereço da API (termina em `/exec`) e o código de acesso.

Para trocar o código de acesso, execute `gerarAcesso`. Para conferir tudo, `diagnosticar`.

## Testes

`node --test`. Para ver o app com dados fictícios: `node testes/apoio/servidor-local.mjs`
