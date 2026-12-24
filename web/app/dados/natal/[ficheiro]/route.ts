/** Os contratos de Natal de cada concelho (<código>.json) e o país, época a época (pais.json). Estáticos. */
import { dadosNatal } from "@/lib/natal";

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  return [...Object.keys((await dadosNatal())?.porConcelho ?? {}), "pais"].map((f) => ({ ficheiro: `${f}.json` }));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const d = await dadosNatal(), f = (await params).ficheiro.replace(/\.json$/, "");
  if (d && f === "pais") return Response.json(d.pais);
  const x = d?.porConcelho[f];
  return x ? Response.json(x) : new Response("Sem dados", { status: 404 });
}
