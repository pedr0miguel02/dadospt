import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Agua } from "@/components/agua/Agua";
import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { analiseAgua, dadosAgua } from "@/lib/agua";
import { RAMOS } from "@/lib/aguaTipos";
import { cartaoAgua } from "@/lib/cartoes/pessoas";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "./agua.css";

export const metadata: Metadata = {
  title: "A água da torneira: quanto custa, quanta se perde e se é segura",
  description: "A conta da água, do saneamento e do lixo em cada concelho, a água que se perde em fugas, a qualidade da água e a nota do regulador a quem presta o serviço.",
  alternates: { canonical: "/agua-da-torneira" },
};

export default async function PaginaAgua() {
  const d = dadosAgua();
  if (!d) notFound();
  const nomes = (await concelhos()).map((c) => [c.codigo, c.nome] as [string, string]), nome = new Map(nomes), u = d.anos.length - 1, us = d.anosSegura.length - 1;
  const precos = Object.fromEntries(Object.entries(d.concelhos).map(([k, x]) => [k, RAMOS.map((r) => x.p[r.id]?.[u] ?? null)]));
  return (
    <Pagina>
      <div className="pagina-agua">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/energia-e-ambiente">Energia e ambiente</Link></nav>
          <PartilharPagina cartao={cartaoAgua(d.total, d.anos[u])} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="agua-da-torneira" tamanho={72} classe="tema-icone" />
          <h1>A água da torneira</h1>
          <p className="tema-resumo">
            Quanto custa em cada concelho, quanta se perde pelo caminho e se é segura. Com o saneamento e o lixo, que vêm na mesma fatura.
            <Info sobre="estes dados">Os preços, as perdas e as notas são da ERSAR, a entidade que regula a água, o saneamento e os resíduos no continente. A água segura vem do INE e inclui as ilhas. Os valores são os da entidade que serve cada concelho.</Info>
          </p>
        </header>
        <Agua anos={d.anos} anosSegura={d.anosSegura} precos={precos} primeiro={{ codigo: "1106", dados: d.concelhos["1106"] }} nomes={nomes} total={d.total} segPais={d.segPais} segura1={Object.fromEntries(Object.entries(d.segura).map(([k, l]) => [k, l[us]]))} indicadores={d.indicadores} anoInd={d.ficheiro.anoIndicadores} comTaxas={d.ficheiro.comTaxasDesde}
          frases={<section aria-labelledby="agt-frases"><TituloSeccao id="agt-frases">O que os números mostram</TituloSeccao><Analise itens={analiseAgua(d, (m) => nome.get(m) ?? m)} /></section>} />
        <p className="parlamento-nota nota-fim">Fontes: <a href={d.ficheiro.url}>{d.ficheiro.fonte}</a>, em www.ersar.pt ({d.ficheiro.nota}) e <a href={d.ficheiro.urlSegura}>{d.ficheiro.fonteSegura}</a>. Lido a {dataLonga(d.ficheiro.atualizado.slice(0, 10))}. Mais indicadores em <Link href="/temas/energia-e-ambiente">Energia e ambiente</Link>.</p>
      </div>
    </Pagina>
  );
}
