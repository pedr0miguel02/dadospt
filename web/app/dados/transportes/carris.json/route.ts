/** A rede da Carris Metropolitana para o mapa de /transportes (paragens, municípios e linhas), pedida quando o mapa abre. */
import { mapaCarris } from "@/lib/transportes";

export const dynamic = "force-static";

export function GET() {
  return Response.json(mapaCarris());
}
