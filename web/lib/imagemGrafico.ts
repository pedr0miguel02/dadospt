/**
 * Imagem de um gráfico para partilhar (WhatsApp, LinkedIn, apresentações): PNG de 1200 por 675
 * (16:9), desenhado de raiz num canvas a partir dos mesmos dados do gráfico da página, e não
 * uma fotografia do ecrã. Leva o título, o lugar, a unidade e o período, a legenda, a fonte, as
 * notas que o gráfico da página também mostra e a assinatura do Lusómetro.
 *
 * A imagem é sempre clara, mesmo com o site em modo escuro: é para ser vista fora do site,
 * em fundos que não se conhecem. As regras de honestidade são as do gráfico da página: um só
 * eixo, curva monótona que passa por todos os valores, provisórios a tracejado.
 */
import { scaleLinear, scaleUtc } from "d3-scale";
import { area, curveMonotoneX, line } from "d3-shape";

import { COSTA, FRONTEIRA, ILHAS } from "@/components/Marca";

import { marcasTempo } from "./eixos";
import { rotuloEixo } from "./formato";
import { comFalhas, fimDe, inicio, meio } from "./periodos";
import type { Frequencia, Ponto } from "./tipos";

export interface LinhaImagem {
  rotulo: string;
  pontos: Ponto[];
  freq: Frequencia;
  /** Cor como no gráfico da página (normalmente uma variável CSS, ex.: "var(--s-pt)"). */
  cor: string;
  traco?: string;
  espessura: number;
  principal: boolean;
  regiao: boolean;
  /** Períodos que a fonte só publica como estimativa (círculo vazio). */
  estimados?: string[];
  /** Com dois eixos: "dir" quando a linha se lê no eixo da direita. */
  eixo?: "esq" | "dir";
}

export interface OpcoesImagem {
  titulo: string;
  subtitulo: string;
  linhas: LinhaImagem[];
  /** Período à vista (milissegundos UTC) e domínio do eixo vertical. */
  x: [number, number];
  y: [number, number];
  unidade: string;
  eventos: { rotulo: string; a: number; b: number }[];
  quebras: number[];
  referencia: { valor: number; rotulo: string } | null;
  fonte: string;
  notas: string[];
  /** Endereço do site para a assinatura (ex.: "lusometro.vercel.app"). */
  endereco: string;
  /** Pôr o nome na ponta da linha mesmo quando só há uma (quando a linha não é Portugal). */
  rotularSempre?: boolean;
  /** A unidade por extenso, por cima do eixo dos valores ("Milhares de pessoas"). */
  tituloEixo?: string;
  /** Como na página: linhas (por omissão), barras ou área. */
  tipo?: "linhas" | "barras" | "area";
  /** Marcas do eixo dos valores, quando o gráfico da página as escolheu (ex.: alinhadas com o outro eixo). */
  marcasY?: number[];
  /** Segundo eixo, à direita (comparação de dois indicadores com unidades diferentes). */
  y2?: [number, number];
  marcasY2?: number[];
  unidade2?: string;
  tituloEixo2?: string;
}

// Cores do tema claro (app/globals.css, :root). Se a paleta mudar lá, muda aqui.
export const CLARO: Record<string, string> = {
  "--pedra": "#eef0ee", "--superficie": "#f8f9f8", "--tinta": "#18202b", "--tinta-2": "#4a5462",
  "--tinta-3": "#5d6774", "--linha": "#d3d9d6", "--grelha": "#e1e5e3", "--azulejo": "#2443b5",
  "--marca": "#1f3268", "--s-pt": "#2443b5", "--s-es": "#e2553a", "--s-de": "#1a9e77", "--s-it": "#077fa8",
  "--s-fr": "#c14e95", "--s-el": "#6d5bd0", "--s-castanho": "#8c5a2b", "--s-oliva": "#3b4a14", "--s-regiao": "#a1a9b3", "--destaque": "#18202b",
};
export const c = (nome: string) => CLARO[nome];
function corDe(valor: string): string {
  const m = /^var\((--[a-z0-9-]+)\)$/.exec(valor.trim());
  return m ? (CLARO[m[1]] ?? CLARO["--tinta"]) : valor;
}
const traco = (t?: string) => (t ? t.split(/[\s,]+/).map(Number) : []);

