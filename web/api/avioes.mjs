/**
 * Aviões com posição recebida no espaço aéreo sob responsabilidade portuguesa (página «Espaço aéreo»), com cópia na CDN da Vercel.
 *
 * As posições são as que os próprios aviões emitem por rádio (ADS-B), captadas por recetores de voluntários e reunidas pelo adsb.fi e,
 * quando este não responde, pelo adsb.lol. Três círculos de 250 milhas náuticas cobrem o continente, a Madeira e os Açores; o adsb.fi aceita um
 * pedido por segundo, por isso vão um de cada vez. A CDN guarda a resposta quinze segundos: as fontes recebem os mesmos pedidos haja uma
 * pessoa ou mil a ver o mapa. Nenhuma das duas pede chave.
 *
 * Resposta: { t, v }, com uma lista por avião: [endereço de 24 bits, voo, matrícula, modelo, altitude em pés, velocidade em nós, rumo em graus,
 * pés por minuto a subir, longitude e latitude em décimas de milésimo de grau, idade da posição em segundos, categoria, identidade reservada].
 * Só vão os aviões no ar, dentro das duas regiões de informação de voo ou a menos de meio grau delas, para entrarem no mapa já em andamento.
 * Um voo comercial leva ainda a partida e a chegada («LPPTLFPO»), e a resposta traz em «a» o nome, o país, o código e o sítio de cada aeroporto. Os aviões
 * não o emitem: vem do ficheiro de rotas do ramo «rotas-voos» (pipeline/pipeline/rotas_voos.py) e só vai quando combina com a posição e o rumo.
 * Quando o dono do avião pediu para não ser identificado nos sites de seguimento, o voo, a matrícula e o modelo não são enviados.
 * Se nenhuma das fontes responder, a resposta é { t, falha: true, v: [] } e também fica guardada, para não insistir com elas.
 */
import { createHash, randomUUID } from "node:crypto";

import { REGIOES } from "../lib/regioesVoo.mjs";
import { rotaDoVoo } from "../lib/rotaVoo.mjs";

export const config = { maxDuration: 30 };

const AGENTE = { "User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)" };
/** Centros dos círculos: continente, Madeira e Açores. @type {[number, number][]} */
const CIRCULOS = [[39.6, -9.6], [32.7, -16.9], [38.3, -27.5]];
/** @type {[(a: number, o: number) => string, number][]} */
const FONTES = [
  [(a, o) => `https://opendata.adsb.fi/api/v3/lat/${a}/lon/${o}/dist/250`, 1050],
  [(a, o) => `https://api.adsb.lol/v2/point/${a}/${o}/250`, 200],
];
const ROTAS = "https://raw.githubusercontent.com/pedr0miguel02/dadospt/rotas-voos/rotas.json";
/** O ficheiro muda uma vez por dia: cada instância da função lê-o de hora a hora. Sem ele, o mapa funciona à mesma, sem partidas nem chegadas. @type {{ t: number, r: import("../lib/rotaVoo.mjs").Rotas | null }} */
let guardadas = { t: 0, r: null };
async function lerRotas() {
  const agora = Date.now();
  if (agora - guardadas.t < (guardadas.r ? 3_600_000 : 300_000)) return guardadas.r;
  try {
    const r = await fetch(ROTAS, { headers: AGENTE, signal: AbortSignal.timeout(8_000) }), d = r.ok ? await r.json() : null;
    if (d?.v !== 1 || !d.aeroportos || !d.rotas) throw new Error("ficheiro inesperado");
    guardadas = { t: agora, r: d };
  } catch { guardadas = { t: agora, r: guardadas.r }; }
  return guardadas.r;
}
/** Junta a cada voo a rota que combina com ele e devolve os aeroportos que aparecem. @param {any[][]} avioes @param {import("../lib/rotaVoo.mjs").Rotas | null} rotas */
export function comRotas(avioes, rotas) {
  /** @type {Record<string, [string, string, string, number, number]>} */
  const a = {};
  if (rotas) for (const v of avioes) {
    const r = v[12] ? null : rotaDoVoo(rotas, v[1], { lon: v[8] / 1e4, lat: v[9] / 1e4, rumo: v[6], sobe: v[7] });
    if (!r) continue;
    v.push(r.join("")); for (const k of r) a[k] = rotas.aeroportos[k];
  }
  return a;
}
/** Posições com mais de um minuto já não dizem onde está um avião. */
const IDADE_MAXIMA = 60;
const MARGEM = 0.5;
/** Um avião com identidade reservada leva um código próprio desta instância da função, que não permite chegar ao seu endereço. */
const SAL = randomUUID(), codigo = (/** @type {string} */ hex) => `r${createHash("sha256").update(SAL + hex).digest("hex").slice(0, 8)}`;

