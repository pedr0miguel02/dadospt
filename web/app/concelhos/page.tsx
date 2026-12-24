import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { ExplorarTerritorio } from "@/components/ExplorarTerritorio";
import { IrParaTerritorio } from "@/components/IrParaTerritorio";
import { MeusConcelhos } from "@/components/MeusConcelhos";
import { Pagina } from "@/components/Pagina";
import { concelhos, DISTRITOS, indicadoresTerritorio } from "@/lib/territorio";

import { cartaoConcelhos } from "@/lib/cartoes/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Concelhos",
  description: "Os 308 concelhos de Portugal em números: indicadores oficiais do INE com o valor de cada concelho, num mapa, e a página de cada concelho com todos os seus valores.",
  alternates: { canonical: "/concelhos" },
};

export default async function Concelhos() {
  const lista = indicadoresTerritorio("concelhos");
  const cs = await concelhos();
  const cartao = cartaoConcelhos(cs);
  const nomeDistrito = new Map(DISTRITOS.map((d) => [d.codigo, d.nome]));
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
            <IconeTema tema="concelhos" tamanho={72} classe="tema-icone" />
            <h1>Concelhos</h1>
            <p className="tema-resumo">
              {lista.length} indicadores com o valor de cada um dos 308 concelhos, tal como o INE os publica. Escolha um
              indicador para ver o mapa, ou um concelho para ver todos os seus valores.
            </p>
          </header>
          <IrParaTerritorio
            rotulo="Concelho"
            tipo="concelho"
            opcoes={cs.map((c) => ({ valor: c.slug, rotulo: c.nome, grupo: nomeDistrito.get(c.distrito) ?? "" }))
              .sort((a, b) => a.grupo.localeCompare(b.grupo, "pt") || a.rotulo.localeCompare(b.rotulo, "pt"))}
          />
        </div>
        <MeusConcelhos />
        <ExplorarTerritorio tipo="concelhos" indicadores={lista} />
      </div>
    </Pagina>
  );
}
