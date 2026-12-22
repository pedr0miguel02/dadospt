/**
 * Os campos do mapa do tempo (pasta tempo/ do ramo «tempo» do repositório, ver pipeline/tempo_mapas.py), com cópia na CDN da Vercel.
 *
 * O site pede /fonte/tempo/<ficheiro> (vercel.json reencaminha para aqui, com f=<ficheiro>). Os ficheiros mudam quatro vezes por dia:
 * a CDN guarda o índice cinco minutos e os campos um dia, porque o nome de cada campo leva a corrida do modelo. Só passam os nomes
 * desta lista, para isto não servir de passagem para outros endereços.
 */

export const config = { maxDuration: 20 };

const RAMO = "https://raw.githubusercontent.com/pedr0miguel02/dadospt/tempo/";
const FICHEIRO = /^(indice\.json|(mar|ar|solo|vento_u|vento_v|rajada|nuvens|chuva|pressao|ondas|ondas_dir)-\d{10}\.bin)$/;

/** @param {Request} pedido @returns {Promise<Response>} */
export async function GET(pedido) {
  const f = new URL(pedido.url).searchParams.get("f") ?? "";
  if (!FICHEIRO.test(f)) return new Response("{}", { status: 404, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  try {
    const r = await fetch(RAMO + f, { signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error(String(r.status));
    const indice = f === "indice.json";
    return new Response(await r.arrayBuffer(), {
      headers: {
        "Content-Type": indice ? "application/json; charset=utf-8" : "application/octet-stream",
        "Cache-Control": indice ? "public, max-age=120" : "public, max-age=21600",
        "CDN-Cache-Control": indice ? "public, s-maxage=300, stale-while-revalidate=1800" : "public, s-maxage=86400",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch {
    return new Response("{}", { status: 502, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
}
