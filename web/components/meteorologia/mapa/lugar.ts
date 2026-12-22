/**
 * O tempo de um lugar, hora a hora. Vem do Open-Meteo, pedido pelo navegador (junta os modelos dos serviços meteorológicos nacionais e
 * do ECMWF, CC BY 4.0); se ele não responder, os mesmos campos do mapa, de três em três horas.
 */
import type { Ceu } from "@/lib/meteoClasses";

import { fatia, type Indice, lerCampo, lerIndice, noPonto } from "./dados";

export interface TempoLugar {
  fonte: "open-meteo" | "ecmwf";
  /** Horas entre dois valores. */
  passo: number;
  horas: number[];
  temp: number[]; sente: number[] | null; chuva: number[]; prob: number[] | null; vento: number[]; rajada: number[]; rumo: number[]; nuvens: number[]; humidade: number[] | null;
  ceu: Ceu[]; noite: boolean[];
  dias: { data: string; min: number; max: number; chuva: number; prob: number | null; ceu: Ceu; nasce: number | null; poe: number | null; rajada: number }[];
}

const num = (xs: (number | null)[] | undefined, n: number) => Array.from({ length: n }, (_, i) => xs?.[i] ?? NaN);

/** Código do tempo da OMM (os que o Open-Meteo usa). */
export function ceuDoCodigo(c: number, nuvens: number): Ceu {
  if (c >= 95) return "trovoada";
  if (c === 77 || (c >= 71 && c <= 76) || c === 85 || c === 86) return "neve";
  if (c === 63 || c === 65 || c === 67 || c === 82 || c === 81) return "chuva-forte";
  if (c >= 51) return "aguaceiros";
  if (c === 45 || c === 48) return "nevoeiro";
  return nuvens < 20 ? "limpo" : nuvens < 65 ? "pouco-nublado" : "nublado";
}
export const NOME_CEU: Record<Ceu, string> = {
  limpo: "Céu limpo", "pouco-nublado": "Algumas nuvens", nublado: "Céu nublado", aguaceiros: "Chuva fraca", "chuva-forte": "Chuva", trovoada: "Trovoada", nevoeiro: "Nevoeiro", neve: "Neve", granizo: "Granizo", geada: "Geada",
};

async function openMeteo(lat: number, lon: number, sinal: AbortSignal): Promise<TempoLugar> {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&hourly=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,precipitation_probability,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m,wind_direction_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max,sunrise,sunset&timezone=Europe%2FLisbon&timeformat=unixtime&forecast_days=7`;
  const r = await fetch(u, { signal: sinal });
  if (!r.ok) throw new Error(String(r.status));
  const j = await r.json() as { hourly: Record<string, (number | null)[]>; daily: Record<string, (number | null)[]> };
  const h = j.hourly, horas = (h.time as number[]).map((t) => t * 1000), n = horas.length, nuvens = num(h.cloud_cover, n), d = j.daily;
  const cod = num(h.weather_code, n);
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" });
  return {
    fonte: "open-meteo", passo: 1, horas, temp: num(h.temperature_2m, n), sente: num(h.apparent_temperature, n), humidade: num(h.relative_humidity_2m, n), chuva: num(h.precipitation, n),
    prob: num(h.precipitation_probability, n), vento: num(h.wind_speed_10m, n), rajada: num(h.wind_gusts_10m, n), rumo: num(h.wind_direction_10m, n), nuvens,
    ceu: cod.map((c, i) => ceuDoCodigo(c, nuvens[i])), noite: num(h.is_day, n).map((x) => x === 0),
    dias: (d.time as number[]).map((t, i) => {
      const data = dia.format(new Date(t * 1000 + 12 * 3600e3)), idx = horas.flatMap((x, k) => (dia.format(new Date(x)) === data && h.is_day?.[k] === 1 ? [k] : []));
      return {
        data, min: d.temperature_2m_min?.[i] ?? NaN, max: d.temperature_2m_max?.[i] ?? NaN, chuva: d.precipitation_sum?.[i] ?? 0, prob: d.precipitation_probability_max?.[i] ?? null,
        ceu: ceuDoCodigo(d.weather_code?.[i] ?? 0, idx.length ? idx.reduce((a, k) => a + nuvens[k], 0) / idx.length : 50), rajada: d.wind_gusts_10m_max?.[i] ?? NaN,
        nasce: d.sunrise?.[i] ? (d.sunrise[i] as number) * 1000 : null, poe: d.sunset?.[i] ? (d.sunset[i] as number) * 1000 : null,
      };
    }),
  };
}

async function doMapa(lat: number, lon: number): Promise<TempoLugar> {
  const ix: Indice = await lerIndice();
  const nomes = ["ar", "vento_u", "vento_v", "rajada", "chuva", "nuvens"];
  const campos = await Promise.all(nomes.map((n) => lerCampo(ix, n)));
  const horas = ix.horas.map((h) => Date.parse(h));
  const s = campos.map((c) => horas.map((_, i) => noPonto(fatia(c, ix, i), ix, lat, lon)));
  const [temp, u, v, raj, chuva, nuvens] = s;
  const hLocal = (t: number) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", hourCycle: "h23" }).format(new Date(t)));
  const ceu = nuvens.map((n, i): Ceu => (chuva[i] >= 4 ? "chuva-forte" : chuva[i] >= 0.3 ? "aguaceiros" : n < 20 ? "limpo" : n < 65 ? "pouco-nublado" : "nublado"));
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" });
  const grupos = new Map<string, number[]>();
  horas.forEach((t, i) => { const k = dia.format(new Date(t)); grupos.set(k, [...(grupos.get(k) ?? []), i]); });
  return {
    fonte: "ecmwf", passo: 3, horas, temp, sente: null, prob: null, humidade: null, chuva, nuvens, vento: u.map((x, i) => Math.hypot(x, v[i]) * 3.6), rajada: raj.map((x) => x * 3.6),
    rumo: u.map((x, i) => ((Math.atan2(-x, -v[i]) * 180) / Math.PI + 360) % 360), ceu, noite: horas.map((t) => { const h = hLocal(t); return h < 7 || h >= 20; }),
    dias: [...grupos].filter(([, is]) => is.length >= 5).map(([data, is]) => ({
      data, min: Math.min(...is.map((i) => temp[i])), max: Math.max(...is.map((i) => temp[i])), chuva: is.reduce((a, i) => a + chuva[i], 0), prob: null,
      ceu: ceu[is[Math.floor(is.length / 2)]], nasce: null, poe: null, rajada: Math.max(...is.map((i) => raj[i] * 3.6).filter((v) => !Number.isNaN(v))),
    })),
  };
}

export async function tempoDoLugar(lat: number, lon: number, sinal: AbortSignal): Promise<TempoLugar> {
  try { return await openMeteo(lat, lon, sinal); } catch (e) { if (sinal.aborted) throw e; return doMapa(lat, lon); }
}