const L = 1200;
const A = 675;
export const ESCALA = 2;
export const MARGEM = 56;
const LETRA = '"Archivo Variable", "Archivo", system-ui, -apple-system, "Segoe UI", sans-serif';
type Largura = "normal" | "semi-expanded" | "expanded";

export function letra(ctx: CanvasRenderingContext2D, peso: number, tamanho: number, largura: Largura = "normal") {
  ctx.font = `${peso} ${tamanho}px ${LETRA}`;
  if (largura === "normal") return;
  const comLargura = ctx as CanvasRenderingContext2D & { fontStretch?: string };
  if ("fontStretch" in comLargura) comLargura.fontStretch = largura;
  else ctx.font = `${peso} ${largura} ${tamanho}px ${LETRA}`;
}

/** Parte um texto em linhas que cabem em `max` píxeis; a última leva reticências se faltar espaço. */
export function partir(ctx: CanvasRenderingContext2D, texto: string, max: number, maxLinhas: number): string[] {
  const palavras = texto.split(/\s+/).filter(Boolean);
  const linhas: string[] = [];
  let atual = "";
  for (const p of palavras) {
    const tentativa = atual ? `${atual} ${p}` : p;
    if (ctx.measureText(tentativa).width <= max || !atual) atual = tentativa;
    else { linhas.push(atual); atual = p; }
  }
  if (atual) linhas.push(atual);
  if (linhas.length <= maxLinhas) return linhas;
  const res = linhas.slice(0, maxLinhas);
  let ult = res[maxLinhas - 1];
  while (ult.length > 1 && ctx.measureText(`${ult}…`).width > max) ult = ult.slice(0, -1).trimEnd();
  res[maxLinhas - 1] = `${ult}…`;
  return res;
}

function textoComHalo(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, fundo: string, cor: string) {
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = fundo;
  ctx.strokeText(texto, x, y);
  ctx.fillStyle = cor;
  ctx.fillText(texto, x, y);
}

