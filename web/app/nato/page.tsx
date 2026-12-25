import type { Metadata } from "next";

import "@/app/historias/historias.css";
import "@/app/edificios-da-uniao/edificios.css";
import "@/components/organizacoes/organizacoes.css";
import "./nato.css";

import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Adesoes } from "@/components/nato/Adesoes";
import { Aliados } from "@/components/nato/Aliados";
import { Defesa, type LinhaDefesa } from "@/components/nato/Defesa";
import { EmPortugal } from "@/components/nato/EmPortugal";
import { Fatias } from "@/components/nato/Fatias";
import { Casa } from "@/components/organizacoes/Casa";
import { Dirigentes } from "@/components/organizacoes/Dirigentes";
import { Ficha } from "@/components/organizacoes/Ficha";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { cartaoNato } from "@/lib/cartoes/mundo";
import { DEFESA_ANTES, SECRETARIOS_NATO, SEDE_NATO } from "@/lib/nato";
import { dadosNato, mapaNato, VISTA_NATO } from "@/lib/natoDados";

export const metadata: Metadata = {
  title: "Portugal na NATO",
  description: "Portugal foi um dos doze fundadores da NATO, em 1949. Quem a dirige, os 32 países, quanto gasta cada um em defesa e o que a aliança tem em Portugal.",
  alternates: { canonical: "/nato" },
};

const n = (v: number, c = 0) => v.toLocaleString("pt-PT", { minimumFractionDigits: c, maximumFractionDigits: c });

export default function Nato() {
  const d = dadosNato(), mapa = mapaNato(), fim = d.anos.length - 1, ano = d.anos[fim];
  const linhas: LinhaDefesa[] = [...DEFESA_ANTES, ...d.anos.map((a, i) => [a, d.pib.PT[i]!, d.pib.aliados[i]!, d.pib.US[i]!] as LinhaDefesa)];
  // As quatro partes só vêm completas até ao ano passado: do ano corrente, a NATO só publica o equipamento
  const cheios = d.anos.map((_, i) => i).filter((i) => Object.values(d.fatias).every((f) => f[i] !== null)), so = (l: (number | null)[]) => cheios.map((i) => l[i]!), eq = d.fatias.equipamento[fim];
  const excel = `https://www.nato.int/content/dam/nato/webready/documents/finance/def-exp-${d.edicao}-en.xlsx`, fonte = <>Fonte: NATO, <a href={excel}>Defence Expenditure of NATO Countries</a>, edição de {d.edicao}. Os valores de {d.estimados.join(" e ")} são estimativas</>;
  const hoje = new Date();
  return (
    <Pagina>
      <div className="pagina-org pagina-nato">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link></nav>
          <PartilharPagina cartao={cartaoNato()} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="nato" tamanho={72} classe="tema-icone" />
          <h1>Portugal na NATO</h1>
          <p className="tema-resumo">Portugal é um dos doze países que fundaram a aliança, em 1949.</p>
        </header>
        <Ficha iso="nato" daBandeira="da NATO" factos={[
          ["Nasceu", "A 4 de abril de 1949, em Washington"], ["Hoje", "32 países da Europa e da América do Norte"],
          ["Bandeira", <>Uma rosa dos ventos, que aponta o caminho para a paz, num círculo de união, sobre o azul do Atlântico<Info sobre="a bandeira">O emblema foi adotado a 14 de outubro de 1953.</Info></>],
          ["Hino", <>De André Reichling, luxemburguês. É oficial desde 2018 e não tem letra<Info sobre="o hino">Toca‑se nas cerimónias desde 1989. Nesse ano cantou‑se também um «Hino do Atlântico», do português José Ludovice.</Info></>],
          ["Lema", <>«Animus in consulendo liber», do latim: na discussão, espírito livre</>],
        ]}>Organização do Tratado do Atlântico Norte. Um ataque a um dos países é tratado como um ataque a todos: é o artigo 5.º do tratado.</Ficha>
        <Dirigentes id="secretario-geral" titulo="Quem dirige a NATO" lista={SECRETARIOS_NATO} fim={hoje.getFullYear() + hoje.getMonth() / 12} abre={<>O secretário‑geral conduz as reuniões e fala pela aliança. É escolhido por consenso, por quatro anos. O cargo foi criado em Lisboa, em fevereiro de 1952.</>}
          sobre={[
            { nome: "Quem decide", texto: <>O Conselho do Atlântico Norte, com um representante de cada país. As decisões tomam‑se por consenso: não há votações.</> },
            { nome: "Quem fala por Portugal", texto: <>O embaixador Paulo Vizeu Pinheiro, desde outubro de 2024.</> },
          ]}
          fonte={<>Fonte: NATO, <a href="https://www.nato.int/en/about-us/organization/who-we-are/nato-secretaries-general">secretários‑gerais</a> e <a href="https://www.nato.int/en/about-us/organization/who-we-are/member-country-representatives/portugal-permanent-representatives">representantes de Portugal</a></>} />
        <Adesoes mapa={mapa} vista={VISTA_NATO} />
        <Defesa linhas={linhas} estimados={d.estimados} />
        <Aliados anos={d.anos} estimados={d.estimados} pib={d.pib} fonte={fonte} />
        <Fatias anos={so(d.anos)} euros={so(d.euros)} fatias={Object.fromEntries(Object.entries(d.fatias).map(([k, v]) => [k, so(v)]))} seguinte={eq !== null && !cheios.includes(fim) ? { ano, valor: n(eq) } : null} fonte={fonte} />
        <EmPortugal />
        <Casa id="sede" titulo="A sede, em Bruxelas" sede={SEDE_NATO} texto="Oito alas compridas encaixam umas nas outras como dedos entrelaçados, em sinal de união."
          factos={[["Mudança", "2018, para o edifício novo"], ["Em Bruxelas desde", "1967; antes, Londres e Paris"], ["Trabalham lá", "Cerca de 4000 pessoas"], ["Reuniões", "Cerca de 6000 por ano"]]}
          fonte={<>Fontes: <a href="https://www.nato.int/en/about-us/organization">NATO</a> e <a href="https://datastore.brussels/">Paradigm, UrbIS</a> (CC0), o modelo oficial da cidade, de que o Lusómetro fez a maquete. O telhado é desenhado: a fotografia aérea oficial vem desfocada por segurança</>} />
      </div>
    </Pagina>
  );
}
