/** Quantas vezes cada país votou como Portugal na Assembleia Geral da ONU, ano a ano. Estático. */
import { acordoPorAno } from "@/lib/onuVotos";

export const dynamic = "force-static";

export function GET() {
  return Response.json(acordoPorAno());
}
