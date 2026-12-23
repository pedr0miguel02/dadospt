import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Natal } from "@/components/contratos/natal/Natal";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoNatal } from "@/lib/cartoes/politica";
import { dadosContratos } from "@/lib/contratos";
import { analiseNatal, dadosNatal } from "@/lib/natal";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "../../parlamento/parlamento.css";
import "../contratos.css";
import "./natal.css";

export const metadata: Metadata = {
  title: "Quanto custa o Natal: luzes, festas e cabazes nos contratos públicos",
  description: "O que o Estado e as autarquias contratam para o Natal desde 2012: iluminações, animação, cabazes, prendas e almoços, em cada concelho, com a entidade, a empresa, o valor e a ligação a cada contrato.",
  alternates: { canonical: "/contratos/natal" },
};

export default async function ContratosNatal() {
  const d = await dadosNatal();
  if (!d || !d.n) notFound();
  const lista = await concelhos(), cartao = await cartaoNatal(), u = d.epocas.length - 1, todos = dadosContratos()?.anos ?? [];
  const nomes = lista.filter((c) => d.porConcelho[c.codigo]).map((c) => [c.codigo, c.nome] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], "pt"));
  const n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }), [a0, a1] = [todos.find((a) => a.ano === 2012), todos.find((a) => a.ano === d.epocas[u])];
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-contratos pagina-natal">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/contratos">Contratos públicos</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <h1>Quanto custa o Natal</h1>
          <p className="tema-resumo">As luzes nas ruas, as pistas de gelo, os cabazes e os almoços: o que o Estado e as autarquias contratam para o Natal, desde 2012.</p>
          <p className="parlamento-nota">Contratos publicados no Portal BASE até {dataLonga(d.ate)}. Valores sem IVA. O fogo de artifício e os concertos de 31 de dezembro estão em <Link href="/contratos/passagem-de-ano">Quanto custa a meia-noite</Link>.</p>
        </header>

        <Natal epocas={d.epocas} totais={d.totais} inicial={d.pais.epocas[d.epocas[u]]} desde={d.pais.desde} nomes={nomes} dias={d.dias} comDia={d.comDia} ate={d.ate} />

        <section className="parlamento-seccao" aria-labelledby="nat-analise">
          <TituloSeccao id="nat-analise">Em resumo<Info sobre="esta análise">Frases escritas automaticamente a partir dos registos do BASE, com regras fixas.</Info></TituloSeccao>
          <Analise itens={await analiseNatal(d)} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
        </section>

        <p className="parlamento-fonte">
          <span>
            Fonte: <a href={d.url} rel="noopener">IMPIC, contratos públicos do Portal BASE, em dados.gov.pt</a>. Entram os contratos com a palavra
            Natal no objeto, sem os exames pré-natais, as férias e as refeições escolares. As compras mais pequenas, por ajuste direto
            simplificado, não têm de ser publicadas.{a0 && a1 && ` O Portal BASE também tem hoje mais contratos de todos os tipos: ${n(a0.n)} em 2012 e ${n(a1.n)} em ${a1.ano}.`} Cada linha abre o contrato no BASE.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
