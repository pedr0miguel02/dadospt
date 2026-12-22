/** Os apoios públicos de cada ano e as listas para procurar (apoios e benefícios fiscais), pedidos só quando se usam. */
import { anosApoios, apoiosDoAno, listaDinheiro, LISTAS } from "@/lib/dinheiroPublico";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return [...(anosApoios()?.anos ?? []).map((a) => `apoios-${a.ano}.json`), ...LISTAS].map((ficheiro) => ({ ficheiro }));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const { ficheiro } = await params;
  const ano = ficheiro.match(/^apoios-(20\d\d)\.json$/)?.[1];
  const d = ano ? apoiosDoAno(ano) : listaDinheiro(ficheiro);
  return d ? Response.json(d) : new Response("Sem dados", { status: 404 });
}
