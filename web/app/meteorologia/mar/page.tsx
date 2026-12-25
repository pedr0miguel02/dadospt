import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { EstadoMar } from "@/components/meteorologia/EstadoMar";
import { MapaMeteo } from "@/components/meteorologia/mapa/MapaMeteo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { dadosTempo } from "@/lib/meteorologia";
import { FonteTempo } from "@/components/meteorologia/FonteTempo";
import { Pagina } from "@/components/Pagina";

export const metadata: Metadata = {
  title: "Estado do mar: ondas, temperatura da água e vento na costa",
  description: "A altura das ondas, o período, a direção e a temperatura da água na costa do continente, da Madeira e dos Açores, com o mapa das ondas para os próximos dias.",
  alternates: { canonical: "/meteorologia/mar" },
};

export default async function Mar() {
  const tempo = dadosTempo();
  if (!tempo) notFound();
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-meteorologia">
        <header className="ceu-titulo">
          <h1>Mar</h1>
          <p>As ondas, a temperatura da água e o vento no Atlântico à volta de Portugal, e a previsão do IPMA para cada ponto da costa.</p>
        </header>
        <div className="ceu-mapa-largo"><MapaMeteo inicial="ondas" baixo /></div>

        {tempo?.mar && tempo.mar.locais.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="mt-mar">
            <TituloSeccao id="mt-mar">
              <IconeTema tema="mar" tamanho={28} classe="titulo-icone" />
              Estado do mar
              <Info sobre="o estado do mar"><Ler>Cada cartão é um ponto da costa. O número é a altura das ondas, da menor à maior do dia, e a seta diz de onde vêm.</Ler>A previsão do IPMA para cada ponto da costa: a altura significativa das ondas (a média do terço mais alto das ondas), o
                período, a direção de onde vem a ondulação e a temperatura da água à superfície.
              </Info>
            </TituloSeccao>
            <EstadoMar datas={tempo.mar.datas} locais={tempo.mar.locais} valores={tempo.mar.valores} />
          </section>
        )}

        <FonteTempo> As praias com Bandeira Azul e a qualidade da água estão em <Link href="/praias">Praias</Link>.</FonteTempo>
      </div>
    </Pagina>
  );
}
