/** Os cartões para partilhar das páginas do relevo e das áreas protegidas. */
import type { CartaoPartilha } from "@/lib/cartaoPartilha";

const n0 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 });

export function cartaoRelevo(montes: { nome: string; h: number; ilha: boolean }[]): CartaoPartilha {
  const l = [...montes].sort((a, b) => b.h - a.h).slice(0, 10);
  return {
    titulo: "Os pontos mais altos de Portugal",
    subtitulo: "As serras do continente e as ilhas, pela altitude do ponto mais alto.",
    fonte: "Fontes: Copernicus, DGT, Turismo de Portugal, SREA e DREM",
    endereco: "lusometro.pt/relevo",
    ficheiro: "relevo-de-portugal",
    visual: { tipo: "barras", itens: l.map((m) => ({ nome: m.ilha ? `Ilha ${m.nome === "Madeira" || m.nome === "Terceira" ? "da" : m.nome === "Pico" || m.nome === "Faial" ? "do" : "de"} ${m.nome}` : m.nome, valor: m.h, texto: `${n0(m.h)} m` })) },
  };
}

export function cartaoAreasProtegidas(linhas: { codigo: string; nome: string; valor: number }[], total: number, parte: number): CartaoPartilha {
  return {
    titulo: "Que parte de cada concelho é área protegida",
    subtitulo: `As ${total} áreas da rede nacional ocupam ${parte.toLocaleString("pt-PT", { maximumFractionDigits: 1 })} % do continente.`,
    fonte: "Fontes: ICNF, IFCN, Copernicus e DGT",
    endereco: "lusometro.pt/areas-protegidas",
    ficheiro: "areas-protegidas",
    visual: { tipo: "mapa", nivel: "concelho", linhas, unidade: "%", casas: 0, coluna: "Área protegida", continente: true, semValor: "Sem áreas protegidas" },
  };
}
