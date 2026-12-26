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
  description: "Sismos localizados pelo IPMA nos últimos dias no continente, na Madeira e nos Açores, com magnitude, profundidade, hora e intensidade.",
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
          <p>Sismos localizados pela rede do IPMA nos últimos dias no continente e no mar próximo, na Madeira e nos Açores.</p>
        </header>

        {tempo?.sismos && tempo.sismos.length > 0 && (
          <section className="parlamento-seccao parlamento-primeira" aria-labelledby="mt-sismos">
            <TituloSeccao id="mt-sismos">
              <IconeTema tema="sismo" tamanho={28} classe="titulo-icone" />
              Sismos dos últimos dias
              <Info sobre="os sismos"><Ler>Cada círculo é um sismo, na posição do epicentro: quanto maior, maior a magnitude. A vermelho estão os sentidos pela população. No gráfico seguinte, os sismos estão por ordem cronológica, com os de maior magnitude mais acima.</Ler>São os sismos localizados pela rede sísmica do IPMA nos últimos dias no continente e no mar próximo, na Madeira e nos Açores,
                com a magnitude, a profundidade e a hora (UTC). Os sentidos pela população têm a intensidade máxima indicada pelo IPMA, na
                escala de Mercalli modificada. A maioria dos sismos tem uma magnitude tão baixa que só é detetada pelos sismógrafos. O mapa mostra o epicentro de cada sismo (o ponto da superfície na vertical do local onde teve origem), com a latitude e a longitude do IPMA,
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
