import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Medicamentos } from "@/components/medicamentos/Medicamentos";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoMedicamentos } from "@/lib/cartoes/pessoas";
import { analiseMedicamentos, dadosMedicamentos, porAno } from "@/lib/medicamentos";
import { dataLonga } from "@/lib/periodos";

import "./medicamentos.css";

export const metadata: Metadata = {
  title: "Medicamentos: despesa, genéricos e reações adversas",
  description: "Despesa do SNS e dos utentes com medicamentos em cada ano, por doença, quota de genéricos, preço médio por embalagem e reações adversas notificadas.",
  alternates: { canonical: "/medicamentos" },
};

export default function PaginaMedicamentos() {
  const d = dadosMedicamentos();
  if (!d) notFound();
  const { fonte, url, urlReacoes, atualizado, ...dados } = d, anos = porAno(dados);
  return (
    <Pagina>
      <div className="pagina-medicamentos">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/saude">Saúde</Link></nav>
          <PartilharPagina cartao={cartaoMedicamentos(anos)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="medicamentos" tamanho={72} classe="tema-icone" />
          <h1>Medicamentos</h1>
          <p className="tema-resumo">Despesa do SNS e dos utentes com medicamentos, tipo de medicamento, peso dos genéricos e reações adversas notificadas. <Info sobre="estes dados">São os dados publicados pelo Infarmed e pelos Serviços Partilhados do Ministério da Saúde no Portal da Transparência do SNS, e os relatórios anuais do Sistema Nacional de Farmacovigilância. Referem-se ao continente.</Info>
          </p>
        </header>
        <Medicamentos d={dados} anos={anos} frases={<section aria-labelledby="med-frases"><TituloSeccao id="med-frases">Principais resultados</TituloSeccao><Analise itens={analiseMedicamentos(dados)} /></section>} />
        <p className="parlamento-nota nota-fim">Fontes: <a href={url}>{fonte.replace(" e Infarmed", "")}</a> e <a href={urlReacoes}>Infarmed</a>. Lido a {dataLonga(atualizado.slice(0, 10))}. Antes de chegarem à farmácia, os medicamentos passam por <Link href="/ensaios-clinicos">ensaios clínicos</Link>.</p>
      </div>
    </Pagina>
  );
}
