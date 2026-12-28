"use client";

/**
 * Um indicador do Eurostat sem página própria (/indicadores/eurostat?c=<código>): Portugal em
 * destaque, a evolução com os outros países da União Europeia para comparar, Portugal entre os 27
 * no período mais recente e a ficha técnica. A página abre com a cópia guardada no site e
 * confirma no Eurostat, com um só pedido, se já há valores mais recentes (ver lib/eurostat.ts).
 * As escolhas ficam no endereço (?c=…&sex=F), para se poder partilhar a vista.
 */
import Link from "@/components/Ligacao";
import { useEffect, useMemo, useState } from "react";

import { guardarEndereco } from "@/lib/endereco";
import type { IndicadorEuropeu, MapaDados } from "@/lib/dados";
import {
  atualizarEU, carregarCatalogoEU, categoriasVisiveis, doGrupo, eAgregado, escolhasPorOmissao, indicadoresNasListas, lerCopiaEU,
  medidaDe, nomeGeo, nomeNaLista, pontosDe, serieEU, urlIndicadorEU, urlNoEurostat,
  type CatalogoEU, type EscolhasEU, type TabelaEU,
} from "@/lib/eurostat";
import { chaveDe } from "@/lib/chaves";
import { csv, descarregar } from "@/lib/csv";
import { EVENTOS } from "@/lib/eventos";
import { dataCurta, dePeriodoA, NOMES_FREQ, periodoLongo } from "@/lib/periodos";
import { unidadeCurta } from "@/lib/formato";
import { NOME_TEMA } from "@/lib/temas";
import { maiorPalavra } from "@/lib/texto";
import type { FiltrosIndicador } from "@/lib/filtrosTipos";
import type { GrupoCliente, VistaCliente } from "@/lib/tipos";

import { AcoesIndicador } from "../AcoesIndicador";
import { Destaque, ProvedorDestaque } from "../Destaque";
import { EstadoDados } from "../EstadoDados";
import { EuropaFaixa } from "../EuropaFaixa";
import { Explorador } from "../Explorador";
import { Info, Ler } from "../Info";
import { IconeTema } from "../IconeTema";
import { ListaPendente } from "../ListaPendente";
import { NavLocal } from "../NavLocal";
import { EVENTO_FILTRO, EvolucaoFiltros } from "../porDentro/EvolucaoFiltros";
import { PorDentro } from "../porDentro/PorDentro";
import { PorTerritorio } from "../PorTerritorio";
import { ListaResumosEurostat } from "./ResumosEurostat";
import { TituloSeccao } from "@/components/TituloSeccao";

/** Categorias de uma dimensão ligadas ao comparar; as outras ficam na lista. */
const AO_LADO = 5;
/** Países com valor no mesmo período para mostrar Portugal entre os 27. */
const MINIMO_PAISES = 20;

function lerEndereco(): { codigo: string | null; escolhas: EscolhasEU } {
  const p = new URLSearchParams(window.location.search);
  const c = (p.get("c") ?? "").trim();
  const escolhas: EscolhasEU = {};
  for (const [k, v] of p) if (k !== "c" && /^[a-z0-9_]+$/.test(k)) escolhas[k] = v;
  return { codigo: /^[a-z0-9_.]+$/i.test(c) ? c : null, escolhas };
}


