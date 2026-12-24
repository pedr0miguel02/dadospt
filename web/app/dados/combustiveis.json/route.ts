/** Os postos de abastecimento com os preços (DGEG), para o mapa e as listas da página /combustiveis. */
import { dadosCombustiveis } from "@/lib/combustiveis";

export const dynamic = "force-static";

export function GET() {
  const d = dadosCombustiveis();
  return Response.json({ atualizado: d?.atualizado ?? null, postos: d?.postos ?? [] });
}
