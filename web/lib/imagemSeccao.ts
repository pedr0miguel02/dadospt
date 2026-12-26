/**
 * A imagem de partilha de uma parte da página (uma secção com título): o que está à vista nessa parte, fotografado
 * tal como aparece (lib/capturaDom.ts), dentro da moldura das outras imagens (título, página, fonte, logótipo do
 * Lusómetro e @lusometropt). Só corre no navegador, quando se pede a imagem.
 */
import { capturar } from "./capturaDom";
import { ESCALA } from "./imagemGrafico";
import { comMoldura } from "./imagemRanking";

const LARGURA_IMAGEM = 1200;
const LARGURA_MINIMA = 760;
const LARGURA_PAINEL = LARGURA_IMAGEM - 80;
const DENTRO = 28;
const LARGURA_UTIL = LARGURA_PAINEL - 2 * DENTRO;
/**
 * Uma secção estreita (uma coluna de uma página, um quadro pequeno) cresce até ocupar a largura da imagem, até ao
 * dobro (mais, as letras ficavam enormes; a imagem fica antes mais estreita, quadrada ou ao alto). Não fica
 * desfocada: a fotografia tira-se já à escala final (é desenho, não uma ampliação).
 */
const AMPLIACAO_MAXIMA = 2;
/** Píxeis da imagem inteira, no máximo: os canvas do iPhone não passam dos 16 milhões (acima disso, em branco). */
const PIXEIS_MAXIMOS = 15.5e6;
/** Altura do título, do subtítulo e do rodapé da moldura, por cima: para contar os píxeis antes de desenhar. */
const MOLDURA = 420;

export interface ImagemSeccao {
  alvo: HTMLElement;
  titulo: string;
  subtitulo: string;
  fonte: string;
  endereco: string;
  excluir: (el: Element) => boolean;
}

/**
 * A parte do canvas com desenho (sem as margens à volta), em píxeis do canvas. Vazio é o transparente e, num quadro com
 * o fundo da cor da moldura, esse fundo: senão o lugar do título e dos botões, que ficam de fora, ficava em branco.
 * Numa secção com outra cor de fundo, de lado a lado, esse lugar encolhe para uma margem.
 */
function comDesenho(canvas: HTMLCanvasElement): { x: number; y: number; w: number; h: number } {
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  if (!ctx || !W || !H) return { x: 0, y: 0, w: W, h: H };
  const d = ctx.getImageData(0, 0, W, H).data;
  const caixa = (cheio: (q: number) => boolean) => {
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) {
      const linha = y * W * 4;
      for (let x = 0; x < W; x++) {
        if (cheio(linha + x * 4)) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          y1 = y;
        }
      }
    }
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  };
  // (nos cantos redondos, quase transparentes, a cor vem arredondada: a folga cresce com a transparência)
  const daMoldura = (q: number) => Math.abs(d[q] - 0xf2) + Math.abs(d[q + 1] - 0xf5) + Math.abs(d[q + 2] - 0xf9) <= 6 + (255 - d[q + 3]) * 0.4;
  const r = caixa((q) => d[q + 3] > 8);
  if (r.w <= 0) return { x: 0, y: 0, w: W, h: H };
  const meioDoTopo = ((r.y + Math.min(3, r.h - 1)) * W + r.x + Math.floor(r.w / 2)) * 4;
  if (d[meioDoTopo + 3] < 250) return r;
  if (!daMoldura(meioDoTopo)) {
    const canto = ((r.y + 1) * W + r.x + 1) * 4, margem = Math.round(W * 0.026);
    if (d[canto + 3] < 250) return r; // cantos redondos: cortar deixava-os direitos
    const doFundo = (q: number) => d[q + 3] > 249 && Math.abs(d[q] - d[canto]) + Math.abs(d[q + 1] - d[canto + 1]) + Math.abs(d[q + 2] - d[canto + 2]) <= 6;
    const c = caixa((q) => d[q + 3] > 8 && !doFundo(q));
    if (c.w <= 0) return r;
    const y = Math.max(r.y, c.y - margem), fim = Math.min(r.y + r.h, c.y + c.h + margem);
    return { x: r.x, y, w: r.w, h: fim - y };
  }
  const dentro = caixa((q) => d[q + 3] > 8 && !daMoldura(q));
  return dentro.w > 0 ? dentro : r;
}

/**
 * Num painel de cor com os cantos redondos, o lugar do título e dos botões ficava como um vazio de cor no cimo. Tira-se
 * essa faixa lisa e o painel fica com o mesmo espaço em cima e dos lados. Devolve o canvas e os píxeis que saíram.
 */
