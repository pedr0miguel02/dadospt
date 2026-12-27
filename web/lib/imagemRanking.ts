/**
 * Imagens de barras para partilhar, desenhadas num canvas como as dos gráficos de linhas (sempre
 * claras, com título, subtítulo, fonte e a assinatura do Lusómetro):
 *  - o ranking europeu de um indicador (página Europa e secção «Na União Europeia»), com a bandeira
 *    redonda de cada país, a de Portugal a azul e as médias a escuro;
 *  - a pirâmide etária de um ano (homens à esquerda, mulheres à direita).
 */
import { ficheiroBandeira, larguraBandeira } from "./bandeiras";
import { numero, partesDoValor } from "./formato";
import { ALTURA_ASSINATURA, c, carregarLetra, desenharAssinatura, desenharContaX, ESCALA, ESPACO_CONTA_X, larguraAssinatura, letra, MARGEM, partir, retanguloRedondo } from "./imagemGrafico";

const L = 1200;

export interface Moldura {
  titulo: string;
  /** Uma ou duas frases por baixo do título (até duas linhas). */
  subtitulo: string;
  /** Linha a seguir ao subtítulo, a negro (ex.: «O que mede: …»). */
  destaque?: string | null;
  fonte: string;
  notas?: string[];
  endereco: string;
  /** Uma bandeira à esquerda do título (as imagens de um só país). */
  bandeira?: { src: string; proporcao: number } | null;
  /** O logótipo da entidade de que a imagem trata, no canto de cima à direita. */
  logotipo?: { src: string; proporcao: number } | null;
}

/**
 * Desenha título, subtítulo e rodapé à volta de um painel com a altura pedida. A largura é a das outras imagens
 * (1200), mas um desenho estreito pode pedir uma imagem mais estreita (quadrada ou ao alto), sem vazios dos lados.
 * `escala`: píxeis da imagem por unidade (2 nas outras; menos numa imagem muito alta, para caber no limite do iPhone).
 */
