import type { Metadata } from "next";
import Link from "@/components/Ligacao";
import { ViewTransition } from "react";

import { AzulejosLaterais } from "@/components/AzulejosLaterais";
import { IconeTema } from "@/components/IconeTema";
import { MarcaViva } from "@/components/MarcaViva";
import { MeusConcelhos } from "@/components/MeusConcelhos";
import { MeusIndicadores } from "@/components/MeusIndicadores";
import { NumerosVivos } from "@/components/NumerosVivos";
import { Pagina } from "@/components/Pagina";
import { Rolo } from "@/components/Rolo";
import { Sparkline } from "@/components/Sparkline";
import { Variacao } from "@/components/Variacao";
import { itensEurostat } from "@/lib/catalogoEurostat";
import { totalIndicadores, totalPorTema } from "@/lib/contagem";
import { indicadoresEuropeus, paginaPorSlug, publicacoesRecentes, resumo, resumosPorTema, serieMinima, ultimaRecolha, type Resumo } from "@/lib/dados";
import { partesDoValor, sufixoFluxo } from "@/lib/formato";
import { fraseDeContexto } from "@/lib/frases";
import { dataCurta, dataHora, periodoCurto, periodoLongo } from "@/lib/periodos";
import { NOME_TEMA, TEMAS } from "@/lib/temas";
import { estadoDe, SETA, variacaoCurta } from "@/lib/ladrilho";
import { URL_SITE, X_URL } from "@/lib/site";

/** Os seis indicadores principais, por ordem. */
const PRINCIPAIS = ["crescimento-do-pib", "inflacao", "desemprego", "salario-medio", "preco-das-casas", "divida-publica"];


export const metadata: Metadata = { alternates: { canonical: "/" } };

// Nome do site nos resultados da Google (a Google lê-o só na página inicial).
const DADOS_SITE = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Lusómetro",
  alternateName: "Lusometro",
  url: `${URL_SITE}/`,
  sameAs: [X_URL],
});

