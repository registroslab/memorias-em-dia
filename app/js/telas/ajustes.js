// Ajustes: conexão, exportação, código de acesso, versão e saída.

import { baixarArquivo, criar } from '../dom.js';
import { contar, dataCurta } from '../formatos.js';
import { botaoVoltar, confirmar } from '../pecas.js';
import { versaoCurta } from '../versao.js';

const NOMES_DAS_ACOES = { guardar: 'Guardar', apagar: 'Apagar' };

/** Uma linha sobre a alteração que o servidor não aceitou. */
export const descreverRecusada = ({ acao, dados }) => `${NOMES_DAS_ACOES[acao]} ${dataCurta(dados.data)}${dados.frase ? `: ${dados.frase}` : ''}`;

/** Conteúdo do arquivo exportado. Não leva o endereço da API nem o código de acesso. */
export function montarExportacao({ memorias, horario }, { exportadoEm, pendentes }) {
  return {
    app: 'memorias-em-dia',
    formato: 1,
    exportado_em: exportadoEm,
    // Quando os dados saíram da planilha, e quantas alterações deste aparelho ainda não tinham chegado lá.
    dados_de: horario ?? '',
    alteracoes_nao_enviadas: pendentes,
    memorias: memorias.map(({ data, frase, humor, lugar, pessoas, foto_chave: foto }) => ({ data, frase, humor, lugar, pessoas, tem_foto: Boolean(foto) })),
  };
}

export function telaAjustes(app) {
  const recusadas = criar('section', { class: 'bloco' });
  const conexao = criar('p');
  const botaoExportar = criar('button', { type: 'button', class: 'botao botao-vazado', onclick: exportar }, 'Exportar meus dados');
  const erroCodigo = criar('p', { class: 'erro', role: 'alert' });
  const campoCodigo = criar('input', { type: 'password', name: 'password', autocomplete: 'current-password' });
  const botaoCodigo = criar('button', { type: 'submit', class: 'botao botao-vazado' }, 'Trocar código');

  const elemento = criar('div', { class: 'ajustes' },
    criar('div', { class: 'barra-voltar' }, botaoVoltar(app.voltar)),
    criar('h1', { class: 'titulo' }, 'Ajustes'),
    recusadas,
    bloco('Conexão', null, conexao),
    bloco('Seus dados', 'Tudo fica na planilha e na pasta "Memórias em Dia" do seu Google Drive, só para você. Aqui você baixa um arquivo JSON com os textos. As fotos ficam no Drive.',
      botaoExportar),
    bloco('Código de acesso', 'Se você gerou um código novo no servidor, digite aqui.',
      criar('form', { novalidate: true, onsubmit: trocarCodigo },
        criar('label', { class: 'campo' }, 'Código de acesso novo', campoCodigo), erroCodigo, botaoCodigo)),
    bloco('Versão', versaoCurta),
    bloco('Sair deste aparelho', 'Apaga daqui o código de acesso, as fotos e a cópia dos dados. O que já foi enviado continua no seu Drive.',
      criar('button', { type: 'button', class: 'botao botao-perigo', onclick: sair }, 'Sair deste aparelho')));

  function desenharRecusadas() {
    const lista = app.recusadas();
    recusadas.hidden = !lista.length;
    recusadas.replaceChildren(
      criar('h2', { class: 'secao' }, 'Alterações não aceitas'),
      criar('p', {}, 'O servidor recusou o que está abaixo, e por isso não aparece no seu diário. Se o motivo for a data, confira o relógio do aparelho.'),
      criar('ul', { class: 'recusadas' }, lista.map((a) => criar('li', {}, descreverRecusada(a), criar('small', {}, a.motivo)))),
      criar('button', { type: 'button', class: 'botao', onclick: () => app.tentarRecusadas() }, 'Tentar de novo'),
      criar('button', { type: 'button', class: 'botao botao-perigo', onclick: () => descartar(lista) }, 'Descartar'));
  }

  async function descartar(lista) {
    if (await confirmar(`Descartar ${contar(lista.length, 'alteração', 'alterações')}? Não dá para desfazer.`, 'Descartar')) {
      app.descartarRecusadas(lista.map((a) => a.chave));
    }
  }

  async function exportar() {
    if (botaoExportar.disabled) return;
    botaoExportar.disabled = true;
    botaoExportar.textContent = 'Preparando…';
    try {
      const { atuais, estado, pendentes } = await app.dadosAtuais();
      const conteudo = montarExportacao(atuais, { exportadoEm: new Date().toISOString(), pendentes });
      // O começo do nome está no .gitignore: o arquivo nunca entra no repositório.
      baixarArquivo(new Blob([JSON.stringify(conteudo, null, 1)], { type: 'application/json' }), `exportacao-memorias-em-dia-${app.hoje()}.json`);
      app.avisar(estado === 'salvo'
        ? 'Arquivo salvo nos downloads deste aparelho.'
        : 'Não falei com o servidor. O arquivo tem a cópia guardada neste aparelho.');
    } catch (erro) {
      console.error(erro);
      app.avisar('Não consegui gerar o arquivo. Tente de novo.');
    } finally {
      botaoExportar.disabled = false;
      botaoExportar.textContent = 'Exportar meus dados';
    }
  }

  async function trocarCodigo(evento) {
    evento.preventDefault();
    const codigo = campoCodigo.value.trim();
    if (botaoCodigo.disabled) return;
    erroCodigo.textContent = codigo ? '' : 'Digite o código novo.';
    if (!codigo) return;
    botaoCodigo.disabled = true;
    try {
      await app.trocarCodigo(codigo);
      campoCodigo.value = '';
      app.avisar('Código trocado.');
    } catch (erro) {
      erroCodigo.textContent = erro.codigo === 'ACESSO_NEGADO'
        ? 'Código inválido. O anterior continua valendo neste aparelho.' : erro.message;
    } finally {
      botaoCodigo.disabled = false;
    }
  }

  async function sair() {
    const pendentes = app.pendentes();
    const aviso = pendentes
      ? `${contar(pendentes, 'alteração ainda não foi enviada e será perdida', 'alterações ainda não foram enviadas e serão perdidas')}. Sair mesmo assim?`
      : 'Sair deste aparelho? Para voltar, você vai precisar do endereço da API e do código de acesso.';
    if (await confirmar(aviso, 'Sair')) await app.sair();
  }

  return { elemento, sempre: true, atualizar() { conexao.textContent = `${app.gravacao()}.`; desenharRecusadas(); } };
}

const bloco = (titulo, texto, ...conteudo) => criar('section', { class: 'bloco' },
  criar('h2', { class: 'secao' }, titulo), texto && criar('p', {}, texto), ...conteudo);
