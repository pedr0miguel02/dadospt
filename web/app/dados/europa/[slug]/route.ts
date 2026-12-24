/** Cada indicador europeu, ano a ano e país a país: /dados/europa/pib-per-capita.json. */
import { historiaEuropeia, indicadoresEuropeus } from "@/lib/dados";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return indicadoresEuropeus().map((i) => ({ slug: `${i.slug}.json` }));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ slug: string }> }) {
  return Response.json(historiaEuropeia((await params).slug.replace(/\.json$/, "")));
}