export async function comMoldura(m: Moldura, alturaPainel: number, desenhar: (ctx: CanvasRenderingContext2D, p: { x: number; y: number; w: number; h: number }) => void, largura = L, escala = ESCALA): Promise<Blob> {
  await carregarLetra();
  const medir = document.createElement("canvas").getContext("2d");
  if (!medir) throw new Error("Este navegador não consegue desenhar a imagem.");
  const imgBandeira = m.bandeira ? await carregarImagem(m.bandeira.src) : null;
  const wBandeira = imgBandeira && m.bandeira ? Math.round(30 * m.bandeira.proporcao) + 16 : 0;
  const imgLogo = m.logotipo ? await carregarImagem(m.logotipo.src) : null;
  const hLogo = m.logotipo ? Math.min(60, 230 / m.logotipo.proporcao, Math.sqrt(8200 / m.logotipo.proporcao)) : 0, wLogo = imgLogo && m.logotipo ? Math.round(hLogo * m.logotipo.proporcao) : 0;
  const wTitulo = largura - 2 * MARGEM - wBandeira - (wLogo ? wLogo + 32 : 0);
  letra(medir, 800, 38, "semi-expanded");
  const tamTitulo = medir.measureText(m.titulo).width > wTitulo ? 32 : 38;
  letra(medir, 800, tamTitulo, "semi-expanded");
  const titulo = partir(medir, m.titulo, wTitulo, 2);
  letra(medir, 400, 19);
  const sub = partir(medir, m.subtitulo, largura - 2 * MARGEM, 2);
  letra(medir, 600, 17);
  const dest = m.destaque ? partir(medir, m.destaque, largura - 2 * MARGEM, 2) : [];
  letra(medir, 400, 13);
  const wAssinatura = larguraAssinatura(medir, m.endereco) + 10;
  letra(medir, 400, 13);
  const notas = m.notas?.length ? partir(medir, m.notas.join(" "), largura - 2 * MARGEM - wAssinatura, 3) : [];
  letra(medir, 500, 15);
  const fonte = partir(medir, m.fonte, largura - 2 * MARGEM - wAssinatura, 2);

  const topoPainel = 44 + titulo.length * (tamTitulo + 4) + 18 + sub.length * 26 + (dest.length ? 8 + dest.length * 24 : 0) + 18;
  // A última linha do rodapé (fonte ou notas) e, por baixo, afastada, a conta do X
  const ultimaLinha = notas.length ? 28 + fonte.length * 19 + (notas.length - 1) * 17 : 26 + (fonte.length - 1) * 19;
  const A = topoPainel + alturaPainel + 18 + Math.max(ALTURA_ASSINATURA + 8, ultimaLinha + ESPACO_CONTA_X + 26);
  const tela = document.createElement("canvas");
  tela.width = Math.round(largura * escala);
  tela.height = Math.round(A * escala);
  const ctx = tela.getContext("2d");
  if (!ctx) throw new Error("Este navegador não consegue desenhar a imagem.");
  ctx.scale(escala, escala);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = c("--pedra");
  ctx.fillRect(0, 0, largura, A);

  let y = 44;
  if (imgBandeira && m.bandeira) {
    // A bandeira com a altura das maiúsculas do título, com um contorno fino (as bandeiras brancas)
    const h = 30, w = Math.round(h * m.bandeira.proporcao);
    const yb = y + tamTitulo - h + 2;
    ctx.drawImage(imgBandeira, MARGEM, yb, w, h);
    ctx.strokeStyle = "rgba(24, 32, 43, 0.2)";
    ctx.lineWidth = 1;
    ctx.strokeRect(MARGEM + 0.5, yb + 0.5, w - 1, h - 1);
  }
  if (imgLogo && wLogo) ctx.drawImage(imgLogo, largura - MARGEM - wLogo, y + (tamTitulo + 10 - hLogo) / 2, wLogo, hLogo);
  letra(ctx, 800, tamTitulo, "semi-expanded");
  ctx.fillStyle = c("--tinta");
  for (const t of titulo) { y += tamTitulo; ctx.fillText(t, MARGEM + wBandeira, y); y += 4; }
  y += 18;
  letra(ctx, 400, 19);
  ctx.fillStyle = c("--tinta-2");
  for (const t of sub) { y += 20; ctx.fillText(t, MARGEM, y); y += 6; }
  if (dest.length) {
    y += 8;
    letra(ctx, 600, 17);
    ctx.fillStyle = c("--tinta");
    for (const t of dest) { y += 18; ctx.fillText(t, MARGEM, y); y += 6; }
  }

  const painel = { x: 40, y: topoPainel, w: largura - 80, h: alturaPainel };
  ctx.fillStyle = c("--superficie");
  retanguloRedondo(ctx, painel.x, painel.y, painel.w, painel.h, 16);
  ctx.fill();
  desenhar(ctx, painel);

  // Rodapé: fonte, notas e assinatura
  const rodape = painel.y + painel.h + 18;
  letra(ctx, 500, 15);
  ctx.fillStyle = c("--tinta-2");
  fonte.forEach((t, i) => ctx.fillText(t, MARGEM, rodape + 26 + i * 19));
  if (notas.length) {
    letra(ctx, 400, 13);
    ctx.fillStyle = c("--tinta-3");
    notas.forEach((t, i) => ctx.fillText(t, MARGEM, rodape + 28 + fonte.length * 19 + i * 17));
  }
  desenharContaX(ctx, MARGEM, rodape + ultimaLinha + ESPACO_CONTA_X);
  desenharAssinatura(ctx, largura - MARGEM, rodape, m.endereco);

  return new Promise((resolve, reject) => tela.toBlob((b) => (b ? resolve(b) : reject(new Error("Não foi possível criar a imagem."))), "image/png"));
}

// --- Ranking europeu ----------------------------------------------------------------------

export interface PaisRanking { codigo: string; nome: string; valor: number }

export interface OpcoesRanking extends Moldura {
  paises: PaisRanking[];
  unidade: string;
  casas: number;
  /** Rótulo da coluna dos valores (ex.: «% do PIB», «€ por mês»). */
  colunaValor: string;
  /** Rótulo da coluna dos nomes (por omissão, «Estado-membro»). */
  colunaNome?: string;
  /** Bandeiras ao lado dos nomes (países), nas proporções oficiais; sem elas nos distritos. */
  bandeiras?: boolean;
}

const ALTURA_LINHA = 30;

