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
  title: "Quem governou Portugal: todos os chefes do Governo desde 1820",
  description: "Os chefes do Governo de Portugal desde a revolução liberal: quem foram, em que dias, quanto tempo estiveram no cargo e quantas vezes voltaram, da monarquia à democracia. Escolha um dia e veja quem governava.",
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
          <h1>Dois séculos de governos</h1>
          <p className="tema-resumo">Todos os chefes do Governo de Portugal desde a revolução de 1820, dia a dia: da monarquia à República, da ditadura à democracia.</p>
        </header>

        <Chefes hoje={d.hoje} mandatos={d.mandatos} regimes={d.regimes} pessoas={d.pessoas} />

        <section className="parlamento-seccao" aria-labelledby="chf-analise">
          <TituloSeccao id="chf-analise">Em resumo<Info sobre="esta análise">Frases escritas automaticamente a partir das datas da lista, com regras fixas.</Info></TituloSeccao>
          <Analise itens={analiseChefes(d)} />
          <p className="parlamento-nota">Fonte: Portal do Governo.</p>
        </section>

        <p className="parlamento-fonte">
          <span>
            Fonte: <a href={d.url} rel="noopener">Portal do Governo, Chefes do Governo desde 1821</a>. Os governos desde 1974, com os partidos, os
            Presidentes da República e a Assembleia, estão em <Link href="/eleicoes/democracia">Desde o 25 de Abril</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
