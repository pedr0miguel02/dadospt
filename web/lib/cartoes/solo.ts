import type { CartaoPartilha } from "../cartaoPartilha";
import { type ConcelhosSolo, type DadosSolo, soma } from "../ocupacaoSolo";

/** A imagem para partilhar a página da ocupação do solo: a parte de cada concelho ocupada por florestas. */
export function cartaoOcupacaoSolo(d: DadosSolo, por: ConcelhosSolo, nomes: Record<string, { nome: string }>): CartaoPartilha {
  const u = d.series.s2.anos.at(-1)!;
  return {
    titulo: `Área ocupada por florestas em ${u}`,
    subtitulo: "Percentagem da área de cada concelho de Portugal continental ocupada por florestas.",
    fonte: "Fonte: Direção-Geral do Território, Carta de Uso e Ocupação do Solo",
    endereco: "lusometro.pt/ocupacao-do-solo",
    ficheiro: "ocupacao-do-solo",
    visual: { tipo: "mapa", nivel: "concelho", linhas: por.concelhos.map((c) => { const v = c[5].at(-1)!; return { codigo: c[0], nome: nomes[c[0]].nome, valor: (v[4] / soma(v)) * 100 }; }), unidade: "%", casas: 1, coluna: "Florestas" },
  };
}
