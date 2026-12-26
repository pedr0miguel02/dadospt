/** Lê data/temas/campo.json. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { type DadosCampo, num, pct } from "./campo";
import { lerDados } from "./estradasDados";

export const dadosCampo = () => lerDados<DadosCampo>("temas/campo.json");
export function analiseCampo(d: DadosCampo, nomes: Record<string, string>): Achado[] {
  const fim = (k: string) => { const s = d.mesa[k]; for (let i = s.g.length - 1; i >= 0; i--) if (s.g[i] !== null) return s.g[i]!; return 0; }, ini = (k: string) => d.mesa[k].g.find((v) => v !== null)!, w = d.vinho, u = w.anos.length - 1, top = Object.entries(w.concelhos).filter(([c]) => nomes[c]).sort((a, b) => b[1][u] - a[1][u])[0], c = d.comercio, z = c.anos.length - 1, saldo = c.produtos.map((p) => ({ n: p.n, s: p.v[z] - p.i[z] })).sort((a, b) => b.s - a.s), k = d.calorias, q = k.anos.length - 1;
  const alga = d.culturas.lista.filter((x) => x.r[6] / x.t > 0.75).map((x) => x.n.toLowerCase()), ol = d.culturas.lista.find((x) => x.n.startsWith("Azeitona"))!;
  return [
    { destaque: pct(fim("pao"), 1), texto: `Do trigo consumido em Portugal é produzido no país. Em ${d.mesa.pao.de} eram ${pct(ini("pao"))}.` },
    { destaque: `${num(fim("azeite") / 100, 1)} vezes`, texto: `Produção de azeite em relação ao consumo. Em ${d.mesa.azeite.de} era de ${pct(ini("azeite"))}.` },
    { destaque: pct((ol.r[5] / ol.t) * 100), texto: `Da azeitona para azeite é colhida no Alentejo. O Algarve produz mais de três quartos ${alga.map((n) => (n === "laranja" ? "da laranja" : `do ${n}`)).join(" e ")} do país.` },
    { destaque: nomes[top[0]], texto: `Concelho com maior produção de vinho: ${num((top[1][u] / 0.0075) / 1e6)} milhões de garrafas em ${w.anos[u]}, ${pct((top[1][u] / w.pais[u]) * 100, 1)} do país.` },
    { destaque: saldo[0].n, texto: `Produto com o maior saldo comercial: as exportações superam as importações em ${num(saldo[0].s / 1e6)} milhões de euros. No extremo oposto está ${{ Carne: "a carne", "Peixe e marisco": "o peixe e marisco" }[saldo[saldo.length - 1].n] ?? saldo[saldo.length - 1].n.toLowerCase()}, com menos ${num(-saldo[saldo.length - 1].s / 1e6)} milhões.` },
    { destaque: `${num(k.total[q])} kcal`, texto: `Calorias disponíveis por pessoa e por dia em ${k.anos[q]}. A maior parte corresponde aos cereais, com ${pct(((k.grupos[0][q] ?? 0) / k.total[q]) * 100)}.` },
  ];
}
