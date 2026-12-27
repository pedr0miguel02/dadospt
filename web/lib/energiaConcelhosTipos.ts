/** Eletricidade em cada concelho (E-REDES, data/temas/energia-concelhos.json): tipos e contas partilhadas pelas páginas. Sem módulos do servidor. */
export interface EnergiaLugar {
  /** Consumo em baixa tensão por dia de cada mês do ano, média de cinco anos: 100 é a média do ano. */
  i: number[];
  /** Consumo médio por dia no mesmo período, em MWh. */
  d: number;
  /** Consumo por dia em cada mês desde o início da série, em MWh. */
  l: number[];
  /** Instalações de autoconsumo no fim de cada mês, e quantas são por 100 contratos. */
  s: number[]; r: number[];
  /** Potência instalada no último mês, em kW, e contratos ativos. */
  w: number; k: number;
  /** Pontos de ligação para carregar veículos em cada trimestre, e por 10 mil habitantes. */
  p: number[]; h: number[];
  /** Minutos e número de interrupções por cliente em cada ano. */
  m: number[]; f: number[];
}
export interface CalendarioEnergia {
  /** Os cinco anos da média («2021 a 2025»), o primeiro mês do consumo, o primeiro mês do autoconsumo, os trimestres e os anos das interrupções. */
  tipico: [number, number]; consumo: string; autoconsumo: string; postos: string[]; cortes: number[]; populacao: string;
}
export type EnergiaConcelhos = Record<string, EnergiaLugar>;
export const PT = "PT", FONTE_EREDES = "E‑REDES, Portal de Dados Abertos";
export const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const LETRA_MES = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).replace(/\u00a0| /g, "\u202f");
/** «2023-01» mais i meses, por extenso ou curto. */
export const mesMais = (de: string, i: number) => { const t = +de.slice(0, 4) * 12 + +de.slice(5) - 1 + i; return [Math.floor(t / 12), t % 12] as const; };
export const mesLongo = (de: string, i: number) => { const [a, m] = mesMais(de, i); return `${MES[m]} de ${a}`; };
export const mesCurto = (de: string, i: number) => { const [a, m] = mesMais(de, i); return `${MES[m].slice(0, 3)}. ${a}`; };
/** «2026T3» → «3.º trimestre de 2026». */
export const trimestre = (q: string, curto = false) => `${q.slice(5)}.º ${curto ? "trim." : "trimestre"} ${curto ? "" : "de "}${q.slice(0, 4)}`;
/** MWh por dia, na unidade que se lê melhor. */
export const porDia = (mwh: number) => (mwh >= 1000 ? `${num(mwh / 1000, mwh >= 10000 ? 1 : 2)}\u00a0GWh` : `${num(mwh, mwh < 10 ? 1 : 0)}\u00a0MWh`);
/** Minutos em horas e minutos: 87,9 → «1 h 28 min». */
export const duracao = (m: number) => { const t = Math.round(m), h = Math.floor(t / 60), r = t % 60; return h ? `${h}\u00a0h${r ? `\u00a0${r}\u00a0min` : ""}` : `${t}\u00a0min`; };
export const potencia = (kw: number) => (kw >= 1000 ? `${num(kw / 1000, kw >= 100000 ? 0 : 1)}\u00a0MW` : `${num(kw)}\u00a0kW`);
/** Em relação à média do ano: «18 % acima», «7 % abaixo», «igual». */
export const face = (i: number) => { const d = Math.round(i - 100); return d === 0 ? "igual à" : `${Math.abs(d)}\u00a0% ${d > 0 ? "acima da" : "abaixo da"}`; };
/** Os limites das cinco classes de cor: o mesmo número de concelhos em cada uma, no último período. */
export function limites(v: number[], casas: number): number[] {
  const o = [...v].sort((a, b) => a - b), f = 10 ** casas;
  return [0.2, 0.4, 0.6, 0.8].map((p) => Math.round(o[Math.floor(p * o.length)] * f) / f).reduce<number[]>((l, x) => [...l, l.length && x <= l[l.length - 1] ? Math.round((l[l.length - 1] + 1 / f) * f) / f : x], []);
}
export const classeDe = (v: number, l: number[]) => l.filter((x) => v >= x).length;
/** «É o 5.º valor mais alto dos 278 concelhos»; na metade de baixo, conta-se a partir do mais baixo. */
export function lugarEntre(v: number, todos: number[]): string {
  const alto = 1 + todos.filter((x) => x > v).length, baixo = 1 + todos.filter((x) => x < v).length, [k, t] = alto <= baixo ? [alto, "alto"] : [baixo, "baixo"];
  return `É o ${k === 1 ? "" : `${k}.º `}valor mais ${t} dos ${todos.length} concelhos.`;
}
/** Interrupções por cliente: abaixo de uma décima, com duas casas. */
export const vezes = (f: number) => `${num(f, f > 0 && f < 0.095 ? 2 : 1)} ${f === 1 ? "interrupção" : "interrupções"}`;
