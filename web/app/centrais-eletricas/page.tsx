import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Centrais } from "@/components/geologia/Centrais";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoCentrais } from "@/lib/cartoes/pessoas";
import { analiseCentrais, concelhosDe, dadosCentrais } from "@/lib/geologia";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "./centrais.css";

export const metadata: Metadata = {
  title: "Centrais elétricas no mapa: eólicas, solares e barragens",
  description: "Onde estão os aerogeradores, as centrais solares, as barragens e as centrais a biomassa, como o mapa se encheu desde 1991 e o que há em cada concelho.",
  alternates: { canonical: "/centrais-eletricas" },
};

export default async function PaginaCentrais() {
  const x = dadosCentrais();
  if (!x) notFound();
  const { fonte, url, atualizado, ...d } = x, m = new Map<string, number[]>(), nomes = new Set((await concelhos()).map((c) => c.nome));
  d.centrais.forEach((c, i) => { for (const l of concelhosDe(c.l)) if (nomes.has(l)) m.set(l, [...(m.get(l) ?? []), i]); });
  const lugares = [...m].map(([nome, ix]) => ({ nome, ix })).sort((a, b) => b.ix.length - a.ix.length);
  return (
    <Pagina>
      <div className="pagina-centrais">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/energia-e-ambiente">Energia e ambiente</Link></nav>
          <PartilharPagina cartao={cartaoCentrais(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="centrais-eletricas" tamanho={72} classe="tema-icone" />
          <h1>As centrais elétricas</h1>
          <p className="tema-resumo">
            Cada aerogerador, cada central solar e cada barragem com licença, no sítio onde está e no ano em que apareceu.
            <Info sobre="estes dados">É o cadastro da Direção-Geral de Energia e Geologia, que licencia as centrais do Continente. Diz onde estão e quando foram licenciadas, e não quanta eletricidade produzem.</Info>
          </p>
        </header>
        <Centrais d={d} concelhos={lugares} frases={<section aria-labelledby="cee-frases"><TituloSeccao id="cee-frases">O que os números mostram</TituloSeccao><Analise itens={analiseCentrais(d)} /></section>} />
        <p className="parlamento-nota nota-fim">Fonte: <a href={url}>{fonte}</a>, dados abertos com licença CC BY 4.0. Lido a {dataLonga(atualizado.slice(0, 10))}. O que produzem está em <Link href="/eletricidade">De onde vem a eletricidade</Link>.</p>
      </div>
    </Pagina>
  );
}
