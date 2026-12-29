/**
 * Posições dos transportes públicos em direto, por zona, com cópia na CDN da Vercel (mapa «Em movimento»).
 *
 * Junta as posições que as empresas publicam e devolve só o que o mapa usa. A plataforma GO, da TML, envia meio megabyte sem
 * compressão para a Área Metropolitana de Lisboa: aqui fica em menos de trinta quilobytes. A CDN guarda a resposta quinze segundos,
 * por isso cada fonte recebe no máximo um pedido nesse intervalo, haja uma pessoa ou mil a ver o mapa.
 *
 *   lx  Carris Metropolitana, Metro de Lisboa, Fertagus, Transtejo Soflusa e MobiCascais (GO), e Carris
 *   po  UNIR (GO) e STCP
 *   ma  Horários do Funchal, CAM e SIGA Rodoeste (GO)
 *   at  Flaviamobil (GO)
 *
 * Resposta: { t, falhas, v }, com uma lista por veículo: [id, empresa, linha, viagem, sentido, lon, lat, rumo, segundos]. «viagem» são 24
 * bits do código da viagem (os mesmos de pipeline/viagens.py), lon e lat vêm em cem milésimos de grau e «segundos» é a idade da posição.
 * A linha da Carris vem com o número interno da empresa: motor.js troca-o pelo que está no autocarro, com a tabela do ficheiro dos horários.
 * Nenhuma fonte pede chave.
 */

export const config = { maxDuration: 15 };

const HUB = "https://go.tmlmobilidade.pt/hub/api/v1/", CARRIS = "https://gateway.carris.pt/gateway/gtfs/api/v2.8/GTFS/realtime/vehiclepositions";
const STCP = "https://broker.fiware.urbanplatform.portodigital.pt/v2/entities?q=vehicleType==bus&limit=1000";
const AGENTE = { "User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)" };
/** @type {Record<string, string>} */
const EMPRESAS = { IA2N9: "ML", "7NTB1": "FT", LA77N: "CM", BNA17: "CM", YA15B: "CM", A2L1N: "CM", HF16N: "MC", LTP61: "TT", "1H6XC": "UN", "8NDX4": "UN", KJTOU: "UN", VZAS3: "UN", OP1VZ: "UN", "0AMEO": "UN", REUCE: "HF", GFQYB: "CAM", "4R614": "SI", NIRIC: "FL" };
/** @type {Record<string, string>} */
const LINHAS_METRO = { Am: "Amarela", Az: "Azul", Vd: "Verde", Vm: "Vermelha" };
/** Posições com mais de quatro minutos já não dizem onde está o veículo. */
const IDADE_MAXIMA = 240;

/** 24 bits do código da viagem (FNV-1a). @param {string} viagem */
export function codigo(viagem) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(viagem)) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return ((h >>> 24) ^ h) & 0xffffff;
}

/** @typedef {[string, string, string, number, number, number, number, number | null, number]} Veiculo */

/** @param {string} id @param {string} emp @param {string} linha @param {string} viagem @param {unknown} sentido @param {number} lon @param {number} lat @param {unknown} rumo @param {number} idade @returns {Veiculo | null} */
function veiculo(id, emp, linha, viagem, sentido, lon, lat, rumo, idade) {
  if (!id || !Number.isFinite(lon) || !Number.isFinite(lat) || lat < 32 || lat > 42.3 || lon < -17.5 || lon > -6 || !(idade <= IDADE_MAXIMA)) return null;
  const s = String(sentido ?? ""), r = Number(rumo);
  return [id, emp, linha, viagem ? codigo(viagem) : -1, s === "0" ? 1 : s === "1" ? 2 : 0, Math.round(lon * 1e5), Math.round(lat * 1e5), rumo == null || !Number.isFinite(r) ? null : Math.round(r), Math.max(0, Math.round(idade))];
}

/** @param {any} resposta @param {number} agora @returns {Veiculo[]} */
export function lerHub(resposta, agora) {
  const saida = [];
  for (const v of resposta?.data ?? []) {
    const emp = EMPRESAS[v?.agency_id];
    if (!emp) continue;
    const linha = String(v.route_short_name ?? ""), x = veiculo(String(v.vehicle_id ?? "").replace(/[[\]]/g, ""), emp, emp === "ML" ? LINHAS_METRO[linha] ?? linha : linha, String(v.trip_id ?? ""), v.direction_id, Number(v.longitude), Number(v.latitude), v.bearing, (agora - Number(v.created_at)) / 1000);
    if (x) saida.push(x);
  }
  return saida;
}

