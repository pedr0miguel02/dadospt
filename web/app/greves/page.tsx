import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { CabecaTema } from "@/components/CabecaTema";
import { Atividades, Calendario, Minimos, PorAno } from "@/components/greves/Greves";
import { Pagina } from "@/components/Pagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoGreves } from "@/lib/cartoes/novas";
import { lerDados } from "@/lib/estradasDados";
import { type DadosGreves, MES, n0, p } from "@/lib/greves";
import { dataLonga } from "@/lib/periodos";

import "./greves.css";

export const metadata: Metadata = {
  title: "Greves em Portugal: avisos prévios e serviços mínimos",
  description: "Número de avisos prévios de greve em cada mês desde 2016 e em cada ano desde 2005, por atividade económica, e como foram definidos os serviços mínimos.",
  alternates: { canonical: "/greves" },
};

export default function PaginaGreves() {
  const d = lerDados<DadosGreves>("temas/greves.json");
  if (!d) notFound();
  const F = "Direção‑Geral do Emprego e das Relações de Trabalho", u = d.anos.at(-1)!, fechado = d.anos.findLast((a) => !a.ate)!, max = d.anos.reduce((a, b) => (b.avisos > a.avisos ? b : a)), mes = d.meses.reduce((a, b) => (b.avisos > a.avisos ? b : a)), nome = (m: string) => `${MES[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`;
  const porMes = MES.map((n, i) => { const l = d.meses.filter((x) => Number(x.m.slice(5)) === i + 1); return [n, l.reduce((s, x) => s + x.avisos, 0) / l.length] as const; }).sort((a, b) => b[1] - a[1]), com = d.anos.filter((a) => a.minimos !== undefined), soma = (c: "minimos" | "acordos" | "ces" | "despachos") => com.reduce((s, a) => s + a[c]!, 0);
  const ate = u.ate ? d.meses.filter((x) => x.m.startsWith(String(u.ano - 1)) && Number(x.m.slice(5)) <= u.ate!).reduce((s, x) => s + x.avisos, 0) : 0;
  const frases = [
    { destaque: n0(max.avisos), texto: `Avisos prévios de greve em **${max.ano}**, o número mais alto desde ${d.anos[0].ano}. Em ${fechado.ano}, o último ano completo, foram ${n0(fechado.avisos)}.` },
    ...(u.ate ? [{ destaque: n0(u.avisos), texto: `Avisos em ${u.ano}, de janeiro a ${MES[u.ate - 1]}. Nos mesmos meses de ${u.ano - 1} foram **${n0(ate)}**.` }] : []),
    { destaque: n0(mes.avisos), texto: `Avisos num só mês, em **${nome(mes.m)}**, o máximo desde janeiro de ${d.meses[0].m.slice(0, 4)}.` },
    { destaque: porMes[0][0].replace(/^./, (c) => c.toUpperCase()), texto: `Mês com mais avisos, em média (${n0(porMes[0][1])}). O mês com menos é **${porMes.at(-1)![0]}** (${n0(porMes.at(-1)![1])}).` },
    { destaque: p((fechado.see! / fechado.avisos) * 100), texto: `Parte dos avisos de ${fechado.ano} dirigida a **empresas do Estado**.` },
    { destaque: p((soma("acordos") / soma("minimos")) * 100), texto: `Serviços mínimos definidos por **acordo entre as partes** desde ${com[0].ano}. Um tribunal arbitral decidiu ${p((soma("ces") / soma("minimos")) * 100)} e o Governo, por despacho, ${p((soma("despachos") / soma("minimos")) * 100)}.` },
  ];
  return (
    <Pagina>
      <div className="pagina-grv">
        <CabecaTema area={["/temas/emprego-e-rendimentos", "Emprego e rendimentos"]} icone="greves" titulo="Greves" resumo={`Avisos prévios de greve entregues ao Ministério do Trabalho, até ${nome(d.meses.at(-1)!.m)}, por mês, por ano e por atividade.`} cartao={cartaoGreves(d)} />
        <Calendario meses={d.meses} fonte={F} />
        <PorAno anos={d.anos} fonte={F} />
        <Atividades setores={d.setores} anos={d.anos} fonte={F} />
        <Minimos anos={d.anos} fonte={F} />
        <section className="pgn-seccao" aria-labelledby="grv-frases"><TituloSeccao id="grv-frases" fonte={F}>Principais resultados</TituloSeccao><Analise itens={frases} /></section>
        <p className="parlamento-nota nota-fim">Fonte: {F} (DGERT), <a href="https://www.dgert.gov.pt/dados-de-2026-relativos-aos-avisos-previos-de-greve">relatórios mensais, trimestrais e anuais</a> dos avisos prévios de greve e dos serviços mínimos. O valor de cada mês é a diferença entre os totais acumulados de dois relatórios seguidos. Lidos a {dataLonga(d.atualizado.slice(0, 10))}.</p>
      </div>
    </Pagina>
  );
}
