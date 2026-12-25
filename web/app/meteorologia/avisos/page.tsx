import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { LinhaAvisos } from "@/components/meteorologia/LinhaAvisos";
import { PerigoIncendio } from "@/components/meteorologia/PerigoIncendio";
import { TituloSeccao } from "@/components/TituloSeccao";
import { dadosMeteorologia } from "@/lib/meteorologia";
import { concelhos } from "@/lib/territorio";
import { FonteTempo } from "@/components/meteorologia/FonteTempo";
import { Pagina } from "@/components/Pagina";

export const metadata: Metadata = {
  title: "Avisos meteorológicos em vigor e perigo de incêndio rural",
  description: "Os avisos do IPMA em vigor em cada distrito e em cada grupo de ilhas, com o início e o fim, e o perigo de incêndio rural de cada concelho.",
  alternates: { canonical: "/meteorologia/avisos" },
};

export default async function Avisos() {
  const d = dadosMeteorologia();
  if (!d) notFound();
  const lista = await concelhos();
  const nomesConcelhos = Object.fromEntries(lista.map((c) => [c.codigo, c.nome]));
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-meteorologia">
        <header className="ceu-titulo">
          <h1>Avisos</h1>
          <p>Os avisos em vigor em cada distrito e em cada grupo de ilhas, e o perigo de incêndio rural de cada concelho.</p>
        </header>

        <section className="parlamento-seccao parlamento-primeira" aria-labelledby="mt-avisos">
          <TituloSeccao id="mt-avisos">
            <IconeTema tema="aviso" tamanho={28} classe="titulo-icone" />
            Avisos meteorológicos
            <Info sobre="os avisos"><Ler>Cada linha é uma zona do país e o tempo corre da esquerda para a direita. A faixa ocupa as horas em que o aviso vale e a cor é a gravidade: amarelo, laranja e vermelho, do menos para o mais grave. O traço de pé é a hora de agora.</Ler>O IPMA emite avisos para cada distrito do continente, para quatro áreas da Madeira e para os três grupos de ilhas dos Açores,
              quando prevê tempo que pode causar danos: chuva, vento, neve, trovoada, nevoeiro, tempo quente ou frio e agitação marítima.
              O amarelo pede atenção, o laranja indica tempo perigoso e o vermelho, tempo muito perigoso. Cada área de aviso
              tem uma fila, e cada aviso uma barra, do início ao fim.
            </Info>
          </TituloSeccao>
          <LinhaAvisos avisos={d.avisos} lido={d.avisos_lidos ?? d.atualizado} />
        </section>

        {d.incendio?.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="mt-incendio">
            <TituloSeccao id="mt-incendio">
              <IconeTema tema="incendio" tamanho={28} classe="titulo-icone" />
              Perigo de incêndio rural
              <Info sobre="o perigo de incêndio"><Ler>A cor de cada concelho é a classe de perigo, do claro, reduzido, ao vermelho escuro, máximo. Ao lado, quantos concelhos estão em cada classe.</Ler>A classe de perigo de incêndio rural que o IPMA calcula para cada concelho do continente, de reduzido a máximo, a partir das
                condições meteorológicas e do estado da vegetação. Serve, por exemplo, para as regras sobre queimadas e o uso de fogo.
              </Info>
            </TituloSeccao>
            <PerigoIncendio dias={d.incendio} nomes={nomesConcelhos} />
            <p className="mt-painel-nota">
              Quanto ardeu em cada ano desde 2001, no país e em cada distrito, em <Link href="/incendios">Incêndios rurais</Link>.
            </p>
          </section>
        )}

        <FonteTempo />
      </div>
    </Pagina>
  );
}
