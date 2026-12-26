/**
 * Períodos de referência: conversões, datas para o eixo do tempo e agregação.
 * Formatos do projeto: mensal 2026-08, trimestral 2026-Q2, semestral 2026-S1, anual 2026.
 * Diária e semanal usam a data (2026-11-16): numa série semanal é o dia a que os valores se referem.
 * Corre no servidor e no browser.
 */
import type { Agregacao, Frequencia, Ponto, SerieCliente } from "./tipos";

export const POR_ANO: Record<Frequencia, number> = { diaria: 365, semanal: 52, mensal: 12, trimestral: 4, semestral: 2, anual: 1, letivo: 1 };
export const ORDEM_FREQ: Frequencia[] = ["mensal", "trimestral", "semestral", "anual"];

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MESES_CURTOS = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];

export const NOMES_FREQ: Record<Frequencia, string> = {
  diaria: "Diária", semanal: "Semanal", mensal: "Mensal", trimestral: "Trimestral", semestral: "Semestral", anual: "Anual", letivo: "Ano letivo",
};
export const NOMES_FREQ_PLURAL: Record<Frequencia, string> = {
  diaria: "diários", semanal: "semanais", mensal: "mensais", trimestral: "trimestrais", semestral: "semestrais", anual: "anuais", letivo: "por ano letivo",
};

const DIA = 864e5;

/** Séries cujo período é uma data (2026-11-16). */
export function porData(freq: Frequencia): boolean {
  return freq === "diaria" || freq === "semanal";
}

function diaUTC(periodo: string): number {
  return Date.UTC(Number(periodo.slice(0, 4)), Number(periodo.slice(5, 7)) - 1, Number(periodo.slice(8, 10)));
}

