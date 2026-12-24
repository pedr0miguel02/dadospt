/** Os valores diários das urgências de cada região, e só a espera de todas elas (esperas.json). Estáticos. */
import { diasUrgencias } from "@/lib/urgencias";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return [...Object.keys(diasUrgencias()?.valores ?? {}), "esperas"].map((r) => ({ regiao: `${r}.json` }));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ regiao: string }> }) {
  const r = (await params).regiao.replace(/\.json$/, ""), d = diasUrgencias();
  if (!d) return new Response("Sem dados", { status: 404 });
  return Response.json(r === "esperas" ? Object.fromEntries(Object.entries(d.valores).map(([k, v]) => [k, v.espera])) : d.valores[r]);
}
