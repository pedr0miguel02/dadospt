/**
 * Avisos das empresas de transportes (desvios, obras, paragens fora de serviço), para o mapa «Em movimento».
 *
 * Vêm da plataforma GO, da TML, tal como cada empresa os publica. Aqui ficam só os que ainda não acabaram, com as linhas a que
 * dizem respeito. A CDN guarda a resposta dez minutos.
 *
 * Resposta: { t, v }, com { e: empresa, t: título, d: texto, a: início, b: fim ou null, l: linhas } por aviso (datas em segundos).
 */

export const config = { maxDuration: 20 };

const AVISOS = "https://go.tmlmobilidade.pt/hub/api/v1/Y4FLB/alerts";
const AGENTE = { "User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)" };
/** @type {Record<string, string>} */
const EMPRESAS = {
  IA2N9: "ML",
  "7NTB1": "FT",
  LA77N: "CM",
  BNA17: "CM",
  YA15B: "CM",
  A2L1N: "CM",
  HF16N: "MC",
  LTP61: "TT",
  "1H6XC": "UN",
  "8NDX4": "UN",
  KJTOU: "UN",
  VZAS3: "UN",
  OP1VZ: "UN",
  REUCE: "HF",
  GFQYB: "CAM",
  "4R614": "SI",
  NIRIC: "FL",
};
/** @type {Record<string, string>} */
const METRO = { 1: "Azul", 2: "Amarela", 3: "Verde", 4: "Vermelha", Az: "Azul", Am: "Amarela", Vd: "Verde", Vm: "Vermelha" };
const LIMITE = 200;

/** "[LA77N]1001_0" → "1001". @param {unknown} s */
const linhaDe = (s) =>
  String(s ?? "")
    .replace(/^.*\]/, "")
    .split("_")[0];

/** @param {any} resposta @param {number} agora */
export function lerAvisos(resposta, agora) {
  const lista = Array.isArray(resposta) ? resposta : resposta?.data;
  if (!Array.isArray(lista)) throw new Error("resposta inesperada");
  const saida = [];
  for (const x of lista) {
    const e = EMPRESAS[x?.agency_id],
      a = Number(x?.active_period_start_date),
      b = Number(x?.active_period_end_date) || null;
    const titulo = String(x?.title ?? "")
      .replace(/\s+/g, " ")
      .replace(/ :/g, ":")
      .trim();
    if (!e || !titulo || !Number.isFinite(a) || (b && b < agora)) continue;
    const linhas = new Set();
    for (const r of Array.isArray(x.references) ? x.references : []) {
      if (x.reference_type === "lines") linhas.add(linhaDe(r?.parent_id));
      else if (x.reference_type === "stops") for (const c of r?.child_ids ?? []) linhas.add(linhaDe(c));
    }
    linhas.delete("");
    saida.push({
      e,
      t: titulo.slice(0, 240),
      d: String(x.description ?? "")
        .replace(/\r/g, "")
        .replace(/\n{2,}/g, "\n")
        .trim()
        .slice(0, 1500),
      a: Math.floor(a / 1000),
      b: b && Math.floor(b / 1000),
      l: [...linhas]
        .map((l) => (e === "ML" ? (METRO[l] ?? l) : l))
        .sort((p, q) => p.length - q.length || (p < q ? -1 : 1))
        .slice(0, 80),
    });
  }
  // Primeiro os que já estão em vigor, do mais recente para o mais antigo; depois os que ainda vão começar
  const t = agora / 1000;
  return saida.sort((p, q) => Number(p.a > t) - Number(q.a > t) || (p.a > t ? p.a - q.a : q.a - p.a)).slice(0, LIMITE);
}

/** @param {Request} pedido @returns {Promise<Response>} */
export async function GET(pedido) {
  const erro = (/** @type {number} */ status) => new Response("{}", { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  if ([...new URL(pedido.url).searchParams.keys()].length) return erro(404);
  try {
    const agora = Date.now(),
      r = await fetch(AVISOS, { headers: AGENTE, signal: AbortSignal.timeout(12_000) });
    if (!r.ok) return erro(502);
    return new Response(JSON.stringify({ t: agora, v: lerAvisos(await r.json(), agora) }), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=120",
        "CDN-Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch {
    return erro(502);
  }
}
