/** O voto de cada país em cada votação da Assembleia Geral. Estático. */
import { letrasDosVotos } from "@/lib/onuVotos";

export const dynamic = "force-static";

export function GET() {
  return new Response(letrasDosVotos(), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
