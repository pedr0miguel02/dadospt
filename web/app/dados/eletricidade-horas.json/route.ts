/** O preço médio de cada hora no mercado grossista desde 2024, para o mapa de cores da página da eletricidade. Estático. */
import { dadosHorarios } from "@/lib/mercado";

export const dynamic = "force-static";

export function GET() {
  const d = dadosHorarios();
  return d ? Response.json({ desde: d.desde, precos: d.precos }) : new Response("Sem dados", { status: 404 });
}
