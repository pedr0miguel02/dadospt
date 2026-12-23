/**
 * O tempo medido nas estações do IPMA, hora a hora, com cópia na CDN da Vercel.
 *
 * A recolha dos dados (pipeline/observacoes.py) corre quatro vezes por dia; o IPMA publica uma hora nova a cada hora. O site pede
 * /fonte/estacoes.json (vercel.json reencaminha para aqui) para as páginas mostrarem a última hora publicada. O ficheiro do IPMA tem
 * um megabyte: esta função devolve só o que o site usa, na forma de data/meteorologia/observacoes.json, tal como publicado (−99 é
 * «sem medição»). A CDN guarda a resposta dez minutos; se o IPMA não responder, a página fica com a cópia da recolha.
 *
 * O endereço não tem parâmetros. Um pedido com eles é recusado logo: cada variação (?x=1, ?x=2…) passaria ao lado da cópia da CDN
 * e obrigaria a ler de novo o megabyte do IPMA.
 */

export const config = { maxDuration: 30 };

const BASE = "https://api.ipma.pt/open-data/observation/meteorology/stations/";
/** Grandeza no site, campo do IPMA e casas decimais (os mesmos do pipeline). */
const CAMPOS = [["temperatura", "temperatura", 1], ["humidade", "humidade", 0], ["vento", "intensidadeVentoKM", 0], ["rumo", "idDireccVento", 0], ["chuva", "precAcumulada", 1]];

/** @param {Record<string, unknown> | null | undefined} registo @param {string} campo @param {number} casas */
function valor(registo, campo, casas) {
  const v = Number(registo?.[campo] ?? NaN);
  if (!Number.isFinite(v) || v <= -90) return null;
  return Math.round(v * 10 ** casas) / 10 ** casas;
}

/** @param {any[]} lista */
export function lerEstacoes(lista) {
  /** @type {Record<string, { nome: string, lat: number, lon: number, regiao: string }>} */
  const out = {};
  for (const f of lista) {
    const [lon, lat] = (f?.geometry?.coordinates ?? []).map(Number);
    const id = String(f?.properties?.idEstacao ?? "").trim(), nome = String(f?.properties?.localEstacao ?? "").trim();
    if (!id || !nome || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    out[id] = { nome, lat: +lat.toFixed(4), lon: +lon.toFixed(4), regiao: lon < -20 ? "acores" : lat < 34 ? "madeira" : "continente" };
  }
  return out;
}

/** @param {Record<string, any>} obs @param {ReturnType<typeof lerEstacoes>} estacoes */
export function agregar(obs, estacoes) {
  const horas = Object.keys(obs).sort().slice(-24);
  /** @type {Record<string, Record<string, (number | null)[]>>} */
  const valores = Object.fromEntries(CAMPOS.map(([g]) => [g, {}]));
  const usadas = new Set();
  for (const id of Object.keys(estacoes)) for (const [g, campo, casas] of CAMPOS) {
    let serie = horas.map((h) => valor(obs[h]?.[id], String(campo), Number(casas)));
    if (g === "rumo") serie = serie.map((r, i) => (typeof valores.vento[id]?.[i] === "number" ? r : null));
    if (serie.some((v) => v !== null)) { valores[g][id] = serie; usadas.add(id); }
  }
  const comTemperatura = Object.values(valores.temperatura).filter((s) => s.at(-1) !== null || s.at(-2) !== null).length;
  if (horas.length < 12 || comTemperatura < 80) throw new Error(`${horas.length} horas, ${comTemperatura} estações`);
  return {
    horas: horas.map((h) => (h.length === 16 ? `${h}:00Z` : h)),
    estacoes: Object.fromEntries([...usadas].sort().map((id) => [id, estacoes[id]])),
    valores,
  };
}

/** @param {Request} pedido @returns {Promise<Response>} */
export async function GET(pedido) {
  if (new URL(pedido.url).search) return new Response("{}", { status: 400, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  try {
    const [estacoes, obs] = await Promise.all(["stations.json", "observations.json"].map(async (f) => {
      const r = await fetch(BASE + f, { signal: AbortSignal.timeout(20_000) });
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    }));
    return new Response(JSON.stringify({ ...agregar(obs, lerEstacoes(estacoes)), lido: new Date().toISOString().replace(/\.\d+Z$/, "Z") }), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=300",
        "CDN-Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch {
    return new Response("{}", { status: 502, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
}
