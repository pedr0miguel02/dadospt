import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Analise } from "@/components/Analise";
import { analiseAr } from "@/lib/analiseDia";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { QualidadeAr } from "@/components/ar/QualidadeAr";
import { dataHora } from "@/lib/periodos";
import { dadosAr } from "@/lib/qualidadeAr";
import { URL_SITE } from "@/lib/site";

import "../parlamento/parlamento.css";
import "./ar.css";

import { cartaoQualidadeAr } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Qualidade do ar: as estações de Portugal continental, hora a hora",
  description: "O dióxido de azoto, as partículas PM10 e PM2,5 e o ozono medidos em cada estação das redes de qualidade do ar de Portugal continental, hora a hora, nas últimas 24 horas, com os dados da Agência Portuguesa do Ambiente.",
  alternates: { canonical: "/qualidade-do-ar" },
};

export default function QualidadeDoAr() {
  const cartao = cartaoQualidadeAr();
  const d = dadosAr();
  if (!d || !d.horas.length || !Object.keys(d.estacoes).length) notFound();
  const n = d.horas.length;

  // Para os motores de busca (Google Dataset Search)
  const dadosEstruturados = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Qualidade do ar nas estações de Portugal continental, hora a hora",
    description: "Médias horárias, ainda por validar, de dióxido de azoto, partículas PM10 e PM2,5 e ozono em cada estação das redes de qualidade do ar de Portugal continental, nas últimas 24 horas. Fonte: Agência Portuguesa do Ambiente, pelo serviço de dados da Agência Europeia do Ambiente.",
    url: `${URL_SITE}/qualidade-do-ar`,
    inLanguage: "pt-PT",
    isAccessibleForFree: true,
    temporalCoverage: `${d.horas[0]}/${d.horas[n - 1]}`,
    spatialCoverage: { "@type": "Place", name: "Portugal continental" },
    variableMeasured: ["NO2", "PM10", "PM2.5", "O3"].map((p) => ({ "@type": "PropertyValue", name: p, unitText: "µg/m³" })),
    creator: { "@type": "Organization", name: "Agência Portuguesa do Ambiente", url: "https://apambiente.pt/" },
    publisher: { "@type": "Organization", name: "Lusómetro", url: URL_SITE },
    license: "https://opendatacommons.org/licenses/by/1-0/",
    isBasedOn: d.paginas.medicoes,
    dateModified: d.atualizado,
  };

  return (
    <Pagina>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados).replace(/</g, "\\u003c") }} />
      <div className="pagina-parlamento pagina-ar">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="ar" tamanho={72} classe="tema-icone" />
          <h1>Qualidade do ar</h1>
          <p className="tema-resumo">
            O ar das estações de medição de Portugal continental, hora a hora, nas últimas 24 horas: o dióxido de azoto do trânsito,
            as partículas e o ozono, com as medições das redes da Agência Portuguesa do Ambiente.
          </p>
          <p className="parlamento-nota">
            Médias horárias por validar, lidas a {dataHora(d.lido)}. As horas são as de Lisboa.
            <Info sobre="os dados">
              Os valores chegam das estações à Agência Europeia do Ambiente com algumas horas de atraso e só são validados mais tarde
              pela Agência Portuguesa do Ambiente: podem mudar ou desaparecer. Estes dados atualizam-se quatro vezes por dia. As
              estações dos Açores e da Madeira, de redes regionais, não constam da lista de estações da APA e ficam de fora.
            </Info>
          </p>
        </header>

        <QualidadeAr d={d} />

        <section className="parlamento-seccao" aria-labelledby="ar-analise">
          <TituloSeccao id="ar-analise">
            O que as medições dizem
            <Info sobre="esta análise">Frases escritas automaticamente a partir das médias horárias das últimas 24 horas, sempre com as mesmas regras. Os limiares são os do Decreto-Lei n.º 102/2010 para médias horárias; as partículas não têm limiar por hora.</Info>
          </TituloSeccao>
          <Analise itens={analiseAr(d)} />
        </section>

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fonte: Agência Portuguesa do Ambiente, redes de monitorização da qualidade do ar, pelo{" "}
            <a href={d.paginas.medicoes} rel="noopener">serviço de descarga da Agência Europeia do Ambiente</a> (dados atualizados, por
            validar), e a <a href={d.paginas.estacoes} rel="noopener">lista das estações da APA</a>. O tempo e os
            avisos estão em <Link href="/meteorologia">Meteorologia</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
