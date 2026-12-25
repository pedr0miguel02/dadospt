import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { Bairro } from "@/components/alojamento/Bairro";
import { MapaAlojamento } from "@/components/alojamento/MapaAlojamento";
import { dadosAlojamento } from "@/lib/alojamentoLocal";
import { numero } from "@/lib/formato";
import { dataHora, dataLonga } from "@/lib/periodos";
import { URL_SITE } from "@/lib/site";
import { concelhos } from "@/lib/territorio";

import "../parlamento/parlamento.css";
import "./alojamento.css";

import { cartaoAlojamento } from "@/lib/cartoes/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Alojamento local: os estabelecimentos registados em cada concelho e freguesia",
  description: "Quantos alojamentos locais há em cada concelho e freguesia do continente, de que tipo, com que capacidade e quando se registaram, a partir do Registo Nacional de Alojamento Local do Turismo de Portugal.",
  alternates: { canonical: "/alojamento-local" },
};

const MESES = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];

export default async function AlojamentoLocal() {
  const cartao = cartaoAlojamento();
  const d = dadosAlojamento();
  if (!d) notFound();
  const slugs = new Map((await concelhos()).map((c) => [c.codigo, c.slug]));
  const lista = Object.entries(d.concelhos).map(([codigo, c]) => ({ codigo, ...c })).sort((a, b) => b.n - a.n);
  const maxC = lista[0]?.n ?? 1;
  const freg = Object.entries(d.freguesias).map(([codigo, f]) => ({ codigo, ...f, concelhoNome: d.concelhos[f.concelho]?.nome ?? "" })).sort((a, b) => b.n - a.n).slice(0, 15);
  const anos = d.por_ano;
  const maxAno = Math.max(...anos.map((a) => a.n), 1);
  const meses = d.por_mes.slice(-24);
  const maxMes = Math.max(...meses.map((m) => m.n), 1);
  const dez = lista.slice(0, 10).reduce((s, c) => s + c.n, 0);
  const dadosEstruturados = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Alojamento local em Portugal continental, por concelho e freguesia",
    description: "Número e capacidade dos estabelecimentos de alojamento local registados, por concelho, freguesia, modalidade e ano de registo. Fonte: Turismo de Portugal, Registo Nacional de Alojamento Local.",
    url: `${URL_SITE}/alojamento-local`,
    inLanguage: "pt-PT",
    isAccessibleForFree: true,
    spatialCoverage: { "@type": "Place", name: "Portugal continental" },
    creator: { "@type": "Organization", name: "Turismo de Portugal", url: "https://www.turismodeportugal.pt/" },
    publisher: { "@type": "Organization", name: "Lusómetro", url: URL_SITE },
    license: "https://creativecommons.org/licenses/by/4.0/",
    isBasedOn: d.pagina,
    dateModified: d.atualizado,
  };

  return (
    <Pagina>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados).replace(/</g, "\\u003c") }} />
      <div className="pagina-parlamento pagina-alojamento">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="alojamento" tamanho={72} classe="tema-icone" />
          <h1>Alojamento local</h1>
          <p className="tema-resumo">
            As casas, os apartamentos e os quartos registados para alugar a turistas no continente: onde estão, de que tipo, para
            quantos hóspedes e quando se registaram, com o Registo Nacional de Alojamento Local do Turismo de Portugal.
          </p>
          <p className="parlamento-nota">
            Registo lido a {dataHora(d.lido)}; o registo mais recente é de {dataLonga(d.ultimo_registo)}. Os Açores e a Madeira têm
            registos próprios e não estão incluídos.
          </p>
        </header>

        <section className="al-heroi" aria-label="Os números do registo">
          <p className="al-heroi-total"><span>{numero(d.total, 0)}</span> estabelecimentos registados</p>
          <dl className="al-heroi-dados">
            <div><dt>Capacidade</dt><dd>{numero(d.utentes, 0)}</dd><dd className="al-nota">hóspedes ao mesmo tempo</dd></div>
            <div><dt>Concelhos com alojamento local</dt><dd>{numero(lista.length, 0)}</dd><dd className="al-nota">dos 278 do continente</dd></div>
            <div><dt>Freguesias com alojamento local</dt><dd>{numero(d.freguesias_com_al, 0)}</dd><dd className="al-nota">pelo menos um estabelecimento</dd></div>
            <div><dt>Nos dez concelhos com mais</dt><dd>{numero(dez, 0)}</dd><dd className="al-nota">estabelecimentos, de {lista[0]?.nome} a {lista[9]?.nome}</dd></div>
          </dl>
        </section>

        <section className="parlamento-seccao" aria-labelledby="al-mapa">
          <TituloSeccao id="al-mapa">
            Onde estão
            <Info sobre="o mapa"><Ler>Quanto mais escuro o concelho, mais alojamentos tem. Ao lado, cada ponto é um concelho, do que tem menos, à esquerda, ao que tem mais, à direita. A régua cresce a multiplicar, porque Lisboa tem mil vezes mais do que os últimos.</Ler>O número de estabelecimentos registados em cada concelho, ou a capacidade, que é o número de hóspedes que podem
              receber ao mesmo tempo. Escolha um concelho para ver o valor e a posição.
            </Info>
          </TituloSeccao>
          <MapaAlojamento
            estabelecimentos={Object.fromEntries(lista.map((c) => [c.codigo, c.n]))}
            utentes={Object.fromEntries(lista.map((c) => [c.codigo, c.utentes]))}
            data={d.ultimo_registo}
            url={d.pagina}
          />
          <ol className="al-ranking" aria-label="Os 15 concelhos com mais estabelecimentos">
            {lista.slice(0, 15).map((c) => (
              <li key={c.codigo} style={{ "--f": c.n / maxC } as React.CSSProperties}>
                <span className="al-ranking-nome">{slugs.get(c.codigo) ? <Link href={`/concelhos/${slugs.get(c.codigo)}`}>{c.nome}</Link> : c.nome}</span>
                <span className="al-ranking-barra" aria-hidden="true"><i /></span>
                <span className="al-ranking-valor">{numero(c.n, 0)}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="parlamento-seccao" aria-labelledby="al-tipo">
          <TituloSeccao id="al-tipo">
            Que tipo de casa
            <Info sobre="as modalidades"><Ler>Cada casa do desenho são mil estabelecimentos (arredondados). Os quartos são alojamento na casa onde o dono vive; os
              estabelecimentos de hospedagem e os hostels são edifícios ou frações só para alojar.</Ler></Info>
          </TituloSeccao>
          <Bairro modalidades={d.modalidades} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="al-quando">
          <TituloSeccao id="al-quando">
            Quando se registaram
            <Info sobre="os anos de registo"><Ler>Cada coluna é um ano, com os alojamentos registados nesse ano que ainda estão abertos. Em baixo, a mesma conta mês a mês. A coluna às riscas é o mês que ainda não acabou.</Ler>O registo só guarda os estabelecimentos que continuam abertos: quem fechou sai da lista. Por isso, cada barra é o
              número de estabelecimentos registados nesse ano que ainda estão ativos, e não todos os que abriram. O registo
              obrigatório começou em 2008; os mais antigos foram inscritos com a data em que abriram.
            </Info>
          </TituloSeccao>
          <div className="al-anos" role="img" aria-label={`Estabelecimentos ativos por ano de registo: ${anos.map((a) => `${a.ano}, ${numero(a.n, 0)}`).join("; ")}.`}>
            {anos.map((a, i) => (
              <div key={a.ano} className="al-ano" style={{ "--h": a.n / maxAno } as React.CSSProperties} data-antes={a.ano.startsWith("antes") ? "" : undefined}
                data-salta={i > 0 && (i === 1 || (anos.length - 1 - i) % 2 === 1) ? "" : undefined}
                title={`${a.ano.startsWith("antes") ? `Registados ${a.ano}` : `Registados em ${a.ano}`}: ${numero(a.n, 0)} ainda ativos`}>
                <span className="al-ano-valor">{a.n >= maxAno * 0.12 ? numero(a.n / 1000, 1).replace(/,0$/, "") + " mil" : ""}</span>
                <span className="al-ano-barra" />
                <span className="al-ano-rotulo">{a.ano.startsWith("antes") ? "antes" : `’${a.ano.slice(2)}`}</span>
              </div>
            ))}
          </div>
          <h3 className="al-sub">Nos últimos meses</h3>
          <div className="al-meses" role="img" aria-label={`Registos por mês, ainda ativos: ${meses.map((m) => `${m.mes}, ${m.n}`).join("; ")}. O último mês ainda vai a meio.`}>
            {meses.map((m, k) => (
              <div key={m.mes} className="al-mes" style={{ "--h": m.n / maxMes } as React.CSSProperties} data-atual={k === meses.length - 1 ? "" : undefined} title={`${MESES[Number(m.mes.slice(5)) - 1]} de ${m.mes.slice(0, 4)}: ${numero(m.n, 0)} registos ainda ativos${k === meses.length - 1 ? " (mês a meio)" : ""}`}>
                <span className="al-mes-barra" />
                <span className="al-mes-rotulo">{m.mes.endsWith("-01") || k === 0 ? `${MESES[Number(m.mes.slice(5)) - 1]} ’${m.mes.slice(2, 4)}` : ""}</span>
              </div>
            ))}
          </div>
          <p className="al-nota-grafico">O último mês ainda vai a meio.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="al-freguesias">
          <TituloSeccao id="al-freguesias">As freguesias com mais</TituloSeccao>
          <ol className="al-freguesias">
            {freg.map((f, k) => (
              <li key={f.codigo}>
                <span className="al-freguesias-n">{k + 1}</span>
                <span className="al-freguesias-nome">{f.nome}<small>{f.concelhoNome}</small></span>
                <span className="al-freguesias-valor">{numero(f.n, 0)}<small>{numero(f.utentes, 0)} hóspedes</small></span>
              </li>
            ))}
          </ol>
        </section>

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fonte: <a href={d.pagina} rel="noopener">Turismo de Portugal, Registo Nacional de Alojamento Local</a>, dados abertos com
            licença CC BY 4.0. O Lusómetro mostra só contagens e somas: nenhum nome, morada ou localização de um estabelecimento.
            Os números do turismo (hóspedes, dormidas, receitas) estão no tema <Link href="/temas/turismo">Turismo</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
