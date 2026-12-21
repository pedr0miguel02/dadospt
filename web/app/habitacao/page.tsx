import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { NumerosVivos } from "@/components/NumerosVivos";
import { Pagina } from "@/components/Pagina";
import { Sparkline } from "@/components/Sparkline";
import { TituloSeccao } from "@/components/TituloSeccao";
import { serieMinima } from "@/lib/dados";
import { valorComUnidade } from "@/lib/formato";
import { painelHabitacao, type RegioesPainel } from "@/lib/painelHabitacao";
import { periodoLongo } from "@/lib/periodos";

import "./habitacao.css";

export const metadata: Metadata = {
  title: "Mercado da habitação",
  description:
    "O mercado da habitação em Portugal num só sítio: crédito vencido, novos créditos, taxas de juro e Euribor, taxa fixa, mista ou variável, prestações, casas vendidas, preços, avaliação bancária e construção, com os últimos valores do Banco de Portugal, do INE, do Eurostat e do BCE.",
  alternates: { canonical: "/habitacao" },
};

/** O crédito vencido de cada região: o último mês e o mesmo mês do ano anterior, com uma barra para comparar. */
function Regioes({ r }: { r: RegioesPainel }) {
  const max = Math.max(...r.linhas.flatMap((l) => [l.valor, l.antes ?? 0]));
  const fmt = (v: number) => valorComUnidade(v, r.unidade, r.casas);
  const ano = periodoLongo(r.periodo, r.freq);
  return (
    <figure className="hb-regioes">
      <figcaption className="hb-regioes-titulo">
        <Link href={r.href}>{r.nome}</Link>
        <Info sobre="este indicador">
          Parte do crédito à habitação das famílias que tem prestações em atraso, em cada região (NUTS II), pela residência de quem deve. O Banco de
          Portugal publica este rácio por região, sem o total do país.
        </Info>
      </figcaption>
      <p className="hb-regioes-periodo">{ano.replace(/^./, (c) => c.toUpperCase())}, e o mesmo mês do ano anterior. Banco de Portugal.</p>
      <ul className="hb-regioes-lista">
        {r.linhas.map((l) => (
          <li key={l.nome}>
            <span className="hb-regiao-nome">{l.nome}</span>
            <span className="hb-regiao-barras" aria-hidden="true">
              <span className="hb-barra" style={{ width: `${(l.valor / max) * 100}%` }} />
              {l.antes !== null && <span className="hb-barra hb-barra-antes" style={{ width: `${(l.antes / max) * 100}%` }} />}
            </span>
            <span className="hb-regiao-valor">
              <strong>{fmt(l.valor)}</strong>
              {l.antes !== null && <small>há um ano: {fmt(l.antes)}</small>}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export default function PaginaHabitacao() {
  const seccoes = painelHabitacao();
  return (
    <Pagina>
      <div className="pagina-tema pagina-habitacao">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/temas/habitacao">Habitação</Link>
          </nav>
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="habitacao" tamanho={56} classe="tema-icone" />
          <h1>Mercado da habitação</h1>
          <p className="tema-resumo">
            Crédito, juros, prestações, vendas, preços e construção: os últimos valores oficiais do mercado da habitação, lado a lado, com a evolução
            dos últimos dez anos. Cada cartão abre a página do indicador, com todos os valores e a explicação.
          </p>
        </header>

        <nav className="hb-indice" aria-label="Nesta página">
          <ul>
            {seccoes.map((s) => (
              <li key={s.id}><a href={`#${s.id}`}>{s.titulo}</a></li>
            ))}
          </ul>
        </nav>

        {seccoes.map((s) => (
          <section key={s.id} className="hb-seccao" aria-labelledby={s.id}>
            <TituloSeccao id={s.id}>{s.titulo}</TituloSeccao>
            <p className="hb-intro">{s.texto}</p>
            {s.regioes && <Regioes r={s.regioes} />}
            <ol className="momento-grelha hb-grelha">
              {s.cartoes.map((c, j) => (
                <li key={c.slug}>
                  <Link href={c.href} className="momento-celula">
                    <span className="momento-nome">{c.nome}</span>
                    <NumerosVivos
                      tipo="momento"
                      slug={c.slug}
                      serie={serieMinima(c.serie)}
                      ultimo={c.ultimo}
                      variacao={c.variacao}
                      fonte={c.fonte}
                      ordem={j}
                      linha={<Sparkline serie={c.serie} largura={360} altura={56} classe="momento-linha" desenhar />}
                    />
                  </Link>
                </li>
              ))}
            </ol>
            {s.ligacoes.length > 0 && (
              <ul className="hb-ligacoes">
                {s.ligacoes.map((l) => <li key={l.href}><Link href={l.href}>{l.nome}</Link></li>)}
              </ul>
            )}
          </section>
        ))}

        <p className="hb-mais">
          <Link href="/temas/habitacao">Todos os indicadores sobre habitação</Link>, incluindo os do INE por concelho e por região, e as{" "}
          <Link href="/regioes">regiões</Link> e os <Link href="/concelhos">concelhos</Link> para ver os preços e as rendas de cada sítio.
        </p>
      </div>
    </Pagina>
  );
}