/** Se o ponto está dentro do polígono. @param {[number, number][]} p @param {number} x @param {number} y */
export function dentro(p, x, y) {
  let d = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d;
  return d;
}
/** @param {number} x @param {number} y */
const perto = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => Object.values(REGIOES).some((r) => dentro(r, x + a * MARGEM, y + b * MARGEM)));

const n = (/** @type {unknown} */ v) => (typeof v === "number" && Number.isFinite(v) ? v : null), inteiro = (/** @type {unknown} */ v) => { const x = n(v); return x === null ? null : Math.round(x); };
const texto = (/** @type {unknown} */ v, /** @type {number} */ max) => String(v ?? "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, max);

/** @param {any} resposta @param {number} agora @param {Map<string, any[]>} avioes */
export function juntar(resposta, agora, avioes) {
  const atraso = Math.max(0, (agora - (n(resposta?.now) ?? agora)) / 1000);
  for (const a of resposta?.ac ?? []) {
    const hex = String(a?.hex ?? ""), lon = n(a?.lon), lat = n(a?.lat), idade = (n(a?.seen_pos) ?? 999) + Math.min(atraso, 30);
    // Fora: endereços que não são de aviões («~»), veículos e antenas dos aeroportos (categoria C) e quem está no chão
    if (!/^[0-9a-f]{6}$/.test(hex) || lon === null || lat === null || idade > IDADE_MAXIMA || a.alt_baro === "ground" || /^C/.test(a.category ?? "") || a.t === "TWR" || !perto(lon, lat)) continue;
    if ((avioes.get(hex)?.[10] ?? Infinity) <= idade) continue;
    const reservado = ((a.dbFlags ?? 0) & 12) !== 0, velocidade = inteiro(a.gs), altitude = inteiro(a.alt_baro) ?? inteiro(a.alt_geom);
    avioes.set(hex, [reservado ? codigo(hex) : hex, reservado ? "" : texto(a.flight, 8), reservado ? "" : texto(a.r, 10), reservado ? "" : texto(a.t, 4), altitude, velocidade, inteiro(a.track ?? a.true_heading), inteiro(a.baro_rate ?? a.geom_rate), Math.round(lon * 1e4), Math.round(lat * 1e4), Math.round(idade), texto(a.category, 2), reservado ? 1 : 0]);
  }
}

const espera = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/** @param {Request} pedido @param {number} [pausa] só para os testes @returns {Promise<Response>} */
export async function GET(pedido, pausa) {
  if ([...new URL(pedido.url).searchParams.keys()].length) return new Response("{}", { status: 404, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const rotas = lerRotas();
  for (const [endereco, intervalo] of FONTES) {
    /** @type {Map<string, any[]>} */
    const avioes = new Map();
    try {
      for (const [i, [a, o]] of CIRCULOS.entries()) {
        if (i) await espera(typeof pausa === "number" ? pausa : intervalo);
        const r = await fetch(endereco(a, o), { headers: AGENTE, signal: AbortSignal.timeout(6_000) });
        if (!r.ok) throw new Error(String(r.status));
        const d = await r.json();
        if (!Array.isArray(d?.ac)) throw new Error("resposta sem aviões");
        juntar(d, Date.now(), avioes);
      }
      const v = [...avioes.values()], a = comRotas(v, await rotas);
      return resposta({ t: Date.now(), v, a });
    } catch { /* a fonte seguinte */ }
  }
  return resposta({ t: Date.now(), falha: true, v: [] });
}

/** @param {unknown} corpo */
const resposta = (corpo) => new Response(JSON.stringify(corpo), {
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=5", "CDN-Cache-Control": "public, s-maxage=15, stale-while-revalidate=30", "X-Robots-Tag": "noindex" },
});
