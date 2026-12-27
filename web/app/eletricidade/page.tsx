import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Mercado } from "@/components/eletricidade/Mercado";
import { HorasDoAno, MediasMensais, ProducaoDoDia } from "@/components/eletricidade/MercadoMais";
import { Eletricidade } from "@/components/eletricidade/Eletricidade";
import { EnergiaConcelhos } from "@/components/energia/EnergiaConcelhos";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEletricidade } from "@/lib/cartoes/dinheiro";
import { analiseEletricidade, dadosEletricidade } from "@/lib/eletricidade";
import { analiseEnergia, dadosEnergia } from "@/lib/energiaConcelhos";
import { FONTE_EREDES, PT } from "@/lib/energiaConcelhosTipos";
import { analiseMercado, dadosHorarios, dadosMercado, solDosDias } from "@/lib/mercado";
import { PAISES_UE } from "@/lib/paisesUE";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "@/components/graficos/graficos.css";
import "./eletricidade.css";
import "./mercado.css";

export const metadata: Metadata = {
  title: "Eletricidade: preço por hora, produção e consumo em Portugal",
  description: "O preço da eletricidade no mercado grossista em cada hora de hoje e de amanhã, a produção por fonte, o consumo, as trocas com Espanha e, em cada concelho, o consumo, os painéis solares e as interrupções, com dados da REN, do Eurostat e da E-REDES.",
  alternates: { canonical: "/eletricidade" },
};

export default async function PaginaEletricidade() {
  const d = dadosEletricidade();
  if (!d) notFound();
  const m = dadosMercado(), h = dadosHorarios(), REN = "REN, Data Hub";
  const e = dadosEnergia(), terras = e ? Object.fromEntries((await concelhos()).filter((c) => e.lugares[c.codigo]).map((c) => [c.codigo, { nome: c.nome, slug: c.slug }])) : {};
  const nomes = Object.fromEntries(PAISES_UE.map((p) => [p.codigo, p.nome]));
  return (
    <Pagina>
      <div className="pagina-eletricidade">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link></nav>
          <PartilharPagina cartao={cartaoEletricidade(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="eletricidade" tamanho={72} classe="tema-icone" />
          <h1>Eletricidade</h1>
          <p className="tema-resumo">Preço no mercado grossista em cada hora, produção por fonte, consumo e trocas com Espanha. Em cada concelho do continente, consumo por mês, painéis solares, postos de carregamento e interrupções.</p>
        </header>
        {m && h && <div className="elt">
          <Mercado dias={m.dias} sol={solDosDias(m.dias.map((x) => x.dia))} fonte={REN} />
          <ProducaoDoDia d={m.producao} fonte={REN} />
          <HorasDoAno fonte={REN} desde={h.desde} ultimo={m.dias.at(-1)!.dia} />
          <MediasMensais d={m.mensal} fonte={REN} ate={m.dias.at(-1)!.dia} />
          <section aria-labelledby="elm-frases"><TituloSeccao id="elm-frases" fonte={REN}>Resumo dos preços e da produção</TituloSeccao><Analise itens={analiseMercado(m, h)} /></section>
        </div>}
        <Eletricidade
          dados={d} nomes={nomes}
          frases={(
            <section aria-labelledby="elt-frases">
              <TituloSeccao id="elt-frases">Principais resultados</TituloSeccao>
              <Analise itens={analiseEletricidade(d, nomes)} />
            </section>
          )}
        />
        {e && <EnergiaConcelhos cal={e.cal} pais={e.lugares[PT]} nomes={terras} frases={<section aria-labelledby="enc-frases"><TituloSeccao id="enc-frases" fonte={FONTE_EREDES}>Principais resultados por concelho</TituloSeccao><Analise itens={analiseEnergia(e, (c) => terras[c].nome)} /></section>} />}
        <p className="parlamento-nota nota-fim">
          Fontes: {m && <><a href={m.url}>REN, Data Hub</a> (preços, produção e consumo diários), lido a {dataLonga(m.lido.slice(0, 10))}; </>}Eurostat, <a href={d.urls.nrg_cb_pem}>produção por fonte</a> e <a href={d.urls.nrg_cb_em}>importações, exportações e consumo</a>. Lido a {dataLonga(d.atualizado.slice(0, 10))}. {e && <>Valores por concelho: E-REDES, a empresa que explora a rede de distribuição de eletricidade no continente, <a href={e.url}>Portal de Dados Abertos</a> (CC BY 4.0), lido a {dataLonga(e.lido.slice(0, 10))}. Nos Açores e na Madeira a rede é de outras empresas, que não publicam estes dados. </>}As barragens estão em{" "}
          <Link href="/albufeiras">Albufeiras</Link>, o preço médio da eletricidade em <Link href="/temas/energia-e-ambiente">Energia e ambiente</Link> e a fatura de cada casa em <Link href="/simuladores/conta-da-luz">Fatura da eletricidade</Link>.
        </p>
      </div>
    </Pagina>
  );
}
