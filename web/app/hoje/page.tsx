import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { Hoje } from "@/components/hoje/Hoje";
import { Pagina } from "@/components/Pagina";
import { pacoteHoje } from "@/lib/hoje";

import "./hoje.css";

export const metadata: Metadata = {
  title: "Hoje em Portugal",
  description: "O dia de hoje em Portugal nos dados oficiais: nascer e pôr do Sol, a Lua, a previsão do tempo nas capitais de distrito, os avisos do IPMA, os feriados, os números que mudam todos os dias e as publicações das fontes.",
  alternates: { canonical: "/hoje" },
};

export default async function PaginaHoje() {
  const pacote = await pacoteHoje();
  return (
    <Pagina>
      <div className="pagina-hoje">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
        </nav>
        <Hoje pacote={pacote} />
        <footer className="hj-fontes">
          <p>
            Fontes: IPMA (previsão, avisos, perigo de incêndio rural, índice ultravioleta e sismos), Observatório Naval dos Estados Unidos
            (Sol e Lua em Lisboa), Código do Trabalho e deliberações municipais (feriados), Assembleia da República (agenda e votações),
            Diário da República (atos da 1.ª série), INE com dados da Agência Portuguesa do Ambiente (águas balneares, no verão) e a fonte
            de cada indicador. As horas são as de Portugal continental.
          </p>
        </footer>
      </div>
    </Pagina>
  );
}
