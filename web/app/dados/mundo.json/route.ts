/** As séries de Portugal no mundo (Banco Mundial), pedidas pelo gráfico da página /mundo só quando é preciso. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export const dynamic = "force-static";

export function GET() {
  const f = path.join(process.cwd(), "..", "data", "paises", "mundo-series.json");
  const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as { series: Record<string, unknown> }) : { series: {} };
  return Response.json({ series: d.series });
}
