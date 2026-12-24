/** Os percursos do Metro de Lisboa no dia de referência (paragens pela ordem e minutos do horário), pedidos ao calcular um caminho. */
import { percursosRede } from "@/lib/transportes";

export const dynamic = "force-static";

export function GET() {
  return Response.json(percursosRede("metro-lisboa"));
}
