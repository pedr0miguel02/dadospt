import type { Metadata } from "next";
import Link from "@/components/Ligacao";
import { notFound } from "next/navigation";

import { ComoInterpretar } from "@/components/ComoInterpretar";
import { AcoesSerie } from "@/components/AcoesIndicador";
import { Destaque, ProvedorDestaque } from "@/components/Destaque";
import { paginaDaFonte } from "@/lib/fonte";
import { EstadoDados } from "@/components/EstadoDados";
import { EuropaFaixa } from "@/components/EuropaFaixa";
import { Explorador } from "@/components/Explorador";
import { EvolucaoFiltros } from "@/components/porDentro/EvolucaoFiltros";
import { PorDentro } from "@/components/porDentro/PorDentro";
import { filtrosDoIndicador } from "@/lib/filtrosFonte";
import { IconeTema } from "@/components/IconeTema";
import { NavLocal } from "@/components/NavLocal";
import { Pagina } from "@/components/Pagina";
import { Piramide } from "@/components/Piramide";
import { PorDistrito } from "@/components/PorDistrito";
import { Info, Ler } from "@/components/Info";
import { MapaFiltros } from "@/components/porDentro/MapaFiltros";
import { territorioDaPagina } from "@/lib/catalogoIne";
import { PorPais } from "@/components/PorPais";
import { PorULS } from "@/components/PorULS";
import { Revisoes } from "@/components/Revisoes";
import { Composicao } from "@/components/Composicao";
import { DecisaoBce } from "@/components/banca/DecisaoBce";
import { decisaoBcePorEntrar } from "@/lib/bce";
import { CurvaRendimentos } from "@/components/CurvaRendimentos";
import { QuemInscrito } from "@/components/emprego/QuemInscrito";
import { SemAbrigo } from "@/components/semAbrigo/SemAbrigo";
import { concelhosSemAbrigo, dadosSemAbrigo } from "@/lib/semAbrigo";
import { SemanasObitos } from "@/components/populacao/SemanasObitos";
import { dadosDesempregoRegistado } from "@/lib/desempregoRegistado";
import { ListaResumos } from "@/components/Resumos";
import { curvaRendimentos, dataDosValores, dispersaoRiquezaDesigualdade, europeusDe, lerDistritos, lerMapa, modeloPagina, naFonte, paginas, piramide, resumo, vizinhos } from "@/lib/dados";
import { EVENTOS } from "@/lib/eventos";
import { textoComNumeros, unidadeCurta, valorComUnidade } from "@/lib/formato";
import { licencaDe, PAGINA_LICENCAS } from "@/lib/licencas";
import { FORMAS_NUTS2_2013 } from "@/lib/mapaNuts";
import { MEDIDA_EUROPA } from "@/lib/medidasEuropa";
import { dataCurta, dePeriodoA, frequenciasPossiveis, modoEm, NOMES_FREQ, NOMES_FREQ_PLURAL, periodoLongo } from "@/lib/periodos";
import type { Agregacao, Frequencia, SerieCliente } from "@/lib/tipos";
import { maiorPalavra, nomeEmPortugal, semJuntor, valoresDePortugal } from "@/lib/texto";
import { NOME_TEMA } from "@/lib/temas";
import { URL_SITE } from "@/lib/site";
import { TituloSeccao } from "@/components/TituloSeccao";

export const dynamicParams = false;

export function generateStaticParams() {
  return paginas().map((p) => ({ slug: p.slug }));
}

type Params = { params: Promise<{ slug: string }> };

/**
 * Descrição para os motores de busca, que mostram cerca de 155 caracteres: a primeira frase da
 * explicação (ou o seu início, cortado numa palavra) e a fonte.
 */
