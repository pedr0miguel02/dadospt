/**
 * A imagem do plano de férias (planeador do Calendário), com a moldura das outras imagens do site:
 * título, resumo, os três números do plano, a linha do tempo com os períodos e, para cada período,
 * as datas e o calendário por semanas com os dias de férias, os feriados e os fins de semana.
 */
import { diasEntre, fimDeSemana, MESES_CURTOS, periodoAbrev, segundaDaSemana, somar, type Feriado, type PlanoOtimo } from "./calendario";
import { c, letra, partir, retanguloRedondo } from "./imagemGrafico";
import { comMoldura, type Moldura } from "./imagemRanking";

const AZULEJO_FUNDO = "#dce8fe";
const PEDRA_2 = "#e4ebf4";
const INICIAIS = ["S", "T", "Q", "Q", "S", "S", "D"];
const CEL = 26, ESP = 4, CALHA = 36;

export interface OpcoesPlano extends Omit<Moldura, "fonte" | "endereco"> {
  de: string;
  ate: string;
  plano: PlanoOtimo;
  descanso: Map<string, Feriado[]>;
}

function quadricula(ctx: CanvasRenderingContext2D): CanvasPattern | string {
  const t = document.createElement("canvas");
  t.width = 12; t.height = 12;
  const p = t.getContext("2d");
  if (!p) return AZULEJO_FUNDO;
  p.fillStyle = AZULEJO_FUNDO;
  p.fillRect(0, 0, 12, 12);
  p.strokeStyle = "rgba(36, 67, 181, 0.32)";
  p.lineWidth = 1.4;
  p.beginPath();
  for (const k of [-12, 0, 12]) { p.moveTo(k, 0); p.lineTo(k + 12, 12); p.moveTo(k + 12, 0); p.lineTo(k, 12); }
  p.stroke();
  return ctx.createPattern(t, "repeat") ?? AZULEJO_FUNDO;
}

function semanas(inicio: string, fim: string): string[][] {
  const res: string[][] = [];
  for (let s = segundaDaSemana(inicio); s <= fim; s = somar(s, 7)) res.push(Array.from({ length: 7 }, (_, k) => somar(s, k)));
  return res;
}

const ORDINAL = (n: number) => `${n}.º período`;

