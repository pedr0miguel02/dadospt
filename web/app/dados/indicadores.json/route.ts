/**
 * Valor e variação de todos os indicadores, já em texto, para "Os meus indicadores" (a lista
 * fica guardada só no navegador). Gerado na compilação, como as páginas: é um ficheiro estático.
 */
import { paginas, resumo } from "@/lib/dados";
import { dadosLadrilho } from "@/lib/ladrilho";

export const dynamic = "force-static";

export function GET() {
  const lista = paginas().map((p) => dadosLadrilho(resumo(p, 1)));
  return Response.json(lista);
}
