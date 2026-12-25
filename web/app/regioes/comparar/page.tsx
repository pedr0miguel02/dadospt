import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { CompararTerritorios } from "@/components/CompararTerritorios";
import { Pagina } from "@/components/Pagina";
import { indicadoresParaComparar, territoriosParaComparar } from "@/lib/comparar";

import { cartaoRegioes } from "@/lib/cartoes/territorio";
import { regioesNuts3 } from "@/lib/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Comparar regiões",
  description: "Até quatro sub-regiões NUTS III lado a lado, com os mesmos indicadores oficiais do INE e o valor do país.",
  alternates: { canonical: "/regioes/comparar" },
};

export default async function PaginaCompararRegioes() {
  const cartao = cartaoRegioes(new Map((await regioesNuts3()).map((r) => [r.codigo, r.nome])), "lusometro.pt/regioes/comparar");
  return (
    <Pagina>
      <div className="pagina-territorio">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/regioes">Regiões</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="comparar-territorios" tamanho={72} classe="tema-icone" />
          <h1>Comparar regiões</h1>
          <p className="tema-resumo">
            Duas, três ou quatro sub-{"\u2060"}regiões (NUTS III, a divisão de 2024) lado a lado, com os mesmos indicadores do INE, o valor mais recente de cada uma e o valor do país.
          </p>
        </header>
        <CompararTerritorios tipo="regiao" opcoes={await territoriosParaComparar("regiao")} indicadores={indicadoresParaComparar("regiao")} />
      </div>
    </Pagina>
  );
}
