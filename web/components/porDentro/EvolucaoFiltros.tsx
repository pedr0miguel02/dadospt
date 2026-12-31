"use client";

/**
 * O gráfico da evolução com os filtros que a fonte publica: sexo, idade, escolaridade, setor, região… Abre com os valores
 * da página (o total); ao escolher outra categoria, ou ao pedir todas as de um filtro lado a lado, lê as séries no Eurostat
 * ou no INE. As escolhas ficam no endereço (?f-sex=F&lado=age), para se poder partilhar a vista.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Explorador } from "@/components/Explorador";
import { Info } from "@/components/Info";
import { ListaPendente, type OpcaoLista } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { nomeGeo } from "@/lib/eurostat";
import { porEscalao, type FiltroFonte, type FiltrosIndicador } from "@/lib/filtrosTipos";
import { fatorINE, lerBportugal, lerEurostat, lerINE, metadadosINE, PAISES, type Escolhas, type Lida } from "@/lib/filtrosLer";
import type { Dimensao } from "@/lib/ine";
import type { GrupoCliente, SerieCliente, VistaCliente } from "@/lib/tipos";

import "./porDentro.css";

/** Categorias com ordem própria (idades, escolaridade, escalões); as outras comparam-se a partir das que têm o valor mais alto. */
const COM_ORDEM = /^idade|etário|escolaridade|escalão|dimensão|nível|consumo|tempo|frequência|ciclo|duração/i;
const AO_LADO = 5; // linhas ligadas ao comparar; as outras ficam nos botões ou na lista
const MAX_LADO = 40;

export const EVENTO_FILTRO = "lusometro:filtro";
/** As escolhas mudaram: a comparação entre países (EuropaFiltros) passa a mostrar a mesma categoria. */
export const EVENTO_ESCOLHAS = "lusometro:escolhas";

export function baseDe(d: FiltrosIndicador, f: FiltroFonte): string {
  return d.origem.tipo === "ine" ? d.origem.base[f.id] ?? f.categorias[0].cod : f.categorias[0].cod;
}

const NIVEL_NUTS: [RegExp, string][] = [
  [/^PT$/, "País"], [/^[123]$/, "Continente e regiões autónomas"], [/^[123][0-9A-D]$/, "Regiões (NUTS II)"], [/^[123][0-9A-D][0-9A-Z]$/, "Sub-regiões (NUTS III)"],
  [/^[123][0-9A-Z]{2}\d{4}$/, "Municípios"], [/^\d{4}$/, "Municípios"],
];
const nivelDe = (c: string) => NIVEL_NUTS.find(([re]) => re.test(c))?.[1] ?? "Outros";

type Props = React.ComponentProps<typeof Explorador> & { dados: FiltrosIndicador; nome: string };

