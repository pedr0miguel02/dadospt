import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { ContasPartidos } from "@/components/contasPartidos/ContasPartidos";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoContasPartidos } from "@/lib/cartoes/partidos";
import { analiseContasPartidos, type DadosContasPartidos } from "@/lib/contasPartidos";
import { lerDados } from "@/lib/estradasDados";
import { corVar, cssCores } from "@/lib/partidos";
import { dataLonga } from "@/lib/periodos";

import "../parlamento/parlamento.css";
import "./contas-partidos.css";

export const metadata: Metadata = {
  title: "Contas dos partidos: rendimentos, gastos e dívidas",
  description: "Rendimentos por origem, gastos, resultado, ativo e passivo de cada partido político português desde 2015, segundo as contas anuais entregues à Entidade das Contas e Financiamentos Políticos.",
  alternates: { canonical: "/contas-dos-partidos" },
};

export default function PaginaContasPartidos() {
  const d = lerDados<DadosContasPartidos>("temas/contas-partidos.json");
  if (!d) notFound();
  const COR: Record<string, string> = { pcp: "cdu" }, cores = Object.fromEntries(d.partidos.map((p) => [p.id, corVar(COR[p.id] ?? p.id)]));
  return (
    <Pagina>
      <style>{cssCores()}</style>
      <div className="pagina-cdp">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/parlamento">Parlamento</Link></nav>
          <PartilharPagina cartao={cartaoContasPartidos(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="contas-dos-partidos" tamanho={72} classe="tema-icone" />
          <h1>Contas dos partidos</h1>
          <p className="tema-resumo">Rendimentos, gastos, ativo e passivo de cada partido político entre {d.anos[0]} e {d.anos.at(-1)}, segundo as contas anuais que os partidos entregam ao Tribunal Constitucional. <Info sobre="estas contas">Os partidos entregam as contas de cada ano à Entidade das Contas e Financiamentos Políticos, que funciona junto do Tribunal Constitucional e publica os documentos. São ficheiros em PDF, muitos deles digitalizados. O Lusómetro passou os valores para uma tabela e confirmou, em cada documento, que a soma das parcelas é igual ao resultado e que o ativo é igual à soma do passivo e dos fundos. As exceções estão indicadas em cada partido. Os valores estão arredondados ao euro. Documentos lidos a {dataLonga(d.lido)}.</Info></p>
        </header>
        <ContasPartidos d={d} cores={cores} frases={<section className="cdp-seccao" aria-labelledby="cdp-frases"><TituloSeccao id="cdp-frases" fonte="Entidade das Contas e Financiamentos Políticos">Principais resultados de {d.anos.at(-1)}</TituloSeccao><Analise itens={analiseContasPartidos(d)} /></section>} />
        <p className="parlamento-nota nota-fim">
          Fonte: <a href={d.url}>Entidade das Contas e Financiamentos Políticos</a>, contas anuais dos partidos políticos de {d.anos[0]} a {d.anos.at(-1)}, com a leitura dos documentos feita pelo Lusómetro. Ver também <Link href="/parlamento">Parlamento</Link>, <Link href="/eleicoes">Eleições</Link>, <Link href="/partidos-na-televisao">Partidos nos noticiários</Link> e <Link href="/sondagens">Sondagens</Link>.
        </p>
      </div>
    </Pagina>
  );
}
