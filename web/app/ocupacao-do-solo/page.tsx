import fs from "node:fs";
import path from "node:path";

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { OcupacaoSolo } from "@/components/ocupacaoSolo/OcupacaoSolo";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoOcupacaoSolo } from "@/lib/cartoes/solo";
import { lerDados } from "@/lib/estradasDados";
import { analiseSolo, type ConcelhosSolo, type DadosSolo } from "@/lib/ocupacaoSolo";
import { concelhos } from "@/lib/territorio";

import "../parlamento/parlamento.css";
import "./ocupacao-solo.css";

export const metadata: Metadata = {
  title: "Ocupação do solo em Portugal: florestas, agricultura, matos e cidades",
  description: "Mapa da ocupação do solo de Portugal continental de 1995 a 2025: florestas, agricultura, pastagens, matos, território artificializado e água, no país e em cada concelho.",
  alternates: { canonical: "/ocupacao-do-solo" },
};

export default async function PaginaOcupacaoSolo() {
  const d = lerDados<DadosSolo>("ocupacao-solo.json");
  if (!d) notFound();
  const por = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public", "solo", "concelhos.json"), "utf-8")) as ConcelhosSolo, lista = await concelhos(), mapa = new Map(lista.map((c) => [c.codigo, c]));
  const nomes = Object.fromEntries(por.concelhos.map((c) => { const t = mapa.get(c[0])!; return [c[0], { nome: t.nome, slug: t.slug }]; }));
  return (
    <Pagina>
      <div className="pagina-solo">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/energia-e-ambiente">Energia e ambiente</Link></nav>
          <PartilharPagina cartao={cartaoOcupacaoSolo(d, por, nomes)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="ocupacao-do-solo" tamanho={72} classe="tema-icone" />
          <h1>Ocupação do solo</h1>
          <p className="tema-resumo">Área de Portugal continental ocupada por florestas, agricultura, pastagens, matos, água e território artificializado desde 1995, no país e em cada concelho. <Info sobre="estes dados">A Carta de Uso e Ocupação do Solo é feita pela Direção-Geral do Território com fotografias aéreas. Divide o continente em polígonos e dá a cada um a classe que o ocupa. As áreas por concelho e as mudanças entre anos são calculadas pelo Lusómetro com essas cartas e com os limites da Carta Administrativa Oficial de Portugal de 2025. A soma de cada classe foi confirmada com a da Direção-Geral do Território.</Info></p>
        </header>
        <OcupacaoSolo d={d} nomes={nomes} frases={<section className="oso-seccao" aria-labelledby="oso-frases"><TituloSeccao id="oso-frases" fonte="Direção‑Geral do Território, Carta de Uso e Ocupação do Solo">Principais resultados</TituloSeccao><Analise itens={analiseSolo(d, por, mapa)} /></section>} />
        <p className="parlamento-nota nota-fim">
          Fonte: Direção-Geral do Território, Carta de Uso e Ocupação do Solo, <a href="https://dados.gov.pt/datasets/carta-de-uso-e-ocupacao-do-solo-cos-serie-1-1995v2-2018v2">série de 1995 a 2018</a> e <a href="https://dados.gov.pt/datasets/carta-de-uso-e-ocupacao-do-solo-cos-serie-2-2018v4-2025v1">série de 2018 a 2025</a>, e Carta Administrativa Oficial de Portugal de 2025, com licença CC BY 4.0. Cálculos do Lusómetro. Ver também <Link href="/incendios">Incêndios</Link>, <Link href="/areas-protegidas">Áreas protegidas</Link>, <Link href="/relevo">Relevo</Link> e <Link href="/do-campo-a-mesa">Agricultura</Link>.
        </p>
      </div>
    </Pagina>
  );
}
