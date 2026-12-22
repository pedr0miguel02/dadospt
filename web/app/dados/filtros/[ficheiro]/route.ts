/**
 * As séries do Banco de Portugal de cada categoria dos filtros de um indicador, pedidas só quando se usa um filtro; e
 * (eu-<código>) os filtros dos indicadores do Eurostat sem página própria.
 */
import { codigosEurostatBase, filtrosEurostatBase, seriesBportugal, slugsBportugal } from "@/lib/filtrosFonte";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  const l = [...slugsBportugal(), ...codigosEurostatBase().map((c) => `eu-${c}`)];
  return (l.length ? l : ["vazio"]).map((s) => ({ ficheiro: `${s}.json` }));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const slug = (await params).ficheiro.replace(/\.json$/, "");
  if (slug.startsWith("eu-")) {
    const f = filtrosEurostatBase(slug.slice(3));
    return f ? Response.json(f) : new Response("Sem dados", { status: 404 });
  }
  if (!slugsBportugal().includes(slug)) return new Response("Sem dados", { status: 404 });
  return new Response(seriesBportugal(slug), { headers: { "content-type": "application/json; charset=utf-8" } });
}
