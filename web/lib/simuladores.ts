/**
 * Dados dos simuladores, lidos na compilação: a inflação do INE (as mesmas séries das páginas dos
 * indicadores, atualizadas pelo pipeline) e as taxas de IMI da Autoridade Tributária
 * (data/imi/taxas.json, gerado por `python -m pipeline imi`).
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { lerSerie } from "./dados";
import type { AnoIpc, TaxaImi } from "./simuladoresCalc";

/** Primeiro ano do simulador de poder de compra. */
export const PRIMEIRO_ANO_IPC = 2000;

export interface DadosInflacao {
  anos: AnoIpc[];
  fonte: { citacao: string; url: string };
}

/**
 * Taxas de variação média anual do IPC (valor de dezembro da média dos últimos 12 meses) e taxas
 * homólogas de dezembro, de 2000 até ao último ano completo publicado pelo INE.
 */
export function dadosInflacao(): DadosInflacao | null {
  const media = lerSerie("pt.precos.ipc.media12");
  if (!media) return null;
  const homologa = lerSerie("pt.precos.ipc.homologa");
  const dez = new Map((homologa?.observacoes ?? []).filter((o) => o.periodo.endsWith("-12") && o.valor !== null).map((o) => [Number(o.periodo.slice(0, 4)), o.valor as number]));
  const anos: AnoIpc[] = media.observacoes
    .filter((o) => o.periodo.endsWith("-12") && o.valor !== null && Number(o.periodo.slice(0, 4)) >= PRIMEIRO_ANO_IPC)
    .map((o) => {
      const ano = Number(o.periodo.slice(0, 4));
      return { ano, media: o.valor as number, dezembro: dez.get(ano) ?? null };
    })
    .sort((a, b) => a.ano - b.ano);
  if (!anos.length) return null;
  return {
    anos,
    fonte: { citacao: media.fonte.citacao ?? "Instituto Nacional de Estatística, Índice de preços no consumidor", url: media.fonte.url ?? "https://www.ine.pt" },
  };
}

export interface DadosImi {
  fonte: string;
  url: string;
  ultima_verificacao: string;
  atualizado_em: string;
  /** ano → código do concelho (DTMN) → taxas */
  anos: Record<string, Record<string, TaxaImi>>;
}

export function dadosImi(): DadosImi | null {
  const f = path.join(process.cwd(), "..", "data", "imi", "taxas.json");
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosImi) : null;
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const mesPorExtenso = (p: string) => `${MESES[Number(p.slice(5, 7)) - 1]} de ${p.slice(0, 4)}`;

/** Euribor (média mensal, BCE) e taxa média dos novos créditos à habitação (Banco de Portugal), os últimos valores. */
export function dadosCredito() {
  const prazos = [
    { prazo: "3", nome: "Euribor a 3 meses", slug: "zona-euro.juros.euribor-3m" },
    { prazo: "6", nome: "Euribor a 6 meses", slug: "zona-euro.juros.euribor-3m.euribor6md_" },
    { prazo: "12", nome: "Euribor a 12 meses", slug: "zona-euro.juros.euribor-3m.euribor1yd_" },
  ];
  const euribor = prazos.flatMap((p) => {
    const s = lerSerie(p.slug);
    const o = [...(s?.observacoes ?? [])].reverse().find((x) => x.valor !== null);
    return o ? [{ prazo: p.prazo, nome: p.nome, valor: Math.round((o.valor as number) * 1000) / 1000, periodo: o.periodo, url: s!.fonte.url ?? "" }] : [];
  });
  const novos = lerSerie("pt.habitacao.taxa-credito-novos");
  const o = [...(novos?.observacoes ?? [])].reverse().find((x) => x.valor !== null);
  return {
    euribor,
    mesEuribor: euribor[0] ? mesPorExtenso(euribor[0].periodo) : "",
    referencia: o ? { valor: o.valor as number, periodo: mesPorExtenso(o.periodo), texto: "a taxa média dos novos créditos à habitação", url: novos!.fonte.url ?? "" } : null,
  };
}

/** Limites dos decis (e dos percentis 95 e 99) do rendimento por adulto equivalente, num ano do inquérito. */
export interface AnoDecis {
  /** Ano do inquérito (EU-SILC); os rendimentos são os do ano anterior. */
  ano: number;
  /** Limites superiores do 1.º ao 9.º decil, em euros por ano. */
  limites: number[];
  p95: number | null;
  p99: number | null;
  provisorio: boolean;
}

export interface DadosDecis {
  anos: AnoDecis[];
  /** Data em que o Eurostat atualizou a tabela. */
  atualizado: string;
}

/**
 * Os limites dos decis do rendimento monetário líquido equivalente em Portugal, do Eurostat
 * (ilc_di01, "top cut-off point" em euros), da cópia guardada pelo pipeline em
 * data/eurostat/ilc_di01.json (python -m pipeline eurostat). Só os anos com os nove limites.
 */
