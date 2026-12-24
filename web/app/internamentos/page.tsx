import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import { Internamentos } from "@/components/internamentos/Internamentos";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoInternamentos } from "@/lib/cartoes/pessoas";
import { analiseInternamentos, dadosInternamentos, totalInternamentos } from "@/lib/internamentos";
import { dataLonga } from "@/lib/periodos";

import "./internamentos.css";

export const metadata: Metadata = {
  title: "Porque se vai parar ao hospital: os internamentos por motivo, idade e mês",
  description: "Os internamentos nos hospitais do SNS por motivo: quem entra, quantos dias de cama ocupa, quem morre, em que idades e em que meses, e o que pesa mais em cada hospital.",
  alternates: { canonical: "/internamentos" },
};

export default function PaginaInternamentos() {
  const d = dadosInternamentos();
  if (!d) notFound();
  const ano = d.anos[d.anos.length - 1], t = totalInternamentos(d);
  return (
    <Pagina>
      <div className="pagina-internamentos">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/saude">Saúde</Link></nav>
          <PartilharPagina cartao={cartaoInternamentos(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="internamentos" tamanho={72} classe="tema-icone" />
          <h1>Porque se vai parar ao hospital</h1>
          <p className="tema-resumo">
            {t[0].toLocaleString("pt-PT", { useGrouping: "always" })} internamentos em {ano}, nos {d.hospitais.length} hospitais e unidades locais de saúde do SNS no Continente, por motivo, idade e mês.
            <Info sobre="estes dados">
              São os episódios de internamento e de ambulatório codificados pelos hospitais, pelo capítulo do diagnóstico principal. Não entram os hospitais privados nem os da Madeira e dos Açores. A codificação chega com atraso:
              o portal já tem meses de {d.ultimoMes.slice(0, 4)}, mas ainda incompletos, e por isso a página fica no último ano fechado há mais de ano e meio.
            </Info>
          </p>
        </header>
        <Internamentos d={d} frases={<section aria-labelledby="int-frases"><TituloSeccao id="int-frases">O que os internamentos mostram</TituloSeccao><Analise itens={analiseInternamentos(d)} /></section>} />
        <p className="parlamento-nota nota-fim">
          Fonte: <a href={d.url}>{d.fonte}</a>, Morbilidade e Mortalidade Hospitalar, lida a {dataLonga(d.atualizado.slice(0, 10))}. As causas de morte de todo o país estão em <Link href="/causas-de-morte">De que se morre</Link>.
        </p>
      </div>
    </Pagina>
  );
}
