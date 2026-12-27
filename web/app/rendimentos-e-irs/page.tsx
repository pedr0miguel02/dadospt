import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { CabecaTema } from "@/components/CabecaTema";
import { Pagina } from "@/components/Pagina";
import { Rendimentos } from "@/components/rendimentos/Rendimentos";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoRendimentos } from "@/lib/cartoes/novas";
import { lerDados } from "@/lib/estradasDados";
import { dataLonga } from "@/lib/periodos";
import { type DadosRendimentos, e0, p1 } from "@/lib/rendimentos";
import { concelhos } from "@/lib/territorio";

import "./rendimentos.css";

export const metadata: Metadata = {
  title: "Rendimentos e IRS por concelho",
  description: "Rendimento mediano declarado no IRS e imposto pago em cada um dos 308 concelhos e nas freguesias com mais contribuintes, por escalão e por grupo de rendimento, desde 2015.",
  alternates: { canonical: "/rendimentos-e-irs" },
};

export default async function PaginaRendimentos() {
  const d = lerDados<DadosRendimentos>("temas/rendimentos.json");
  if (!d) notFound();
  const nomes = Object.fromEntries((await concelhos()).map((c) => [c.codigo, c.nome])), u = d.anos.length - 1, ano = d.anos[u], por = (m: "med" | "pct" | "gini") => Object.entries(d.concelhos).flatMap(([c, x]) => (x[m][u] === null ? [] : [[nomes[c], x[m][u]!] as const])).sort((a, b) => b[1] - a[1]), med = por("med"), pct = por("pct"), gini = por("gini"), e = d.escaloes.PT.map((x) => x ?? 0), s = e.reduce((a, b) => a + b, 0), subida = Object.entries(d.concelhos).flatMap(([c, x]) => (x.med[0] && x.med[u] ? [[nomes[c], (x.med[u]! / x.med[0]! - 1) * 100] as const] : [])).sort((a, b) => b[1] - a[1]);
  const acima = Object.values(d.concelhos).filter((x) => (x.med[u] ?? 0) > d.pais.med[u]!).length, F = d.fonte;
  const frases = [
    { destaque: e0(d.pais.med[u]!), texto: `Rendimento bruto anual do contribuinte do meio, em ${ano}: metade declarou menos e metade declarou mais. Em ${d.anos[0]} eram ${e0(d.pais.med[0]!)}.` },
    { destaque: `${acima} de ${med.length}`, texto: `Concelhos com um rendimento mediano acima do valor do país. O mais alto é o de **${med[0][0]}** (${e0(med[0][1])}) e o mais baixo é o de **${med.at(-1)![0]}** (${e0(med.at(-1)![1])}).` },
    { destaque: p1(d.pais.pct[u]!), texto: `Parte do rendimento bruto declarado que foi paga em IRS no país. No concelho de **${pct[0][0]}** foi de ${p1(pct[0][1])} e no de **${pct.at(-1)![0]}** foi de ${p1(pct.at(-1)![1])}.` },
    { destaque: p1(((e[0] + e[1]) / s) * 100), texto: `Contribuintes com um rendimento bruto inferior a 10 000 euros por ano. Os que declararam **32 500 euros ou mais** são ${p1((e[5] / s) * 100)}.` },
    { destaque: String(gini[0][1]).replace(".", ","), texto: `Coeficiente de Gini de **${gini[0][0]}**, o concelho com o rendimento mais desigual. O mais igual é **${gini.at(-1)![0]}**, com ${String(gini.at(-1)![1]).replace(".", ",")}.` },
    { destaque: `+${Math.round(subida[0][1])} %`, texto: `Aumento do rendimento mediano em **${subida[0][0]}** desde ${d.anos[0]}, o maior de todos os concelhos. O menor foi em **${subida.at(-1)![0]}** (${Math.round(subida.at(-1)![1])} %). Os valores não descontam a inflação.` },
  ];
  return (
    <Pagina>
      <div className="pagina-rei">
        <CabecaTema area={["/temas/emprego-e-rendimentos", "Emprego e rendimentos"]} icone="rendimentos-e-irs" titulo="Rendimentos e IRS" resumo={`Quanto declaram e quanto pagam de IRS os contribuintes de cada concelho e freguesia, de ${d.anos[0]} a ${ano}.`} cartao={cartaoRendimentos(d, nomes)} />
        <Rendimentos d={d} nomes={nomes} frases={<section className="pgn-seccao" aria-labelledby="rei-frases"><TituloSeccao id="rei-frases" fonte={F}>Principais resultados</TituloSeccao><Analise itens={frases} /></section>} />
        <p className="parlamento-nota nota-fim">Fonte: INE, <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0012749&contexto=bd&selTab=tab2">Estatísticas do Rendimento ao nível local</a>, com os dados do IRS da Autoridade Tributária e Aduaneira. São publicadas uma vez por ano, com os rendimentos de dois anos antes. Lidos a {dataLonga(d.atualizado.slice(0, 10))}.</p>
      </div>
    </Pagina>
  );
}
