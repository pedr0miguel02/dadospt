/**
 * As horas de ponta, cheias e vazio em Portugal continental, para casas (baixa tensão normal).
 * - Em vigor: artigo 45.º da Diretiva da ERSE n.º 1/2026 (Diário da República, 2.ª série, 7 de janeiro de 2026), n.os 4 e 9.
 * - Novas: artigo 2.º da Diretiva n.º 3/2026 (19 de agosto de 2026), n.os 4 e 7. Nas casas com bi-horária ou tri-horária, os contadores mudam
 *   entre 1 de julho e 31 de dezembro de 2027 (artigo 3.º, n.º 3).
 * Só se escrevem a ponta e as cheias: o resto do dia é vazio.
 */
export type Periodo = "vazio" | "cheias" | "ponta";
export type Ciclo = "diario" | "semanal";
export type Epoca = "inverno" | "verao";
export type Mapa = "atual" | "novo";
type Dia = { ponta?: string[]; cheias?: string[] };

const D = (inverno: Dia, verao: Dia) => ({ inverno, verao });
const NADA: Dia = {};
const DIARIO_NOVO: Dia = { ponta: ["17:30-21:30"], cheias: ["08:30-17:30", "21:30-22:30"] };
/** Cada ciclo: dias úteis, sábado e domingo. */
const HORAS: Record<Mapa, Record<Ciclo, Record<Epoca, Dia>[]>> = {
  atual: {
    diario: Array.from({ length: 3 }, () => D(
      { ponta: ["09:00-10:30", "18:00-20:30"], cheias: ["08:00-09:00", "10:30-18:00", "20:30-22:00"] },
      { ponta: ["10:30-13:00", "19:30-21:00"], cheias: ["08:00-10:30", "13:00-19:30", "21:00-22:00"] })),
    semanal: [
      D({ ponta: ["09:30-12:00", "18:30-21:00"], cheias: ["07:00-09:30", "12:00-18:30", "21:00-24:00"] }, { ponta: ["09:15-12:15"], cheias: ["07:00-09:15", "12:15-24:00"] }),
      D({ cheias: ["09:30-13:00", "18:30-22:00"] }, { cheias: ["09:00-14:00", "20:00-22:00"] }),
      D(NADA, NADA),
    ],
  },
  novo: {
    diario: Array.from({ length: 3 }, () => D(DIARIO_NOVO, DIARIO_NOVO)),
    semanal: [
      D({ ponta: ["17:00-22:00"], cheias: ["00:00-00:30", "07:30-17:00", "22:00-24:00"] }, { ponta: ["19:30-22:30"], cheias: ["00:00-00:30", "07:30-19:30", "22:30-24:00"] }),
      D({ cheias: ["17:00-24:00"] }, { cheias: ["17:00-24:00"] }),
      D(NADA, NADA),
    ],
  },
};

const min = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));

export interface Faixa { de: number; ate: number; periodo: Periodo }

/** As faixas de um dia (0 = segunda-feira), das 0 às 24 horas, em minutos. */
export function faixas(mapa: Mapa, ciclo: Ciclo, epoca: Epoca, dia: number): Faixa[] {
  const d = HORAS[mapa][ciclo][dia < 5 ? 0 : dia - 4][epoca];
  const l: Faixa[] = (["ponta", "cheias"] as const).flatMap((periodo) => (d[periodo] ?? []).map((x) => ({ de: min(x.slice(0, 5)), ate: min(x.slice(6)), periodo })));
  l.sort((a, b) => a.de - b.de);
  const tudo: Faixa[] = []; let k = 0;
  for (const f of l) { if (f.de > k) tudo.push({ de: k, ate: f.de, periodo: "vazio" }); tudo.push(f); k = f.ate; }
  if (k < 1440) tudo.push({ de: k, ate: 1440, periodo: "vazio" });
  return tudo;
}

/** A hora de Lisboa: dia da semana (0 = segunda-feira), minutos desde a meia-noite e se está em vigor a hora de verão. */
export function agoraEmLisboa(d = new Date()): { dia: number; minutos: number; epoca: Epoca } {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "longOffset" }).formatToParts(d).map((x) => [x.type, x.value]));
  return { dia: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday), minutos: Number(p.hour) * 60 + Number(p.minute), epoca: /\+0?1/.test(p.timeZoneName) ? "verao" : "inverno" };
}

export const horaDe = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