export function retanguloRedondo(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  // O raio não pode passar de metade da largura ou da altura (barras muito curtas desenhavam um gancho)
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function desenharMarca(ctx: CanvasRenderingContext2D, x: number, y: number, tamanho: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(tamanho / 40, tamanho / 40);
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = c("--marca");
  ctx.stroke(new Path2D(FRONTEIRA));
  ctx.strokeStyle = c("--azulejo");
  ctx.stroke(new Path2D(COSTA));
  ctx.fillStyle = c("--azulejo");
  for (const [cx, cy, r] of ILHAS) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** O logótipo do X (Simple Icons, CC0; marca da X Corp., usada só para indicar a conta do Lusómetro). */
const LOGO_X = "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z";
/** A conta do Lusómetro no X, em todas as imagens. */
export const CONTA_X = "@lusometropt";
/** Altura que a assinatura ocupa por baixo do topo do rodapé (nome, endereço e a conta do X). */
export const ALTURA_ASSINATURA = 56;

/** Espaço entre a última linha da fonte (ou das notas) e a conta do X, por baixo. */
export const ESPACO_CONTA_X = 40;

/**
 * A conta do X no canto inferior esquerdo de todas as imagens, por baixo da fonte e afastada dela:
 * o logótipo e @lusometropt, a tinta, sem caixa. `x` é a margem esquerda; `base`, a linha de base.
 */
export function desenharContaX(ctx: CanvasRenderingContext2D, x: number, base: number) {
  const TAM = 15;
  ctx.save();
  ctx.translate(x, base - TAM + 2);
  ctx.scale(TAM / 24, TAM / 24);
  ctx.fillStyle = c("--tinta");
  ctx.fill(new Path2D(LOGO_X));
  ctx.restore();
  letra(ctx, 650, 15);
  ctx.fillStyle = c("--tinta");
  ctx.textAlign = "left";
  ctx.fillText(CONTA_X, x + TAM + 7, base);
}

/**
 * Assinatura das imagens, à direita do rodapé: o símbolo e o nome como no cabeçalho do site
 * (LUSÓMETRO, maiúsculas, peso 820, largura 122 %, cor da tinta, 1,02 rem) e o endereço do site
 * por baixo. A conta do X fica no canto inferior esquerdo (desenharContaX). `direita` é a margem
 * direita; `topo`, o topo do rodapé.
 */
/** Na assinatura fica só o endereço do site, nunca o da página: o rodapé fica limpo em todas as imagens. */
const ENDERECO_ASSINATURA = "lusometro.pt";

/**
 * A largura que a assinatura ocupa à direita do rodapé (marca, nome, endereço e conta do X), com a
 * folga para o texto da fonte: os endereços compridos (uma história, um concelho) pedem mais espaço.
 */
export function larguraAssinatura(ctx: CanvasRenderingContext2D, _endereco?: string): number {
  const endereco = ENDERECO_ASSINATURA;
  ctx.save();
  letra(ctx, 820, 16.32, "expanded");
  const wNome = ctx.measureText("LUSÓMETRO").width * (122 / 125);
  letra(ctx, 400, 13);
  const wEnd = ctx.measureText(endereco).width;
  ctx.restore();
  return Math.max(220, Math.max(wNome, wEnd) + 40 + 28);
}

export function desenharAssinatura(ctx: CanvasRenderingContext2D, direita: number, topo: number, _endereco?: string) {
  const endereco = ENDERECO_ASSINATURA;
  const NOME = "LUSÓMETRO";
  const espacar = (v: string) => {
    const e = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
    if ("letterSpacing" in e) e.letterSpacing = v;
  };
  const letraNome = () => { letra(ctx, 820, 16.32, "expanded"); espacar("-0.33px"); };
  // O cabeçalho usa a largura 122 %; a imagem só tem a de 125 % («expanded»): estreita-se o nome
  // na mesma proporção, para ficar com as dimensões do cabeçalho.
  const ESTREITAR = 122 / 125;
  letraNome();
  const wNome = ctx.measureText(NOME).width * ESTREITAR;
  espacar("0px");
  letra(ctx, 400, 13);
  const wEnd = ctx.measureText(endereco).width;
  const x = direita - Math.max(wNome, wEnd);
  desenharMarca(ctx, x - 40, topo + 10, 34);
  letraNome();
  ctx.fillStyle = c("--tinta");
  ctx.save();
  ctx.translate(x, topo + 26);
  ctx.scale(ESTREITAR, 1);
  ctx.fillText(NOME, 0, 0);
  ctx.restore();
  espacar("0px");
  letra(ctx, 400, 13);
  ctx.fillStyle = c("--tinta-3");
  ctx.fillText(endereco, x, topo + 44);
}

export async function carregarLetra() {
  if (typeof document === "undefined" || !document.fonts) return;
  const amostra = "Lusómetro LUSÓMETRO ÁÉÍÓÚáéíóúãõçâêô 0123456789 %€";
  await Promise.all(
    ["400 16px", "500 16px", "600 16px", "650 16px", "700 16px", "800 40px", "820 expanded 16px"].map((f) => document.fonts.load(`${f} "Archivo Variable"`, amostra).catch(() => [])),
  );
}

export async function desenharImagem(o: OpcoesImagem): Promise<Blob> {
  await carregarLetra();
  const tela = document.createElement("canvas");
  tela.width = L * ESCALA;
  tela.height = A * ESCALA;
  const ctx = tela.getContext("2d");
  if (!ctx) throw new Error("Este navegador não consegue desenhar a imagem.");
  ctx.scale(ESCALA, ESCALA);
  ctx.textBaseline = "alphabetic";

  // Fundo
  ctx.fillStyle = c("--pedra");
  ctx.fillRect(0, 0, L, A);

  // --- Título, lugar e período --------------------------------------------------------
  let yy = 44;
  let tamTitulo = 40;
  letra(ctx, 800, tamTitulo, "semi-expanded");
  let linhasTitulo = partir(ctx, o.titulo, L - 2 * MARGEM, 2);
  if (linhasTitulo.length > 1) {
    tamTitulo = 34;
    letra(ctx, 800, tamTitulo, "semi-expanded");
    linhasTitulo = partir(ctx, o.titulo, L - 2 * MARGEM, 2);
  }
  ctx.fillStyle = c("--tinta");
  for (const t of linhasTitulo) {
    yy += tamTitulo;
    ctx.fillText(t, MARGEM, yy);
    yy += 4;
  }
  yy += 28;
  letra(ctx, 400, 19);
  ctx.fillStyle = c("--tinta-2");
  ctx.fillText(partir(ctx, o.subtitulo, L - 2 * MARGEM, 1)[0], MARGEM, yy);

  // --- Legenda (com duas ou mais entradas) ----------------------------------------------
  const desenhadas = o.linhas.filter((l) => !l.regiao);
  // Na legenda, a linha principal vem primeiro; as outras pela ordem em que chegam.
  const entradas = [...desenhadas.filter((l) => l.principal), ...desenhadas.filter((l) => !l.principal)].map((l) => ({ rotulo: l.rotulo, cor: corDe(l.cor), traco: l.traco, espessura: l.espessura }));
  const regioes = o.linhas.filter((l) => l.regiao);
  if (regioes.length) entradas.push({ rotulo: regioes.length === 1 ? regioes[0].rotulo : "Regiões", cor: corDe(regioes[0].cor), traco: regioes[0].traco, espessura: regioes[0].espessura });
  // Com até 5 linhas, o nome de cada uma vai para a ponta dela (mais abaixo) e não há legenda por
  // cima do gráfico; a legenda fica só para muitas linhas ou para as regiões (que não têm nome na ponta).
  // Com dois eixos, o nome de cada linha (e o eixo onde se lê) fica na legenda.
  const nomesNaPonta = !o.y2 && (desenhadas.length > 1 || !!o.rotularSempre) && desenhadas.length <= 5;
  if (entradas.length > 1 && (!nomesNaPonta || regioes.length > 0)) {
    yy += 30;
    letra(ctx, 600, 16);
    let xx = MARGEM;
    for (const e of entradas) {
      const w = 26 + ctx.measureText(e.rotulo).width;
      if (xx + w > L - MARGEM) { xx = MARGEM; yy += 24; }
      ctx.strokeStyle = e.cor;
      ctx.lineWidth = Math.max(2.5, e.espessura * 1.3);
      ctx.lineCap = "round";
      ctx.setLineDash(traco(e.traco));
      ctx.beginPath();
      ctx.moveTo(xx, yy - 5);
      ctx.lineTo(xx + 18, yy - 5);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = c("--tinta");
      ctx.fillText(e.rotulo, xx + 26, yy);
      xx += w + 26;
    }
  }

  // --- Rodapé: fonte, notas e assinatura -------------------------------------------------
  const assinaturaL = larguraAssinatura(ctx, o.endereco);
  letra(ctx, 400, 13);
  const linhasNotas = o.notas.length ? partir(ctx, o.notas.join(" "), L - 2 * MARGEM - assinaturaL, 2) : [];
  // A fonte, as notas e, por baixo, afastada, a conta do X; o rodapé cresce com as notas
  const ultimaLinha = linhasNotas.length ? 47 + (linhasNotas.length - 1) * 17 : 26;
  const rodapeTopo = A - Math.max(ALTURA_ASSINATURA + 6, ultimaLinha + ESPACO_CONTA_X + 26);
  letra(ctx, 500, 15);
  ctx.fillStyle = c("--tinta-2");
  const linhasFonte = partir(ctx, o.fonte, L - 2 * MARGEM - assinaturaL, 1);
  ctx.fillText(linhasFonte[0], MARGEM, rodapeTopo + 26);
  if (linhasNotas.length) {
    letra(ctx, 400, 13);
    ctx.fillStyle = c("--tinta-3");
    linhasNotas.forEach((t, i) => ctx.fillText(t, MARGEM, rodapeTopo + 47 + i * 17));
  }
  desenharContaX(ctx, MARGEM, rodapeTopo + ultimaLinha + ESPACO_CONTA_X);
  desenharAssinatura(ctx, L - MARGEM, rodapeTopo, o.endereco);

  // --- Painel do gráfico ------------------------------------------------------------------
  const painel = { x: 40, y: yy + 24, w: L - 80, h: rodapeTopo - 6 - (yy + 24) };
  ctx.fillStyle = c("--superficie");
  retanguloRedondo(ctx, painel.x, painel.y, painel.w, painel.h, 16);
  ctx.fill();

  // Com título do eixo e faixas de contexto, os nomes das faixas ficam por baixo do título (sem se tocarem)
  const comFaixas = o.eventos.some((ev) => ev.b >= o.x[0] && ev.a <= o.x[1]);
  const y = scaleLinear().domain(o.y).range([painel.y + painel.h - 40, painel.y + (o.tituloEixo || o.tituloEixo2 ? (comFaixas ? 80 : 52) : 30)]);
  const marcasY = o.marcasY ?? y.ticks(5);
  const passoY = marcasY.length > 1 ? marcasY[1] - marcasY[0] : 1;
  const y2 = o.y2 ? scaleLinear().domain(o.y2).range(y.range()) : null;
  const marcasY2 = y2 ? o.marcasY2 ?? y2.ticks(5) : [];
  const passoY2 = marcasY2.length > 1 ? marcasY2[1] - marcasY2[0] : 1;
  letra(ctx, 400, 14);
  const maiorY = Math.max(0, ...marcasY.map((t) => ctx.measureText(rotuloEixo(t, o.unidade, passoY)).width));
  const maiorY2 = Math.max(0, ...marcasY2.map((t) => ctx.measureText(rotuloEixo(t, o.unidade2 ?? o.unidade, passoY2)).width));
  // Rótulos nas pontas das linhas, como na página (só com poucas linhas; com muitas, fica a legenda)
  // Com uma só linha, o lugar já está no subtítulo: sem rótulo, o gráfico fica mais largo.
  const comRotulo = nomesNaPonta ? desenhadas : [];
  letra(ctx, 600, 15);
  const maiorRotulo = Math.max(0, ...comRotulo.map((l) => ctx.measureText(l.rotulo).width));
  const esq = painel.x + 20 + maiorY + 10;
  const dir = painel.x + painel.w - (y2 ? 20 + maiorY2 + 10 : comRotulo.length ? 34 + maiorRotulo : 24);
  // A unidade por cima do eixo dos valores, alinhada com os rótulos do eixo.
  const comTituloEixo = !!o.tituloEixo || !!o.tituloEixo2;
  // Com título do eixo e faixas, os nomes das faixas descem uma linha, para não encostarem ao título
  const topo = painel.y + (comTituloEixo ? (comFaixas ? 68 : 52) : 30);
  const base = painel.y + painel.h - 40;
  if (o.tituloEixo) {
    letra(ctx, 600, 14);
    ctx.fillStyle = c("--tinta-2");
    ctx.fillText(partir(ctx, o.tituloEixo, (painel.w - 40) / (o.tituloEixo2 ? 2 : 1), 1)[0], painel.x + 20, painel.y + 28);
  }
  if (o.tituloEixo2) {
    letra(ctx, 600, 14);
    ctx.fillStyle = c("--tinta-2");
    ctx.textAlign = "right";
    ctx.fillText(partir(ctx, o.tituloEixo2, (painel.w - 40) / 2, 1)[0], painel.x + painel.w - 20, painel.y + 28);
    ctx.textAlign = "left";
  }
  const x = scaleUtc().domain(o.x).range([esq, dir]);

  // Contexto histórico
  letra(ctx, 400, 12);
  // Os nomes das faixas não se sobrepõem: quando um encostaria ao anterior, desce para uma segunda linha
  // (dentro da faixa, acima dos dados); se também não couber aí, fica sem nome.
  const fimLinha = [-Infinity, -Infinity];
  const linhasNomes = comFaixas && comTituloEixo ? [topo - 13, topo + 3] : [topo - 13];
  for (const ev of [...o.eventos].sort((p, q) => p.a - q.a)) {
    if (ev.b < o.x[0] || ev.a > o.x[1]) continue;
    const xa = Math.max(esq, x(ev.a));
    const xb = Math.min(dir, x(ev.b));
    ctx.fillStyle = "rgba(24, 32, 43, 0.05)";
    ctx.fillRect(xa, topo - 8, Math.max(1.5, xb - xa), base - topo + 8);
    const w = ctx.measureText(ev.rotulo).width;
    if (w + 10 >= dir - xa) continue;
    const k = linhasNomes.findIndex((_, i) => xa + 5 >= fimLinha[i] + 8);
    if (k < 0) continue;
    textoComHalo(ctx, ev.rotulo, xa + 5, linhasNomes[k], c("--superficie"), c("--tinta-3"));
    fimLinha[k] = xa + 5 + w;
  }

  // Grelha e eixos
  letra(ctx, 400, 14);
  ctx.textAlign = "right";
  for (const t of marcasY) {
    ctx.strokeStyle = t === 0 ? c("--tinta-3") : c("--grelha");
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(esq, Math.round(y(t)) + 0.5);
    ctx.lineTo(dir, Math.round(y(t)) + 0.5);
    ctx.stroke();
    ctx.fillStyle = c("--tinta-3");
    ctx.fillText(rotuloEixo(t, o.unidade, passoY), esq - 10, y(t) + 5);
  }
  if (y2) {
    ctx.textAlign = "left";
    ctx.fillStyle = c("--tinta-3");
    for (const t of marcasY2) ctx.fillText(rotuloEixo(t, o.unidade2 ?? o.unidade, passoY2), dir + 10, y2(t) + 5);
  }
  ctx.textAlign = "center";
  for (const m of marcasTempo(o.x[0], o.x[1], false, (o.linhas.find((l) => l.principal) ?? o.linhas[0])?.freq)) ctx.fillText(m.texto, x(m.t), base + 25);
  ctx.textAlign = "left";

  // Valor de referência (meta, limiar)
  if (o.referencia && o.referencia.valor >= o.y[0] && o.referencia.valor <= o.y[1]) {
    ctx.strokeStyle = c("--tinta-2");
    ctx.lineWidth = 1.25;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(esq, y(o.referencia.valor));
    ctx.lineTo(dir, y(o.referencia.valor));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Quebras de série
  for (const t of o.quebras) {
    if (t < o.x[0] || t > o.x[1]) continue;
    ctx.strokeStyle = c("--tinta-3");
    ctx.lineWidth = 1;
    ctx.setLineDash([1, 3]);
    ctx.beginPath();
    ctx.moveTo(x(t), topo - 8);
    ctx.lineTo(x(t), base);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Linhas, cortadas à área do gráfico
  ctx.save();
  ctx.beginPath();
  ctx.rect(esq, painel.y, dir - esq, painel.h);
  ctx.clip();
  const unica = o.linhas.length === 1 ? o.linhas[0] : null;
  if (o.tipo === "barras") {
    o.linhas.forEach((l, j) => {
      const cor = corDe(l.cor);
      for (const pt of l.pontos) {
        if (pt[1] === null) continue;
        const xa = x(inicio(pt[0], l.freq));
        const xb = x(fimDe(pt[0], l.freq));
        if (xb < esq || xa > dir) continue;
        const total = (xb - xa) * ((xb - xa) / o.linhas.length < 4 ? 1 : 0.72);
        const w = Math.max(0.8, total / o.linhas.length);
        const x0 = (xa + xb) / 2 - total / 2 + j * (total / o.linhas.length);
        const y0 = y(0);
        const y1 = y(pt[1]);
        ctx.globalAlpha = pt[2] ? 0.45 : 1;
        ctx.fillStyle = cor;
        retanguloRedondo(ctx, x0, Math.min(y0, y1), w, Math.max(0.5, Math.abs(y1 - y0)), Math.min(3, w / 4));
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    });
  }
  if (o.tipo === "area") {
    // Uma área por linha, do zero ao valor; com várias, mais transparentes para se verem todas.
    for (const l of o.linhas) {
      if (l.regiao) continue;
      const vis = l.pontos.filter((pt) => pt[1] !== null);
      ctx.beginPath();
      area<Ponto>().curve(curveMonotoneX).x((d) => x(meio(d[0], l.freq))).y0(y(0)).y1((d) => y(d[1] as number)).context(ctx)(vis);
      ctx.globalAlpha = unica ? 0.16 : 0.1;
      ctx.fillStyle = corDe(l.cor);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  for (const l of o.tipo === "barras" ? [] : o.linhas) {
    const pts = l.pontos;
    let a = 0;
    let b = pts.length - 1;
    while (a < pts.length - 1 && meio(pts[a + 1][0], l.freq) < o.x[0]) a++;
    while (b > 0 && meio(pts[b - 1][0], l.freq) > o.x[1]) b--;
    const vis = pts.slice(a, b + 1);
    let k = vis.length;
    while (k > 0 && vis[k - 1][2] === 1) k--;
    const yl = l.eixo === "dir" && y2 ? y2 : y;
    const g = line<Ponto>().defined((d) => d[1] !== null).curve(curveMonotoneX).x((d) => x(meio(d[0], l.freq))).y((d) => yl(d[1] as number)).context(ctx);
    const cor = corDe(l.cor);
    const espessura = l.regiao ? 1.4 : l.espessura * 1.2;
    ctx.strokeStyle = cor;
    ctx.lineWidth = espessura;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.setLineDash(traco(l.traco));
    // Uma só linha suave por todos os valores, também por cima dos anos sem valor (como no site)
    const comValor = (pts: Ponto[]) => pts.filter((p) => p[1] !== null);
    ctx.beginPath();
    g(comValor(vis.slice(0, k)));
    ctx.stroke();
    if (k < vis.length) {
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      g(comValor(vis.slice(Math.max(0, k - 1))));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    if (o.tipo === "linhas" && l.estimados?.length) {
      const est = new Set(l.estimados);
      ctx.lineWidth = 2;
      for (const pt of vis) {
        if (pt[1] === null || !est.has(pt[0])) continue;
        ctx.beginPath();
        ctx.arc(x(meio(pt[0], l.freq)), yl(pt[1]), 4.5, 0, Math.PI * 2);
        ctx.fillStyle = c("--superficie");
        ctx.fill();
        ctx.strokeStyle = cor;
        ctx.stroke();
      }
    }
    ctx.fillStyle = cor;
    // Valores separados dos vizinhos por anos sem valor: um ponto em cada
    for (const pt of comFalhas(vis, l.freq).isolados) {
      ctx.beginPath();
      ctx.arc(x(meio(pt[0], l.freq)), yl(pt[1] as number), Math.max(3, espessura + 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Texto da referência por cima das linhas, com halo
  if (o.referencia && o.referencia.valor >= o.y[0] && o.referencia.valor <= o.y[1]) {
    letra(ctx, 500, 13);
    textoComHalo(ctx, o.referencia.rotulo, esq + 6, y(o.referencia.valor) - 7, c("--superficie"), c("--tinta-2"));
  }
  if (o.quebras.filter((t) => t >= o.x[0] && t <= o.x[1]).length === 1) {
    const t = o.quebras.find((q) => q >= o.x[0] && q <= o.x[1]) as number;
    letra(ctx, 400, 12);
    const aDireita = x(t) > esq + (dir - esq) * 0.7;
    ctx.textAlign = aDireita ? "right" : "left";
    textoComHalo(ctx, "Mudança de método", x(t) + (aDireita ? -5 : 5), base - 7, c("--superficie"), c("--tinta-2"));
    ctx.textAlign = "left";
  }

  // Rótulos nas pontas das linhas
  letra(ctx, 600, 15);
  const pontas = comRotulo
    .map((l) => {
      let ult: Ponto | null = null;
      for (const pt of l.pontos) if (pt[1] !== null && meio(pt[0], l.freq) <= o.x[1] + 1) ult = pt;
      return ult ? { l, y: y(ult[1] as number) } : null;
    })
    .filter((r): r is { l: LinhaImagem; y: number } => !!r)
    .sort((p, q) => p.y - q.y);
  for (let i = 1; i < pontas.length; i++) if (pontas[i].y - pontas[i - 1].y < 19) pontas[i].y = pontas[i - 1].y + 19;
  for (const { l, y: py } of pontas) {
    ctx.strokeStyle = corDe(l.cor);
    ctx.lineWidth = 2.5;
    ctx.setLineDash(traco(l.traco));
    ctx.beginPath();
    ctx.moveTo(dir + 9, py);
    ctx.lineTo(dir + 21, py);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = c("--tinta");
    ctx.fillText(l.rotulo, dir + 26, py + 5);
  }

  return new Promise((resolve, reject) => tela.toBlob((b) => (b ? resolve(b) : reject(new Error("Não foi possível criar a imagem."))), "image/png"));
}

/** Nome do ficheiro: "lusometro-preco-da-gasolina-95-2016-2026.png". */
export function nomeFicheiro(titulo: string, de: number, ate: number): string {
  const base = titulo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return `lusometro-${base}-${new Date(de).getUTCFullYear()}-${new Date(ate).getUTCFullYear()}.png`;
}
