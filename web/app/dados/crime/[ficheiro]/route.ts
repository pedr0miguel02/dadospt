/** O crime de cada categoria em todos os concelhos (<categoria>.json) e de cada concelho em todas as categorias (<código>.json). Estáticos. */
import { crimeNoConcelho, crimeNoMapa, dadosCrime } from "@/lib/crime";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  const d = dadosCrime();
  return d ? [...d.ordem, ...Object.keys(Object.values(d.porAno)[0].concelhos)].map((f) => ({ ficheiro: `${f}.json` })) : [];
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const f = (await params).ficheiro.replace(/\.json$/, ""), d = dadosCrime();
  if (!d) return new Response("Sem dados", { status: 404 });
  return Response.json(/^\d{4}$/.test(f) ? crimeNoConcelho(d, f) : crimeNoMapa(d, f));
}
