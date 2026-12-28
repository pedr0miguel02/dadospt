"use client";

/**
 * Um indicador qualquer da base de dados do INE (/indicadores/ver?c=<código>), com os valores
 * pedidos ao INE no momento em que a página abre (ver lib/ine.ts): escolha de cada dimensão
 * (território, sexo, idade…), gráfico do site, comparação entre categorias, tabela com os valores
 * escritos como o INE os publica, o último período em todos os territórios e as notas do INE.
 * As escolhas ficam no endereço (?c=…&d2=…&comparar=…), para se poder partilhar a vista.
 */
import Link from "@/components/Ligacao";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { guardarEndereco } from "@/lib/endereco";
import { chaveDe } from "@/lib/chaves";
import { csv, descarregar } from "@/lib/csv";
import { EVENTOS } from "@/lib/eventos";
import type { MapaDados } from "@/lib/dados";
import {
  carregarCatalogo, categoriaMostrada, categoriaPorOmissao, correcaoINE, ErroINE, frequenciaDe, lerMetadados, lerValores, mapaINE, niveisComMapa, provisorio,
  agruparCatalogo, anoDoCodigo, paginaDoGrupo, rotuloCodigoPeriodo, serieDoSite, temaSiteDe, tituloCurto, urlIndicador, urlMetainformacao, urlNoINE, versoesDoGrupo,
  comPeriodosAntes, explicacaoINE, lerGuardado, type EntradaCatalogo, type Guardado,
  type CatalogoINE, type Categoria, type Dimensao, type LinhaINE, type MetaINE, type NivelMapa,
} from "@/lib/ine";
import { dataCurta } from "@/lib/periodos";
import { maiorPalavra } from "@/lib/texto";
import { NOME_TEMA } from "@/lib/temas";
import type { GrupoCliente, VistaCliente } from "@/lib/tipos";

import { AcoesIndicador } from "../AcoesIndicador";
import { Destaque, ProvedorDestaque } from "../Destaque";
import { EstadoDados } from "../EstadoDados";
import { Explorador } from "../Explorador";
import { IconeTema } from "../IconeTema";
import { ListaPendente, type OpcaoLista } from "../ListaPendente";
import { NavLocal } from "../NavLocal";
import { Info } from "../Info";
import { PorTerritorio } from "../PorTerritorio";
import { TEXTO_NUTS } from "./NotaNUTS";
import { ListaResumosINE } from "./ResumosINE";
import { TituloSeccao } from "@/components/TituloSeccao";

const SEM_LINHAS: LinhaINE[] = [];
/** Categorias de uma dimensão que se comparam no gráfico, no máximo. */
const MAX_COMPARAR = 40;
/** Linhas ligadas logo ao escolher "Comparar por" (o leitor junta ou tira as outras). */
const LIGADAS_AO_COMPARAR = 4;

type Estado<T> = { tipo: "vazio" } | { tipo: "a carregar"; feitos?: number; total?: number } | { tipo: "erro"; mensagem: string; recusado: boolean } | { tipo: "ok"; valor: T };


/** Níveis do território pelos códigos do INE (NUTS e municípios), para agrupar as listas compridas. */
function nivelTerritorio(cod: string): string | null {
  if (cod === "T") return "Total";
  if (cod === "PT") return "Portugal";
  if (/^[1-3]$/.test(cod)) return "Continente e regiões autónomas";
  if (/^[1-3][0-9A-Z]$/.test(cod)) return "Regiões (NUTS II)";
  if (/^[1-3][0-9A-Z]{2}$/.test(cod)) return "Sub-regiões (NUTS III)";
  if (/^[1-3][0-9A-Z]{2}\d{4}$/.test(cod)) return "Municípios";
  if (/^[1-3][0-9A-Z]{2}\d{6}$/.test(cod)) return "Freguesias";
  return null;
}

/**
 * A dimensão são as regiões de Portugal pelos códigos NUTS do INE (NUTS II, NUTS III, municípios,
 * freguesias). Noutros indicadores a 2.ª dimensão é outra coisa: países de origem ou de destino
 * (com códigos numéricos que não são NUTS), o sistema de metropolitano, a região agrária…
 */
function eNUTS(d: Dimensao): boolean {
  return d.num === 2 && /NUTS|localiza[cç][aã]o geogr[aá]fica|local de resid[eê]ncia/i.test(d.nome) && d.categorias.some((c) => c.cod === "PT");
}

function opcoesDe(d: Dimensao): OpcaoLista[] {
  const territorio = eNUTS(d) && d.categorias.some((c) => nivelTerritorio(c.cod) && c.cod.length > 2);
  return d.categorias.map((c) => ({ valor: c.cod, rotulo: c.nome, grupo: territorio ? (nivelTerritorio(c.cod) ?? "Outros") : undefined }));
}

/** Categorias a comparar numa dimensão: todas, ou as do mesmo nível que a escolhida, à volta dela. */
function paraComparar(d: Dimensao, escolhida: string): Categoria[] {
  if (d.categorias.length <= MAX_COMPARAR) return d.categorias;
  const atual = d.categorias.find((c) => c.cod === escolhida);
  const nivelT = eNUTS(d) ? nivelTerritorio(escolhida) : null;
  const mesmoNivel = d.categorias.filter((c) => (nivelT ? nivelTerritorio(c.cod) === nivelT : c.nivel === atual?.nivel));
  if (mesmoNivel.length <= MAX_COMPARAR) return mesmoNivel;
  const i = Math.max(0, mesmoNivel.findIndex((c) => c.cod === escolhida));
  const inicio = Math.max(0, Math.min(i - MAX_COMPARAR / 2, mesmoNivel.length - MAX_COMPARAR));
  return mesmoNivel.slice(inicio, inicio + MAX_COMPARAR);
}

function lerEndereco(): { codigo: string | null; escolhas: Record<number, string>; comparar: number | null } {
  const p = new URLSearchParams(window.location.search);
  const c = (p.get("c") ?? "").trim();
  const escolhas: Record<number, string> = {};
  for (const [k, v] of p) {
    const m = /^d(\d+)$/.exec(k);
    if (m && Number(m[1]) >= 2) escolhas[Number(m[1])] = v;
  }
  const comparar = Number(p.get("comparar"));
  return { codigo: /^\d{7}$/.test(c) ? c : null, escolhas, comparar: comparar >= 2 ? comparar : null };
}