function dataISO(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

/** Ano e subperíodo (mês 1–12, trimestre 1–4, semestre 1–2; 1 para anual; o mês numa data). */
export function partes(periodo: string, freq: Frequencia): [number, number] {
  const ano = Number(periodo.slice(0, 4));
  if (freq === "anual" || freq === "letivo") return [ano, 1];
  if (freq === "mensal" || porData(freq)) return [ano, Number(periodo.slice(5, 7))];
  return [ano, Number(periodo.slice(-1))];
}

function montar(ano: number, sub: number, freq: Frequencia): string {
  if (freq === "anual" || freq === "letivo") return String(ano);
  if (freq === "mensal") return `${ano}-${String(sub).padStart(2, "0")}`;
  return `${ano}-${freq === "trimestral" ? "Q" : "S"}${sub}`;
}

/** Primeiro e último mês (1–12) de um período. Um ano letivo conta como o ano em que acaba. */
export function mesesDe(periodo: string, freq: Frequencia): [number, number, number] {
  const [ano, sub] = partes(periodo, freq);
  if (porData(freq)) return [ano, sub, sub];
  const n = 12 / POR_ANO[freq];
  return [ano, (sub - 1) * n + 1, sub * n];
}

/** Instante do meio do período (ms), usado para posicionar o ponto no eixo do tempo. */
export function meio(periodo: string, freq: Frequencia): number {
  // Numa data, o ponto fica no próprio dia (ao meio-dia).
  if (porData(freq)) return diaUTC(periodo) + DIA / 2;
  const [ano, m0, m1] = mesesDe(periodo, freq);
  const ini = Date.UTC(ano, m0 - 1, 1);
  const fim = Date.UTC(ano, m1, 1);
  return (ini + fim) / 2;
}

export function inicio(periodo: string, freq: Frequencia): number {
  if (porData(freq)) return diaUTC(periodo);
  const [ano, m0] = mesesDe(periodo, freq);
  return Date.UTC(ano, m0 - 1, 1);
}

export function fimDe(periodo: string, freq: Frequencia): number {
  if (porData(freq)) return diaUTC(periodo) + DIA - 1;
  const [ano, , m1] = mesesDe(periodo, freq);
  return Date.UTC(ano, m1, 1) - 1;
}

/** O período (na frequência `para`) que contém o período `p` (na frequência `de`). */
export function converter(p: string, de: Frequencia, para: Frequencia): string {
  const [ano, , m1] = mesesDe(p, de);
  const n = 12 / POR_ANO[para];
  return montar(ano, Math.ceil(m1 / n), para);
}

export function anterior(p: string, freq: Frequencia, passos = 1): string {
  // Uma semana antes = 7 dias antes; 52 semanas antes = 364 dias (o mesmo dia da semana).
  if (porData(freq)) return dataISO(diaUTC(p) - passos * (freq === "semanal" ? 7 : 1) * DIA);
  const [ano, sub] = partes(p, freq);
  const n = POR_ANO[freq];
  const total = ano * n + (sub - 1) - passos;
  return montar(Math.floor(total / n), (total % n) + 1, freq);
}

// --- Outras frequências -------------------------------------------------------
// Regra: numa frequência mais baixa do que a publicada, mostra-se a série oficial dessa
// frequência quando a fonte a publica; só se calcula (soma, fim do período, média) quando o
// resultado é exato por definição. Taxas de variação nunca se calculam por média.

export type ModoFrequencia =
  | { tipo: "propria" }
  | { tipo: "agregar"; metodo: Agregacao }
  | { tipo: "oficial"; serie: SerieCliente; metodo: Agregacao | null; comoLer: string | null };

/** Como mostrar a série `s` na frequência `alvo` (null: não se mostra). */
export function modoEm(s: SerieCliente, alvo: Frequencia): ModoFrequencia | null {
  if (alvo === s.freq) return { tipo: "propria" };
  const i = ORDEM_FREQ.indexOf(s.freq);
  const j = ORDEM_FREQ.indexOf(alvo);
  if (i < 0 || j <= i) return null;
  const o = s.frequencias?.[alvo];
  if (o === false) return null;
  if (o?.serie) return { tipo: "oficial", serie: o.serie, metodo: o.metodo, comoLer: o.comoLer };
  if (o?.metodo) return { tipo: "agregar", metodo: o.metodo };
  return s.agregacao ? { tipo: "agregar", metodo: s.agregacao } : null;
}

/** Frequências que o leitor pode escolher: a da fonte e as mais baixas que se podem mostrar. */
export function frequenciasPossiveis(s: SerieCliente): Frequencia[] {
  return [s.freq, ...ORDEM_FREQ.filter((f) => f !== s.freq && modoEm(s, f) !== null)];
}

export interface NaFrequencia {
  /** A série cujos metadados valem (a oficial, quando é ela que se mostra). */
  serie: SerieCliente;
  pontos: Ponto[];
  freq: Frequencia;
  /** Valores calculados por nós (soma, média ou fim do período) a partir dos publicados. */
  agregada: boolean;
  /** Mostra-se uma série oficial publicada para esta frequência. */
  oficial: boolean;
  metodo: Agregacao | null;
  /** Frequência dos valores de partida (antes de se juntarem). */
  origem: Frequencia;
  incompleto: string | null;
  quebras: string[];
  comoLer: string | null;
}

/** A série `s` pronta a desenhar na frequência `alvo`, ou null se não se puder mostrar. */
export function naFrequencia(s: SerieCliente, alvo: Frequencia): NaFrequencia | null {
  const modo = modoEm(s, alvo);
  if (!modo) return null;
  const base = modo.tipo === "oficial" ? modo.serie : s;
  const metodo = modo.tipo === "agregar" ? modo.metodo : modo.tipo === "oficial" ? modo.metodo : null;
  if (base.freq === alvo || !metodo) {
    return {
      serie: base, pontos: base.pontos, freq: base.freq, agregada: false, oficial: modo.tipo === "oficial", metodo: null,
      origem: base.freq, incompleto: null, quebras: base.quebras, comoLer: modo.tipo === "oficial" ? modo.comoLer : null,
    };
  }
  const a = agregar(base.pontos, base.freq, alvo, metodo);
  return {
    serie: base, pontos: a.pontos, freq: alvo,
    // O valor no fim do período de uma série oficial (ex.: a taxa média dos últimos 12 meses
    // em dezembro) é um valor publicado, não um cálculo nosso.
    agregada: !(modo.tipo === "oficial" && metodo === "fim"),
    oficial: modo.tipo === "oficial", metodo, origem: base.freq, incompleto: a.incompleto,
    quebras: base.quebras.map((q) => converter(q, base.freq, alvo)),
    comoLer: modo.tipo === "oficial" ? modo.comoLer : null,
  };
}

export interface Agregado {
  pontos: Ponto[];
  /** Último período que ficou de fora por ainda não estar completo. */
  incompleto: string | null;
}

/**
 * Junta valores de uma frequência maior numa menor (ex.: mensal → anual).
 * Só entram períodos completos: um ano com 8 meses não tem média anual.
 */
export function agregar(pontos: Ponto[], de: Frequencia, para: Frequencia, metodo: Agregacao): Agregado {
  if (de === para) return { pontos, incompleto: null };
  const n = POR_ANO[de] / POR_ANO[para];
  const grupos = new Map<string, Ponto[]>();
  for (const p of pontos) {
    if (p[1] === null) continue;
    const alvo = converter(p[0], de, para);
    const g = grupos.get(alvo);
    if (g) g.push(p);
    else grupos.set(alvo, [p]);
  }
  const res: Ponto[] = [];
  let incompleto: string | null = null;
  for (const [alvo, g] of grupos) {
    if (g.length < n) {
      incompleto = alvo;
      continue;
    }
    g.sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const valores = g.map((p) => p[1] as number);
    const v =
      metodo === "soma" ? valores.reduce((s, x) => s + x, 0)
      : metodo === "fim" ? valores[valores.length - 1]
      : valores.reduce((s, x) => s + x, 0) / valores.length;
    res.push([alvo, v, g.some((p) => p[2]) ? 1 : 0]);
  }
  res.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  // Só interessa avisar se o incompleto é o mais recente (o caso normal: o ano corrente).
  if (incompleto && res.length && incompleto < res[res.length - 1][0]) incompleto = null;
  return { pontos: res, incompleto };
}

export const DESCRICAO_AGREGACAO: Record<Agregacao, string> = {
  media: "média dos valores",
  soma: "soma dos valores",
  fim: "valor no fim do período",
};

// --- Texto ------------------------------------------------------------------

/** "de janeiro de 2016 a março de 2026", mas "do 4.º trimestre de 2016 ao 3.º trimestre de 2026". */
export function entrePeriodos(a: string, b: string): string {
  const ordinal = (t: string) => /^(\d+\.º|ano letivo)/.test(t);
  return `${ordinal(a) ? "do" : "de"} ${a} ${ordinal(b) ? "ao" : "a"} ${b}`;
}

/** O mesmo, a partir dos períodos em código: «de janeiro de 1997 a novembro de 2026». */
export const dePeriodoA = (a: string, b: string, freq: Frequencia): string => entrePeriodos(periodoLongo(a, freq), periodoLongo(b, freq));

export function periodoLongo(periodo: string, freq: Frequencia): string {
  const [ano, sub] = partes(periodo, freq);
  switch (freq) {
    case "diaria": case "semanal": return dataLonga(periodo);
    case "mensal": return `${MESES[sub - 1]} de ${ano}`;
    case "trimestral": return `${sub}.º trimestre de ${ano}`;
    case "semestral": return `${sub}.º semestre de ${ano}`;
    case "letivo": return `ano letivo ${anoLetivo(ano)}`;
    default: return String(ano);
  }
}

/** "em agosto de 2026", "no 2.º trimestre de 2026", "em 2024", "no ano letivo 2024/25", "a 16 de novembro de 2026". */
export function emPeriodo(periodo: string, freq: Frequencia): string {
  if (porData(freq)) return `a ${periodoLongo(periodo, freq)}`;
  const prep = freq === "trimestral" || freq === "semestral" || freq === "letivo" ? "no" : "em";
  return `${prep} ${periodoLongo(periodo, freq)}`;
}

/** 2025 → "2024/25" */
export function anoLetivo(ano: number): string {
  return `${ano - 1}/${String(ano).slice(2)}`;
}

export function periodoCurto(periodo: string, freq: Frequencia): string {
  const [ano, sub] = partes(periodo, freq);
  switch (freq) {
    case "diaria": case "semanal": return dataCurta(periodo);
    case "mensal": return `${MESES_CURTOS[sub - 1]} ${ano}`;
    case "trimestral": return `${sub}.º trim. ${ano}`;
    case "semestral": return `${sub}.º sem. ${ano}`;
    case "letivo": return anoLetivo(ano);
    default: return String(ano);
  }
}

/** Para listas agrupadas por ano: "setembro", "3.º trimestre", "1.º semestre"; null nas outras frequências. */
export function periodoNoAno(periodo: string, freq: Frequencia): string | null {
  const [, sub] = partes(periodo, freq);
  switch (freq) {
    case "mensal": return MESES[sub - 1];
    case "trimestral": return `${sub}.º trimestre`;
    case "semestral": return `${sub}.º semestre`;
    default: return null;
  }
}

export function dataCurta(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  return `${d.getUTCDate()} ${MESES_CURTOS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "7 out. 2026, às 13:24" (hora de Lisboa). */
export function dataHora(iso: string): string {
  const d = new Date(iso);
  const hora = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" }).format(d);
  const dia = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "numeric", month: "numeric", year: "numeric" }).formatToParts(d);
  const v = (t: string) => Number(dia.find((x) => x.type === t)?.value);
  return `${v("day")} ${MESES_CURTOS[v("month") - 1]} ${v("year")}, às ${hora}`;
}

export function dataLonga(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  return `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

export function mesAbreviado(mes0: number): string {
  return MESES_CURTOS[mes0];
}

// --- Falhas nas séries -----------------------------------------------------------
// Um ano (ou mês, trimestre, semestre) sem valor não pode desaparecer do gráfico: a linha
// interrompe-se, as pontas são ligadas por um pontilhado claro e um valor sozinho entre falhas
// fica como um ponto. Nas datas (diária, semanal) não se assinalam falhas: fins de semana e
// feriados não são falhas.

/** O período b vem logo a seguir ao período a? */
export function seguidos(a: string, b: string, freq: Frequencia): boolean {
  if (porData(freq)) return true;
  return anterior(b, freq) === a;
}

export interface Falhas {
  /** Os pontos com valor, com um ponto sem valor entre cada dois períodos não seguidos. */
  pontos: Ponto[];
  /** As pontas de cada falha (último valor antes e primeiro depois). */
  falhas: [Ponto, Ponto][];
  /** Valores sem vizinhos com valor (uma linha não os mostraria). */
  isolados: Ponto[];
}

export function comFalhas(pts: Ponto[], freq: Frequencia): Falhas {
  const com = pts.filter((p) => p[1] !== null);
  const pontos: Ponto[] = [];
  const falhas: [Ponto, Ponto][] = [];
  const quebra: boolean[] = [];
  com.forEach((p, i) => {
    if (i > 0) {
      const q = com[i - 1];
      const falha = !seguidos(q[0], p[0], freq);
      quebra.push(falha);
      if (falha) {
        pontos.push([q[0], null, 0]);
        falhas.push([q, p]);
      }
    }
    pontos.push(p);
  });
  // quebra[i] diz se há falha entre com[i] e com[i + 1]
  const isolados = com.filter((_, i) => (i === 0 || quebra[i - 1]) && (i === com.length - 1 || quebra[i]));
  return { pontos, falhas, isolados: com.length > 1 ? isolados : com };
}
