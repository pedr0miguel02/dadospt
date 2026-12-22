import type { Metadata } from "next";
import Link from "@/components/Ligacao";
import { ViewTransition } from "react";

import { CaixaProcura } from "@/components/CaixaProcura";
import { IconeTema } from "@/components/IconeTema";
import { MarcaViva } from "@/components/MarcaViva";
import { MeusConcelhos } from "@/components/MeusConcelhos";
import { MeusIndicadores } from "@/components/MeusIndicadores";
import { NumerosVivos } from "@/components/NumerosVivos";
import { Pagina } from "@/components/Pagina";
import { Rolo } from "@/components/Rolo";
import { Sparkline } from "@/components/Sparkline";
import { Barometro } from "@/components/inicio/Barometro";
import { MapaVivo } from "@/components/inicio/MapaVivo";
import { Portas } from "@/components/inicio/Portas";
import { mapaVivo } from "@/lib/inicio";
import { Sumario } from "@/components/Sumario";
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

import { cartaoInicio } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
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

export default async function Inicio() {
  const vivo = await mapaVivo();
  const principais: Resumo[] = PRINCIPAIS.map((s) => paginaPorSlug(s)).filter((p) => p !== null).map((p) => resumo(p, 10));
  const cartao = cartaoInicio(principais);
  const temas = resumosPorTema();
  const totalDoTema = totalPorTema();
  const recentes = publicacoesRecentes(9);
  // Todos os indicadores; com comparação europeia: os de página própria que a têm e todos os do Eurostat
  const total = totalIndicadores();
  const comEuropa = indicadoresEuropeus().length + itensEurostat().length;
  const recolha = ultimaRecolha();

  return (
    <Pagina>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: DADOS_SITE }} />
      <section className="abertura" aria-labelledby="titulo-inicio">
        <div className="abertura-texto">
          <h1 id="titulo-inicio">Portugal, número a número</h1>
          <p className="abertura-intro">
            {total.toLocaleString("pt-PT").replace(/\s/g, "\u202f")} indicadores sobre Portugal. {comEuropa} com comparação europeia.
          </p>
          <CaixaProcura />
          <div className="abertura-acoes">
            <Link href="/indicadores" className="botao-principal">Explorar os indicadores</Link>
            <Link href="/europa" className="botao-secundario">Portugal na Europa</Link>
          </div>
          {/* As três publicações mais recentes logo no primeiro ecrã, para quem regressa ao site. */}
          <div className="abertura-novidades">
            <TituloSeccao id="novidades" base="abertura-novidades-titulo">Atualizações recentes</TituloSeccao>
            <ol className="recentes-lista recentes-lista-curta">
              {recentes.slice(0, 3).map((p) => (
                <li key={p.slug}>
                  <time dateTime={p.data}>{dataCurta(p.data).replace(/ \d{4}$/, "")}</time>
                  <Link href={`/indicadores/${p.slug}`}>{p.nome}</Link>
                  <span>{p.revisto ? `Valores revistos (último: ${periodoCurto(p.periodo, p.freq)})` : `Último valor: ${periodoCurto(p.periodo, p.freq)}`}. {p.fonte}</span>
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
        {/* O país vivo: um indicador nos 308 concelhos, que vai mudando. O símbolo do site fica até o mapa chegar (é para ele que voa a animação de entrada). */}
        <MapaVivo {...vivo}>
          <MarcaViva como="div" className="abertura-simbolo" tamanho={420} classe="abertura-marca" />
        </MapaVivo>
      </section>

      <MeusIndicadores />
      <MeusConcelhos />

      <section className="momento" aria-labelledby="momento">
        <div className="titulo-seccao-linha">
          <TituloSeccao id="momento">Indicadores principais</TituloSeccao>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <ol className="momento-grelha">
          {principais.map((r, j) => (
            <li key={r.slug}>
              <Link href={`/indicadores/${r.slug}`} className="momento-celula">
                <span className="momento-tema"><IconeTema tema={r.tema} tamanho={16} />{NOME_TEMA[r.tema]}</span>
                <span className="momento-nome">{r.nome}</span>
                <NumerosVivos
                  tipo="momento"
                  slug={r.slug}
                  serie={serieMinima(r.serie)}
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
        {/* Os painéis temáticos: os números de um tema lado a lado (lib/paineis.ts) */}
        <nav className="momento-paineis" aria-label="Painéis temáticos">
          <span>Os números de um tema, lado a lado:</span>
          <Link href="/conjuntura" className="chip">Conjuntura económica</Link>
          <Link href="/habitacao" className="chip">Mercado da habitação</Link>
          <Link href="/trabalho" className="chip">Mercado de trabalho</Link>
        </nav>
      </section>

      {/* O que há no site, área a área, com os dados do dia */}
      <section className="explorar" aria-labelledby="explorar">
        <TituloSeccao id="explorar">Entrar por onde quiser</TituloSeccao>
        <Portas />
      </section>

      <section className="painel-seccao" aria-labelledby="painel">
        <TituloSeccao id="painel">O que melhorou e o que piorou</TituloSeccao>
        <Barometro temas={temas} totais={totalDoTema} />
      </section>

      <div className="inicio-fim">
        <section className="recentes" aria-labelledby="recentes">
          <TituloSeccao id="recentes">Mais atualizações</TituloSeccao>
          <ol className="recentes-lista">
            {recentes.slice(3).map((p) => (
              <li key={p.slug}>
                <time dateTime={p.data}>{dataCurta(p.data).replace(/ \d{4}$/, "")}</time>
                <Link href={`/indicadores/${p.slug}`}>{p.nome}</Link>
                <span>{p.revisto ? `Valores revistos (último: ${periodoCurto(p.periodo, p.freq)})` : `Último valor: ${periodoCurto(p.periodo, p.freq)}`}. {p.fonte}</span>
              </li>
            ))}
          </ol>
          <p className="recentes-nota">Data em que os valores de Portugal mudaram no site: um valor novo ou valores revistos pela fonte. <a href="/rss.xml" type="application/rss+xml">Seguir por RSS</a>, num leitor de notícias, sem conta nem email.</p>
        </section>

        <nav className="inicio-outras" aria-labelledby="outras-formas">
          <TituloSeccao id="outras-formas">Acompanhar os dados</TituloSeccao>
          <Sumario
            classe="sumario-uma"
            itens={[
              { href: "/calendario/publicacoes", nome: "Calendário de publicações", resumo: "Quando se espera o próximo valor de cada indicador.", icone: "calendario" },
              { href: "/comparar", nome: "Comparar indicadores", resumo: "Dois indicadores lado a lado, com o mesmo eixo do tempo.", icone: "comparar" },
              { href: "/semana", nome: "Esta semana em números", resumo: "Os valores novos dos últimos sete dias, com a variação de cada um.", icone: "hoje" },
              { href: "/fontes#estado", nome: "Estado de atualização", resumo: "Os indicadores em dia e os que esperam o valor seguinte da fonte.", icone: "infograficos" },
              { href: "/fontes", nome: "Fontes e metodologia", resumo: "De onde vem cada número e como é verificado.", icone: "fontes" },
            ]}
          />
        </nav>
      </div>
    </Pagina>
  );
}
