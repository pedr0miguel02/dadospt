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
  title: "Tribunal de Contas: todos os relatórios desde 1999, por tema e por concelho",
  description: "As auditorias, as contas verificadas e os apuramentos de responsabilidades do Tribunal de Contas desde 1999, por ano, tema e concelho, com procura e ligação para cada relatório.",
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
          <h1>O que o Tribunal de Contas foi ver</h1>
          <p className="tema-resumo">
            {d.linhas.length.toLocaleString("pt-PT", { useGrouping: "always" })} relatórios desde {a0}: câmaras, hospitais, obras, fundos europeus e o resto do dinheiro público.
            <Info sobre="estes relatórios">
              São os relatórios que o Tribunal de Contas publica no seu sítio. Uma auditoria examina como uma entidade gastou o dinheiro; uma verificação confere as contas de um ano; um apuramento de responsabilidades diz se houve infrações
              financeiras. Aqui estão o título, a data e a ligação: o que o Tribunal concluiu lê-se no próprio relatório.
            </Info>
          </p>
        </header>
        <Tribunal primeiras={d.linhas.filter((l) => l[1] === "a").slice(0, 12)} anos={Array.from({ length: a1 - a0 + 1 }, (_, i) => a0 + i)} nomes={nomes} frases={<section aria-labelledby="tct-frases"><TituloSeccao id="tct-frases">O que a lista mostra</TituloSeccao><Analise itens={analiseTC(d.linhas, (k) => nome.get(k) ?? k)} /></section>} />
        <p className="parlamento-nota nota-fim">Fonte: <a href={d.url}>{d.fonte}</a>. Lido a {dataLonga(d.atualizado.slice(0, 10))}.</p>
      </div>
    </Pagina>
  );
}
