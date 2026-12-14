import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Hospitais } from "@/components/hospitais/Hospitais";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { dadosHospitais } from "@/lib/hospitais";
import { dataHora, periodoLongo } from "@/lib/periodos";

import "./hospitais.css";

import { cartaoHospitais } from "@/lib/cartoes/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Hospitais do SNS perto de si",
  description: "Os hospitais e as unidades locais de saúde do SNS no mapa, os mais perto de si e como está cada um: consultas e cirurgias dentro do prazo, dias antes da cirurgia, cirurgias em ambulatório e ocupação do internamento.",
  alternates: { canonical: "/hospitais" },
};

export default function PaginaHospitais() {
  const cartao = cartaoHospitais();
  const d = dadosHospitais();
  if (!d) notFound();
  const periodos = [...new Set(d.indicadores.map((i) => i.periodo))];
  return (
    <Pagina>
      <div className="pagina-tema pagina-hospitais">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/temas/saude">Saúde</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="saude" tamanho={56} classe="tema-icone" />
          <h1>Hospitais do SNS perto de si</h1>
          <p className="tema-resumo">
            Os {d.instituicoes.length} hospitais e unidades locais de saúde do Serviço Nacional de Saúde no continente, e como está cada
            um: se as consultas e as cirurgias chegam a tempo, quanto se espera internado antes de ser operado e quão cheio está o
            internamento.
          </p>
          <p className="hs-nota">
            {periodos.length === 1 ? `Dados de ${periodoLongo(periodos[0], "mensal")}` : "Dados do mês mais recente de cada indicador"}, verificados a {dataHora(d.atualizado)}.
            <Info sobre="os dados">
              Os tempos máximos de resposta garantidos são os prazos que a lei fixa para cada tipo de consulta e de cirurgia, conforme a
              prioridade. As unidades locais de saúde juntam os hospitais e os centros de saúde de uma região; os indicadores são os
              dos seus hospitais. Os Açores e a Madeira têm serviços regionais de saúde e não entram.
            </Info>
          </p>
        </header>

        <Hospitais indicadores={d.indicadores} instituicoes={d.instituicoes} />

        <p className="hs-fonte">
          Fonte: <a href={d.url} rel="noopener">{d.fonte}</a>:{" "}
          {d.indicadores.map((i, k) => <span key={i.id}>{k > 0 ? (k === d.indicadores.length - 1 ? " e " : ", ") : ""}<a href={i.url} rel="noopener">{i.nome.toLowerCase()}</a></span>)}.
          Os valores são os que o SNS publica para cada instituição. Ver também o <Link href="/indicadores/tempo-de-espera-nas-urgencias">tempo de espera nas urgências</Link>.
        </p>
      </div>
    </Pagina>
  );
}
