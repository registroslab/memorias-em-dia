// Contas do diário: funções puras, sem tocar na tela. Datas são texto AAAA-MM-DD.

const dois = (n) => String(n).padStart(2, '0');
// Meio-dia em UTC: some e subtrai dias sem que o fuso ou o horário de verão mudem a data.
const emUtc = (data) => { const [a, m, d] = data.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d, 12)); };
const deUtc = (d) => `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}-${dois(d.getUTCDate())}`;

export function somarDias(data, dias) {
  const d = emUtc(data);
  d.setUTCDate(d.getUTCDate() + dias);
  return deUtc(d);
}
export const diaDaSemana = (data) => emUtc(data).getUTCDay();
const diasNoMes = (ano, mes) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();

export function dataValida(texto) {
  return /^\d{4}-\d{2}-\d{2}$/.test(texto) && deUtc(emUtc(texto)) === texto;
}

export function somarMeses(mes, quantos) {
  const [a, m] = mes.split('-').map(Number);
  const total = a * 12 + (m - 1) + quantos;
  return `${Math.floor(total / 12)}-${dois((total % 12) + 1)}`;
}

/** { vazios, dias: [{ data, dia, memoria, futuro }], feitos, passados } para um mês AAAA-MM. */
export function montarMes(porDia, mes, hoje) {
  const [ano, m] = mes.split('-').map(Number);
  const dias = Array.from({ length: diasNoMes(ano, m) }, (_, i) => {
    const data = `${mes}-${dois(i + 1)}`;
    return { data, dia: i + 1, memoria: porDia.get(data) ?? null, futuro: data > hoje };
  });
  return {
    vazios: diaDaSemana(`${mes}-01`),
    dias,
    feitos: dias.filter((d) => d.memoria).length,
    passados: dias.filter((d) => !d.futuro).length,
  };
}

export function montarAno(porDia, ano, hoje) {
  const meses = Array.from({ length: 12 }, (_, i) => ({ mes: `${ano}-${dois(i + 1)}`, ...montarMes(porDia, `${ano}-${dois(i + 1)}`, hoje) }));
  const soma = (campo) => meses.reduce((total, m) => total + m[campo], 0);
  return { meses, feitos: soma('feitos'), passados: soma('passados') };
}

/** A mesma data nos anos anteriores, do mais recente ao mais antigo. 29/02 só encontra 29/02. */
export function nesteDia(memorias, data) {
  const ano = Number(data.slice(0, 4));
  return memorias
    .filter((m) => m.data.slice(4) === data.slice(4) && m.data < data)
    .map((memoria) => ({ memoria, anos: ano - Number(memoria.data.slice(0, 4)) }))
    .sort((a, b) => a.anos - b.anos);
}

export const semAcento = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Todas as palavras precisam aparecer, em qualquer ordem. Da mais recente à mais antiga. */
export function buscar(memorias, texto) {
  const palavras = semAcento(texto).split(/\s+/).filter(Boolean);
  if (!palavras.length) return [];
  return memorias.filter((m) => {
    const alvo = semAcento([m.frase, m.lugar, m.pessoas].join(' '));
    return palavras.every((p) => alvo.includes(p));
  }).sort((a, b) => (a.data < b.data ? 1 : -1));
}

export const separarPessoas = (texto) => [...new Set(texto.split(',').map((p) => p.trim()).filter(Boolean))];

/** Pessoas e lugares mais repetidos, para sugerir. */
export function maisUsados(memorias, quantos) {
  const contagem = new Map();
  for (const m of memorias) {
    for (const nome of [...separarPessoas(m.pessoas), m.lugar].filter(Boolean)) contagem.set(nome, (contagem.get(nome) ?? 0) + 1);
  }
  return [...contagem].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')).slice(0, quantos).map(([nome]) => nome);
}

/** Memória antes e depois de um dia, para as setas. */
export function vizinhas(memorias, data) {
  return {
    anterior: memorias.filter((m) => m.data < data).at(-1)?.data ?? null,
    proxima: memorias.find((m) => m.data > data)?.data ?? null,
  };
}