export async function desenharPlano(o: OpcoesPlano): Promise<Blob> {
  const { plano, descanso } = o;
  const tipo = (d: string, ferias: Set<string>) => (ferias.has(d) ? "ferias" : descanso.has(d) ? "feriado" : fimDeSemana(d) ? "fds" : "util");

  // Alturas: números, linha do tempo, um bloco por período e a legenda
  const ALT_NUM = 92, ALT_LINHA = 78, ALT_LEG = 46;
  const alturas = plano.periodos.map((p) => Math.max(128, 22 + semanas(p.inicio, p.fim).length * (CEL + ESP) + 14));
  const alturaPainel = 28 + ALT_NUM + ALT_LINHA + alturas.reduce((s, h) => s + h, 0) + ALT_LEG + 8;

  return comMoldura(
    {
      ...o,
      fonte: "Feriados: Código do Trabalho (artigos 234.º e 235.º) e diplomas regionais. Plano calculado pelo Lusómetro.",
      endereco: "lusometro.pt/calendario/ferias",
    },
    alturaPainel,
    (ctx, p) => {
      const padrao = quadricula(ctx);
      const x0 = p.x + 32, x1 = p.x + p.w - 32;
      let y = p.y + 28;

      // Os três números
      const numeros: [string, string, boolean][] = [
        [String(plano.descanso), "dias de descanso no total", true],
        [String(plano.ferias), plano.ferias === 1 ? "dia de férias" : "dias de férias", false],
        [String(plano.periodos.length), plano.periodos.length === 1 ? "período" : "períodos", false],
      ];
      let x = x0;
      for (const [n, r, forte] of numeros) {
        letra(ctx, 800, 50, "normal");
        ctx.fillStyle = forte ? c("--azulejo") : c("--tinta");
        ctx.fillText(n, x, y + 48);
        const wN = ctx.measureText(n).width;
        letra(ctx, 500, 17);
        ctx.fillStyle = c("--tinta-2");
        ctx.fillText(r, x + wN + 10, y + 46);
        x += wN + 10 + ctx.measureText(r).width + 48;
      }
      y += ALT_NUM;

      // Linha do tempo do período escolhido, com os períodos
      const total = diasEntre(o.de, o.ate) + 1;
      const px = (d: string) => x0 + (Math.min(Math.max(diasEntre(o.de, d), 0), total) / total) * (x1 - x0);
      const yb = y + 26;
      ctx.fillStyle = c("--grelha");
      retanguloRedondo(ctx, x0, yb, x1 - x0, 12, 6);
      ctx.fill();
      // Feriados: pequenas marcas por baixo
      ctx.fillStyle = c("--azulejo");
      for (const [d, fs] of descanso) {
        if (d < o.de || d > o.ate || !fs.length || fimDeSemana(d)) continue;
        ctx.beginPath();
        ctx.arc(px(d) + 0.5, yb + 20, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Meses
      letra(ctx, 500, 12);
      ctx.fillStyle = c("--tinta-3");
      const meses: string[] = [];
      for (let d = `${o.de.slice(0, 7)}-01`; d <= o.ate; d = somar(`${d.slice(0, 7)}-28`, 7).slice(0, 7) + "-01") if (d >= o.de) meses.push(d);
      const passo = meses.length > 14 ? 3 : meses.length > 8 ? 2 : 1;
      meses.forEach((d, k) => {
        const xm = px(d);
        ctx.fillStyle = c("--linha");
        ctx.fillRect(xm, yb - 4, 1, 20);
        if (k % passo) return;
        ctx.fillStyle = c("--tinta-3");
        ctx.fillText(`${MESES_CURTOS[Number(d.slice(5, 7)) - 1].replace(".", "")}${d.slice(5, 7) === "01" ? ` ${d.slice(0, 4)}` : ""}`, xm + 4, yb + 40);
      });
      // Os períodos
      plano.periodos.forEach((per, k) => {
        const a = px(per.inicio), b = Math.max(px(somar(per.fim, 1)), a + 6);
        ctx.fillStyle = c("--azulejo");
        retanguloRedondo(ctx, a, yb - 5, b - a, 22, 6);
        ctx.fill();
        letra(ctx, 800, 13);
        ctx.fillStyle = c("--azulejo");
        const t = String(k + 1);
        ctx.fillText(t, (a + b) / 2 - ctx.measureText(t).width / 2, yb - 11);
      });
      y += ALT_LINHA;

      // Cada período: o texto à esquerda e o calendário à direita
      const gridW = CALHA + 7 * CEL + 6 * ESP;
      const gx = x1 - gridW;
      const textoW = gx - x0 - 40;
      plano.periodos.forEach((per, k) => {
        const h = alturas[k];
        ctx.fillStyle = c("--grelha");
        ctx.fillRect(x0, y, x1 - x0, 1);
        let ty = y + 30;
        letra(ctx, 700, 14);
        ctx.fillStyle = c("--azulejo");
        ctx.fillText(ORDINAL(k + 1), x0, ty);
        ty += 32;
        letra(ctx, 800, 26, "semi-expanded");
        ctx.fillStyle = c("--tinta");
        ctx.fillText(periodoAbrev(per.inicio, per.fim, true), x0, ty);
        ty += 28;
        letra(ctx, 500, 17);
        ctx.fillStyle = c("--tinta-2");
        const n = per.ferias.length;
        ctx.fillText(`${per.dias} dias seguidos de descanso com ${n} ${n === 1 ? "dia" : "dias"} de férias`, x0, ty);
        if (per.feriados.length) {
          letra(ctx, 400, 15);
          ctx.fillStyle = c("--tinta-3");
          for (const linha of partir(ctx, `Com ${[...new Set(per.feriados.map((f) => f.nome))].join(", ")}`, textoW, 2)) { ty += 22; ctx.fillText(linha, x0, ty); }
        }

        // Calendário
        const ferias = new Set(per.ferias);
        let gy = y + 22;
        letra(ctx, 600, 11);
        ctx.fillStyle = c("--tinta-3");
        INICIAIS.forEach((l, i) => ctx.fillText(l, gx + CALHA + i * (CEL + ESP) + CEL / 2 - ctx.measureText(l).width / 2, gy));
        gy += 8;
        for (const s of semanas(per.inicio, per.fim)) {
          const novo = s.find((d) => d >= per.inicio && d <= per.fim && (d === per.inicio || d.endsWith("-01")));
          if (novo) {
            letra(ctx, 700, 11);
            ctx.fillStyle = c("--tinta-2");
            ctx.fillText(MESES_CURTOS[Number(novo.slice(5, 7)) - 1].replace(".", ""), gx, gy + CEL / 2 + 4);
          }
          s.forEach((d, i) => {
            const cx = gx + CALHA + i * (CEL + ESP);
            const dentro = d >= per.inicio && d <= per.fim;
            const t = tipo(d, ferias);
            if (dentro) {
              retanguloRedondo(ctx, cx, gy, CEL, CEL, 7);
              ctx.fillStyle = t === "ferias" ? c("--azulejo") : t === "feriado" ? padrao : t === "fds" ? PEDRA_2 : "rgba(0,0,0,0)";
              ctx.fill();
              ctx.lineWidth = 1;
              ctx.strokeStyle = t === "ferias" ? c("--azulejo") : t === "feriado" ? "rgba(36, 67, 181, 0.55)" : t === "fds" ? PEDRA_2 : c("--grelha");
              ctx.stroke();
            }
            letra(ctx, dentro ? 700 : 500, 12);
            ctx.fillStyle = !dentro ? "rgba(93, 103, 116, 0.4)" : t === "ferias" ? c("--superficie") : t === "feriado" ? c("--tinta") : c("--tinta-2");
            const num = String(Number(d.slice(8)));
            ctx.fillText(num, cx + CEL / 2 - ctx.measureText(num).width / 2, gy + CEL / 2 + 4);
          });
          gy += CEL + ESP;
        }
        y += h;
      });

      // Legenda
      ctx.fillStyle = c("--grelha");
      ctx.fillRect(x0, y, x1 - x0, 1);
      let lx = x0;
      const ly = y + 26;
      for (const [nome, cor, borda] of [["dia de férias", c("--azulejo"), c("--azulejo")], ["feriado", padrao, "rgba(36, 67, 181, 0.55)"], ["fim de semana", PEDRA_2, PEDRA_2]] as const) {
        retanguloRedondo(ctx, lx, ly - 12, 16, 16, 4);
        ctx.fillStyle = cor;
        ctx.fill();
        ctx.strokeStyle = borda;
        ctx.stroke();
        letra(ctx, 500, 14);
        ctx.fillStyle = c("--tinta-2");
        ctx.fillText(nome, lx + 24, ly + 1);
        lx += 24 + ctx.measureText(nome).width + 26;
      }
    },
  );
}

/** Nome do ficheiro da imagem (ex.: plano-de-ferias-2026-12-08-a-2027-12-07.png). */
export function nomeFicheiroPlano(de: string, ate: string): string {
  return `plano-de-ferias-${de}-a-${ate}.png`;
}

