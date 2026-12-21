/**
 * Gráfico para incorporar noutros sites (num <iframe>): uma página leve e independente, sem o
 * cabeçalho nem o rodapé do site, com o último valor, a variação e a evolução de um indicador.
 * Gera-se em cada compilação, como o resto do site: quando entram dados novos, o gráfico
 * incorporado atualiza-se sozinho. O código para copiar está no botão "Incorporar" de cada
 * indicador. O vercel.json deixa só estas páginas abrir dentro de outros sites.
 *
 * Os rótulos são HTML por cima do desenho (o SVG estica com a largura, o texto não), para o
 * gráfico se ler bem de 280 a 1200 píxeis de largura.
 */
import { scaleLinear } from "d3-scale";

import { paginas, paginaPorSlug, resumo } from "@/lib/dados";
import { casasPadrao, partesDoValor, sufixoFluxo, valorComUnidade } from "@/lib/formato";
import { comparacaoExplicita } from "@/lib/frases";
import { variacaoCurta } from "@/lib/ladrilho";
import { meio, periodoLongo, POR_ANO } from "@/lib/periodos";
import { URL_SITE } from "@/lib/site";
import { nomeEmPortugal } from "@/lib/texto";
import { NOME_TEMA } from "@/lib/temas";
import type { Frequencia } from "@/lib/tipos";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return paginas().map((p) => ({ ficheiro: `${p.slug}.html` }));
}

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const maiuscula = (t: string) => t.replace(/^./, (c) => c.toUpperCase());
const SETAS = { sobe: "↑", desce: "↓", estavel: "→" } as const;

/** Anos de história no gráfico, conforme a frequência (os diários ficariam ilegíveis em dez anos). */
const ANOS: Record<Frequencia, number> = { diaria: 2, semanal: 5, mensal: 10, trimestral: 15, semestral: 20, anual: 30, letivo: 30 };

