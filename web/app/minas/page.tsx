import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Minas } from "@/components/geologia/Minas";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoMinas } from "@/lib/cartoes/pessoas";
import { analiseMinas, dadosMinas } from "@/lib/geologia";
import { dataLonga } from "@/lib/periodos";

import "./minas.css";

export const metadata: Metadata = {
  title: "Minas, pedreiras e águas minerais em Portugal",
  description: "Localização das minas, das áreas de prospeção de lítio, cobre, ouro e outros minerais, das pedreiras, das minas abandonadas e das águas minerais de Portugal continental.",
  alternates: { canonical: "/minas" },
};

export default function PaginaMinas() {
  const x = dadosMinas();
  if (!x) notFound();
  const { fonte, url, atualizado, ...d } = x;
  return (
    <Pagina>
      <div className="pagina-minas">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/energia-e-ambiente">Energia e ambiente</Link></nav>
          <PartilharPagina cartao={cartaoMinas(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="minas" tamanho={72} classe="tema-icone" />
          <h1>Minas, pedreiras e águas minerais</h1>
          <p className="tema-resumo">Minas concessionadas, áreas de prospeção, pedreiras, minas abandonadas por recuperar e águas minerais. <Info sobre="estes dados">É o cadastro da Direção-Geral de Energia e Geologia, que licencia as minas e as pedreiras do Continente. Inclui títulos e pedidos, mas não a produção de cada mina.</Info>
          </p>
        </header>
        <Minas d={d} frases={<section aria-labelledby="geo-frases"><TituloSeccao id="geo-frases">Principais resultados</TituloSeccao><Analise itens={analiseMinas(d)} /></section>} />
        <p className="parlamento-nota nota-fim">Fonte: <a href={url}>{fonte}</a>, dados abertos com licença CC BY 4.0. Lido a {dataLonga(atualizado.slice(0, 10))}. As centrais elétricas estão <Link href="/centrais-eletricas">na respetiva página</Link>.</p>
      </div>
    </Pagina>
  );
}
