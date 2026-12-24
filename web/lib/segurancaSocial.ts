/**
 * A Segurança Social em cada concelho (página /seguranca-social): os indicadores do INE com valores
 * por concelho (dados do Instituto de Informática da Segurança Social), no período mais recente.
 * Lê as cópias de data/mapas/pt.protecao-social.*.json, as mesmas das páginas dos indicadores.
 */
import { lerMapa, lerSerie } from "./dados";

export interface IndicadorSS {
  id: string;
  slug: string;
  /** Nome curto, para os botões e as fichas. */
  curto: string;
  /** O que se mede, numa frase (com a unidade). */
  nome: string;
  unidade: string;
  casas: number;
  periodo: string;
  /** Valor do país no período (o total ou a média nacional, como o INE o publica). */
  total: number | null;
  /** true: taxa, média ou rácio, que se compara entre concelhos; false: número de beneficiários. */
  taxa: boolean;
  valores: Record<string, number>;
}

const LISTA: { id: string; slug: string; curto: string; taxa: boolean }[] = [
  { id: "pt.protecao-social.rsi", slug: "beneficiarios-do-rsi", curto: "Rendimento social de inserção", taxa: true },
  { id: "pt.protecao-social.pensao-media", slug: "pensao-media", curto: "Pensão média", taxa: true },
  { id: "pt.protecao-social.valor-subsidio-desemprego", slug: "valor-medio-do-subsidio-de-desemprego", curto: "Subsídio de desemprego", taxa: true },
  { id: "pt.protecao-social.duracao-subsidio-doenca", slug: "duracao-do-subsidio-de-doenca", curto: "Baixa por doença", taxa: true },
  { id: "pt.protecao-social.licenca-pai-mae", slug: "licenca-parental-dos-pais-face-a-das-maes", curto: "Licença dos pais", taxa: true },
  { id: "pt.protecao-social.abono-familia", slug: "abono-de-familia", curto: "Abono de família", taxa: false },
  { id: "pt.protecao-social.psi", slug: "prestacao-social-para-a-inclusao", curto: "Prestação social para a inclusão", taxa: false },
  { id: "pt.protecao-social.subsidio-doenca", slug: "beneficiarios-do-subsidio-de-doenca", curto: "Subsídio de doença", taxa: false },
  { id: "pt.protecao-social.licenca-parental", slug: "beneficiarios-da-licenca-parental", curto: "Licença parental inicial", taxa: false },
];

export function dadosSeguranca(): IndicadorSS[] {
  const r: IndicadorSS[] = [];
  for (const x of LISTA) {
    const m = lerMapa(x.id);
    if (!m || m.nivel !== "concelho" || !m.periodos.length) continue;
    const periodo = m.periodos[m.periodos.length - 1];
    const valores = m.valores[periodo] ?? {};
    if (Object.keys(valores).length < 250) continue;
    const s = lerSerie(x.id);
    r.push({
      id: x.id,
      slug: x.slug,
      curto: x.curto,
      nome: m.nome ?? s?.nome ?? x.curto,
      unidade: m.unidade,
      casas: m.casas,
      periodo,
      total: m.total[periodo] ?? null,
      taxa: x.taxa,
      valores,
    });
  }
  return r;
}

/** A evolução de cada indicador, no país e em cada concelho (app/dados/seguranca.json). */
export interface EvolucaoSS { p: string[]; t: (number | null)[]; v: Record<string, (number | null)[]> }
export function evolucaoSeguranca(): Record<string, EvolucaoSS> {
  return Object.fromEntries(LISTA.flatMap(({ id }) => {
    const m = lerMapa(id); if (!m) return [];
    const p = m.periodos.filter((x) => Object.keys(m.valores[x] ?? {}).length > 250), v: Record<string, (number | null)[]> = {};
    for (const c of Object.keys(m.valores[p[p.length - 1]] ?? {})) v[c] = p.map((x) => m.valores[x]?.[c] ?? null);
    return [[id, { p, t: p.map((x) => m.total[x] ?? null), v }]];
  }));
}

/** Quantas pessoas recebem cada prestação, em milhares, desde 1990 (uma pessoa pode receber mais do que uma: não se somam). */
export interface PrestacaoSS { id: string; nome: string; slug: string; cor: string; v: (number | null)[] }
const PRESTACOES: [string, string, string, string, number?][] = [
  ["pensionistas", "Pensões", "pensionistas", "#ffc72e"], ["subsidio-doenca", "Subsídio de doença", "beneficiarios-do-subsidio-de-doenca", "#f2593d"],
  ["abono-familia", "Abono de família", "abono-de-familia", "#8db6fa"], ["subsidio-desemprego", "Subsídio de desemprego", "beneficiarios-do-subsidio-de-desemprego", "#1764f2"],
  ["csi", "Complemento para idosos", "complemento-solidario-para-idosos", "#74d9c3"], ["rsi", "Rendimento social de inserção", "beneficiarios-do-rsi", "#ff9f85"],
  ["licenca-parental", "Licença parental", "beneficiarios-da-licenca-parental", "#f6b7cf"], ["psi", "Prestação para a inclusão", "prestacao-social-para-a-inclusao", "#b9a5f5"],
  ["layoff", "Layoff", "trabalhadores-em-layoff", "#ffffff", 1000],
];
export function prestacoesSeguranca(): { anos: string[]; lista: PrestacaoSS[] } {
  const series = PRESTACOES.flatMap(([id, nome, slug, cor, div]) => { const s = lerSerie(`pt.protecao-social.${id}`); return s ? [{ id, nome, slug: s.slug ?? slug, cor, m: new Map(s.observacoes.filter((o) => o.valor !== null).map((o) => [o.periodo, (o.valor as number) / (div ?? 1)])) }] : []; });
  const anos = [...new Set(series.flatMap((s) => [...s.m.keys()]))].sort();
  return { anos, lista: series.map(({ m, ...s }) => ({ ...s, v: anos.map((a) => m.get(a) ?? null) })) };
}

/** Três medidas que se leem em cada cem: euros, dias e pessoas. */
export function emCemSeguranca(): { id: string; anos: string[]; v: number[] }[] {
  return ["pt.protecao-social.despesa", "pt.protecao-social.licenca-pai-mae", "pt.populacao.dependencia-idosos"].flatMap((id) => { const l = lerSerie(id)?.observacoes.filter((o) => o.valor !== null) ?? []; return l.length ? [{ id, anos: l.map((o) => o.periodo), v: l.map((o) => o.valor as number) }] : []; });
}
