import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { Urgencias } from "@/components/urgencias/Urgencias";
import { cartaoUrgencias } from "@/lib/cartoes/pessoas";
import { extenso, isoDe } from "@/lib/dias";
import { dataLonga } from "@/lib/periodos";
import { analiseUrgencias, dadosUrgencias, diasUrgencias, ultimoDia } from "@/lib/urgencias";
import { minutos, REGIOES_URG } from "@/lib/urgenciasTipos";

import "./urgencias.css";

export const metadata: Metadata = {
  title: "Urgências dos hospitais: quanto se espera, dia a dia",
  description: "A espera nas urgências dos hospitais do SNS em cada dia desde 2016, por região, quantas pessoas lá foram, as cores da triagem de Manchester por ano e por hospital, e os tipos de urgência.",
  alternates: { canonical: "/urgencias" },
};

export default function PaginaUrgencias() {
  const d = dadosUrgencias(), s = diasUrgencias();
  if (!d || !s) notFound();
  const u = ultimoDia(s), pt = s.valores.pt, u0 = pt.episodios.length - 1;
  return (
    <Pagina>
      <div className="pagina-urgencias">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/saude">Saúde</Link></nav>
          <PartilharPagina cartao={cartaoUrgencias(d, s)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="urgencias" tamanho={72} classe="tema-icone" />
          <h1>As urgências, dia a dia</h1>
          <p className="tema-resumo">
            A {extenso(u.iso)}, esperou-se em média {minutos(pt.espera[u.k]!)} entre a triagem e o médico nas urgências do SNS no Continente.
            <Info sobre="estes dados">São os valores que os hospitais do SNS comunicam ao Portal da Transparência. Não entram os hospitais privados nem os da Madeira e dos Açores. Os valores dos últimos dois meses são provisórios.</Info>
          </p>
        </header>
        <Urgencias d={d} inicio={s.inicio} pais={pt} ultimos={Object.fromEntries(REGIOES_URG.map(([r]) => [r, s.valores[r].espera[u0] ?? null]))} ate={Object.fromEntries(REGIOES_URG.map(([r]) => { const e = s.valores[r].espera; let k = e.length - 1; while (k > 0 && e[k] === null) k--; return [r, isoDe(s.inicio, k)]; }))} frases={<section aria-labelledby="urg-frases"><TituloSeccao id="urg-frases">O que as urgências mostram</TituloSeccao><Analise itens={analiseUrgencias(d, s)} /></section>} />
        <p className="parlamento-nota nota-fim">
          Fonte: Portal da Transparência do SNS, {Object.values(d.urls).map((x, i) => <span key={x}>{i === 0 ? "" : i === 2 ? " e " : ", "}<a href={x}>{["monitorização sazonal", "triagem de Manchester", "tipos de urgência"][i]}</a></span>)}, lidos a {dataLonga(s.atualizado.slice(0, 10))}. As chamadas para o 112 estão em <Link href="/emergencia-medica">Quando se liga para o 112</Link>.
        </p>
      </div>
    </Pagina>
  );
}
