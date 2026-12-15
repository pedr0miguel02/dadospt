/**
 * A imagem de partilha de uma parte da página (uma secção com título): o que está à vista nessa parte, fotografado
 * tal como aparece (lib/capturaDom.ts), dentro da moldura das outras imagens (título, página, fonte, logótipo do
 * Lusómetro e @lusometropt). Só corre no navegador, quando se pede a imagem.
 */
import { capturar } from "./capturaDom";
import { ESCALA } from "./imagemGrafico";
import { comMoldura } from "./imagemRanking";

const LARGURA_PAINEL = 1200 - 80;
const DENTRO = 28;
const LARGURA_UTIL = LARGURA_PAINEL - 2 * DENTRO;
/** Uma secção estreita (no telemóvel) cresce até ao dobro, não mais, para não ficar desfocada. */
const AMPLIACAO_MAXIMA = 2;

export interface ImagemSeccao {
  alvo: HTMLElement;
  titulo: string;
  subtitulo: string;
  fonte: string;
  endereco: string;
  excluir: (el: Element) => boolean;
}

/** A parte do canvas com desenho (sem as margens transparentes à volta), em píxeis do canvas. */
function comDesenho(canvas: HTMLCanvasElement): { x: number; y: number; w: number; h: number } {
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  if (!ctx || !W || !H) return { x: 0, y: 0, w: W, h: H };
  const d = ctx.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    const linha = y * W * 4;
    for (let x = 0; x < W; x++) {
      if (d[linha + x * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        y1 = y;
      }
    }
  }
  if (x1 < 0) return { x: 0, y: 0, w: W, h: H };
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export async function desenharSeccao(o: ImagemSeccao): Promise<Blob> {
  const larguraEcra = o.alvo.getBoundingClientRect().width || LARGURA_UTIL;
  const f0 = Math.min(LARGURA_UTIL / larguraEcra, AMPLIACAO_MAXIMA);
  const captura = await capturar(o.alvo, { escala: f0 * ESCALA, excluir: o.excluir });
  const { canvas } = captura;
  // Sem as margens vazias (uma tabela estreita numa secção larga fica ao centro, sem um vazio à direita)
  const escala = canvas.width / captura.largura;
  const r = comDesenho(canvas);
  const largura = r.w / escala, altura = r.h / escala;
  const f = Math.min(LARGURA_UTIL / largura, AMPLIACAO_MAXIMA);
  const w = largura * f, h = altura * f;
  return comMoldura(
    { titulo: o.titulo, subtitulo: o.subtitulo, fonte: o.fonte, endereco: o.endereco },
    Math.round(h + 2 * DENTRO),
    (ctx, p) => {
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(canvas, r.x, r.y, r.w, r.h, p.x + (p.w - w) / 2, p.y + DENTRO, w, h);
    },
  );
}
