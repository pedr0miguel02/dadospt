import type { CartaoPartilha } from "../cartaoPartilha";
import { curtoDe, type DadosContasPartidos } from "../contasPartidos";
import { euros } from "../euros";
import { partido } from "../partidos";

/** A imagem para partilhar a página das contas dos partidos. */
export function cartaoContasPartidos(d: DadosContasPartidos): CartaoPartilha {
  const u = d.anos.at(-1)!, l = d.partidos.filter((p) => p.contas[u]).sort((a, b) => b.contas[u].R - a.contas[u].R).slice(0, 12), COR: Record<string, string> = { pcp: "cdu" };
  return {
    titulo: `Rendimentos dos partidos em ${u}`,
    subtitulo: "Total dos rendimentos do ano nas contas que cada partido entregou. Os 12 valores mais altos.",
    fonte: "Fonte: Entidade das Contas e Financiamentos Políticos",
    endereco: "lusometro.pt/contas-dos-partidos",
    ficheiro: "contas-dos-partidos",
    visual: { tipo: "barras", itens: l.map((p) => ({ nome: curtoDe(p), valor: p.contas[u].R, texto: euros(p.contas[u].R), cor: partido(COR[p.id] ?? p.id).claro })) },
  };
}
