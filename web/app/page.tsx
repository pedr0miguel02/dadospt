import type { Metadata } from "next";
import Link from "@/components/Ligacao";
import { ViewTransition } from "react";

import { AzulejosLaterais } from "@/components/AzulejosLaterais";
import { CaixaProcura } from "@/components/CaixaProcura";
import { IconeTema } from "@/components/IconeTema";
import { MarcaViva } from "@/components/MarcaViva";
import { MENU_SIMULADORES } from "@/components/Moldura";
import { MeusConcelhos } from "@/components/MeusConcelhos";
import { MeusIndicadores } from "@/components/MeusIndicadores";
import { NumerosVivos } from "@/components/NumerosVivos";
import { anosComPagina } from "@/lib/anos";
import { Pagina } from "@/components/Pagina";
import { Rolo } from "@/components/Rolo";
import { Sparkline } from "@/components/Sparkline";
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
/** As partes do site, na secção «Explorar o Lusómetro» (por ordem alfabética). */
const ANO = anosComPagina().at(-1);
const EXPLORAR: { href: string; icone: string; titulo: string; texto: string; dado?: string }[] = [
  ...(ANO ? [{ href: `/ano/${ANO}`, icone: "ano", titulo: `${ANO} em números`, texto: "Os principais números do ano, os máximos de sempre e o lugar de Portugal na UE." }] : []),
  { href: "/acha-que-sabe", icone: "acha", titulo: "Acha que sabe?", texto: "Adivinhe os números de Portugal antes de os ver." },
  { href: "/albufeiras", icone: "albufeira", titulo: "Albufeiras", texto: "A água guardada nas barragens, bacia a bacia, semana a semana." },
  { href: "/alojamento-local", icone: "alojamento", titulo: "Alojamento local", texto: "As casas registadas para turistas, concelho a concelho e freguesia a freguesia." },
  { href: "/calendario", icone: "calendario", titulo: "Calendário", texto: "Feriados, mudança da hora e a data do próximo valor de cada indicador." },
  { href: "/concelhos", icone: "camara", titulo: "Concelhos", texto: "Os números de cada concelho, com o mapa e a posição no país.", dado: "308 concelhos" },
  { href: "/conjuntura", icone: "economia", titulo: "Conjuntura económica", texto: "Atividade, preços, consumo, juros, contas com o exterior e dívida: os últimos valores, lado a lado." },
  { href: "/eleicoes/democracia", icone: "cravo", titulo: "Desde o 25 de Abril", texto: "Presidentes, governos e a Assembleia, dia a dia, desde 1974." },
  { href: "/concelhos/encontrar", icone: "encontrar", titulo: "Encontrar concelhos", texto: "Os concelhos que estão entre os melhores em tudo o que escolher." },
  { href: "/fundos-europeus", icone: "financas-publicas", titulo: "Fundos europeus", texto: "O que o PRR e o Portugal 2030 já aprovaram e pagaram, em cada concelho." },
  { href: "/historias", icone: "historias", titulo: "Histórias com dados", texto: "Temas do país contados passo a passo, com gráficos que mudam ao descer." },
  { href: "/hoje", icone: "hoje", titulo: "Hoje", texto: "O dia em Portugal: o Sol e a Lua, o tempo, os avisos, os feriados e os números do dia." },
  { href: "/incendios", icone: "incendio", titulo: "Incêndios rurais", texto: "Quanto ardeu em cada ano desde 2001 e em cada distrito." },
  { href: "/infograficos", icone: "infograficos", titulo: "Infográficos", texto: "Os números principais do país, desenhados a partir dos dados oficiais." },
  { href: "/maquina-do-tempo", icone: "maquina", titulo: "Máquina do tempo", texto: "Portugal num ano à escolha, desde 1960, ao lado dos valores de hoje." },
  { href: "/habitacao", icone: "habitacao", titulo: "Mercado da habitação", texto: "Crédito, juros, prestações, vendas, preços e construção: os últimos valores, lado a lado." },
  { href: "/trabalho", icone: "emprego-e-rendimentos", titulo: "Mercado de trabalho", texto: "Emprego, desemprego, ofertas de emprego, salários e condições de trabalho, lado a lado." },
  { href: "/meteorologia", icone: "meteorologia", titulo: "Meteorologia", texto: "O tempo medido em cada estação, a previsão, os avisos e a chuva em cada concelho." },
  { href: "/eleicoes", icone: "eleicoes", titulo: "Política", texto: "Resultados de todas as eleições, o Parlamento e o Orçamento do Estado." },
  { href: "/europa", icone: "europa", titulo: "Portugal na Europa", texto: "A posição de Portugal entre os países da União Europeia.", dado: "27 países" },
  { href: "/mundo", icone: "mundo", titulo: "Portugal no mundo", texto: "Portugal entre os países do mundo, ao lado da UE e dos países de língua portuguesa." },
  { href: "/praias", icone: "mar", titulo: "Praias", texto: "As praias com Bandeira Azul num mapa, o mar de hoje, o sol e a qualidade da água." },
  { href: "/qualidade-do-ar", icone: "ar", titulo: "Qualidade do ar", texto: "O ar de cada estação de medição, hora a hora, nas últimas 24 horas." },
  { href: "/europa/regioes", icone: "europa", titulo: "Regiões na Europa", texto: "As regiões portuguesas entre as regiões da União Europeia.", dado: "9 regiões" },
  { href: "/simuladores", icone: "simuladores", titulo: "Simuladores", texto: "Salário líquido, IRS, crédito à habitação, IMT, custo do carro e outros.", dado: `${MENU_SIMULADORES.length} simuladores` },
  { href: "/transportes", icone: "transportes", titulo: "Transportes públicos", texto: "Os autocarros e o metro de Lisboa e do Porto num mapa, e que linha apanhar de um sítio a outro." },
];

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
  const cartao = cartaoInicio(principais);
  const temas = resumosPorTema();
  const totalDoTema = totalPorTema();
  const recentes = publicacoesRecentes(6);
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
        {/* O símbolo do site, grande, com a animação do logótipo (começa quando a página acaba de carregar). */}
        <MarcaViva como="div" className="abertura-simbolo" tamanho={420} classe="abertura-marca" />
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

      {/* O que há no site, logo a seguir aos números principais, para quem chega pela primeira vez. */}
      <section className="explorar" aria-labelledby="explorar">
        <TituloSeccao id="explorar">Explorar o Lusómetro</TituloSeccao>
        <Sumario itens={EXPLORAR.map((a) => ({ href: a.href, nome: a.titulo, resumo: a.texto, icone: a.icone, dado: a.dado }))} classe="inicio-sumario" />
      </section>

      <section className="painel-seccao" aria-labelledby="painel">
        <TituloSeccao id="painel">Painel de indicadores</TituloSeccao>
        <div className="painel">
          {temas.map(({ tema, itens }) => (
            <section key={tema.id} className="painel-tema" aria-labelledby={`p-${tema.id}`} style={{ "--n": itens.length } as React.CSSProperties}>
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
          <TituloSeccao id="recentes">Atualizações recentes</TituloSeccao>
          <ol className="recentes-lista">
            {recentes.map((p) => (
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
