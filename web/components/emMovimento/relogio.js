// A hora certa de Lisboa. Conta pelo relógio do aparelho; se este estiver errado, acerta-se pelo servidor do site.
const FUSO = "Europe/Lisbon";
let desvio = 0;
/** Agora, em segundos desde 1970. */
export const agora = () => Date.now() / 1000 + desvio;
/** `servidor` é a hora a que a resposta foi feita e `idade` os segundos que esteve guardada na rede. */
export function acerta(servidor, idade) {
  const d = servidor / 1000 + idade - Date.now() / 1000;
  // Diferenças pequenas são o tempo da viagem pela rede; só um relógio mesmo errado se corrige
  if (Math.abs(d - desvio) > 45) desvio = Math.abs(d) > 45 ? d : 0;
}
/** As greves que apanham um intervalo de tempo, em segundos desde 1970. As que tiram viagens contam só nas horas sem serviço. */
export const grevesEntre = (greves, ini, fim) => greves.filter((g) => (g.fora.length ? g.fora : [[g.ini ?? g.a, g.b]]).some(([a, b]) => a < fim && b > ini));
const PARTES = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const partes = (t) => Object.fromEntries(PARTES.formatToParts(new Date(t * 1000)).map((p) => [p.type, p.value]));
/** O dia em Lisboa, em AAAA-MM-DD. */
export const dia = (t = agora()) => {
  const p = partes(t);
  return `${p.year}-${p.month}-${p.day}`;
};
const zeros = new Map();
/** O início do dia dos horários, em segundos: o meio-dia menos doze horas, como manda o formato GTFS. */
export function zero(d) {
  if (!zeros.has(d)) {
    const meio = Date.parse(`${d}T12:00:00Z`) / 1000,
      h = Number(partes(meio).hour);
    zeros.set(d, meio - (h - 12) * 3600 - 43200);
  }
  return zeros.get(d);
}
/** Segundos desde o início do dia de hoje. */
export const doDia = (t = agora()) => t - zero(dia(t));
const HM = new Intl.DateTimeFormat("pt-PT", { hour: "2-digit", minute: "2-digit", timeZone: FUSO }),
  HMS = new Intl.DateTimeFormat("pt-PT", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: FUSO });
export const hm = (t) => HM.format(new Date(t * 1000));
export const hms = (t = agora()) => HMS.format(new Date(t * 1000));
const DM = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", timeZone: FUSO });
export const diaMes = (t) => DM.format(new Date(t * 1000));
/** Soma dias a uma data AAAA-MM-DD. */
export const maisDias = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const SEMANA = new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }),
  CURTO = new Intl.DateTimeFormat("pt-PT", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
/** "quinta-feira, 31 de dezembro" */
export const semanaDia = (d) => SEMANA.format(new Date(`${d}T12:00:00Z`));
export const diaCurto = (d) => CURTO.format(new Date(`${d}T12:00:00Z`)).replace(/\.(?=,| |$)/g, "");
