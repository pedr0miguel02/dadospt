import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ApoiosAno } from "@/components/dinheiro/ApoiosAno";
import { Concentracao } from "@/components/dinheiro/Concentracao";
import { ProcurarNome } from "@/components/dinheiro/ProcurarNome";
import { MapaFundos } from "@/components/fundos/MapaFundos";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoApoios } from "@/lib/cartoes/dinheiro";
import { anosApoios, apoiosDasCamaras, apoiosDoAno } from "@/lib/dinheiroPublico";
import { euros } from "@/lib/euros";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "../contratos/contratos.css";
import "../fundos-europeus/fundos.css";
import "@/components/graficos/graficos.css";
import "@/components/dinheiro/dinheiro.css";

export const metadata: Metadata = {
  title: "Apoios públicos: quem dá, quem recebe e para quê",
  description: "Os subsídios e apoios que o Estado, as câmaras e as regiões autónomas dão a empresas, associações e pessoas, ano a ano, com procura por entidade e o mapa das câmaras.",
  alternates: { canonical: "/apoios-publicos" },
};

const chave = (n: string) => n.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/^(municipio|camara municipal) (de |do |da |dos |das )?/, "").replace(/[^a-z ]/g, "").trim();

export default async function ApoiosPublicos() {
  const r = anosApoios();
  const ultimo = r && apoiosDoAno(r.anos.at(-1)!.ano);
  const cam = apoiosDasCamaras();
  if (!r || !ultimo || !cam) notFound();
  const lugares = await concelhos();
  const porNome = new Map(lugares.map((c) => [chave(c.nome.replace(/\s*\(.*\)/, "")), c.codigo]));
  const valores: Record<string, number> = {};
  for (const l of cam.linhas) {
    const k = chave(l.nome);
    // Há duas Lagoas (Algarve e São Miguel) e duas Calhetas (Madeira e São Jorge): só entram quando a lista as distingue
    const c = /lagoa|calheta/.test(k) && !porNome.has(k) ? undefined : porNome.get(k);
    if (c && !(c in valores)) valores[c] = l.valor;
  }
  const garantias = r.anos.reduce((s, a) => s + a.garantias, 0);
  return (
    <Pagina>
      <div className="pagina-apoios">
        <div>
          <div className="caminho-linha">
            <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link></nav>
            <PartilharPagina cartao={cartaoApoios(ultimo)} />
          </div>
          <header className="tema-cabeca">
            <IconeTema tema="apoios-publicos" tamanho={72} classe="tema-icone" />
            <h1>Apoios públicos</h1>
            <p className="tema-resumo">
              Os subsídios e outros apoios das entidades públicas a empresas, associações e pessoas: quem os dá, quem os recebe e para quê.
              <Info sobre="esta lista">
                A lei obriga as entidades públicas a comunicar todos os anos os apoios que dão, e a Inspeção-Geral de Finanças publica a lista tal como a recebe, sem corrigir erros ou faltas. Não entram as
                transferências entre entidades públicas nem as prestações sociais. A maior parte dos organismos do Governo dos Açores não comunicou dados. As pessoas singulares só se somam, sem nome. As garantias do Fundo de Contragarantia
                Mútuo a empréstimos ({euros(garantias)} de {r.anos[0].ano} a {ultimo.ano}) ficam de fora, porque não são dinheiro entregue.
              </Info>
            </p>
          </header>
        </div>
        <ApoiosAno anos={r.anos} inicial={ultimo} />
        <section aria-labelledby="apo-conc">
          <TituloSeccao id="apo-conc" ler={<>São cem quadradinhos, que valem todo o dinheiro. As cores separam as que recebem mais das outras: se poucas entidades ocupam muitos quadradinhos, o dinheiro está concentrado nelas.</>}>Como se reparte entre as entidades</TituloSeccao>
          <Concentracao partes={ultimo.concentracao} total={ultimo.coletivas} frase={`As 100 entidades que mais recebem ficam com {p} do valor dado a empresas e associações em ${ultimo.ano}.`} />
        </section>
        <section aria-labelledby="apo-mapa">
          <TituloSeccao id="apo-mapa" ler={<>Quanto mais escuro o concelho, maior o valor. Ao lado, cada ponto é um concelho, do valor mais baixo, à esquerda, ao mais alto, à direita. O gráfico de baixo conta quantos concelhos há em cada intervalo: a coluna mais alta é o valor mais comum.</>}>O que dá cada câmara</TituloSeccao>
          <MapaFundos medidas={[{ id: "camaras", rotulo: "Apoios da câmara", nome: "Apoios dados pela câmara municipal", data: cam.ano, frequencia: "anual", valores, fonte: "Inspeção-Geral de Finanças", url: r.pagina }]} />
        </section>
        <section aria-labelledby="apo-procura">
          <TituloSeccao id="apo-procura">Procurar uma entidade</TituloSeccao>
          <ProcurarNome ficheiro="apoios-lista.json" exemplo="Nome da empresa, clube ou associação" unidade={["apoio", "apoios"]} principal="Quem mais deu" sugestoes={["Bombeiros", "Santa Casa", "Futebol", "Teatro", "Universidade", "Banda"]} />
        </section>
        <p className="parlamento-nota nota-fim">Fonte: <a href={r.pagina}>Inspeção-Geral de Finanças</a>, em dados.gov.pt. Lido a {dataLonga(r.atualizado.slice(0, 10))}. Os impostos que as empresas não pagam estão nos <Link href="/beneficios-fiscais">benefícios fiscais</Link>.</p>
      </div>
    </Pagina>
  );
}