function semVaoNoCimo(canvas: HTMLCanvasElement, escala: number): { canvas: HTMLCanvasElement; vao: number } {
  const ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height, nada = { canvas, vao: 0 };
  if (!ctx || !W || !H) return nada;
  const d = ctx.getImageData(0, 0, W, H).data, meio = Math.floor(W / 2);
  let topo = 0;
  while (topo < H && d[(topo * W + meio) * 4 + 3] < 250) topo++;
  let esq = 0;
  const linha = Math.min(H - 1, topo + Math.round(60 * escala));
  while (esq < meio && d[(linha * W + esq) * 4 + 3] < 250) esq++;
  const cor = ((topo + 3) * W + meio) * 4, canto = ((topo + 1) * W + esq + 1) * 4;
  // Só painéis inteiros de uma cor, com os cantos cortados
  if (topo >= H - 4 || d[canto + 3] >= 250) return nada;
  const lisa = (y: number) => {
    for (let x = esq + Math.round(3 * escala); x < W - esq - 3 * escala; x++) { const q = (y * W + x) * 4; if (d[q + 3] > 249 && Math.abs(d[q] - d[cor]) + Math.abs(d[q + 1] - d[cor + 1]) + Math.abs(d[q + 2] - d[cor + 2]) > 9) return false; }
    return true;
  };
  let y = topo + 3;
  while (y < H && lisa(y)) y++;
  const fica = Math.round(44 * escala), vao = y - topo - fica;
  if (y >= H || vao < 16 * escala) return nada;
  const novo = document.createElement("canvas"); novo.width = W; novo.height = H - vao;
  const n = novo.getContext("2d");
  if (!n) return nada;
  const corte = topo + fica;
  n.drawImage(canvas, 0, 0, W, corte, 0, 0, W, corte);
  n.drawImage(canvas, 0, corte + vao, W, H - corte - vao, 0, corte, W, H - corte - vao);
  return { canvas: novo, vao };
}

/** Espaço entre colunas, quando uma secção muito alta se arruma em colunas (em px do ecrã). */
const ESPACO_COLUNAS = 56;
/** Numa arrumação em colunas, o desenho não encolhe abaixo disto (as letras ficariam ilegíveis). */
const REDUCAO_MINIMA = 0.27;

/**
 * Onde a secção se pode cortar sem partir nada: faixas com pelo menos 8 px sem desenho, ou só com uma cor (o espaço
 * entre duas linhas de uma lista, entre dois blocos). Devolve o meio de cada faixa, em px do ecrã a partir do topo.
 */
function cortesPossiveis(canvas: HTMLCanvasElement, r: { x: number; y: number; w: number; h: number }, escalaCaptura: number): number[] {
  const W = Math.max(1, Math.round(r.w / escalaCaptura)), H = Math.max(1, Math.round(r.h / escalaCaptura));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(canvas, r.x, r.y, r.w, r.h, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;
  const meios: number[] = [];
  let inicio = -1;
  for (let y = 0; y <= H; y++) {
    let uniforme = y < H;
    if (uniforme) {
      const o = y * W * 4;
      const r0 = d[o], g0 = d[o + 1], b0 = d[o + 2], a0 = d[o + 3];
      for (let x = 1; x < W; x++) {
        const q = o + x * 4;
        if (Math.abs(d[q + 3] - a0) > 24 || (a0 > 8 && Math.abs(d[q] - r0) + Math.abs(d[q + 1] - g0) + Math.abs(d[q + 2] - b0) > 36)) {
          uniforme = false;
          break;
        }
      }
    }
    if (uniforme && inicio < 0) inicio = y;
    if (!uniforme && inicio >= 0) {
      if (y - inicio >= 8) meios.push((inicio + y) / 2);
      inicio = -1;
    }
  }
  return meios;
}

/** Onde acabam os subtítulos, em px do ecrã a partir do topo do desenho: não se corta logo a seguir, para não ficar um sozinho no fim de uma coluna. */
function fimDosSubtitulos(o: ImagemSeccao, margem: number): number[] {
  const topo = o.alvo.getBoundingClientRect().top + margem; // o que fica de fora da imagem guarda o seu lugar na captura
  return [...o.alvo.querySelectorAll("h3, h4, h5")].map((h) => h.getBoundingClientRect().bottom - topo);
}

/** O que não se parte por duas colunas (uma lista ao lado do seu desenho: `data-inteiro`), em px do ecrã a partir do topo do desenho. */
function inteiros(o: ImagemSeccao, margem: number): [number, number][] {
  const topo = o.alvo.getBoundingClientRect().top + margem;
  return [...o.alvo.querySelectorAll("[data-inteiro]")].map((e) => { const r = e.getBoundingClientRect(); return [r.top - topo, r.bottom - topo]; });
}

/** As linhas de uma lista ou de uma tabela também não se partem (o nome numa coluna e a barra na outra). As muito altas podem partir‑se. */
function linhasInteiras(o: ImagemSeccao, margem: number, altura: number): [number, number][] {
  const topo = o.alvo.getBoundingClientRect().top + margem;
  return [...o.alvo.querySelectorAll("li, tr, dl > div")].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0 && r.height < altura * 0.3).map((r) => [r.top - topo + 3, r.bottom - topo - 3]);
}

