/** Todas as notificações que envolvem Portugal desde 2020, para a pesquisa da página dos alertas alimentares. Estático. */
import { dadosAlertas, magra } from "@/lib/alertas";

export const dynamic = "force-static";

export function GET() {
  const d = dadosAlertas();
  return d ? Response.json(d.notificacoes.map(magra)) : new Response("Sem dados", { status: 404 });
}
