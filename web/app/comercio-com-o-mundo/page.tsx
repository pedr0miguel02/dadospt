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
  title: "O que Portugal vende e compra ao mundo",
  description: "Carros, medicamentos, roupa, combustíveis, azeite: tudo o que Portugal exporta e importa, produto a produto e país a país, desde 1988, e o que cada concelho vende ao estrangeiro.",
  alternates: { canonical: "/comercio-com-o-mundo" },
};

export default async function ComercioComOMundo() {
  const d = dadosComercioMundo(), nomes = Object.fromEntries((await concelhos()).map((c) => [c.codigo, c.nome]));
  const eurostat = <>Fonte: Eurostat, <a href="https://ec.europa.eu/eurostat/databrowser/view/ds-045409/legacyMultiFreq/table?lang=en">Comext</a>, com os dados do INE. O Lusómetro juntou os capítulos em {d.familias.length} produtos com nomes correntes</>;
  return (
    <Pagina>
      <div className="pagina-comercio-mundo">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/comercio-externo">Comércio externo</Link></nav>
          <PartilharPagina cartao={cartaoComercioMundo(d)} />
        </div>
        <Comercio anos={d.anos} total={d.total} familias={d.familias} paises={d.paises} fonte={eurostat}>
          <h1 id="vc-titulo">O que Portugal vende e compra ao mundo</h1>
          <p className="vc-intro">Cada barra é um produto e a largura é o que vale. Passe o leitor por cima.<Info sobre="o que conta">São todos os bens que atravessam a fronteira, dos carros aos parafusos, a preços de cada ano. Os serviços não entram. As vendas incluem {Math.round(d.bordo).toLocaleString("pt-PT")} milhões de euros de combustível e mantimentos para navios e aviões estrangeiros.</Info></p>
        </Comercio>
        <Balanca anos={d.anos} total={d.total} fonte={eurostat} />
        <Concelhos ano={d.anoConcelhos} concelhos={d.concelhos} produtos={d.produtos} nomes={nomes} situado={d.situado} fonte={<>Fonte: INE, <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0012347&contexto=bd&selTab=tab2">Estatísticas do comércio internacional de bens</a>, {d.anoConcelhos}</>} />
        <p className="vc-mais">Quanto da comida é feita cá, o que vai no navio e de onde vem o que falta: está em <Link href="/do-campo-a-mesa">Do campo à mesa</Link>.</p>
      </div>
    </Pagina>
  );
}
