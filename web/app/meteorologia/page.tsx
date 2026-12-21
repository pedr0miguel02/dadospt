import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { Analise } from "@/components/Analise";
import { RiscasCalor } from "@/components/clima/RiscasCalor";
import { TempoConcelhos } from "@/components/clima/TempoConcelhos";
import { LinhaAvisos } from "@/components/meteorologia/LinhaAvisos";
import { PainelTempo } from "@/components/meteorologia/PainelTempo";
import { PerigoIncendio } from "@/components/meteorologia/PerigoIncendio";
import { EstadoMar } from "@/components/meteorologia/EstadoMar";
import { IndiceUv } from "@/components/meteorologia/IndiceUv";
import { Lua } from "@/components/meteorologia/Lua";
import { Sismos } from "@/components/meteorologia/Sismos";
import { TempoAgora } from "@/components/meteorologia/TempoAgora";
import { analiseClima, analiseTempoPais, chuvaIsolada } from "@/lib/analiseTempo";
import { dadosClima, dadosTemperatura, regioesClima } from "@/lib/clima";
import { dadosLua, dadosMeteorologia, dadosObservacoes, dadosPrecipitacao, dadosTempo } from "@/lib/meteorologia";
import { dataHora } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "../parlamento/parlamento.css";
import "../fundos-europeus/fundos.css";
import "./meteorologia.css";

import { cartaoMeteorologia } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Meteorologia: previsão, avisos, temperatura e chuva por concelho, mar e sismos",
  description: "A previsão do IPMA para cinco dias em cada distrito e ilha, os avisos em vigor, o índice ultravioleta, o estado do mar, o perigo de incêndio rural, a temperatura e a chuva de cada concelho dia a dia, o calor e o frio desde 1980, a Lua e os sismos.",
  alternates: { canonical: "/meteorologia" },
};

