/** Partidos nos noticiários: os tipos de data/temas/partidos-tv.json (transcrito dos relatórios da ERC) e as contas da página. */
import type { Achado } from "@/components/Analise";

/** Uma formação num canal: nome na ERC, grupo, presenças ou referências e segundos das notícias em que aparece. */
export type Linha = [nome: string, grupo: string, presencas: number, segundos: number];
export interface Campanha { id: string; nome: string; periodo: string; linhas: string[]; canais: Record<string, [number, number[]]> }
export interface DadosTv { fonte: string; pagina: string; ordem: string[]; anos: Record<string, Record<string, Linha[]>>; campanhas: Campanha[]; entrevistas: { ano: number; canais: string[]; linhas: [string, number, number][]; aprox: string[] }; relatorios: Record<string, string> }

/** Os canais com o nome que têm hoje: a RTP3, como os relatórios até 2025 a escrevem, é a RTP Notícias desde 12 de outubro de 2025. */
const HOJE: Record<string, string> = { RTP3: "RTP Notícias", "RTP3/RTP Notícias": "RTP Notícias" };
const chaves = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [HOJE[k] ?? k, v])) as Record<string, T>;
export const comNomesDeHoje = (d: DadosTv): DadosTv => ({
  ...d, anos: Object.fromEntries(Object.entries(d.anos).map(([a, l]) => [a, chaves(l)])), campanhas: d.campanhas.map((c) => ({ ...c, canais: chaves(c.canais) })), entrevistas: { ...d.entrevistas, canais: d.entrevistas.canais.map((c) => HOJE[c] ?? c) },
});

export interface Formacao { id: string; nome: string; curto: string; cor: string }
export const FORMACOES: Record<string, Formacao> = {
  PSD: { id: "PSD", nome: "PSD", curto: "PSD", cor: "var(--p-psd)" }, AD: { id: "AD", nome: "AD (coligação do PSD e do CDS‑PP)", curto: "AD", cor: "var(--p-psd)" }, CH: { id: "CH", nome: "Chega", curto: "CH", cor: "var(--p-ch)" }, PS: { id: "PS", nome: "PS", curto: "PS", cor: "var(--p-ps)" },
  IL: { id: "IL", nome: "Iniciativa Liberal", curto: "IL", cor: "var(--p-il)" }, L: { id: "L", nome: "Livre", curto: "L", cor: "var(--p-livre)" }, PCP: { id: "PCP", nome: "PCP e CDU", curto: "PCP", cor: "var(--p-cdu)" }, "CDS-PP": { id: "CDS-PP", nome: "CDS‑PP", curto: "CDS", cor: "var(--p-cds)" },
  BE: { id: "BE", nome: "Bloco de Esquerda", curto: "BE", cor: "var(--p-be)" }, PAN: { id: "PAN", nome: "PAN", curto: "PAN", cor: "var(--p-pan)" }, JPP: { id: "JPP", nome: "JPP", curto: "JPP", cor: "var(--p-jpp)" },
  gov: { id: "gov", nome: "Governo", curto: "Governo", cor: "var(--ptv-gov)" }, pr: { id: "pr", nome: "Presidente da República", curto: "Presidente", cor: "var(--ptv-pr)" },
};
/** Os partidos pela ordem do número de deputados eleitos em 2025; a AD só existe nos relatórios de 2025. */
export const ordemPartidos = (d: Pick<DadosTv, "ordem">, comAD: boolean) => d.ordem.flatMap((p) => (p === "PSD" && comAD ? ["PSD", "AD"] : [p]));
export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).replace(/\u00a0| /g, "\u00a0");
export const pct = (v: number, c = 1) => `${num(v, c)}\u00a0%`;
export const horas = (s: number) => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${num(h)}\u00a0h${m ? ` ${m}\u00a0min` : ""}` : `${m}\u00a0min`; };

export interface Soma { n: number; s: number }
/** Presenças e segundos de cada grupo num canal (ou em vários). */
export function somar(listas: Linha[][]): { g: Record<string, Soma>; n: number; s: number } {
  const g: Record<string, Soma> = {}; let n = 0, s = 0;
  for (const l of listas) for (const [, k, a, b] of l) { const x = (g[k] ??= { n: 0, s: 0 }); x.n += a; x.s += b; n += a; s += b; }
  return { g, n, s };
}

export function analiseTv(d: DadosTv): Achado[] {
  const anos = Object.keys(d.anos).sort(), u = anos.at(-1)!, t = somar(Object.values(d.anos[u])), a = somar(Object.values(d.anos[anos[0]])), parte = (x: typeof t, k: string) => ((x.g[k]?.n ?? 0) / x.n) * 100;
  const canais = Object.entries(d.anos[u]).map(([c, l]) => ({ c, ...somar([l]) })), gov = canais.map((x) => ({ c: x.c, v: parte(x, "gov") })).sort((x, y) => y.v - x.v), part = d.ordem.map((p) => ({ p, n: t.g[p]?.n ?? 0 })).sort((x, y) => y.n - x.n), soma = part.reduce((s, x) => s + x.n, 0) + (t.g.AD?.n ?? 0);
  const cand = t.g.can?.n ?? 0, leg = d.campanhas.find((c) => c.id === "leg2025")!, col = (k: number) => Object.values(leg.canais).map(([, v]) => v[k]), min = (l: number[]) => Math.min(...l), max = (l: number[]) => Math.max(...l);
  return [
    { destaque: pct(parte(t, "gov"), 0), texto: `das presenças nos noticiários de horário nobre dos ${canais.length} canais analisados em ${u} são do **Governo**. Em ${anos[0]} eram ${pct(parte(a, "gov"), 0)}. A percentagem vai de ${pct(gov.at(-1)!.v, 0)} na ${gov.at(-1)!.c} a ${pct(gov[0].v, 0)} na ${gov[0].c}.` },
    { destaque: num(soma), texto: `Presenças dos partidos com deputados em ${u}. As mais frequentes foram as do **${FORMACOES[part[0].p].nome}** (${num(part[0].n)}), do ${FORMACOES[part[1].p].nome} (${num(part[1].n)}) e do ${FORMACOES[part[2].p].nome} (${num(part[2].n)}).` },
    { destaque: pct(parte(t, "pr"), 0), texto: `Peso do Presidente da República nas presenças de ${u}, com **${num(t.g.pr.n)}**. Em ${anos[0]} era de ${pct(parte(a, "pr"), 0)}.` },
    { destaque: num(cand), texto: `Presenças de candidatos presidenciais em ${u}, contadas à parte dos partidos. A eleição foi a 18 de janeiro de 2026 e a **pré‑campanha** começou no ano anterior.` },
    { destaque: `${num(min(col(0)), 1)} a ${pct(max(col(0)))}`, texto: `Percentagem das presenças da AD na campanha das legislativas de 2025, do canal mais baixo ao mais alto. A do PS foi de **${num(min(col(2)), 1)} a ${pct(max(col(2)))}** e a do Chega de ${num(min(col(1)), 1)} a ${pct(max(col(1)))}.` },
    { destaque: num(d.entrevistas.linhas.reduce((s, x) => s + x[1], 0)), texto: `Entrevistas a membros do Governo e a representantes dos partidos com deputados em ${d.entrevistas.ano}, em nove canais. As entrevistas a candidatos presidenciais não estão incluídas.` },
  ];
}
