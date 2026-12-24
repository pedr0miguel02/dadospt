/** Os traçados e as paragens de cada linha da Carris Metropolitana, pedidos pelo mapa de /transportes. */
import { tracadosCarris } from "@/lib/transportes";

export const dynamic = "force-static";

export function GET() {
  return Response.json(tracadosCarris());
}
