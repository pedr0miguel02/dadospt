/** A rede da STCP para o mapa de /transportes (paragens com nome, linhas e traçados). */
import { redeGtfsMapa } from "@/lib/transportes";

export const dynamic = "force-static";

export function GET() {
  return Response.json(redeGtfsMapa("stcp"));
}
