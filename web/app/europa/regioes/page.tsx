import { verificadoEm } from "@/lib/verificado";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { RegioesEuropa, type IndicadorRegioesCliente } from "@/components/europa/RegioesEuropa";
import { dataCurta } from "@/lib/periodos";
import { analiseRegioes, dadosRegioes, REGIOES_PT } from "@/lib/regioesUE";

import "./regioes.css";

import { cartaoRegioesUE } from "@/lib/cartoes/mundo";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Regiões portuguesas na Europa",
  description: "As nove regiões de Portugal comparadas com as outras regiões da União Europeia: PIB por habitante, emprego, educação, esperança de vida, pobreza e internet.",
  alternates: { canonical: "/europa/regioes" },
};

export default function RegioesNaEuropa() {
  const cartao = cartaoRegioesUE();
  const d = dadosRegioes();
  if (!d || !d.indicadores.length) notFound();
  const indicadores: IndicadorRegioesCliente[] = d.indicadores.map((i) => ({
    chave: i.chave, nome: i.nome, unidade: i.unidade, casas: i.casas, polaridade: i.polaridade, tema: i.tema,
    explicacao: i.explicacao, url: i.url, ano: i.ano, ue: i.ue, portugal: i.portugal,
    regioes: i.regioes.map((r) => [r.codigo, r.valor, r.lugar, r.sinal]),
  }));
  const nomes: Record<string, string> = {};
  for (const i of d.indicadores) for (const r of i.regioes) nomes[r.codigo] = r.nome;
  const maximo = Math.max(...d.indicadores.map((i) => i.regioes.length));

  return (
    <Pagina>
      <div className="pagina-tema pagina-regioes">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/europa">Europa</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="regioes-ue" tamanho={72} classe="tema-icone" />
          <h1>Regiões portuguesas na Europa</h1>
          <p className="tema-resumo">As nove regiões de Portugal comparadas com as cerca de {maximo} regiões da União Europeia, em {d.indicadores.length} indicadores do Eurostat.</p>
          <p className="rg-fonte-topo">
            Regiões NUTS 2 de 2024. Valores do Eurostat, verificados a {dataCurta(verificadoEm("paises", d.verificado).slice(0, 10))}; os valores estimados não estão incluídos.
          </p>
        </header>

        <RegioesEuropa indicadores={indicadores} nomes={nomes} nomesPT={REGIOES_PT} />

        <section className="rg-notas" aria-labelledby="rg-analise">
          <TituloSeccao id="rg-analise">Principais resultados<Info sobre="esta análise">Textos gerados automaticamente a partir dos dados do Eurostat, com regras fixas. «Entre as melhores» e «entre as piores» são o primeiro e o último quarto das regiões com valor em cada indicador.</Info></TituloSeccao>
          <Analise itens={analiseRegioes(d)} />
        </section>

        <section className="rg-notas" aria-labelledby="rg-notas">
          <TituloSeccao id="rg-notas">Notas de leitura</TituloSeccao>
          <ul>
            <li>As regiões são as NUTS 2, a divisão que o Eurostat usa para comparar as regiões da Europa. Em Portugal são nove desde 2024: Norte, Centro, Oeste e Vale do Tejo, Grande Lisboa, Península de Setúbal, Alentejo, Algarve e as regiões autónomas dos Açores e da Madeira.</li>
            <li>Cada indicador mostra o ano mais recente com valores para a maior parte das regiões. Os valores que o Eurostat marca como estimados não são incluídos; os provisórios e os de baixa fiabilidade são incluídos e estão assinalados.</li>
            <li>A posição é contada do melhor valor para o pior, pela direção de cada indicador: no desemprego, na pobreza e no abandono escolar, o 1.º lugar é o valor mais baixo.</li>
            <li>A média da UE e o valor de Portugal são os que o Eurostat publica no mesmo conjunto de dados; quando não os publica, não são apresentados.</li>
          </ul>
        </section>
      </div>
    </Pagina>
  );
}