export function IndicadorEurostat() {
  const [codigo, setCodigo] = useState<string | null | undefined>(undefined);
  const [pedidas, setPedidas] = useState<EscolhasEU>({});
  const [cat, setCat] = useState<CatalogoEU | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [tabela, setTabela] = useState<TabelaEU | null | undefined>(undefined);
  const [escolhas, setEscolhas] = useState<EscolhasEU>({});

  useEffect(() => {
    const e = lerEndereco();
    setCodigo(e.codigo);
    setPedidas(e.escolhas);
  }, []);
  useEffect(() => { carregarCatalogoEU().then(setCat, () => setFalhou(true)); }, []);
  // Valores por região do mesmo indicador no INE (ficheiro estático do site), quando os há
  const doINE = codigo ? cat?.territorio?.[codigo] : undefined;
  const [mapaINE, setMapaINE] = useState<MapaDados | null>(null);
  useEffect(() => {
    if (!doINE) return;
    let vivo = true;
    fetch(`/dados/mapa/ine.${doINE.c}`)
      .then((r) => (r.ok ? (r.json() as Promise<MapaDados>) : null))
      .then((m) => { if (vivo && m && Array.isArray(m.periodos)) setMapaINE({ ...m, nome: doINE.nome }); }, () => {});
    return () => { vivo = false; };
  }, [doINE]);
  const ind = cat && codigo ? cat.indicadores[codigo] ?? null : null;
  // Uma dimensão com as categorias todas no mesmo gráfico
  const [lado, setLado] = useState<string | null>(null);
  // Os filtros da base de dados completa, quando a tabela deste indicador só tem o total
  const comFiltros = !!codigo && !!cat?.comFiltros?.includes(codigo);
  const [filtros, setFiltros] = useState<FiltrosIndicador | null>(null);
  useEffect(() => {
    if (!comFiltros) return;
    let vivo = true;
    fetch(`/dados/filtros/eu-${codigo}.json`).then((r) => (r.ok ? (r.json() as Promise<FiltrosIndicador>) : null)).then((f) => { if (vivo) setFiltros(f); }, () => {});
    return () => { vivo = false; };
  }, [comFiltros, codigo]);

  // A cópia guardada primeiro; depois, o Eurostat (só os períodos desde o último da cópia)
  useEffect(() => {
    if (!cat || !codigo || !ind) return;
    const ac = new AbortController();
    lerCopiaEU(codigo, cat).then((t) => {
      if (ac.signal.aborted) return;
      setTabela(t);
      if (!t) return;
      const omissao = escolhasPorOmissao(t, ind);
      const e: EscolhasEU = { ...omissao };
      for (const d of t.dims) if (pedidas[d.id] && categoriasVisiveis(d, ind).some((c) => c.cod === pedidas[d.id])) e[d.id] = pedidas[d.id];
      setEscolhas(e);
      atualizarEU(ind, t, cat, ac.signal).then((novo) => { if (!ac.signal.aborted && novo !== t) setTabela(novo); });
    });
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, codigo, ind]);

  // Escolhas no endereço (só as que não são as de omissão)
  useEffect(() => {
    if (!tabela || !ind || !codigo) return;
    const omissao = escolhasPorOmissao(tabela, ind);
    const p = new URLSearchParams({ c: codigo });
    for (const d of tabela.dims) if (escolhas[d.id] && escolhas[d.id] !== omissao[d.id]) p.set(d.id, escolhas[d.id]);
    guardarEndereco(`?${p.toString()}`);
  }, [tabela, ind, codigo, escolhas]);

  const titulo = ind?.nome ?? "Indicador";
  useEffect(() => { if (ind) document.title = `${ind.nome} | Lusómetro`; }, [ind]);

  const vistas = useMemo<VistaCliente[] | null>(() => {
    if (!tabela || !ind || !codigo || !Object.keys(escolhas).length && tabela.dims.length) return null;
    const serie = serieEU(tabela, escolhas, "PT", codigo, ind, ind.nome, "Portugal");
    if (!serie.pontos.length) return null;
    // As médias europeias primeiro (botões fixos), depois Espanha e os outros países (lista)
    const ordem = [...tabela.paises.filter(eAgregado), ...tabela.paises.filter((g) => !eAgregado(g) && g !== "PT")];
    const media = ordem.find((g) => g === "EU27_2020") ?? ordem.find(eAgregado);
    const series = ordem
      .filter((g) => !eAgregado(g) || g === media)
      .map((g) => serieEU(tabela, escolhas, g, codigo, ind, `${ind.nome} (${nomeGeo(g)})`, nomeGeo(g)))
      .filter((s) => s.pontos.length);
    // As outras categorias da dimensão que se está a comparar (com a mesma unidade), antes dos países
    const d = tabela.dims.find((x) => x.id === lado);
    const irmas = d ? categoriasVisiveis(d, ind).filter((c) => c.cod !== escolhas[d.id]).flatMap((c) => {
      const s = serieEU(tabela, { ...escolhas, [d.id]: c.cod }, "PT", codigo, ind, `${ind.nome} (${c.nome})`, c.nome);
      return s.pontos.length && s.unidade === serie.unidade ? [{ ...s, id: `${s.id}.${d.id}-${c.cod.toLowerCase()}`, rotuloCategoria: c.nome }] : [];
    }) : [];
    if (d && irmas.length) serie.rotulo = d.categorias.find((c) => c.cod === escolhas[d.id])?.nome ?? serie.rotulo;
    const grupos: GrupoCliente[] = [...(irmas.length ? [{ titulo: d!.nome, series: irmas }] : []), ...(series.length ? [{ titulo: "Europa", series }] : [])];
    return [{ rotulo: "Valores", serie, grupos }];
  }, [tabela, ind, codigo, escolhas, lado]);
  const pt = vistas?.[0].serie ?? null;

  // O último valor de cada categoria da tabela, para a secção «Último valor por categoria» (com a unidade do indicador)
  const locais = useMemo<FiltrosIndicador | null>(() => {
    if (!tabela || !ind || !pt || filtros) return null;
    const periodo = [...pt.pontos].reverse().find((p) => p[1] !== null)?.[0];
    if (!periodo) return null;
    const dims = tabela.dims.filter((d) => d.id !== "unit" && categoriasVisiveis(d, ind).length > 1).flatMap((d) => {
      const cats = categoriasVisiveis(d, ind).filter((c) => medidaDe(tabela, { ...escolhas, [d.id]: c.cod }, ind).unidade === pt.unidade);
      const ordenadas = [...cats.filter((c) => c.cod === escolhas[d.id]), ...cats.filter((c) => c.cod !== escolhas[d.id])];
      const valores = ordenadas.map((c) => pontosDe(tabela, { ...escolhas, [d.id]: c.cod }, "PT").pontos.find((p) => p[0] === periodo)?.[1] ?? null);
      return ordenadas.length > 1 ? [{ id: d.id, nome: d.nome, categorias: ordenadas.map((c) => ({ cod: c.cod, nome: c.nome })), ultimo: { periodo: periodoLongo(periodo, tabela.freq), valores } }] : [];
    });
    return dims.length ? { origem: { tipo: "eurostat", dataset: tabela.fonte, fixos: {}, escala: 1 }, filtros: dims } : null;
  }, [tabela, ind, pt, escolhas, filtros]);
  const temLocais = !!locais;
  useEffect(() => {
    if (!temLocais) return;
    const ouvir = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; cod: string | null }>).detail;
      if (d.cod === null) setLado(d.id); else { setLado(null); setEscolhas((x) => ({ ...x, [d.id]: d.cod! })); }
      document.getElementById("evolucao")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    };
    window.addEventListener(EVENTO_FILTRO, ouvir);
    return () => window.removeEventListener(EVENTO_FILTRO, ouvir);
  }, [temLocais]);

  // Portugal entre os 27: o período mais recente em que pelo menos 20 países têm valor
  const europa = useMemo<IndicadorEuropeu | null>(() => {
    if (!tabela || !ind || !codigo || !pt) return null;
    const { unidade, casas } = medidaDe(tabela, escolhas, ind);
    const porPais = new Map(tabela.paises.map((g) => [g, new Map(pontosDe(tabela, escolhas, g).pontos.map((p) => [p[0], p[1]]))]));
    const media = tabela.paises.find((g) => g === "EU27_2020");
    for (const periodo of [...tabela.periodos].reverse()) {
      const paises = tabela.paises
        .filter((g) => !eAgregado(g) && typeof porPais.get(g)?.get(periodo) === "number")
        .map((g) => ({ codigo: g, nome: nomeGeo(g), valor: porPais.get(g)!.get(periodo) as number }));
      if (paises.length < MINIMO_PAISES || !paises.some((p) => p.codigo === "PT")) continue;
      const daUE = media ? porPais.get(media)?.get(periodo) : null;
      // Nas contagens (pessoas, toneladas) o valor da União é a soma dos países e não uma média: não serve de comparação
      const vUE = typeof daUE === "number" && daUE <= Math.max(...paises.map((p) => p.valor)) ? daUE : null;
      return {
        slug: codigo, nome: ind.nome, tema: ind.tema, unidade, casas, freq: tabela.freq, polaridade: ind.polaridade ?? "neutra",
        periodo, paises: typeof vUE === "number" ? [...paises, { codigo: "EU27_2020", nome: "União Europeia", valor: vUE }] : paises,
        semValor: tabela.paises.filter((g) => !eAgregado(g) && !paises.some((p) => p.codigo === g)),
        ptHarmonizado: true, ambito: "UE",
        referencia: typeof vUE === "number" ? { codigo: "EU27_2020", nome: "União Europeia", valor: vUE } : null,
        fonte: "Eurostat", vista: 0, medida: null,
      };
    }
    return null;
  }, [tabela, ind, codigo, escolhas, pt]);

  // Outros indicadores do mesmo assunto (um por grupo; sem o grupo desta página)
  const relacionados = useMemo(() => {
    if (!cat || !ind) return [];
    return indicadoresNasListas(cat)
      .filter(([c, i]) => c !== codigo && i.tema === ind.tema && i.assunto === ind.assunto && (!ind.grupo || i.grupo !== ind.grupo))
      .map(([c, i]) => ({ c, t: nomeNaLista(cat, i) }));
  }, [cat, ind, codigo]);

  // --- Página ---

  if (codigo === undefined || (!cat && !falhou)) return <p className="bd-estado bd-abrir" role="status">A carregar o indicador…</p>;
  if (falhou) {
    return (
      <div className="bd-aviso" role="alert">
        <p>Não foi possível abrir a lista de indicadores. Verifique a ligação à Internet e atualize a página.</p>
      </div>
    );
  }
  if (!codigo || !ind) {
    return (
      <div className="bd-aviso" role="alert">
        <p>{codigo ? `Não há nenhum indicador com o código ${codigo}.` : "Falta o código do indicador no endereço."}</p>
        <p><Link href="/indicadores">Procurar um indicador</Link></p>
      </div>
    );
  }

  const fonte = tabela?.fonte ?? (ind.tabela ?? ind.dataset ?? "").toLowerCase();
  const membros = doGrupo(cat!, ind.grupo);
  const grupo = ind.grupo ? cat!.grupos[ind.grupo] : null;
  const dimsComEscolha = (tabela?.dims ?? []).filter((d) => categoriasVisiveis(d, ind).length > 1);
  // Só se comparam categorias medidas da mesma maneira (não euros com percentagens)
  const comparaveis = new Set(tabela && pt ? dimsComEscolha.filter((d) => d.id !== "unit" && categoriasVisiveis(d, ind).filter((c) =>
    medidaDe(tabela, { ...escolhas, [d.id]: c.cod }, ind).unidade === pt.unidade).length > 1).map((d) => d.id) : []);
  const dimsTexto = dimsComEscolha.length ? dimsComEscolha.map((d) => d.nome.charAt(0).toLowerCase() + d.nome.slice(1)).join(", ").replace(/, ([^,]*)$/, " e $1") : null;
  const primeiro = pt?.pontos.find((p) => p[1] !== null) ?? null;
  const ultimo = pt ? [...pt.pontos].reverse().find((p) => p[1] !== null) ?? null : null;
  const unidadeMostrada = tabela ? medidaDe(tabela, escolhas, ind).unidade : "";
  const divisoes = filtros ?? locais;
  const porDentro = !!pt && !!divisoes?.filtros.some((f) => (f.ultimo?.valores.filter((v) => v !== null).length ?? 0) > 1 && f.ultimo!.valores[0] !== null);
  const seccoes = [
    { id: "evolucao", rotulo: "Evolução" },
    ...(porDentro ? [{ id: "por-dentro", rotulo: "Por categoria" }] : []),
    ...(mapaINE ? [{ id: "territorio", rotulo: mapaINE.nivel === "concelho" ? "Por concelho" : "Por região" }] : []),
    ...(europa ? [{ id: "europa", rotulo: "Na União Europeia" }] : []),
    { id: "ficha", rotulo: "Ficha técnica" },
  ];

  const descarregarTabela = () => {
    if (!tabela) return;
    const paises = ["PT", ...tabela.paises.filter((g) => g !== "PT")];
    const porPais = paises.map((g) => new Map(pontosDe(tabela, escolhas, g).pontos.map((p) => [p[0], p[1]])));
    const escolhaTexto = dimsComEscolha.map((d) => d.categorias.find((c) => c.cod === escolhas[d.id])?.nome ?? "").filter(Boolean).join(", ");
    const corpo = [...tabela.periodos].reverse().map((p) => [p, ...porPais.map((m) => (typeof m.get(p) === "number" ? String(m.get(p)).replace(".", ",") : ""))]);
    descarregar(`eurostat-${codigo}.csv`, csv([
      [`${ind.nome}${escolhaTexto ? ` (${escolhaTexto})` : ""}${unidadeMostrada ? `, ${unidadeMostrada}` : ""}`],
      [`Fonte: Eurostat, ${fonte}: ${urlNoEurostat(fonte)}`],
      [],
      ["Período", ...paises.map(nomeGeo)],
      ...corpo,
    ]));
  };

  return (
    <article className="indicador bd-indicador">
      <nav aria-label="Localização" className="caminho">
        <Link href="/">Portugal</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/temas/${ind.tema}`} className="caminho-tema"><IconeTema tema={ind.tema} tamanho={16} />{NOME_TEMA[ind.tema]}</Link>
      </nav>

      <ProvedorDestaque>
        <header className="indicador-cabeca">
          <div className="indicador-titulo">
            <h1 className={titulo.length > 70 ? "titulo-longo" : undefined} style={{ "--letras": maiorPalavra(titulo) } as React.CSSProperties}>{titulo}</h1>
            {ind.explicacao && <p className="indicador-lead">{ind.explicacao}</p>}
            {grupo && membros.length > 1 && (
              <div className="bd-versao">
                <ListaPendente
                  rotulo={grupo.escolha}
                  valor={codigo}
                  onMudar={(c) => { if (c !== codigo) window.location.assign(urlIndicadorEU(c)); }}
                  opcoes={membros.map(([c, i]) => ({ valor: c, rotulo: i.rotulo_grupo ?? i.nome }))}
                />
                <span className="bd-versao-n">{grupo.nome}</span>
              </div>
            )}
          </div>
          <div className="indicador-lado">
            {pt ? (
              <>
              <Destaque
                slug={`eu-${codigo}`}
                serie={pt}
                fonte={{ entidade: "Eurostat", url: urlNoEurostat(fonte), urlValor: urlNoEurostat(fonte) }}
                publicado={tabela?.atualizado || null}
                notaData={tabela?.atualizado ? `tabela atualizada pelo Eurostat a ${dataCurta(tabela.atualizado)}` : null}
              />
              {tabela?.aoVivo && <EstadoDados estado="ok" verificado={new Date().toISOString()} proxima={null} />}
              </>
            ) : tabela === null ? (
              <p className="bd-estado">Os valores deste indicador não estão disponíveis neste momento.</p>
            ) : tabela ? (
              <p className="bd-estado">O Eurostat não tem valores de Portugal para esta escolha.</p>
            ) : (
              <div className="bd-carregar" role="status"><span className="bd-carregar-barra" style={{ "--p": 0.15 } as React.CSSProperties} />A carregar os valores…</div>
            )}
          </div>
          <div className="indicador-pe">
            {tabela && pt && primeiro && ultimo ? (
              <p className="indicador-serie">
                Série {NOMES_FREQ[tabela.freq].toLowerCase()}, {dePeriodoA(primeiro[0], ultimo[0], tabela.freq)}
                {dimsTexto ? `, por ${dimsTexto},` : ""} para Portugal e os outros países da União Europeia.
              </p>
            ) : tabela === undefined ? (
              <p className="indicador-serie bd-estado" role="status">A carregar…</p>
            ) : null}
            <AcoesIndicador chave={chaveDe("eurostat", codigo)} urlFonte={urlNoEurostat(fonte)} entidade="Eurostat" descarregar={tabela ? descarregarTabela : null} />
          </div>
        </header>

        {tabela && <NavLocal seccoes={seccoes} titulo={titulo} />}

        {tabela && (
          <section id="evolucao" className="seccao-indicador" aria-labelledby="t-evolucao">
            <TituloSeccao id="t-evolucao" ler={<>A altura da linha é o valor em cada data. Passe o rato ou toque para ler os valores e use a régua de baixo para escolher um período. As zonas claras assinalam acontecimentos que ajudam a explicar as variações. Na régua dos valores, o ponto maior é o valor mais recente, em comparação com os anteriores.</>}>Evolução</TituloSeccao>
            {dimsComEscolha.length > 0 && !filtros && (
              <div className="efi-barra" role="group" aria-label="Escolher o que mostrar">
                <p className="efi-titulo">
                  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M2.5 5h15M5.5 10h9M8.5 15h3" /></svg>
                  Filtros
                </p>
                <div className="efi-lista">
                  {dimsComEscolha.map((d) => (
                    <div key={d.id} className="efi-filtro" data-mudado={lado === d.id || undefined}>
                      <ListaPendente
                        rotulo={d.nome}
                        procurar={categoriasVisiveis(d, ind).length > 12}
                        valor={escolhas[d.id] ?? ""}
                        onMudar={(v) => setEscolhas((e) => ({ ...e, [d.id]: v }))}
                        opcoes={categoriasVisiveis(d, ind).map((c) => ({ valor: c.cod, rotulo: c.nome }))}
                      />
                      {comparaveis.has(d.id) && (
                        <button type="button" className="efi-lado" aria-pressed={lado === d.id} onClick={() => setLado((l) => (l === d.id ? null : d.id))} aria-label={`Comparar todas as categorias: ${d.nome.toLowerCase()}`}>
                          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M2.5 14.5 7 9l4 3 6.5-7M2.5 17.5 8 14l4 1 5.5-4" /></svg>
                          Comparar
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {vistas && filtros ? (
              <EvolucaoFiltros dados={filtros} nome={ind.nome} vistas={vistas} eventos={EVENTOS} endereco={false} tituloGrupo={ind.nome} />
            ) : vistas ? (
              <Explorador
                key={`${codigo}-${lado}-${JSON.stringify(escolhas)}-${tabela.periodos[tabela.periodos.length - 1]}`}
                ligadasIniciais={lado ? vistas[0].grupos[0]?.series.slice(0, AO_LADO).map((s) => s.id) : undefined}
                vistas={vistas}
                eventos={EVENTOS}
                endereco={false}
                tituloGrupo={ind.nome}
              />
            ) : (
              <p className="bd-estado">O Eurostat não tem valores de Portugal para esta escolha. Experimente outra.</p>
            )}
          </section>
        )}
      </ProvedorDestaque>

      {porDentro && pt && divisoes && (
        <section id="por-dentro" className="seccao-indicador" aria-labelledby="t-por-dentro">
          <TituloSeccao id="t-por-dentro">
            Último valor por categoria
            <Info sobre="estas divisões"><Ler>Cada barra é uma categoria e o comprimento é o valor dela. O traço preto é o valor total ou médio: as barras que o ultrapassam estão acima desse valor.</Ler>O valor mais recente de cada categoria que o Eurostat publica. Escolha uma categoria para ver a sua evolução no gráfico principal.</Info>
          </TituloSeccao>
          <PorDentro key={JSON.stringify(escolhas)} dados={divisoes} unidade={unidadeCurta(pt.unidade)} casas={pt.casas} taxa={pt.tipo !== "nivel" || /^%|‰/.test(pt.unidade)} />
        </section>
      )}

      {mapaINE && (
        <section id="territorio" className="seccao-indicador" aria-labelledby="t-territorio">
          <TituloSeccao id="t-territorio" ler="Quanto mais escuro o território, maior o valor. No gráfico ao lado, cada ponto é um território, do valor mais baixo, à esquerda, ao mais alto, à direita. O gráfico de baixo mostra o número de territórios em cada intervalo de valores.">{mapaINE.nivel === "concelho" ? "Por concelho" : "Por região"}</TituloSeccao>
          <PorTerritorio dados={mapaINE} nome={mapaINE.nome ?? ""} />
        </section>
      )}

      {europa && (
        <section id="europa" className="seccao-indicador" aria-labelledby="t-europa">
          <TituloSeccao id="t-europa" ler={<>Cada barra é um país, por ordem do valor. A de cor mais forte é Portugal e a tracejada é a média da União Europeia.</>}>Na União Europeia</TituloSeccao>
          <EuropaFaixa key={`${JSON.stringify(escolhas)}-${europa.periodo}`} todos={[europa]} soNestaPagina />
        </section>
      )}

      {tabela && (
        <section id="ficha" className="seccao-indicador ficha" aria-labelledby="t-ficha">
          <TituloSeccao id="t-ficha">Ficha técnica</TituloSeccao>
          <dl className="ficha-lista">
            <div className="ficha-larga">
              <dt>Fonte</dt>
              <dd><a href={urlNoEurostat(fonte)} rel="noopener">Eurostat, {tabela.titulo}</a> ({ind.tabela ? "tabela" : "base de dados"} {fonte}).</dd>
            </div>
            {unidadeMostrada && <div><dt>Unidade</dt><dd>{unidadeMostrada.charAt(0).toUpperCase() + unidadeMostrada.slice(1)}</dd></div>}
            <div><dt>Periodicidade</dt><dd>{NOMES_FREQ[tabela.freq]}</dd></div>
            {primeiro && ultimo && <div><dt>Série de Portugal</dt><dd>{periodoLongo(primeiro[0], tabela.freq)} a {periodoLongo(ultimo[0], tabela.freq)}</dd></div>}
            <div><dt>Atualizado pelo Eurostat</dt><dd>{tabela.atualizado ? dataCurta(tabela.atualizado) : "o Eurostat não indica"}</dd></div>
            <div><dt>Código</dt><dd>{fonte}</dd></div>
          </dl>
          <p className="ficha-nota">Critérios de recolha e apresentação: <Link href="/fontes">Fontes e metodologia</Link>.</p>
        </section>
      )}

      {relacionados.length > 0 && (
        <section className="relacionados" aria-labelledby="relacionados">
          <TituloSeccao id="relacionados">Outros indicadores: {ind.assunto.charAt(0).toLowerCase() + ind.assunto.slice(1)}</TituloSeccao>
          <ListaResumosEurostat key={codigo} itens={relacionados} />
        </section>
      )}
    </article>
  );
}
