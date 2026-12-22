/** Os cartões para partilhar das páginas de educação, saúde e justiça. */
import type { CartaoPartilha } from "@/lib/cartaoPartilha";
import { pontos } from "@/lib/cursos";
import type { DadosCursos } from "@/lib/cursosTipos";

const n1 = (v: number) => v.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function cartaoCursos(d: DadosCursos): CartaoPartilha {
  const k = d.anos.length - 1, l = pontos(d).filter((p) => p.notas[k] !== null).sort((a, b) => b.notas[k]! - a.notas[k]!).slice(0, 10);
  return {
    titulo: `Os cursos com a nota de entrada mais alta em ${d.anos[k]}`,
    subtitulo: "Nota média de quem entrou pelo concurso nacional de acesso, de 0 a 20.",
    fonte: "Fonte: DGEEC, InfoCursos",
    endereco: "lusometro.pt/cursos-superiores",
    ficheiro: `cursos-superiores-${d.anos[k]}`,
    visual: { tipo: "barras", itens: l.map((p) => ({ nome: `${p.nome}, ${d.escolas[p.escola][0].replace("Universidade", "Univ.").replace("Instituto Politécnico", "IP")}`, valor: p.notas[k]!, texto: n1(p.notas[k]!) })) },
  };
}
