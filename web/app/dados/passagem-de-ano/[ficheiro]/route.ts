/** Os contratos da passagem de ano de cada concelho (<código>.json) e o país, época a época (pais.json). Estáticos. */
import { dadosPassagem } from "@/lib/passagem";

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  return [...Object.keys((await dadosPassagem())?.tudo.porConcelho ?? {}), "pais"].map((f) => ({ ficheiro: `${f}.json` }));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const d = await dadosPassagem(), f = (await params).ficheiro.replace(/\.json$/, "");
  if (d && f === "pais") return Response.json({ so: d.so.pais.epocas, tudo: d.tudo.pais.epocas });
  const x = d?.tudo.porConcelho[f];
  return x ? Response.json(x) : new Response("Sem dados", { status: 404 });
}
