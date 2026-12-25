import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { ComoLer, Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { PorTerritorio } from "@/components/PorTerritorio";
import { classesOrdenadas, dadosAguas } from "@/lib/aguasBalneares";
import { numero } from "@/lib/formato";
import { dataHora } from "@/lib/periodos";
import { concelhos as listaConcelhos } from "@/lib/territorio";

import "./aguas.css";

import { cartaoAguasBalneares } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Águas balneares",
  description: "Quantas águas balneares tem cada concelho e a qualidade da água de cada uma, pela classificação oficial da última época balnear.",
  alternates: { canonical: "/aguas-balneares" },
};

const n0 = (v: number) => numero(v, 0);

export default async function AguasBalneares() {
  const d = dadosAguas();
  if (!d) notFound();
  const classes = classesOrdenadas(d);
  const total = d.pais[d.total] ?? 0;
  const todos = await listaConcelhos();
  const cartao = cartaoAguasBalneares(new Map(todos.map((c) => [c.codigo, c.nome])));
  const nomes = new Map(todos.map((c) => [c.codigo, c]));
  const comAguas = Object.entries(d.concelhos).filter(([, v]) => (v[d.total] ?? 0) > 0);
  const top = [...comAguas].sort((a, b) => (b[1][d.total] ?? 0) - (a[1][d.total] ?? 0) || (nomes.get(a[0])?.nome ?? "").localeCompare(nomes.get(b[0])?.nome ?? "")).slice(0, 15);
  const maxTop = top[0]?.[1][d.total] ?? 1;
  const excelente = classes.find((c) => c.tipo === "excelente");
  const piores = classes.filter((c) => c.tipo === "ma" || c.tipo === "aceitavel");
  return (
    <Pagina>
      <div className="pagina-tema pagina-aguas">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/temas/energia-e-ambiente">Energia e ambiente</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="aguas-balneares" tamanho={72} classe="tema-icone" />
          <h1>Águas balneares</h1>
          <p className="tema-resumo">
            As praias e as zonas de banhos fluviais e de albufeira que o Estado vigia, em cada concelho, com a classe de qualidade da água
            de cada uma: a classificação oficial que junta as análises das últimas épocas balneares.
          </p>
          <p className="ab-nota">Época balnear de {d.ano}. Dados do INE com a Agência Portuguesa do Ambiente, verificados a {dataHora(d.lido)}.</p>
        </header>

        <section className="ab-abertura" aria-label={`As águas balneares em ${d.ano}`}>
          <p className="ab-grande"><strong>{n0(total)}</strong> águas balneares em {d.ano}{excelente && d.pais[excelente.c] !== undefined && <>, <strong className="ab-excelente">{n0(d.pais[excelente.c])}</strong> com água de qualidade excelente</>}.<ComoLer>A barra são todas as águas balneares do país e cada cor é uma classificação: quanto mais comprida a cor, mais águas a tiveram.</ComoLer></p>
          <div className="ab-barra" role="img" aria-label={classes.map((c) => `${c.n}: ${n0(d.pais[c.c] ?? 0)}`).join(", ")}>
            {classes.map((c) => (d.pais[c.c] ?? 0) > 0 && <span key={c.c} data-classe={c.tipo} style={{ flexGrow: d.pais[c.c] }} title={`${c.n}: ${n0(d.pais[c.c])}`} />)}
          </div>
          <ul className="ab-legenda">
            {classes.map((c) => <li key={c.c} data-classe={c.tipo}><i aria-hidden="true" />{c.n}<strong>{n0(d.pais[c.c] ?? 0)}</strong></li>)}
          </ul>
        </section>

        <section className="ab-seccao" aria-labelledby="ab-mapa">
          <TituloSeccao id="ab-mapa">
            Em cada concelho
            <Info sobre="o mapa"><Ler>Quanto mais escuro o concelho, mais águas balneares tem. Ao lado, os concelhos estão espalhados numa régua, do que tem menos ao que tem mais. A cinzento ficam os que não têm nenhuma.</Ler>O número de águas balneares de cada concelho, de todas as classes. Os concelhos sem águas balneares identificadas ficam a
              cinzento.
            </Info>
          </TituloSeccao>
          <PorTerritorio
            nome="Águas balneares"
            dados={{
              id: "aguas-balneares", nivel: "concelho", versao: null, nome: null, ambito: "pais", frequencia: "anual",
              unidade: "águas balneares", casas: 0, fonte: d.fonte, url: d.url, periodos: [d.ano],
              valores: { [d.ano]: Object.fromEntries(comAguas.map(([c, v]) => [c, v[d.total]])) }, total: { [d.ano]: total },
            }}
          />
        </section>

        <section className="ab-seccao" aria-labelledby="ab-mais">
          <TituloSeccao id="ab-mais" ler={<>Cada barra é um concelho e o comprimento é o número de águas balneares. As cores são as classes de qualidade: quanto mais verde, melhor a água.</>}>Os concelhos com mais águas balneares</TituloSeccao>
          <ol className="ab-lista">
            {top.map(([c, v], k) => {
              const x = nomes.get(c);
              const t = v[d.total] ?? 0;
              return (
                <li key={c}>
                  <span className="ab-lista-n">{k + 1}</span>
                  {x ? <Link href={`/concelhos/${x.slug}`} className="ab-lista-nome">{x.nome}</Link> : <span className="ab-lista-nome">{c}</span>}
                  <span className="ab-lista-barra" style={{ width: `${(t / maxTop) * 100}%` }} role="img" aria-label={classes.filter((k2) => v[k2.c]).map((k2) => `${k2.n}: ${v[k2.c]}`).join(", ")}>
                    {classes.map((k2) => (v[k2.c] ?? 0) > 0 && <span key={k2.c} data-classe={k2.tipo} style={{ flexGrow: v[k2.c] }} title={`${k2.n}: ${v[k2.c]}`} />)}
                  </span>
                  <span className="ab-lista-valor">{n0(t)}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {piores.length > 0 && (
          <section className="ab-seccao" aria-labelledby="ab-atencao">
            <TituloSeccao id="ab-atencao">Onde a água não chegou a boa</TituloSeccao>
            <div className="ab-piores">
              {piores.map((c) => {
                const lista = comAguas.filter(([, v]) => (v[c.c] ?? 0) > 0).sort((a, b) => (nomes.get(a[0])?.nome ?? "").localeCompare(nomes.get(b[0])?.nome ?? "", "pt"));
                return (
                  <div key={c.c} className="ab-pior" data-classe={c.tipo}>
                    <h3><i aria-hidden="true" />{c.n}: {n0(d.pais[c.c] ?? 0)}</h3>
                    {lista.length ? (
                      <ul>
                        {lista.map(([cod, v]) => {
                          const x = nomes.get(cod);
                          return <li key={cod}>{x ? <Link href={`/concelhos/${x.slug}`}>{x.nome}</Link> : cod}{(v[c.c] ?? 0) > 1 && <span> ({v[c.c]})</span>}</li>;
                        })}
                      </ul>
                    ) : <p className="ab-nota">Nenhum concelho.</p>}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <p className="ab-mais">
          <Link href="/indicadores/aguas-balneares-excelentes">Águas balneares excelentes, ao longo dos anos e na Europa</Link>
        </p>
        <p className="ab-fonte">
          Fonte: <a href={d.url} rel="noopener">{d.fonte}</a>. A classe de cada água balnear é a da classificação oficial no fim da época
          balnear, que tem em conta as análises das últimas quatro épocas.
        </p>
      </div>
    </Pagina>
  );
}