/** @param {any} lista @param {number} agora @returns {Veiculo[]} */
export function lerStcp(lista, agora) {
  const saida = [];
  for (const v of Array.isArray(lista) ? lista : []) {
    const notas = Object.fromEntries((v?.annotations?.value ?? []).map((/** @type {string} */ n) => String(n).split(":")).filter((/** @type {string[]} */ p) => p.length === 3).map((/** @type {string[]} */ p) => [p[1], p[2]]));
    const c = v?.location?.value?.coordinates ?? [], x = notas.route && veiculo("ST" + String(v.id ?? "").split(":").at(-1), "ST", notas.route, "", notas.sentido, Number(c[0]), Number(c[1]), v?.bearing?.value, (agora - Date.parse(v?.observationDateTime?.value ?? "")) / 1000);
    if (x) saida.push(x);
  }
  return saida;
}

/** Os campos de uma mensagem Protocol Buffers: [número, valor]. @param {Uint8Array} b @returns {Generator<[number, any]>} */
function* campos(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let i = 0;
  const inteiro = () => { let r = 0, s = 1, c; do { c = b[i++]; r += (c & 127) * s; s *= 128; } while (c > 127 && i < b.length); return r; };
  while (i < b.length) {
    const ch = inteiro(), n = Math.floor(ch / 8), t = ch % 8;
    if (t === 0) yield [n, inteiro()];
    else if (t === 1) { yield [n, v.getFloat64(i, true)]; i += 8; }
    else if (t === 2) { const l = inteiro(); if (i + l > b.length) throw new Error("mensagem cortada"); yield [n, b.subarray(i, i + l)]; i += l; }
    else if (t === 5) { yield [n, v.getFloat32(i, true)]; i += 4; }
    else throw new Error("tipo desconhecido");
  }
}

/** GTFS-Realtime da Carris. @param {Uint8Array} b @param {number} agora @returns {Veiculo[]} */
export function lerCarris(b, agora) {
  const txt = (/** @type {Uint8Array} */ x) => new TextDecoder().decode(x), saida = [];
  for (const [n, entidade] of campos(b)) {
    if (n !== 2) continue;
    let id = "", viagem = "", rota = "", sentido, lon = NaN, lat = NaN, rumo = null, quando = 0;
    for (const [k, x] of campos(entidade)) {
      if (k === 1) id ||= txt(x);
      if (k !== 4) continue;
      for (const [q, y] of campos(x)) {
        if (q === 1) for (const [j, z] of campos(y)) { if (j === 1) viagem = txt(z); else if (j === 5) rota = txt(z); else if (j === 6) sentido = z; }
        else if (q === 2) for (const [j, z] of campos(y)) { if (j === 1) lat = z; else if (j === 2) lon = z; else if (j === 3) rumo = z; }
        else if (q === 5) quando = y;
        else if (q === 8) for (const [j, z] of campos(y)) if (j === 1) id = txt(z);
      }
    }
    const v = veiculo("CA" + id, "CA", rota.split("_")[0], viagem, sentido, lon, lat, rumo, agora / 1000 - quando);
    if (v && v[2]) saida.push(v);
  }
  return saida;
}

/** @param {string} url @param {"json" | "bytes"} forma */
async function obter(url, forma) {
  const r = await fetch(url, { headers: AGENTE, signal: AbortSignal.timeout(9_000) });
  if (!r.ok) throw new Error(String(r.status));
  return forma === "json" ? r.json() : new Uint8Array(await r.arrayBuffer());
}
const hub = (/** @type {string} */ org) => async (/** @type {number} */ t) => lerHub(await obter(`${HUB}${org}/vehicles/positions`, "json"), t);
/** @type {Record<string, [string, (agora: number) => Promise<Veiculo[]>][]>} */
const ZONAS = {
  lx: [["GO", hub("0XJC9")], ["Carris", async (t) => lerCarris(await obter(CARRIS, "bytes"), t)]],
  po: [["GO", hub("53JAZ")], ["STCP", async (t) => lerStcp(await obter(STCP, "json"), t)]],
  ma: [["GO", hub("CBBG5")]],
  at: [["GO", hub("QCY2N")]],
};

/** @param {Request} pedido @returns {Promise<Response>} */
export async function GET(pedido) {
  const params = new URL(pedido.url).searchParams, z = params.get("z") ?? "", erro = (/** @type {number} */ status) => new Response("{}", { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  if (!Object.hasOwn(ZONAS, z) || [...params.keys()].length !== 1) return erro(404);
  const agora = Date.now(), lidos = await Promise.allSettled(ZONAS[z].map(([, ler]) => ler(agora))), falhas = ZONAS[z].filter((_, i) => lidos[i].status === "rejected").map(([n]) => n);
  if (falhas.length === lidos.length) return erro(502);
  return new Response(JSON.stringify({ t: agora, falhas, v: lidos.flatMap((r) => (r.status === "fulfilled" ? r.value : [])) }), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=5", "CDN-Cache-Control": "public, s-maxage=14, stale-while-revalidate=15", "X-Robots-Tag": "noindex" },
  });
}