export async function GET(_: Request, { params }: { params: Promise<{ ficheiro: string }> }): Promise<Response> {
  const { ficheiro } = await params;
  const slug = ficheiro.replace(/\.html$/, "");
  const p = paginaPorSlug(slug);
  if (!p) return new Response("Não encontrado", { status: 404 });
  const r = resumo(p, ANOS[p.ficheiro.frequencia]);
  const f = p.ficheiro;
  const freq = r.freq;
  const casas = casasPadrao(f.unidade, f.tipo_valor, r.casas);
  const pts = r.serie.pontos.filter((x) => x[1] !== null) as unknown as [string, number, (0 | 1)?][];
  const url = `${URL_SITE}/indicadores/${slug}`;

  // O número grande e a variação, com a mesma escrita das páginas do site
  const ult = r.ultimo;
  const partes = partesDoValor(ult[1] as number, f.unidade, casas);
  const sufixo = sufixoFluxo(partes.sufixo, r.serie.agregacao, freq);
  const v = r.variacao;
  let variacao = "";
  if (v && !(v.quebra && v.juizo === null)) {
    const juizo = v.juizo === "melhorou" ? "melhorou" : v.juizo === "piorou" ? "piorou" : v.juizo === "estavel" ? "estável" : "";
    variacao = `<p class="var" data-juizo="${v.juizo ?? "neutro"}"><span aria-hidden="true">${SETAS[v.direcao]}</span> <b>${esc(variacaoCurta({ variacao: v, unidade: f.unidade }))}</b> ${esc(comparacaoExplicita(freq, v, r.serie.deTaxa))}${juizo ? ` <em>${juizo}</em>` : ""}</p>`;
  }

  // O gráfico: x pelo meio de cada período, y com uma escala "redonda" e 4 ou 5 linhas de grelha
  const xs = pts.map((q) => meio(q[0], freq));
  const vs = pts.map((q) => q[1]);
  const lo = Math.min(...vs, ...(vs.every((x) => x >= 0) && Math.min(...vs) / Math.max(...vs) < 0.35 ? [0] : []));
  const hi = Math.max(...vs);
  const y = scaleLinear().domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi]).nice(4);
  const [y0, y1] = y.domain();
  const yp = (val: number) => 100 - ((val - y0) / (y1 - y0)) * 100;
  const x0 = xs[0];
  const x1 = xs[xs.length - 1];
  const xp = (t: number) => (x1 === x0 ? 50 : ((t - x0) / (x1 - x0)) * 100);
  const d = pts.map((q, k) => `${k ? "L" : "M"}${(xp(xs[k]) * 10).toFixed(1)} ${(yp(q[1]) * 3).toFixed(1)}`).join("");
  const area = `${d}L${(xp(x1) * 10).toFixed(1)} 300L${(xp(x0) * 10).toFixed(1)} 300Z`;
  const ticks = y.ticks(4);
  const unidadeEixo = partes.sufixo === "%" ? " %" : "";
  const grelha = ticks.map((t) => `<line x1="0" x2="1000" y1="${(yp(t) * 3).toFixed(1)}" y2="${(yp(t) * 3).toFixed(1)}"/>`).join("");
  // Casas decimais dos rótulos: as que o passo da grelha pede (0,5 → 1 casa; 2 → nenhuma)
  const passoY = ticks.length > 1 ? ticks[1] - ticks[0] : 1;
  const casasY = Math.max(0, Math.min(2, -Math.floor(Math.log10(passoY) + 1e-9)));
  // Todos na escala do maior (mil milhões, milhões…) e sem zeros finais comuns a todos ("8,00" → "8")
  const maxAbs = Math.max(...ticks.map(Math.abs));
  let numerosY = ticks.map((t) => partesDoValor(t, f.unidade, casasY, maxAbs).numero);
  while (numerosY.every((n) => /,\d*0$/.test(n))) numerosY = numerosY.map((n) => n.slice(0, -1).replace(/,$/, ""));
  const textosY = numerosY.map((n) => `${n}${unidadeEixo}`);
  const goteira = Math.max(...textosY.map((t) => t.length));
  const rotulosY = ticks.map((t, k) => `<span style="top:${yp(t).toFixed(2)}%">${esc(textosY[k])}</span>`).join("");
  // Anos no eixo: entre 3 e 6, espaçados por igual
  const anoIni = Number(pts[0][0].slice(0, 4));
  const anoFim = Number(pts[pts.length - 1][0].slice(0, 4));
  const passo = [1, 2, 5, 10, 20].find((s) => (anoFim - anoIni) / s <= 5) ?? 25;
  const anos: number[] = [];
  for (let a = Math.ceil(anoIni / passo) * passo; a <= anoFim; a += passo) anos.push(a);
  // Só os anos que caem dentro do gráfico (o início de cada ano, ou o meio nos anuais)
  const posAno = (a: number) => xp(freq === "anual" || freq === "letivo" ? meio(String(a), freq) : Date.UTC(a, 0, 1));
  const rotulosX = anos
    .filter((a) => posAno(a) >= -0.01 && posAno(a) <= 100.01)
    .map((a) => {
      const pos = Math.max(0, Math.min(100, posAno(a)));
      return `<span style="left:${pos.toFixed(2)}%"${pos < 4 ? ' data-lado="inicio"' : pos > 96 ? ' data-lado="fim"' : ""}>${a}</span>`;
    }).join("");
  const dados = pts.map((q, k) => [Number(xp(xs[k]).toFixed(2)), Number(yp(q[1]).toFixed(2)), maiuscula(periodoLongo(q[0], freq)), valorComUnidade(q[1], f.unidade, casas)]);
  const ultX = xp(x1);
  const ultY = yp(pts[pts.length - 1][1]);

  const titulo = `${f.nome}: ${valorComUnidade(ult[1] as number, f.unidade, casas)} (${periodoLongo(ult[0], freq)})`;
  const descricao = `${nomeEmPortugal(f.nome, f.id)}, de ${periodoLongo(pts[0][0], freq)} a ${periodoLongo(pts[pts.length - 1][0], freq)}. Valor mais recente: ${valorComUnidade(ult[1] as number, f.unidade, casas)}. Fonte: ${f.fonte.entidade}.`;
  const html = `<!doctype html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(titulo)} | Lusómetro</title>
<link rel="canonical" href="${esc(url)}">
<script>try{var t=new URLSearchParams(location.search).get("tema");if(t==="escuro"||t==="claro")document.documentElement.dataset.tema=t}catch(e){}</script>
<style>
@font-face{font-family:"Archivo Variable";font-style:normal;font-display:swap;font-weight:100 900;font-stretch:62% 125%;src:url(/incorporar/letra.woff2) format("woff2-variations");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191-2193,U+2212,U+2215,U+FEFF,U+FFFD}
:root{color-scheme:light;--fundo:#f8f9f8;--tinta:#18202b;--tinta-2:#4a5462;--tinta-3:#5d6774;--linha:#d3d9d6;--grelha:#e1e5e3;--azul:#2443b5;--melhoria:#147447;--agravamento:#af402d}
@media (prefers-color-scheme:dark){:root:not([data-tema="claro"]){color-scheme:dark;--fundo:#161d25;--tinta:#e8ecef;--tinta-2:#a9b2be;--tinta-3:#8a94a1;--linha:#2b3541;--grelha:#222b35;--azul:#8da2ff;--melhoria:#47c28a;--agravamento:#f0846c}}
:root[data-tema="escuro"]{color-scheme:dark;--fundo:#161d25;--tinta:#e8ecef;--tinta-2:#a9b2be;--tinta-3:#8a94a1;--linha:#2b3541;--grelha:#222b35;--azul:#8da2ff;--melhoria:#47c28a;--agravamento:#f0846c}
*{box-sizing:border-box;margin:0}
html,body{height:100%}
body{background:var(--fundo);color:var(--tinta);font-family:"Archivo Variable",Archivo,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
.c{display:flex;flex-direction:column;gap:6px;height:100%;min-height:300px;padding:16px 18px 12px;border:1px solid var(--linha);border-radius:14px;overflow:hidden}
.tema{font-size:.78rem;color:var(--tinta-3)}
h1{font-size:1.12rem;font-weight:720;font-stretch:108%;line-height:1.2}
h1 a{color:inherit;text-decoration:none}h1 a:hover{text-decoration:underline}
.num{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 8px;margin-top:2px}
.num b{font-size:2.6rem;font-weight:760;font-stretch:70%;line-height:1;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.num span{font-size:.92rem;color:var(--tinta-2)}
.var{font-size:.86rem;color:var(--tinta-2);line-height:1.4}
.var b{color:var(--tinta);font-weight:700}
.var em{font-style:normal;font-size:.78rem;padding:1px 7px;border-radius:999px;border:1px solid currentColor;margin-left:2px}
.var[data-juizo="melhorou"] span,.var[data-juizo="melhorou"] em{color:var(--melhoria)}
.var[data-juizo="piorou"] span,.var[data-juizo="piorou"] em{color:var(--agravamento)}
.per{font-size:.78rem;color:var(--tinta-3)}
figure{flex:1;display:flex;flex-direction:column;min-height:120px;margin-top:8px}
.g{position:relative;flex:1;min-height:100px;margin:10px 0 0 calc(var(--goteira) * .7 + 10px);touch-action:pan-y}
.g svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.g .grelha line{stroke:var(--grelha);stroke-width:1px;vector-effect:non-scaling-stroke}
.g .area{fill:var(--azul);opacity:.08}
.g .linha{fill:none;stroke:var(--azul);stroke-width:2px;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}
.y span{position:absolute;right:calc(100% + 8px);transform:translateY(-50%);font-size:.7rem;color:var(--tinta-3);font-variant-numeric:tabular-nums;line-height:1;white-space:nowrap}
.ponto{position:absolute;width:9px;height:9px;border-radius:50%;background:var(--azul);box-shadow:0 0 0 2.5px var(--fundo);transform:translate(-50%,-50%);pointer-events:none}
.cursor{position:absolute;top:0;bottom:0;width:1px;background:var(--tinta-3);opacity:0;pointer-events:none}
.dica{position:absolute;top:-4px;transform:translate(-50%,-100%);padding:4px 8px;border-radius:7px;background:var(--tinta);color:var(--fundo);font-size:.74rem;white-space:nowrap;opacity:0;pointer-events:none;font-variant-numeric:tabular-nums}
.dica b{font-weight:700}
.g[data-ativo] .cursor,.g[data-ativo] .dica{opacity:1}
.x{position:relative;height:18px;margin:6px 0 0 calc(var(--goteira) * .7 + 10px);border-top:1px solid var(--linha)}
.x span{position:absolute;top:3px;transform:translateX(-50%);font-size:.7rem;color:var(--tinta-3);font-variant-numeric:tabular-nums}
.x span[data-lado="inicio"]{transform:none}.x span[data-lado="fim"]{transform:translateX(-100%)}
footer{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:6px;padding-top:8px;border-top:1px solid var(--grelha);font-size:.74rem;color:var(--tinta-3)}
footer a{display:inline-flex;align-items:center;gap:5px;color:var(--tinta-2);font-weight:650;text-decoration:none;white-space:nowrap}
footer a:hover{color:var(--azul)}
footer svg{width:13px;height:13px}
</style>
</head>
<body>
<article class="c">
<p class="tema">${esc(NOME_TEMA[f.tema] ?? "")}</p>
<h1><a href="${esc(url)}" target="_blank" rel="noopener">${esc(f.nome)}</a></h1>
<p class="num"><b>${esc(partes.numero)}</b>${sufixo ? `<span>${esc(sufixo === "%" ? "%" : sufixo)}</span>` : ""}</p>
${variacao}
<p class="per">${esc(maiuscula(periodoLongo(ult[0], freq)))}${ult[2] ? ", provisório" : ""}</p>
<figure aria-label="${esc(descricao)}" role="img">
<div class="g" id="g" style="--goteira:${goteira}ch">
<svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true"><g class="grelha">${grelha}</g><path class="area" d="${area}"/><path class="linha" d="${d}"/></svg>
<div class="y" aria-hidden="true">${rotulosY}</div>
<span class="ponto" style="left:${ultX.toFixed(2)}%;top:${ultY.toFixed(2)}%" id="p"></span>
<span class="cursor" id="u"></span>
<span class="dica" id="t"></span>
</div>
<div class="x" aria-hidden="true" style="--goteira:${goteira}ch">${rotulosX}</div>
</figure>
<footer><span>Fonte: ${esc(f.fonte.entidade)}</span><a href="${esc(url)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>lusometro.pt</a></footer>
</article>
<script type="application/json" id="d">${JSON.stringify(dados).replace(/</g, "\\u003c")}</script>
<script>
(function(){var g=document.getElementById("g"),u=document.getElementById("u"),t=document.getElementById("t"),p=document.getElementById("p"),D=JSON.parse(document.getElementById("d").textContent),L=${JSON.stringify([Number(ultX.toFixed(2)), Number(ultY.toFixed(2))])};
function mover(e){var r=g.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*100,m=0,b=1e9;for(var i=0;i<D.length;i++){var s=Math.abs(D[i][0]-x);if(s<b){b=s;m=i}}var q=D[m];g.setAttribute("data-ativo","");u.style.left=q[0]+"%";p.style.left=q[0]+"%";p.style.top=q[1]+"%";t.style.left=Math.max(12,Math.min(88,q[0]))+"%";t.innerHTML="";var a=document.createElement("b");a.textContent=q[3];t.appendChild(document.createTextNode(q[2]+": "));t.appendChild(a)}
function sair(){g.removeAttribute("data-ativo");p.style.left=L[0]+"%";p.style.top=L[1]+"%"}
g.addEventListener("pointermove",mover);g.addEventListener("pointerdown",mover);g.addEventListener("pointerleave",sair)})();
</script>
</body>
</html>
`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
