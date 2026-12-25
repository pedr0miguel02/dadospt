import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { FonteTempo } from "@/components/meteorologia/FonteTempo";
import { Janelas } from "@/components/meteorologia/Janelas";
import { AvisosAgora } from "@/components/meteorologia/AvisosAgora";
import { Agora } from "@/components/meteorologia/mapa/Agora";
import { TempoAgora } from "@/components/meteorologia/TempoAgora";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoMeteorologia } from "@/lib/cartoes/dia";
import { dadosMeteorologia, dadosObservacoes } from "@/lib/meteorologia";

export const metadata: Metadata = {
  title: "Meteorologia: mapa do tempo, temperatura, vento, chuva, nuvens e ondas",
  description: "O mapa do tempo em Portugal: temperatura do ar, do solo e do mar, vento, chuva, nuvens, pressão, ondas e imagens de satélite, o tempo de cada concelho hora a hora e as medições das estações do IPMA.",
  alternates: { canonical: "/meteorologia" },
};

export default async function Meteorologia() {
  const cartao = cartaoMeteorologia();
  const d = dadosMeteorologia();
  const obs = dadosObservacoes();
  if (!d) notFound();
  return (
    <Pagina>
      <h1 className="sr-only">Meteorologia</h1>
      <Agora obs={obs}>
        <AvisosAgora avisos={d.avisos} lido={d.avisos_lidos ?? d.atualizado} />
      </Agora>
      <div className="pagina-parlamento pagina-meteorologia">
        {obs && obs.horas.length > 0 && (
          <section className="parlamento-seccao ob-seccao" aria-labelledby="mt-agora">
            <TituloSeccao id="mt-agora">
              <IconeTema tema="meteorologia" tamanho={28} classe="titulo-icone" />
              O tempo nas estações
              <Info sobre="as medições das estações"><Ler>Cada ponto é uma estação do IPMA e a cor é a temperatura, do azul, mais frio, ao vermelho, mais quente. As barras por baixo do mapa vão da estação mais fria à mais quente em cada hora. Escolha uma estação para ver as últimas 24 horas dela.</Ler>O que as estações meteorológicas automáticas do IPMA mediram em cada hora das últimas 24 horas, no continente, nos Açores
                e na Madeira, tal como o IPMA publica. O IPMA publica cada hora cerca de uma hora depois, e a página vai
                buscá-la quando abre. Toque ou passe por cima de uma estação para ver o valor.
              </Info>
            </TituloSeccao>
            <TempoAgora d={obs} />
          </section>
        )}

        <section className="parlamento-seccao" aria-labelledby="mt-mais">
          <TituloSeccao id="mt-mais">O mar, o clima, a Lua e os sismos</TituloSeccao>
          <Janelas />
        </section>

        <FonteTempo>
          {" "}Os mapas usam a previsão aberta do <a href="https://www.ecmwf.int/en/forecasts/datasets/open-data" rel="noopener">ECMWF</a> (CC BY 4.0) e as
          imagens do Meteosat da <a href="https://view.eumetsat.int/" rel="noopener">EUMETSAT</a>. O ar de cada estação de medição está
          em <Link href="/qualidade-do-ar">Qualidade do ar</Link>.
        </FonteTempo>
        {cartao && <PartilharPagina cartao={cartao} />}
      </div>
    </Pagina>
  );
}
