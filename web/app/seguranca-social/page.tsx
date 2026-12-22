import { deLugar } from "@/lib/lugares";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { MapasSeguranca } from "@/components/seguranca/MapasSeguranca";
import { SegurancaConcelho, type ConcelhoSS } from "@/components/seguranca/SegurancaConcelho";
import { numero } from "@/lib/formato";
import { dadosSeguranca } from "@/lib/segurancaSocial";
import { concelhos as listaConcelhos, DISTRITOS } from "@/lib/territorio";

import "./seguranca.css";

import { cartaoSeguranca } from "@/lib/cartoes/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Segurança Social em cada concelho",
  description: "O rendimento social de inserção, a pensão média, o subsídio de desemprego, a baixa por doença, o abono de família e as licenças parentais em cada um dos 308 concelhos, com os dados do INE.",
  alternates: { canonical: "/seguranca-social" },
};

const REGIOES: Record<string, string> = { "20": "Região Autónoma dos Açores", "30": "Região Autónoma da Madeira" };

export default async function SegurancaSocial() {
  const indicadores = dadosSeguranca();
  if (!indicadores.length) notFound();
  const todos = await listaConcelhos();
  const cartao = cartaoSeguranca(new Map(todos.map((c) => [c.codigo, c.nome])));
  const nomes = new Map(todos.map((c) => [c.codigo, c]));
  const concelhos: ConcelhoSS[] = todos.map((c) => ({
    codigo: c.codigo, nome: c.nome, slug: c.slug,
    distrito: REGIOES[c.distrito] ?? `Distrito ${deLugar(DISTRITOS.find((d) => d.codigo === c.distrito)?.nome ?? "")}`,
  }));
  const taxas = indicadores.filter((i) => i.taxa);
  const ano = indicadores.map((i) => i.periodo).sort().at(-1);
  return (
    <Pagina>
      <div className="pagina-tema pagina-seguranca">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/temas/protecao-social">Proteção social</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="protecao-social" tamanho={56} classe="tema-icone" />
          <h1>Segurança Social em cada concelho</h1>
          <p className="tema-resumo">
            O que a Segurança Social paga em cada um dos 308 concelhos: o rendimento social de inserção, as pensões, o subsídio de
            desemprego, a baixa por doença, o abono de família e as licenças parentais. Escolha um concelho para ver onde fica entre
            todos.
          </p>
          <p className="ss-nota">Dados de {ano} do INE, com os registos do Instituto de Informática da Segurança Social.</p>
        </header>

        <section aria-labelledby="ss-o-seu" className="ss-seccao">
          <h2 id="ss-o-seu" className="ss-sr">O seu concelho</h2>
          <SegurancaConcelho indicadores={indicadores} concelhos={concelhos} />
        </section>

        <section aria-labelledby="ss-mapas" className="ss-seccao">
          <TituloSeccao id="ss-mapas">
            Os mapas
            <Info sobre="os mapas">
              Só as taxas e os valores médios, que se comparam entre concelhos de tamanhos diferentes. Os números de beneficiários
              estão nas páginas de cada indicador.
            </Info>
          </TituloSeccao>
          <MapasSeguranca opcoes={taxas.map((i) => ({ id: i.id, curto: i.curto, nome: i.nome }))} />
        </section>

        <section aria-labelledby="ss-extremos" className="ss-seccao">
          <TituloSeccao id="ss-extremos">Os extremos</TituloSeccao>
          <p className="ss-intro">Os três concelhos com o valor mais alto e os três com o mais baixo, em {ano}.</p>
          <div className="ss-extremos">
            {taxas.map((i) => {
              const ordem = Object.entries(i.valores).sort((a, b) => b[1] - a[1]);
              const linha = ([c, v]: [string, number]) => {
                const x = nomes.get(c);
                return (
                  <li key={c}>
                    {x ? <Link href={`/concelhos/${x.slug}`}>{x.nome}</Link> : c}
                    <span>{numero(v, i.casas)}</span>
                  </li>
                );
              };
              return (
                <article key={i.id} className="ss-extremo">
                  <h3><Link href={`/indicadores/${i.slug}`}>{i.curto}</Link></h3>
                  <p className="ss-extremo-medida">{i.nome}{/\bpor mil\b/.test(i.nome) ? "" : `, em ${i.unidade}`}.</p>
                  <p className="ss-extremo-rotulo">Mais alto</p>
                  <ol className="ss-extremo-lista">{ordem.slice(0, 3).map(linha)}</ol>
                  <p className="ss-extremo-rotulo">Mais baixo</p>
                  <ol className="ss-extremo-lista">{ordem.slice(-3).reverse().map(linha)}</ol>
                  {i.total !== null && <p className="ss-extremo-pais">País: <strong>{numero(i.total, i.casas)}</strong></p>}
                </article>
              );
            })}
          </div>
        </section>

        <p className="ss-fonte">
          Fonte: Instituto Nacional de Estatística, com os dados do Instituto de Informática da Segurança Social, por concelho de residência
          das pessoas abrangidas. As fontes e as notas de cada indicador estão na sua página.
        </p>
      </div>
    </Pagina>
  );
}
