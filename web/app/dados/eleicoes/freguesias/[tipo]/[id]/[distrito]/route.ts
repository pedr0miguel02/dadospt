/**
 * Resultados por freguesia de uma eleição, um ficheiro por distrito (ou região autónoma): só se
 * carregam quando se escolhe um concelho. Ficheiros estáticos gerados na compilação.
 */
import { freguesias, freguesiasDisponiveis } from "@/lib/eleicoes";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return freguesiasDisponiveis().flatMap(({ tipo, id, distritos }) => distritos.map((distrito) => ({ tipo, id, distrito })));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ tipo: string; id: string; distrito: string }> }) {
  const { tipo, id, distrito } = await params;
  const d = freguesias(tipo, id, distrito);
  return d ? Response.json(d) : new Response("Sem resultados por freguesia", { status: 404 });
}
