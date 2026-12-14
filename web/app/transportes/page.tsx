import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { RedeCarris } from "@/components/transportes/RedeCarris";
import { numero } from "@/lib/formato";
import { dataHora } from "@/lib/periodos";
import { URL_SITE } from "@/lib/site";
import { redeCarris, resumoCarris } from "@/lib/transportes";

import "../parlamento/parlamento.css";
import "./transportes.css";

export const metadata: Metadata = {
  title: "Carris Metropolitana: o mapa de todas as linhas e paragens",
  description: "A rede de autocarros da Carris Metropolitana na Área Metropolitana de Lisboa: o traçado de todas as linhas, as paragens, as linhas com mais viagens, as mais compridas e as paragens onde param mais linhas, com os dados oficiais da rede.",
  alternates: { canonical: "/transportes" },
};

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function diaPorExtenso(iso: string | null): string {
  if (!iso) return "num dia útil";
  const d = new Date(`${iso}T12:00:00Z`);
  return `na ${DIAS[d.getUTCDay()]}, ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
}

export default function Transportes() {
  const r = resumoCarris();
  const rede = redeCarris();
  if (!r || !rede) notFound();
  const dia = diaPorExtenso(r.diaReferencia);
  const diaCurto = r.diaReferencia ? `na ${DIAS[new Date(`${r.diaReferencia}T12:00:00Z`).getUTCDay()]}` : "num dia útil";

  const dadosEstruturados = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Rede da Carris Metropolitana: linhas, traçados e paragens",
    description: "As linhas, o traçado e as paragens da rede de autocarros da Carris Metropolitana na Área Metropolitana de Lisboa, e as viagens marcadas num dia útil, a partir do plano oficial da rede (GTFS).",
    url: `${URL_SITE}/transportes`,
    inLanguage: "pt-PT",
    isAccessibleForFree: true,
    spatialCoverage: { "@type": "Place", name: "Área Metropolitana de Lisboa" },
    creator: { "@type": "Organization", name: "Carris Metropolitana (TML, Transportes Metropolitanos de Lisboa)", url: rede.pagina },
    publisher: { "@type": "Organization", name: "Lusómetro", url: URL_SITE },
    license: "https://creativecommons.org/licenses/by/4.0/",
    isBasedOn: rede.dados,
    dateModified: rede.atualizado,
  };

  return (
    <Pagina>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados).replace(/</g, "\\u003c") }} />
      <div className="pagina-parlamento pagina-transportes">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
        </nav>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="transportes" tamanho={56} classe="tema-icone" />
          <h1>Carris Metropolitana</h1>
          <p className="tema-resumo">
            A rede de autocarros da Área Metropolitana de Lisboa no mapa: o traçado das {numero(r.linhas, 0)} linhas por cima das{" "}
            {numero(r.paragens, 0)} paragens, as linhas com mais viagens, as mais compridas e as paragens onde param mais linhas.
          </p>
          <p className="parlamento-nota">
            Do plano oficial da rede, verificado a {dataHora(rede.verificado)}.
            <Info sobre="os dados">
              A Carris Metropolitana é a rede de autocarros da Área Metropolitana de Lisboa, gerida pela TML (Transportes
              Metropolitanos de Lisboa); não inclui a Carris, em Lisboa, a MobiCascais nem os Transportes Coletivos do Barreiro.
              Os números vêm do plano da rede em GTFS (versão {rede.versao}): as viagens são as marcadas {dia}, contadas nos dois
              sentidos; a extensão é a do percurso mais longo de cada linha, como vem no plano (uns operadores escrevem-na em
              quilómetros, outros em metros: aqui está tudo em quilómetros). Uma paragem conta para uma linha quando pelo
              menos um dos percursos da linha lá para.
            </Info>
          </p>
        </header>

        <RedeCarris resumo={r} dia={dia} diaCurto={diaCurto} />

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fonte: <a href={rede.pagina} rel="noopener">Carris Metropolitana</a> (TML), <a href={rede.dados} rel="noopener">plano
            da rede em GTFS</a>, licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt" rel="noopener">CC BY 4.0</a>.
            Os indicadores dos transportes estão no tema <Link href="/temas/transportes">Transportes</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
