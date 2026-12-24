import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Associacoes, EducacaoAmbiental } from "@/components/ambiente/EducacaoAmbiental";
import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEducacaoAmbiental } from "@/lib/cartoes/pessoas";
import { analiseEducacaoAmbiental, dadosEducacaoAmbiental } from "@/lib/educacaoAmbiental";
import { dataHora } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "../parlamento/parlamento.css";
import "./educacao-ambiental.css";

export const metadata: Metadata = {
  title: "Onde a natureza se aprende: centros, museus e quintas para visitar",
  description: "Os centros de interpretação ambiental, de ciência viva, museus, parques e quintas pedagógicas de Portugal, num mapa e numa lista com horários e distância, e as associações de ambiente do registo nacional.",
  alternates: { canonical: "/educacao-ambiental" },
};

export default async function PaginaEducacaoAmbiental() {
  const d = dadosEducacaoAmbiental();
  if (!d) notFound();
  const lista = await concelhos(), nomes = new Map(lista.map((c) => [c.codigo, c.nome])), tem = new Set(d.equipamentos.map((e) => e.concelho)), cartao = cartaoEducacaoAmbiental(d.equipamentos);
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-educacao-ambiental">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <Link href="/meteorologia">Tempo e ambiente</Link>
          </nav>
          <PartilharPagina cartao={cartao} />
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="educacao-ambiental" tamanho={72} classe="tema-icone" />
          <h1>Onde a natureza se aprende</h1>
          <p className="tema-resumo">Centros de interpretação, museus, centros de ciência viva, parques e quintas pedagógicas para visitar, e as associações que trabalham pelo ambiente.</p>
          <p className="parlamento-nota">Registo da Agência Portuguesa do Ambiente, lido a {dataHora(d.atualizado)}.</p>
        </header>
        <EducacaoAmbiental equipamentos={d.equipamentos} ano={Number(d.atualizado.slice(0, 4))} nomes={lista.filter((c) => tem.has(c.codigo)).map((c) => [c.codigo, c.nome] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], "pt"))} />
        <Associacoes associacoes={d.associacoes} nomes={Object.fromEntries(d.associacoes.flatMap((a) => (a.concelho ? [[a.concelho, nomes.get(a.concelho) ?? ""]] : [])))} />
        <section className="parlamento-seccao" aria-labelledby="eam-analise">
          <TituloSeccao id="eam-analise">Em resumo<Info sobre="esta análise">Frases escritas automaticamente a partir do registo, com regras fixas.</Info></TituloSeccao>
          <Analise itens={analiseEducacaoAmbiental(d, nomes)} />
          <p className="parlamento-nota">Fonte: Agência Portuguesa do Ambiente, SNIAmb.</p>
        </section>
        <p className="parlamento-fonte">
          <span>
            Fonte: <a href={d.url} rel="noopener">Agência Portuguesa do Ambiente, SNIAmb, promoção e cidadania ambiental, em dados.gov.pt</a>. Os limites
            dos concelhos são os da Direção-Geral do Território.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
