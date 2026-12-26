/** Lê data/temas/lixo.json e os mapas do INE sobre resíduos. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";
import type { MedidaLixo } from "@/components/lixo/Mapa";

import { lerDados } from "./estradasDados";
import { type DadosLixo, num, pct } from "./lixo";
import { PAISES_UE } from "./paisesUE";

export function dadosLixo(): DadosLixo | null {
  const d = lerDados<DadosLixo>("temas/lixo.json"); if (!d) return null;
  // O INE publica o ano seguinte antes do Eurostat, com os mesmos destinos
  const pt = d.concelhos.PT.d, de = (n: string) => (pt[d.destinos.indexOf(n)] ?? 0) / 1000, novo = [de("Aterro"), de("Valorização energética"), de("Valorização multimaterial"), de("Valorização orgânica")];
  return d.ano > d.anos[d.anos.length - 1] && novo.every((v) => v > 0) ? { ...d, anos: [...d.anos, d.ano], destino: [...d.destino, novo.map(Math.round)] } : d;
}
interface MapaCru { periodos: string[]; valores: Record<string, Record<string, number | null>>; total: Record<string, number> }
const MEDIDAS: Omit<MedidaLixo, "anos" | "pais" | "v">[] = [
  { k: "pt.ambiente.residuos-urbanos", n: "Lixo por pessoa", curto: "Por pessoa", un: "kg por pessoa", frase: "quilos de lixo por habitante", mais: "Os concelhos com muito turismo têm valores mais altos, porque o lixo dos visitantes é dividido apenas pelos residentes." },
  { k: "pt.ambiente.recolha-seletiva", n: "Recolha seletiva", curto: "Seletiva", un: "% do lixo", frase: "% do lixo recolhido em separado", mais: "Inclui todo o lixo recolhido em separado: ecopontos, restos de comida, volumosos e entregas nos ecocentros." },
  { k: "pt.ambiente.aterro", n: "Aterro", curto: "Aterro", un: "% do lixo", frase: "% do lixo depositado em aterro", mais: "A percentagem é muito mais baixa nos concelhos servidos por uma central de incineração: região de Lisboa, Porto e Madeira." },
];
export const medidasLixo = (): MedidaLixo[] => MEDIDAS.flatMap((m) => {
  const d = lerDados<MapaCru>(`mapas/${m.k}.json`); if (!d) return [];
  const p = d.periodos.filter((a) => Object.keys(d.valores[a] ?? {}).length > 200), v: Record<string, (number | null)[]> = {};
  p.forEach((a, i) => { for (const [c, x] of Object.entries(d.valores[a])) (v[c] ??= p.map(() => null))[i] = x === null ? null : Math.round(x * 10) / 10; });
  return [{ ...m, anos: p.map(Number), pais: p.map((a) => d.total[a] ?? null), v }];
});
export const paisesLixo = (d: DadosLixo) => Object.entries(d.paises).map(([c, p]) => ({ c, n: c === "EU27_2020" ? "União Europeia" : PAISES_UE.find((x) => x.codigo === c)?.nome ?? c, ...p }));

export function analiseLixo(d: DadosLixo, medidas: MedidaLixo[], nomes: Record<string, string>): Achado[] {
  const pt = d.concelhos.PT, u = d.destino.length - 1, t = (i: number) => d.destino[i].reduce((s, x) => s + x, 0), at = (i: number) => (d.destino[i][0] / t(i)) * 100, pes = medidas[0], sel = medidas[1], k = pes.anos.length - 1, ks = sel.anos.length - 1;
  const ordem = (m: MedidaLixo, i: number) => Object.entries(m.v).filter(([c, l]) => l[i] !== null && nomes[c]).sort((a, b) => b[1][i]! - a[1][i]!), p = ordem(pes, k), s = ordem(sel, ks), e = d.embalagens, z = e.anos.length - 1;
  return [
    { destaque: `${num(pt.kg)} kg`, texto: `Lixo por pessoa em ${d.ano}, o equivalente a ${num(pt.kg / 365, 1)} quilos por dia. No total foram recolhidos ${num(pt.t / 1e6, 1)} milhões de toneladas.` },
    { destaque: pct((pt.s / pt.t) * 100), texto: `Do lixo de ${d.ano} foi recolhido em separado. O restante foi recolhido como lixo indiferenciado.` },
    { destaque: pct(at(u)), texto: `Do lixo tratado em ${d.anos[u]} foi depositado em aterro. Em ${d.anos[0]} foi ${pct(at(0))}. A meta europeia é de 10 % ou menos em 2035.` },
    { destaque: nomes[p[0][0]], texto: `Concelho com mais lixo por habitante: ${num(p[0][1][k]!)} quilos em ${pes.anos[k]}. O valor mais baixo é o de ${nomes[p[p.length - 1][0]]}, com ${num(p[p.length - 1][1][k]!)}.` },
    { destaque: nomes[s[0][0]], texto: `Concelho com a maior percentagem de recolha seletiva: ${pct(s[0][1][ks]!)}, em comparação com ${pct(sel.pais[ks]!)} no país.` },
    { destaque: pct(e.pt.W1501[z]!, 1), texto: `Das embalagens foram recicladas em ${e.anos[z]}, abaixo dos 65 % definidos pela União Europeia para 2025. A embalagem mais longe da meta foi a de alumínio, com ${pct(e.pt.W15010401[z]!, 1)}.` },
  ];
}
