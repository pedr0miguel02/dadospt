import type { Metadata } from "next";

import "@/app/historias/historias.css";
import "@/components/globo/globo.css";
import "./comercioMundo.css";

import { Balanca } from "@/components/comerciomundo/Balanca";
import { Comercio } from "@/components/comerciomundo/Comercio";
import { Concelhos } from "@/components/comerciomundo/Concelhos";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { cartaoComercioMundo } from "@/lib/cartoes/mundo";
import { dadosComercioMundo } from "@/lib/comercioMundo";
import { concelhos } from "@/lib/territorio";

export const metadata: Metadata = {
  title: "Exportações e importações de bens de Portugal",
  description: "Exportações e importações de bens de Portugal desde 1988, por produto e por país, e exportações de cada concelho.",
  alternates: { canonical: "/comercio-com-o-mundo" },
};

export default async function ComercioComOMundo() {
  const d = dadosComercioMundo(), nomes = Object.fromEntries((await concelhos()).map((c) => [c.codigo, c.nome]));
  const eurostat = <>Fonte: Eurostat, <a href="https://ec.europa.eu/eurostat/databrowser/view/ds-045409/legacyMultiFreq/table?lang=en">Comext</a>, com os dados do INE. O Lusómetro agrupou os capítulos em {d.familias.length} produtos com nomes correntes</>;
  return (
    <Pagina>
      <div className="pagina-comercio-mundo">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/comercio-externo">Comércio externo</Link></nav>
          <PartilharPagina cartao={cartaoComercioMundo(d)} />
        </div>
        <Comercio anos={d.anos} total={d.total} familias={d.familias} paises={d.paises} fonte={eurostat}>
          <h1 id="vc-titulo">Comércio internacional de bens</h1>
          <p className="vc-intro">Cada barra é um produto e a largura é proporcional ao valor. Passe o rato ou toque para ver os detalhes.<Info sobre="o que conta">Inclui todos os bens que atravessam a fronteira, a preços de cada ano. Não inclui os serviços. As exportações incluem {Math.round(d.bordo).toLocaleString("pt-PT", { useGrouping: "always" })} milhões de euros de combustível e mantimentos para navios e aviões estrangeiros.</Info></p>
        </Comercio>
        <Balanca anos={d.anos} total={d.total} fonte={eurostat} />
        <Concelhos ano={d.anoConcelhos} concelhos={d.concelhos} produtos={d.produtos} nomes={nomes} situado={d.situado} fonte={<>Fonte: INE, <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0012347&contexto=bd&selTab=tab2">Estatísticas do comércio internacional de bens</a>, {d.anoConcelhos}</>} />
        <p className="vc-mais">A produção, o consumo e a importação de alimentos estão em <Link href="/do-campo-a-mesa">Produção e consumo de alimentos</Link>.</p>
      </div>
    </Pagina>
  );
}
