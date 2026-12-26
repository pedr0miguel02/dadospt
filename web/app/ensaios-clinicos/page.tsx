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
  description: "Ensaios clínicos com medicamentos pedidos e autorizados em Portugal em cada ano, por fase, promotor e doença, e número de dias até à decisão.",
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
          <h1>Ensaios clínicos</h1>
          <p className="tema-resumo">Um ensaio clínico testa um medicamento em pessoas antes de este ser autorizado. Esta página mostra os pedidos feitos em Portugal, a fase, as doenças estudadas e o tempo até à decisão. <Info sobre="estes dados">São as estatísticas publicadas pelo Infarmed de três em três meses, relativas aos ensaios com medicamentos de uso humano; os estudos com dispositivos médicos não estão incluídos.</Info>
          </p>
        </header>
        <Ensaios d={d} frases={<section aria-labelledby="ens-frases"><TituloSeccao id="ens-frases">Principais resultados</TituloSeccao><Analise itens={analiseEnsaios(d)} /></section>} />
        <p className="parlamento-nota nota-fim">Fonte: <a href={url}>{fonte}</a>. Lido a {dataLonga(atualizado.slice(0, 10))}. A despesa com medicamentos está em <Link href="/medicamentos">Medicamentos</Link>.</p>
      </div>
    </Pagina>
  );
}
