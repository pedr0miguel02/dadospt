import type { Metadata } from "next";

import { PaginaNacional } from "@/components/eleicoes/PaginaNacional";

export const metadata: Metadata = {
  title: "Eleições europeias",
  description: "Resultados de todas as eleições para o Parlamento Europeu em Portugal, desde 1987: votos, percentagens, mandatos, participação e abstenção no país, em cada distrito, concelho e freguesia, com mapa e evolução.",
  alternates: { canonical: "/eleicoes/europeias" },
};

export default function PaginaEuropeias() {
  return (
    <PaginaNacional
      tipo="europeias"
      titulo="Eleições europeias"
      resumo={(n, p) => `As ${n} eleições para o Parlamento Europeu em Portugal desde ${p}: votos, percentagens e deputados eleitos de cada lista, no país, em cada distrito, em cada concelho e em cada freguesia.`}
    />
  );
}
