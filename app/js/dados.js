// Aplica no aparelho, antes da resposta do servidor, o que a pessoa fez.

/** Dia de hoje em Fortaleza, como texto AAAA-MM-DD. */
export function dataDeHoje(agora = new Date()) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(agora);
  const parte = (tipo) => partes.find((p) => p.type === tipo).value;
  return `${parte('year')}-${parte('month')}-${parte('day')}`;
}

/** Devolve dados novos, sem mexer nos recebidos. Repetir a mesma ação não muda o resultado. */
export function aplicarAcao(dados, { acao, dados: pedido }) {
  const outras = dados.memorias.filter((m) => m.data !== pedido.data);
  if (acao === 'apagar') return { ...dados, memorias: outras };
  if (acao === 'guardar') {
    const memorias = [...outras, { ...pedido }].sort((a, b) => (a.data < b.data ? -1 : 1));
    return { ...dados, memorias };
  }
  return dados;
}
