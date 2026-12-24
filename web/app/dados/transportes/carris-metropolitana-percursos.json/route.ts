/** Os percursos da Carris Metropolitana no dia de referência (paragens pela ordem e minutos do horário), pedidos ao calcular um caminho. */
import { percursosRede } from "@/lib/transportes";

export const dynamic = "force-static";

export function GET() {
  return Response.json(percursosRede("carris-metropolitana"));
}
