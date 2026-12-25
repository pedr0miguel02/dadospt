import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { CompararTerritorios } from "@/components/CompararTerritorios";
import { Pagina } from "@/components/Pagina";
import { indicadoresParaComparar, territoriosParaComparar } from "@/lib/comparar";

import { cartaoCompararConcelhos } from "@/lib/cartoes/territorio";
import { concelhos as todosOsConcelhos } from "@/lib/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Comparar concelhos",
  description: "Até quatro concelhos lado a lado, com os mesmos indicadores oficiais do INE e o valor do país: população, habitação, rendimentos, saúde, educação e mais.",
  alternates: { canonical: "/concelhos/comparar" },
};

export default async function PaginaCompararConcelhos() {
  const cartao = cartaoCompararConcelhos(await todosOsConcelhos());
  return (
    <Pagina>
      <div className="pagina-territorio">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/concelhos">Concelhos</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="comparar-territorios" tamanho={72} classe="tema-icone" />
          <h1>Comparar concelhos</h1>
          <p className="tema-resumo">
            Dois, três ou quatro concelhos lado a lado, com os mesmos indicadores do INE, o valor mais recente de cada um e o valor do país.
          </p>
        </header>
        <CompararTerritorios tipo="concelho" opcoes={await territoriosParaComparar("concelho")} indicadores={indicadoresParaComparar("concelho")} />
      </div>
    </Pagina>
  );
}