function carregarImagem(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

export async function desenharRanking(o: OpcoesRanking): Promise<Blob> {
  const ordem = [...o.paises].sort((a, b) => b.valor - a.valor);
  const bandeiras = new Map<string, HTMLImageElement | null>();
  const comBandeiras = o.bandeiras !== false;
  await Promise.all(ordem.map(async (p) => {
    const f = comBandeiras ? ficheiroBandeira(p.codigo) : null;
    bandeiras.set(p.codigo, f ? await carregarImagem(f) : null);
  }));
  const vals = ordem.map((p) => p.valor);
  const lo = Math.min(0, ...vals);
  const hi = Math.max(0, ...vals);
  const alturaPainel = 50 + ordem.length * ALTURA_LINHA + 14;

  return comMoldura(o, alturaPainel, (ctx, painel) => {
    const xNome = painel.x + (comBandeiras ? 66 : 24);
    // As barras começam logo a seguir ao nome mais comprido (e acabam logo antes do valor mais
    // largo), para o olho não ter de atravessar um espaço vazio entre o país e a sua barra.
    letra(ctx, 700, 16);
    const maiorNome = Math.max(0, ...ordem.map((p) => ctx.measureText(p.nome).width));
    const maiorValor = Math.max(0, ...ordem.map((p) => ctx.measureText(partesDoValor(p.valor, o.unidade, o.casas).numero).width));
    const xBarra = Math.min(painel.x + 300, xNome + maiorNome + 18);
    const xValor = painel.x + painel.w - 24;
    const wBarra = xValor - maiorValor - 22 - xBarra;
    const escala = (v: number) => xBarra + ((v - lo) / (hi - lo || 1)) * wBarra;
    const zero = escala(0);

    letra(ctx, 600, 15);
    ctx.fillStyle = c("--tinta-2");
    ctx.fillText(o.colunaNome ?? "Estado-membro", painel.x + 24, painel.y + 32);
    ctx.textAlign = "right";
    ctx.fillText(o.colunaValor, xValor, painel.y + 32);
    ctx.textAlign = "left";

    ordem.forEach((p, i) => {
      const yLinha = painel.y + 50 + i * ALTURA_LINHA;
      const centro = yLinha + ALTURA_LINHA / 2;
      const pt = p.codigo === "PT";
      const media = /^(EU|EA)/.test(p.codigo);
      if (pt) {
        ctx.fillStyle = "rgba(36, 67, 181, 0.07)";
        retanguloRedondo(ctx, painel.x + 10, yLinha + 1, painel.w - 20, ALTURA_LINHA - 2, 8);
        ctx.fill();
      }
      // Bandeira nas proporções oficiais (a Zona Euro, que não tem bandeira, leva o símbolo do euro)
      if (comBandeiras) {
        const im = bandeiras.get(p.codigo);
        const h = 16;
        const w = im ? larguraBandeira(p.codigo, h) : 22;
        const x0 = painel.x + 24;
        const y0 = centro - h / 2;
        ctx.save();
        retanguloRedondo(ctx, x0, y0, w, h, 2);
        ctx.clip();
        if (im) ctx.drawImage(im, x0, y0, w, h);
        else { ctx.fillStyle = "#003399"; ctx.fillRect(x0, y0, w, h); }
        ctx.restore();
        if (!im) {
          letra(ctx, 750, 12);
          ctx.fillStyle = "#ffffff";
          ctx.textAlign = "center";
          ctx.fillText("€", x0 + w / 2, centro + 4.5);
          ctx.textAlign = "left";
        }
        ctx.strokeStyle = c("--linha");
        ctx.lineWidth = 1;
        retanguloRedondo(ctx, x0 + 0.5, y0 + 0.5, w - 1, h - 1, 2);
        ctx.stroke();
      }

      letra(ctx, pt || media ? 700 : 600, 16);
      ctx.fillStyle = pt ? c("--azulejo") : c("--tinta");
      ctx.fillText(partir(ctx, p.nome, xBarra - xNome - 16, 1)[0], xNome, centro + 5.5);

      // Barra a partir do zero
      const xa = Math.min(zero, escala(p.valor));
      const xb = Math.max(zero, escala(p.valor));
      // Sem bandeiras (distritos) não há destaque: todas as barras na cor de Portugal
      ctx.fillStyle = !comBandeiras ? c("--s-pt") : pt ? c("--azulejo") : media ? c("--tinta-2") : "#c9d0cd";
      retanguloRedondo(ctx, xa, centro - 7, Math.max(3, xb - xa), 14, 4);
      ctx.fill();

      letra(ctx, pt || media ? 700 : 500, 16);
      ctx.fillStyle = c("--tinta");
      ctx.textAlign = "right";
      ctx.fillText(partesDoValor(p.valor, o.unidade, o.casas).numero, xValor, centro + 5.5);
      ctx.textAlign = "left";
    });
    // Linha do zero, quando há valores negativos
    if (lo < 0) {
      ctx.strokeStyle = c("--tinta-3");
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(zero, painel.y + 44);
      ctx.lineTo(zero, painel.y + painel.h - 10);
      ctx.stroke();
    }
  });
}

// --- Pirâmide etária ----------------------------------------------------------------------

export interface OpcoesPiramide extends Moldura {
  grupos: string[];
  homens: number[];
  mulheres: number[];
  /** O primeiro ano da série, a contorno (para comparar). */
  homensInicio: number[];
  mulheresInicio: number[];
  anoInicio: string;
}

export async function desenharPiramide(o: OpcoesPiramide): Promise<Blob> {
  const n = o.grupos.length;
  const alturaLinha = 24;
  const alturaPainel = 70 + n * alturaLinha + 50;
  const max = Math.max(...o.homens, ...o.mulheres, ...o.homensInicio, ...o.mulheresInicio);
  return comMoldura(o, alturaPainel, (ctx, painel) => {
    const meio = painel.x + painel.w / 2;
    const meia = 60;
    const larg = painel.w / 2 - meia - 40;
    letra(ctx, 700, 17);
    ctx.fillStyle = c("--s-pt");
    ctx.textAlign = "right";
    ctx.fillText("Homens", meio - meia, painel.y + 36);
    ctx.textAlign = "left";
    ctx.fillStyle = c("--s-es");
    ctx.fillText("Mulheres", meio + meia, painel.y + 36);
    const linhas = o.grupos.map((g, k) => ({ g, k })).reverse();
    linhas.forEach(({ g, k }, i) => {
      const y = painel.y + 56 + i * alturaLinha;
      const wh = (o.homens[k] / max) * larg;
      const wm = (o.mulheres[k] / max) * larg;
      ctx.fillStyle = c("--s-pt");
      retanguloRedondo(ctx, meio - meia - wh, y + 3, wh, alturaLinha - 6, 3);
      ctx.fill();
      ctx.fillStyle = c("--s-es");
      retanguloRedondo(ctx, meio + meia, y + 3, wm, alturaLinha - 6, 3);
      ctx.fill();
      // Contorno do primeiro ano
      ctx.strokeStyle = c("--tinta-2");
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(meio - meia - (o.homensInicio[k] / max) * larg, y + 3, (o.homensInicio[k] / max) * larg, alturaLinha - 6);
      ctx.strokeRect(meio + meia, y + 3, (o.mulheresInicio[k] / max) * larg, alturaLinha - 6);
      ctx.setLineDash([]);
      letra(ctx, 500, 14);
      ctx.fillStyle = c("--tinta-2");
      ctx.textAlign = "center";
      ctx.fillText(g, meio, y + alturaLinha / 2 + 5);
      ctx.textAlign = "left";
    });
    // Legenda do contorno
    const yLeg = painel.y + painel.h - 22;
    ctx.strokeStyle = c("--tinta-2");
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(painel.x + 24, yLeg - 11, 22, 12);
    ctx.setLineDash([]);
    letra(ctx, 400, 14);
    ctx.fillStyle = c("--tinta-2");
    ctx.fillText(`Contorno a tracejado: ${o.anoInicio}. Número de pessoas por grupo de idades (máximo: ${numero(max / 1000, 0)} mil).`, painel.x + 56, yLeg);
  });
}

// --- Mapa dos distritos -------------------------------------------------------------------

export interface OpcoesMapaTerritorio extends Moldura {
  /** O que significa uma área sem valor (por omissão, «Sem valor publicado»). */
  semValor?: string;
  linhas: { codigo: string; nome: string; valor: number }[];
  unidade: string;
  casas: number;
  /** Rótulo da unidade (ex.: «Mil pessoas»), por cima da legenda e da lista. */
  colunaValor: string;
  geometria: import("./mapaTerritorio").Geometria;
  /** Fronteiras mais finas (concelhos). */
  fino: boolean;
  /** Muitas áreas: em vez da lista toda, as dez com o valor mais alto e as dez com o mais baixo. */
  extremos: boolean;
  /** As mesmas classes de cor e a mesma escrita dos números da página, quando são próprias. */
  escala?: (linhas: { codigo: string; valor: number }[]) => ReturnType<typeof import("./escalaMapa").classesMapa>;
  formatar?: (v: number) => string;
}

/** O mapa à esquerda, com as cores das classes; à direita, a legenda e os valores, por ordem. */
export async function desenharMapaTerritorio(o: OpcoesMapaTerritorio): Promise<Blob> {
  const { AZUIS_MAPA, classesMapa } = await import("./escalaMapa");
  const { porCodigo, classes } = (o.escala ?? classesMapa)(o.linhas);
  const ordem = [...o.linhas].sort((a, b) => b.valor - a.valor);
  const num = (v: number) => (o.formatar ? o.formatar(v) : numero(v, o.casas));
  const LINHA = 24;
  // Com muitas áreas: as dez mais altas e as dez mais baixas, cada grupo com o seu título
  const N = 10;
  // (se as mais baixas forem todas iguais, uma lista de zeros não diz nada: ficam as vinte mais altas)
  const baixasIguais = new Set(ordem.slice(-N).map((l) => num(l.valor))).size === 1;
  const grupos: { titulo: string | null; itens: typeof ordem }[] = o.extremos && baixasIguais ? [{ titulo: "Valores mais altos", itens: ordem.slice(0, 2 * N) }] : o.extremos
    ? [{ titulo: "Valores mais altos", itens: ordem.slice(0, N) }, { titulo: "Valores mais baixos", itens: ordem.slice(-N) }]
    : [{ titulo: null, itens: ordem }];
  const linhasLista = grupos.reduce((n, g) => n + g.itens.length + (g.titulo ? 2 : 0), 0);
  const { formas, caixas, vista } = o.geometria;
  // As áreas sem valor ficam a cinzento: a legenda diz o que isso significa
  const semValor = formas.some((f) => porCodigo.get(f.codigo) === undefined);
  const alturaPainel = Math.max(640, 40 + 30 + (classes.length + (semValor ? 1 : 0)) * 26 + 34 + 30 + linhasLista * LINHA + 20);

  return comMoldura(o, alturaPainel, (ctx, painel) => {
    const [vx, vy, vw, vh] = vista;
    const k = (painel.h - 40) / vh;
    const x0 = painel.x + 28;
    const y0 = painel.y + 20;
    ctx.save();
    ctx.translate(x0, y0);
    ctx.scale(k, k);
    ctx.translate(-vx, -vy);
    for (const r of caixas) {
      ctx.strokeStyle = c("--linha");
      ctx.lineWidth = 1 / k;
      retanguloRedondo(ctx, r.caixa[0], r.caixa[1], r.caixa[2], r.caixa[3], 6);
      ctx.stroke();
    }
    // Contorno exterior (por baixo), depois o preenchimento com as fronteiras na cor do painel
    for (const f of formas) {
      ctx.strokeStyle = c("--tinta-3");
      ctx.lineWidth = o.fino ? 1 : 1.4;
      ctx.lineJoin = "round";
      ctx.stroke(new Path2D(f.d));
    }
    for (const f of formas) {
      const p = new Path2D(f.d);
      const classe = porCodigo.get(f.codigo);
      ctx.fillStyle = classe === undefined ? c("--linha") : AZUIS_MAPA[classe];
      ctx.fill(p, "evenodd");
      ctx.strokeStyle = c("--superficie");
      ctx.lineWidth = o.fino ? 0.3 : 0.7;
      ctx.stroke(p);
    }
    ctx.restore();

    // Coluna da direita: legenda e lista
    const xd = x0 + vw * k + 48;
    const xv = painel.x + painel.w - 28;
    let y = painel.y + 44;
    letra(ctx, 600, 15);
    ctx.fillStyle = c("--tinta-2");
    ctx.fillText(o.colunaValor, xd, y);
    y += 14;
    for (const cl of [...classes].reverse()) {
      ctx.fillStyle = AZUIS_MAPA[cl.indice];
      retanguloRedondo(ctx, xd, y + 4, 28, 16, 4);
      ctx.fill();
      ctx.strokeStyle = "rgba(24, 32, 43, 0.18)";
      ctx.lineWidth = 1;
      ctx.stroke();
      letra(ctx, 500, 15);
      ctx.fillStyle = c("--tinta");
      ctx.fillText(cl.rotulo, xd + 40, y + 17);
      y += 26;
    }
    if (semValor) {
      ctx.fillStyle = c("--linha");
      retanguloRedondo(ctx, xd, y + 4, 28, 16, 4);
      ctx.fill();
      letra(ctx, 500, 15);
      ctx.fillStyle = c("--tinta-2");
      ctx.fillText(o.semValor ?? "Sem valor publicado", xd + 40, y + 17);
      y += 26;
    }
    y += 34;
    // Espaço dos nomes: o que sobra depois do valor mais largo
    letra(ctx, 600, 15);
    const larguraValor = Math.max(0, ...ordem.map((l) => ctx.measureText(num(l.valor)).width));
    const larguraNome = xv - xd - 22 - larguraValor - 20;
    for (const g of grupos) {
      if (g.titulo) {
        y += 12;
        letra(ctx, 650, 15);
        ctx.fillStyle = c("--tinta-2");
        ctx.fillText(g.titulo, xd, y);
        y += LINHA + 4;
      }
      ctx.strokeStyle = c("--linha");
      ctx.beginPath();
      ctx.moveTo(xd, y - 18);
      ctx.lineTo(xv, y - 18);
      ctx.stroke();
      for (const l of g.itens) {
        ctx.fillStyle = AZUIS_MAPA[porCodigo.get(l.codigo) ?? 0];
        retanguloRedondo(ctx, xd, y - 11, 12, 12, 3);
        ctx.fill();
        letra(ctx, 500, 15);
        ctx.fillStyle = c("--tinta");
        ctx.fillText(partir(ctx, l.nome, larguraNome, 1)[0], xd + 22, y);
        ctx.textAlign = "right";
        letra(ctx, 600, 15);
        ctx.fillText(num(l.valor), xv, y);
        ctx.textAlign = "left";
        y += LINHA;
      }
    }
  });
}

// --- PIB per capita e desigualdade (dispersão) --------------------------------------------

export interface OpcoesDispersao extends Moldura {
  pontos: { codigo: string; nome: string; x: number; y: number }[];
  /** Médias da UE: as linhas tracejadas que dividem os quadrantes. */
  ue: { x: number; y: number };
  /** Médias que a fonte só publica como estimativa (linha mais clara). */
  ueEstimada?: { x: boolean; y: boolean };
  /** Domínio e marcas dos eixos, iguais aos do gráfico da página. */
  x0: number; x1: number; y0: number; y1: number;
  marcasX: number[]; marcasY: number[];
  rotuloX: string; rotuloY: string;
  formatoX: (v: number) => string;
  formatoY: (v: number) => string;
  /** Textos das linhas da média da UE (ex.: «Média da UE: 23,2 %»). */
  textoUeX: string;
  textoUeY: string;
  /** O ano, em grande e claro no fundo do gráfico. */
  ano: string;
}

export async function desenharDispersao(o: OpcoesDispersao): Promise<Blob> {
  const bandeiras = new Map<string, HTMLImageElement | null>();
  await Promise.all(o.pontos.map(async (p) => {
    const f = ficheiroBandeira(p.codigo);
    bandeiras.set(p.codigo, f ? await carregarImagem(f) : null);
  }));
  return comMoldura(o, 700, (ctx, painel) => {
    const m = { esq: 96, dir: 28, cima: 46, baixo: 66 };
    const px0 = painel.x + m.esq, px1 = painel.x + painel.w - m.dir;
    const py0 = painel.y + m.cima, py1 = painel.y + painel.h - m.baixo;
    const X = (v: number) => px0 + ((v - o.x0) / (o.x1 - o.x0)) * (px1 - px0);
    const Y = (v: number) => py1 - ((v - o.y0) / (o.y1 - o.y0)) * (py1 - py0);

    // Ano ao fundo
    letra(ctx, 800, 150, "semi-expanded");
    ctx.fillStyle = "rgba(30, 40, 50, 0.06)";
    ctx.textAlign = "right";
    ctx.fillText(o.ano, px1 - 12, py0 + 200);
    ctx.textAlign = "left";

    // Grelha e marcas
    ctx.strokeStyle = c("--grelha");
    ctx.lineWidth = 1;
    letra(ctx, 500, 14);
    ctx.fillStyle = c("--tinta-2");
    for (const v of o.marcasY) {
      ctx.beginPath(); ctx.moveTo(px0, Y(v)); ctx.lineTo(px1, Y(v)); ctx.stroke();
      ctx.textAlign = "right"; ctx.fillText(o.formatoY(v), px0 - 10, Y(v) + 5);
    }
    for (const v of o.marcasX) {
      ctx.beginPath(); ctx.moveTo(X(v), py0); ctx.lineTo(X(v), py1); ctx.stroke();
      ctx.textAlign = "center"; ctx.fillText(o.formatoX(v), X(v), py1 + 24);
    }
    ctx.textAlign = "left";
    letra(ctx, 650, 15);
    ctx.fillStyle = c("--tinta-2");
    ctx.fillText(o.rotuloY, px0, painel.y + 28);
    ctx.fillText(o.rotuloX, px0, py1 + 52);

    // Quadrantes
    {
    letra(ctx, 500, 14);
    ctx.fillStyle = c("--tinta-3");
    const quadrante = (l1: string, l2: string, cima: boolean, esq: boolean) => {
      ctx.textAlign = esq ? "left" : "right";
      const x = esq ? px0 + 12 : px1 - 12;
      const y = cima ? py0 + 20 : py1 - 32;
      ctx.fillText(l1, x, y); ctx.fillText(l2, x, y + 18);
    };
    quadrante("Mais PIB per capita,", "menos desigualdade", true, true);
    quadrante("Mais PIB per capita,", "mais desigualdade", true, false);
    quadrante("Menos PIB per capita,", "menos desigualdade", false, true);
    quadrante("Menos PIB per capita,", "mais desigualdade", false, false);
    ctx.textAlign = "left";
    }

    // Médias da UE (tracejado)
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = c("--tinta-2");
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = o.ueEstimada?.x ? 0.45 : 1;
    ctx.beginPath(); ctx.moveTo(X(o.ue.x), py0); ctx.lineTo(X(o.ue.x), py1); ctx.stroke();
    ctx.globalAlpha = o.ueEstimada?.y ? 0.45 : 1;
    ctx.beginPath(); ctx.moveTo(px0, Y(o.ue.y)); ctx.lineTo(px1, Y(o.ue.y)); ctx.stroke();
    ctx.restore();
    letra(ctx, 600, 14);
    ctx.fillStyle = c("--tinta-2");
    ctx.textAlign = "right";
    ctx.fillText(o.textoUeY, px1 - 6, Y(o.ue.y) - 8);
    ctx.textAlign = "left";
    ctx.fillText(o.textoUeX, X(o.ue.x) + 8, py1 - 10);

    // Bandeiras (Portugal por cima, com anel azul e nome)
    const ordem = [...o.pontos].sort((a, b) => (a.codigo === "PT" ? 1 : b.codigo === "PT" ? -1 : 0));
    for (const p of ordem) {
      const pt = p.codigo === "PT";
      // Cada país é a sua bandeira, nas proporções oficiais, centrada no ponto
      const h = pt ? 22 : 17;
      const w = larguraBandeira(p.codigo, h);
      const cx = X(p.x), cy = Y(p.y);
      const borda = pt ? 3 : 1.5;
      retanguloRedondo(ctx, cx - w / 2 - borda, cy - h / 2 - borda, w + 2 * borda, h + 2 * borda, 3);
      ctx.fillStyle = pt ? c("--s-pt") : c("--superficie");
      ctx.fill();
      const im = bandeiras.get(p.codigo);
      ctx.save();
      retanguloRedondo(ctx, cx - w / 2, cy - h / 2, w, h, 2);
      ctx.clip();
      if (im) ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h);
      else { ctx.fillStyle = c("--tinta-3"); ctx.fillRect(cx - w / 2, cy - h / 2, w, h); }
      ctx.restore();
      if (!pt) {
        ctx.strokeStyle = c("--linha");
        ctx.lineWidth = 1;
        retanguloRedondo(ctx, cx - w / 2, cy - h / 2, w, h, 2);
        ctx.stroke();
      }
    }
    const pt = o.pontos.find((p) => p.codigo === "PT");
    if (pt) {
      letra(ctx, 800, 17);
      ctx.lineWidth = 5;
      ctx.lineJoin = "round";
      ctx.strokeStyle = c("--superficie");
      ctx.strokeText("Portugal", X(pt.x) + 24, Y(pt.y) + 6);
      ctx.fillStyle = c("--azulejo");
      ctx.fillText("Portugal", X(pt.x) + 24, Y(pt.y) + 6);
    }
  });
}
