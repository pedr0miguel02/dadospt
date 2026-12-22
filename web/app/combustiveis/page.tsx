import { deLugar } from "@/lib/lugares";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Combustiveis, type ConcelhoComb } from "@/components/combustiveis/Combustiveis";
import { Analise } from "@/components/Analise";
import { analiseCombustiveis } from "@/lib/analiseDia";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { dadosCombustiveis, ORDEM_COMBUSTIVEIS } from "@/lib/combustiveis";
import { numero } from "@/lib/formato";
import { dataHora } from "@/lib/periodos";
import { concelhos as listaConcelhos, DISTRITOS } from "@/lib/territorio";

import "./combustiveis.css";

import { cartaoCombustiveis } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Preços dos combustíveis em cada posto",
  description: "O preço do gasóleo, da gasolina e do GPL em cada posto de abastecimento de Portugal continental, os mais baratos perto de si e em cada concelho, com os dados da Direção-Geral de Energia e Geologia.",
  alternates: { canonical: "/combustiveis" },
};

export default async function PaginaCombustiveis() {
  const cartao = cartaoCombustiveis();
  const d = dadosCombustiveis();
  if (!d) notFound();
  const todos = await listaConcelhos();
  const usados = new Set(d.postos.map((p) => p.c));
  const concelhos: ConcelhoComb[] = todos.filter((c) => usados.has(c.codigo)).map((c) => ({
    codigo: c.codigo, nome: c.nome, slug: c.slug, distrito: `Distrito ${deLugar(DISTRITOS.find((x) => x.codigo === c.distrito)?.nome ?? "")}`,
  }));
  const ordem = ORDEM_COMBUSTIVEIS.filter((k) => d.combustiveis[k]);
  const resumo = Object.fromEntries(ordem.map((k) => {
    const v = d.postos.filter((p) => p.p[k]).map((p) => p.p[k][0]);
    return [k, { n: v.length, min: Math.min(...v) }];
  }));
  const achados = analiseCombustiveis(d);
  return (
    <Pagina>
      <div className="pagina-tema pagina-combustiveis">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/temas/energia-e-ambiente">Energia e ambiente</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="energia-e-ambiente" tamanho={56} classe="tema-icone" />
          <h1>Combustíveis, posto a posto</h1>
          <p className="tema-resumo">
            O preço do gasóleo, da gasolina e do GPL em {numero(d.postos.length, 0)} postos de abastecimento de Portugal continental, tal
            como cada posto o comunica à Direção-Geral de Energia e Geologia. Veja os mais baratos perto de si ou num concelho.
          </p>
          <p className="cb-nota">
            Preços lidos a {dataHora(d.atualizado)}; cada um tem a data e a hora da sua última atualização.
            <Info sobre="os preços">
              Os preços são os que os postos comunicam ao portal da DGEG, que é a fonte oficial; a responsabilidade pela sua atualização é
              dos postos, e um preço muito abaixo dos outros pode ser um engano do próprio posto. Por isso cada preço mostra a data em que
              foi comunicado. Os Açores e a Madeira têm preços próprios, fixados pelos governos regionais, e não entram nesta lista.
            </Info>
          </p>
        </header>

        <Combustiveis nomes={d.combustiveis} ordem={ordem} concelhos={concelhos} resumo={resumo} />

        {achados.length > 1 && (
          <section className="cb-analise" aria-labelledby="cb-analise">
            <TituloSeccao id="cb-analise" base="cb-titulo">
              O que os preços dizem
              <Info sobre="esta análise">Frases escritas automaticamente a partir dos preços comunicados pelos postos nos últimos 30 dias, sempre com as mesmas regras. O preço do meio é o do posto que fica a meio da lista, do mais barato ao mais caro.</Info>
            </TituloSeccao>
            <Analise itens={achados} />
          </section>
        )}

        <p className="cb-fonte">
          Fonte: <a href={d.url} rel="noopener">{d.fonte}</a>. Preços em euros por litro, com IVA, como os postos os comunicam, com a data e a
          hora da última atualização de cada um. Ver também o <Link href="/indicadores/preco-da-gasolina">preço da gasolina</Link> ao
          longo dos anos.
        </p>
      </div>
    </Pagina>
  );
}
