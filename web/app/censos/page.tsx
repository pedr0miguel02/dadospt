import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Censos } from "@/components/censos/Censos";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoCensos } from "@/lib/cartoes/pessoas";
import { analiseCensos, dadosCensos } from "@/lib/censos";
import { concelhos } from "@/lib/territorio";
import { dataLonga } from "@/lib/periodos";

import "./censos.css";

export const metadata: Metadata = {
  title: "Os censos de 1864 a 2021, concelho a concelho",
  description: "Quanta gente vivia em cada concelho desde 1864, em que ano teve mais, que idades tinha, até onde estudou, o estado civil e o tamanho das famílias.",
  alternates: { canonical: "/censos" },
};

export default async function PaginaCensos() {
  const d = dadosCensos();
  if (!d) notFound();
  const { PT, ...lugares } = d.lugares, nomes = (await concelhos()).filter((c) => lugares[c.codigo]).map((c) => [c.codigo, c.nome] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], "pt")), nome = new Map(nomes), u = d.anos.length - 1;
  return (
    <Pagina>
      <div className="pagina-censos">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/populacao">População</Link></nav>
          <PartilharPagina cartao={cartaoCensos(d.anos, PT.p)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="censos" tamanho={72} classe="tema-icone" />
          <h1>Os censos, de {d.anos[0]} a {d.anos[u]}</h1>
          <p className="tema-resumo">
            Quem vivia em cada concelho nos {d.anos.length} recenseamentos da população: quantos eram, que idades tinham, até onde estudaram e com quem viviam.
            <Info sobre="estes dados">São as séries longas dos Recenseamentos da População, que o INE reuniu a partir de todos os censos desde o de {d.anos[0]}. Os mais antigos contam quem estava presente no dia do censo e os mais recentes quem lá vivia habitualmente; por isso, pequenas diferenças entre censos antigos e recentes não querem dizer nada.</Info>
          </p>
        </header>
        <Censos anos={d.anos} grupos={d.grupos} pop={Object.fromEntries(Object.entries(lugares).map(([c, x]) => [c, x.p]))} tamanho={d.tamanhoFamilia} nomes={nomes} pais={PT} primeiro={{ codigo: "0502", dados: lugares["0502"] }}
          frases={<section aria-labelledby="cen-frases"><TituloSeccao id="cen-frases">O que os números mostram</TituloSeccao><Analise itens={analiseCensos(d, (c) => nome.get(c) ?? c)} /></section>} />
        <p className="parlamento-nota nota-fim">Fonte: <a href={d.url}>{d.fonte}</a>. Lido a {dataLonga(d.atualizado.slice(0, 10))}. As estimativas de cada ano estão em <Link href="/temas/populacao">População</Link>.</p>
      </div>
    </Pagina>
  );
}
