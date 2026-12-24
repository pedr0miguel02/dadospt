/** Todas as votações em plenário da legislatura atual, para a lista da página Parlamento (ver components/parlamento/Votacoes.tsx). */
import { dadosParlamento, votacoes } from "@/lib/parlamento";

export const dynamic = "force-static";

export function GET(): Response {
  const d = dadosParlamento();
  return Response.json(d ? votacoes(d) : []);
}