/** A imagem final (sem contar os píxeis), para um desenho de w × h já à escala da imagem. */
const larguraDaImagem = (w: number) => Math.round(Math.min(LARGURA_IMAGEM, Math.max(LARGURA_MINIMA, w + 2 * DENTRO + 80)));
const alturaDaImagem = (h: number) => h + 2 * DENTRO + MOLDURA;

/**
 * Uma secção muito alta (uma lista comprida) fica numa imagem quase quadrada: corta-se nos espaços entre linhas e
 * arruma-se em 2, 3 ou 4 colunas, lidas de cima para baixo e da esquerda para a direita, como num jornal. Escolhe-se
 * o número de colunas com a imagem mais perto do quadrado, sem encolher o desenho demais; sem cortes bons (um mapa
 * alto, uma tabela sem espaços), fica numa coluna. Medidas em px do ecrã × ampliação; devolve os pedaços [y0, y1].
 */
function emColunas(w: number, h: number, cortes: number[], folga = 0.3): [number, number][] {
  const umaSo: [number, number][] = [[0, h]];
  if (!cortes.length) return umaSo;
  const erro = (pedacos: [number, number][]) => {
    const k = pedacos.length;
    const total = k * w + (k - 1) * ESPACO_COLUNAS;
    const red = Math.min(1, LARGURA_UTIL / total);
    const alto = Math.max(...pedacos.map(([a, b]) => b - a)) * red;
    return { red, erro: Math.abs(Math.log(alturaDaImagem(alto) / larguraDaImagem(total * red))) };
  };
  let melhor = umaSo, menor = erro(umaSo).erro;
  for (let k = 2; k <= 4; k++) {
    const pedacos: [number, number][] = [];
    let anterior = 0, ok = true;
    for (let i = 1; i < k && ok; i++) {
      const ideal = anterior + (h - anterior) / (k - i + 1);
      const c = cortes.filter((y) => y > anterior + (h / k) * 0.4 && y < h - (h / k) * 0.4)
        .reduce((m, y) => (Number.isNaN(m) || Math.abs(y - ideal) < Math.abs(m - ideal) ? y : m), NaN);
      if (Number.isNaN(c) || Math.abs(c - ideal) > (h / k) * folga) ok = false;
      else { pedacos.push([anterior, c]); anterior = c; }
    }
    if (!ok) continue;
    pedacos.push([anterior, h]);
    const e = erro(pedacos);
    if (e.red >= REDUCAO_MINIMA && e.erro < menor - 0.05) { melhor = pedacos; menor = e.erro; }
  }
  return melhor;
}

