import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { Hoje } from "@/components/hoje/Hoje";
import { Pagina } from "@/components/Pagina";
import { pacoteHoje } from "@/lib/hoje";

import "./hoje.css";

import { cartaoHoje } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Hoje em Portugal",
  description: "O dia de hoje em Portugal nos dados oficiais: o Sol e a Lua, o tempo previsto e medido, os avisos do IPMA, os feriados, o que as fontes publicaram, os preços nos postos, as albufeiras, a qualidade do ar e os números que mudam todos os dias.",
  alternates: { canonical: "/hoje" },
};

export default async function PaginaHoje() {
  const pacote = await pacoteHoje();
  const cartao = cartaoHoje(pacote);
  return (
    <Pagina>
      <div className="pagina-hoje">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <Hoje pacote={pacote} />
        <footer className="hj-fontes">
          <p>
            Fontes: IPMA (previsão, observações das estações, avisos, perigo de incêndio rural, índice ultravioleta e sismos), Observatório
            Naval dos Estados Unidos (Sol e Lua em Lisboa), Código do Trabalho e deliberações municipais (feriados), Assembleia da República
            (agenda e votações), Diário da República (atos da 1.ª série), Direção-Geral de Energia e Geologia (preços nos postos), Agência
            Portuguesa do Ambiente (albufeiras, qualidade do ar e, no verão, águas balneares, com o INE), as bases de dados do INE, do
            Eurostat e do Banco de Portugal e a fonte de cada indicador. As horas são as de Portugal continental.
          </p>
        </footer>
      </div>
    </Pagina>
  );
}
