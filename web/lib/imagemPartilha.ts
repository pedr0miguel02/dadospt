/**
 * Desenha as imagens para partilhar das páginas (lib/cartaoPartilha.ts) num canvas, com a mesma
 * moldura, a mesma letra e as mesmas cores claras das imagens dos indicadores: título, subtítulo,
 * o painel com o desenho, a fonte e a assinatura com a conta do X. Só corre no navegador, quando
 * se carrega em «Guardar imagem» ou «Enviar imagem».
 *
 * As regras são as do resto do site: os números vêm escritos de origem (nenhum se calcula aqui),
 * as barras começam no zero, um só eixo, e o texto em cima de uma cor clara (o amarelo) é preto.
 */
import { enderecoBandeira } from "./bandeirasImagem";
import { scaleLinear } from "d3-scale";

import { PROPORCAO } from "./bandeiras";
import LOGOTIPOS from "./logotiposEmpresas.json";
import type { CartaoPartilha, ItemBarra, ItemNumero, PartidoHemiciclo, Visual } from "./cartaoPartilha";
import { c, desenharImagem, letra, partir, retanguloRedondo, type LinhaImagem } from "./imagemGrafico";
import { comMoldura } from "./imagemRanking";
import { numero } from "./formato";
import { descodificarTraco } from "./transportesTipos";
import { fimDe, inicio } from "./periodos";
import TAMANHOS from "./simbolosPartidos.json";

type Ctx = CanvasRenderingContext2D;
interface Caixa { x: number; y: number; w: number; h: number }
/** Um desenho já pronto a pôr no painel: a altura que precisa e como se desenha. */
interface Peca { altura: number; desenhar: (ctx: Ctx, p: Caixa) => void }

const L = 1200;
const LARGURA_PAINEL = L - 80;
const DENTRO = 28;
const SIMBOLOS = TAMANHOS as unknown as Record<string, [number, number]>;
const CORES_SERIES = ["#1764f2", "#f2593d", "#0e9384", "#c14e95", "#077fa8", "#8c5a2b"];

// ---------------------------------------------------------------------------------------------
// Ajudas

const medidor = (() => {
  let ctx: Ctx | null = null;
  return () => {
    if (!ctx) ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) throw new Error("Este navegador não consegue desenhar a imagem.");
    return ctx;
  };
})();

