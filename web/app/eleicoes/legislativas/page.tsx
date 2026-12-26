import type { Metadata } from "next";

import { PaginaNacional } from "@/components/eleicoes/PaginaNacional";

export const metadata: Metadata = {
  title: "Eleições legislativas",
  description: "Resultados de todas as eleições para a Assembleia da República, desde a Constituinte de 1975: votos, percentagens, mandatos, participação e abstenção no país, em cada círculo, concelho e freguesia, com mapa e evolução.",
  alternates: { canonical: "/eleicoes/legislativas" },
};

export default function PaginaLegislativas() {
  return (
    <PaginaNacional
      tipo="legislativas"
      titulo="Eleições legislativas"
      resumo={(n, p) => `As ${n} eleições para a Assembleia da República desde ${p}, incluindo a da Assembleia Constituinte: votos, percentagens e mandatos de cada candidatura, no país, em cada círculo eleitoral, em cada concelho e em cada freguesia.`}
    />
  );
}
