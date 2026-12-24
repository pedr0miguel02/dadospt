/** Os lugares conhecidos de Lisboa para o mapa de /transportes (estádios, museus, hospitais, estações…, do Wikidata). */
import { lugaresConhecidos } from "@/lib/transportes";

export const dynamic = "force-static";

export function GET() {
  return Response.json(lugaresConhecidos("lisboa"));
}
