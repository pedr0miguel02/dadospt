import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { Sismos } from "@/components/meteorologia/Sismos";
import { TituloSeccao } from "@/components/TituloSeccao";
import { dadosTempo } from "@/lib/meteorologia";
import { FonteTempo } from "@/components/meteorologia/FonteTempo";
import { Pagina } from "@/components/Pagina";

export const metadata: Metadata = {
  title: "Sismos em Portugal nos últimos dias: mapa, magnitude e intensidade",
  description: "Os sismos que o IPMA localizou nos últimos dias no continente, na Madeira e nos Açores, com a magnitude, a profundidade, a hora e a intensidade.",
  alternates: { canonical: "/meteorologia/sismos" },
};

export default async function SismosPagina() {
  const tempo = dadosTempo();
  if (!tempo) notFound();
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-meteorologia">
        <header className="ceu-titulo">
          <h1>Sismos</h1>
          <p>Os sismos que a rede do IPMA localizou nos últimos dias no continente e no mar em volta, na Madeira e nos Açores.</p>
        </header>

        {tempo?.sismos && tempo.sismos.length > 0 && (
          <section className="parlamento-seccao parlamento-primeira" aria-labelledby="mt-sismos">
            <TituloSeccao id="mt-sismos">
              <IconeTema tema="sismo" tamanho={28} classe="titulo-icone" />
              Os últimos sismos
              <Info sobre="os sismos"><Ler>Cada círculo é um sismo, no sítio onde começou: quanto maior, mais forte. A vermelho estão os que as pessoas sentiram. No gráfico de baixo, os mesmos sismos estão por ordem do tempo, com os mais fortes mais acima.</Ler>Os sismos que a rede sísmica do IPMA localizou nos últimos dias no continente e no mar em volta, na Madeira e nos Açores,
                com a magnitude, a profundidade e a hora (UTC). Os sentidos pela população têm a intensidade máxima que o IPMA indica, na
                escala de Mercalli modificada. A maioria dos sismos é tão fraca que só os sismógrafos a registam. O mapa mostra o
                epicentro de cada sismo (o ponto da superfície por cima do sítio onde começou), com a latitude e a longitude do IPMA,
                nas duas zonas em que o IPMA os separa. A terra e a profundidade do mar são do Natural Earth (domínio público).
              </Info>
            </TituloSeccao>
            <Sismos sismos={tempo.sismos} />
          </section>
        )}

        <FonteTempo />
      </div>
    </Pagina>
  );
}
