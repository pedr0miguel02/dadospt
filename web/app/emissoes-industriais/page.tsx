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
  title: "Emissões industriais: que fábricas e centrais emitem mais CO₂",
  description: "As emissões verificadas de cada central elétrica, fábrica, refinaria e companhia aérea portuguesa desde 2008, no mapa e ano a ano, segundo a Comissão Europeia.",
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
            <p className="tema-resumo">
              O CO₂ de cada central, fábrica, refinaria e companhia aérea, ano a ano desde {d.anos[0]}.
              <Info sobre="estes valores">
                São as emissões verificadas das instalações abrangidas pelo comércio europeu de licenças de emissão: as grandes consumidoras de energia, a aviação (os voos dentro do Espaço Económico Europeu das companhias registadas em Portugal) e, desde 2024, os
                navios. O resto das emissões do país, como a dos carros, das casas e da agricultura, não entra. O lugar de algumas instalações é o da localidade, e por isso há pontos a poucos quilómetros do sítio exato.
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