function carregarImagem(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

/** Luminância relativa de uma cor hexadecimal (para escolher texto preto ou branco por cima dela). */
function luminancia(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const canal = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
}
/** Texto por cima de uma cor: preto nas claras (o amarelo, como nos avisos do IPMA), branco nas escuras. */
export const tintaSobre = (fundo: string) => (luminancia(fundo) > 0.42 ? "#1b1b1b" : "#ffffff");

/** O logótipo de uma empresa do Estado, na versão para fundo claro. */
function logotipo(id: string): { src: string; proporcao: number } | null {
  const m = (LOGOTIPOS as unknown as Record<string, [number, number]>)[id];
  return m ? { src: `/empresas-estado/${id}.png`, proporcao: m[0] / m[1] } : null;
}

/** A bandeira de um país: as dos Estados-membros nas proporções oficiais, as outras em 4:3. */
function bandeira(codigo: string): { src: string; proporcao: number } | null {
  const outro: Record<string, string> = { EL: "gr", UK: "gb", XU: "gb", XS: "rs", XC: "es", XL: "es" };
  const iso = codigo === "EU27_2020" || codigo === "EU" ? "eu" : outro[codigo] ?? codigo.toLowerCase();
  if (!/^[a-z]{2}$/.test(iso) || iso === "xi") return null;
  if (PROPORCAO[iso]) return { src: `/bandeiras/${iso}.svg`, proporcao: PROPORCAO[iso] };
  return { src: enderecoBandeira(iso), proporcao: 4 / 3 };
}

async function carregarTodas(srcs: string[]): Promise<Map<string, HTMLImageElement | null>> {
  const unicos = [...new Set(srcs)];
  const imgs = await Promise.all(unicos.map(carregarImagem));
  return new Map(unicos.map((s, i) => [s, imgs[i]]));
}

/** Os símbolos dos partidos lado a lado, à altura dada; devolve a largura ocupada. */
function desenharSimbolos(ctx: Ctx, imgs: Map<string, HTMLImageElement | null>, ids: string[], x: number, yCentro: number, altura: number, medir = false): number {
  let xx = x;
  for (const id of ids) {
    const im = imgs.get(`/partidos/${id}.png`);
    const t = SIMBOLOS[id];
    if (!im || !t) continue;
    const w = Math.min((t[0] / t[1]) * altura, altura * 2.2);
    if (!medir) ctx.drawImage(im, xx, yCentro - altura / 2, w, altura);
    xx += w + 4;
  }
  return xx > x ? xx - x - 4 : 0;
}

function linhaPequena(ctx: Ctx, serie: number[], x: number, y: number, w: number, h: number, cor: string) {
  if (serie.length < 2) return;
  const lo = Math.min(...serie), hi = Math.max(...serie);
  const px = (k: number) => x + (k / (serie.length - 1)) * w;
  const py = (v: number) => (hi === lo ? y + h / 2 : y + h - 3 - ((v - lo) / (hi - lo)) * (h - 6));
  ctx.strokeStyle = cor;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  serie.forEach((v, k) => (k ? ctx.lineTo(px(k), py(v)) : ctx.moveTo(px(k), py(v))));
  ctx.stroke();
  ctx.fillStyle = c("--tinta");
  ctx.beginPath();
  ctx.arc(px(serie.length - 1), py(serie.at(-1)!), 4, 0, Math.PI * 2);
  ctx.fill();
}

const COR_JUIZO = { melhorou: "#0b7a55", piorou: "#b3261e", neutro: "#5b6b80" } as const;

// ---------------------------------------------------------------------------------------------
// Números em destaque

function pecaNumeros(itens: ItemNumero[], colunasPedidas?: number, largura = LARGURA_PAINEL, dentro = DENTRO): Peca {
  const n = itens.length;
  const colunas = Math.max(1, Math.min(n, colunasPedidas ?? (n === 4 ? 2 : n <= 3 ? n : 3)));
  const linhas = Math.ceil(n / colunas);
  const wCelula = (largura - 2 * dentro) / colunas;
  const ctx = medidor();
  // A altura de cada linha de células: a da célula mais alta
  const alturaCelula = (it: ItemNumero) => {
    letra(ctx, 650, 18);
    const rot = partir(ctx, it.rotulo, wCelula - 36, 2).length;
    letra(ctx, 400, 15);
    const det = it.detalhe ? partir(ctx, it.detalhe, wCelula - 36, 2).length : 0;
    return 8 + rot * 23 + 70 + (it.variacao ? 26 : 0) + det * 19 + (it.serie && it.serie.length > 1 ? 58 : 0) + 14;
  };
  const alturas: number[] = [];
  for (let r = 0; r < linhas; r++) alturas.push(Math.max(...itens.slice(r * colunas, r * colunas + colunas).map(alturaCelula)));
  const altura = 24 + alturas.reduce((a, b) => a + b, 0) + (linhas - 1) * 22 + 10;
  return {
    altura,
    desenhar: (ctx, p) => {
      let y = p.y + 24;
      for (let r = 0; r < linhas; r++) {
        const linha = itens.slice(r * colunas, r * colunas + colunas);
        linha.forEach((it, k) => {
          const x = p.x + dentro + k * wCelula + (k ? 18 : 0);
          const w = wCelula - (k ? 18 : 0) - 18;
          if (k) {
            ctx.strokeStyle = c("--linha");
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x - 18 + 0.5, y);
            ctx.lineTo(x - 18 + 0.5, y + alturas[r] - 10);
            ctx.stroke();
          }
          let yy = y + 8;
          letra(ctx, 650, 18);
          ctx.fillStyle = c("--tinta-2");
          for (const t of partir(ctx, it.rotulo, w, 2)) { yy += 19; ctx.fillText(t, x, yy); yy += 4; }
          // O número: o maior tamanho que cabe na célula
          let tam = 60;
          const suf = it.sufixo ? ` ${it.sufixo}` : "";
          for (; tam > 26; tam -= 2) {
            letra(ctx, 820, tam, "semi-expanded");
            const wv = ctx.measureText(it.valor).width;
            letra(ctx, 600, Math.round(tam * 0.42));
            if (wv + ctx.measureText(suf).width + 4 <= w) break;
          }
          yy += 60;
          letra(ctx, 820, tam, "semi-expanded");
          ctx.fillStyle = it.cor ?? c("--tinta");
          ctx.fillText(it.valor, x, yy);
          const wv = ctx.measureText(it.valor).width;
          if (suf) {
            letra(ctx, 600, Math.round(tam * 0.42));
            ctx.fillStyle = c("--tinta-2");
            ctx.fillText(suf, x + wv + 2, yy);
          }
          yy += 10;
          if (it.variacao) {
            yy += 20;
            letra(ctx, 650, 16);
            const seta = it.variacao.sentido === "sobe" ? "▲ " : it.variacao.sentido === "desce" ? "▼ " : "";
            ctx.fillStyle = it.variacao.juizo ? COR_JUIZO[it.variacao.juizo] : c("--azulejo");
            ctx.fillText(`${seta}${it.variacao.texto}`, x, yy);
          }
          if (it.detalhe) {
            letra(ctx, 400, 15);
            ctx.fillStyle = c("--tinta-3");
            for (const t of partir(ctx, it.detalhe, w, 2)) { yy += 19; ctx.fillText(t, x, yy); }
          }
          if (it.serie && it.serie.length > 1) linhaPequena(ctx, it.serie, x, yy + 14, Math.min(w, 320), 38, it.cor ?? c("--azulejo"));
        });
        y += alturas[r] + 22;
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Barras horizontais

async function pecaBarras(v: Extract<Visual, { tipo: "barras" }>): Promise<Peca> {
  const itens = v.itens;
  const srcs: string[] = [];
  for (const it of itens) {
    if (it.pais) { const b = bandeira(it.pais); if (b) srcs.push(b.src); }
    for (const s of it.simbolos ?? []) srcs.push(`/partidos/${s}.png`);
  }
  const imgs = await carregarTodas(srcs);
  const LINHA = itens.length > 22 ? 28 : 34;
  const cabeca = (v.coluna || v.referencia ? 40 : 14) + (v.legenda?.length ? 30 : 0);
  const pontos = v.estilo === "pontos" || (v.minimo !== undefined && v.minimo > 0);
  const altura = cabeca + itens.length * LINHA + 18 + (v.estilo === "pontos" || (v.minimo !== undefined && v.minimo > 0) ? 18 : 0);
  const vals = itens.map((i) => i.valor).concat(itens.flatMap((i) => (i.referencia !== undefined ? [i.referencia] : [])));
  const lo = v.minimo ?? Math.min(0, ...vals);
  const hi = v.maximo ?? Math.max(0, ...vals);
  return {
    altura,
    desenhar: (ctx, p) => {
      const tamNome = LINHA < 30 ? 15 : 16;
      // O espaço dos nomes: bandeira ou símbolos, depois o nome
      const largMarca = (it: ItemBarra) => {
        if (it.pais) { const b = bandeira(it.pais); return b && imgs.get(b.src) ? Math.round(16 * b.proporcao) + 10 : 0; }
        if (it.simbolos?.length) { const w = desenharSimbolos(ctx, imgs, it.simbolos, 0, 0, 20, true); return w ? w + 10 : 0; }
        return 0;
      };
      letra(ctx, 650, tamNome);
      const maiorNome = Math.max(0, ...itens.map((it) => largMarca(it) + ctx.measureText(it.nome).width + (it.detalhe ? 8 + ctx.measureText(it.detalhe).width * 0.85 : 0)));
      letra(ctx, 700, tamNome);
      const maiorValor = Math.max(0, ...itens.map((it) => ctx.measureText(it.texto).width));
      const xNome = p.x + DENTRO;
      const xBarra = Math.min(p.x + 440, xNome + maiorNome + 18);
      const xValor = p.x + p.w - DENTRO;
      const wBarra = xValor - maiorValor - 18 - xBarra;
      const escala = (val: number) => xBarra + ((val - lo) / (hi - lo || 1)) * wBarra;
      const zero = escala(Math.max(lo, Math.min(hi, 0)));
      if (v.coluna) {
        letra(ctx, 600, 14);
        ctx.fillStyle = c("--tinta-3");
        ctx.fillText(v.coluna, xBarra, p.y + 30);
      }
      if (v.legenda?.length) {
        let lx = xBarra;
        const ly = p.y + (v.coluna || v.referencia ? 58 : 28);
        for (const l of v.legenda) {
          ctx.fillStyle = l.cor;
          retanguloRedondo(ctx, lx, ly - 11, 22, 12, 3);
          ctx.fill();
          letra(ctx, 500, 14);
          ctx.fillStyle = c("--tinta-2");
          ctx.fillText(l.rotulo, lx + 30, ly);
          lx += 30 + ctx.measureText(l.rotulo).width + 24;
        }
      }
      if (pontos) {
        // O eixo cortado diz-se: o valor de cada ponta por baixo da última linha
        letra(ctx, 500, 13);
        ctx.fillStyle = c("--tinta-3");
        const yEixo = p.y + cabeca + itens.length * LINHA + 12;
        // A mesma escrita dos valores: as mesmas casas decimais e a mesma unidade
        const t0 = itens[0]?.texto ?? "";
        const casas = /,(\d+)/.exec(t0)?.[1].length ?? 0;
        const unidade = t0.replace(/^[−+-]?[\d\s\u202f\u00a0.,]+/, "");
        const fmt = (x: number) => `${numero(x, casas)}${unidade ? `\u00a0${unidade.trim()}` : ""}`;
        ctx.fillText(fmt(lo), xBarra, yEixo);
        ctx.textAlign = "right";
        ctx.fillText(fmt(hi), xBarra + wBarra, yEixo);
        ctx.textAlign = "left";
      }
      if (v.referencia) {
        letra(ctx, 500, 14);
        ctx.textAlign = "right";
        const t = v.referencia;
        const w = ctx.measureText(t).width;
        ctx.fillStyle = c("--tinta-2");
        ctx.fillText(t, xValor, p.y + 30);
        ctx.fillStyle = c("--tinta");
        ctx.fillRect(xValor - w - 12, p.y + 17, 2.5, 16);
        ctx.textAlign = "left";
      }
      let y = p.y + cabeca;
      for (const it of itens) {
        const base = y + LINHA / 2 + 5;
        let xx = xNome;
        if (it.pais) {
          const b = bandeira(it.pais);
          const im = b ? imgs.get(b.src) : null;
          if (b && im) {
            const hB = 16, wB = Math.round(hB * b.proporcao);
            ctx.save();
            retanguloRedondo(ctx, xx, base - 13, wB, hB, 2);
            ctx.clip();
            ctx.drawImage(im, xx, base - 13, wB, hB);
            ctx.restore();
            ctx.strokeStyle = "rgba(24, 32, 43, 0.15)";
            ctx.lineWidth = 1;
            retanguloRedondo(ctx, xx, base - 13, wB, hB, 2);
            ctx.stroke();
            xx += wB + 10;
          }
        } else if (it.simbolos?.length) {
          const w = desenharSimbolos(ctx, imgs, it.simbolos, xx, base - 5, 20);
          if (w) xx += w + 10;
        }
        letra(ctx, it.realce ? 800 : 650, tamNome);
        ctx.fillStyle = it.realce ? c("--azulejo") : c("--tinta");
        // O nome cabe antes das barras (cortado com reticências quando é comprido); o detalhe só se couber
        const livre = xBarra - 14 - xx;
        const nome = partir(ctx, it.nome, livre, 1)[0] ?? it.nome;
        ctx.fillText(nome, xx, base);
        if (it.detalhe) {
          const wn = ctx.measureText(nome).width;
          letra(ctx, 400, tamNome - 2);
          if (nome === it.nome && wn + 8 + ctx.measureText(it.detalhe).width <= livre) {
            ctx.fillStyle = c("--tinta-3");
            ctx.fillText(it.detalhe, xx + wn + 8, base);
          }
        }
        const hBarra = LINHA < 30 ? 12 : 14;
        if (pontos) {
          // Eixo cortado: uma pista fina e um ponto no valor
          ctx.fillStyle = c("--grelha");
          retanguloRedondo(ctx, xBarra, base - 5 - 2, wBarra, 4, 2);
          ctx.fill();
          ctx.fillStyle = it.cor ?? (it.realce ? c("--azulejo") : "#1764f2");
          ctx.beginPath();
          ctx.arc(escala(it.valor), base - 5, 7, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // A barra, do zero ao valor
          const xa = Math.min(zero, escala(it.valor));
          const wb = Math.max(2, Math.abs(escala(it.valor) - zero));
          ctx.fillStyle = it.cor ?? (it.realce ? c("--azulejo") : "#5c98f8");
          retanguloRedondo(ctx, xa, base - 5 - hBarra / 2 - 1, wb, hBarra, 3);
          ctx.fill();
        }
        if (it.referencia !== undefined) {
          ctx.fillStyle = c("--tinta");
          ctx.fillRect(escala(it.referencia) - 1.25, base - 5 - hBarra / 2 - 5, 2.5, hBarra + 8);
        }
        letra(ctx, 700, tamNome);
        ctx.fillStyle = c("--tinta");
        ctx.textAlign = "right";
        ctx.fillText(it.texto, xValor, base);
        ctx.textAlign = "left";
        y += LINHA;
      }
      if (lo < 0) {
        ctx.strokeStyle = c("--tinta-3");
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(zero + 0.5, p.y + cabeca - 4);
        ctx.lineTo(zero + 0.5, y);
        ctx.stroke();
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Hemiciclo

/** Os lugares do hemiciclo, em filas, ordenados da esquerda para a direita (como no gráfico do site). */
function lugaresHemiciclo(total: number, cx: number, cy: number, raio: number): { x: number; y: number; r: number }[] {
  // Número de filas: as que deixam os lugares com um tamanho parecido ao espaço entre filas
  let filas = Math.max(3, Math.round(Math.sqrt(total / 4.2)));
  filas = Math.min(filas, 16);
  const r0 = raio * 0.38;
  const passo = (raio - r0) / filas;
  const raios = Array.from({ length: filas }, (_, i) => r0 + passo * (i + 0.5));
  const comprimento = raios.reduce((a, r) => a + r, 0);
  const porFila = raios.map((r) => Math.round((total * r) / comprimento));
  let dif = total - porFila.reduce((a, b) => a + b, 0);
  for (let i = filas - 1; dif !== 0; i = (i - 1 + filas) % filas) { porFila[i] += Math.sign(dif); dif -= Math.sign(dif); }
  const lugares: { x: number; y: number; r: number; a: number }[] = [];
  const rLugar = Math.min(passo * 0.42, ((Math.PI * raios[0]) / Math.max(1, porFila[0])) * 0.42);
  raios.forEach((r, i) => {
    const n = porFila[i];
    for (let k = 0; k < n; k++) {
      const a = Math.PI - (n === 1 ? Math.PI / 2 : (k / (n - 1)) * Math.PI);
      lugares.push({ x: cx + r * Math.cos(a), y: cy - r * Math.sin(a), r: rLugar, a });
    }
  });
  return lugares.sort((p, q) => q.a - p.a);
}

async function pecaHemiciclo(v: Extract<Visual, { tipo: "hemiciclo" }>): Promise<Peca> {
  const imgs = await carregarTodas(v.partidos.flatMap((p) => p.simbolos.map((s) => `/partidos/${s}.png`)));
  const legenda = v.partidos.filter((p) => p.lugares > 0);
  const altura = Math.max(400, 60 + legenda.length * 34);
  return {
    altura,
    desenhar: (ctx, p) => {
      const raio = Math.min(320, altura - 90);
      const cx = p.x + DENTRO + raio + 6;
      const cy = p.y + 30 + raio;
      const lugares = lugaresHemiciclo(v.total, cx, cy, raio);
      let i = 0;
      for (const pt of v.partidos) {
        for (let k = 0; k < pt.lugares && i < lugares.length; k++, i++) {
          const l = lugares[i];
          ctx.fillStyle = pt.cor;
          ctx.beginPath();
          ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (; i < lugares.length; i++) {
        ctx.fillStyle = c("--linha");
        ctx.beginPath();
        ctx.arc(lugares[i].x, lugares[i].y, lugares[i].r, 0, Math.PI * 2);
        ctx.fill();
      }
      // O total ao centro
      letra(ctx, 820, 46, "semi-expanded");
      ctx.fillStyle = c("--tinta");
      ctx.textAlign = "center";
      ctx.fillText(String(v.total), cx, cy - 18);
      letra(ctx, 500, 15);
      ctx.fillStyle = c("--tinta-2");
      ctx.fillText(v.legenda ?? "lugares", cx, cy + 4);
      if (v.maioria) ctx.fillText(`Maioria: ${v.maioria}`, cx, cy + 24);
      ctx.textAlign = "left";
      // A legenda: símbolo, sigla, nome e lugares
      const xl = cx + raio + 56;
      const xv = p.x + p.w - DENTRO;
      let y = p.y + 40 + Math.max(0, (altura - 60 - legenda.length * 34) / 2);
      for (const pt of legenda) {
        ctx.fillStyle = pt.cor;
        retanguloRedondo(ctx, xl, y - 13, 14, 14, 3);
        ctx.fill();
        let xx = xl + 24;
        const w = desenharSimbolos(ctx, imgs, pt.simbolos, xx, y - 6, 22);
        if (w) xx += w + 10;
        letra(ctx, 750, 17);
        ctx.fillStyle = c("--tinta");
        ctx.fillText(pt.sigla, xx, y);
        const ws = ctx.measureText(pt.sigla).width;
        letra(ctx, 800, 19);
        ctx.textAlign = "right";
        ctx.fillText(String(pt.lugares), xv, y);
        ctx.textAlign = "left";
        letra(ctx, 400, 14);
        ctx.fillStyle = c("--tinta-3");
        const espaco = xv - 50 - (xx + ws + 10);
        if (pt.nome !== pt.sigla && espaco > 60) ctx.fillText(partir(ctx, pt.nome, espaco, 1)[0], xx + ws + 10, y);
        y += 34;
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Pontos num mapa de Portugal (continente, Açores e Madeira em caixas)

async function pecaPontos(v: Extract<Visual, { tipo: "pontos" }>): Promise<Peca> {
  const { MAPA_TEMPO } = await import("./mapaTempo");
  // As caixas dos Açores e da Madeira só aparecem quando há pontos nas ilhas; só com o continente, o mapa fica maior
  const partes = (["continente", "acores", "madeira"] as const).filter((n) => n === "continente" || v.pontos.some((pt) => pt.regiao === n));
  const soContinente = partes.length === 1;
  const altura = soContinente ? 660 : 600;
  const k = soContinente ? (altura - 30) / 600 : (altura - 30) / 620;
  const xdRel = soContinente ? 40 + 320 * k + 64 : 660 * k + 40;
  const lado = v.lado ? pecaNumeros(v.lado, 1, LARGURA_PAINEL - xdRel + DENTRO) : null;
  return {
    altura: Math.max(altura, lado ? lado.altura + 60 : 0),
    desenhar: (ctx, p) => {
      const x0 = soContinente ? p.x + 40 - 300 * k : p.x + 10;
      const y0 = soContinente ? p.y + 15 - 20 * k : p.y + 8;
      const proj = (parte: "continente" | "acores" | "madeira", lat: number, lon: number): [number, number] => {
        const q = MAPA_TEMPO[parte].proj;
        return [q.dx + (lon - q.lon0) * q.k * q.escala, q.dy + (q.lat1 - lat) * q.escala];
      };
      ctx.save();
      ctx.translate(x0, y0);
      ctx.scale(k, k);
      for (const nome of partes) {
        const parte = MAPA_TEMPO[nome];
        if (nome !== "continente") {
          const [bx, by, bw, bh] = parte.caixa;
          ctx.strokeStyle = c("--linha");
          ctx.lineWidth = 1.2 / k;
          retanguloRedondo(ctx, bx - 6, by - 8, bw + 12, bh + 16, 8);
          ctx.stroke();
        }
        const forma = new Path2D(parte.d);
        ctx.fillStyle = "#e3e8e5";
        ctx.fill(forma);
        ctx.strokeStyle = "#b8c0bc";
        ctx.lineWidth = 1 / k;
        ctx.stroke(forma);
      }
      // Os pontos maiores primeiro, para os pequenos ficarem por cima
      const pts = [...v.pontos].sort((a, b) => (b.r ?? 4) - (a.r ?? 4));
      for (const pt of pts) {
        const [x, y] = proj(pt.regiao, pt.lat, pt.lon);
        ctx.beginPath();
        ctx.arc(x, y, (pt.r ?? 4) / k * 0.9, 0, Math.PI * 2);
        ctx.fillStyle = pt.cor;
        ctx.fill();
        ctx.lineWidth = 0.9 / k;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
        ctx.stroke();
      }
      ctx.restore();
      // À direita: a legenda e, quando há, os números
      const xd = p.x + xdRel;
      let y = p.y + 44;
      if (v.titulo) {
        letra(ctx, 700, 18);
        ctx.fillStyle = c("--tinta");
        for (const t of partir(ctx, v.titulo, p.x + p.w - DENTRO - xd, 2)) { ctx.fillText(t, xd, y); y += 24; }
        y += 6;
      }
      for (const l of v.legenda) {
        ctx.beginPath();
        ctx.arc(xd + 8, y - 6, 7, 0, Math.PI * 2);
        ctx.fillStyle = l.cor;
        ctx.fill();
        letra(ctx, 500, 16);
        ctx.fillStyle = c("--tinta");
        ctx.fillText(partir(ctx, l.rotulo, p.x + p.w - DENTRO - xd - 24, 1)[0], xd + 24, y);
        y += 28;
      }
      if (lado) lado.desenhar(ctx, { x: xd - DENTRO, y: y + 4, w: p.x + p.w - xd + DENTRO, h: lado.altura });
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Onde fica: o mapa dos distritos ou dos concelhos com uma área a azul, e números ao lado

/** O retângulo que contém as formas (caminhos só com M, L e Z, em coordenadas absolutas). */
function caixaDasFormas(formas: { d: string }[]): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const f of formas) {
    for (const m of f.d.matchAll(/(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g)) {
      const x = Number(m[1]), y = Number(m[2]);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return [x0, y0, x1 - x0, y1 - y0];
}

/**
 * Onde fica a área: no continente, o mapa do continente; nos Açores ou na Madeira, só o arquipélago,
 * em grande (com os concelhos; numa região autónoma inteira, todos a azul).
 */
async function pecaLocalizador(v: Extract<Visual, { tipo: "localizador" }>): Promise<Peca> {
  const { geometria, concelhoInsular } = await import("./mapaTerritorio");
  const insular = v.nivel === "concelho" ? concelhoInsular(v.codigo) : /^[23]0/.test(v.codigo);
  let formas: { codigo: string; d: string }[];
  let vista: [number, number, number, number];
  let escolhida: (codigo: string) => boolean;
  if (!insular) {
    const g = await geometria(v.nivel, null, true);
    formas = g.formas;
    vista = [...g.vista] as [number, number, number, number];
    escolhida = (codigo) => codigo === v.codigo;
  } else {
    const madeira = v.nivel === "concelho" ? v.codigo.startsWith("3") : v.codigo.startsWith("30");
    const g = await geometria("concelho", null, false);
    formas = g.formas.filter((f) => concelhoInsular(f.codigo) && f.codigo.startsWith(madeira ? "3" : "4"));
    const [bx, by, bw, bh] = caixaDasFormas(formas);
    const folga = Math.max(bw, bh) * 0.04;
    vista = [bx - folga, by - folga, bw + 2 * folga, bh + 2 * folga];
    escolhida = v.nivel === "concelho" ? (codigo) => codigo === v.codigo : () => true;
  }
  const [vx, vy, vw, vh] = vista;
  // O mapa cabe num retângulo de 440 × 500; os números ficam no resto do painel, em duas colunas
  const k = Math.min(440 / vw, 500 / vh);
  const wMapa = vw * k, hMapa = vh * k;
  const xNumeros = 28 + wMapa + 36;
  const n = pecaNumeros(v.itens, 2, LARGURA_PAINEL - xNumeros, 0);
  const altura = Math.max(hMapa + 48, n.altura + 20);
  return {
    altura,
    desenhar: (ctx, p) => {
      const x0 = p.x + 28, y0 = p.y + (altura - hMapa) / 2;
      ctx.save();
      ctx.translate(x0, y0);
      ctx.scale(k, k);
      ctx.translate(-vx, -vy);
      // Contorno exterior primeiro, para as ilhas pequenas se verem
      for (const f of formas) {
        ctx.strokeStyle = "#97a39c";
        ctx.lineWidth = 1.6 / k;
        ctx.lineJoin = "round";
        ctx.stroke(new Path2D(f.d));
      }
      for (const f of formas) {
        const forma = new Path2D(f.d);
        ctx.fillStyle = escolhida(f.codigo) ? c("--azulejo") : "#d6ddd9";
        ctx.fill(forma, "evenodd");
        ctx.strokeStyle = c("--superficie");
        ctx.lineWidth = (v.nivel === "concelho" || insular ? 0.6 : 1) / k;
        ctx.stroke(forma);
      }
      // A área escolhida por cima, com contorno escuro
      ctx.strokeStyle = c("--marca");
      ctx.lineWidth = 1.6 / k;
      ctx.lineJoin = "round";
      for (const f of formas) if (escolhida(f.codigo) && !(insular && v.nivel !== "concelho")) ctx.stroke(new Path2D(f.d));
      ctx.restore();
      n.desenhar(ctx, { x: p.x + xNumeros, y: p.y + (altura - n.altura) / 2, w: LARGURA_PAINEL - xNumeros - 24, h: n.altura });
    },
  };
}

// ---------------------------------------------------------------------------------------------
// O último valor de um indicador (a caixa ao lado do título, na página do indicador)

function pecaUltimo(v: Extract<Visual, { tipo: "ultimo" }>): Peca {
  const X_COMP = 560;
  const ALT_COMP = 92;
  const topoEsq = 40 + (v.face ? 30 : 0) + 124 + (v.nota ? 30 : 0);
  const topoDir = 10 + v.comparacoes.length * ALT_COMP;
  const temLinha = v.serie.length > 2;
  const altura = Math.max(topoEsq, topoDir) + (temLinha ? 34 + 170 + 34 : 10) + 12;
  return {
    altura,
    desenhar: (ctx, p) => {
      const x = p.x + DENTRO;
      let y = p.y + 40;
      // O período: "Último valor  Novembro de 2026", e a comparação da taxa por baixo
      letra(ctx, 500, 18);
      ctx.fillStyle = c("--tinta-3");
      ctx.fillText(v.rotulo, x, y);
      const wr = ctx.measureText(v.rotulo).width;
      letra(ctx, 750, 20);
      ctx.fillStyle = c("--tinta");
      ctx.fillText(v.periodo, x + wr + 12, y);
      if (v.provisorio) {
        const wp = ctx.measureText(v.periodo).width;
        letra(ctx, 600, 14);
        ctx.fillStyle = c("--tinta-3");
        ctx.fillText("provisório", x + wr + 12 + wp + 12, y);
      }
      if (v.face) {
        y += 30;
        letra(ctx, 400, 18);
        ctx.fillStyle = c("--tinta-3");
        ctx.fillText(v.face, x, y);
      }
      // O número grande: o maior tamanho que cabe na coluna da esquerda
      const wMax = X_COMP - DENTRO - 40;
      const suf = v.sufixo ? ` ${v.sufixo}` : "";
      let tam = 124;
      for (; tam > 48; tam -= 4) {
        letra(ctx, 820, tam, "semi-expanded");
        const wv = ctx.measureText(v.valor).width;
        letra(ctx, 600, Math.round(tam * 0.32));
        if (wv + ctx.measureText(suf).width + 6 <= wMax) break;
      }
      y += 112;
      letra(ctx, 820, tam, "semi-expanded");
      ctx.fillStyle = c("--tinta");
      ctx.fillText(v.valor, x, y);
      if (suf) {
        const wv = ctx.measureText(v.valor).width;
        letra(ctx, 600, Math.round(tam * 0.32));
        ctx.fillStyle = c("--tinta-2");
        ctx.fillText(suf, x + wv + 6, y);
      }
      if (v.nota) {
        letra(ctx, 400, 15);
        ctx.fillStyle = c("--tinta-3");
        ctx.fillText(partir(ctx, v.nota, wMax, 1)[0] ?? "", x, y + 30);
      }
      // As comparações, à direita: o período, o valor e a diferença com a seta e a palavra
      const xc = p.x + X_COMP, xd = p.x + p.w - DENTRO;
      let yc = p.y + 10;
      v.comparacoes.forEach((cmp, i) => {
        if (i) {
          ctx.strokeStyle = c("--linha");
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(xc, yc + 0.5);
          ctx.lineTo(xd, yc + 0.5);
          ctx.stroke();
        }
        letra(ctx, 700, 20);
        ctx.fillStyle = c("--tinta");
        ctx.fillText(cmp.rotulo, xc, yc + 32);
        letra(ctx, 400, 17);
        ctx.fillStyle = c("--tinta-2");
        ctx.fillText(cmp.periodo, xc, yc + 58);
        letra(ctx, 500, 18);
        ctx.fillText(cmp.valor, xc, yc + 82);
        // À direita: a palavra numa pastilha com contorno e, antes dela, a seta e a diferença
        const cor = COR_JUIZO[cmp.tom];
        let xr = xd;
        if (cmp.juizo) {
          letra(ctx, 600, 16);
          const wj = ctx.measureText(cmp.juizo).width + 26;
          ctx.strokeStyle = cor;
          ctx.lineWidth = 1.5;
          retanguloRedondo(ctx, xr - wj, yc + 38, wj, 30, 15);
          ctx.stroke();
          ctx.fillStyle = cor;
          ctx.fillText(cmp.juizo, xr - wj + 13, yc + 58);
          xr -= wj + 14;
        }
        if (cmp.variacao) {
          letra(ctx, 750, 22);
          ctx.fillStyle = c("--tinta");
          ctx.textAlign = "right";
          ctx.fillText(cmp.variacao, xr, yc + 60);
          const wv = ctx.measureText(cmp.variacao).width;
          ctx.fillStyle = cor;
          letra(ctx, 700, 24);
          ctx.fillText(cmp.sentido === "sobe" ? "↑" : cmp.sentido === "desce" ? "↓" : "→", xr - wv - 8, yc + 61);
          ctx.textAlign = "left";
        }
        yc += ALT_COMP;
      });
      // A linha dos últimos períodos, com a área por baixo, a toda a largura
      if (temLinha) {
        const yTopo = p.y + Math.max(topoEsq, topoDir) + 34;
        ctx.strokeStyle = c("--linha");
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, yTopo - 18 + 0.5);
        ctx.lineTo(xd, yTopo - 18 + 0.5);
        ctx.stroke();
        const H = 150;
        const lo = Math.min(...v.serie), hi = Math.max(...v.serie);
        const d0 = lo === hi ? lo - 1 : lo - (hi - lo) * 0.06, d1 = lo === hi ? hi + 1 : hi + (hi - lo) * 0.06;
        const px = (i: number) => x + 4 + (i / (v.serie.length - 1)) * (xd - x - 14);
        const py = (val: number) => yTopo + H - ((val - d0) / (d1 - d0)) * H;
        ctx.beginPath();
        v.serie.forEach((val, i) => (i ? ctx.lineTo(px(i), py(val)) : ctx.moveTo(px(i), py(val))));
        ctx.lineTo(px(v.serie.length - 1), yTopo + H);
        ctx.lineTo(px(0), yTopo + H);
        ctx.closePath();
        ctx.fillStyle = "rgba(36, 67, 181, 0.10)";
        ctx.fill();
        ctx.beginPath();
        v.serie.forEach((val, i) => (i ? ctx.lineTo(px(i), py(val)) : ctx.moveTo(px(i), py(val))));
        ctx.strokeStyle = c("--azulejo");
        ctx.lineWidth = 3;
        ctx.lineJoin = "round";
        ctx.stroke();
        const ux = px(v.serie.length - 1), uy = py(v.serie[v.serie.length - 1]);
        ctx.beginPath();
        ctx.arc(ux, uy, 8, 0, Math.PI * 2);
        ctx.fillStyle = c("--azulejo");
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = c("--superficie");
        ctx.stroke();
        letra(ctx, 400, 17);
        ctx.fillStyle = c("--tinta-2");
        ctx.fillText(v.inicio, x, yTopo + H + 30);
        ctx.textAlign = "right";
        ctx.fillText(v.fim, xd, yTopo + H + 30);
        ctx.textAlign = "left";
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Lista de textos (atos do Diário da República, feriados, sessões…)

function pecaLista(v: Extract<Visual, { tipo: "lista" }>): Peca {
  const colunas = v.colunas ?? 1;
  const wCol = (LARGURA_PAINEL - 2 * DENTRO - (colunas - 1) * 32) / colunas;
  const ctx = medidor();
  const medidas = v.itens.map((it) => {
    let wEt = 0;
    if (it.etiqueta) { letra(ctx, 700, 13); wEt = ctx.measureText(it.etiqueta).width + 18; }
    letra(ctx, 700, 18);
    const tit = partir(ctx, it.titulo, wCol - (wEt ? wEt + 10 : 0), 2);
    letra(ctx, 400, 15);
    const txt = it.texto ? partir(ctx, it.texto, wCol, 2) : [];
    return { tit, txt, wEt, h: 14 + tit.length * 24 + txt.length * 20 + 14 };
  });
  const porColuna = Math.ceil(v.itens.length / colunas);
  const alturasCol = Array.from({ length: colunas }, (_, k) => medidas.slice(k * porColuna, k * porColuna + porColuna).reduce((a, m) => a + m.h, 0));
  const altura = 16 + Math.max(...alturasCol) + 12;
  return {
    altura,
    desenhar: (ctx, p) => {
      const yCol = Array.from({ length: colunas }, () => p.y + 16);
      v.itens.forEach((it, i) => {
        const col = Math.floor(i / porColuna);
        const m = medidas[i];
        const x = p.x + DENTRO + col * (wCol + 32);
        let y = yCol[col];
        if (i % porColuna) {
          ctx.strokeStyle = c("--grelha");
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y + 0.5);
          ctx.lineTo(x + wCol, y + 0.5);
          ctx.stroke();
        }
        y += 14;
        let xt = x;
        if (it.etiqueta) {
          const cor = it.cor ?? c("--azulejo");
          ctx.fillStyle = cor;
          retanguloRedondo(ctx, x, y + 3, m.wEt, 22, 11);
          ctx.fill();
          letra(ctx, 700, 13);
          ctx.fillStyle = tintaSobre(cor);
          ctx.fillText(it.etiqueta, x + 9, y + 18.5);
          xt = x + m.wEt + 10;
        }
        letra(ctx, 700, 18);
        ctx.fillStyle = c("--tinta");
        m.tit.forEach((t, k) => ctx.fillText(t, k === 0 ? xt : x, y + 20 + k * 24));
        y += m.tit.length * 24;
        letra(ctx, 400, 15);
        ctx.fillStyle = c("--tinta-2");
        m.txt.forEach((t, k) => ctx.fillText(t, x, y + 18 + k * 20));
        y += m.txt.length * 20 + 14;
        yCol[col] = y;
      });
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Resultado de um simulador: o número principal, a repartição numa barra e as escolhas

function pecaResultado(v: Extract<Visual, { tipo: "resultado" }>): Peca {
  const partes = (v.partes ?? []).filter((x) => x.valor > 0);
  const linhasTabela = Math.ceil(v.linhas.length / 2);
  const medir = medidor();
  letra(medir, 650, 19);
  const rotulo = v.destaque ? partir(medir, v.destaque.rotulo, LARGURA_PAINEL - 2 * DENTRO, 2) : [];
  const alturaDestaque = v.destaque ? 30 + rotulo.length * 24 + 80 : 0;
  const alturaTitulo = v.titulo ? 40 : 0;
  const altura = (v.destaque ? 0 : 14) + alturaDestaque + alturaTitulo + (partes.length ? 96 + Math.ceil(partes.length / 3) * 26 : 0) + (v.linhas.length ? 28 + linhasTabela * 36 : 0) + 10;
  return {
    altura,
    desenhar: (ctx, p) => {
      const x = p.x + DENTRO;
      const w = p.w - 2 * DENTRO;
      let y = p.y + (v.destaque ? 30 : 14);
      if (v.destaque) {
        letra(ctx, 650, 19);
        ctx.fillStyle = c("--tinta-2");
        rotulo.forEach((t, i) => ctx.fillText(t, x, y + 18 + i * 24));
        y += (rotulo.length - 1) * 24;
        // O número grande: o maior tamanho que cabe na largura
        const suf = v.destaque.sufixo ? ` ${v.destaque.sufixo}` : "";
        let tam = 72;
        for (; tam > 36; tam -= 4) {
          letra(ctx, 820, tam, "semi-expanded");
          const wv = ctx.measureText(v.destaque.valor).width;
          letra(ctx, 600, Math.round(tam * 0.39));
          if (wv + ctx.measureText(suf).width <= w) break;
        }
        letra(ctx, 820, tam, "semi-expanded");
        ctx.fillStyle = c("--tinta");
        ctx.fillText(v.destaque.valor, x, y + 92);
        if (suf) {
          const wv = ctx.measureText(v.destaque.valor).width;
          letra(ctx, 600, Math.round(tam * 0.39));
          ctx.fillStyle = c("--tinta-2");
          ctx.fillText(suf, x + wv, y + 92);
        }
        y += 104;
      }
      if (v.titulo) {
        y += 22;
        letra(ctx, 650, 15);
        ctx.fillStyle = c("--tinta-3");
        ctx.fillText(v.titulo, x, y);
        y += 4;
      }
      if (partes.length) {
        y += 18;
        const total = partes.reduce((a, b) => a + b.valor, 0);
        let xx = x;
        partes.forEach((pt) => {
          const wp = (pt.valor / total) * w;
          ctx.fillStyle = pt.cor;
          retanguloRedondo(ctx, xx, y, Math.max(2, wp - 3), 34, 6);
          ctx.fill();
          xx += wp;
        });
        y += 56;
        const wLeg = w / 3;
        partes.forEach((pt, i) => {
          const lx = x + (i % 3) * wLeg;
          const ly = y + Math.floor(i / 3) * 26;
          ctx.fillStyle = pt.cor;
          retanguloRedondo(ctx, lx, ly - 12, 14, 14, 3);
          ctx.fill();
          letra(ctx, 500, 16);
          ctx.fillStyle = c("--tinta");
          const rot = `${pt.rotulo}: `;
          ctx.fillText(rot, lx + 22, ly);
          letra(ctx, 750, 16);
          ctx.fillText(pt.texto, lx + 22 + ctx.measureText(rot).width + 2, ly);
        });
        y += Math.ceil(partes.length / 3) * 26 + 14;
      }
      if (v.linhas.length) {
        y += 12;
        const wCol = (w - 40) / 2;
        v.linhas.forEach((l, i) => {
          const cx = x + (i % 2) * (wCol + 40);
          const cy = y + Math.floor(i / 2) * 36;
          ctx.strokeStyle = c("--grelha");
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx, cy + 0.5);
          ctx.lineTo(cx + wCol, cy + 0.5);
          ctx.stroke();
          // O valor primeiro (é o que importa); o nome fica com o resto da largura
          letra(ctx, 700, 16);
          const valor = partir(ctx, l.valor, wCol * 0.5, 1)[0] ?? "";
          const wv = ctx.measureText(valor).width;
          ctx.fillStyle = c("--tinta");
          ctx.textAlign = "right";
          ctx.fillText(valor, cx + wCol, cy + 24);
          ctx.textAlign = "left";
          letra(ctx, 400, 16);
          ctx.fillStyle = c("--tinta-2");
          ctx.fillText(partir(ctx, l.rotulo, wCol - wv - 16, 1)[0] ?? "", cx, cy + 24);
        });
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Simuladores: o resultado em grande, as partes de um todo, o ano em dias, uma escala e os dados escolhidos

const INTERIOR = LARGURA_PAINEL - 2 * DENTRO;

interface Palavra { t: string; forte: boolean; junto?: boolean }
/** "São **119 dias** de 365" → palavras, com as que estão entre asteriscos a negro (e a pontuação colada à palavra anterior). */
function palavrasRicas(texto: string): Palavra[] {
  const res: Palavra[] = [];
  let antes = "";
  texto.split("**").forEach((bocado, i) => {
    // Colada à anterior só quando nada as separa (ex.: "**30 de abril**," → a vírgula fica junto)
    const colada = !!antes && !/\s$/.test(antes) && !/^\s/.test(bocado);
    bocado.split(/\s+/).forEach((t, k) => {
      if (!t) return;
      res.push({ t, forte: i % 2 === 1, junto: k === 0 && res.length > 0 && colada });
    });
    if (bocado) antes = bocado;
  });
  return res;
}
const larguraPalavra = (ctx: Ctx, w: Palavra, tam: number) => { letra(ctx, w.forte ? 760 : 450, tam); return ctx.measureText(w.t).width; };
function partirRico(ctx: Ctx, texto: string, tam: number, max: number, maxLinhas: number): Palavra[][] {
  const linhas: Palavra[][] = [];
  let atual: Palavra[] = [];
  let w = 0;
  letra(ctx, 450, tam);
  const espaco = ctx.measureText(" ").width;
  for (const p of palavrasRicas(texto)) {
    const wp = larguraPalavra(ctx, p, tam);
    if (atual.length && !p.junto && w + espaco + wp > max) { linhas.push(atual); atual = []; w = 0; }
    w += (atual.length && !p.junto ? espaco : 0) + wp;
    atual.push(p);
  }
  if (atual.length) linhas.push(atual);
  return linhas.slice(0, maxLinhas);
}
function desenharRico(ctx: Ctx, linha: Palavra[], x: number, y: number, tam: number) {
  letra(ctx, 450, tam);
  const espaco = ctx.measureText(" ").width;
  let xx = x;
  linha.forEach((p, i) => {
    if (i && !p.junto) xx += espaco;
    letra(ctx, p.forte ? 760 : 450, tam);
    ctx.fillStyle = p.forte ? c("--tinta") : c("--tinta-2");
    ctx.fillText(p.t, xx, y);
    xx += ctx.measureText(p.t).width;
  });
}

function pecaManchete(v: Extract<Visual, { tipo: "manchete" }>): Peca {
  const ctx = medidor();
  const lado = v.lado ?? [];
  const wEsq = lado.length ? Math.round(INTERIOR * 0.63) : INTERIOR;
  const GAP = 48;
  const wLado = INTERIOR - wEsq - GAP;
  letra(ctx, 650, 21);
  const rotulo = partir(ctx, v.rotulo, wEsq, 2);
  const suf = v.sufixo ? ` ${v.sufixo}` : "";
  let tam = 132;
  for (; tam > 44; tam -= 4) {
    letra(ctx, 820, tam, "semi-expanded");
    const wv = ctx.measureText(v.valor).width;
    letra(ctx, 680, Math.round(tam * 0.36));
    if (wv + ctx.measureText(suf).width + 8 <= wEsq) break;
  }
  const frase = v.frase ? partirRico(ctx, v.frase, 19, wEsq, 4) : [];
  const altNumero = Math.round(tam * 0.9);
  const altEsq = 30 + rotulo.length * 27 + 10 + altNumero + (frase.length ? 22 + frase.length * 28 : 0) + 22;
  letra(ctx, 600, 15);
  const rotLado = lado.map((n) => partir(ctx, n.rotulo, wLado, 2));
  const altLado = lado.length ? 30 + rotLado.reduce((a, r) => a + r.length * 20 + 50 + 22, 0) : 0;
  return {
    altura: Math.max(altEsq, altLado),
    desenhar: (ctx, p) => {
      const x = p.x + DENTRO;
      let y = p.y + 30;
      letra(ctx, 650, 21);
      ctx.fillStyle = c("--tinta-2");
      rotulo.forEach((t) => { y += 21; ctx.fillText(t, x, y); y += 6; });
      y += 10 + altNumero;
      letra(ctx, 820, tam, "semi-expanded");
      ctx.fillStyle = v.cor ?? c("--tinta");
      ctx.fillText(v.valor, x, y);
      const wv = ctx.measureText(v.valor).width;
      if (suf) {
        letra(ctx, 680, Math.round(tam * 0.36));
        ctx.fillStyle = c("--tinta-2");
        ctx.fillText(suf, x + wv + 4, y);
      }
      if (frase.length) {
        y += 22;
        frase.forEach((l) => { y += 24; desenharRico(ctx, l, x, y, 19); y += 4; });
      }
      if (lado.length) {
        const xl = x + wEsq + GAP;
        ctx.strokeStyle = c("--linha");
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(xl - GAP / 2 + 0.5, p.y + 30);
        ctx.lineTo(xl - GAP / 2 + 0.5, p.y + p.h - 22);
        ctx.stroke();
        let yl = p.y + 30;
        lado.forEach((n, i) => {
          letra(ctx, 600, 15);
          ctx.fillStyle = c("--tinta-3");
          rotLado[i].forEach((t) => { yl += 16; ctx.fillText(t, xl, yl); yl += 4; });
          yl += 42;
          letra(ctx, 800, 36, "semi-expanded");
          ctx.fillStyle = c("--tinta");
          ctx.fillText(n.valor, xl, yl);
          if (n.sufixo) {
            const w = ctx.measureText(n.valor).width;
            letra(ctx, 650, 17);
            ctx.fillStyle = c("--tinta-2");
            ctx.fillText(` ${n.sufixo}`, xl + w + 2, yl);
          }
          yl += 30;
        });
      }
    },
  };
}

/** A legenda de partes coloridas, em colunas: o quadrado, o nome e, por baixo, o valor. */
function legendaPartes(itens: { rotulo: string; texto: string; cor: string | null; detalhe?: string; contorno?: boolean }[], colunas: number) {
  const ALT = 66;
  const linhas = Math.ceil(itens.length / colunas);
  return {
    altura: linhas * ALT,
    desenhar: (ctx: Ctx, x0: number, y0: number) => {
      const wCel = INTERIOR / colunas;
      itens.forEach((it, i) => {
        const x = x0 + (i % colunas) * wCel;
        const y = y0 + Math.floor(i / colunas) * ALT;
        if (it.cor) {
          ctx.fillStyle = it.cor;
          retanguloRedondo(ctx, x, y + 4, 18, 18, 4);
          ctx.fill();
        }
        if (it.contorno) {
          ctx.strokeStyle = c("--tinta");
          ctx.lineWidth = 2.5;
          retanguloRedondo(ctx, x + 1.25, y + 5.25, 15.5, 15.5, 4);
          ctx.stroke();
        }
        letra(ctx, 500, 16);
        ctx.fillStyle = c("--tinta-2");
        ctx.fillText(partir(ctx, it.rotulo, wCel - 44, 1)[0] ?? "", x + 28, y + 19);
        letra(ctx, 760, 21);
        ctx.fillStyle = c("--tinta");
        const t = partir(ctx, it.texto, wCel - 44, 1)[0] ?? "";
        ctx.fillText(t, x + 28, y + 47);
        if (it.detalhe) {
          const wt = ctx.measureText(t).width;
          letra(ctx, 500, 15);
          ctx.fillStyle = c("--tinta-3");
          ctx.fillText(partir(ctx, it.detalhe, wCel - 56 - wt, 1)[0] ?? "", x + 28 + wt + 8, y + 47);
        }
      });
    },
  };
}

function pecaFatias(v: Extract<Visual, { tipo: "fatias" }>): Peca {
  const partes = v.partes.filter((x) => x.valor > 0);
  const colunas = v.colunas ?? (partes.length <= 3 ? Math.max(1, partes.length) : partes.length === 4 ? 2 : 3);
  const leg = legendaPartes(partes.map((x) => ({ rotulo: x.rotulo, texto: x.texto, cor: x.cor, detalhe: x.detalhe })), colunas);
  const BARRA = 60;
  const GRUPOS = v.grupos?.length ? 40 : 0;
  const altura = 28 + (v.titulo ? 32 : 0) + GRUPOS + BARRA + 28 + leg.altura + 4;
  return {
    altura,
    desenhar: (ctx, p) => {
      const x = p.x + DENTRO;
      let y = p.y + 28;
      if (v.titulo) {
        letra(ctx, 650, 17);
        ctx.fillStyle = c("--tinta-2");
        ctx.fillText(partir(ctx, v.titulo, INTERIOR, 1)[0] ?? "", x, y + 14);
        y += 32;
      }
      const total = partes.reduce((a, b) => a + b.valor, 0) || 1;
      if (GRUPOS) {
        // Os grupos por cima da barra (como na página): o nome e uma linha da cor do grupo, sobre as suas partes
        const gs = (v.grupos ?? []).map((g) => {
          let ini = -1;
          let fim = -1;
          let acc = 0;
          partes.forEach((pt) => {
            const a = x + (acc / total) * INTERIOR;
            acc += pt.valor;
            const b = x + (acc / total) * INTERIOR;
            if (pt.grupo === g.nome) { if (ini < 0) ini = a; fim = b; }
          });
          return { ...g, ini, fim };
        }).filter((g) => g.ini >= 0);
        gs.forEach((g, i) => {
          const ultimo = i === gs.length - 1 && gs.length > 1;
          ctx.fillStyle = g.cor;
          ctx.fillRect(g.ini + (i ? 3 : 0), y + GRUPOS - 12, g.fim - g.ini - (i ? 3 : 0), 4);
          letra(ctx, 700, 16);
          ctx.fillStyle = c("--tinta");
          ctx.textAlign = ultimo ? "right" : "left";
          ctx.fillText(g.nome, ultimo ? g.fim : g.ini + (i ? 3 : 0), y + GRUPOS - 20);
          ctx.textAlign = "left";
        });
        y += GRUPOS;
      }
      ctx.save();
      retanguloRedondo(ctx, x, y, INTERIOR, BARRA, 12);
      ctx.clip();
      let xx = x;
      partes.forEach((pt, i) => {
        const w = (pt.valor / total) * INTERIOR;
        ctx.fillStyle = pt.cor;
        ctx.fillRect(xx, y, w + 1, BARRA);
        if (i) {
          ctx.fillStyle = c("--superficie");
          ctx.fillRect(xx - 1.5, y, 3, BARRA);
        }
        letra(ctx, 720, 18);
        const dentro = pt.dentro ?? pt.texto;
        const tw = ctx.measureText(dentro).width;
        if (w >= tw + 22) {
          ctx.fillStyle = tintaSobre(pt.cor);
          ctx.textAlign = "center";
          ctx.fillText(dentro, xx + w / 2, y + BARRA / 2 + 6);
          ctx.textAlign = "left";
        }
        xx += w;
      });
      ctx.restore();
      leg.desenhar(ctx, x, y + BARRA + 28);
    },
  };
}

const DIAS_MESES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const NOMES_MESES = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];

function pecaCalendario(v: Extract<Visual, { tipo: "calendario" }>): Peca {
  const ROT = 58;
  const passo = (INTERIOR - ROT) / 31;
  const lado = passo - 5;
  const passoY = lado + 6;
  const itens: { rotulo: string; texto: string; detalhe?: string; cor: string | null; contorno?: boolean }[] = v.partes.map((x) => ({ rotulo: x.rotulo, texto: x.texto, detalhe: x.detalhe, cor: x.cor }));
  if (v.livre) itens.push({ rotulo: "Primeiro dia para mim", texto: v.livre.texto, cor: c("--grelha"), contorno: true });
  const leg = legendaPartes(itens, 4);
  const altura = 30 + 12 * passoY + 30 + leg.altura + 4;
  return {
    altura,
    desenhar: (ctx, p) => {
      const x0 = p.x + DENTRO;
      const y0 = p.y + 30;
      const parteDe = (i: number) => {
        const meio = Math.min(i + 0.5, v.dias - 1e-6);
        return v.partes.find((q) => meio >= q.inicio && meio < q.fim) ?? v.partes[v.partes.length - 1];
      };
      let i = 0;
      DIAS_MESES.forEach((n, m) => {
        const y = y0 + m * passoY;
        letra(ctx, 600, 15);
        ctx.fillStyle = c("--tinta-3");
        ctx.fillText(NOMES_MESES[m], x0, y + lado * 0.5 + 5);
        for (let d = 0; d < n; d++, i++) {
          const x = x0 + ROT + d * passo;
          ctx.fillStyle = c("--grelha");
          retanguloRedondo(ctx, x, y, lado, lado, 4);
          ctx.fill();
          if (i < v.dias && v.partes.length) {
            const parte = Math.min(1, v.dias - i);
            ctx.save();
            retanguloRedondo(ctx, x, y, lado, lado, 4);
            ctx.clip();
            ctx.fillStyle = parteDe(i).cor;
            ctx.fillRect(x, y, lado * parte, lado);
            ctx.restore();
          }
          if (v.livre && i === v.livre.indice) {
            ctx.strokeStyle = c("--tinta");
            ctx.lineWidth = 2.5;
            retanguloRedondo(ctx, x + 1.25, y + 1.25, lado - 2.5, lado - 2.5, 4);
            ctx.stroke();
          }
        }
      });
      leg.desenhar(ctx, x0, y0 + 12 * passoY + 24);
    },
  };
}

function pecaEscala(v: Extract<Visual, { tipo: "escala" }>): Peca {
  const n = v.degraus.length;
  const GAP = 6;
  const w = (INTERIOR - GAP * (n - 1)) / n;
  const ALT = 70;
  const ctx = medidor();
  // Com muitos degraus, o texto de baixo fica mais pequeno para caber numa linha
  const tamDet = n >= 10 ? 12 : 13;
  letra(ctx, 500, tamDet);
  const detalhes = v.degraus.map((d) => (d.detalhe ? partir(ctx, d.detalhe, w + GAP - 2, 2) : []));
  const maxDet = Math.max(0, ...detalhes.map((d) => d.length));
  const altura = 26 + (v.titulo ? 32 : 0) + (v.nota ? 40 : 0) + ALT + (maxDet ? 14 + maxDet * 17 : 0) + 18;
  return {
    altura,
    desenhar: (ctx, p) => {
      const x0 = p.x + DENTRO;
      let y = p.y + 26;
      if (v.titulo) {
        letra(ctx, 650, 17);
        ctx.fillStyle = c("--tinta-2");
        ctx.fillText(v.titulo, x0, y + 14);
        y += 32;
      }
      const xAtivo = x0 + v.ativo * (w + GAP) + w / 2;
      if (v.nota) {
        letra(ctx, 720, 17);
        const tw = ctx.measureText(v.nota).width;
        const xt = Math.max(x0, Math.min(x0 + INTERIOR - tw, xAtivo - tw / 2));
        ctx.fillStyle = c("--azulejo");
        ctx.fillText(v.nota, xt, y + 16);
        ctx.beginPath();
        ctx.moveTo(xAtivo - 8, y + 26);
        ctx.lineTo(xAtivo + 8, y + 26);
        ctx.lineTo(xAtivo, y + 35);
        ctx.closePath();
        ctx.fill();
        y += 40;
      }
      v.degraus.forEach((d, i) => {
        const x = x0 + i * (w + GAP);
        const ativo = i === v.ativo;
        ctx.fillStyle = ativo ? c("--azulejo") : c("--grelha");
        retanguloRedondo(ctx, x, y, w, ALT, 10);
        ctx.fill();
        letra(ctx, ativo ? 800 : 650, 19);
        ctx.fillStyle = ativo ? "#ffffff" : c("--tinta-2");
        ctx.textAlign = "center";
        ctx.fillText(partir(ctx, d.rotulo, w - 8, 1)[0] ?? "", x + w / 2, y + ALT / 2 + 7);
        letra(ctx, ativo ? 650 : 500, tamDet);
        ctx.fillStyle = ativo ? c("--tinta") : c("--tinta-3");
        detalhes[i].forEach((t, k) => ctx.fillText(t, x + w / 2, y + ALT + 24 + k * 17));
        ctx.textAlign = "left";
      });
    },
  };
}

function pecaEtiquetas(v: Extract<Visual, { tipo: "etiquetas" }>): Peca {
  const ctx = medidor();
  const ALT = 38;
  const GAP = 10;
  const PAD = 14;
  // As etiquetas, linha a linha (no máximo quatro linhas)
  const medidas = v.itens.map((it) => {
    letra(ctx, 500, 15);
    const wr = ctx.measureText(it.rotulo).width;
    letra(ctx, 720, 15);
    const wv = ctx.measureText(it.valor).width;
    return Math.min(INTERIOR, PAD * 2 + wr + 8 + wv);
  });
  const pos: { x: number; linha: number }[] = [];
  let x = 0;
  let linha = 0;
  medidas.forEach((w) => {
    if (x && x + w > INTERIOR) { x = 0; linha++; }
    pos.push({ x, linha });
    x += w + GAP;
  });
  const usadas = pos.filter((q) => q.linha < 4).length;
  const nLinhas = Math.min(4, linha + 1);
  const altura = 26 + 30 + nLinhas * (ALT + GAP) + 10;
  return {
    altura,
    desenhar: (ctx, p) => {
      const x0 = p.x + DENTRO;
      const y0 = p.y + 26;
      letra(ctx, 650, 16);
      ctx.fillStyle = c("--tinta-3");
      ctx.fillText(v.titulo, x0, y0 + 14);
      v.itens.slice(0, usadas).forEach((it, i) => {
        const x = x0 + pos[i].x;
        const y = y0 + 30 + pos[i].linha * (ALT + GAP);
        ctx.fillStyle = c("--pedra");
        retanguloRedondo(ctx, x, y, medidas[i], ALT, ALT / 2);
        ctx.fill();
        ctx.strokeStyle = c("--linha");
        ctx.lineWidth = 1;
        ctx.stroke();
        letra(ctx, 500, 15);
        ctx.fillStyle = c("--tinta-2");
        ctx.fillText(it.rotulo, x + PAD, y + ALT / 2 + 5);
        const wr = ctx.measureText(it.rotulo).width;
        letra(ctx, 720, 15);
        ctx.fillStyle = c("--tinta");
        ctx.fillText(it.valor, x + PAD + wr + 8, y + ALT / 2 + 5);
      });
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Faixas no tempo (presidentes, governos, legislaturas)

function pecaFaixas(v: Extract<Visual, { tipo: "faixas" }>): Peca {
  const ALT = 46;
  const altura = 24 + v.linhas.length * (ALT + 14) + 40;
  return {
    altura,
    desenhar: (ctx, p) => {
      letra(ctx, 650, 16);
      const wRot = Math.max(...v.linhas.map((l) => ctx.measureText(l.rotulo).width)) + 20;
      const xa = p.x + DENTRO + wRot;
      const xb = p.x + p.w - DENTRO;
      const x = scaleLinear().domain([v.inicio, v.fim]).range([xa, xb]);
      let y = p.y + 24;
      for (const l of v.linhas) {
        letra(ctx, 650, 16);
        ctx.fillStyle = c("--tinta-2");
        ctx.fillText(l.rotulo, p.x + DENTRO, y + ALT / 2 + 6);
        for (const s of l.segmentos) {
          const x0 = x(Math.max(v.inicio, s.de)), x1 = x(Math.min(v.fim, s.ate));
          if (x1 <= x0) continue;
          ctx.fillStyle = s.cor;
          retanguloRedondo(ctx, x0 + 0.75, y, Math.max(1.5, x1 - x0 - 1.5), ALT, 4);
          ctx.fill();
          if (s.texto) {
            letra(ctx, 700, 13);
            const wt = ctx.measureText(s.texto).width;
            if (wt + 10 < x1 - x0) {
              ctx.fillStyle = tintaSobre(s.cor);
              ctx.fillText(s.texto, x0 + 6, y + ALT / 2 + 5);
            }
          }
        }
        y += ALT + 14;
      }
      // Anos
      letra(ctx, 500, 14);
      ctx.fillStyle = c("--tinta-3");
      ctx.textAlign = "center";
      const marcas = v.marcas ?? x.ticks(10).map(Number);
      for (const m of marcas) {
        ctx.fillText(String(Math.round(m)), x(m), y + 16);
        ctx.fillRect(x(m) - 0.5, y - 6, 1, 6);
      }
      ctx.textAlign = "left";
    },
  };
}

// ---------------------------------------------------------------------------------------------
// O mapa dos transportes: estradas, comboios e aeroportos, com os números à direita

const AVIAO = "M0-10c1 0 1.7 1.3 1.7 3v3.3L10 1.8v2.4L1.7 1.7v4.1L4.3 7.900v1.700L0 8.300l-4.300 1.300V7.900l2.600-2.100V1.700L-10 4.200V1.800l8.300-5.500V-7c0-1.700.700-3 1.700-3z";

function pecaRotas(v: Extract<Visual, { tipo: "rotas" }>): Peca {
  const altura = 760, k = (altura - 44) / v.altura, wMapa = v.largura * k;
  return {
    altura,
    desenhar: (ctx, p) => {
      const ox = p.x + DENTRO, oy = p.y + 22, caminho = (s: string, fechar = false) => { const t = descodificarTraco(s), d = new Path2D(); for (let i = 0; i < t.length; i += 2) d[i ? "lineTo" : "moveTo"](ox + t[i] * k, oy + t[i + 1] * k); if (fechar) d.closePath(); return d; };
      ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#7fa3d6"; ctx.lineWidth = 1.2;
      for (const t of v.terra) { const d = caminho(t, true); ctx.fill(d); ctx.stroke(d); }
      ctx.lineWidth = 1; for (const [x, y, l, a] of v.molduras) { retanguloRedondo(ctx, ox + x * k, oy + y * k, l * k, a * k, 6); ctx.stroke(); }
      for (const x of v.camadas) { ctx.strokeStyle = x.cor; ctx.lineWidth = x.grossura; for (const t of x.tracos) ctx.stroke(caminho(t)); }
      const aviao = (x: number, y: number, r: number) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = "#0a1626"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "#ffffff"; ctx.stroke(); ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.scale(r / 14.5, r / 14.5); ctx.fillStyle = "#ffffff"; ctx.fill(new Path2D(AVIAO)); ctx.restore(); };
      for (const [x, y, r] of v.avioes) aviao(ox + x * k, oy + y * k, r);
      const xn = ox + wMapa + 40, passo = (altura - 60) / v.numeros.length, wn = p.x + p.w - DENTRO - xn - 62;
      v.numeros.forEach((n, i) => {
        const y = oy + 8 + i * passo + passo / 2, m = xn + 22;
        ctx.fillStyle = n.cor; ctx.strokeStyle = n.cor;
        if (n.forma === "aviao") aviao(m, y - 6, 20);
        else { ctx.lineCap = "round"; ctx.lineWidth = n.forma === "linha" ? 6 : 14; ctx.beginPath(); ctx.moveTo(m - 16, y + 6); ctx.lineTo(m + 16, y - 18); ctx.stroke(); if (n.forma !== "linha") { ctx.strokeStyle = n.forma === "portagem" ? "#ffb61f" : "#ffffff"; ctx.lineWidth = n.forma === "portagem" ? 5 : 2; if (n.forma === "estrada") ctx.setLineDash([6, 7]); ctx.stroke(); ctx.setLineDash([]); } }
        letra(ctx, 760, 40); ctx.fillStyle = c("--tinta"); ctx.fillText(n.valor, xn + 62, y);
        letra(ctx, 450, 19); ctx.fillStyle = c("--tinta-2"); partir(ctx, n.rotulo, wn, 2).forEach((l, q) => ctx.fillText(l, xn + 62, y + 28 + q * 24));
      });
      ctx.restore();
    },
  };
}

// ---------------------------------------------------------------------------------------------

async function peca(v: Visual): Promise<Peca> {
  switch (v.tipo) {
    case "numeros": return pecaNumeros(v.itens, v.colunas);
    case "barras": return pecaBarras(v);
    case "hemiciclo": return pecaHemiciclo(v);
    case "ultimo": return pecaUltimo(v);
    case "pontos": return pecaPontos(v);
    case "localizador": return pecaLocalizador(v);
    case "lista": return pecaLista(v);
    case "resultado": return pecaResultado(v);
    case "faixas": return pecaFaixas(v);
    case "rotas": return pecaRotas(v);
    case "manchete": return pecaManchete(v);
    case "fatias": return pecaFatias(v);
    case "calendario": return pecaCalendario(v);
    case "escala": return pecaEscala(v);
    case "etiquetas": return pecaEtiquetas(v);
    case "compor": {
      const partes = await Promise.all(v.partes.map(peca));
      const ESPACO = 6;
      return {
        altura: partes.reduce((a, q) => a + q.altura, 0) + (partes.length - 1) * ESPACO,
        desenhar: (ctx, p) => {
          let y = p.y;
          partes.forEach((q, i) => {
            if (i) {
              ctx.strokeStyle = c("--linha");
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(p.x + DENTRO, y + ESPACO / 2 + 0.5);
              ctx.lineTo(p.x + p.w - DENTRO, y + ESPACO / 2 + 0.5);
              ctx.stroke();
              y += ESPACO;
            }
            q.desenhar(ctx, { x: p.x, y, w: p.w, h: q.altura });
            y += q.altura;
          });
        },
      };
    }
    default:
      throw new Error(`Desenho sem suporte: ${(v as { tipo: string }).tipo}`);
  }
}

/** Um gráfico de linhas, de barras ou de área, com as regras e a moldura dos gráficos dos indicadores. */
async function desenharLinha(cartao: CartaoPartilha, v: Extract<Visual, { tipo: "linha" }>): Promise<Blob> {
  const linhas: LinhaImagem[] = v.series.map((s, i) => ({
    rotulo: s.rotulo, pontos: s.pontos, freq: s.freq, cor: s.cor ?? CORES_SERIES[i % CORES_SERIES.length],
    espessura: s.principal === false ? 2 : 2.6, principal: s.principal ?? i === 0, regiao: false,
  }));
  const tempos = linhas.flatMap((l) => l.pontos.map((p) => [inicio(p[0], l.freq), fimDe(p[0], l.freq)])).flat();
  const valores = linhas.flatMap((l) => l.pontos.map((p) => p[1]).filter((x): x is number => x !== null));
  const comZero = v.zero ?? v.grafico === "barras";
  const y = scaleLinear().domain([comZero ? Math.min(0, ...valores) : Math.min(...valores), comZero ? Math.max(0, ...valores) : Math.max(...valores)]).nice(5);
  return desenharImagem({
    titulo: cartao.titulo, subtitulo: cartao.subtitulo, linhas, x: [Math.min(...tempos), Math.max(...tempos)], y: y.domain() as [number, number],
    unidade: v.unidade, eventos: [], quebras: [], referencia: null, fonte: cartao.fonte, notas: cartao.notas ?? [], endereco: cartao.endereco,
    rotularSempre: linhas.length > 1, tituloEixo: v.tituloEixo, tipo: v.grafico ?? "linhas",
  });
}

/** A imagem de uma página, pronta a guardar ou a enviar. */
export async function desenharCartao(cartao: CartaoPartilha): Promise<Blob> {
  const v = cartao.visual;
  if (v.tipo === "linha") return desenharLinha(cartao, v);
  if (v.tipo === "mapa") {
    const [{ geometria }, { desenharMapaTerritorio }] = await Promise.all([import("./mapaTerritorio"), import("./imagemRanking")]);
    const g = await geometria(v.nivel, v.versao ?? null, !!v.continente);
    return desenharMapaTerritorio({
      titulo: cartao.titulo, subtitulo: cartao.subtitulo, destaque: cartao.destaque, fonte: cartao.fonte, notas: cartao.notas, endereco: cartao.endereco,
      linhas: v.linhas, unidade: v.unidade, casas: v.casas, colunaValor: v.coluna, geometria: g, fino: v.nivel !== "distrito", extremos: v.linhas.length > 30, semValor: v.semValor,
    });
  }
  const q = await peca(v);
  return comMoldura(
    { titulo: cartao.titulo, subtitulo: cartao.subtitulo, destaque: cartao.destaque, fonte: cartao.fonte, notas: cartao.notas, endereco: cartao.endereco, bandeira: cartao.bandeira ? bandeira(cartao.bandeira) : null, logotipo: cartao.logotipo ? logotipo(cartao.logotipo) : null },
    q.altura,
    (ctx, p) => q.desenhar(ctx, p),
  );
}

export const nomeDoFicheiro = (cartao: CartaoPartilha) => `lusometro-${cartao.ficheiro}.png`;

export type { PartidoHemiciclo };
