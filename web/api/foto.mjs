/**
 * A fotografia de um avião (página «Espaço aéreo»): pergunta ao Planespotters.net qual é, pelo endereço de 24 bits que o avião emite.
 *
 * As condições da API, que não pede chave: quem pede identifica-se, a resposta guarda-se no máximo um dia, a imagem carrega-se sempre do servidor
 * deles e o nome do fotógrafo fica ao lado, com a ligação para a página da fotografia tal como vem na resposta. Por isso só saem daqui os
 * endereços e o nome; a imagem nunca passa pelo Lusómetro. O pedido faz-se aqui, e não no navegador, para o Planespotters.net não receber
 * de cada visita mais do que o pedido da imagem.
 *
 * O site pede /fonte/foto/<endereço>.json (vercel.json reencaminha para aqui, com h=<endereço>). Resposta: { src, link, autor }, ou {} se não há fotografia.
 */
export const config = { maxDuration: 10 };

const AGENTE = { "User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)" };
const IMAGEM = /^https:\/\/t\.plnspttrs\.net\/[\w./-]+\.(jpg|jpeg|png|webp)$/, PAGINA = /^https:\/\/www\.planespotters\.net\/photo\/[\w/?=&.%-]+$/;

/** @param {Request} pedido @returns {Promise<Response>} */
export async function GET(pedido) {
  const resposta = (/** @type {unknown} */ corpo, /** @type {number} */ status, /** @type {number} */ segundos) => new Response(JSON.stringify(corpo), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": segundos ? "public, max-age=600" : "no-store", ...(segundos ? { "CDN-Cache-Control": `public, s-maxage=${segundos}` } : {}), "X-Robots-Tag": "noindex" },
  });
  const params = new URL(pedido.url).searchParams, h = params.get("h") ?? "";
  if (!/^[0-9a-f]{6}$/.test(h) || [...params.keys()].length !== 1) return resposta({}, 404, 0);
  try {
    const r = await fetch(`https://api.planespotters.net/pub/photos/hex/${h}`, { headers: AGENTE, signal: AbortSignal.timeout(6_000) });
    if (!r.ok) throw new Error(String(r.status));
    const f = (await r.json())?.photos?.[0], src = f?.thumbnail_large?.src, autor = String(f?.photographer ?? "").trim().slice(0, 80);
    return IMAGEM.test(src) && PAGINA.test(f?.link) && autor ? resposta({ src, link: f.link, autor }, 200, 86_400) : resposta({}, 200, 21_600);
  } catch {
    return resposta({}, 502, 0);
  }
}
