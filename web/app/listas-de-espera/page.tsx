import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Ampulhetas } from "@/components/espera/Ampulhetas";
import { type AnoBalanca, Balanca } from "@/components/espera/Balanca";
import { Fila } from "@/components/espera/Fila";
import { Hospitais } from "@/components/espera/Hospitais";
import { Prazo } from "@/components/espera/Prazo";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEspera } from "@/lib/cartoes/pais";
import { ERS } from "@/lib/espera";
import { analiseEspera, dadosEspera } from "@/lib/esperaDados";

import "@/app/historias/historias.css";
import "../parlamento/parlamento.css";
import "./espera.css";

export const metadata: Metadata = {
  title: "Listas de espera no SNS: cirurgias e consultas, hospital a hospital",
  description: "Quantas pessoas esperam por uma cirurgia no Serviço Nacional de Saúde, quantas já passaram do prazo da lei, cada hospital no mapa e quanto se pode esperar em cada caso.",
  alternates: { canonical: "/listas-de-espera" },
};

export default function PaginaEspera() {
  const e = dadosEspera();
  if (!e) notFound();
  const lista = new Map([...e.antes, ...e.meses.map((m, i) => [m, e.total[i]] as [string, number])]);
  const anos: AnoBalanca[] = e.cirurgias.flatMap(([a, m, feitas]) => { const quando = `${a}-${String(m).padStart(2, "0")}`, l = lista.get(quando); return l ? [{ a, m, feitas, lista: l, quando }] : []; });
  return (
    <Pagina>
      <div className="pagina-espera">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/saude">Saúde</Link></nav>
          <PartilharPagina cartao={cartaoEspera(e)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="listas-de-espera" tamanho={72} classe="tema-icone" />
          <h1>As listas de espera</h1>
          <p className="tema-resumo">
            Quem espera por uma cirurgia ou por uma consulta no SNS, há quanto tempo e em que hospital.
            <Info sobre="estes dados">As listas de cirurgia e as consultas de cada hospital vêm do Portal da Transparência do SNS e atualizam-se todos os meses. As consultas em espera e os tempos medianos são da Entidade Reguladora da Saúde, que publica um relatório por semestre. As duas fontes contam de maneira ligeiramente diferente, por isso os totais não são iguais.</Info>
          </p>
        </header>
        <Fila meses={e.meses} total={e.total} dentro={e.dentro} />
        <Hospitais hospitais={e.hospitais} meses={e.mesesHospitais} />
        <Ampulhetas />
        <Prazo />
        <Balanca anos={anos} />
        <section aria-labelledby="esp-frases"><TituloSeccao id="esp-frases" fonte="Portal da Transparência do SNS e Entidade Reguladora da Saúde">O que os números mostram</TituloSeccao><Analise itens={analiseEspera(e)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: <a href="https://transparencia.sns.gov.pt/explore/dataset/inscritos-em-lic-dentro-do-tmrg-180-dias/">Portal da Transparência do SNS</a>, inscritos para cirurgia, consultas em tempo adequado e intervenções cirúrgicas; <a href={ERS.url}>Entidade Reguladora da Saúde</a>, tempos de espera no SNS no 1.º semestre de 2026; <a href="https://diariodarepublica.pt/dr/detalhe/portaria/137-2026-1080481237">Portaria n.º 137/2026/1</a>, de 1 de abril, tempos máximos de resposta garantidos.
        </p>
      </div>
    </Pagina>
  );
}
