import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Emissoes } from "@/components/emissoes/Emissoes";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { cartaoEmissoes } from "@/lib/cartoes/dinheiro";
import { dadosEmissoes } from "@/lib/emissoes";
import { dataLonga } from "@/lib/periodos";

import "@/components/graficos/graficos.css";
import "./emissoes.css";

export const metadata: Metadata = {
  title: "Emissões industriais de CO₂ em Portugal, por instalação",
  description: "Emissões verificadas de cada central elétrica, fábrica, refinaria e companhia aérea portuguesa desde 2008, no mapa e em cada ano, segundo a Comissão Europeia.",
  alternates: { canonical: "/emissoes-industriais" },
};

export default function EmissoesIndustriais() {
  const d = dadosEmissoes();
  if (!d) notFound();
  return (
    <Pagina>
      <div className="pagina-emissoes">
        <div>
          <div className="caminho-linha">
            <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link></nav>
            <PartilharPagina cartao={cartaoEmissoes(d)} />
          </div>
          <header className="tema-cabeca">
            <IconeTema tema="emissoes-industriais" tamanho={72} classe="tema-icone" />
            <h1>Emissões industriais</h1>
            <p className="tema-resumo">Emissões de CO₂ de cada central elétrica, fábrica, refinaria e companhia aérea, em cada ano desde {d.anos[0]}. <Info sobre="estes valores">
                São as emissões verificadas das instalações abrangidas pelo comércio europeu de licenças de emissão: as grandes consumidoras de energia, a aviação (os voos dentro do Espaço Económico Europeu das companhias registadas em Portugal) e, desde 2024, os
                navios. As restantes emissões do país, como as dos automóveis, das habitações e da agricultura, não estão incluídas. A posição de algumas instalações é a da localidade, que pode ficar a poucos quilómetros do local exato.
              </Info>
            </p>
          </header>
        </div>
        <Emissoes dados={d} />
        <p className="parlamento-nota nota-fim">Fonte: Comissão Europeia, <a href={d.pagina}>Registo da União</a>; Agência Portuguesa do Ambiente (localização). Lido a {dataLonga(d.atualizado.slice(0, 10))}. O total do país está em <Link href="/temas/energia-e-ambiente">Energia e ambiente</Link>.</p>
      </div>
    </Pagina>
  );
}
