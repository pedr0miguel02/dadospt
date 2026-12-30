/**
 * As escalas nos portos de Lisboa, do Funchal, do Caniçal e do Porto Santo (página «Navios em direto»), com cópia na CDN da Vercel.
 *
 * Fontes oficiais: a Administração do Porto de Lisboa (navios em porto, chegadas previstas e saídas previstas) e a Administração dos Portos da Região
 * Autónoma da Madeira (movimento de navios). Os outros portos do continente e os dos Açores não publicam a lista de navios num formato que se possa ler.
 * As duas páginas são públicas e não pedem chave. A CDN guarda a resposta dez minutos. Os contactos dos agentes dos navios não são enviados.
 *
 * Resposta: { t, lisboa: { porto, chegadas } | null, funchal, canical, portosanto: { porto, chegadas } | null }. Um porto que não respondeu vem a null.
 * As horas são as de Lisboa, tal como cada porto as publica («2026-12-30T07:00»).
 */
import { horaLisboa, lerApl, lerApram } from "../lib/navios.mjs";

export const config = { maxDuration: 30 };

const AGENTE = { "User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)" };
const APL = "https://www.portodelisboa.pt/api/jsonws", APRAM = "https://apram.pt/movimento-navios?port=";
/** Dias de chegadas previstas. */
const DIAS = 14;

const pedir = async (/** @type {string} */ u) => {
  const r = await fetch(u, { headers: AGENTE, signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`${new URL(u).hostname}: ${r.status}`);
  return r;
};
const naoPassou = (/** @type {{ parte: string | null }} */ x, /** @type {string} */ agora) => !x.parte || x.parte >= agora;

/** @param {number} ms */
async function lisboa(ms) {
  const agora = horaLisboa(ms), datas = `dataIni=${agora.slice(0, 10)}&dataFim=${horaLisboa(ms + DIAS * 86_400_000).slice(0, 10)}`;
  const [porto, chegadas] = await Promise.all([pedir(`${APL}/apl.processoswebemporto/get-navios-em-porto`), pedir(`${APL}/apl.processosweb/get-chegadas?${datas}`)].map((p) => p.then((r) => r.json()).then(lerApl)));
  const ca = new Set(porto.map((x) => x.nome));
  return {
    porto: porto.filter((x) => x.chegou).sort((a, b) => ((a.chegou ?? "") < (b.chegou ?? "") ? 1 : -1)),
    // Um navio que entrou há pouco pode continuar na lista das chegadas
    chegadas: chegadas.filter((x) => !x.chegou && x.chega && !(ca.has(x.nome) && x.chega < agora)).sort((a, b) => ((a.chega ?? "") < (b.chega ?? "") ? -1 : 1)),
  };
}
/** @param {string} codigo @param {number} ms */
async function madeira(codigo, ms) {
  const agora = horaLisboa(ms), html = await (await pedir(APRAM + codigo)).text(), v = lerApram(html);
  // Sem nenhuma escala, só se confia na página se ela continuar a ser a do movimento de navios
  if (!v.length && !/exibidos de acordo com o fuso/.test(html)) throw new Error(`apram ${codigo}: página inesperada`);
  return { porto: v.filter((x) => x.chega <= agora && naoPassou(x, agora)), chegadas: v.filter((x) => x.chega > agora).sort((a, b) => (a.chega < b.chega ? -1 : 1)) };
}

/** @param {Request} pedido @returns {Promise<Response>} */
export async function GET(pedido) {
  const resposta = (/** @type {unknown} */ corpo, /** @type {number} */ status, /** @type {string} */ cdn) => new Response(JSON.stringify(corpo), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate", "CDN-Cache-Control": cdn, "X-Robots-Tag": "noindex" },
  });
  if ([...new URL(pedido.url).searchParams.keys()].length) return resposta({ erro: "Pedido inválido" }, 404, "no-store");
  const t = Date.now(), r = await Promise.allSettled([lisboa(t), madeira("ptfnc", t), madeira("ptcnl", t), madeira("ptpxo", t)]);
  for (const x of r) if (x.status === "rejected") console.error("portos:", x.reason instanceof Error ? x.reason.message : x.reason);
  const [l, f, c, p] = r.map((x) => (x.status === "fulfilled" ? x.value : null));
  return resposta({ t, lisboa: l, funchal: f, canical: c, portosanto: p }, 200, l && f && c && p ? "public, s-maxage=600, stale-while-revalidate=1800" : "public, s-maxage=60, stale-while-revalidate=600");
}
