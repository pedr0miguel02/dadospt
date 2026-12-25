/** As ofertas de eletricidade do simulador da ERSE, para o simulador da conta da luz. Estático. */
import { dadosLuz } from "@/lib/luz";

export const dynamic = "force-static";

export function GET() {
  const d = dadosLuz();
  return d ? Response.json({ comercializadores: d.comercializadores, ofertas: d.ofertas }) : new Response("Sem dados", { status: 404 });
}
