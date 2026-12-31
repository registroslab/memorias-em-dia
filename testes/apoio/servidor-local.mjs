// Abre o app neste computador com a API simulada e dados fictícios. Nada é gravado: ao reiniciar, volta ao início.
// Uso: node testes/apoio/servidor-local.mjs
// Com VERSAO=abc o sw.js sai como na publicação, para testar a troca de versão.
// Com VAZIO=1 abre sem nenhuma memória.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACESSO, criarApi } from './simulador.mjs';

const PORTA = Number(process.env.PORTA) || 4174;
const DEMORA_MS = 700;
const APP = fileURLToPath(new URL('../../app/', import.meta.url));
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

const fotos = JSON.parse(readFileSync(new URL('../dados/fotos-ficticias.json', import.meta.url), 'utf8'));
const CORES = ['#1b8fa6', '#ff8157', '#3f7f78', '#3d4a78', '#7f9aa8', '#4d9a4b', '#f08ca0', '#d49a5c', '#e8b04a', '#2b4a78'];
const FRASES = ['Vento bom e água morna', 'O céu inteiro ficou laranja', 'Café demorado e conversa boa', 'Voltando para casa a pé', 'Chuva a tarde inteira',
  'Piquenique improvisado', 'Bolo de chocolate para todos', 'Erramos o caminho e foi ótimo', 'Terminei o livro, enfim', 'Fogos vistos de longe'];
const LUGARES = ['Praia', 'Mirante', 'Cafeteria', 'Centro', 'Em casa', 'Parque', 'Em casa', 'Estrada', 'Varanda', 'Beira-mar'];
const PESSOAS = ['', 'Ana', 'Ana, Beto', 'Clara', '', 'Davi, Clara'];

const api = criarApi();
const chamar = (acao, dados) => {
  const resposta = api.chamar(acao, dados);
  if (!resposta.ok) throw new Error(`${acao}: ${resposta.erro.mensagem} ${api.estado.registros.at(-1) ?? ''}`);
};
const hoje = api.executar('hoje_()');
const diasAntes = (n) => new Date(Date.parse(`${hoje}T12:00:00Z`) - n * 864e5).toISOString().slice(0, 10);
const anosAntes = (n) => `${Number(hoje.slice(0, 4)) - n}${hoje.slice(4)}`;
if (!process.env.VAZIO) {
  const dias = [...Array.from({ length: 70 }, (_, i) => i + 1).filter((i) => i % 6).map(diasAntes), anosAntes(1), anosAntes(3)];
  dias.forEach((data, i) => {
    const n = i % 10;
    // Alguns dias só com frase, para conferir o quadro sem foto.
    const foto = i % 7 === 3 ? {} : { ...fotos[n], foto_chave: crypto.randomUUID(), cor: CORES[n] };
    chamar('guardar', { data, frase: FRASES[n], humor: i % 5, lugar: LUGARES[n], pessoas: PESSOAS[i % 6], foto_chave: '', cor: '', ...foto });
  });
}

createServer(async (pedido, resposta) => {
  const caminho = decodeURIComponent(new URL(pedido.url, 'http://localhost').pathname);
  if (caminho === '/api') {
    let corpo = '';
    for await (const parte of pedido) corpo += parte;
    await new Promise((seguir) => { setTimeout(seguir, DEMORA_MS); });
    resposta.setHeader('Content-Type', 'application/json');
    return resposta.end(api.contexto.doPost({ postData: { contents: corpo } }));
  }
  const arquivo = join(APP, normalize(caminho === '/' ? '/index.html' : caminho));
  try {
    if (!arquivo.startsWith(APP)) throw new Error('fora da pasta');
    let conteudo = await readFile(arquivo);
    if (process.env.VERSAO && caminho === '/sw.js') conteudo = String(conteudo).replaceAll('VERSAO_LOCAL', process.env.VERSAO);
    resposta.setHeader('Content-Type', TIPOS[extname(arquivo)] ?? 'application/octet-stream');
    resposta.setHeader('Cache-Control', 'no-store');
    return resposta.end(conteudo);
  } catch {
    resposta.statusCode = 404;
    return resposta.end('Não encontrado');
  }
}).listen(PORTA, '127.0.0.1', () => {
  console.log(`App:              http://localhost:${PORTA}`);
  console.log(`Endereço da API:  http://localhost:${PORTA}/api`);
  console.log(`Código de acesso: ${ACESSO} (fictício, 64 letras "a")`);
});
