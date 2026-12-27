import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import { Internamentos } from "@/components/internamentos/Internamentos";
import { Transplantes } from "@/components/internamentos/Transplantes";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoInternamentos } from "@/lib/cartoes/pessoas";
import { analiseInternamentos, analiseTransplantes, dadosInternamentos, dadosTransplantes, totalInternamentos } from "@/lib/internamentos";
import { dataLonga } from "@/lib/periodos";

import "./internamentos.css";

export const metadata: Metadata = {
  title: "Internamentos nos hospitais do SNS e transplantes de órgãos",
  description: "Internamentos nos hospitais do SNS por motivo, idade e mês, com os dias de internamento, os óbitos e os motivos mais frequentes em cada hospital, e transplantes e doação de órgãos desde 2011.",
  alternates: { canonical: "/internamentos" },
};

export default function PaginaInternamentos() {
  const d = dadosInternamentos(), tr = dadosTransplantes();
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
          <h1>Internamentos nos hospitais do SNS</h1>
          <p className="tema-resumo">Em {ano} houve {t[0].toLocaleString("pt-PT", { useGrouping: "always" })} internamentos nos {d.hospitais.length} hospitais e unidades locais de saúde do SNS no continente. Esta página mostra os motivos, as idades e os meses, e também os transplantes de órgãos. <Info sobre="estes dados">
              São os episódios de internamento e de ambulatório codificados pelos hospitais, pelo capítulo do diagnóstico principal. Não inclui os hospitais privados nem os da Madeira e dos Açores. A codificação é feita com atraso: o portal já tem dados de {d.ultimoMes.slice(0, 4)}, mas incompletos, e por isso a página usa o último ano terminado há mais de um ano e meio.
            </Info>
          </p>
        </header>
        <Internamentos d={d} transplantes={tr && <Transplantes d={tr} />} frases={<section aria-labelledby="int-frases"><TituloSeccao id="int-frases">Principais resultados</TituloSeccao><Analise itens={[...analiseInternamentos(d), ...(tr ? analiseTransplantes(tr) : [])]} /></section>} />
        <p className="parlamento-nota nota-fim">
          Fonte: <a href={d.url}>{d.fonte}</a>, Morbilidade e Mortalidade Hospitalar, lida a {dataLonga(d.atualizado.slice(0, 10))}{tr && <>, e <a href={tr.url}>Atividade Trimestral de Transplantação</a>, do Instituto Português do Sangue e da Transplantação, lida a {dataLonga(tr.lido.slice(0, 10))}</>}. As causas de morte de todo o país estão em <Link href="/causas-de-morte">Mortalidade</Link>.
        </p>
      </div>
    </Pagina>
  );
}
