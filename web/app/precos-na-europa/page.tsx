import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { PrecosEuropa } from "@/components/precos/PrecosEuropa";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoPrecosEuropa } from "@/lib/cartoes/dinheiro";
import { dataLonga } from "@/lib/periodos";
import { analisePrecos, dadosPrecosEuropa, PAISES_PRECOS } from "@/lib/precosEuropa";

import "./precos.css";

export const metadata: Metadata = {
  title: "Preços na Europa: nível de preços em cada país",
  description: "Nível de preços de alimentos, restaurantes, vestuário, automóveis, eletricidade e outros produtos em Portugal e em mais 30 países da Europa, com a média da União Europeia igual a 100.",
  alternates: { canonical: "/precos-na-europa" },
};

export default function PaginaPrecosNaEuropa() {
  const d = dadosPrecosEuropa();
  if (!d) notFound();
  return (
    <Pagina>
      <div className="pagina-precos">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/europa">Europa</Link></nav>
          <PartilharPagina cartao={cartaoPrecosEuropa(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="precos-na-europa" tamanho={72} classe="tema-icone" />
          <h1>Preços na Europa</h1>
          <p className="tema-resumo">Nível de preços dos mesmos produtos em Portugal e em mais 30 países, com a média da União Europeia igual a 100. <Info sobre="estes valores">
              São índices do nível de preços: um valor de 90 significa que os mesmos produtos custam menos 10 % do que na média da União; 110 significa mais 10 %. Incluem os impostos e, fora da zona euro, as taxas de câmbio. Comparam preços e não rendimentos. Para cada produto, a tabela atual do Eurostat começa em {d.anos[0]}.
            </Info>
          </p>
        </header>
        <PrecosEuropa
          dados={d} paises={PAISES_PRECOS}
          frases={<section aria-labelledby="prc-frases"><TituloSeccao id="prc-frases">Principais resultados</TituloSeccao><Analise itens={analisePrecos(d)} /></section>}
        />
        <p className="parlamento-nota nota-fim">
          Fonte: Eurostat, <a href={d.url}>índices do nível de preços</a>. Lido a {dataLonga(d.atualizado.slice(0, 10))}. Os rendimentos de cada país estão em <Link href="/europa">Portugal na Europa</Link>.
        </p>
      </div>
    </Pagina>
  );
}
