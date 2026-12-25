import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { CompararTerritorios } from "@/components/CompararTerritorios";
import { Pagina } from "@/components/Pagina";
import { indicadoresParaComparar, territoriosParaComparar } from "@/lib/comparar";

import { cartaoCompararDistritos } from "@/lib/cartoes/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Comparar distritos",
  description: "Até quatro distritos ou regiões autónomas lado a lado, com os mesmos indicadores oficiais do INE e o valor do país.",
  alternates: { canonical: "/distritos/comparar" },
};

export default async function PaginaCompararDistritos() {
  const cartao = cartaoCompararDistritos();
  return (
    <Pagina>
      <div className="pagina-territorio">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/distritos">Distritos</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="comparar-territorios" tamanho={72} classe="tema-icone" />
          <h1>Comparar distritos</h1>
          <p className="tema-resumo">
            Dois, três ou quatro distritos (ou regiões autónomas) lado a lado, com os mesmos indicadores do INE, o valor mais recente de cada um e o valor do país.
          </p>
        </header>
        <CompararTerritorios tipo="distrito" opcoes={await territoriosParaComparar("distrito")} indicadores={indicadoresParaComparar("distrito")} />
      </div>
    </Pagina>
  );
}
