// Executa os arquivos de apps-script/ com planilha, trava e Drive simulados.
import vm from 'node:vm';
import { readdirSync, readFileSync } from 'node:fs';

const PASTA = new URL('../../apps-script/', import.meta.url);

class Aba {
  constructor() { this.celulas = []; this.formatos = []; this.maxLinhas = 5; this.maxColunas = 4; }
  getMaxRows() { return this.maxLinhas; }
  getMaxColumns() { return this.maxColunas; }
  getLastRow() { return this.celulas.reduce((u, l, i) => ((l ?? []).some((v) => v !== '' && v !== undefined) ? i + 1 : u), 0); }
  getLastColumn() { return Math.max(0, ...this.celulas.map((l) => (l ?? []).length)); }
  insertRowsAfter(_, n) { this.maxLinhas += n; }
  insertColumnsAfter(_, n) { this.maxColunas += n; }
  setFrozenRows() {}
  getRange(linha, coluna, linhas = 1, colunas = 1) {
    if (linha + linhas - 1 > this.maxLinhas || coluna + colunas - 1 > this.maxColunas) throw new Error('Fora da grade');
    const cada = (f) => { for (let i = 0; i < linhas; i++) for (let j = 0; j < colunas; j++) f(i, j, linha - 1 + i, coluna - 1 + j); };
    const faixa = {
      getValues: () => Array.from({ length: linhas }, (_, i) => Array.from({ length: colunas }, (_, j) => this.celulas[linha - 1 + i]?.[coluna - 1 + j] ?? '')),
      setValues: (valores) => {
        if (valores.length !== linhas || valores.some((l) => l.length !== colunas)) throw new Error('Tamanho errado');
        cada((i, j, l, c) => { (this.celulas[l] ??= [])[c] = converter(valores[i][j], this.formatos[l]?.[c]); });
        return faixa;
      },
      setNumberFormats: (f) => { cada((i, j, l, c) => { (this.formatos[l] ??= [])[c] = f[i][j]; }); return faixa; },
      setNumberFormat: (f) => { cada((i, j, l, c) => { (this.formatos[l] ??= [])[c] = f; }); return faixa; },
      setFontWeight: () => faixa,
    };
    return faixa;
  }
}

// Imita o Sheets: consome o apóstrofo, cria fórmula e converte data em coluna sem formato de texto.
function converter(valor, formato) {
  if (typeof valor !== 'string') return valor;
  if (valor.startsWith("'")) return valor.slice(1);
  if (valor.startsWith('=')) throw new Error('Virou fórmula: ' + valor);
  if (formato !== '@' && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return new Date(valor);
  return valor;
}

export const ACESSO = 'a'.repeat(64);

/** Drive de mentira. `arquivos`: Map de id para { nome, pai, pasta, lixo, bytes }. */
function criarDrive() {
  const arquivos = new Map();
  let total = 0;
  const novo = (dados) => { const id = `arq${++total}`; arquivos.set(id, { lixo: false, ...dados }); return abrir(id); };
  const abrir = (id) => {
    const item = arquivos.get(id);
    if (!item) throw new Error('Não existe: ' + id);
    return {
      getId: () => id,
      isTrashed: () => item.lixo,
      setTrashed: (v) => { item.lixo = v; },
      getSharingAccess: () => 'particular',
      getBlob: () => ({ getBytes: () => item.bytes }),
      makeCopy: (nome, pasta) => novo({ nome, pai: pasta.getId(), copia: true }),
      createFolder: (nome) => novo({ nome, pai: id, pasta: true }),
      createFile: (blob) => novo({ nome: blob.nome, pai: id, bytes: blob.bytes }),
      getFoldersByName: (nome) => {
        const achadas = [...arquivos].filter(([, a]) => a.pasta && a.pai === id && a.nome === nome).map(([chave]) => chave);
        return { hasNext: () => achadas.length > 0, next: () => abrir(achadas.shift()) };
      },
    };
  };
  return { arquivos, servico: { Access: { PRIVATE: 'particular' }, getFileById: abrir, getFolderById: abrir, createFolder: (nome) => novo({ nome, pasta: true }) }, novo };
}

/** `semConjunto`: a leitura de várias fotos de uma vez falha, e vale a leitura uma a uma. */
export function criarApi({ semConjunto = false, instalada = true } = {}) {
  const abas = {};
  const propriedades = instalada ? { ACESSO_TOKEN: ACESSO } : {};
  const drive = criarDrive();
  const estado = { travada: false, registros: [], abas, propriedades, arquivos: drive.arquivos, gatilhos: [], aoGravar: null };
  const registrar = (...textos) => estado.registros.push(textos.join(' '));
  const planilha = {
    getSheetByName: (n) => abas[n] ?? null,
    insertSheet: (n) => (abas[n] = new Aba()),
    setSpreadsheetTimeZone() {},
  };
  const passo = (funcao) => { const p = { timeBased: () => p, onWeekDay: () => p, atHour: () => p, create: () => estado.gatilhos.push({ getHandlerFunction: () => funcao }) }; return p; };
  const contexto = vm.createContext({
    console: { log: registrar, warn: registrar, error: registrar },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (n) => propriedades[n] ?? null, setProperty: (n, v) => { propriedades[n] = v; } }) },
    SpreadsheetApp: { openById: () => planilha, create: (nome) => ({ getId: () => drive.novo({ nome, planilha: true }).getId() }), flush() { estado.aoGravar?.(); } },
    DriveApp: drive.servico,
    ScriptApp: {
      WeekDay: { SUNDAY: 'domingo' },
      getOAuthToken: () => 'token',
      getProjectTriggers: () => [...estado.gatilhos],
      deleteTrigger: (t) => { estado.gatilhos = estado.gatilhos.filter((g) => g !== t); },
      newTrigger: passo,
    },
    LockService: { getScriptLock: () => ({
      tryLock: () => { if (estado.dentro) throw new Error('Trava dentro de trava'); if (estado.travada) return false; estado.dentro = true; return true; },
      releaseLock() { estado.dentro = false; },
    }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType: () => t }) },
    UrlFetchApp: { fetchAll: (pedidos) => {
      if (semConjunto) throw new Error('Sem permissão');
      return pedidos.map(({ url }) => {
        const item = drive.arquivos.get(decodeURIComponent(url.split('/').at(-1).split('?')[0]));
        return { getResponseCode: () => (item ? 200 : 404), getContent: () => item.bytes };
      });
    } },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      base64Decode: (t) => Buffer.from(t, 'base64'),
      base64Encode: (b) => Buffer.from(b).toString('base64'),
      newBlob: (bytes, tipo, nome) => ({ bytes, tipo, nome }),
      formatDate: (d, fuso) => new Intl.DateTimeFormat('en-CA', { timeZone: fuso }).format(d),
    },
  });
  for (const nome of readdirSync(PASTA).filter((n) => n.endsWith('.js'))) {
    vm.runInContext(readFileSync(new URL(nome, PASTA), 'utf8'), contexto, { filename: nome });
  }
  if (instalada) vm.runInContext('instalar()', contexto);
  const executar = (codigo) => vm.runInContext(codigo, contexto);
  const chamar = (acao, dados, acesso = ACESSO) => JSON.parse(contexto.doPost({ postData: { contents: JSON.stringify({ acesso, acao, dados }) } }));
  return { estado, executar, chamar, contexto };
}
