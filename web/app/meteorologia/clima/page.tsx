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
  title: "Clima: temperatura e precipitação de cada concelho desde 1980",
  description: "Temperatura e precipitação de cada concelho nos últimos 30 dias e desvio da temperatura em Portugal desde 1980.",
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
          <p>Temperatura e precipitação diárias de cada concelho e intensidade do calor e do frio em cada ano desde 1980.</p>
        </header>

        {temperatura && temperatura.datas.length > 1 && (
          <section className="parlamento-seccao parlamento-primeira" aria-labelledby="mt-chuva">
            <TituloSeccao id="mt-chuva">
              <IconeTema tema="chuva" tamanho={28} classe="titulo-icone" />
              Temperatura e precipitação por concelho
              <Info sobre="a temperatura e a chuva dos concelhos"><Ler>No gráfico, cada coluna é um dia do último mês e vai do concelho mais frio ao mais quente. Escolha um dia para o ver no mapa: azul mais frio, vermelho mais quente. Os botões permitem escolher a temperatura máxima, a mínima ou a chuva.</Ler>A temperatura mínima e a máxima e a precipitação das 0 às 24 horas em cada concelho do continente: valores médios da área do
                concelho, que o IPMA obtém por interpolação dos dados das estações meteorológicas automáticas. No gráfico da chuva, o tamanho do círculo é a percentagem de concelhos com 1 mm ou mais. O IPMA publica os últimos 20 dias e o Lusómetro guarda os últimos 60. Os Açores e a Madeira não estão
                incluídos.
              </Info>
            </TituloSeccao>
            <TempoConcelhos temperatura={ultimos(temperatura)} chuva={p ? ultimos(p) : null} nomes={nomesConcelhos} slugs={slugs} />
            <p className="mt-painel-nota">
              Fonte: IPMA, <a href={temperatura.url} rel="noopener">temperatura</a>{p && <> e <a href={p.url} rel="noopener">precipitação</a></>} por
              concelho. A água nas barragens de cada bacia hidrográfica, por semana, está em <Link href="/albufeiras">Albufeiras</Link>.
            </p>
          </section>
        )}

        {achados.length > 2 && (
          <section className="parlamento-seccao" aria-labelledby="mt-analise">
            <TituloSeccao id="mt-analise">
              Principais resultados
              <Info sobre="esta análise">
                Textos gerados automaticamente a partir dos valores do IPMA para os concelhos do continente, sempre com as mesmas regras.
                São atualizadas todos os dias.
              </Info>
            </TituloSeccao>
            <Analise itens={achados} />
            <p className="mt-painel-nota">
              Fonte: IPMA.
              {isolados.length > 0 && <> {isolados.map((x) => `A ${x.dia}, o IPMA publicou ${x.mm} ${emLugar(x.nome)}, muito acima do resto do país. `)}Um valor tão isolado pode ser um erro de medição: está no mapa como foi publicado, mas não é usado nas frases sobre a chuva.</>}
            </p>
          </section>
        )}

        {clima && clima.regioes.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="mt-clima">
            <TituloSeccao id="mt-clima">
              <IconeTema tema="sol" tamanho={28} classe="titulo-icone" />
              Calor e frio desde {clima.anos[0]}
              <Info sobre="os graus-dia"><Ler>Cada faixa é um ano desde 1980: vermelha se teve mais calor do que o habitual e azul se teve menos. Na grelha, cada coluna é um ano e cada linha é um mês: quanto mais escuro, mais calor. Os botões permitem escolher calor ou frio.</Ler>Os graus-dia somam a diferença entre a temperatura média de cada dia e um limiar, o que reflete a intensidade e a duração do calor ou do frio. O Eurostat considera calor quando a média do dia chega a 24 °C (os graus acima de 21 °C) e o frio quando fica em
                15 °C ou menos (os graus abaixo de 18 °C). Servem para estimar a energia necessária para arrefecer ou aquecer os edifícios. A cor de cada ano depende da sua posição entre todos os anos da mesma região, pelo que as cores de duas regiões não são comparáveis.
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
