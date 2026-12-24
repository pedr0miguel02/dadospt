import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Ensaios } from "@/components/medicamentos/Ensaios";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEnsaios } from "@/lib/cartoes/pessoas";
import { analiseEnsaios, dadosEnsaios } from "@/lib/medicamentos";
import { dataLonga } from "@/lib/periodos";

import "./ensaios.css";

export const metadata: Metadata = {
  title: "Ensaios clínicos em Portugal desde 2006",
  description: "Quantos ensaios clínicos com medicamentos se pedem em Portugal em cada ano, em que fase, quem os pede, que doenças estudam e quantos dias demora a autorização.",
  alternates: { canonical: "/ensaios-clinicos" },
};

export default function PaginaEnsaios() {
  const x = dadosEnsaios();
  if (!x) notFound();
  const { fonte, url, atualizado, ...d } = x;
  return (
    <Pagina>
      <div className="pagina-ensaios">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/saude">Saúde</Link></nav>
          <PartilharPagina cartao={cartaoEnsaios(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="ensaios-clinicos" tamanho={72} classe="tema-icone" />
          <h1>Os ensaios clínicos</h1>
          <p className="tema-resumo">
            Antes de um medicamento chegar à farmácia, experimenta-se em pessoas. Quantos ensaios se pedem em Portugal, em que fase estão, que doenças estudam e quanto se espera pela autorização.
            <Info sobre="estes dados">São as estatísticas que o Infarmed publica de três em três meses. Dizem respeito aos ensaios com medicamentos de uso humano; os estudos com dispositivos médicos não entram.</Info>
          </p>
        </header>
        <Ensaios d={d} frases={<section aria-labelledby="ens-frases"><TituloSeccao id="ens-frases">O que os números mostram</TituloSeccao><Analise itens={analiseEnsaios(d)} /></section>} />
        <p className="parlamento-nota nota-fim">Fonte: <a href={url}>{fonte}</a>. Lido a {dataLonga(atualizado.slice(0, 10))}. O que se gasta e se vende depois está em <Link href="/medicamentos">Medicamentos</Link>.</p>
      </div>
    </Pagina>
  );
}
