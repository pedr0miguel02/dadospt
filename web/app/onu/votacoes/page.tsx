import type { Metadata } from "next";

import "@/app/historias/historias.css";
import "@/components/organizacoes/organizacoes.css";
import "@/components/onu/polar.css";
import "./votacoes.css";

import Link from "@/components/Ligacao";
import { Votacoes } from "@/components/onu/Votacoes";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { cartaoVotacoesOnu } from "@/lib/cartoes/mundo";
import { assembleia, listaDeVotos, mapaPolar, votacoesOnu } from "@/lib/onuVotos";
import { dataLonga } from "@/lib/periodos";
import { votacoes } from "@/lib/procuraOnu";

export const metadata: Metadata = {
  title: "As votações da ONU",
  description: "Procure em todas as votações da Assembleia Geral e do Conselho de Segurança das Nações Unidas desde 1946 e veja como votou cada país, com o voto de Portugal.",
  alternates: { canonical: "/onu/votacoes" },
};

export default function VotacoesOnu() {
  const d = assembleia(), t = votacoesOnu(), iniciais = votacoes(listaDeVotos()).slice(0, 14);
  return (
    <Pagina>
      <div className="pagina-org pagina-votos-onu">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><Link href="/onu">Portugal na ONU</Link></nav>
          <PartilharPagina cartao={cartaoVotacoesOnu()} />
        </div>
        <div className="ov-cabeca"><h1>As votações da ONU</h1><p>Como votou cada país, e como votou Portugal, desde 1946.</p></div>
        <Votacoes iniciais={iniciais} letrasIniciais={Object.fromEntries(iniciais.filter((v) => v.orgao === "AG").map((v) => [v.i, d.votos[v.i][7]]))} paises={d.paises} mapa={mapaPolar()} total={t.assembleia + t.conselho + t.chumbados} anos={[1946, +iniciais[0].dia.slice(0, 4)]} />
        <p className="org-fonte">Fontes: <a href="https://digitallibrary.un.org/record/4060887">Biblioteca Dag Hammarskjöld, das Nações Unidas</a>, General Assembly Voting Data, edição de {dataLonga(t.edicao)}; Nações Unidas, <a href="https://psdata.un.org/">Peace and Security Data Hub</a>, para o Conselho de Segurança</p>
      </div>
    </Pagina>
  );
}
