import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { ExplorarTerritorio } from "@/components/ExplorarTerritorio";
import { Pagina } from "@/components/Pagina";
import { indicadoresTerritorio } from "@/lib/territorio";

import { cartaoRegioes } from "@/lib/cartoes/territorio";
import { regioesNuts3 } from "@/lib/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Regiões",
  description: "As regiões NUTS II e as sub-regiões NUTS III de Portugal em números: indicadores oficiais do INE por região, num mapa.",
  alternates: { canonical: "/regioes" },
};

export default async function Regioes() {
  const cartao = cartaoRegioes(new Map((await regioesNuts3()).map((r) => [r.codigo, r.nome])));
  const lista = indicadoresTerritorio("regioes");
  return (
    <Pagina>
      <div className="pagina-europa pagina-territorio">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <h1>Regiões</h1>
          <p className="tema-resumo">
            {lista.length} indicadores que o INE publica por região NUTS II ou por sub-região NUTS III, as divisões usadas nas
            estatísticas regionais da União Europeia. Escolha um indicador para ver o mapa.
          </p>
          <p className="perfil-comparar"><Link href="/regioes/comparar">Comparar duas regiões lado a lado</Link></p>
        </header>
        <ExplorarTerritorio tipo="regioes" indicadores={lista} />
      </div>
    </Pagina>
  );
}