export function EvolucaoFiltros({ dados, nome, ...explorador }: Props) {
  const pagina = explorador.vistas[0].serie;
  const ine = dados.origem.tipo === "ine" ? dados.origem : null;
  const omissao = useMemo<Escolhas>(
    () => ({ ...Object.fromEntries(dados.filtros.map((f) => [f.id, baseDe(dados, f)])), ...(ine?.territorio ? { "2": ine.base["2"] ?? "PT" } : {}) }),
    [dados, ine],
  );
  const [escolhas, setEscolhas] = useState<Escolhas>(omissao);
  const [lado, setLado] = useState<string | null>(null);
  const [territorio, setTerritorio] = useState<Dimensao | null>(null);
  const [lido, setLido] = useState<{ chave: string; vista: VistaCliente; ligadas: string[] } | null>(null);
  const [estado, setEstado] = useState<"" | "a ler" | "erro" | "sem valores">("");
  const [tentativa, setTentativa] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);

  const mudado = lado !== null || Object.keys(omissao).some((k) => escolhas[k] !== omissao[k]);
  const chave = JSON.stringify([escolhas, lado]);

  // Escolhas vindas do endereço ou da secção «O último valor por dentro»
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const novas: Escolhas = {};
    for (const f of dados.filtros) { const v = p.get(`f-${f.id}`); if (v && f.categorias.some((c) => c.cod === v)) novas[f.id] = v; }
    const t = p.get("f-2");
    if (ine?.territorio && t && /^[0-9A-Z]{1,7}$/.test(t)) novas["2"] = t;
    if (Object.keys(novas).length) setEscolhas((e) => ({ ...e, ...novas }));
    const l = p.get("lado");
    if (l && dados.filtros.some((f) => f.id === l)) setLado(l);
    const ouvir = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; cod: string | null }>).detail;
      if (d.cod === null) { setLado(d.id); setEscolhas(omissao); } else { setLado(null); setEscolhas({ ...omissao, [d.id]: d.cod }); }
      document.getElementById("evolucao")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    };
    window.addEventListener(EVENTO_FILTRO, ouvir);
    return () => window.removeEventListener(EVENTO_FILTRO, ouvir);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A lista de regiões e concelhos é grande: lê-se no INE quando o gráfico fica à vista
  useEffect(() => {
    if (!ine?.territorio || !raiz.current) return;
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      metadadosINE(ine.varcd).then((m) => setTerritorio(m.dims.find((d) => d.num === 2) ?? null), () => {});
    }, { rootMargin: "300px" });
    obs.observe(raiz.current);
    return () => obs.disconnect();
  }, [ine]);

  useEffect(() => { window.dispatchEvent(new CustomEvent<Escolhas>(EVENTO_ESCOLHAS, { detail: escolhas })); }, [escolhas]);

  const nomeDe = useCallback((id: string, cod: string) => {
    if (id === "2" && ine) return territorio?.categorias.find((c) => c.cod === cod)?.nome ?? (cod === "PT" ? "Portugal" : cod);
    return dados.filtros.find((f) => f.id === id)?.categorias.find((c) => c.cod === cod)?.nome ?? cod;
  }, [dados, ine, territorio]);

  useEffect(() => {
    if (!mudado) { setEstado(""); setLido(null); return; }
    let vivo = true;
    setEstado("a ler");
    const rotulo = Object.keys(omissao).filter((k) => escolhas[k] !== omissao[k]).map((k) => nomeDe(k, escolhas[k])).join(", ");
    const doFiltro = dados.filtros.find((f) => f.id === lado) ?? null;
    const ultimoDe = (cod: string) => { const v = /^total$/i.test(doFiltro?.categorias.find((c) => c.cod === cod)?.nome ?? "") ? null : doFiltro?.ultimo?.valores[doFiltro.categorias.findIndex((c) => c.cod === cod)]; return typeof v === "number" ? v : -Infinity; };
    const irmas = doFiltro ? doFiltro.categorias.filter((c) => c.cod !== escolhas[doFiltro.id]) : [];
    if (doFiltro?.ultimo && irmas.length > AO_LADO && !COM_ORDEM.test(doFiltro.nome) && !irmas.some((c) => c.grupo && c.grupo !== "Países")) irmas.sort((a, b) => ultimoDe(b.cod) - ultimoDe(a.cod));
    const outras = irmas.slice(0, MAX_LADO);
    const molde = { frequencias: {}, comoLer: null, alvo: null, fonte: { ...pagina.fonte, urlValor: null } };
    const prefixo = `filtro.${pagina.id}`;

    const ler = async (): Promise<{ vista: VistaCliente; ligadas: string[] } | null> => {
      if (dados.origem.tipo === "eurostat") {
        const o = dados.origem;
        const serie = (l: Lida, id: string, r: string): SerieCliente => ({ ...pagina, ...molde, id: `${prefixo}.${id}`, rotulo: r, rotuloCategoria: r, pontos: l.pontos, estimados: l.estimados, quebras: l.quebras });
        const comEuropa = explorador.vistas[0].grupos.some((g) => /europa/i.test(g.titulo));
        const [geral, porCategoria] = await Promise.all([
          lerEurostat(o, dados.filtros, escolhas, "geo", ["PT", "EU27_2020", ...(comEuropa ? PAISES : [])]),
          doFiltro ? lerEurostat(o, dados.filtros, escolhas, doFiltro.id, outras.map((c) => c.cod)) : null,
        ]);
        const pt = geral.get("PT");
        const grupos: GrupoCliente[] = [];
        if (doFiltro && porCategoria) grupos.push({ titulo: doFiltro.nome, series: outras.flatMap((c) => { const l = porCategoria.get(c.cod); return l ? [serie(l, `${doFiltro.id}-${c.cod.toLowerCase()}`, c.nome)] : []; }) });
        if (comEuropa && pt) grupos.push({ titulo: "Europa", series: ["EU27_2020", ...PAISES].flatMap((g) => { const l = geral.get(g); return l ? [serie(l, g.toLowerCase(), nomeGeo(g))] : []; }) });
        const principal = pt ? serie(pt, "pt", rotulo || (doFiltro ? nomeDe(doFiltro.id, escolhas[doFiltro.id]) : "Portugal")) : null;
        if (!principal) return null;
        return { vista: { rotulo: "Valores", serie: principal, grupos: grupos.filter((g) => g.series.length) }, ligadas: doFiltro ? grupos[0]?.series.slice(0, AO_LADO).map((s) => s.id) ?? [] : [] };
      }
      if (dados.origem.tipo === "bportugal") {
        const o = dados.origem;
        const f = doFiltro ?? dados.filtros.find((x) => escolhas[x.id] !== omissao[x.id]) ?? dados.filtros[0];
        const lidas = await lerBportugal(o, pagina, f.categorias.map((c) => `${f.id}.${c.cod}`));
        const serie = (cod: string, r: string): SerieCliente => ({ ...pagina, ...molde, id: `${prefixo}.${f.id}-${cod}`, rotulo: r, rotuloCategoria: r, pontos: lidas.get(`${f.id}.${cod}`) ?? [], estimados: [], quebras: [] });
        const grupos: GrupoCliente[] = doFiltro ? [{ titulo: f.nome, series: outras.map((c) => serie(c.cod, c.nome)).filter((s) => s.pontos.length) }] : [];
        return { vista: { rotulo: "Valores", serie: serie(escolhas[f.id], nomeDe(f.id, escolhas[f.id])), grupos }, ligadas: grupos[0]?.series.slice(0, AO_LADO).map((s) => s.id) ?? [] };
      }
      const o = dados.origem;
      const [so, porCategoria] = await Promise.all([lerINE(o, escolhas, null, []), doFiltro ? lerINE(o, escolhas, doFiltro.id, outras.map((c) => c.cod)) : null]);
      const base = so.get("");
      if (!base) return null;
      // O fator (milhares, unidades) tira-se da série da página; com outra escolha, da mesma tabela com a escolha da página
      let fator = 1;
      if (pagina.unidade !== base.unidade) {
        const igual = Object.keys(omissao).every((k) => escolhas[k] === omissao[k]) ? base : (await lerINE(o, omissao, null, [])).get("");
        if (igual) fator = fatorINE(pagina, igual);
      }
      const serie = (s: SerieCliente, id: string, r: string): SerieCliente => ({
        ...pagina, ...molde, id: `${prefixo}.${id}`, rotulo: r, rotuloCategoria: r, freq: s.freq, estimados: s.estimados, quebras: [],
        agregacao: s.freq === pagina.freq ? pagina.agregacao : null,
        pontos: fator === 1 ? s.pontos : s.pontos.map((p) => [p[0], p[1] === null ? null : p[1] * fator, p[2]]),
      });
      const grupos: GrupoCliente[] = doFiltro && porCategoria ? [{ titulo: doFiltro.nome, series: outras.flatMap((c) => { const s = porCategoria.get(c.cod); return s ? [serie(s, `${doFiltro.id}-${c.cod.toLowerCase()}`, c.nome)] : []; }) }] : [];
      return {
        vista: { rotulo: "Valores", serie: serie(base, "pt", rotulo || (doFiltro ? nomeDe(doFiltro.id, escolhas[doFiltro.id]) : "Portugal")), grupos: grupos.filter((g) => g.series.length) },
        ligadas: grupos[0]?.series.slice(0, AO_LADO).map((s) => s.id) ?? [],
      };
    };
    ler().then(
      (r) => { if (!vivo) return; if (r && r.vista.serie.pontos.some((p) => p[1] !== null)) { setLido({ chave, ...r }); setEstado(""); } else setEstado("sem valores"); },
      () => { if (vivo) setEstado("erro"); },
    );
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, tentativa]);

  const opcoes = (f: FiltroFonte): OpcaoLista[] => porEscalao(f, f.categorias).map((c) => ({ valor: c.cod, rotulo: `${"\u2002".repeat(c.nivel ?? 0)}${c.nome}`, grupo: c.grupo }));
  const opcoesTerritorio: OpcaoLista[] = territorio
    ? territorio.categorias.map((c) => ({ valor: c.cod, rotulo: c.nome, grupo: nivelDe(c.cod) }))
    : [{ valor: escolhas["2"] ?? "PT", rotulo: escolhas["2"] === "PT" || !escolhas["2"] ? "Portugal" : "A carregar…" }];
  const curto = (f: FiltroFonte) => f.categorias.length <= 4 && f.categorias.reduce((s, c) => s + c.nome.length, 0) <= 46;
  // O Banco de Portugal só publica as categorias de um filtro com os outros na escolha da página
  const escolher = (id: string, cod: string) => setEscolhas((e) => (dados.origem.tipo === "bportugal" ? { ...omissao, [id]: cod } : { ...e, [id]: cod }));

  return (
    <div className="efi" ref={raiz}>
      <div className="efi-barra" role="group" aria-label="Filtros da fonte">
        <p className="efi-titulo">
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M2.5 5h15M5.5 10h9M8.5 15h3" /></svg>
          Filtros
          <Info sobre="estes filtros">
            Categorias que {ine ? "o INE" : dados.origem.tipo === "bportugal" ? "o Banco de Portugal" : "o Eurostat"} publica para este indicador. O botão «Comparar» mostra todas as categorias de um filtro no mesmo gráfico.
          </Info>
        </p>
        <div className="efi-lista">
          {!!ine?.territorio && (
            <div className="efi-filtro" data-mudado={escolhas["2"] !== omissao["2"] || undefined}>
              <ListaPendente rotulo="Região ou concelho" procurar opcoes={opcoesTerritorio} valor={escolhas["2"] ?? "PT"} onMudar={(v) => escolher("2", v)} />
            </div>
          )}
          {dados.filtros.map((f) => (
            <div key={f.id} className="efi-filtro" data-mudado={escolhas[f.id] !== omissao[f.id] || lado === f.id || undefined}>
              {curto(f)
                ? <Seletor legenda={f.nome} opcoes={f.categorias.map((c) => ({ valor: c.cod, rotulo: c.nome }))} valor={escolhas[f.id]} onMudar={(v) => escolher(f.id, v)} />
                : <ListaPendente rotulo={f.nome} procurar={f.categorias.length > 12} opcoes={opcoes(f)} valor={escolhas[f.id]} onMudar={(v) => escolher(f.id, v)} />}
              <button type="button" className="efi-lado" aria-pressed={lado === f.id} onClick={() => setLado((l) => (l === f.id ? null : f.id))} aria-label={`Comparar todas as categorias: ${f.nome.toLowerCase()}`}>
                <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M2.5 14.5 7 9l4 3 6.5-7M2.5 17.5 8 14l4 1 5.5-4" /></svg>
                Comparar
              </button>
            </div>
          ))}
          {mudado && <button type="button" className="efi-repor" onClick={() => { setLado(null); setEscolhas(omissao); }}>{dados.filtros.some((f) => f.id === "nrg_cons") ? "Repor os filtros" : "Voltar ao total"}</button>}
        </div>
      </div>
      {estado === "erro" && (
        <p className="efi-aviso" role="alert">
          {ine ? "O INE" : "O Eurostat"} não respondeu a tempo. <button type="button" onClick={() => setTentativa((t) => t + 1)}>Tentar novamente</button>
        </p>
      )}
      {estado === "sem valores" && <p className="efi-aviso" role="status">{ine ? "O INE" : "O Eurostat"} não publica valores para esta combinação. Escolha outra combinação.</p>}
      <div className="efi-grafico" data-ler={estado === "a ler" || undefined} aria-busy={estado === "a ler"}>
        {mudado && lido ? (
          <Explorador key={lido.chave} vistas={[lido.vista]} eventos={explorador.eventos} endereco={false} medida={explorador.medida} ligadasIniciais={lido.ligadas}
            tituloGrupo={`${nome} em Portugal`} />
        ) : (
          <Explorador {...explorador} />
        )}
      </div>
    </div>
  );
}
