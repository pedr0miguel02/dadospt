import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { LinhaAvisos } from "@/components/meteorologia/LinhaAvisos";
import { PainelTempo } from "@/components/meteorologia/PainelTempo";
import { PerigoIncendio } from "@/components/meteorologia/PerigoIncendio";
import { EstadoMar } from "@/components/meteorologia/EstadoMar";
import { IndiceUv } from "@/components/meteorologia/IndiceUv";
import { Lua } from "@/components/meteorologia/Lua";
import { Precipitacao } from "@/components/meteorologia/Precipitacao";
import { Sismos } from "@/components/meteorologia/Sismos";
import { TempoAgora } from "@/components/meteorologia/TempoAgora";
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
  title: "Meteorologia: previsão, avisos, mar, incêndios, chuva, Lua e sismos",
  description: "A previsão do IPMA para cinco dias em cada distrito e ilha, os avisos em vigor, o índice ultravioleta, o estado do mar, o perigo de incêndio rural, a chuva de cada concelho, as fases da Lua e os sismos dos últimos dias.",
  alternates: { canonical: "/meteorologia" },
};

export default async function Meteorologia() {
  const cartao = cartaoMeteorologia();
  const nomesConcelhos = Object.fromEntries((await concelhos()).map((c) => [c.codigo, c.nome]));
  const d = dadosMeteorologia();
  const p = dadosPrecipitacao();
  const tempo = dadosTempo();
  const lua = dadosLua();
  const obs = dadosObservacoes();
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  if (!d) notFound();
  const valoresPrec: Record<string, Record<string, number>> = {};
  if (p) {
    p.datas.forEach((data, k) => {
      const doDia: Record<string, number> = {};
      for (const [c, vs] of Object.entries(p.concelhos)) if (vs[k] !== null && vs[k] !== undefined) doDia[c] = vs[k] as number;
      if (Object.keys(doDia).length > 100) valoresPrec[data] = doDia;
    });
  }
  const datasPrec = Object.keys(valoresPrec).sort();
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
            O tempo medido nas estações hora a hora, a previsão para os próximos dias, os avisos, o índice ultravioleta, o estado do mar, o perigo de incêndio rural, a chuva de
            cada concelho, as fases da Lua e os sismos, com os dados do Instituto Português do Mar e da Atmosfera e, para a Lua, do
            Observatório Naval dos Estados Unidos.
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

        {datasPrec.length > 0 && p && (
          <section className="parlamento-seccao" aria-labelledby="mt-chuva">
            <TituloSeccao id="mt-chuva">
              <IconeTema tema="chuva" tamanho={28} classe="titulo-icone" />
              Chuva em cada concelho
              <Info sobre="a precipitação">
                O valor médio da precipitação acumulada das 0 às 24 horas na área de cada concelho do continente, que o IPMA obtém por
                interpolação dos dados das estações meteorológicas automáticas. O IPMA publica os últimos 20 dias; o Lusómetro guarda os
                últimos 60. Os Açores e a Madeira não estão incluídos.
              </Info>
            </TituloSeccao>
            <Precipitacao datas={datasPrec} valores={valoresPrec} url={p.url} />
            <p className="mt-painel-nota">
              Onde a chuva fica guardada: a água nas barragens de cada bacia hidrográfica, semana a semana, em{" "}
              <Link href="/albufeiras">Albufeiras</Link>.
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
            de incêndio, a chuva e os avisos do seu distrito na sua página, em <Link href="/concelhos">Concelhos</Link>. O ar de cada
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
