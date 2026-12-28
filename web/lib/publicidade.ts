/** Publicidade do Estado: os tipos de data/temas/publicidade-estado.json, a arrumação da página de anúncios e as frases. */
import type { Achado } from "@/components/Analise";

export type TipoMeio = "televisao" | "imprensa" | "radio" | "digital" | "outros";
export interface Campanha {
  /** Mês do relatório (AAAA-MM), entidade, nome, período, total, valor para órgãos regionais e locais e quanto recebeu cada meio. */
  m: string; e: number; n: string; p: string; t: number; r: number | null; l: [number, number][];
}
export interface AnoPub { ano: number; campanhas: number | null; total: number; regional: number | null; televisao: number | null; imprensa: number | null; radio: number | null; digital: number | null; outros: number | null; origem: string; mensal?: boolean; ate?: string }
export interface DadosPublicidade { fonte: string; pagina: string; atualizado: string; ate: string; anos: AnoPub[]; meses: [string, number, number][]; entidades: { nome: string; curto: string }[]; orgaos: { nome: string; tipo: TipoMeio }[]; campanhas: Campanha[] }

export const MEIOS: TipoMeio[] = ["televisao", "imprensa", "radio", "digital", "outros"];
export const NOME_MEIO: Record<TipoMeio, string> = { televisao: "Televisão", imprensa: "Imprensa", radio: "Rádio", digital: "Meios digitais", outros: "Outros" };
export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).replace(/\u00a0| /g, "\u00a0");
export const pct = (v: number, c = 0) => `${num(v, c)}\u00a0%`;
export const curto = (v: number) => (v >= 999500 ? `${num(v / 1e6, 2)}\u00a0M€` : v >= 9950 ? `${num(v / 1000)}\u00a0mil\u00a0€` : `${num(v)}\u00a0€`);
export const extenso = (v: number) => (v >= 1e6 ? `${num(v / 1e6, 1)} milhões de euros` : `${num(v)} euros`);
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const mesLongo = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}`;
export const mesCurto = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1].slice(0, 3)}\u00a0${m.slice(0, 4)}`;

export interface Caixa { k: number; v: number; x: number; y: number; w: number; h: number }
/** O ano ainda não terminou nos relatórios da ERC. */
export const porTerminar = (a: AnoPub) => Boolean(a.ate && !a.ate.endsWith("-12"));
/** Arruma retângulos com área proporcional ao valor, o mais quadrados possível, numa página de l por a. Os valores vêm do maior para o menor. */
export function arrumar(itens: { k: number; v: number }[], l: number, a: number): Caixa[] {
  const soma = itens.reduce((s, x) => s + x.v, 0), r: Caixa[] = []; if (!soma) return r;
  const f = (l * a) / soma; let x = 0, y = 0, w = l, h = a, i = 0;
  const pior = (fila: number[], lado: number) => { const s = fila.reduce((p, q) => p + q, 0), e = s / lado; return Math.max(...fila.map((q) => Math.max(e / (q / e), q / e / e))); };
  while (i < itens.length) {
    const lado = Math.min(w, h), fila = [itens[i].v * f]; let j = i + 1;
    while (j < itens.length && pior([...fila, itens[j].v * f], lado) <= pior(fila, lado)) fila.push(itens[j++].v * f);
    const e = fila.reduce((p, q) => p + q, 0) / lado; let o = 0;
    fila.forEach((q, n) => { const c = q / e; r.push(w >= h ? { ...itens[i + n], x, y: y + o, w: e, h: c } : { ...itens[i + n], x: x + o, y, w: c, h: e }); o += c; });
    if (w >= h) { x += e; w -= e; } else { y += e; h -= e; }
    i = j;
  }
  return r;
}

export function analisePublicidade(d: DadosPublicidade): Achado[] {
  const C = d.campanhas, total = C.reduce((s, c) => s + c.t, 0), por = (f: (c: Campanha) => [number, number][]) => { const m = new Map<number, number>(); for (const c of C) for (const [k, v] of f(c)) m.set(k, (m.get(k) ?? 0) + v); return [...m].sort((a, b) => b[1] - a[1]); };
  const ent = por((c) => [[c.e, c.t]]), org = por((c) => c.l).filter(([k]) => d.orgaos[k].tipo !== "outros"), tv = por((c) => c.l).filter(([k]) => d.orgaos[k].tipo === "televisao").reduce((s, x) => s + x[1], 0), pago = por((c) => c.l).reduce((s, x) => s + x[1], 0);
  const anos = d.anos.filter((a) => !porTerminar(a)), topo = [...anos].sort((a, b) => b.total - a.total)[0], u = d.anos.at(-1)!, g = C.filter((c) => c.t >= 5000 && c.r !== null), sim = g.filter((c) => c.r! / c.t >= 0.2495).length, grande = [...C].sort((a, b) => b.t - a.t)[0];
  return [
    { destaque: String(topo.ano), texto: `Ano com mais publicidade do Estado comunicada à ERC desde 2016: **${extenso(topo.total)}**. ${topo.ano === 2021 ? "Foi o ano das campanhas da pandemia e da vacinação. " : ""}${porTerminar(u) ? `Em ${u.ano}, até ${mesLongo(u.ate!).replace(/ de .*/, "")}, foram ${extenso(u.total)}.` : ""}` },
    { destaque: d.entidades[ent[0][0]].curto, texto: `Entidade com mais publicidade desde 2021 (${d.entidades[ent[0][0]].nome}): **${extenso(ent[0][1])}**, ${pct((ent[0][1] / total) * 100)} do total. Seguem‑se ${d.entidades[ent[1][0]].curto} (${extenso(ent[1][1])}) e ${d.entidades[ent[2][0]].curto} (${extenso(ent[2][1])}).` },
    { destaque: pct((tv / pago) * 100), texto: `do valor das campanhas desde 2021 foi para canais de televisão. Os três meios que mais receberam são **${d.orgaos[org[0][0]].nome}** (${extenso(org[0][1])}), ${d.orgaos[org[1][0]].nome} (${extenso(org[1][1])}) e ${d.orgaos[org[2][0]].nome} (${extenso(org[2][1])}).` },
    { destaque: `${num(sim)} de ${num(g.length)}`, texto: `Campanhas de 5 000 euros ou mais com, pelo menos, **25\u00a0% do valor** em órgãos regionais e locais, a parte que a lei fixa. A conta inclui campanhas no estrangeiro, a que esta regra não se adapta.` },
    { destaque: curto(grande.t), texto: `Valor da maior campanha, «${grande.n}», da entidade ${d.entidades[grande.e].curto}, no relatório de ${mesLongo(grande.m)}. Distribuiu‑se por **${num(grande.l.length)} meios**.` },
    { destaque: num(org.length), texto: `Órgãos de comunicação social que receberam publicidade do Estado desde 2021. Os **dez que mais receberam** ficaram com ${pct((org.slice(0, 10).reduce((s, x) => s + x[1], 0) / pago) * 100)} do valor.` },
  ];
}
