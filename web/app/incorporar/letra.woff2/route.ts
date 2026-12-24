/**
 * A letra do site (Google Sans Flex, caracteres latinos) para os gráficos incorporados,
 * num endereço fixo: as páginas de /incorporar/ não passam pelo CSS do site.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

export const dynamic = "force-static";

export function GET(): Response {
  const f = path.join(process.cwd(), "node_modules", "@fontsource-variable", "google-sans-flex", "files", "google-sans-flex-latin-rond-normal.woff2");
  return new Response(new Uint8Array(readFileSync(f)), { headers: { "Content-Type": "font/woff2" } });
}
