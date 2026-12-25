/** Todos os textos votados por inteiro no Parlamento Europeu, para a lista da página (ver components/europeu/Textos.tsx). */
import { textosVotados } from "@/lib/europeuDados";

export const dynamic = "force-static";

export function GET(): Response {
  return Response.json(textosVotados());
}
