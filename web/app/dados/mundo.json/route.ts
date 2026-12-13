/** Os indicadores de Portugal no mundo (Banco Mundial), para os gráficos da página /mundo. */
import { dadosMundo } from "@/lib/mundo";

export const dynamic = "force-static";

export function GET() {
  const d = dadosMundo();
  return Response.json({ indicadores: (d?.indicadores ?? []).map((i) => ({ id: i.id, valores: i.valores })) });
}
