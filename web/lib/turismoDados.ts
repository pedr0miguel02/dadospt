/** Lê data/temas/turismo.json e prepara o que cada secção precisa. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";
import type { LugarMes } from "@/components/turismo/Respira";

import { lerDados } from "./estradasDados";
import { CAIXAS_CONCELHOS, FORMAS_CONCELHOS } from "./mapaConcelhos";
import { FORMAS_DISTRITOS, VISTA_PAIS } from "./mapaDistritos";
import { type DadosTurismo, grande, mesLongo, MESES, num, pct } from "./turismo";

export const dadosTurismo = () => lerDados<DadosTurismo>("temas/turismo.json");
/** O centro da maior parte de um concelho, no desenho do mapa. */
function centro(d: string): [number, number] {
  let melhor: [number, number, number] = [0, 0, -1];
  for (const s of d.split("Z")) {
    const p = [...s.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]); if (p.length < 3) continue;
    let a = 0, x = 0, y = 0; p.forEach(([x0, y0], i) => { const [x1, y1] = p[(i + 1) % p.length], c = x0 * y1 - x1 * y0; a += c; x += (x0 + x1) * c; y += (y0 + y1) * c; });
    if (Math.abs(a) > melhor[2]) melhor = [x / (3 * a), y / (3 * a), Math.abs(a)];
  }
  return [Math.round(melhor[0] * 10) / 10, Math.round(melhor[1] * 10) / 10];
}
export const lugaresMes = (d: DadosTurismo): LugarMes[] => FORMAS_CONCELHOS.flatMap((f) => { const v = d.mensal[f.codigo]; if (!v) return []; const [x, y] = centro(f.d); return [{ c: f.codigo, n: f.nome, x, y, v }]; }).sort((a, b) => Math.max(...b.v.map((v) => v ?? 0)) - Math.max(...a.v.map((v) => v ?? 0)));
export const mapaBase = () => ({ base: [...FORMAS_DISTRITOS.map((r) => r.d), ...FORMAS_CONCELHOS.filter((f) => Number(f.codigo.slice(0, 2)) > 18).map((f) => f.d)].join(""), caixas: CAIXAS_CONCELHOS.map((c) => c.caixa as readonly number[]), vista: VISTA_PAIS as readonly [number, number, number, number] });

export function analiseTurismo(d: DadosTurismo, nomes: Record<string, string>): Achado[] {
  const u = d.anos.length - 1, ix = (c: string) => d.paises.findIndex((p) => p[0] === c), v = (c: string, k = u) => d.nacional[ix(c)][k] ?? 0, fora = (k: number) => d.total[k] - v("PT", k), t = d.total[u], maior = d.paises.map((p, i) => ({ p, n: d.nacional[i][u] ?? 0 })).filter((x) => x.p[0] !== "PT" && x.p[0] !== "ZZ").sort((a, b) => b.n - a.n)[0];
  const soma = (l: (number | null)[]) => l.reduce<number>((s, x) => s + (x ?? 0), 0), con = Object.entries(d.concelhos).filter(([c]) => nomes[c]).map(([c, l]) => ({ c, n: soma(l) })).sort((a, b) => b.n - a.n), cinco = con.slice(0, 5).reduce((s, x) => s + x.n, 0);
  const us = v("US"), us0 = v("US", 0), ano = Math.max(...d.meses.map((m) => Number(m.slice(0, 4))).filter((a) => d.meses.includes(`${a}-12`))), i0 = d.mesesPais.indexOf(`${ano}-01`), doze = Array.from({ length: 12 }, (_, i) => d.residentes[i0 + i] + d.estrangeiros[i0 + i]), mx = doze.indexOf(Math.max(...doze)), mn = doze.indexOf(Math.min(...doze)), w = d.viagens, z = w.anos.length - 1, es = w.destinos.ES?.[z] ?? 0;
  return [
    { destaque: grande(t), texto: `De noites foram dormidas em ${d.anos[u]} nos estabelecimentos turísticos, o dobro de ${num(d.total[0] / 1e6)} milhões em ${d.anos[0]}.`.replace("o dobro de", t / d.total[0] >= 1.95 && t / d.total[0] <= 2.1 ? "o dobro das" : "contra") },
    { destaque: pct((fora(u) / t) * 100), texto: `Destas noites foram de estrangeiros. Os que mais dormem cá vivem ${maior.p[0] === "GB" ? "no Reino Unido" : `em ${maior.p[1]}`}: ${grande(maior.n)} de noites.` },
    { destaque: `${num(us / us0, 1)} vezes mais`, texto: `Noites de residentes nos Estados Unidos em ${d.anos[u]} do que em ${d.anos[0]}: passaram de ${grande(us0)} para ${grande(us)}.` },
    { destaque: pct((cinco / t) * 100), texto: `Das noites concentram-se em cinco concelhos: ${con.slice(0, 5).map((x) => nomes[x.c]).join(", ").replace(/, ([^,]+)$/, " e $1")}.` },
    { destaque: MESES[mx].charAt(0).toUpperCase() + MESES[mx].slice(1), texto: `É o mês mais cheio: em ${ano} teve ${num(doze[mx] / doze[mn], 1)} vezes as noites de ${MESES[mn]}. O último mês conhecido é ${mesLongo(d.meses[d.meses.length - 1])}.` },
    { destaque: pct((es / w.fora[z]) * 100), texto: `Das viagens dos portugueses ao estrangeiro em ${w.anos[z]} foram a Espanha. Em cada dez viagens, ${num((w.dentro[z] / (w.dentro[z] + w.fora[z])) * 10, 1)} não saíram do país.` },
  ];
}
