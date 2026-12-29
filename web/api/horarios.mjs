/**
 * Os horários de todas as empresas para o mapa «Em movimento» e para os itinerários, com cópia na CDN da Vercel.
 *
 * Os ficheiros (pipeline/pipeline/viagens.py) ficam no ramo «horarios» do repositório, que tem sempre um só commit. O site pede
 * /fonte/horarios/<ficheiro> (vercel.json reencaminha para aqui, com f=<ficheiro>): primeiro o índice e depois só as partes de que
 * precisa, por zona e por dia. O nome de cada parte leva a soma de verificação do conteúdo, por isso nunca muda e pode ficar guardada;
 * o índice guarda-se poucos minutos. Só passam os nomes desta lista, sem mais parâmetros: cada variação passaria ao lado da cópia da CDN.
 */

export const config = { maxDuration: 20 };

const RAMO = "https://raw.githubusercontent.com/pedr0miguel02/dadospt/horarios/";
const FICHEIRO = /^(indice\.json|(base|lx|po|ma|at)-(rede|pe|\d{4}-\d{2}-\d{2})-[0-9a-f]{10}\.bin)$/;

/** @param {Request} pedido @returns {Promise<Response>} */
export async function GET(pedido) {
  const erro = (/** @type {number} */ status) => new Response("{}", { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const params = new URL(pedido.url).searchParams, f = params.get("f") ?? "";
  if (![...params.keys()].length) return inteiro(erro);
  if (!FICHEIRO.test(f) || [...params.keys()].length !== 1) return erro(404);
  try {
    const r = await fetch(RAMO + f, { signal: AbortSignal.timeout(15_000) });
    // Uma parte que já não existe foi substituída: a página volta a ler o índice
    if (r.status === 404) return erro(404);
    if (!r.ok) throw new Error(String(r.status));
    const b = await r.arrayBuffer(), i = new Uint8Array(b), indice = f === "indice.json";
    if (indice ? i[0] !== 0x7b : i[0] !== 0x1f || i[1] !== 0x8b) throw new Error("ficheiro inesperado");
    return new Response(b, {
      headers: {
        "Content-Type": indice ? "application/json; charset=utf-8" : "application/octet-stream",
        "Cache-Control": indice ? "public, max-age=120" : "public, max-age=604800, immutable",
        "CDN-Cache-Control": indice ? "public, s-maxage=300, stale-while-revalidate=1800" : "public, s-maxage=604800",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch {
    return erro(502);
  }
}

/** O ficheiro único da versão anterior da página, para quem ainda a tiver aberta. @param {(status: number) => Response} erro */
async function inteiro(erro) {
  try {
    const r = await fetch(RAMO + "viagens.bin", { signal: AbortSignal.timeout(15_000) });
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
