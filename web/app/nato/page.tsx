import type { Metadata } from "next";

import "@/app/historias/historias.css";
import "@/app/edificios-da-uniao/edificios.css";
import "@/components/organizacoes/organizacoes.css";
import "./nato.css";

import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Aliados } from "@/components/nato/Aliados";
import { Defesa } from "@/components/nato/Defesa";
import { EmPortugal } from "@/components/nato/EmPortugal";
import { Fatias } from "@/components/nato/Fatias";
import { Parada } from "@/components/nato/Parada";
import { Regua } from "@/components/nato/Regua";
import { Casa } from "@/components/organizacoes/Casa";
import { Ficha } from "@/components/organizacoes/Ficha";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { cartaoNato } from "@/lib/cartoes/mundo";
import { SECRETARIOS_NATO, SEDE_NATO } from "@/lib/nato";
import { dadosNato, defesaDesde1971, mapaNato, VISTA_NATO } from "@/lib/natoDados";

export const metadata: Metadata = {
  title: "Portugal na NATO",
  description: "Portugal é um dos doze países fundadores da NATO, em 1949. Direção da organização, os 32 países, despesa em defesa de cada um e estruturas da NATO em Portugal.",
  alternates: { canonical: "/nato" },
};

const n = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c });

export default function Nato() {
  const d = dadosNato(), tudo = defesaDesde1971(), mapa = mapaNato(), fim = d.anos.length - 1, ano = d.anos[fim];
  // As quatro partes só vêm completas até ao ano passado: do ano corrente, a NATO só publica o equipamento
  const cheios = d.anos.map((_, i) => i).filter((i) => Object.values(d.fatias).every((f) => f[i] !== null)), so = (l: (number | null)[]) => cheios.map((i) => l[i]!), eq = d.fatias.equipamento[fim];
  const excel = `https://www.nato.int/content/dam/nato/webready/documents/finance/def-exp-${d.edicao}-en.xlsx`, ligacao = <>NATO, <a href={excel}>Defence Expenditure of NATO Countries</a>, edição de {d.edicao}</>, estimativas = <>Os valores de {d.estimados.join(" e ")} são estimativas</>;
  const hoje = new Date();
  return (
    <Pagina>
      <div className="pagina-org pagina-nato" data-fundo="marinho">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link></nav>
          <PartilharPagina cartao={cartaoNato()} />
        </div>
        <Parada mapa={mapa} vista={VISTA_NATO} />
        <Regua titulo="Secretário‑geral" lista={SECRETARIOS_NATO} fim={hoje.getFullYear() + hoje.getMonth() / 12} abre={<>O secretário‑geral preside às reuniões e representa a aliança. É escolhido por consenso, por quatro anos. O cargo foi criado em Lisboa, em fevereiro de 1952.</>}
          sobre={[
            { nome: "Decisões", texto: <>O Conselho do Atlântico Norte, com um representante de cada país. As decisões são tomadas por consenso, sem votações.</> },
            { nome: "Representante de Portugal", texto: <>O embaixador Paulo Vizeu Pinheiro, desde outubro de 2024.</> },
          ]}
          fonte={<>Fonte: NATO, <a href="https://www.nato.int/en/about-us/organization/who-we-are/nato-secretaries-general">secretários‑gerais</a> e <a href="https://www.nato.int/en/about-us/organization/who-we-are/member-country-representatives/portugal-permanent-representatives">representantes de Portugal</a>. Fotografia de Mark Rutte: NATO</>} />
        <Defesa anos={tudo.anos} pib={tudo.pib} estimados={d.estimados} />
        <Aliados anos={tudo.anos} estimados={d.estimados} pib={tudo.pib} fonte={<>Fonte: {ligacao}, e comunicados anuais desde 1971. {estimativas}</>} />
        <Fatias anos={so(d.anos)} euros={so(d.euros)} fatias={Object.fromEntries(Object.entries(d.fatias).map(([k, v]) => [k, so(v)]))} seguinte={eq !== null && !cheios.includes(fim) ? { ano, valor: n(eq) } : null} fonte={<>Fonte: {ligacao}. {estimativas}</>} />
        <EmPortugal />
        <Ficha iso="nato" daBandeira="da NATO" factos={[
          ["Nome", "Organização do Tratado do Atlântico Norte"],
          ["Bandeira", <>Uma rosa dos ventos, que simboliza o caminho para a paz, num círculo que representa a união, sobre o azul do Atlântico<Info sobre="a bandeira">O emblema foi adotado a 14 de outubro de 1953.</Info></>],
          ["Hino", <>De André Reichling, luxemburguês. É oficial desde 2018 e não tem letra<Info sobre="o hino">É tocado nas cerimónias desde 1989. Nesse ano cantou‑se também um «Hino do Atlântico», do português José Ludovice.</Info></>],
          ["Lema", <>«Animus in consulendo liber», do latim: na discussão, espírito livre</>],
        ]}>A NATO reúne 32 países da Europa e da América do Norte. As decisões exigem o acordo de todos.</Ficha>
        <Casa id="sede" titulo="A sede, em Bruxelas" sede={SEDE_NATO} texto="O edifício tem oito alas entrelaçadas, que simbolizam a união."
          factos={[["Mudança", "2018, no edifício atual"], ["Em Bruxelas desde", "1967; antes, Londres e Paris"], ["Trabalhadores", "Cerca de 4 000 pessoas"], ["Reuniões", "Cerca de 6 000 por ano"]]}
          fonte={<>Fontes: <a href="https://www.nato.int/en/about-us/organization">NATO</a> e <a href="https://datastore.brussels/">Paradigm, UrbIS</a> (CC0), o modelo oficial da cidade, de que o Lusómetro fez a maquete. O telhado é desenhado, porque a fotografia aérea oficial está desfocada por motivos de segurança</>} />
      </div>
    </Pagina>
  );
}
