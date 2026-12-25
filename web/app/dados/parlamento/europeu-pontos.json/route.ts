/** Todas as votações nominais de cada texto do Parlamento Europeu, para «Ver todas as votações deste texto» (components/europeu/Textos.tsx). */
import { pontosVotados } from "@/lib/europeuDados";

export const dynamic = "force-static";

export function GET(): Response {
  return Response.json(pontosVotados());
}
