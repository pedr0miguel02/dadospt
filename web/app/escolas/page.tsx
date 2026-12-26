import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Escolas } from "@/components/escolas/Escolas";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEscolas } from "@/lib/cartoes/pessoas";
import { concelhos } from "@/lib/territorio";
import { analiseEscolas, dadosEscolas, escolasDoConcelho, pontosEscolas } from "@/lib/escolas";
import { dataLonga } from "@/lib/periodos";

import "./escolas.css";

export const metadata: Metadata = {
  title: "Escolas: conclusão no tempo esperado, por escola",
  description: "Escolas básicas, secundárias e profissionais do continente: percentagem de alunos que concluem cada ciclo no tempo esperado, comparação com alunos de perfil semelhante e número de alunos.",
  alternates: { canonical: "/escolas" },
};

export default async function PaginaEscolas() {
  const d = dadosEscolas();
  if (!d) notFound();
  const nomes = (await concelhos()).filter((c) => d.concelhos[c.codigo]).map((c) => [c.codigo, c.nome] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], "pt"));
  const nome = new Map(nomes);
  return (
    <Pagina>
      <div className="pagina-escolas">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/educacao">Educação</Link></nav>
          <PartilharPagina cartao={cartaoEscolas(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="escolas" tamanho={72} classe="tema-icone" />
          <h1>Escolas</h1>
          <p className="tema-resumo">{d.escolas.length.toLocaleString("pt-PT", { useGrouping: "always" })} escolas do continente, com a percentagem de alunos que concluem cada ciclo no tempo esperado e a comparação com a média do país para alunos de perfil semelhante. <Info sobre="estes dados">
              São as bases de dados do portal InfoEscolas, da Direção-Geral de Estatísticas da Educação e Ciência, de {d.edicao}. Não é uma classificação das escolas: compara cada uma com a média do país para alunos com um
              perfil semelhante. O portal não tem as escolas da Madeira e dos Açores.
            </Info>
          </p>
        </header>
        <Escolas
          inicial={pontosEscolas(d, "sc")} anos={d.anos} anosAlunos={d.anos_alunos} pais={d.pais} concelhos={d.concelhos} nomes={nomes} primeiras={escolasDoConcelho(d, "0603")}
          frases={<section aria-labelledby="esc-frases"><TituloSeccao id="esc-frases">Principais resultados</TituloSeccao><Analise itens={analiseEscolas(d, (c) => nome.get(c) ?? c)} /></section>}
        />
        <p className="parlamento-nota nota-fim">
          Fonte: DGEEC, <a href={d.url}>InfoEscolas</a>, bases de dados de {d.edicao}, lidas a {dataLonga(d.atualizado.slice(0, 10))}.
        </p>
      </div>
    </Pagina>
  );
}
