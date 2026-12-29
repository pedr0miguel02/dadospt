/**
 * Os horários de todas as empresas para o mapa «Em movimento» e para os itinerários, com cópia na CDN da Vercel.
 *
 * O ficheiro (pipeline/viagens.py) muda todos os dias e fica no ramo «horarios» do repositório, que tem sempre um só commit. Traz nove
 * dias, por isso uma recolha que falhe não deixa o mapa sem horário. O endereço não tem parâmetros: cada variação passaria ao lado da
 * cópia da CDN.
 */

export const config = { maxDuration: 20 };

const FICHEIRO = "https://raw.githubusercontent.com/pedr0miguel02/dadospt/horarios/viagens.bin";

/** @param {Request} pedido @returns {Promise<Response>} */
export async function GET(pedido) {
  const erro = (/** @type {number} */ status) => new Response("{}", { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  if (new URL(pedido.url).search) return erro(400);
  try {
    const r = await fetch(FICHEIRO, { signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error(String(r.status));
    const b = await r.arrayBuffer(), i = new Uint8Array(b);
    if (b.byteLength < 100_000 || i[0] !== 0x1f || i[1] !== 0x8b) throw new Error("ficheiro inesperado");
    return new Response(b, {
      headers: { "Content-Type": "application/octet-stream", "Cache-Control": "public, max-age=7200", "CDN-Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400", "X-Robots-Tag": "noindex" },
    });
  } catch {
    return erro(502);
  }
}