export default function Inicio() {
  const principais: Resumo[] = PRINCIPAIS.map((s) => paginaPorSlug(s)).filter((p) => p !== null).map((p) => resumo(p, 10));
  const temas = resumosPorTema();
  const totalDoTema = totalPorTema();
  const recentes = publicacoesRecentes(8);
  // Todos os indicadores; com comparação europeia: os de página própria que a têm e todos os do Eurostat
  const total = totalIndicadores();
  const comEuropa = indicadoresEuropeus().length + itensEurostat().length;
  const recolha = ultimaRecolha();

  let k = 0;

  return (
    <Pagina>
      <AzulejosLaterais />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: DADOS_SITE }} />
      <section className="abertura" aria-labelledby="titulo-inicio">
        <div className="abertura-texto">
          <h1 id="titulo-inicio">Portugal, número a número</h1>
          <p className="abertura-intro">
            {total.toLocaleString("pt-PT").replace(/\s/g, "\u202f")} indicadores sobre Portugal. {comEuropa} com comparação europeia.
          </p>
          <div className="abertura-acoes">
            <Link href="/indicadores" className="botao-principal">Explorar os indicadores</Link>
            <Link href="/europa" className="botao-secundario">Portugal na Europa</Link>
          </div>
          {/* As três publicações mais recentes logo no primeiro ecrã, para quem regressa ao site. */}
          <div className="abertura-novidades">
            <h2 id="novidades" className="abertura-novidades-titulo">Atualizações recentes</h2>
            <ol className="recentes-lista recentes-lista-curta">
              {recentes.slice(0, 3).map((p) => (
                <li key={p.slug}>
                  <time dateTime={p.data}>{dataCurta(p.data).replace(/ \d{4}$/, "")}</time>
                  <Link href={`/indicadores/${p.slug}`}>{p.nome}</Link>
                  <span>Último valor: {periodoCurto(p.periodo, p.freq)}. {p.fonte}</span>
                </li>
              ))}
            </ol>
            <Link href="/semana" className="abertura-novidades-mais">Esta semana em números</Link>
          </div>
          {recolha && (
            <p className="abertura-nota">
              Fontes: INE, Banco de Portugal, Eurostat, BCE, Comissão Europeia, SNS, OCDE e Banco Mundial. Última verificação a {dataHora(recolha)}.
            </p>
          )}
        </div>
        {/* O símbolo do site, grande, com a animação do logótipo (começa quando a página acaba de carregar). */}
        <MarcaViva como="div" className="abertura-simbolo" tamanho={420} classe="abertura-marca" />
      </section>

      <MeusIndicadores />
      <MeusConcelhos />

      <section className="momento" aria-labelledby="momento">
        <h2 id="momento" className="titulo-seccao">Indicadores principais</h2>
        <ol className="momento-grelha">
          {principais.map((r, j) => (
            <li key={r.slug}>
              <Link href={`/indicadores/${r.slug}`} className="momento-celula">
                <span className="momento-tema"><IconeTema tema={r.tema} tamanho={16} />{NOME_TEMA[r.tema]}</span>
                <span className="momento-nome">{r.nome}</span>
                <NumerosVivos
                  tipo="momento"
                  slug={r.slug}
                  serie={r.serie}
                  ultimo={r.ultimo}
                  variacao={r.variacao}
                  fonte={r.fonte}
                  ordem={j}
                  linha={<Sparkline serie={r.serie} largura={360} altura={56} classe="momento-linha" desenhar />}
                />
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="painel-seccao" aria-labelledby="painel">
        <h2 id="painel" className="titulo-seccao">Painel de indicadores</h2>
        <div className="painel">
          {temas.map(({ tema, itens }) => (
            <section key={tema.id} className="painel-tema" aria-labelledby={`p-${tema.id}`}>
              <h3 id={`p-${tema.id}`} className="painel-tema-nome">
                <Link href={`/temas/${tema.id}`}>
                  <IconeTema tema={tema.id} tamanho={22} />
                  <span>{tema.nome}</span>
                </Link>
                <span className="painel-tema-total">{totalDoTema[tema.id] ?? itens.length} indicadores</span>
              </h3>
              <ul className="painel-ladrilhos">
                {itens.map((r) => {
                  const e = estadoDe(r);
                  const i = k++;
                  return (
                    <li key={r.slug} style={{ "--i": i } as React.CSSProperties}>
                      <Link
                        href={`/indicadores/${r.slug}`}
                        className="ladrilho"
                        data-estado={e}
                        title={`${r.nome}, ${periodoLongo(r.ultimo[0], r.freq)}${r.ultimo[2] ? " (provisório)" : ""}${r.variacao?.quebra ? ". A fonte mudou o método entre os dois últimos valores: não se comparam diretamente" : ""}`}
                      >
                        <span className="ladrilho-nome">{r.nome}</span>
                        <NumerosVivos tipo="ladrilho" slug={r.slug} serie={serieMinima(r.serie)} ultimo={r.ultimo} variacao={r.variacao} morfar />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </section>

      <div className="inicio-fim">
        <section className="recentes" aria-labelledby="recentes">
          <h2 id="recentes" className="titulo-seccao">Atualizações recentes</h2>
          <ol className="recentes-lista">
            {recentes.map((p) => (
              <li key={p.slug}>
                <time dateTime={p.data}>{dataCurta(p.data).replace(/ \d{4}$/, "")}</time>
                <Link href={`/indicadores/${p.slug}`}>{p.nome}</Link>
                <span>Último valor: {periodoCurto(p.periodo, p.freq)}. {p.fonte}</span>
              </li>
            ))}
          </ol>
          <p className="recentes-nota">Data da última atualização dos dados, tal como indicada pela fonte. <Link href="/fontes#estado">Estado de todos os indicadores</Link></p>
          <p className="recentes-nota"><Link href="/semana">Esta semana em números</Link>: os valores novos dos últimos sete dias, com a variação de cada um, e o que vem a seguir.</p>
          <p className="recentes-nota"><a href="/rss.xml" type="application/rss+xml">Seguir as atualizações por RSS</a>, num leitor de notícias, sem conta nem email.</p>
        </section>

        <nav className="atalhos" aria-label="Outras formas de consultar">
          <Link href="/infograficos" className="atalho">
            <IconeTema tema="infograficos" tamanho={36} />
            <span className="atalho-titulo">Portugal em infográficos</span>
            <span>Os números principais do país, desenhados e animados a partir dos dados oficiais, sempre atualizados.</span>
          </Link>
          <Link href="/europa" className="atalho">
            <IconeTema tema="europa" tamanho={36} />
            <span className="atalho-titulo">Portugal na Europa</span>
            <span>A posição de Portugal entre os 27 Estados-{"\u2060"}membros, com as médias da União Europeia e da Zona Euro.</span>
          </Link>
          <Link href="/fontes" className="atalho">
            <IconeTema tema="fontes" tamanho={36} />
            <span className="atalho-titulo">Fontes e metodologia</span>
            <span>De onde vem cada número e como é verificado.</span>
          </Link>
          <Link href="/comparar" className="atalho">
            <IconeTema tema="comparar" tamanho={36} />
            <span className="atalho-titulo">Comparar indicadores</span>
            <span>Dois indicadores lado a lado, com o mesmo eixo do tempo.</span>
          </Link>
          <Link href="/fundos-europeus" className="atalho">
            <IconeTema tema="financas-publicas" tamanho={36} />
            <span className="atalho-titulo">Fundos europeus</span>
            <span>O que o PRR e o Portugal 2030 já aprovaram e pagaram, por área e em cada concelho.</span>
          </Link>
          <Link href="/meteorologia" className="atalho">
            <IconeTema tema="energia-e-ambiente" tamanho={36} />
            <span className="atalho-titulo">Meteorologia</span>
            <span>Avisos do IPMA, perigo de incêndio rural e a chuva de cada dia em cada concelho.</span>
          </Link>
          <Link href="/calendario" className="atalho">
            <IconeTema tema="calendario" tamanho={36} />
            <span className="atalho-titulo">Calendário</span>
            <span>Feriados, mudança da hora, planeador de férias e a data do próximo valor de cada indicador.</span>
          </Link>
        </nav>
      </div>
    </Pagina>
  );
}
