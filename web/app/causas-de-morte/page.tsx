import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { Causas } from "@/components/saude/Causas";
import { cartaoCausas } from "@/lib/cartoes/dinheiro";
import { dadosCausas } from "@/lib/causasMorte";
import { dataLonga } from "@/lib/periodos";

import "@/components/graficos/graficos.css";

export const metadata: Metadata = {
  title: "De que se morre em Portugal: causas de morte por idade",
  description: "Os óbitos de cada ano por causa, idade e sexo: coração, tumores, pulmões, demências, acidentes e o resto, com a evolução desde 2011, segundo o Eurostat.",
  alternates: { canonical: "/causas-de-morte" },
};

export default function CausasDeMorte() {
  const d = dadosCausas();
  if (!d) notFound();
  return (
    <Pagina>
      <div className="pagina-causas">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><Link href="/temas/saude">Saúde</Link></nav>
          <PartilharPagina cartao={cartaoCausas(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="causas-de-morte" tamanho={72} classe="tema-icone" />
          <h1>De que se morre</h1>
          <p className="tema-resumo">
            Os {d.total.anos.at(-1)!.toLocaleString("pt-PT", { useGrouping: "always" })} óbitos de residentes em {d.anos.at(-1)}, por causa e por idade.
            <Info sobre="as causas de morte">
              É a causa básica escrita no certificado de óbito, segundo a classificação internacional de doenças (CID-10). Mudanças na forma de codificar fazem saltar algumas séries: as demências, por exemplo, quase não apareciam antes de 2014. «Outras causas» é o total menos os
              grupos mostrados.
            </Info>
          </p>
        </header>
        <Causas dados={d} />
        <p className="parlamento-nota nota-fim">Fonte: <a href={d.url}>Eurostat</a>, com os dados do INE. Lido a {dataLonga(d.atualizado.slice(0, 10))}. Mais sobre a saúde em <Link href="/temas/saude">Saúde</Link>.</p>
      </div>
    </Pagina>
  );
}
