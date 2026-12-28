/** O relógio do mapa: a hora de Lisboa, as horas em texto e os dias. */
export interface Agora { iso: string; minuto: number }

export function agoraEmLisboa(d = new Date()): Agora {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  return { iso: `${p.year}-${p.month}-${p.day}`, minuto: +p.hour * 60 + +p.minute + (+p.second + d.getMilliseconds() / 1000) / 60 };
}
/** 502,5 → «08:22». Os horários passam da meia-noite: 1450 é «00:10». */
export function hora(m: number): string {
  const t = ((Math.floor(m + 1e-6) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}
/** 95 → «1 h 35 min» */
export const duracao = (m: number) => { const t = Math.round(m), h = Math.floor(t / 60), r = t % 60; return h ? `${h}\u00a0h${r ? ` ${r}\u00a0min` : ""}` : `${r}\u00a0min`; };
export const maisDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"], MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
/** «27 dez» e «dom, 27 dez» */
export const diaMes = (iso: string) => `${+iso.slice(8, 10)}\u00a0${MESES[+iso.slice(5, 7) - 1]}`;
export const diaCurto = (iso: string) => `${DIAS[new Date(`${iso}T12:00:00Z`).getUTCDay()]}, ${diaMes(iso)}`;
export const diaLongo = (iso: string) => new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
export const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" });
export const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const eur = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0€`;
