import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Analise } from "@/components/Analise";
import { BaciasSemanas } from "@/components/albufeiras/BaciasSemanas";
import { analiseAlbufeiras } from "@/lib/analiseDia";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { AnoHidrologico, type PontoAno } from "@/components/albufeiras/AnoHidrologico";
import { Bacias } from "@/components/albufeiras/Bacias";
import { Barragem, posicaoDoNumero } from "@/components/albufeiras/Barragem";
import { Classes } from "@/components/albufeiras/Classes";
import { boletimHaUmAno, dadosAlbufeiras } from "@/lib/albufeiras";
import { numero, numeroComSinal } from "@/lib/formato";
import { dataHora, dataLonga } from "@/lib/periodos";
import { URL_SITE } from "@/lib/site";

import "../parlamento/parlamento.css";
import "./albufeiras.css";

import { cartaoAlbufeiras } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Albufeiras: a água armazenada em Portugal continental, semana a semana",
  description: "Quanta água têm as albufeiras de Portugal continental, em cada uma das 15 bacias hidrográficas, comparada com a média do mês e com o ano anterior, segundo o boletim semanal da Agência Portuguesa do Ambiente.",
  alternates: { canonical: "/albufeiras" },
};

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export default function Albufeiras() {
  const cartao = cartaoAlbufeiras();
  const d = dadosAlbufeiras();
  if (!d || !d.boletins.length) notFound();
  const ultimo = d.boletins[d.boletins.length - 1];
  const haUmAno = boletimHaUmAno(d, ultimo);
  const mes = MESES[Number(ultimo.data.slice(5, 7)) - 1];
  const comValor = d.bacias.filter((b) => ultimo.bacias[b.id]?.atual !== null && ultimo.bacias[b.id]);
  const acima = comValor.filter((b) => (ultimo.bacias[b.id].atual as number) >= ultimo.bacias[b.id].media).length;
  const pontos: PontoAno[] = d.boletins.map((b) => ({
    data: b.data,
    total: b.percentagem,
    bacias: Object.fromEntries(Object.entries(b.bacias).map(([k, v]) => [k, v.atual])),
    medias: Object.fromEntries(Object.entries(b.bacias).map(([k, v]) => [k, v.media])),
  }));
  const subiu = ultimo.variacao_hm3 !== null && ultimo.variacao_hm3 > 0;
  const posicao = posicaoDoNumero(ultimo.percentagem);

  // Para os motores de busca (Google Dataset Search)
  const dadosEstruturados = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Armazenamento nas albufeiras de Portugal continental",
    description: "Percentagem do volume total armazenado nas albufeiras monitorizadas de Portugal continental, no total e em cada uma das 15 bacias hidrográficas, semana a semana, com a média de cada mês desde 1990/91. Fonte: Agência Portuguesa do Ambiente, SNIRH, Boletim semanal de albufeiras.",
    url: `${URL_SITE}/albufeiras`,
    inLanguage: "pt-PT",
    isAccessibleForFree: true,
    temporalCoverage: `${d.boletins[0].data}/${ultimo.data}`,
    spatialCoverage: { "@type": "Place", name: "Portugal continental" },
    variableMeasured: { "@type": "PropertyValue", name: "Volume armazenado", unitText: "%" },
    creator: { "@type": "Organization", name: "Agência Portuguesa do Ambiente", url: "https://apambiente.pt/" },
    publisher: { "@type": "Organization", name: "Lusómetro", url: URL_SITE },
    isBasedOn: d.pagina,
    dateModified: d.atualizado,
  };

  return (
    <Pagina>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados).replace(/</g, "\\u003c") }} />
      <div className="pagina-parlamento pagina-albufeiras">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="albufeira" tamanho={72} classe="tema-icone" />
          <h1>Albufeiras</h1>
          <p className="tema-resumo">
            A água guardada nas barragens de Portugal continental, semana a semana: o total, as 15 bacias hidrográficas comparadas
            com a média do mês e o caminho do ano hidrológico, com o boletim semanal da Agência Portuguesa do Ambiente.
          </p>
          <p className="parlamento-nota">
            Boletim de {dataLonga(ultimo.data)}, lido a {dataHora(d.lido)}. O boletim sai à segunda-feira.
          </p>
        </header>

        <section className="ab-heroi" aria-labelledby="ab-total">
          <h2 id="ab-total" className="sr-only">O total das albufeiras<Info rotulo="Como se lê este gráfico"><Ler>É uma barragem cortada a meio. A altura da água é a parte que está cheia de todas as albufeiras juntas. O tracejado é o nível de há um ano.</Ler></Info></h2>
          <figure className="ab-heroi-figura">
            <Barragem percentagem={ultimo.percentagem} haUmAno={haUmAno} />
            {/* O número flutua à tona da água: o fundo do texto fica na linha da superfície */}
            <figcaption className="ab-heroi-numero" style={{ left: posicao.esquerda, top: posicao.topo }}>
              <span className="ab-heroi-sub">Água nas albufeiras</span>
              <span className="ab-heroi-pct">{numero(ultimo.percentagem, 0)}<small>{"\u00a0"}%</small></span>
            </figcaption>
          </figure>
          <dl className="ab-heroi-dados">
            <div>
              <dt>Água armazenada</dt>
              <dd>{numero(ultimo.volume_hm3, 0)}{" "}hm³</dd>
              <dd className="ab-nota">de {numero(ultimo.capacidade_hm3, 0)}{" "}hm³ de capacidade</dd>
            </div>
            {ultimo.variacao_hm3 !== null && (
              <div data-sinal={subiu ? "mais" : "menos"}>
                <dt>Numa semana</dt>
                <dd>{numeroComSinal(ultimo.variacao_hm3, 0)}{" "}hm³</dd>
                {ultimo.variacao_pct !== null && <dd className="ab-nota">{subiu ? "subiu" : "desceu"} {numero(Math.abs(ultimo.variacao_pct), 2)}{" "}% face ao boletim anterior</dd>}
              </div>
            )}
            {haUmAno && (
              <div>
                <dt>Há um ano</dt>
                <dd>{numero(haUmAno.percentagem, 0)}{" "}%</dd>
                <dd className="ab-nota">no boletim de {dataLonga(haUmAno.data)}</dd>
              </div>
            )}
            <div>
              <dt>Bacias acima da média de {mes}</dt>
              <dd>{acima} <small>de {comValor.length}</small></dd>
              <dd className="ab-nota">a média do mesmo mês desde 1990/91</dd>
            </div>
          </dl>
        </section>

        <section className="parlamento-seccao" aria-labelledby="ab-analise">
          <TituloSeccao id="ab-analise">
            O que o boletim diz
            <Info sobre="esta análise">Frases escritas automaticamente a partir dos boletins da APA, sempre com as mesmas regras. Mudam em cada boletim.</Info>
          </TituloSeccao>
          <Analise itens={analiseAlbufeiras(d)} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="ab-bacias">
          <TituloSeccao id="ab-bacias">
            As bacias, de norte a sul
            <Info sobre="as bacias"><Ler>Cada tubo é uma bacia hidrográfica, com a percentagem do volume total das suas albufeiras e um traço na média de
              armazenamento de {mes} desde 1990/91 (nas albufeiras enchidas pela primeira vez depois de outubro de 1990, só a partir
              daí). O Cávado inclui as ribeiras costeiras. Uma bacia sem dados numa semana fica vazia.</Ler></Info>
          </TituloSeccao>
          <Bacias bacias={d.bacias} valores={ultimo.bacias} mes={mes} />
          <ul className="ab-bacias-legenda" aria-hidden="true">
            <li data-estado="acima"><i />Acima da média de {mes}</li>
            <li data-estado="abaixo"><i />Abaixo da média</li>
            <li data-media=""><i />Média de {mes}</li>
          </ul>
        </section>

        <section className="parlamento-seccao" aria-labelledby="ab-ano">
          <TituloSeccao id="ab-ano">
            O ano hidrológico
            <Info sobre="o ano hidrológico"><Ler>A linha azul é este ano e a cinzenta o ano passado, com as mesmas semanas umas por cima das outras. Se a azul vai por cima, há mais água guardada do que havia nessa altura.</Ler>O ano hidrológico vai de 1 de outubro a 30 de setembro: começa com as primeiras chuvas do outono e acaba no fim do verão,
              quando as albufeiras estão mais vazias. Um ponto por boletim semanal; as semanas sem boletim ficam por ligar.
            </Info>
          </TituloSeccao>
          <AnoHidrologico pontos={pontos} bacias={d.bacias} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="ab-semanas">
          <TituloSeccao id="ab-semanas">
            Cada bacia, semana a semana
            <Info sobre="os quadrados"><Ler>Uma linha por bacia, de norte a sul, e um quadrado por boletim, desde {dataLonga(d.boletins[0].data)}: quanto mais escuro, mais cheias estavam as suas albufeiras, em percentagem da capacidade.</Ler></Info>
          </TituloSeccao>
          <BaciasSemanas datas={d.boletins.map((b) => b.data)} linhas={d.bacias.map((b) => ({ chave: b.id, nome: b.nome, valores: d.boletins.map((x) => x.bacias[b.id]?.atual ?? null), medias: d.boletins.map((x) => x.bacias[b.id]?.media ?? null) }))} />
        </section>

        {ultimo.classes && (
          <section className="parlamento-seccao" aria-labelledby="ab-classes">
            <TituloSeccao id="ab-classes">
              As albufeiras uma a uma
              <Info sobre="os escalões"><Ler>Um quadrado por albufeira monitorizada, pelo escalão da percentagem do seu volume total. O boletim só publica quantas
                estão em cada escalão.</Ler></Info>
            </TituloSeccao>
            <Classes classes={ultimo.classes} monitorizadas={ultimo.albufeiras_monitorizadas} />
          </section>
        )}

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fonte: <a href={ultimo.url} rel="noopener">Agência Portuguesa do Ambiente, Boletim semanal de albufeiras</a>, com os dados do
            Sistema Nacional de Informação de Recursos Hídricos (<a href="https://snirh.apambiente.pt/" rel="noopener">SNIRH</a>). Os
            boletins anteriores estão na <a href={d.pagina} rel="noopener">página da APA</a>. A chuva de cada concelho está em{" "}
            <Link href="/meteorologia/clima">Meteorologia</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
