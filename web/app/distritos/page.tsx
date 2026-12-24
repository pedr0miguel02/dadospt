import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { ExplorarTerritorio } from "@/components/ExplorarTerritorio";
import { IrParaTerritorio } from "@/components/IrParaTerritorio";
import { Pagina } from "@/components/Pagina";
import { DISTRITOS, indicadoresTerritorio } from "@/lib/territorio";

import { cartaoDistritos } from "@/lib/cartoes/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Distritos",
  description: "Os 18 distritos e as regiões autónomas dos Açores e da Madeira em números: indicadores oficiais do INE por distrito, num mapa, e a página de cada distrito.",
  alternates: { canonical: "/distritos" },
};

export default function Distritos() {
  const cartao = cartaoDistritos();
  const lista = indicadoresTerritorio("distritos");
  return (
    <Pagina>
      <div className="pagina-europa pagina-territorio">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <div className="territorio-abertura">
          <header className="tema-cabeca">
            <IconeTema tema="capital" tamanho={72} classe="tema-icone" />
            <h1>Distritos</h1>
            <p className="tema-resumo">
              {lista.length} indicadores com o valor de cada um dos 18 distritos e das regiões autónomas. Escolha um indicador
              para ver o mapa, ou um distrito para ver todos os seus valores e os seus concelhos.
            </p>
            <p className="perfil-comparar"><Link href="/distritos/comparar">Comparar dois distritos lado a lado</Link></p>
          </header>
          <IrParaTerritorio
            rotulo="Distrito"
            tipo="distrito"
            opcoes={DISTRITOS.map((d) => ({ valor: d.slug, rotulo: d.nome, grupo: d.codigo > "18" ? "Regiões autónomas" : "Continente" }))}
          />
        </div>
        <ExplorarTerritorio tipo="distritos" indicadores={lista} />
      </div>
    </Pagina>
  );
}