function descricaoCurta(explicacao: string | null | undefined, fonte: string): string {
  const fim = ` Fonte: ${fonte}.`;
  const limite = 158 - fim.length;
  const texto = (explicacao ?? "").replace(/\s+/g, " ").trim();
  if (!texto) return fim.trim();
  const frase = texto.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? texto;
  if (frase.length <= limite) return frase + fim;
  const corte = frase.slice(0, limite - 1).replace(/[\s,;:(]+\S*$/, "");
  return `${corte}…${fim}`;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const m = modeloPagina(slug);
  if (!m) return {};
  const ult = [...m.principal.pontos].reverse().find((p) => p[1] !== null)!;
  const valor = valorComUnidade(ult[1] as number, m.principal.unidade, m.principal.casas);
  return {
    // Nas comparações da Zona Euro (o nome termina em «na Zona Euro»), o valor é o de Portugal: diz-se
    title: semJuntor(/ na Zona Euro$/.test(m.ficheiro.nome)
      ? `${m.ficheiro.nome}: ${valor} em Portugal (${periodoLongo(ult[0], m.principal.freq)})`
      : `${nomeEmPortugal(m.ficheiro.nome, m.ficheiro.id)}: ${valor} (${periodoLongo(ult[0], m.principal.freq)})`),
    description: semJuntor(descricaoCurta(m.ficheiro.explicacao, m.ficheiro.fonte.entidade)),
    alternates: { canonical: `/indicadores/${slug}`, types: { "application/rss+xml": [{ url: `/rss/${slug}.xml`, title: semJuntor(`Lusómetro: ${m.ficheiro.nome}`) }] } },
  };
}

/**
 * Título das imagens partilhadas do gráfico de cima quando há mais de uma linha, nas páginas em
 * que as outras linhas são partes de Portugal sem país no nome (comércio por tipo, gás por país
 * de origem): diz de quem são os valores e como se dividem.
 */
function tituloDoGrupo(nome: string, vistas: { grupos: { titulo: string }[] }[]): string | undefined {
  const titulos = vistas.flatMap((v) => v.grupos.map((g) => g.titulo));
  const origem = titulos.find((t) => /^Por (origem|destino)$/.test(t));
  if (origem) return `${nome} de Portugal, por país`;
  if (titulos.some((t) => /^Por tipo de (bens|serviço)$/.test(t))) return `${nome} de Portugal, por tipo`;
  return undefined;
}

export default async function PaginaIndicador({ params }: Params) {
  const { slug } = await params;
  const m = modeloPagina(slug);
  if (!m) notFound();
  const { ficheiro: f, principal: p } = m;
  const dataValores = dataDosValores(f.datas);
  const ult = [...p.pontos].reverse().find((x) => x[1] !== null)!;
  const primeiro = p.pontos.find((x) => x[1] !== null)!;
  const relacionados = paginas().filter((x) => x.ficheiro.tema === f.tema && x.slug !== slug).slice(0, 8).map((x) => resumo(x));
  const pir = slug === "populacao" ? piramide() : null;
  const curva = slug === "curva-rendimentos" ? curvaRendimentos() : null;
  const semAbrigo = slug === "pessoas-em-situacao-de-sem-abrigo" ? dadosSemAbrigo() : null;
  const desemprego = slug === "desemprego-registado" ? await dadosDesempregoRegistado() : null;
  const semanas = slug === "obitos-por-semana"
    ? p.pontos.filter((x) => x[1] !== null).map((x) => [x[0], x[1] as number] as [string, number])
    : null;
  // Sem valores por território próprios (catalogo/series.yaml), os do mesmo indicador no INE, quando
  // os há (ver territorioINE em lib/catalogoIne.ts), com o nome do INE por cima do mapa
  const doINE = !lerDistritos(f.id) && !lerMapa(f.id) ? territorioDaPagina(slug) : null;
  const distritos = lerDistritos(f.id) ?? (doINE ? lerDistritos(`ine.${doINE.c}`) : null);
  const mapaINE = doINE ? lerMapa(`ine.${doINE.c}`) : null;
  const mapa = lerMapa(f.id) ?? (mapaINE && doINE ? { ...mapaINE, nome: doINE.nomeINE } : null);
  const idMapa = mapa?.nivel === "concelho" ? "concelhos" : "regioes";
  const tituloMapa = mapa?.nivel === "concelho" ? "Por concelho" : "Por região";
  const citacao = f.fonte.citacao ?? f.fonte.entidade;
  const onde = f.fonte.entidade.startsWith("INE") ? naFonte(f.id) : null;
  const licenca = licencaDe(f.id, f.fonte.entidade);
  const revisoes = f.revisoes ?? [];
  const europeus = europeusDe(slug);
  const dispersaoDesde = slug === "pib-per-capita" || slug === "desigualdade" ? dispersaoRiquezaDesigualdade()?.anos[0]?.ano ?? null : null;
  const eur = europeus[0] ?? null;
  const filtros = filtrosDoIndicador(slug, p.pontos);
  const porDentro = !!filtros?.filtros.some((x) => (x.ultimo?.valores.filter((v) => v !== null).length ?? 0) > 1);
  const viz = vizinhos(slug);
  const tema = NOME_TEMA[f.tema] ?? f.tema;
  // "Série mensal de janeiro de 1999 a outubro de 2026, ajustada de sazonalidade."
  const serieTexto = `Série ${NOMES_FREQ[p.freq].toLowerCase()}, ${dePeriodoA(primeiro[0], ult[0], p.freq)}${p.ajustada ? ", ajustada de sazonalidade" : ""}.`;
  // O que é cada uma das outras frequências do gráfico: a série oficial dessa frequência ou valores
  // juntados por nós (média, soma ou último valor). Frequências com a mesma origem e o mesmo método
  // ficam numa só linha ("Trimestral, semestral e anual: média dos valores mensais de …").
  const outrasFreq: { freqs: Frequencia[]; metodo: Agregacao | null; base: SerieCliente; propria: boolean }[] = [];
  for (const fr of frequenciasPossiveis(p).filter((x) => x !== p.freq)) {
    const modo = modoEm(p, fr);
    if (!modo || modo.tipo === "propria") continue;
    const base = modo.tipo === "oficial" ? modo.serie : p;
    const metodo = base.freq === fr ? null : modo.metodo;
    const igual = outrasFreq.find((o) => o.base.id === base.id && o.metodo === metodo);
    if (igual) igual.freqs.push(fr);
    else outrasFreq.push({ freqs: [fr], metodo, base, propria: modo.tipo === "agregar" });
  }

  const seccoes = [
    { id: "evolucao", rotulo: "Evolução" },
    ...(porDentro ? [{ id: "por-dentro", rotulo: "Por categoria" }] : []),
    ...(distritos ? [{ id: "distritos", rotulo: "Por distrito" }] : []),
    ...(mapa ? [{ id: idMapa, rotulo: tituloMapa }] : []),
    ...(semAbrigo ? [{ id: "inqueritos", rotulo: "Por região e concelho" }] : []),
    ...(desemprego ? [{ id: "quem", rotulo: "Perfil dos inscritos" }] : []),
    ...(semanas ? [{ id: "ano-a-ano", rotulo: "Por semana" }] : []),
    ...(pir ? [{ id: "idades", rotulo: "Idades" }] : []),
    ...(curva ? [{ id: "curva", rotulo: "Curva de rendimentos" }] : []),
    ...(m.unidades ? [{ id: "uls", rotulo: m.unidades.titulo === "Hospital" ? "Por hospital" : "Por ULS" }] : []),
    ...(m.composicoes.length ? [{ id: "reparticao", rotulo: "Repartição" }] : []),
    ...(m.paises ? [{ id: "paises", rotulo: "Por país" }] : []),
    ...(eur ? [{ id: "europa", rotulo: eur.ambito === "UE" ? "Na União Europeia" : "Na Zona Euro" }] : []),
    ...(revisoes.length ? [{ id: "revisoes", rotulo: "Revisões" }] : []),
    { id: "ficha", rotulo: "Ficha técnica" },
  ];

  // Para os motores de busca (Google Dataset Search): o que é a série, de quando a quando, de quem
  // são os dados e em que condições se reutilizam. Invisível na página.
  const urlFonte = paginaDaFonte({ url: f.fonte.url ?? null, urlValor: f.fonte.url_valor ?? null });
  const dadosEstruturados = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: nomeEmPortugal(f.nome, f.id),
    description: `${(f.explicacao ?? f.nome).replace(/\s+/g, " ").trim()} ${serieTexto} Fonte: ${citacao}.`,
    url: `${URL_SITE}/indicadores/${slug}`,
    identifier: f.id,
    keywords: [f.nome, tema, f.fonte.entidade, "Portugal", "estatísticas oficiais"],
    inLanguage: "pt-PT",
    isAccessibleForFree: true,
    temporalCoverage: `${primeiro[0].slice(0, 4)}/${ult[0].slice(0, 4)}`,
    spatialCoverage: { "@type": "Place", name: "Portugal" },
    variableMeasured: { "@type": "PropertyValue", name: f.nome, unitText: f.unidade },
    creator: { "@type": "Organization", name: f.fonte.entidade, ...(urlFonte ? { url: urlFonte } : {}) },
    publisher: { "@type": "Organization", name: "Lusómetro", url: URL_SITE },
    license: licenca?.url ?? PAGINA_LICENCAS,
    ...(urlFonte ? { isBasedOn: urlFonte } : {}),
    ...(f.datas.recolhido_em ? { dateModified: f.datas.recolhido_em } : {}),
    includedInDataCatalog: { "@type": "DataCatalog", name: "Lusómetro", url: URL_SITE },
  };

  return (
    <Pagina>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados).replace(/</g, "\\u003c") }} />
      <article className="indicador">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/temas/${f.tema}`} className="caminho-tema"><IconeTema tema={f.tema} tamanho={16} />{tema}</Link>
        </nav>

        <ProvedorDestaque>
          <header className="indicador-cabeca">
            <div className="indicador-titulo">
              <h1 className={f.nome.length > 70 ? "titulo-longo" : undefined} style={{ "--letras": maiorPalavra(f.nome) } as React.CSSProperties}>{f.nome}</h1>
              {f.explicacao && <p className="indicador-lead">{textoComNumeros(f.explicacao)}</p>}
              {f.como_ler && <ComoInterpretar texto={f.como_ler} agregado={f.como_ler_agregado ?? null} freq={p.freq} />}
            </div>
            <div className="indicador-lado">
              <Destaque
                slug={slug}
                serie={p}
                fonte={{ entidade: f.fonte.entidade, url: f.fonte.url ?? null, urlValor: f.fonte.url_valor ?? null }}
                publicado={f.datas.publicado_pela_fonte ?? null}
                notaData={dataValores.texto}
                onde={valoresDePortugal(f.nome, f.id) ? "Portugal" : null}
              />
              {f.id === "pt.banca.taxa-bce" && (() => { const d = decisaoBcePorEntrar(); return d ? <DecisaoBce d={d} /> : null; })()}
              <EstadoDados estado={f.estado} verificado={f.datas.ultima_verificacao ?? null} proxima={f.datas.proxima_publicacao_esperada ?? null} serie={p} />
            </div>
            <div className="indicador-pe">
              <p className="indicador-serie">{serieTexto}</p>
              <AcoesSerie chave={slug} serie={p} nome={f.nome} urlFonte={urlFonte} entidade={f.fonte.entidade} rss={`/rss/${slug}.xml`} />
            </div>
          </header>

          <NavLocal seccoes={seccoes} titulo={f.nome} />

          <section id="evolucao" className="seccao-indicador" aria-labelledby="t-evolucao">
            <TituloSeccao id="t-evolucao" ler={<>A altura da linha é o valor em cada data. Passe o rato ou toque para ler os valores e use a régua de baixo para escolher um período. As zonas claras assinalam acontecimentos que ajudam a explicar as variações. Na régua dos valores, o ponto maior é o valor mais recente, em comparação com os anteriores.</>}>Evolução</TituloSeccao>
            {filtros ? (
              <EvolucaoFiltros
                dados={filtros}
                nome={f.nome}
                vistas={m.vistas}
                eventos={EVENTOS}
                tituloGrupo={tituloDoGrupo(f.nome, m.vistas)}
                medida={MEDIDA_EUROPA[slug] ?? null}
                incorporar={`/incorporar/${slug}`}
              />
            ) : (
              <Explorador
                vistas={m.vistas}
                eventos={EVENTOS}
                tituloGrupo={tituloDoGrupo(f.nome, m.vistas)}
                medida={MEDIDA_EUROPA[slug] ?? null}
                incorporar={`/incorporar/${slug}`}
              />
            )}
          </section>
        </ProvedorDestaque>

        {porDentro && filtros && (
          <section id="por-dentro" className="seccao-indicador" aria-labelledby="t-por-dentro">
            <TituloSeccao id="t-por-dentro">
              Último valor por categoria
              <Info sobre="estas divisões"><Ler>Cada barra é uma categoria e o comprimento é o valor dela. O traço preto é o valor total: as barras que o ultrapassam estão acima da média.{eur?.referencia && eur.ambito === "UE" && <> O círculo é a média da União Europeia nessa categoria.</>}</Ler>O valor mais recente de cada categoria que a fonte publica. Escolha uma categoria para ver a sua evolução no gráfico principal.
              </Info>
            </TituloSeccao>
            <PorDentro dados={filtros} comUE={!!eur?.referencia && eur.vista === 0 && eur.ambito === "UE"} unidade={unidadeCurta(p.unidade)} casas={p.casas} taxa={!["", "nivel"].includes(p.tipo) || /^%|‰/.test(p.unidade)} />
          </section>
        )}

        {m.composicoes.map((c, i) => (
          <section key={c.titulo} id={i === 0 ? "reparticao" : undefined} className="seccao-indicador" aria-labelledby={`t-comp-${i}`}>
            <TituloSeccao id={`t-comp-${i}`}>
              {c.titulo}
              <Info sobre="esta repartição">
                <Ler>Cada linha é uma categoria e as três barras comparam Portugal com outros países. A soma das categorias é 100 %. O gráfico seguinte mostra a evolução da categoria escolhida.</Ler>
                Valores publicados pela fonte, em percentagem do total
                {c.outras.length ? `, para Portugal, ${c.outras.map((o) => (o.rotulo === "União Europeia" ? "a União Europeia" : o.rotulo)).join(" e ")}` : ""}.
              </Info>
            </TituloSeccao>
            <Composicao c={c} />
          </section>
        ))}

        {m.unidades && (
          <section id="uls" className="seccao-indicador" aria-labelledby="t-uls">
            {m.unidades.titulo === "Hospital" ? (
              <>
                <TituloSeccao id="t-uls">
                  Por hospital
                  <Info sobre="os valores por hospital">
                    <Ler>Escolha um hospital: cada barra, ou cada ponto da linha, é uma data e a altura é o valor. A escala por baixo compara o último valor com os restantes.</Ler>
                    São os valores de cada hospital publicados no Portal da Transparência do SNS. Na maior parte dos casos, há
                    valores desde {p.freq === "anual" ? "2024" : "janeiro de 2024"}, quando os hospitais passaram a fazer parte das
                    ULS: cada ULS aparece pelo nome da região que serve. O Hospital de Cascais e os IPO são apresentados em separado.
                  </Info>
                </TituloSeccao>
              </>
            ) : (
              <>
                <TituloSeccao id="t-uls">
                  Por Unidade Local de Saúde
                  <Info sobre="uma Unidade Local de Saúde"><Ler>Escolha uma ULS: cada barra, ou cada ponto da linha, é uma data e a altura é o valor. A escala por baixo compara o último valor com os restantes.</Ler>São os valores de cada ULS publicados no Portal da Transparência do SNS. Por ULS, há valores desde janeiro de 2024, quando as ULS passaram a cobrir todo o continente.</Info>
                </TituloSeccao>
              </>
            )}
            <PorULS grupo={m.unidades} nome={f.nome} unidade={f.unidade} />
          </section>
        )}

        {m.paises && (
          <section id="paises" className="seccao-indicador" aria-labelledby="t-paises">
            <TituloSeccao id="t-paises">
              Por país {/^Importações/.test(f.nome) ? "de origem" : "de destino"}
              <Info sobre="os valores por país">
                <Ler>Cada linha é um país e a altura é o valor em cada data. A escala por baixo compara o último valor com os dos outros anos.</Ler>
                {/serviços/.test(f.nome) ? "Os serviços" : "Os bens"} que Portugal {/^Importações/.test(f.nome) ? "compra a" : "vende a"} cada país.
                Escolha um país e acrescente outros para comparar. Os principais países têm valores por mês; os restantes, só por ano.
              </Info>
            </TituloSeccao>
            <PorPais
              grupo={m.paises}
              mensal={m.paisesMensal}
              unidade={m.paises.series[0].unidade}
              papel={/^Importações/.test(f.nome) ? "de origem" : "de destino"}
              nome={f.nome}
            />
          </section>
        )}

        {distritos && (
          <section id="distritos" className="seccao-indicador" aria-labelledby="t-distritos">
            <TituloSeccao id="t-distritos" ler={<>Quanto mais escuro o distrito, maior o valor. Ao lado, cada ponto é um distrito, do valor mais baixo, à esquerda, ao mais alto, à direita.</>}>Por distrito</TituloSeccao>
            <PorDistrito dados={distritos} nome={f.nome} />
          </section>
        )}

        {mapa && (
          <section id={idMapa} className="seccao-indicador" aria-labelledby={`t-${idMapa}`}>
            <TituloSeccao id={`t-${idMapa}`} ler={<>Quanto mais escuro o concelho, maior o valor. No gráfico ao lado, cada ponto é um concelho, do valor mais baixo, à esquerda, ao mais alto, à direita. O gráfico de baixo mostra o número de concelhos em cada intervalo de valores.</>}>{tituloMapa}</TituloSeccao>
            <MapaFiltros dados={mapa} nome={f.nome} />
          </section>
        )}

        {semanas && (
          <section id="ano-a-ano" className="seccao-indicador" aria-labelledby="t-ano-a-ano">
            <TituloSeccao id="t-ano-a-ano" ler={<>Cada linha é um ano e cada quadrado é uma semana, de janeiro a dezembro. Quanto mais escuro, mais óbitos nessa semana. No gráfico pequeno, a linha é o ano atual e a área vai do valor mais baixo ao mais alto dos anos anteriores.</>}>Óbitos por semana</TituloSeccao>
            <SemanasObitos pontos={semanas} />
          </section>
        )}

        {semAbrigo && (
          <section id="inqueritos" className="seccao-indicador" aria-labelledby="t-inqueritos">
            <TituloSeccao id="t-inqueritos" ler={<>Escolha «Regiões» ou «Concelhos» e o tipo de mapa. No mapa 3D, a altura de cada bloco é o número de pessoas em situação de sem-abrigo: nas regiões, as pessoas sem casa estão em baixo e as pessoas sem teto em cima; nos concelhos, a cor também muda com o número. No mapa plano, só a cor mostra o número. Carregue num lugar para ver só os valores dele. A linha dos anos serve para ver a evolução e para escolher o ano. As cores e as alturas têm a mesma escala em todos os anos, mas a dos concelhos é diferente da das regiões.</>}>Por região e por concelho</TituloSeccao>
            <SemAbrigo d={semAbrigo} concelhos={concelhosSemAbrigo()} formas={Object.fromEntries([["norte", "11"], ["centro", "16"], ["aml", "17"], ["alentejo", "18"], ["algarve", "15"]].map(([id, c]) => [id, FORMAS_NUTS2_2013.find((f) => f.codigo === c)!.d]))} />
          </section>
        )}

        {desemprego && (
          <section id="quem" className="seccao-indicador" aria-labelledby="t-quem">
            <TituloSeccao id="t-quem" ler={<>As cem figuras representam todos os inscritos e a cor distingue os grupos escolhidos nos botões. As barras são os motivos das inscrições do último mês. A linha é o número de inscritos desde 2013.</>}>Perfil dos inscritos</TituloSeccao>
            <QuemInscrito d={desemprego} />
          </section>
        )}

        {curva && (
          <section id="curva" className="seccao-indicador" aria-labelledby="t-curva">
            <TituloSeccao id="t-curva" ler={<>Cada ponto é um prazo, dos três meses aos trinta anos, e a altura é a taxa de juro paga pelos Estados nesse prazo. A linha cheia é a mais recente e as tracejadas são de há um mês e de há um ano: quando a linha cheia está acima, os juros aumentaram.</>}>Curva de rendimentos</TituloSeccao>
            <CurvaRendimentos dias={curva.dias} prazos={curva.prazos} />
          </section>
        )}

        {pir && (
          <section id="idades" className="seccao-indicador" aria-labelledby="t-idades">
            <TituloSeccao id="t-idades" ler={<>Cada barra é um grupo de idades, com os mais novos em baixo e os mais velhos em cima: homens à esquerda, mulheres à direita. Quanto mais comprida, mais pessoas. O contorno é a população de 1991, para comparar.</>}>Estrutura etária</TituloSeccao>
            <Piramide dados={pir} />
          </section>
        )}


        {eur && (
          <section id="europa" className="seccao-indicador" aria-labelledby="t-europa">
            <TituloSeccao id="t-europa" ler={<>Cada barra é um país, por ordem. A de cor mais forte é a de Portugal e a tracejada a média da União Europeia.</>}>{eur.ambito === "UE" ? "Na União Europeia" : "Na Zona Euro"}</TituloSeccao>
            <EuropaFaixa todos={europeus} filtros={filtros} />
            {dispersaoDesde && (
              <p className="ligacao-dispersao">
                <Link href="/europa#pib-e-desigualdade">PIB per capita e desigualdade nos países da UE</Link>: cada país
                segundo o PIB per capita e a parte do rendimento dos 10 % mais ricos, com a evolução desde{" "}
                {dispersaoDesde}.
              </p>
            )}
          </section>
        )}

        {revisoes.length > 0 && (
          <section id="revisoes" className="seccao-indicador" aria-labelledby="t-revisoes">
            <TituloSeccao id="t-revisoes">Revisões da fonte</TituloSeccao>
            <Revisoes revisoes={revisoes} unidade={p.unidade} casas={p.casas} freq={p.freq} />
          </section>
        )}

        <section id="ficha" className="seccao-indicador ficha" aria-labelledby="t-ficha">
          <TituloSeccao id="t-ficha">Ficha técnica</TituloSeccao>
          <dl className="ficha-lista">
            <div className="ficha-larga"><dt>Fonte</dt><dd>{f.fonte.url ? <a href={f.fonte.url}>{citacao}</a> : citacao}</dd></div>
            {onde && onde.escolhas.length > 0 && (
              <div className="ficha-larga">
                <dt>Localização na fonte</dt>
                <dd>
                  A ligação abre o quadro do INE com as opções predefinidas. Para ver estes valores, em «Alterar condições de
                  seleção» escolha{" "}
                  {onde.escolhas.map((e, k) => (
                    <span key={e.dimensao}>
                      {k > 0 && (k === onde.escolhas.length - 1 ? " e " : ", ")}«{e.dimensao}»: <strong>{e.categoria}</strong>
                    </span>
                  ))}
                  .
                </dd>
              </div>
            )}
            {licenca && (
              <div className="ficha-larga"><dt>Reutilização</dt><dd>{licenca.url ? <a href={licenca.url}>{licenca.texto}</a> : licenca.texto}</dd></div>
            )}
            {outrasFreq.length > 0 && (
              <div className="ficha-larga">
                <dt>Noutras frequências</dt>
                <dd>
                  {outrasFreq.map(({ freqs, metodo, base, propria }) => {
                    const nomes = freqs.map((x, k) => (k === 0 ? NOMES_FREQ[x] : NOMES_FREQ[x].toLowerCase()));
                    const quais = nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}` : nomes[0];
                    const fonte = base.fonte.citacao ?? base.fonte.entidade;
                    const ligacao = base.fonte.url ? <a href={base.fonte.url}>{fonte}</a> : fonte;
                    if (!metodo) return <p key={quais} className="ficha-outra">{quais}: série publicada pela fonte, {ligacao}.</p>;
                    const como = metodo === "fim"
                      ? `último valor ${NOMES_FREQ_PLURAL[base.freq].replace(/is$/, "l").replace(/^diários$/, "diário").replace(/^semanais$/, "semanal")} de cada período`
                      : `${metodo === "media" ? "média" : "soma"} dos valores ${NOMES_FREQ_PLURAL[base.freq]}`;
                    // O último valor de cada período não é um cálculo: é um valor publicado pela fonte.
                    return (
                      <p key={quais} className="ficha-outra">
                        {quais}: {como} {propria ? "da série acima" : <>de {ligacao}</>}{metodo === "fim" ? ", tal como publicado pela fonte." : ", calculada pelo Lusómetro."}
                      </p>
                    );
                  })}
                </dd>
              </div>
            )}
            <div><dt>Unidade</dt><dd>{f.unidade === "%" ? "Percentagem" : unidadeCurta(f.unidade).replace(/^./, (c) => c.toUpperCase())}</dd></div>
            <div><dt>Periodicidade</dt><dd>{NOMES_FREQ[p.freq]}{p.ajustada ? ", ajustada de sazonalidade" : ""}</dd></div>
            <div><dt>Série disponível</dt><dd>{periodoLongo(primeiro[0], p.freq)} a {periodoLongo(ult[0], p.freq)}</dd></div>
            <div><dt>Último valor</dt><dd>{periodoLongo(ult[0], p.freq)}{ult[2] ? " (provisório)" : ""}</dd></div>
            {dataValores.fonteDepois ? (
              <>
                <div><dt>Valores de Portugal atualizados</dt><dd>{dataCurta(f.datas.recolhido_em!)}</dd></div>
                <div><dt>Tabela atualizada pela fonte</dt><dd>{dataCurta(f.datas.publicado_pela_fonte!)}, sem valores novos de Portugal</dd></div>
              </>
            ) : (
              <div><dt>Publicado pela fonte</dt><dd>{f.datas.publicado_pela_fonte ? dataCurta(f.datas.publicado_pela_fonte) : "a fonte não indica"}</dd></div>
            )}
            <div><dt>Próxima publicação (indicativa)</dt><dd>{f.datas.proxima_publicacao_esperada ? `a partir de ${dataCurta(f.datas.proxima_publicacao_esperada)}` : "a fonte não indica"}</dd></div>
          </dl>
          <p className="ficha-nota">Critérios de recolha, validação e cálculo: <Link href="/fontes">Fontes e metodologia</Link>.</p>
        </section>

        {viz && (
          <nav className="paginacao" aria-label="Indicador anterior e seguinte">
            <Link href={`/indicadores/${viz.anterior.slug}`} className="paginacao-ligacao" rel="prev">
              <span className="paginacao-rotulo">Anterior</span>
              <span className="paginacao-titulo"><IconeTema tema={viz.anterior.ficheiro.tema} tamanho={20} />{viz.anterior.ficheiro.nome}</span>
            </Link>
            <Link href={`/indicadores/${viz.seguinte.slug}`} className="paginacao-ligacao seguinte" rel="next">
              <span className="paginacao-rotulo">Seguinte</span>
              <span className="paginacao-titulo"><IconeTema tema={viz.seguinte.ficheiro.tema} tamanho={20} />{viz.seguinte.ficheiro.nome}</span>
            </Link>
          </nav>
        )}

        {relacionados.length > 0 && (
          <section className="relacionados" aria-labelledby="relacionados">
            <TituloSeccao id="relacionados">Outros indicadores do tema {tema}</TituloSeccao>
            <ListaResumos itens={relacionados} morfar />
          </section>
        )}
      </article>
    </Pagina>
  );
}
