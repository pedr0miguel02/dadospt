/**
 * Imagem de uma tabela de países para partilhar: PNG com 1200 px de largura, desenhado num
 * canvas a partir das mesmas linhas que a tabela da página mostra (pela mesma ordem). Leva o
 * título, o ano, a unidade, a ordem, a fonte e a assinatura do Lusómetro, e é sempre clara,
 * como as imagens dos gráficos.
 */
import { ALTURA_ASSINATURA, c, carregarLetra, desenharAssinatura, desenharContaX, ESCALA, ESPACO_CONTA_X, larguraAssinatura, letra, MARGEM, partir, retanguloRedondo } from "./imagemGrafico";

export interface LinhaTabelaImagem {
  posicao: number;
  nome: string;
  valor: string;
  /** Fração da barra (0 a 1). */
  barra: number;
  /** Ex.: "↑ +4,4 %", ou null sem valor do ano anterior. */
  variacao: string | null;
}

export interface OpcoesTabelaImagem {
  titulo: string;
  subtitulo: string;
  colunaValor: string;
  colunaPais: string;
  linhas: LinhaTabelaImagem[];
  fonte: string;
  endereco: string;
}

const L = 1200;
const ALTURA_LINHA = 36;

export async function desenharTabela(o: OpcoesTabelaImagem): Promise<Blob> {
  await carregarLetra();
  const cabeca = 150;
  const painelTopo = cabeca + 10;
  const painelAltura = 52 + o.linhas.length * ALTURA_LINHA + 14;
  // A fonte (até duas linhas) e, por baixo, afastada, a conta do X
  const medir = document.createElement("canvas").getContext("2d");
  if (!medir) throw new Error("Este navegador não consegue desenhar a imagem.");
  const wAssinatura = larguraAssinatura(medir, o.endereco) + 10;
  letra(medir, 500, 15);
  const linhasFonte = partir(medir, o.fonte, L - 2 * MARGEM - wAssinatura, 2);
  const ultimaLinha = 26 + (linhasFonte.length - 1) * 19;
  const A = painelTopo + painelAltura + 20 + Math.max(ALTURA_ASSINATURA + 8, ultimaLinha + ESPACO_CONTA_X + 26);
  const tela = document.createElement("canvas");
  tela.width = L * ESCALA;
  tela.height = A * ESCALA;
  const ctx = tela.getContext("2d");
  if (!ctx) throw new Error("Este navegador não consegue desenhar a imagem.");
  ctx.scale(ESCALA, ESCALA);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = c("--pedra");
  ctx.fillRect(0, 0, L, A);

  // Título e subtítulo
  let tam = 38;
  letra(ctx, 800, tam, "semi-expanded");
  let titulo = partir(ctx, o.titulo, L - 2 * MARGEM, 1);
  if (ctx.measureText(o.titulo).width > L - 2 * MARGEM) {
    tam = 32;
    letra(ctx, 800, tam, "semi-expanded");
    titulo = partir(ctx, o.titulo, L - 2 * MARGEM, 1);
  }
  ctx.fillStyle = c("--tinta");
  ctx.fillText(titulo[0], MARGEM, 44 + tam);
  letra(ctx, 400, 19);
  ctx.fillStyle = c("--tinta-2");
  ctx.fillText(partir(ctx, o.subtitulo, L - 2 * MARGEM, 1)[0], MARGEM, 44 + tam + 40);

  // Painel com a tabela
  const px = 40;
  const pw = L - 80;
  ctx.fillStyle = c("--superficie");
  retanguloRedondo(ctx, px, painelTopo, pw, painelAltura, 16);
  ctx.fill();

  const xPos = px + 52;          // fim do número de ordem (alinhado à direita)
  const xNome = px + 78;
  const xBarra = px + 560;
  const wBarra = 180;
  const xValor = px + 880;       // fim do valor (alinhado à direita)
  const xVar = px + 930;

  letra(ctx, 600, 15);
  ctx.fillStyle = c("--tinta-2");
  ctx.textAlign = "right";
  ctx.fillText("N.º", xPos, painelTopo + 34);
  ctx.fillText(o.colunaValor, xValor, painelTopo + 34);
  ctx.textAlign = "left";
  ctx.fillText(o.colunaPais, xNome, painelTopo + 34);
  ctx.fillText("Face ao ano anterior", xVar, painelTopo + 34);

  o.linhas.forEach((l, i) => {
    const y = painelTopo + 52 + i * ALTURA_LINHA;
    ctx.strokeStyle = c("--grelha");
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 16, y);
    ctx.lineTo(px + pw - 16, y);
    ctx.stroke();
    const base = y + 24;
    letra(ctx, 400, 16);
    ctx.fillStyle = c("--tinta-3");
    ctx.textAlign = "right";
    ctx.fillText(String(l.posicao), xPos, base);
    ctx.textAlign = "left";
    letra(ctx, 600, 17);
    ctx.fillStyle = c("--tinta");
    ctx.fillText(partir(ctx, l.nome, xBarra - xNome - 24, 1)[0], xNome, base);
    // Barra
    ctx.fillStyle = c("--grelha");
    retanguloRedondo(ctx, xBarra, base - 9, wBarra, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = c("--azulejo");
    retanguloRedondo(ctx, xBarra, base - 9, Math.max(4, wBarra * Math.min(1, Math.max(0, l.barra))), 7, 3.5);
    ctx.fill();
    letra(ctx, 500, 17);
    ctx.fillStyle = c("--tinta");
    ctx.textAlign = "right";
    ctx.fillText(l.valor, xValor, base);
    ctx.textAlign = "left";
    letra(ctx, 600, 16);
    ctx.fillStyle = l.variacao ? c("--tinta") : c("--tinta-3");
    ctx.fillText(l.variacao ?? "sem valor anterior", xVar, base);
  });

  // Rodapé: fonte e assinatura
  const rodape = painelTopo + painelAltura + 20;
  letra(ctx, 500, 15);
  ctx.fillStyle = c("--tinta-2");
  linhasFonte.forEach((t, i) => ctx.fillText(t, MARGEM, rodape + 26 + i * 19));
  desenharContaX(ctx, MARGEM, rodape + ultimaLinha + ESPACO_CONTA_X);
  desenharAssinatura(ctx, L - MARGEM, rodape, o.endereco);

  return new Promise((resolve, reject) => tela.toBlob((b) => (b ? resolve(b) : reject(new Error("Não foi possível criar a imagem."))), "image/png"));
}
