import { comprimido } from "./comprimidos.mjs";

/** Um ficheiro JSON do próprio site. Os mais pesados estão comprimidos no site publicado; em desenvolvimento pedem-se como são. */
export async function pedirJson<T>(caminho: string): Promise<T> {
  const gz = process.env.NODE_ENV === "production" && comprimido(caminho);
  const r = await fetch(gz ? `${caminho}.gz` : caminho);
  if (!r.ok) throw new Error(String(r.status));
  if (!gz) return r.json() as Promise<T>;
  const b = new Uint8Array(await r.arrayBuffer());
  // Se algum servidor pelo caminho já o tiver descomprimido, os dois primeiros bytes não são os do gzip
  if (b[0] !== 0x1f || b[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(b)) as T;
  if (typeof DecompressionStream !== "undefined") return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).json() as Promise<T>;
  // Navegadores anteriores a 2023
  const { gunzipSync } = await import("three/examples/jsm/libs/fflate.module.js");
  return JSON.parse(new TextDecoder().decode(gunzipSync(b))) as T;
}
