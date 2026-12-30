/**
 * O que falta saber de um navio escolhido no mapa (página «Navios em direto»), com cópia na CDN da Vercel:
 *
 * - /fonte/navio/foto-<número IMO>.json: a fotografia que o Wikidata indica para o navio com esse número, guardada no Wikimedia Commons com uma
 *   licença livre. Vem do ramo «fotos-navios» (pipeline/pipeline/fotos_navios.py), que uma vez por mês junta o autor e a licença de cada uma. A imagem
 *   é a miniatura do próprio Wikimedia Commons. Resposta: { src, link, autor, licenca, endereco } ou {} se não há fotografia.
 * - /fonte/navio/rasto-<MMSI>.json: por onde passou nas últimas doze horas, segundo os recetores de voluntários da rede Open Waters AIS. Resposta:
 *   { c }, com pares de longitude e latitude em centésimos de milésimo de grau, ou {} se parte do percurso veio de uma fonte que não autoriza a publicação.
 */
import { createHash } from "node:crypto";

import { deVoluntario, imoValido } from "../lib/navios.mjs";

export const config = { maxDuration: 20 };

const AGENTE = { "User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)" };
const FOTOS = "https://raw.githubusercontent.com/pedr0miguel02/dadospt/fotos-navios";

/** O endereço da miniatura no Wikimedia Commons: a pasta são os primeiros algarismos do resumo MD5 do nome do ficheiro. @param {string} ficheiro @param {number} largura */
export function miniatura(ficheiro, largura) {
  const f = ficheiro.replace(/ /g, "_"), nome = f[0].toUpperCase() + f.slice(1), h = createHash("md5").update(nome).digest("hex"), u = encodeURIComponent(nome).replace(/['()*!]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return { src: `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h.slice(0, 2)}/${u}/${largura}px-${u}`, link: `https://commons.wikimedia.org/wiki/File:${u}` };
}

/** @param {string} imo */
async function foto(imo) {
  const r = await fetch(`${FOTOS}/${imo[6]}.json`, { headers: AGENTE, signal: AbortSignal.timeout(8_000) });
  if (!r.ok) throw new Error(`fotografias: ${r.status}`);
  const v = (await r.json())?.[imo];
  if (!Array.isArray(v) || v.length !== 5) return {};
  const [ficheiro, largura, autor, licenca, endereco] = v;
  return { ...miniatura(String(ficheiro), Number(largura)), autor: String(autor), licenca: String(licenca), endereco: /^https:\/\/creativecommons\.org\/[\w./-]+$/.test(endereco ?? "") ? endereco : null };
}

/** @param {string} mmsi */
async function rasto(mmsi) {
  const desde = new Date(Date.now() - 12 * 3_600_000).toISOString().slice(0, 19) + "Z";
  const r = await fetch(`https://ais.openwaters.io/v1/vessels/${mmsi}/track?from=${desde}&limit=600`, { headers: AGENTE, signal: AbortSignal.timeout(10_000) });
  if (r.status === 404) return {};
  if (!r.ok) throw new Error(`rasto: ${r.status}`);
  const d = await r.json(), c = d?.geometry?.type === "LineString" ? d.geometry.coordinates : [], fontes = Object.keys(d?.attribution ?? d?.properties?.attribution ?? {});
  return c.length > 1 && fontes.length && fontes.every((f) => deVoluntario(`${f}:`)) ? { c: c.map(([o, a]) => [Math.round(o * 1e5), Math.round(a * 1e5)]) } : {};
}

/** @param {Request} pedido @returns {Promise<Response>} */
export async function GET(pedido) {
  const resposta = (/** @type {unknown} */ corpo, /** @type {number} */ status, /** @type {number} */ segundos) => new Response(JSON.stringify(corpo), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": segundos ? `public, max-age=${Math.min(segundos, 600)}` : "no-store", ...(segundos ? { "CDN-Cache-Control": `public, s-maxage=${segundos}` } : {}), "X-Robots-Tag": "noindex" },
  });
  const params = new URL(pedido.url).searchParams, p = params.get("p") ?? "", imo = /^foto-(\d{7})$/.exec(p)?.[1], mmsi = /^rasto-([2-7]\d{8})$/.exec(p)?.[1];
  if ([...params.keys()].length !== 1 || !(mmsi || imoValido(imo))) return resposta({}, 404, 0);
  try {
    if (mmsi) return resposta(await rasto(mmsi), 200, 120);
    const f = await foto(/** @type {string} */ (imo));
    return resposta(f, 200, "src" in f ? 604_800 : 86_400);
  } catch (e) {
    console.error("navio:", e instanceof Error ? e.message : e);
    return resposta({}, 502, 0);
  }
}
