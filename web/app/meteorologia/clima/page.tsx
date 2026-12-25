import { emLugar } from "@/lib/lugares";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { RiscasCalor } from "@/components/clima/RiscasCalor";
import { TempoConcelhos } from "@/components/clima/TempoConcelhos";
import { TituloSeccao } from "@/components/TituloSeccao";
import { analiseClima, analiseTempoPais, chuvaIsolada } from "@/lib/analiseTempo";
import { dadosClima, dadosTemperatura, regioesClima } from "@/lib/clima";
import { dadosPrecipitacao } from "@/lib/meteorologia";
import { concelhos } from "@/lib/territorio";
import { FonteTempo } from "@/components/meteorologia/FonteTempo";
import { Pagina } from "@/components/Pagina";

export const metadata: Metadata = {
  title: "Temperatura e chuva de cada concelho e o calor e o frio desde 1980",
  description: "A temperatura e a chuva de cada concelho dia a dia nos últimos 30 dias e as riscas do calor e do frio em Portugal desde 1980.",
  alternates: { canonical: "/meteorologia/clima" },
};

export default async function Clima() {
  const lista = await concelhos();
  const nomesConcelhos = Object.fromEntries(lista.map((c) => [c.codigo, c.nome]));
  const slugs = Object.fromEntries(lista.map((c) => [c.codigo, c.slug]));
  const p = dadosPrecipitacao();
  const temperatura = dadosTemperatura();
  // Os últimos 30 dias de cada concelho (a página não leva os 60 guardados)
  const ultimos = <T,>(x: { datas: string[]; concelhos: Record<string, T[]> }) => ({
    datas: x.datas.slice(-30), concelhos: Object.fromEntries(Object.entries(x.concelhos).map(([c, v]) => [c, v.slice(-30)])),
  });
  const clima = await regioesClima();
  if (!temperatura && !clima) notFound();
  const achados = analiseTempoPais(nomesConcelhos);
  const isolados = chuvaIsolada(nomesConcelhos);
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-meteorologia">
        <header className="ceu-titulo">
          <h1>Clima</h1>
          <p>A temperatura e a chuva de cada concelho dia a dia, e quanto calor e quanto frio fez em cada ano desde 1980.</p>
        </header>

        {temperatura && temperatura.datas.length > 1 && (
          <section className="parlamento-seccao parlamento-primeira" aria-labelledby="mt-chuva">
            <TituloSeccao id="mt-chuva">
              <IconeTema tema="chuva" tamanho={28} classe="titulo-icone" />
              Cada concelho, dia a dia
              <Info sobre="a temperatura e a chuva dos concelhos"><Ler>Na fita, cada coluna é um dia do último mês e vai do concelho mais frio ao mais quente. Escolha um dia para o ver no mapa: azul mais frio, vermelho mais quente. Os botões trocam a máxima pela mínima ou pela chuva.</Ler>A temperatura mínima e a máxima e a precipitação das 0 às 24 horas em cada concelho do continente: valores médios da área do
                concelho, que o IPMA obtém por interpolação dos dados das estações meteorológicas automáticas. Na fita da temperatura, cada
                dia vai do concelho com o valor mais baixo ao que tem o mais alto; na da chuva, o tamanho do círculo é a parte dos concelhos
                com 1 mm ou mais. O IPMA publica os últimos 20 dias e o Lusómetro guarda os últimos 60. Os Açores e a Madeira não estão
                incluídos.
              </Info>
            </TituloSeccao>
            <TempoConcelhos temperatura={ultimos(temperatura)} chuva={p ? ultimos(p) : null} nomes={nomesConcelhos} slugs={slugs} />
            <p className="mt-painel-nota">
              Fonte: IPMA, <a href={temperatura.url} rel="noopener">temperatura</a>{p && <> e <a href={p.url} rel="noopener">precipitação</a></>} por
              concelho. A água nas barragens de cada bacia hidrográfica, semana a semana, está em <Link href="/albufeiras">Albufeiras</Link>.
            </p>
          </section>
        )}

        {achados.length > 2 && (
          <section className="parlamento-seccao" aria-labelledby="mt-analise">
            <TituloSeccao id="mt-analise">
              O que o tempo diz
              <Info sobre="esta análise">
                Frases escritas automaticamente a partir dos valores do IPMA para os concelhos do continente, sempre com as mesmas regras.
                Mudam todos os dias.
              </Info>
            </TituloSeccao>
            <Analise itens={achados} />
            <p className="mt-painel-nota">
              Fonte: IPMA.
              {isolados.length > 0 && <> {isolados.map((x) => `A ${x.dia}, o IPMA publicou ${x.mm} ${emLugar(x.nome)}, muito acima do resto do país. `)}Um valor tão isolado pode ser um erro de medição: está no mapa como foi publicado, mas as frases sobre a chuva não contam com esse dia.</>}
            </p>
          </section>
        )}

        {clima && clima.regioes.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="mt-clima">
            <TituloSeccao id="mt-clima">
              <IconeTema tema="sol" tamanho={28} classe="titulo-icone" />
              O calor e o frio desde {clima.anos[0]}
              <Info sobre="os graus-dia"><Ler>Cada risca é um ano desde 1980: vermelha se teve mais calor do que é costume, azul se teve menos. Na grelha de baixo, cada coluna é um ano e cada linha é um mês: quanto mais escuro, mais calor. O botão troca o calor pelo frio.</Ler>Os graus-dia somam quanto a temperatura média de cada dia passou de um limiar, e por isso juntam a força e a duração do calor
                ou do frio. O Eurostat conta o calor quando a média do dia chega a 24 °C (os graus acima de 21 °C) e o frio quando fica em
                15 °C ou menos (os graus abaixo de 18 °C). Servem para saber quanta energia é preciso para arrefecer ou aquecer as casas. Cada
                risca é um ano, com a cor do lugar que ocupa entre todos os anos da mesma região: não dá para comparar a cor de duas
                regiões. Por baixo está cada mês de cada ano.
              </Info>
            </TituloSeccao>
            <RiscasCalor anos={clima.anos} regioes={clima.regioes} />
            <Analise itens={analiseClima(clima.anos, clima.regioes[0])} />
            <p className="mt-painel-nota">
              Fonte: <a href={dadosClima()!.url} rel="noopener">Eurostat, graus-dia de aquecimento e de arrefecimento</a>, com os dados
              meteorológicos do Centro Comum de Investigação da Comissão Europeia. O continente e as suas sub-regiões; os Açores e a Madeira não estão incluídos.
            </p>
          </section>
        )}

        <FonteTempo />
      </div>
    </Pagina>
  );
}
