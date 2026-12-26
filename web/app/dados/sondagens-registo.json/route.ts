/** Todos os depósitos de sondagens na ERC desde 2011: ano, empresa, título, data e ligação. Estático. */
import { dadosSondagens } from "@/lib/sondagensDados";

export const dynamic = "force-static";

export function GET() {
  const d = dadosSondagens();
  return d ? Response.json(d.depositos.map((x) => [x.a, x.e, x.t, x.d, x.u, x.n])) : new Response("Sem dados", { status: 404 });
}
