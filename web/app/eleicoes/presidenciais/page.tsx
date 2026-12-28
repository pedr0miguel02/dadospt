import type { Metadata } from "next";

import { PaginaNacional } from "@/components/eleicoes/PaginaNacional";

export const metadata: Metadata = {
  title: "Eleições presidenciais",
  description: "Resultados de todas as eleições para Presidente da República desde 1976: votos e percentagens de cada candidato, no país e em cada distrito, concelho e freguesia.",
  alternates: { canonical: "/eleicoes/presidenciais" },
};

export default function PaginaPresidenciais() {
  return (
    <PaginaNacional
      tipo="presidenciais"
      titulo="Eleições presidenciais"
      resumo={(n, p) => `Todas as eleições para Presidente da República desde ${p} (${n} votações, com as duas voltas de 1986 e de 2026): votos e percentagens de cada candidato, no país, em cada distrito, em cada concelho e em cada freguesia.`}
    />
  );
}
