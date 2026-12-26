import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { IndiceUv } from "@/components/meteorologia/IndiceUv";
import { PainelTempo } from "@/components/meteorologia/PainelTempo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { dadosMeteorologia, dadosTempo } from "@/lib/meteorologia";
import { FonteTempo } from "@/components/meteorologia/FonteTempo";
import { Pagina } from "@/components/Pagina";

export const metadata: Metadata = {
  title: "Previsão do tempo para cinco dias, por distrito e ilha",
  description: "Previsão do IPMA para os próximos cinco dias em cada capital de distrito e em cada ilha: estado do céu, temperaturas, precipitação, vento e índice ultravioleta.",
  alternates: { canonical: "/meteorologia/previsao" },
};

export default async function Previsao() {
  const d = dadosMeteorologia();
  if (!d) notFound();
  const tempo = dadosTempo();
  if (!tempo) notFound();
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-meteorologia">
        <header className="ceu-titulo">
          <h1>Previsão</h1>
          <p>Estado do céu, temperaturas, chuva e vento nos próximos cinco dias, em cada distrito e em cada ilha, segundo o IPMA.</p>
        </header>

        {tempo?.previsao && (
          <section className="mt-painel-seccao" aria-label="Previsão do tempo">
            <PainelTempo
              datas={tempo.previsao.datas}
              locais={tempo.previsao.locais}
              valores={tempo.previsao.valores}
              tipos={tempo.tipos}
              uv={tempo.uv?.dias}
              mar={tempo.mar}
              avisos={d.avisos}
            />
            <p className="mt-painel-nota">
              Previsão diária do IPMA. No mapa, cada distrito tem a capital e cada ilha a sua localidade; um anel colorido assinala um aviso
              amarelo, laranja ou vermelho nesse dia.
            </p>
          </section>
        )}

        {tempo?.uv && Object.keys(tempo.uv.dias).length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="mt-uv">
            <TituloSeccao id="mt-uv">
              <IconeTema tema="sol" tamanho={28} classe="titulo-icone" />
              Índice ultravioleta
              <Info sobre="o índice ultravioleta"><Ler>Quanto mais comprida e mais escura a barra, mais intensa a radiação ultravioleta. A partir de 3 recomenda‑se proteção e a partir de 8 proteção reforçada.</Ler>Índice ultravioleta máximo previsto pelo IPMA para o dia, com céu limpo, nos locais de cada distrito e de cada ilha; no mapa,
                o valor mais alto de cada distrito ou região. As classes são as da Organização Mundial da Saúde.
              </Info>
            </TituloSeccao>
            <IndiceUv dias={tempo.uv.dias} locais={tempo.uv.locais} />
          </section>
        )}

        <FonteTempo />
      </div>
    </Pagina>
  );
}
