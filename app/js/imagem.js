// Prepara a foto no aparelho: reduz, faz a miniatura e escolhe a cor do dia.
// Desenhar de novo também tira da foto o local e os dados do aparelho.

const LADO_FOTO = 1600;
const LADO_MINI = 240;

/** Devolve { foto, mini, cor }: base64 sem prefixo e #rrggbb. Rejeita se o navegador não abrir o arquivo. */
export async function prepararImagem(arquivo) {
  const endereco = URL.createObjectURL(arquivo);
  try {
    const imagem = await abrir(endereco);
    const { naturalWidth: l, naturalHeight: a } = imagem;
    const escala = Math.min(1, LADO_FOTO / Math.max(l, a));
    const foto = desenhar(imagem, 0, 0, l, a, Math.max(1, Math.round(l * escala)), Math.max(1, Math.round(a * escala)));
    const lado = Math.min(l, a);
    const mini = desenhar(imagem, (l - lado) / 2, (a - lado) / 2, lado, lado, LADO_MINI, LADO_MINI);
    return { foto: paraBase64(foto, 0.82), mini: paraBase64(mini, 0.72), cor: corMarcante(mini) };
  } finally {
    URL.revokeObjectURL(endereco);
  }
}

function abrir(endereco) {
  return new Promise((resolver, rejeitar) => {
    const imagem = new Image();
    imagem.onload = () => (imagem.naturalWidth ? resolver(imagem) : rejeitar(new Error('Imagem vazia.')));
    imagem.onerror = () => rejeitar(new Error('Formato não aceito.'));
    imagem.src = endereco;
  });
}

function desenhar(imagem, x, y, l, a, largura, altura) {
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  const pincel = tela.getContext('2d');
  // Transparência viraria preto no JPEG.
  pincel.fillStyle = '#FFF';
  pincel.fillRect(0, 0, largura, altura);
  pincel.imageSmoothingQuality = 'high';
  pincel.drawImage(imagem, x, y, l, a, 0, 0, largura, altura);
  return tela;
}

function paraBase64(tela, qualidade) {
  const conteudo = tela.toDataURL('image/jpeg', qualidade).split(',')[1];
  if (!conteudo?.startsWith('/9j/')) throw new Error('Não foi possível converter a foto.');
  return conteudo;
}

function corMarcante(tela) {
  const { data } = tela.getContext('2d').getImageData(0, 0, tela.width, tela.height);
  return corDe(data);
}

/** Média em que a cor viva pesa mais que o cinza: a média simples deixaria todo dia marrom. */
export function corDe(pixels) {
  const soma = [0, 0, 0];
  let pesos = 0;
  for (let i = 0; i < pixels.length; i += 4 * 37) {
    const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const peso = 0.02 + ((Math.max(...rgb) - Math.min(...rgb)) / 255) ** 2;
    rgb.forEach((v, c) => { soma[c] += v * peso; });
    pesos += peso;
  }
  return `#${soma.map((v) => Math.round(v / pesos).toString(16).padStart(2, '0')).join('')}`;
}
