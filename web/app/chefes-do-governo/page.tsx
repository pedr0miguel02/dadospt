import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Chefes } from "@/components/chefes/Chefes";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoChefes } from "@/lib/cartoes/politica";
import { analiseChefes, dadosChefes } from "@/lib/chefes";

import "../parlamento/parlamento.css";
import "./chefes.css";

export const metadata: Metadata = {
  title: "Chefes do Governo de Portugal desde 1820",
  description: "Lista de todos os chefes do Governo de Portugal desde 1820, com as datas, o tempo no cargo e o número de mandatos. Escolha um dia para ver o titular do cargo.",
  alternates: { canonical: "/chefes-do-governo" },
};

export default function ChefesDoGoverno() {
  const d = dadosChefes();
  if (!d) notFound();
  const cartao = cartaoChefes();
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-chefes">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <Link href="/eleicoes">Política</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="chefes" tamanho={72} classe="tema-icone" />
          <h1>Chefes do Governo desde 1820</h1>
          <p className="tema-resumo">Todos os chefes do Governo de Portugal desde a revolução de 1820, com as datas de cada mandato e o tempo no cargo.</p>
        </header>

        <Chefes hoje={d.hoje} mandatos={d.mandatos} regimes={d.regimes} pessoas={d.pessoas} />

        <section className="parlamento-seccao" aria-labelledby="chf-analise">
          <TituloSeccao id="chf-analise">Principais resultados<Info sobre="esta análise">Textos gerados automaticamente a partir das datas da lista, com regras fixas.</Info></TituloSeccao>
          <Analise itens={analiseChefes(d)} />
          <p className="parlamento-nota">Fonte: Portal do Governo.</p>
        </section>

        <p className="parlamento-fonte">
          <span>
            Fonte: <a href={d.url} rel="noopener">Portal do Governo, Chefes do Governo desde 1821</a>. Os governos desde 1974, com os partidos, os
            Presidentes da República e a Assembleia, estão em <Link href="/eleicoes/democracia">Democracia desde 1974</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
