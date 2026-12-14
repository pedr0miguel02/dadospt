/** O mapa de base de /transportes para a região (terra, limites dos municípios e nomes dos lugares, da CAOP). */
import { mapaBase } from "@/lib/transportes";

export const dynamic = "force-static";

export function GET() {
  return Response.json(mapaBase("lisboa"));
}
