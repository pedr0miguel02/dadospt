/**
 * Quantos indicadores tem o site: os que têm página própria e os do INE, do Eurostat, do Banco de
 * Portugal e de outras fontes que se abrem na página genérica (um por grupo, como nas listas).
 * Lido na compilação.
 */
import "server-only";

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { CONFIG, urlIndicadorBP, urlNoBPstat } from "./bportugal";
import { catalogoFontes, itensBPortugal, itensFontes } from "./catalogoBPortugal";
import { itensEurostat } from "./catalogoEurostat";
import { catalogoINE, itensINEForaDoSite, numeroForaDoSite, numeroForaDoSitePorTema } from "./catalogoIne";
import { frequenciaDoPeriodo, urlIndicadorEU } from "./eurostat";
import { anoDoCodigo, rotuloCodigoPeriodo, urlIndicador } from "./ine";
import { fimDe, NOMES_FREQ, periodoCurto } from "./periodos";
import type { Frequencia } from "./tipos";
import { FONTES_DO_SITE, numerosDoSite, paginas, type NumerosSite } from "./dados";

const raiz = () => (process.env.DADOS_DIR ? path.resolve(process.env.DADOS_DIR, "..") : path.resolve(process.cwd(), ".."));

export function totalIndicadores(): number {
  return paginas().length + numeroForaDoSite() + itensEurostat().length + itensBPortugal().length + itensFontes().length;
}

/** Indicadores de cada tema, como nas páginas dos temas. */
export function totalPorTema(): Record<string, number> {
  const porTema: Record<string, number> = {};
  const somar = (t: string, k: number) => { porTema[t] = (porTema[t] ?? 0) + k; };
  for (const { ficheiro } of paginas()) somar(ficheiro.tema, 1);
  for (const [t, k] of Object.entries(numeroForaDoSitePorTema())) somar(t, k);
  for (const i of [...itensEurostat(), ...itensBPortugal(), ...itensFontes()]) somar(i.tema, 1);
  return porTema;
}

/** Valores oficiais guardados nas cópias (INE, Eurostat, Banco de Portugal e outras fontes). */
function valoresDasCopias(): number {
  let n = 0;
  const ler = (pasta: string, contar: (d: Record<string, unknown>) => number) => {
    const dir = path.resolve(raiz(), "data", pasta);
    if (!existsSync(dir)) return;
    for (const f of readdirSync(dir)) {
      if (!f.endsWith(".json")) continue;
      try { n += contar(JSON.parse(readFileSync(path.join(dir, f), "utf-8"))); } catch { /* cópia ilegível: não conta */ }
    }
  };
  const pontos = (d: Record<string, unknown>) => (Array.isArray(d.pontos) ? d.pontos.filter((p) => Array.isArray(p) && p[1] !== null).length : 0);
  ler("bportugal", pontos);
  ler("fontes", pontos);
  ler("eurostat", (d) => {
    const estados = (d.estados ?? {}) as Record<string, string>;
    const valores = d.valores as (number | null)[] | Record<string, number | null> | undefined;
    const pares: [string, number | null][] = Array.isArray(valores) ? valores.map((v, k) => [String(k), v]) : Object.entries(valores ?? {});
    return pares.filter(([k, v]) => v !== null && !/^[efi]/i.test(estados[k] ?? "")).length;
  });
  ler("ine", (d) => {
    let c = 0;
    for (const bloco of (d.valores as { Dados?: Record<string, { valor?: string }[]> }[] | undefined) ?? []) {
      for (const linhas of Object.values(bloco.Dados ?? {})) for (const l of linhas) if (l.valor !== undefined && l.valor !== "" && !Number.isNaN(Number(l.valor))) c++;
    }
    return c;
  });
  return n;
}

/** Indicadores que só aparecem em páginas de comparação: os do Banco Mundial (Portugal no mundo) e os regionais do Eurostat (Regiões portuguesas na Europa). */
function indicadoresDeComparacao(): { fonte: string; n: number; href: string; pagina: string }[] {
  const ler = (f: string): number => {
    try { return ((JSON.parse(readFileSync(path.resolve(raiz(), "data", "paises", f), "utf-8")) as { indicadores?: unknown[] }).indicadores ?? []).length; } catch { return 0; }
  };
  return [
    { fonte: "Banco Mundial", n: ler("mundo.json"), href: "/mundo", pagina: "Portugal no mundo" },
    { fonte: "Eurostat", n: ler("regioes.json"), href: "/europa/regioes", pagina: "Regiões portuguesas na Europa" },
  ].filter((x) => x.n > 0);
}

/** Os números do site (página Sobre), com todos os indicadores, por fonte e por tema. */
export function numerosCompletos(): NumerosSite {
  const n = numerosDoSite();
  const porFonte = new Map(n.porFonte.map((f) => [f.id, f.n]));
  const somar = (id: string, k: number) => porFonte.set(id, (porFonte.get(id) ?? 0) + k);
  somar("INE", numeroForaDoSite());
  somar("Eurostat", itensEurostat().length);
  somar("Banco de Portugal", itensBPortugal().length);
  const cat = catalogoFontes();
  for (const i of itensFontes()) somar(String((cat.indicadores[i.c] as { entidade?: string } | undefined)?.entidade ?? ""), 1);
  const comparacao = indicadoresDeComparacao();
  for (const c of comparacao) somar(c.fonte, c.n);
  const porTema = totalPorTema();
  return {
    ...n,
    indicadores: totalIndicadores(),
    valores: n.valores + valoresDasCopias(),
    porFonte: FONTES_DO_SITE.map((f) => ({ ...f, n: porFonte.get(f.id) ?? 0 })).filter((f) => f.n > 0).sort((a, b) => b.n - a.n),
    porTema,
    comparacao,
  };
}

