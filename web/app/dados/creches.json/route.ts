/** Lugares, inscritos e taxas das creches, dos lares, dos centros de dia e do apoio em casa em cada concelho do continente. Estático. */
import { dadosCreches } from "@/lib/crechesDados";

export const dynamic = "force-static";

export function GET() {
  const d = dadosCreches();
  return d ? Response.json(d.concelhos) : new Response("Sem dados", { status: 404 });
}
