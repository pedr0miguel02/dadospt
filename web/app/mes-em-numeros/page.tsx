import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { CabecaTema } from "@/components/CabecaTema";
import { Folha } from "@/components/mes/Mes";
import { Pagina } from "@/components/Pagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoMes } from "@/lib/cartoes/novas";
import { n0 } from "@/lib/greves";
import { dadosMes } from "@/lib/mes";
import { dizerVariacao, MESES_ANO, nomeMes, recorde, variacao } from "@/lib/mesTipos";
import { dataLonga } from "@/lib/periodos";

import "./mes.css";

export const metadata: Metadata = {
  title: "O mês em números",
  description: "Dezoito indicadores oficiais de Portugal em cada mês: preços, desemprego, exportações, casas, nascimentos, turismo e outros, comparados com o ano anterior.",
  alternates: { canonical: "/mes-em-numeros" },
};

export default function PaginaMes() {
  const d = dadosMes();
  if (!d) notFound();
  const k = d.ultimo, mes = d.meses[k], nm = MESES_ANO[Number(mes.slice(5)) - 1], s = (slug: string) => d.series.find((x) => x.slug === slug), v = (slug: string, i = k) => s(slug)?.v[i] ?? null, val = (slug: string) => { const x = s(slug), q = x ? variacao(x, k) : null; return x && q !== null ? dizerVariacao(x, q) : null; };
  const frases: { destaque: string; texto: string }[] = [], nas = v("nascimentos"), ob = v("obitos"), ex = v("exportacoes-de-bens"), im = v("importacoes-de-bens"), cri = v("empresas-criadas"), enc = v("empresas-encerradas"), mM = (x: number) => (x / 1000).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (nas !== null && ob !== null) frases.push({ destaque: n0(nas - ob).replace("-", "−"), texto: `Diferença entre os nascimentos (${n0(nas)}) e os óbitos (${n0(ob)}) em **${nomeMes(mes)}**.` });
  if (ex !== null && im !== null) frases.push({ destaque: `${mM(ex - im).replace("-", "−")} mil M€`, texto: `Diferença entre as **exportações** e as **importações** de bens. As exportações foram de ${mM(ex)} mil milhões de euros (${val("exportacoes-de-bens")} num ano) e as importações de ${mM(im)} mil milhões (${val("importacoes-de-bens")}).` });
  if (cri !== null && enc !== null) frases.push({ destaque: (cri / enc).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 }), texto: `Empresas **criadas** por cada empresa encerrada: ${n0(cri)} criadas e ${n0(enc)} encerradas.` });
  const altos = d.series.flatMap((x) => { const r = recorde(x, d.meses, k); return r?.tipo === "mais alto" ? [x.nome.toLowerCase()] : []; }), baixos = d.series.flatMap((x) => { const r = recorde(x, d.meses, k); return r?.tipo === "mais baixo" ? [x.nome.toLowerCase()] : []; }), junta = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} e ${l.at(-1)}` : l[0]);
  if (altos.length) frases.push({ destaque: String(altos.length), texto: `Indicadores com o **valor mais alto** num mês de ${nm} desde 2015: ${junta(altos)}.` });
  if (baixos.length) frases.push({ destaque: String(baixos.length), texto: `Indicadores com o **valor mais baixo** num mês de ${nm} desde 2015: ${junta(baixos)}.` });
  return (
    <Pagina>
      <div className="pagina-mes">
        <CabecaTema area={["/indicadores", "Indicadores"]} icone="mes-em-numeros" titulo="O mês em números" resumo={`Os mesmos ${d.series.length} indicadores em cada mês, de preços a nascimentos, comparados com o mesmo mês do ano anterior.`} cartao={cartaoMes(d)} />
        <Folha d={d} />
        {frases.length > 0 && <section className="pgn-seccao" aria-labelledby="mes-frases"><TituloSeccao id="mes-frases" fonte={[...new Set(d.series.map((x) => x.fonte))].join(", ")}>Principais resultados de {nomeMes(mes)}</TituloSeccao><Analise itens={frases} /></section>}
        <p className="parlamento-nota nota-fim">Fontes: {[...new Set(d.series.map((x) => x.fonte))].join(", ")}. A fonte exata de cada indicador está na página dele. Os valores mais recentes podem ser provisórios e ser revistos pela fonte.{d.atualizado ? ` Última verificação: ${dataLonga(d.atualizado.slice(0, 10))}.` : ""}</p>
      </div>
    </Pagina>
  );
}
