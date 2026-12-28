/** Lê data/temas/empresas.json e escreve as frases da página. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { type DadosEmpresas, num, pct, porAno, soma, TOTAL_NACE, ultimos12 } from "./empresas";
import { lerDados } from "./estradasDados";
import { MESES } from "./obitosTipos";

export const dadosEmpresas = () => lerDados<DadosEmpresas>("temas/empresas.json");

export function analiseEmpresas(d: DadosEmpresas, nomes: Record<string, string>): Achado[] {
  const r = d.registos, s = d.sobrevivencia, c12 = ultimos12(r.constituidas), d12 = ultimos12(r.dissolvidas), antes = soma(r.constituidas.slice(-24, -12)), anos = porAno(r.meses, r.constituidas), max = anos.reduce((a, b) => (b.v > a.v ? b : a)), set = [...r.setores].sort((a, b) => ultimos12(b.constituidas) - ultimos12(a.constituidas)), terra = Object.entries(r.concelhos).map(([c, [a]]) => ({ c, v: ultimos12(a) })).sort((a, b) => b.v - a.v), i = d.insolvencias.numero, u = r.meses.at(-1)!, tot = s.setores[TOTAL_NACE];
  const ult = Math.max(...Object.keys(s.ativas).map(Number));
  return [
    { destaque: num(c12), texto: `Empresas constituídas nos doze meses até ${MESES[+u.slice(5) - 1]} de ${u.slice(0, 4)}: ${pct(Math.abs(c12 / antes - 1) * 100)} ${c12 >= antes ? "acima" : "abaixo"} dos doze meses anteriores. Foram dissolvidas **${num(d12)}**.` },
    { destaque: String(max.ano), texto: `Ano com mais empresas constituídas desde ${anos[0].ano}: **${num(max.v)}**.` },
    { destaque: pct(tot.at(-1)!, 0), texto: `das empresas criadas em ${s.nascidas} continuavam ativas em ${s.ultimo}. No primeiro ano ficaram ativas ${pct(tot[0], 0)}.` },
    { destaque: pct((ultimos12(set[0].constituidas) / c12) * 100, 0), texto: `das empresas constituídas nos últimos doze meses pertencem à atividade **${set[0].nome.toLowerCase()}**, a mais frequente. Segue‑se ${set[1].nome.toLowerCase()}, com ${pct((ultimos12(set[1].constituidas) / c12) * 100, 0)}.` },
    { destaque: num(terra[0].v), texto: `Empresas constituídas em **${nomes[terra[0].c]}**, o concelho com mais constituições. Seguem‑se ${nomes[terra[1].c]} (${num(terra[1].v)}) e ${nomes[terra[2].c]} (${num(terra[2].v)}).` },
    { destaque: num(i.slice(-4).reduce((a, b) => a + b, 0)), texto: `Insolvências decretadas nos últimos quatro trimestres. Nos quatro anteriores foram **${num(i.slice(-8, -4).reduce((a, b) => a + b, 0))}**.` },
    ...(s.ativas[ult] ? [{ destaque: `${num(s.ativas[ult] / 1e6, 2)} milhões`, texto: `Empresas ativas em ${ult}, incluindo empresários em nome individual e trabalhadores independentes.` }] : []),
  ];
}