function Aviso({ estado, aoTentar }: { estado: Extract<Estado<unknown>, { tipo: "erro" }>; aoTentar: () => void }) {
  return (
    <div className="bd-aviso" role="alert">
      <p>
        {estado.recusado
          ? `O INE recusou o pedido: ${estado.mensagem}.`
          : "O INE não respondeu a tempo. A base de dados do INE pode estar em manutenção ou com muitos pedidos."}
      </p>
      {!estado.recusado && <button type="button" className="botao-secundario" onClick={aoTentar}>Tentar novamente</button>}
    </div>
  );
}

export function IndicadorINE({ mapasGuardados }: { mapasGuardados: string[] }) {
  const [codigo, setCodigo] = useState<string | null | undefined>(undefined);
  const [meta, setMeta] = useState<Estado<MetaINE>>({ tipo: "vazio" });
  const [escolhas, setEscolhas] = useState<Record<number, string>>({});
  const [comparar, setComparar] = useState<number | null>(null);
  const [valores, setValores] = useState<Estado<{ linhas: LinhaINE[]; lidoEm: Date }>>({ tipo: "vazio" });
  const [territorios, setTerritorios] = useState<Estado<LinhaINE[]>>({ tipo: "vazio" });
  const [nivelT, setNivelT] = useState("");
  const [ordemT, setOrdemT] = useState<"valor" | "nome">("valor");
  const [catalogo, setCatalogo] = useState<CatalogoINE | null>(null), [semCatalogo, setSemCatalogo] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  /** A cópia guardada: a página abre logo com ela e troca-a, sem aviso, pela resposta do INE quando chega. */
  const [guardado, setGuardado] = useState<Guardado | null>(null);
  const pedidoEndereco = useRef<ReturnType<typeof lerEndereco> | null>(null);

  // 1. O indicador e as escolhas do endereço (também ao voltar atrás no browser)
  useEffect(() => {
    const ler = () => {
      const e = lerEndereco();
      pedidoEndereco.current = e;
      setCodigo(e.codigo);
      setComparar(e.comparar);
    };
    ler();
    carregarCatalogo().then(setCatalogo, () => setSemCatalogo(true));
    window.addEventListener("popstate", ler);
    return () => window.removeEventListener("popstate", ler);
  }, []);

  // 1b. A cópia guardada (escolha por omissão, todos os períodos): a página abre com ela, sem esperar
  // pelo INE, e confirma no INE a seguir (ver pipeline/pipeline/resumos_ine.py)
  useEffect(() => {
    setGuardado(null);
    if (!codigo) return;
    let vivo = true;
    lerGuardado(codigo).then((g) => {
      if (!vivo || !g) return;
      setGuardado(g);
      // Sem escolhas no endereço diferentes das da cópia, a cópia serve já de escolhas
      const padrao = Object.fromEntries(g.meta.dims.slice(1).map((d) => [d.num, d.categorias[0]?.cod ?? ""])) as Record<number, string>;
      const pedidas = pedidoEndereco.current?.escolhas ?? {};
      if (Object.entries(pedidas).every(([n, c]) => padrao[Number(n)] === c)) setEscolhas((e) => (Object.keys(e).length ? e : padrao));
    });
    return () => { vivo = false; };
  }, [codigo]);

  // 2. Metadados (nome, unidade, dimensões e categorias)
  useEffect(() => {
    if (!codigo) return;
    const ac = new AbortController();
    setMeta({ tipo: "a carregar" });
    lerMetadados(codigo, ac.signal).then(
      (m) => {
        const pedidas = pedidoEndereco.current?.escolhas ?? {};
        const e: Record<number, string> = {};
        for (const d of m.dims.slice(1)) {
          // Endereços antigos podem trazer o código com pontos («7112.1»), que o INE não aceita
          const v = pedidas[d.num] && (d.categorias.find((c) => c.cod === pedidas[d.num])
            ?? d.categorias.find((c) => c.cod === pedidas[d.num].replace(/[.\s]/g, "")))?.cod;
          e[d.num] = v ?? categoriaPorOmissao(d);
        }
        setEscolhas(e);
        setComparar((k) => (k && m.dims.some((d) => d.num === k && d.categorias.length > 1) ? k : null));
        setMeta({ tipo: "ok", valor: m });
      },
      (err) => {
        if (ac.signal.aborted) return;
        setMeta({ tipo: "erro", mensagem: err instanceof Error ? err.message : String(err), recusado: err instanceof ErroINE && err.recusado });
      },
    );
    return () => ac.abort();
  }, [codigo, tentativa]);

  // A cópia guardada serve enquanto as escolhas forem as dela (a por omissão) e não se comparar
  const escolhasGuardado = useMemo(
    () => (guardado ? (Object.fromEntries(guardado.meta.dims.slice(1).map((d) => [d.num, d.categorias[0]?.cod ?? ""])) as Record<number, string>) : null),
    [guardado],
  );
  const servirGuardado = !!guardado && !!escolhasGuardado && guardado.meta.codigo === codigo && !comparar
    && Object.entries(Object.keys(escolhas).length ? escolhas : pedidoEndereco.current?.escolhas ?? {}).every(([n, c]) => escolhasGuardado[Number(n)] === c);
  const m = meta.tipo === "ok" ? meta.valor : servirGuardado ? guardado!.meta : null;
  // Os períodos do código que este substituiu, enquanto as escolhas forem as da cópia (os pedidos ao INE usam sempre «m»)
  const antes = servirGuardado ? guardado!.antes : null;
  const completo = useMemo(() => m && comPeriodosAntes(m, antes), [m, antes]);
  const dimComparar = m && comparar ? m.dims.find((d) => d.num === comparar) ?? null : null;
  const comparadas = useMemo(() => (dimComparar ? paraComparar(dimComparar, escolhas[dimComparar.num]) : []), [dimComparar, escolhas]);

  // 3. Valores: todos os períodos para as escolhas (e as categorias a comparar)
  useEffect(() => {
    if (!m || !Object.keys(escolhas).length && m.dims.length > 1) return;
    const ac = new AbortController();
    setValores({ tipo: "a carregar" });
    setTerritorios({ tipo: "vazio" });
    const pedido: Record<number, string[]> = {};
    for (const d of m.dims.slice(1)) pedido[d.num] = d.num === comparar ? comparadas.map((c) => c.cod) : [escolhas[d.num]];
    lerValores(m, pedido, undefined, ac.signal, (feitos, total) => {
      if (!ac.signal.aborted && total > 1) setValores({ tipo: "a carregar", feitos, total });
    }).then(
      (linhas) => setValores({ tipo: "ok", valor: { linhas, lidoEm: new Date() } }),
      (err) => {
        if (ac.signal.aborted) return;
        setValores({ tipo: "erro", mensagem: err instanceof Error ? err.message : String(err), recusado: err instanceof ErroINE && err.recusado });
      },
    );
    return () => ac.abort();
  }, [m, escolhas, comparar, comparadas, tentativa]);

  // Escolhas no endereço (só as que não são as de omissão)
  useEffect(() => {
    if (!m || !codigo) return;
    const p = new URLSearchParams({ c: codigo });
    for (const d of m.dims.slice(1)) if (escolhas[d.num] && escolhas[d.num] !== categoriaPorOmissao(d)) p.set(`d${d.num}`, escolhas[d.num]);
    if (comparar) p.set("comparar", String(comparar));
    guardarEndereco(`?${p.toString()}`);
  }, [m, codigo, escolhas, comparar]);

  const escolher = useCallback((num: number, cod: string) => setEscolhas((e) => ({ ...e, [num]: cod })), []);

  // Linhas da escolha principal (as categorias escolhidas em todas as dimensões)
  const doPrincipal = useCallback(
    (l: LinhaINE) => !m || m.dims.slice(1).every((d) => l.cats[d.num] === undefined || l.cats[d.num] === escolhas[d.num]),
    [m, escolhas],
  );
  const lidas = valores.tipo === "ok" ? valores.valor.linhas : servirGuardado ? guardado!.linhas : SEM_LINHAS;
  const linhas = useMemo(() => (antes && lidas.length ? [...antes.linhas, ...lidas] : lidas), [antes, lidas]);
  /** A mostrar a cópia guardada (o INE ainda não respondeu, ou não respondeu). */
  const doGuardado = valores.tipo !== "ok" && servirGuardado;
  const principais = useMemo(() => linhas.filter(doPrincipal), [linhas, doPrincipal]);
  const freq = m ? frequenciaDe(m) : null;
  const nomeCategoria = (d: Dimensao, cod: string) => d.categorias.find((c) => c.cod === cod)?.nome ?? cod;
  const rotuloPrincipal = m
    ? m.dims.slice(1).filter((d) => d.categorias.length > 1 || d.num === 2).map((d) => nomeCategoria(d, escolhas[d.num])).filter((n) => n && !/^(total|hm)$/i.test(n)).join(", ") || "Total"
    : "";

  const vistas = useMemo<VistaCliente[] | null>(() => {
    if (!m || !completo || !freq || !principais.some((l) => l.valor !== null)) return null;
    const serie = serieDoSite(completo, principais, `ine.${m.codigo}.principal`, rotuloPrincipal, freq);
    const grupos: GrupoCliente[] = [];
    if (dimComparar) {
      const outras = comparadas.filter((c) => c.cod !== escolhas[dimComparar.num]);
      const series = outras
        .map((c) => serieDoSite(m, linhas.filter((l) => l.cats[dimComparar.num] === c.cod && m.dims.slice(1).every((d) => d.num === dimComparar.num || l.cats[d.num] === undefined || l.cats[d.num] === escolhas[d.num])), `ine.${m.codigo}.c${dimComparar.num}-${c.cod.toLowerCase()}`, c.nome, freq))
        .filter((s) => s.pontos.some((p) => p[1] !== null));
      if (series.length) grupos.push({ titulo: dimComparar.nome, series });
    }
    return [{ rotulo: "Valores", serie, grupos }];
  }, [m, completo, freq, principais, rotuloPrincipal, dimComparar, comparadas, escolhas, linhas]);
  const ligadasIniciais = useMemo(() => (vistas?.[0].grupos[0]?.series ?? []).slice(0, LIGADAS_AO_COMPARAR).map((s) => s.id), [vistas]);

  // Tabela: períodos do mais recente para o mais antigo, com o valor escrito pelo INE
  const nomePeriodo = useMemo(() => new Map((completo?.dims[0].categorias ?? []).map((c) => [c.cod, c])), [completo]);
  const tabela = useMemo(
    () => [...principais].sort((a, b) => (nomePeriodo.get(b.periodo)?.ordem ?? 0) - (nomePeriodo.get(a.periodo)?.ordem ?? 0)),
    [principais, nomePeriodo],
  );
  const ultimo = tabela.find((l) => l.valor !== null) ?? null;
  // Sem nenhum valor para Portugal (o INE às vezes só publica as regiões e os concelhos), a página
  // abre no Continente, quando o há, e diz porquê
  const [semPortugal, setSemPortugal] = useState<string | null>(null);
  useEffect(() => { setSemPortugal(null); }, [codigo]);
  useEffect(() => {
    if (!m || valores.tipo !== "ok" || comparar || semPortugal === m.codigo) return;
    const d2 = m.dims.find((d) => d.num === 2);
    if (!d2 || escolhas[2] !== "PT" || principais.some((l) => l.valor !== null)) return;
    if (!d2.categorias.some((c) => c.cod === "1")) return;
    setSemPortugal(m.codigo);
    escolher(2, "1");
  }, [m, valores.tipo, comparar, escolhas, principais, semPortugal, escolher]);

  /** Os períodos do indicador sem valor na escolha principal (o INE publica-os noutras categorias ou territórios). */
  const semValor = useMemo(() => {
    if (!completo || comparar) return null;
    const com = new Set(principais.filter((l) => l.valor !== null).map((l) => l.periodo));
    if (!com.size) return null;
    const cats = completo.dims[0].categorias;
    const falta = cats.map((c) => !com.has(c.cod));
    if (!falta.some(Boolean)) return null;
    // Sequências seguidas de períodos em falta: "2014", "de 2016 a 2022"
    const partes: string[] = [];
    for (let i = 0; i < cats.length; i++) {
      if (!falta[i]) continue;
      let j = i;
      while (j + 1 < cats.length && falta[j + 1]) j++;
      partes.push(j > i ? `de ${cats[i].nome} a ${cats[j].nome}` : cats[i].nome);
      i = j;
    }
    const contagem = new Map<string, number>();
    for (const l of principais) if (l.valor === null && l.sinalDesc) contagem.set(l.sinalDesc, (contagem.get(l.sinalDesc) ?? 0) + 1);
    const motivo = [...contagem].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const lista = partes.length > 6 ? `${partes.slice(0, 6).join(", ")} e noutros ${partes.length - 6} períodos` : partes.length > 1 ? `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}` : partes[0];
    return { lista, motivo };
  }, [completo, comparar, principais]);
  const sinais = useMemo(() => {
    const s = new Map<string, string>();
    for (const l of linhas) if (l.sinal && l.sinalDesc) s.set(l.sinal, l.sinalDesc);
    return [...s];
  }, [linhas]);

  // 4. Último período em todos os territórios (a pedido)
  const dimTerritorio = m?.dims.find((d) => d.num === 2 && d.categorias.length > 2) ?? null;
  const nuts = !!dimTerritorio && eNUTS(dimTerritorio);
  const tituloTerritorio = dimTerritorio && !nuts ? `Por ${dimTerritorio.nome.replace(/\s*\(.*\)$/, "").replace(/^./, (c) => c.toLowerCase())}` : "Por território";
  const verTerritorios = () => {
    if (!m || !ultimo || !dimTerritorio) return;
    setTerritorios({ tipo: "a carregar" });
    const pedido: Record<number, string[]> = {};
    for (const d of m.dims.slice(2)) pedido[d.num] = [escolhas[d.num]];
    lerValores(m, pedido, [ultimo.periodo]).then(
      (l) => {
        const lista = l.filter((x) => m.dims.slice(2).every((d) => x.cats[d.num] === undefined || x.cats[d.num] === escolhas[d.num]));
        setTerritorios({ tipo: "ok", valor: lista });
        const niveis = eNUTS(dimTerritorio) ? [...new Set(lista.map((x) => nivelTerritorio(x.cats[2] ?? "") ?? ""))] : [];
        setNivelT(niveis.includes("Municípios") ? "Municípios" : niveis.includes("Sub-regiões (NUTS III)") ? "Sub-regiões (NUTS III)" : niveis.includes("Regiões (NUTS II)") ? "Regiões (NUTS II)" : "");
      },
      (err) => setTerritorios({ tipo: "erro", mensagem: err instanceof Error ? err.message : String(err), recusado: err instanceof ErroINE && err.recusado }),
    );
  };
  const listaTerritorios = useMemo(() => {
    if (territorios.tipo !== "ok" || !dimTerritorio) return [];
    const l = territorios.valor
      .filter((x) => x.cats[2] !== "T" && (!nuts || !nivelT || nivelTerritorio(x.cats[2] ?? "") === nivelT))
      .map((x) => ({ l: x, nome: nomeCategoria(dimTerritorio, x.cats[2] ?? "") }));
    return ordemT === "nome"
      ? l.sort((a, b) => a.nome.localeCompare(b.nome, "pt-PT", { sensitivity: "base" }))
      : l.sort((a, b) => (b.l.valor ?? -Infinity) - (a.l.valor ?? -Infinity));
  }, [territorios, dimTerritorio, nivelT, ordemT, nuts]);
  const niveisTerritorio = useMemo(
    () => (territorios.tipo === "ok" && nuts ? [...new Set(territorios.valor.map((x) => nivelTerritorio(x.cats[2] ?? "") ?? ""))].filter(Boolean) : []),
    [territorios, nuts],
  );
  const maximoT = Math.max(0, ...listaTerritorios.map((x) => Math.abs(x.l.valor ?? 0)));

  // Catálogo: tema, subtema, as versões com o mesmo nome ("Ver por") e outros indicadores do mesmo subtema
  const entrada = catalogo && codigo ? catalogo.indicadores.find((i) => i[0] === codigo) ?? null : null;
  const [, subtema] = entrada && catalogo ? catalogo.subtemas[entrada[2]] ?? ["", ""] : ["", ""];
  const temaSite = entrada && catalogo ? temaSiteDe(catalogo, entrada) : null;
  const grupoDoCodigo = catalogo && codigo ? agruparCatalogo(catalogo).doCodigo.get(codigo) ?? null : null;
  // Uma versão nas regiões NUTS antigas, aberta por uma ligação direta, fica no "Ver por" desta página
  const grupo = useMemo(
    () => (grupoDoCodigo && entrada && !grupoDoCodigo.versoes.includes(entrada) ? { ...grupoDoCodigo, versoes: [...grupoDoCodigo.versoes, entrada] } : grupoDoCodigo),
    [grupoDoCodigo, entrada],
  );
  const versoes = useMemo(() => (catalogo && grupo && grupo.versoes.length > 1 ? versoesDoGrupo(catalogo, grupo) : []), [catalogo, grupo]);
  const paginaSite = catalogo && codigo ? (grupo && paginaDoGrupo(catalogo, grupo)) ?? catalogo.noSite?.[codigo] ?? null : null;
  // O mesmo indicador já tem página no site (com os valores guardados e a explicação): abre-se essa
  useEffect(() => {
    if (paginaSite) window.location.replace(`/indicadores/${paginaSite[0]}`);
  }, [paginaSite]);
  const relacionados = useMemo(() => {
    if (!catalogo || !entrada) return [];
    const r: { nome: string; i: EntradaCatalogo }[] = [];
    for (const g of agruparCatalogo(catalogo).lista) {
      if (g.chave === grupo?.chave || paginaDoGrupo(catalogo, g)) continue;
      // A 1.ª versão (a das listas, que tem cópia guardada), se for do mesmo assunto
      const i = g.versoes[0][2] === entrada[2] ? g.versoes[0] : g.versoes.find((v) => v[2] === entrada[2]);
      if (i) r.push({ nome: g.nome, i });
    }
    return r.sort((a, b) => anoDoCodigo(b.i[5]) - anoDoCodigo(a.i[5]) || a.nome.localeCompare(b.nome, "pt-PT")).slice(0, 12);
  }, [catalogo, entrada, grupo]);

  // Outra versão do mesmo indicador ("Ver por"): mantém o território escolhido, se existir na outra
  const abrirVersao = (novo: string) => {
    if (!novo || novo === codigo) return;
    const territorio = m && m.dims[1] ? escolhas[m.dims[1].num] : undefined;
    pedidoEndereco.current = { codigo: novo, escolhas: territorio ? { [m!.dims[1].num]: territorio } : {}, comparar: null };
    window.history.pushState(null, "", urlIndicador(novo));
    setValores({ tipo: "vazio" });
    setTerritorios({ tipo: "vazio" });
    setComparar(null);
    setCodigo(novo);
  };

  // 5. Mapa por concelho ou região (NUTS), pedido quando a secção se aproxima do ecrã
  const niveisMapa = useMemo(() => (dimTerritorio && nuts && freq ? niveisComMapa(dimTerritorio) : []), [dimTerritorio, nuts, freq]);
  const [nivelMapa, setNivelMapa] = useState<NivelMapa | null>(null);
  const [mapa, setMapa] = useState<Estado<MapaDados | null>>({ tipo: "vazio" });
  const nivelEfetivo = nivelMapa && niveisMapa.includes(nivelMapa) ? nivelMapa : niveisMapa[0] ?? null;
  const seccaoTerritorio = useRef<HTMLElement>(null);
  const [territorioVisivel, setTerritorioVisivel] = useState(false);
  useEffect(() => {
    const el = seccaoTerritorio.current;
    if (!el || territorioVisivel) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setTerritorioVisivel(true); obs.disconnect(); } }, { rootMargin: "400px 0px" });
    obs.observe(el);
    return () => obs.disconnect();
  });
  // A cópia guardada pelo site (pipeline/pipeline/mapas_ine.py, escolha por omissão nas outras
  // dimensões) abre logo; a resposta do INE substitui-a quando chega. Se o INE não responder, fica a cópia.
  const [mapaDaCopia, setMapaDaCopia] = useState<string | null>(null);
  useEffect(() => {
    if (!m || !freq || !nivelEfetivo || !territorioVisivel || valores.tipo !== "ok") return;
    const ac = new AbortController();
    let doINE = false;
    let temCopia = false;
    setMapa({ tipo: "a carregar" });
    setMapaDaCopia(null);
    const padrao = m.dims.slice(2).every((d) => escolhas[d.num] === categoriaPorOmissao(d));
    const guardada = `${m.codigo}${nivelEfetivo === "concelho" ? "" : ".regioes"}`;
    if (padrao && mapasGuardados.includes(guardada)) {
      fetch(`/dados/mapa/ine.${guardada}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d: (MapaDados & { lido?: string }) | null) => {
          if (ac.signal.aborted || doINE || !d || d.nivel !== nivelEfetivo || !d.periodos?.length) return;
          temCopia = true;
          setMapaDaCopia(d.lido ?? "");
          setMapa({ tipo: "ok", valor: d });
        })
        .catch(() => {});
    }
    mapaINE(m, escolhas, nivelEfetivo, freq, ac.signal).then(
      (d) => {
        if (!d && temCopia) return;
        doINE = true;
        setMapaDaCopia(null);
        setMapa({ tipo: "ok", valor: d });
      },
      (err) => {
        if (ac.signal.aborted || temCopia) return;
        setMapa({ tipo: "erro", mensagem: err instanceof Error ? err.message : String(err), recusado: err instanceof ErroINE && err.recusado });
      },
    );
    return () => ac.abort();
  }, [m, freq, nivelEfetivo, territorioVisivel, escolhas, valores.tipo, tentativa, mapasGuardados]);
  // Sem mapa (outras dimensões no lugar do território, ou sem periodicidade dos gráficos): a lista, pedida quando a secção aparece
  useEffect(() => {
    if (territorioVisivel && !niveisMapa.length && territorios.tipo === "vazio" && valores.tipo === "ok" && ultimo) verTerritorios();
  });

  // Título do separador do browser
  useEffect(() => {
    if (m) document.title = `${grupo?.nome ?? tituloCurto(m.titulo)} | Lusómetro`;
  }, [m, grupo]);

  // --- Página ---

  // O nome, a explicação e as versões vêm do catálogo: espera-se por ele, para a página não saltar quando chegarem
  if (codigo === undefined || (codigo && !catalogo && !semCatalogo)) return <p className="bd-estado bd-abrir" role="status">A carregar o indicador…</p>;
  if (codigo === null) {
    return (
      <div className="bd-aviso" role="alert">
        <p>Falta o código do indicador no endereço (por exemplo, <code>?c=0008074</code>).</p>
        <p><Link href="/indicadores">Procurar um indicador</Link></p>
      </div>
    );
  }

  const descarregarTabela = () => {
    if (!m) return;
    const cab = ["Período", ...(dimComparar ? comparadas.map((c) => c.nome) : [rotuloPrincipal]), "Sinal convencional"];
    const porPeriodo = new Map<string, LinhaINE[]>();
    for (const l of linhas) porPeriodo.set(l.periodo, [...(porPeriodo.get(l.periodo) ?? []), l]);
    const periodos = [...porPeriodo.keys()].sort((a, b) => (nomePeriodo.get(b)?.ordem ?? 0) - (nomePeriodo.get(a)?.ordem ?? 0));
    const corpo = periodos.map((p) => {
      const ls = porPeriodo.get(p) ?? [];
      const doCat = (cod?: string) => ls.find((l) => (cod === undefined ? doPrincipal(l) : l.cats[dimComparar!.num] === cod && m.dims.slice(1).every((d) => d.num === dimComparar!.num || l.cats[d.num] === undefined || l.cats[d.num] === escolhas[d.num])));
      const cel = dimComparar ? comparadas.map((c) => doCat(c.cod)) : [doCat()];
      return [nomePeriodo.get(p)?.nome ?? p, ...cel.map((l) => (l?.valor === null || l?.valor === undefined ? "" : String(l.valor).replace(".", ","))), [...new Set(cel.map((l) => l?.sinalDesc).filter(Boolean))].join(", ")];
    });
    descarregar(`ine-${m.codigo}.csv`, csv([[`${m.titulo} (${m.unidadeINE})`], [`Fonte: ${m.fonte}. Base de dados do INE, indicador ${m.codigo}: ${urlNoINE(m.codigo)}`], [], cab, ...corpo]));
  };

  const titulo = grupo?.nome ?? tituloCurto(m?.titulo ?? entrada?.[1] ?? `Indicador ${codigo}`);
  const explicacao = codigo ? explicacaoINE(catalogo, codigo, grupo?.versoes[0]?.[0] ?? null) : null;
  const dimsTexto = m && m.dims.length > 2 ? m.dims.slice(1).map((d) => d.nome.charAt(0).toLowerCase() + d.nome.slice(1)).join(", ").replace(/, ([^,]*)$/, " e $1") : null;
  const primeiroComValor = [...tabela].reverse().find((l) => l.valor !== null) ?? null;
  const serieDestaque = vistas?.[0].serie ?? null;
  // A que se refere o valor grande: o território escolhido, se não for o país, e as categorias que não são o total
  const categoria = m ? categoriaMostrada(m, escolhas) : null;
  const tituloMapa = nivelEfetivo === "concelho" ? "Por concelho" : "Por região";
  const seccoes = [
    { id: "evolucao", rotulo: "Evolução" },
    ...(dimTerritorio && (niveisMapa.length || dimTerritorio) ? [{ id: "territorio", rotulo: niveisMapa.length ? tituloMapa : tituloTerritorio }] : []),
    ...(!freq ? [{ id: "valores", rotulo: "Valores" }] : []),
    { id: "ficha", rotulo: "Ficha técnica" },
  ];

  return (
    <article className="indicador bd-indicador">
      <nav aria-label="Localização" className="caminho">
        <Link href="/">Portugal</Link>
        <span aria-hidden="true">/</span>
        {temaSite ? (
          <Link href={`/temas/${temaSite}`} className="caminho-tema"><IconeTema tema={temaSite} tamanho={16} />{NOME_TEMA[temaSite]}</Link>
        ) : (
          <Link href="/indicadores">Todos os indicadores</Link>
        )}
        {/* Versão de um indicador com página no site (aberta no seu "Ver por"): o caminho volta a essa página */}
        {paginaSite && (
          <>
            <span aria-hidden="true">/</span>
            <Link href={`/indicadores/${paginaSite[0]}`}>{paginaSite[1]}</Link>
          </>
        )}
      </nav>

      <ProvedorDestaque>
        <header className="indicador-cabeca">
          <div className="indicador-titulo">
            <h1 className={titulo.length > 70 ? "titulo-longo" : undefined} style={{ "--letras": maiorPalavra(titulo) } as React.CSSProperties}>{titulo}</h1>
            {explicacao && <p className="indicador-lead">{explicacao}</p>}
            {versoes.length > 1 && (
              <div className="bd-versao">
                <ListaPendente
                  rotulo="Ver por"
                  valor={codigo}
                  onMudar={abrirVersao}
                  procurar={versoes.length > 8}
                  opcoes={versoes.map((v) => ({ valor: v.codigo, rotulo: v.rotulo, detalhe: v.detalhe }))}
                />
                <span className="bd-versao-n">
                  {versoes.length} versões
                  <Info sobre="uma versão">
                    O mesmo indicador publicado pelo INE com outras escolhas (por exemplo, por sexo, por idade ou por região).
                    {versoes.some((v) => v.rotulo.includes("NUTS")) && <><br /><br />{TEXTO_NUTS}</>}
                  </Info>
                </span>
              </div>
            )}
          </div>
          <div className="indicador-lado">
            {serieDestaque ? (
              <Destaque
                slug={`ine-${codigo}`}
                serie={serieDestaque}
                fonte={{ entidade: "INE", url: urlNoINE(codigo), urlValor: urlNoINE(codigo) }}
                publicado={m?.atualizado ?? null}
                onde={escolhas[2] === "PT" ? "Portugal" : null}
                categoria={categoria}
              />
            ) : meta.tipo === "erro" && !doGuardado ? (
              <Aviso estado={meta} aoTentar={() => setTentativa((t) => t + 1)} />
            ) : valores.tipo === "erro" && !doGuardado ? (
              <Aviso estado={valores} aoTentar={() => setTentativa((t) => t + 1)} />
            ) : ultimo && m ? (
              <div className="indicador-resposta">
                <p className="valor-periodo">
                  <span className="valor-periodo-rotulo">Último valor</span>
                  <strong>{nomePeriodo.get(ultimo.periodo)?.nome}</strong>
                  {provisorio(ultimo) ? <span className="valor-provisorio">provisório</span> : null}
                  {categoria && <span className="valor-categoria">{categoria}</span>}
                </p>
                <p className="numero-grande"><span>{ultimo.texto}</span>{m.unidade && <span className="numero-sufixo">{m.unidade}</span>}</p>
                <p className="indicador-nota">Os períodos deste indicador (por exemplo, médias de vários anos) não cabem nos gráficos do site: os valores estão na tabela, mais abaixo.</p>
                <p className="indicador-meta">Fonte: <a href={urlNoINE(codigo)} rel="noopener">INE</a>{m.atualizado ? `, publicado a ${dataCurta(m.atualizado)}` : ""}.</p>
              </div>
            ) : valores.tipo === "ok" ? (
              <p className="bd-estado">O INE não tem valores para esta escolha.</p>
            ) : (
              <div className="bd-carregar" role="status">
                <span className="bd-carregar-barra" style={{ "--p": valores.tipo === "a carregar" && valores.total ? (valores.feitos ?? 0) / valores.total : 0.15 } as React.CSSProperties} />
                A carregar os valores…
              </div>
            )}
            {serieDestaque && (valores.tipo === "ok" || guardado) && (
              <EstadoDados estado="ok" verificado={(valores.tipo === "ok" ? valores.valor.lidoEm : guardado!.lido).toISOString()} proxima={null} />
            )}
          </div>
          <div className="indicador-pe">
            {m ? (
              <p className="indicador-serie">
                {/* "Série anual de 1970 a 2025, por local de registo e sexo." (a fonte está ao lado do valor e na ficha) */}
                {m.periodicidade && !/não periódica/i.test(m.periodicidade) ? `Série ${m.periodicidade.toLowerCase()}` : "Série"}
                {m.dims[0].categorias.length > 1
                  ? ` de ${m.dims[0].categorias[0].nome} a ${m.dims[0].categorias[m.dims[0].categorias.length - 1].nome}`
                  : m.dims[0].categorias[0] ? ` de ${m.dims[0].categorias[0].nome}` : ""}
                {dimsTexto ? `, por ${dimsTexto}` : ""}.
              </p>
            ) : (
              meta.tipo !== "erro" && <p className="indicador-serie bd-estado" role="status">A carregar…</p>
            )}
            <AcoesIndicador chave={chaveDe("ine", codigo)} urlFonte={urlNoINE(codigo)} entidade="INE" descarregar={m && linhas.length > 0 ? descarregarTabela : null} />
          </div>
        </header>

        {m && <NavLocal seccoes={seccoes} titulo={titulo} />}

        {m && (
          <section id="evolucao" className="seccao-indicador" aria-labelledby="t-evolucao">
            <TituloSeccao id="t-evolucao" ler={<>A altura da linha é o valor em cada data. Passe o rato ou toque para ler os valores e use a régua de baixo para escolher um período. As zonas claras assinalam acontecimentos que ajudam a explicar as variações. Na régua dos valores, o ponto maior é o valor mais recente, em comparação com os anteriores.</>}>Evolução</TituloSeccao>
            {m.dims.slice(1).some((d) => d.categorias.length > 1) && (
              <div className="bd-escolhas" role="group" aria-label="Escolher o que mostrar">
                {m.dims.slice(1).map((d) =>
                  d.categorias.length > 1 ? (
                    <ListaPendente
                      key={d.num}
                      rotulo={d.nome}
                      procurar={d.categorias.length > 12}
                      valor={escolhas[d.num] ?? ""}
                      onMudar={(v) => escolher(d.num, v)}
                      opcoes={opcoesDe(d)}
                    />
                  ) : null,
                )}
                {freq && (
                  <ListaPendente
                    rotulo="Comparar por"
                    valor={comparar ? String(comparar) : ""}
                    onMudar={(v) => setComparar(v ? Number(v) : null)}
                    opcoes={[{ valor: "", rotulo: "Não comparar" }, ...m.dims.slice(1).filter((d) => d.categorias.length > 1).map((d) => ({ valor: String(d.num), rotulo: d.nome }))]}
                  />
                )}
              </div>
            )}
            {semPortugal === m.codigo && escolhas[2] === "1" && vistas && (
              <p className="seccao-nota">O INE não publica este indicador para Portugal (o país inteiro): a página abre com o Continente.</p>
            )}
            {semValor && vistas && (
              <p className="seccao-nota">
                O INE não publica o valor de {rotuloPrincipal} {/^de /.test(semValor.lista) ? "" : "em "}{semValor.lista}
                {semValor.motivo ? ` (${semValor.motivo.charAt(0).toLowerCase()}${semValor.motivo.slice(1)})` : ""}.
                {dimTerritorio ? " Outros territórios podem ter valores nesses períodos: mude a escolha acima ou veja a secção por território." : " Outras categorias podem ter valores nesses períodos."}
              </p>
            )}
            {!linhas.length && (valores.tipo === "a carregar" || valores.tipo === "vazio") ? (
              <div className="bd-carregar" role="status">
                <span className="bd-carregar-barra" style={{ "--p": valores.tipo === "a carregar" && valores.total ? (valores.feitos ?? 0) / valores.total : 0.15 } as React.CSSProperties} />
                A carregar os valores…
              </div>
            ) : !linhas.length && valores.tipo === "erro" ? (
              <Aviso estado={valores} aoTentar={() => setTentativa((t) => t + 1)} />
            ) : !principais.some((l) => l.valor !== null) ? (
              <p className="bd-estado">O INE não tem valores para esta escolha. Experimente outra categoria{m.dims.length > 2 ? " ou outro território" : ""}.</p>
            ) : vistas ? (
              <Explorador
                key={`${m.codigo}-${JSON.stringify(escolhas)}-${comparar ?? ""}`}
                vistas={vistas}
                eventos={EVENTOS}
                endereco={false}
                tituloGrupo={`${titulo}${dimComparar ? `, por ${dimComparar.nome.toLowerCase()}` : ""}`}
                ligadasIniciais={ligadasIniciais}
              />
            ) : (
              <p className="bd-estado">Os períodos deste indicador (por exemplo, médias de vários anos) não cabem nos gráficos do site: os valores estão na tabela abaixo.</p>
            )}
          </section>
        )}
      </ProvedorDestaque>

      {m && dimTerritorio && valores.tipo === "ok" && ultimo && (
        <section id="territorio" ref={seccaoTerritorio} className="seccao-indicador" aria-labelledby="t-territorio">
          <TituloSeccao id="t-territorio" ler={niveisMapa.length ? "Quanto mais escuro o território, maior o valor. No gráfico ao lado, cada ponto é um território, do valor mais baixo, à esquerda, ao mais alto, à direita. O gráfico de baixo mostra o número de territórios em cada intervalo de valores." : "O comprimento da barra é o valor de cada linha, comparado com o maior da lista. Toque num nome para o ver ao longo do tempo."}>{niveisMapa.length ? tituloMapa : tituloTerritorio}</TituloSeccao>
          {niveisMapa.length > 0 ? (
            <>
              {niveisMapa.length > 1 && (
                <div className="explorar-linha bd-territorio-controlos">
                  <ListaPendente
                    rotulo="Ver"
                    valor={nivelEfetivo ?? ""}
                    onMudar={(v) => setNivelMapa(v as NivelMapa)}
                    opcoes={niveisMapa.map((n) => ({ valor: n, rotulo: n === "concelho" ? "Por concelho" : n === "nuts3" ? "Por sub-região (NUTS III)" : "Por região (NUTS II)" }))}
                  />
                </div>
              )}
              {mapa.tipo === "ok" && mapa.valor ? (
                <>
                  <PorTerritorio key={`${nivelEfetivo}-${JSON.stringify(escolhas)}`} dados={mapa.valor} nome={titulo} />
                  {mapaDaCopia !== null && (
                    <p className="seccao-nota" role="status">
                      Valores da cópia que o Lusómetro guarda do INE{mapaDaCopia ? `, lida a ${new Date(mapaDaCopia).toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric" })}` : ""}.
                    </p>
                  )}
                </>
              ) : mapa.tipo === "erro" ? (
                <Aviso estado={mapa} aoTentar={() => setTentativa((t) => t + 1)} />
              ) : mapa.tipo === "ok" ? (
                <p className="bd-estado">O INE não tem valores suficientes para desenhar o mapa com esta escolha.</p>
              ) : (
                <p className="bd-estado" role="status">A carregar os valores de cada {nivelEfetivo === "concelho" ? "concelho" : "região"}…</p>
              )}
            </>
          ) : (
            <>
              <p className="seccao-nota">
                {nomePeriodo.get(ultimo.periodo)?.nome}, em {nuts ? "todos os territórios que o INE publica" : "todas as categorias"}
                {m.dims.length > 2 && <> ({m.dims.slice(2).map((d) => nomeCategoria(d, escolhas[d.num])).join(", ")})</>}.
              </p>
              {territorios.tipo === "vazio" || territorios.tipo === "a carregar" ? (
                <p className="bd-estado" role="status">A carregar os valores…</p>
              ) : territorios.tipo === "erro" ? (
                <Aviso estado={territorios} aoTentar={verTerritorios} />
              ) : (
                <>
                  <div className="explorar-linha bd-territorio-controlos">
                    {niveisTerritorio.length > 1 && (
                      <ListaPendente
                        rotulo="Nível"
                        valor={nivelT}
                        onMudar={setNivelT}
                        opcoes={[{ valor: "", rotulo: "Todos os níveis" }, ...niveisTerritorio.map((n) => ({ valor: n, rotulo: n }))]}
                      />
                    )}
                    <ListaPendente
                      rotulo="Ordenar"
                      valor={ordemT}
                      onMudar={(v) => setOrdemT(v as "valor" | "nome")}
                      opcoes={[{ valor: "valor", rotulo: "Do maior para o menor" }, { valor: "nome", rotulo: "Por nome" }]}
                    />
                  </div>
                  <div className="tabela-caixa bd-territorios">
                    <table>
                      <thead>
                        <tr><th scope="col">{nuts ? "Território" : dimTerritorio.nome}</th><th scope="col" className="num">Valor</th><th scope="col"><span className="sr-only">Comparação</span></th></tr>
                      </thead>
                      <tbody>
                        {listaTerritorios.map(({ l, nome }) => (
                          <tr key={l.cats[2]}>
                            <th scope="row">
                              <button type="button" className="ligacao-botao" onClick={() => { escolher(2, l.cats[2] ?? ""); document.getElementById("evolucao")?.scrollIntoView({ behavior: "smooth" }); }}>
                                {nome}
                              </button>
                            </th>
                            <td className="num">{l.texto && l.texto !== "x" ? l.texto : "—"}</td>
                            <td className="bd-barra-celula" aria-hidden="true">
                              {l.valor !== null && maximoT > 0 && <span className="bd-barra" style={{ "--w": Math.abs(l.valor) / maximoT } as React.CSSProperties} data-negativo={l.valor < 0 || undefined} />}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </>
          )}
        </section>
      )}

      {m && !freq && linhas.length > 0 && principais.length > 0 && (
        <section id="valores" className="seccao-indicador" aria-labelledby="t-valores">
          <TituloSeccao id="t-valores">Valores</TituloSeccao>
          <p className="seccao-nota">{rotuloPrincipal}, tal como o INE escreve cada valor.</p>
          <div className="tabela-caixa">
            <table>
              <thead>
                <tr><th scope="col">Período</th><th scope="col" className="num">Valor</th><th scope="col">Nota</th></tr>
              </thead>
              <tbody>
                {tabela.map((l) => (
                  <tr key={l.periodo}>
                    <th scope="row">{nomePeriodo.get(l.periodo)?.nome ?? l.periodo}</th>
                    <td className="num">{l.texto && l.texto !== "x" ? l.texto : "—"}</td>
                    <td className="bd-nota-celula">{l.sinalDesc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {m && (
        <section id="ficha" className="seccao-indicador ficha" aria-labelledby="t-ficha">
          <TituloSeccao id="t-ficha">Ficha técnica</TituloSeccao>
          <dl className="ficha-lista">
            <div className="ficha-larga">
              <dt>Fonte</dt>
              <dd><a href={urlNoINE(m.codigo)} rel="noopener">Instituto Nacional de Estatística, {m.nomeCompleto}</a> (indicador {m.codigo}).</dd>
            </div>
            {m.nota && <div className="ficha-larga"><dt>Notas do INE</dt><dd className="bd-notas">{m.nota}</dd></div>}
            {(m.dims.some((d) => d.nome.includes("NUTS")) || versoes.some((v) => v.rotulo.includes("NUTS"))) && (
              <div className="ficha-larga"><dt>Regiões NUTS</dt><dd>{TEXTO_NUTS}</dd></div>
            )}
            {m.dims.filter((d) => d.nota).map((d) => (
              <div key={d.num} className="ficha-larga"><dt>Nota do INE: {d.num === 1 ? "período" : d.nome.charAt(0).toLowerCase() + d.nome.slice(1)}</dt><dd className="bd-notas">{d.nota}</dd></div>
            ))}
            {sinais.length > 0 && (
              <div className="ficha-larga"><dt>Sinais convencionais</dt><dd>{sinais.map(([s, desc]) => `${s}: ${desc}`).join("; ")}.</dd></div>
            )}
            {antes && antes.linhas.length > 0 && (
              <div className="ficha-larga"><dt>Código anterior</dt><dd>Até {antes.periodos[antes.periodos.length - 1].nome}, os valores são os do <a href={urlNoINE(antes.codigo)} rel="noopener">indicador {antes.codigo}</a>, que o INE substituiu por este. Nos períodos publicados com os dois códigos, os valores coincidem.</dd></div>
            )}
            {correcaoINE(m.codigo) && <div className="ficha-larga"><dt>Unidade corrigida</dt><dd>{correcaoINE(m.codigo)!.porque}</dd></div>}
            <div><dt>{correcaoINE(m.codigo) ? "Unidade indicada pelo INE" : "Unidade"}</dt><dd>{m.unidadeINE || "Não indicada"}</dd></div>
            <div><dt>Periodicidade</dt><dd>{m.periodicidade || "Não indicada"}</dd></div>
            <div><dt>Série disponível</dt><dd>{completo!.dims[0].categorias[0]?.nome} a {completo!.dims[0].categorias[completo!.dims[0].categorias.length - 1]?.nome}</dd></div>
            <div><dt>Último valor</dt><dd>{ultimo ? `${nomePeriodo.get(ultimo.periodo)?.nome ?? ultimo.periodo}${provisorio(ultimo) ? " (provisório)" : ""}` : "—"}</dd></div>
            <div><dt>Atualizado pelo INE</dt><dd>{m.atualizado ? dataCurta(m.atualizado) : "o INE não indica"}</dd></div>
            <div><dt>Código do indicador</dt><dd>{m.codigo}</dd></div>
            {primeiroComValor && primeiroComValor !== ultimo && (
              <div><dt>Primeiro valor desta escolha</dt><dd>{nomePeriodo.get(primeiroComValor.periodo)?.nome}</dd></div>
            )}
            {dimsTexto && <div><dt>Dimensões</dt><dd>Período, {dimsTexto}</dd></div>}
          </dl>
          <p className="ficha-nota">Critérios de recolha e apresentação: <Link href="/fontes">Fontes e metodologia</Link>.</p>
        </section>
      )}

      {relacionados.length > 0 && (
        <section className="relacionados" aria-labelledby="relacionados">
          <TituloSeccao id="relacionados">Outros indicadores: {subtema.charAt(0).toLowerCase() + subtema.slice(1)}</TituloSeccao>
          <ListaResumosINE key={codigo} soCopia itens={relacionados.map(({ nome, i }) => ({ c: i[0], t: nome, u: rotuloCodigoPeriodo(i[5]) }))} />
        </section>
      )}
    </article>
  );
}
