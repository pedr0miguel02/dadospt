/**
 * Embarcações com posição recebida no mar português (página «Navios em direto»), com cópia na CDN da Vercel.
 *
 * As posições são as que as próprias embarcações emitem por rádio (AIS), captadas por recetores de voluntários e reunidas pela rede Open Waters AIS,
 * que as publica com a licença ODbL 1.0 e não pede chave. Só vão as desses recetores: as de outras origens que a rede também mostra não podem ser
 * publicadas por terceiros. A CDN guarda a resposta trinta segundos, por isso a rede recebe os mesmos pedidos haja uma pessoa ou mil a ver o mapa.
 *
 * Resposta: { t, v, r }: as linhas de lib/navios.mjs (lerNavios) e as localidades dos recetores em Portugal que estão a trabalhar.
 * Se a rede não responder, a resposta é { t, falha: true, v: [], r: [] } e também fica guardada, para não insistir com ela.
 */
import { PORTOS as portos } from "../lib/portosMundo.mjs";
import { CAIXAS, lerNavios, recetores } from "../lib/navios.mjs";

export const config = { maxDuration: 20 };

const AGENTE = { "User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)", "Accept-Encoding": "gzip" }, REDE = "https://ais.openwaters.io/v1";
/** A lista de recetores muda pouco: cada instância da função lê-a de dez em dez minutos. @type {{ t: number, r: string[] }} */
let guardados = { t: 0, r: [] };
async function lerRecetores() {
  const agora = Date.now();
  if (agora - guardados.t < 600_000) return guardados.r;
  try {
    const r = await fetch(`${REDE}/stations`, { headers: AGENTE, signal: AbortSignal.timeout(8_000) });
    guardados = { t: agora, r: r.ok ? recetores(await r.json()) : guardados.r };
  } catch { guardados = { t: agora, r: guardados.r }; }
  return guardados.r;
}

/** @param {Request} pedido @returns {Promise<Response>} */
export async function GET(pedido) {
  const resposta = (/** @type {unknown} */ corpo, /** @type {number} */ status, /** @type {string} */ cdn) => new Response(JSON.stringify(corpo), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate", "CDN-Cache-Control": cdn, "X-Robots-Tag": "noindex" },
  });
  if ([...new URL(pedido.url).searchParams.keys()].length) return resposta({ erro: "Pedido inválido" }, 404, "no-store");
  try {
    const p = new URLSearchParams([...CAIXAS.map((c) => ["bbox", c.join(",")]), ["kind", "vessel"], ["max_age", "60m"], ["max_age_moving", "20m"]]);
    const [r, rec] = await Promise.all([fetch(`${REDE}/vessels?${p}`, { headers: AGENTE, signal: AbortSignal.timeout(12_000) }), lerRecetores()]);
    if (!r.ok) throw new Error(String(r.status));
    const agora = Date.now();
    return resposta({ t: agora, v: lerNavios(await r.json(), agora, portos), r: rec }, 200, "public, s-maxage=30, stale-while-revalidate=60");
  } catch (e) {
    console.error("navios:", e instanceof Error ? e.message : e);
    return resposta({ t: Date.now(), falha: true, v: [], r: [] }, 200, "public, s-maxage=60");
  }
}