export default async function Meteorologia() {
  const cartao = cartaoMeteorologia();
  const lista = await concelhos();
  const nomesConcelhos = Object.fromEntries(lista.map((c) => [c.codigo, c.nome]));
  const d = dadosMeteorologia();
  const p = dadosPrecipitacao();
  const tempo = dadosTempo();
  const lua = dadosLua();
  const obs = dadosObservacoes();
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  if (!d) notFound();
  // Os últimos 30 dias de cada concelho (a página não leva os 60 guardados)
  const temperatura = dadosTemperatura();
  const ultimos = <T,>(x: { datas: string[]; concelhos: Record<string, T[]> }) => ({
    datas: x.datas.slice(-30), concelhos: Object.fromEntries(Object.entries(x.concelhos).map(([c, v]) => [c, v.slice(-30)])),
  });
  const slugs = Object.fromEntries(lista.map((c) => [c.codigo, c.slug]));
  const clima = await regioesClima();
  const achados = analiseTempoPais(nomesConcelhos);
  const isolados = chuvaIsolada(nomesConcelhos);
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-meteorologia">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="meteorologia" tamanho={56} classe="tema-icone" />
          <h1>Meteorologia</h1>
          <p className="tema-resumo">
            O tempo medido nas estações hora a hora, a previsão para os próximos dias, os avisos, o índice ultravioleta, o estado do mar,
            o perigo de incêndio rural, a temperatura e a chuva de cada concelho dia a dia, o calor e o frio desde 1980, as fases da Lua e
            os sismos, com os dados do Instituto Português do Mar e da Atmosfera, do Eurostat e, para a Lua, do Observatório Naval dos
            Estados Unidos.
          </p>
          <p className="parlamento-nota">Dados do IPMA lidos a {dataHora(d.atualizado)}. Horas de Portugal continental.</p>
        </header>

        {obs && obs.horas.length > 0 && (
          <section className="parlamento-seccao ob-seccao" aria-labelledby="mt-agora">
            <TituloSeccao id="mt-agora">
              <IconeTema tema="meteorologia" tamanho={28} classe="titulo-icone" />
              O tempo nas estações
              <Info sobre="as medições das estações">
                O que as estações meteorológicas automáticas do IPMA mediram em cada hora das últimas 24 horas, no continente, nos Açores
                e na Madeira, tal como o IPMA publica. Os dados são lidos quatro vezes por dia, por isso a última hora pode ter algumas
                horas. Toque ou passe por cima de uma estação para ver o valor.
              </Info>
            </TituloSeccao>
            <p className="ob-lead">
              Medições até às {new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "numeric", hourCycle: "h23" }).format(new Date(obs.horas[obs.horas.length - 1]))}h
              de {new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "numeric", month: "long" }).format(new Date(obs.horas[obs.horas.length - 1]))},
              lidas a {dataHora(obs.lido)}.
            </p>
            <TempoAgora d={obs} />
          </section>
        )}

        {tempo?.previsao && (
          <section className="mt-painel-seccao" aria-label="Previsão do tempo">
            <PainelTempo
              datas={tempo.previsao.datas}
              locais={tempo.previsao.locais}
              valores={tempo.previsao.valores}
              tipos={tempo.tipos}
              uv={tempo.uv?.dias}
              mar={tempo.mar}
              avisos={d.avisos}
            />
            <p className="mt-painel-nota">
              Previsão diária do IPMA. No mapa, cada distrito tem a capital e cada ilha a sua localidade; um anel colorido assinala um aviso
              amarelo, laranja ou vermelho nesse dia.
            </p>
          </section>
        )}

        <section className="parlamento-seccao" aria-labelledby="mt-avisos">
          <TituloSeccao id="mt-avisos">
            <IconeTema tema="aviso" tamanho={28} classe="titulo-icone" />
            Avisos meteorológicos
            <Info sobre="os avisos">
              O IPMA emite avisos para cada distrito do continente, para quatro áreas da Madeira e para os três grupos de ilhas dos Açores,
              quando prevê tempo que pode causar danos: chuva, vento, neve, trovoada, nevoeiro, tempo quente ou frio e agitação marítima.
              O amarelo pede atenção, o laranja indica tempo perigoso e o vermelho, tempo muito perigoso. Cada área de aviso
              tem uma fila, e cada aviso uma barra, do início ao fim.
            </Info>
          </TituloSeccao>
          <LinhaAvisos avisos={d.avisos} lido={d.avisos_lidos ?? d.atualizado} />
        </section>

        {tempo?.uv && Object.keys(tempo.uv.dias).length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="mt-uv">
            <TituloSeccao id="mt-uv">
              <IconeTema tema="sol" tamanho={28} classe="titulo-icone" />
              Índice ultravioleta
              <Info sobre="o índice ultravioleta">
                O índice ultravioleta máximo previsto pelo IPMA para o dia, com céu limpo, nos locais de cada distrito e de cada ilha; no mapa,
                o valor mais alto de cada distrito ou região. As classes são as da Organização Mundial da Saúde: a partir de 3 recomenda-se
                proteção e, a partir de 8, proteção reforçada.
              </Info>
            </TituloSeccao>
            <IndiceUv dias={tempo.uv.dias} locais={tempo.uv.locais} />
          </section>
        )}

        {tempo?.mar && tempo.mar.locais.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="mt-mar">
            <TituloSeccao id="mt-mar">
              <IconeTema tema="mar" tamanho={28} classe="titulo-icone" />
              Estado do mar
              <Info sobre="o estado do mar">
                A previsão do IPMA para cada ponto da costa: a altura significativa das ondas (a média do terço mais alto das ondas), o
                período, a direção de onde vem a ondulação e a temperatura da água à superfície.
              </Info>
            </TituloSeccao>
            <EstadoMar datas={tempo.mar.datas} locais={tempo.mar.locais} valores={tempo.mar.valores} />
          </section>
        )}

        {d.incendio?.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="mt-incendio">
            <TituloSeccao id="mt-incendio">
              <IconeTema tema="incendio" tamanho={28} classe="titulo-icone" />
              Perigo de incêndio rural
              <Info sobre="o perigo de incêndio">
                A classe de perigo de incêndio rural que o IPMA calcula para cada concelho do continente, de reduzido a máximo, a partir das
                condições meteorológicas e do estado da vegetação. Serve, por exemplo, para as regras sobre queimadas e o uso de fogo.
              </Info>
            </TituloSeccao>
            <PerigoIncendio dias={d.incendio} nomes={nomesConcelhos} />
            <p className="mt-painel-nota">
              Quanto ardeu em cada ano desde 2001, no país e em cada distrito, em <Link href="/incendios">Incêndios rurais</Link>.
            </p>
          </section>
        )}

        {temperatura && temperatura.datas.length > 1 && (
          <section className="parlamento-seccao" aria-labelledby="mt-chuva">
            <TituloSeccao id="mt-chuva">
              <IconeTema tema="chuva" tamanho={28} classe="titulo-icone" />
              Cada concelho, dia a dia
              <Info sobre="a temperatura e a chuva dos concelhos">
                A temperatura mínima e a máxima e a precipitação das 0 às 24 horas em cada concelho do continente: valores médios da área do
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
              {isolados.length > 0 && <> {isolados.map((x) => `A ${x.dia}, o IPMA publicou ${x.mm} em ${x.nome}, muito acima do resto do país. `)}Um valor tão isolado pode ser um erro de medição: está no mapa como foi publicado, mas as frases sobre a chuva não contam com esse dia.</>}
            </p>
          </section>
        )}

        {clima && clima.regioes.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="mt-clima">
            <TituloSeccao id="mt-clima">
              <IconeTema tema="sol" tamanho={28} classe="titulo-icone" />
              O calor e o frio desde {clima.anos[0]}
              <Info sobre="os graus-dia">
                Os graus-dia somam quanto a temperatura média de cada dia passou de um limiar, e por isso juntam a força e a duração do calor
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

        {lua && lua.dias.some((x) => x.data === hoje) && (
          <section className="parlamento-seccao" aria-labelledby="mt-lua">
            <TituloSeccao id="mt-lua">
              <IconeTema tema="lua" tamanho={28} classe="titulo-icone" />
              Lua
              <Info sobre="a Lua">
                As fases e a parte do disco iluminada em cada dia são do Observatório Naval dos Estados Unidos (USNO), que publica estes
                dados para uso livre. As horas a que a Lua nasce e se põe são as de {lua.local}, na hora legal de Portugal continental;
                noutros pontos do país diferem alguns minutos. Arraste a régua para ver os próximos 30 dias. A imagem da Lua é feita a
                partir do mapa de cor da sonda Lunar Reconnaissance Orbiter, da NASA, e a parte escura de cada dia é desenhada no site.
              </Info>
            </TituloSeccao>
            <Lua dados={lua} hojeConstrucao={hoje} />
          </section>
        )}

        {tempo?.sismos && tempo.sismos.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="mt-sismos">
            <TituloSeccao id="mt-sismos">
              <IconeTema tema="sismo" tamanho={28} classe="titulo-icone" />
              Sismos
              <Info sobre="os sismos">
                Os sismos que a rede sísmica do IPMA localizou nos últimos dias no continente e no mar em volta, na Madeira e nos Açores,
                com a magnitude, a profundidade e a hora (UTC). Os sentidos pela população têm a intensidade máxima que o IPMA indica, na
                escala de Mercalli modificada. A maioria dos sismos é tão fraca que só os sismógrafos a registam. O mapa mostra o
                epicentro de cada sismo (o ponto da superfície por cima do sítio onde começou), com a latitude e a longitude do IPMA,
                nas duas zonas em que o IPMA os separa. A terra e a profundidade do mar são do Natural Earth (domínio público).
              </Info>
            </TituloSeccao>
            <Sismos sismos={tempo.sismos} />
          </section>
        )}

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fonte: <a href="https://api.ipma.pt/" rel="noopener">IPMA, dados abertos</a>, de uso livre sem fins lucrativos com indicação da
            fonte. Mais pormenor no <a href="https://www.ipma.pt/" rel="noopener">sítio do IPMA</a>. Cada concelho tem a previsão, o perigo
            de incêndio, a temperatura, a chuva e os avisos do seu distrito na sua página, em <Link href="/concelhos">Concelhos</Link>. O ar de cada
            estação de medição, hora a hora, está em <Link href="/qualidade-do-ar">Qualidade do ar</Link>.
            {lua && (
              <>
                {" "}A Lua: <a href={lua.url} rel="noopener">U.S. Naval Observatory</a> (Observatório Naval dos Estados Unidos); imagem
                da <a href="https://svs.gsfc.nasa.gov/4720" rel="noopener">NASA, Scientific Visualization Studio</a> (dados da câmara LROC,
                NASA/GSFC/Arizona State University).
              </>
            )}
          </span>
        </p>
      </div>
    </Pagina>
  );
}
