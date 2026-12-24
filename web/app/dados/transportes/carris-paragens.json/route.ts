/** Os nomes das paragens da Carris Metropolitana, pela ordem de /dados/transportes/carris.json (pedidos ao tocar numa paragem). */
import { nomesParagensCarris } from "@/lib/transportes";

export const dynamic = "force-static";

export function GET() {
  return Response.json({ nomes: nomesParagensCarris() });
}
