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
  title: "Preços na Europa: quanto custam as mesmas coisas em cada país",
  description: "Alimentos, restaurantes, roupa, carros, eletricidade e outros produtos: quanto custam em Portugal e em mais 30 países da Europa, com a média da União igual a 100.",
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
          <h1>Quanto custam as coisas na Europa</h1>
          <p className="tema-resumo">
            O mesmo cabaz em Portugal e em mais 30 países, produto a produto, com a média da União igual a 100.
            <Info sobre="estes valores">
              São índices do nível de preços: 90 quer dizer que as mesmas coisas custam menos 10 % do que na média da União; 110, mais 10 %. Já têm em conta os impostos e, fora da zona euro, os câmbios. Comparam
              preços, não o que se ganha em cada país. Produto a produto, a tabela atual do Eurostat começa em {d.anos[0]}.
            </Info>
          </p>
        </header>
        <PrecosEuropa
          dados={d} paises={PAISES_PRECOS}
          frases={<section aria-labelledby="prc-frases"><TituloSeccao id="prc-frases">O que os preços dizem</TituloSeccao><Analise itens={analisePrecos(d)} /></section>}
        />
        <p className="parlamento-nota nota-fim">
          Fonte: Eurostat, <a href={d.url}>índices do nível de preços</a>. Lido a {dataLonga(d.atualizado.slice(0, 10))}. Os rendimentos de cada país estão em <Link href="/europa">Portugal na Europa</Link>.
        </p>
      </div>
    </Pagina>
  );
}