/** Uma linha da tabela de estado da página de metodologia (ver components/TabelaFontes.tsx). */
export interface LinhaEstado {
  href: string;
  nome: string;
  tema: string;
  fonte: string;
  url: string | null;
  freq: Frequencia | null;
  periodicidade: string;
  ultimoPeriodo: string;
  chavePeriodo: string;
  publicado: string | null;
  verificado: string | null;
  estado: string;
}

const PERIODICIDADE_INE: Record<string, Frequencia> = { Anual: "anual", Mensal: "mensal", Trimestral: "trimestral", Semestral: "semestral", Semanal: "semanal", "Mensal acumulado": "mensal" };

function lerCopia(pasta: string, codigo: string): Record<string, unknown> | null {
  const f = path.resolve(raiz(), "data", pasta, `${codigo}.json`);
  if (!existsSync(f)) return null;
  try { return JSON.parse(readFileSync(f, "utf-8")) as Record<string, unknown>; } catch { return null; }
}

/**
 * O estado de cada indicador sem página própria, a partir da cópia guardada no site: periodicidade,
 * último período, data de publicação na fonte e da última leitura.
 */
export function linhasDasCopias(): LinhaEstado[] {
  const r: LinhaEstado[] = [];
  const catINE = catalogoINE();
  const entradas = new Map(catINE.indicadores.map((e) => [e[0], e]));
  for (const i of itensINEForaDoSite()) {
    const c = lerCopia("ine", i.c);
    const meta = (c?.meta ?? {}) as { Periodic?: string; DataUltimaAtualizacao?: string; Dimensoes?: { Categoria_Dim?: Record<string, { categ_dsg: string; categ_ord: string }[]>[] } };
    const periodos = (meta.Dimensoes?.Categoria_Dim ?? []).flatMap((g) => g.Dim_Num1 ?? []).sort((a, b) => a.categ_ord.localeCompare(b.categ_ord));
    const ult = periodos[periodos.length - 1];
    const ord = ult?.categ_ord ?? "";
    // Sem cópia guardada (ainda por fazer), a página lê os valores no INE quando abre: os dados vêm do catálogo do INE
    const e = entradas.get(i.c);
    const periodicidade = meta.Periodic ?? (e ? catINE.periodicidades[e[3]] : "") ?? "";
    const anoE = e ? anoDoCodigo(e[5]) : 0;
    r.push({
      href: urlIndicador(i.c), nome: i.t, tema: i.tema, fonte: "INE", url: `https://www.ine.pt/xurl/indx/${i.c}/PT`,
      freq: PERIODICIDADE_INE[periodicidade] ?? null, periodicidade,
      ultimoPeriodo: ult?.categ_dsg ?? (e ? rotuloCodigoPeriodo(e[5]) : "sem data"),
      chavePeriodo: /^\d{8}$/.test(ord) ? `${ord.slice(0, 4)}-${ord.slice(4, 6)}-${ord.slice(6, 8)}` : anoE ? `${anoE}-12-31` : "",
      publicado: meta.DataUltimaAtualizacao ?? (e?.[6] || null), verificado: typeof c?.lido === "string" ? c.lido : null,
      estado: c?.erro ? "validacao_falhou" : "ok",
    });
  }
  for (const i of itensEurostat()) {
    const c = lerCopia("eurostat", i.c);
    const tempo = ((c?.dimensoes ?? []) as { id: string; categorias: [string, string][] }[]).find((d) => d.id === "time")?.categorias ?? [];
    const p = tempo[tempo.length - 1]?.[0] ?? "";
    const freq = frequenciaDoPeriodo(p);
    r.push({
      href: urlIndicadorEU(i.c), nome: i.t, tema: i.tema, fonte: "Eurostat", url: `https://ec.europa.eu/eurostat/databrowser/view/${String(c?.fonte ?? i.c)}/default/table?lang=pt`,
      freq, periodicidade: freq ? NOMES_FREQ[freq] : "", ultimoPeriodo: p && freq ? periodoCurto(p, freq) : "sem data",
      chavePeriodo: p && freq ? new Date(fimDe(p, freq)).toISOString() : "",
      publicado: typeof c?.atualizado === "string" ? c.atualizado : null, verificado: typeof c?.lido === "string" ? c.lido : null, estado: c ? "ok" : "validacao_falhou",
    });
  }
  const cat = catalogoFontes();
  for (const [pasta, itens] of [["bportugal", itensBPortugal()], ["fontes", itensFontes()]] as const) {
    for (const i of itens) {
      const c = lerCopia(pasta, i.c);
      const freq = (c?.freq as Frequencia | undefined) ?? null;
      const pontos = (c?.pontos ?? []) as [string, number][];
      const p = pontos[pontos.length - 1]?.[0] ?? "";
      const entidade = pasta === "bportugal" ? "Banco de Portugal" : String((cat.indicadores[i.c] as { entidade?: string } | undefined)?.entidade ?? c?.entidade ?? "");
      r.push({
        href: pasta === "bportugal" ? urlIndicadorBP(i.c) : CONFIG.fontes.pagina(i.c), nome: i.t, tema: i.tema, fonte: entidade,
        url: pasta === "bportugal" ? urlNoBPstat(i.c) : typeof c?.url === "string" ? c.url : null,
        freq, periodicidade: freq ? NOMES_FREQ[freq] : "", ultimoPeriodo: p && freq ? periodoCurto(p, freq) : "sem data",
        chavePeriodo: p && freq ? new Date(fimDe(p, freq)).toISOString() : "",
        publicado: typeof c?.atualizado === "string" ? c.atualizado : null, verificado: typeof c?.lido === "string" ? c.lido : null, estado: c ? "ok" : "validacao_falhou",
      });
    }
  }
  return r;
}
