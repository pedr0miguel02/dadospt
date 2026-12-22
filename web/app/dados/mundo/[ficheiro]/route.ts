/** A série de um indicador de Portugal no mundo (Banco Mundial), pedida pelo gráfico da página /mundo só quando é preciso. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export const dynamic = "force-static";
export const dynamicParams = false;

let series: Record<string, unknown> | null = null;
function ler(): Record<string, unknown> {
  const f = path.join(process.cwd(), "..", "data", "paises", "mundo-series.json");
  series ??= existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as { series: Record<string, unknown> }).series : {};
  return series;
}
export function generateStaticParams() {
  const l = Object.keys(ler());
  return (l.length ? l : ["vazio"]).map((s) => ({ ficheiro: `${s}.json` }));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  return Response.json(ler()[(await params).ficheiro.replace(/\.json$/, "")] ?? {});
}
