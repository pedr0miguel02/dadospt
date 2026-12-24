/** Os censos de cada concelho e do país (<código>.json) e as percentagens de todos os concelhos para o mapa (mapa.json). Estáticos. */
import { dadosCensos, quotasCensos } from "@/lib/censos";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return [...Object.keys(dadosCensos()?.lugares ?? {}), "mapa"].map((f) => ({ ficheiro: `${f}.json` }));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const d = dadosCensos(), f = (await params).ficheiro.replace(/\.json$/, "");
  if (d && f === "mapa") return Response.json(quotasCensos(d));
  const x = d?.lugares[f];
  return x ? Response.json(x) : new Response("Sem dados", { status: 404 });
}