export function dadosDecis(): DadosDecis | null {
  const f = path.join(process.cwd(), "..", "data", "eurostat", "ilc_di01.json");
  if (!existsSync(f)) return null;
  const c = JSON.parse(readFileSync(f, "utf-8")) as {
    atualizado: string;
    dimensoes: { id: string; categorias: [string, string][] }[];
    valores: (number | null)[] | Record<string, number>;
    estados: Record<string, string>;
  };
  const dims = c.dimensoes;
  const pos = (id: string, codigo: string) => dims.find((d) => d.id === id)?.categorias.findIndex((x) => x[0] === codigo) ?? -1;
  const indice = (coords: Record<string, string>): number | null => {
    let n = 0;
    for (const d of dims) {
      const p = d.categorias.length === 1 ? 0 : pos(d.id, coords[d.id]);
      if (p < 0) return null;
      n = n * d.categorias.length + p;
    }
    return n;
  };
  const valor = (n: number | null): number | null => {
    if (n === null) return null;
    const v = Array.isArray(c.valores) ? c.valores[n] : c.valores[String(n)];
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  };
  const tempos = dims.find((d) => d.id === "time")?.categorias.map((x) => x[0]) ?? [];
  const anos: AnoDecis[] = [];
  for (const t of tempos) {
    const base = { geo: "PT", time: t, statinfo: "TC", unit: "EUR", freq: "A" };
    const idx = (q: string) => indice({ ...base, quant_inc: q });
    const limites = ["D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9"].map((q) => valor(idx(q)));
    if (limites.some((v) => v === null)) continue;
    // Os limites têm de subir de decil para decil (senão a tabela está incompleta ou mal lida)
    if (limites.some((v, k) => k > 0 && (v as number) <= (limites[k - 1] as number))) continue;
    const provisorio = ["D1", "D5", "D9"].some((q) => (c.estados[String(idx(q))] ?? "").includes("p"));
    anos.push({ ano: Number(t), limites: limites as number[], p95: valor(idx("P95")), p99: valor(idx("P99")), provisorio });
  }
  if (!anos.length) return null;
  return { anos: anos.sort((a, b) => a.ano - b.ano), atualizado: c.atualizado };
}

export interface DadosDiaFiscal {
  /** IVA cobrado por cada 100 € de consumo final, no último ano com os dois valores. */
  iva: { valor: number; ano: string; receita: number; consumo: number; urlReceita: string; urlConsumo: string } | null;
  /** Taxa de poupança bruta das famílias (Eurostat). */
  poupanca: { valor: number; ano: string; url: string } | null;
  /** Parte dos impostos no preço de cada combustível (Weekly Oil Bulletin), na última semana. */
  combustiveis: { gasolina: number; gasoleo: number; semana: string; precoGasolina: number; precoGasoleo: number } | null;
  /** Carga fiscal do país (impostos e contribuições em % do PIB). */
  cargaFiscal: { valor: number; ano: string } | null;
}

function ultimo(id: string) {
  const s = lerSerie(id);
  const o = [...(s?.observacoes ?? [])].reverse().find((x) => x.valor !== null);
  return s && o ? { valor: o.valor as number, periodo: o.periodo, url: s.fonte.url ?? "" } : null;
}

/** Dados oficiais para os valores de partida do simulador «Até que dia trabalho para o Estado». */
export function dadosDiaFiscal(): DadosDiaFiscal {
  const receita = lerSerie("simulador.iva-receita");
  const consumo = lerSerie("simulador.consumo-final");
  let iva: DadosDiaFiscal["iva"] = null;
  if (receita && consumo) {
    const c = new Map(consumo.observacoes.filter((o) => o.valor !== null).map((o) => [o.periodo, o.valor as number]));
    const r = [...receita.observacoes].reverse().find((o) => o.valor !== null && c.has(o.periodo));
    if (r) {
      const cons = c.get(r.periodo)!;
      iva = { valor: Math.round(((r.valor as number) / cons) * 1000) / 10, ano: r.periodo, receita: r.valor as number, consumo: cons, urlReceita: receita.fonte.url ?? "", urlConsumo: consumo.fonte.url ?? "" };
    }
  }
  const p = ultimo("simulador.taxa-poupanca");
  const gC = ultimo("pt.energia.gasolina");
  const gS = ultimo("pt.energia.gasolina-sem-impostos");
  const dC = ultimo("pt.energia.gasoleo");
  const dS = ultimo("pt.energia.gasoleo-sem-impostos");
  const combustiveis = gC && gS && dC && dS && gC.periodo === gS.periodo && dC.periodo === dS.periodo
    ? { gasolina: 1 - gS.valor / gC.valor, gasoleo: 1 - dS.valor / dC.valor, semana: gC.periodo, precoGasolina: gC.valor, precoGasoleo: dC.valor }
    : null;
  const cf = ultimo("pt.financas.carga-fiscal");
  return {
    iva,
    poupanca: p ? { valor: Math.round(p.valor * 10) / 10, ano: p.periodo, url: p.url } : null,
    combustiveis,
    cargaFiscal: cf ? { valor: cf.valor, ano: cf.periodo } : null,
  };
}

export interface ReferenciaTaxa { valor: number; periodo: string; url: string }

/** Valores de partida do simulador de investimento: juros dos depósitos, das OT e a inflação. */
export function dadosInvestimento(): { depositos: ReferenciaTaxa | null; ot: ReferenciaTaxa | null; inflacao: ReferenciaTaxa | null } {
  const ref = (id: string): ReferenciaTaxa | null => {
    const u = ultimo(id);
    return u ? { valor: Math.round(u.valor * 100) / 100, periodo: mesPorExtenso(u.periodo), url: u.url } : null;
  };
  return { depositos: ref("pt.banca.taxa-depositos"), ot: ref("pt.financas.juro-ot-10a"), inflacao: ref("pt.precos.ipc.media12") };
}