export async function desenharSeccao(o: ImagemSeccao): Promise<Blob> {
  const larguraEcra = o.alvo.getBoundingClientRect().width || LARGURA_UTIL;
  const f0 = Math.min(LARGURA_UTIL / larguraEcra, AMPLIACAO_MAXIMA);
  const e0 = f0 * ESCALA;
  // A fotografia da secção, sem o vão do título num painel de cor
  const fotografia = async (escala: number) => { const c = await capturar(o.alvo, { escala, excluir: o.excluir }); return { ...c, ...semVaoNoCimo(c.canvas, c.canvas.width / c.largura) }; };
  let captura = await fotografia(e0);
  // Sem as margens vazias (uma tabela estreita numa secção larga fica ao centro, sem um vazio à direita)
  let r = comDesenho(captura.canvas);
  const escalaCaptura = captura.canvas.width / captura.largura;
  const largura = r.w / escalaCaptura, altura = r.h / escalaCaptura;
  // O desenho ocupa a largura da imagem (até ao triplo do tamanho no ecrã)
  const f = Math.min(LARGURA_UTIL / largura, AMPLIACAO_MAXIMA);
  // Muito alta: em colunas (os pedaços, em px do ecrã × f)
  const fins = altura / largura >= 1.6 ? fimDosSubtitulos(o, (r.y + captura.vao) / escalaCaptura) : [];
  const blocos = inteiros(o, (r.y + captura.vao) / escalaCaptura);
  const linhas = altura / largura >= 1.2 ? linhasInteiras(o, (r.y + captura.vao) / escalaCaptura, altura) : [];
  const alta = altura / largura >= (blocos.length ? 1.2 : 1.6);
  const pedacos = emColunas(largura * f, altura * f,
    alta ? cortesPossiveis(captura.canvas, r, escalaCaptura).filter((y) => !fins.some((s) => y > s - 8 && y < s + 24) && ![...blocos, ...linhas].some(([a, b]) => y > a && y < b)).map((y) => y * f) : [], blocos.length ? 0.45 : 0.3);
  const k = pedacos.length;
  const wColuna = largura * f;
  const total = k * wColuna + (k - 1) * ESPACO_COLUNAS;
  const hColuna = Math.max(...pedacos.map(([a, b]) => b - a));
  // red: o que o desenho encolhe para as colunas caberem na largura da imagem (1 numa coluna só)
  let red = Math.min(1, LARGURA_UTIL / total);
  // Uma secção muito alta fica com menos píxeis por unidade (a imagem inteira abaixo do limite do iPhone) e, só se
  // nem assim couber, mais pequena. Em colunas, mais píxeis por unidade compensam o desenho mais pequeno.
  const pixeis = () => larguraDaImagem(total * red) * alturaDaImagem(hColuna * red);
  let escala = Math.min(ESCALA / red, Math.sqrt(PIXEIS_MAXIMOS / pixeis()));
  if (escala < 1) {
    escala = 1;
    red = Math.min(red, (PIXEIS_MAXIMOS / larguraDaImagem(total * red) - MOLDURA - 2 * DENTRO) / hColuna);
  }
  // O desenho fica maior (ou com mais píxeis) do que na primeira fotografia: tira-se outra à escala final, nítida
  const densidade = f * red * escala;
  let escalaFinal = escalaCaptura;
  // (se a primeira já ficou no limite de píxeis da fotografia, outra não teria mais)
  const limiteCaptura = Math.sqrt(16e6 / (captura.largura * captura.altura));
  if (densidade > escalaCaptura * 1.05 && escalaCaptura < limiteCaptura * 0.95) {
    captura = await fotografia(densidade);
    r = comDesenho(captura.canvas);
    escalaFinal = captura.canvas.width / captura.largura;
  }
  const { canvas } = captura;
  const w = total * red, h = hColuna * red;
  return comMoldura(
    { titulo: o.titulo, subtitulo: o.subtitulo, fonte: o.fonte, endereco: o.endereco },
    Math.round(h + 2 * DENTRO),
    (ctx, p) => {
      ctx.imageSmoothingQuality = "high";
      const x0 = p.x + (p.w - w) / 2;
      pedacos.forEach(([a, b], i) => {
        // De px do ecrã × f para píxeis da fotografia
        const sy = r.y + (a / f) * escalaFinal, sh = Math.min(((b - a) / f) * escalaFinal, r.y + r.h - sy);
        const x = x0 + i * (wColuna + ESPACO_COLUNAS) * red;
        // Um desenho ao lado da sua lista fica a meio da altura; colunas de uma lista começam todas em cima
        const y = p.y + DENTRO + (blocos.length ? (h - (b - a) * red) / 2 : 0);
        ctx.drawImage(canvas, r.x, sy, r.w, sh, x, y, wColuna * red, (sh / escalaFinal) * f * red);
        if (i > 0 && !blocos.length) {
          // Um traço fino entre colunas, para se ler uma de cada vez
          ctx.fillStyle = "rgba(16, 21, 27, 0.12)";
          ctx.fillRect(x - (ESPACO_COLUNAS * red) / 2 - 0.5, p.y + DENTRO, 1, h);
        }
      });
    },
    // Um desenho que não chega à largura toda fica numa imagem mais estreita, quadrada ou ao alto, sem vazios dos
    // lados; nunca abaixo de LARGURA_MINIMA, para o título e o rodapé caberem
    larguraDaImagem(w),
    escala,
  );
}
