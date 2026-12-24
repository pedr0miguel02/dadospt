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
  title: "Medicamentos: quanto custam, para que servem e os genéricos",
  description: "Quanto gastam o SNS e os utentes em medicamentos em cada ano, em que doenças, quantos são genéricos, quanto custa uma embalagem e quantas reações adversas são notificadas.",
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
          <h1>Os medicamentos</h1>
          <p className="tema-resumo">
            Quanto custam ao SNS e a quem os toma, para que doenças são, quantos são genéricos e quem avisa quando fazem mal.
            <Info sobre="estes dados">São os números que o Infarmed e os Serviços Partilhados do Ministério da Saúde publicam no Portal da Transparência do SNS, e os relatórios anuais do Sistema Nacional de Farmacovigilância. Dizem respeito ao Continente.</Info>
          </p>
        </header>
        <Medicamentos d={dados} anos={anos} frases={<section aria-labelledby="med-frases"><TituloSeccao id="med-frases">O que os números mostram</TituloSeccao><Analise itens={analiseMedicamentos(dados)} /></section>} />
        <p className="parlamento-nota nota-fim">Fontes: <a href={url}>{fonte.replace(" e Infarmed", "")}</a> e <a href={urlReacoes}>Infarmed</a>. Lido a {dataLonga(atualizado.slice(0, 10))}. Antes de chegarem à farmácia, os medicamentos passam por <Link href="/ensaios-clinicos">ensaios clínicos</Link>.</p>
      </div>
    </Pagina>
  );
}
