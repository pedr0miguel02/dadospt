/**
 * A imagem de partilha das matrizes «Quem aprova as propostas de quem» (Orçamento do Estado) e «Quem vota a favor de
 * quem» (Parlamento): desenhada de raiz, em
 * tamanho grande e quase quadrada, com os símbolos dos partidos nas linhas, nas colunas e na diagonal, e as mesmas
 * cores da página. Só corre no navegador, quando se pede a imagem.
 */
import { c, letra } from "./imagemGrafico";
import { comMoldura, type Moldura } from "./imagemRanking";

export interface DadosMatriz {
  /** A frase que explica como ler a matriz (por cima dela). */
  nota: string;
  /** Os autores das propostas (colunas) e os partidos que votam (linhas), por ordem. */
  colunas: string[];
  linhas: string[];
  /** [linha][coluna]: a percentagem (0 a 100) de votos a favor; null quando há poucas votações. */
  valores: (number | null)[][];
  /** O ficheiro do símbolo de cada sigla (em /partidos/, sem extensão). */
  simbolos: Record<string, string>;
  /** O nome escrito de uma coluna ou linha, quando não é a sigla (ex.: Governo). */
  nomes?: Record<string, string>;
  /** Notas do rodapé (o que quer dizer «–», como se fez a conta). */
  notas: string[];
}

const ACENTO = [0x70, 0x88, 0xea];
const BASE = [0xe2, 0xe6, 0xe4];
/** A mesma mistura da página (color-mix em sRGB entre o cinzento-base e o azul). */
function cor(p: number): string {
  const t = Math.max(0, Math.min(100, p)) / 100;
  const [r, g, b] = BASE.map((v, i) => Math.round(v + (ACENTO[i] - v) * t));
  return `rgb(${r}, ${g}, ${b})`;
}

function carregar(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

function retangulo(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Um símbolo com a altura dada (sem passar a largura máxima), centrado em (cx, cy); devolve a largura. */
function simbolo(ctx: CanvasRenderingContext2D, im: HTMLImageElement | null | undefined, cx: number, cy: number, altura: number, larguraMax: number): number {
  if (!im || !im.naturalWidth) return 0;
  let h = altura, w = (im.naturalWidth / im.naturalHeight) * h;
  if (w > larguraMax) { w = larguraMax; h = (im.naturalHeight / im.naturalWidth) * w; }
  ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h);
  return w;
}

const DENTRO = 34;
const GAP = 5;
const LADO = 150;
const CABECA = 84;

export async function desenharMatriz(m: Moldura, d: DadosMatriz): Promise<Blob> {
  const siglas = [...new Set([...d.colunas, ...d.linhas])];
  const imgs = new Map(await Promise.all(siglas.map(async (s) => [s, d.simbolos[s] ? await carregar(`/partidos/${d.simbolos[s]}.webp`) : null] as const)));

  const larguraUtil = 1120 - 2 * DENTRO;
  const n = d.colunas.length;
  const celW = (larguraUtil - LADO - GAP * n) / n;
  const celH = Math.min(Math.round(celW * 0.8), 74);
  const alturaNota = 30;
  const alturaPainel = DENTRO + alturaNota + 22 + CABECA + d.linhas.length * (celH + GAP) - GAP + DENTRO;

  return comMoldura({ ...m, notas: d.notas }, alturaPainel, (ctx, p) => {
    const x0 = p.x + DENTRO;
    let y = p.y + DENTRO;

    // A frase que explica a leitura
    letra(ctx, 400, 18);
    ctx.fillStyle = c("--tinta-2");
    ctx.textAlign = "left";
    ctx.fillText(d.nota, x0, y + 20, larguraUtil);
    y += alturaNota + 22;

    // O canto: «Propostas de →» em cima, à direita; «Votos de ↓» em baixo, à esquerda
    letra(ctx, 600, 14);
    ctx.fillStyle = c("--tinta-3");
    ctx.textAlign = "right";
    ctx.fillText("Propostas de →", x0 + LADO - 12, y + 22);
    ctx.textAlign = "left";
    ctx.fillText("Votos de ↓", x0, y + CABECA - 10);

    // As colunas: o símbolo e a sigla
    const xCol = (j: number) => x0 + LADO + GAP + j * (celW + GAP);
    d.colunas.forEach((s, j) => {
      const cx = xCol(j) + celW / 2;
      simbolo(ctx, imgs.get(s), cx, y + 26, 34, celW - 12);
      letra(ctx, 800, 17);
      ctx.fillStyle = c("--tinta");
      ctx.textAlign = "center";
      ctx.fillText(d.nomes?.[s] ?? s, cx, y + 70, celW);
    });
    y += CABECA;

    // As linhas: o partido que vota e as células
    d.linhas.forEach((a, i) => {
      const yy = y + i * (celH + GAP);
      const cy = yy + celH / 2;
      const w = simbolo(ctx, imgs.get(a), x0 + 22, cy, 28, 44);
      letra(ctx, 800, 19);
      ctx.fillStyle = c("--tinta");
      ctx.textAlign = "left";
      ctx.fillText(a, x0 + (w ? Math.max(48, 22 + w / 2 + 10) : 0), cy + 7);

      d.colunas.forEach((b, j) => {
        const x = xCol(j);
        if (a === b) {
          // A diagonal: as propostas do próprio partido, com o seu símbolo
          if (!simbolo(ctx, imgs.get(a), x + celW / 2, cy, 38, celW - 18)) {
            ctx.fillStyle = c("--tinta-3");
            ctx.beginPath();
            ctx.arc(x + celW / 2, cy, 8, 0, Math.PI * 2);
            ctx.fill();
          }
          return;
        }
        const v = d.valores[i]?.[j] ?? null;
        ctx.fillStyle = v === null ? cor(0) : cor(v);
        retangulo(ctx, x, yy, celW, celH, 7);
        ctx.fill();
        letra(ctx, v !== null && v >= 60 ? 800 : 700, 22);
        ctx.fillStyle = c("--tinta");
        ctx.textAlign = "center";
        ctx.fillText(v === null ? "–" : `${Math.round(v)} %`, x + celW / 2, cy + 8, celW - 8);
      });
    });
    ctx.textAlign = "left";
  });
}
