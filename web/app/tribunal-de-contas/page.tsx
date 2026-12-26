import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { Tribunal } from "@/components/tribunal/Tribunal";
import { cartaoTribunal } from "@/lib/cartoes/pessoas";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";
import { analiseTC, relatoriosTC } from "@/lib/tribunalContas";

import "./tribunal.css";

export const metadata: Metadata = {
  title: "Relatórios do Tribunal de Contas desde 1999",
  description: "Auditorias, verificações de contas e apuramentos de responsabilidades do Tribunal de Contas desde 1999, por ano, tema e concelho, com pesquisa e ligação para cada relatório.",
  alternates: { canonical: "/tribunal-de-contas" },
};

export default async function TribunalDeContas() {
  const d = await relatoriosTC();
  if (!d) notFound();
  const nomes = (await concelhos()).map((c) => [c.codigo, c.nome] as [string, string]), nome = new Map(nomes), a = d.linhas.map((l) => l[0]), a0 = Math.min(...a), a1 = Math.max(...a);
  return (
    <Pagina>
      <div className="pagina-tribunal">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/contas-do-estado">Contas do Estado</Link></nav>
          <PartilharPagina cartao={cartaoTribunal(d.linhas)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="tribunal-de-contas" tamanho={72} classe="tema-icone" />
          <h1>Relatórios do Tribunal de Contas</h1>
          <p className="tema-resumo">{d.linhas.length.toLocaleString("pt-PT", { useGrouping: "always" })} relatórios publicados desde {a0} sobre câmaras, hospitais, obras, fundos europeus e outras áreas da despesa pública. <Info sobre="estes relatórios">
              São os relatórios publicados na página do Tribunal de Contas. Uma auditoria examina a gestão financeira de uma entidade; uma verificação analisa as contas de um ano; um apuramento de responsabilidades determina se houve infrações financeiras. A lista inclui o título, a data e a ligação; as conclusões estão no próprio relatório.
            </Info>
          </p>
        </header>
        <Tribunal primeiras={d.linhas.filter((l) => l[1] === "a").slice(0, 12)} anos={Array.from({ length: a1 - a0 + 1 }, (_, i) => a0 + i)} nomes={nomes} frases={<section aria-labelledby="tct-frases"><TituloSeccao id="tct-frases">Principais resultados</TituloSeccao><Analise itens={analiseTC(d.linhas, (k) => nome.get(k) ?? k)} /></section>} />
        <p className="parlamento-nota nota-fim">Fonte: <a href={d.url}>{d.fonte}</a>. Lido a {dataLonga(d.atualizado.slice(0, 10))}.</p>
      </div>
    </Pagina>
  );
}
