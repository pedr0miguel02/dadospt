/**
 * Uma rubrica das contas em todas as câmaras (/dados/rubricas/d0202010000.json), o índice das rubricas
 * (indice.json) e os totais de cada câmara (total-r.json…), para o comparador de rubricas. Gerados na compilação;
 * o navegador só pede a rubrica que está a ver.
 */
import { indiceRubricas, rubricaEmTodas, totaisEmTodas } from "@/lib/contasLongas";

export const dynamic = "force-static";
export const dynamicParams = false;

const LADOS = ["r", "d", "b"] as const;

export function generateStaticParams() {
  const i = indiceRubricas();
  return [
    { ficheiro: "indice.json" },
    ...LADOS.map((l) => ({ ficheiro: `total-${l}.json` })),
    ...LADOS.flatMap((l) => i[l].map(([c]) => ({ ficheiro: `${l}${c}.json` }))),
  ];
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const nome = (await params).ficheiro.replace(/\.json$/, "");
  if (nome === "indice") return Response.json(indiceRubricas());
  const lado = LADOS.find((l) => (nome.startsWith("total-") ? nome === `total-${l}` : nome.startsWith(l)));
  const d = !lado ? null : nome.startsWith("total-") ? totaisEmTodas(lado) : rubricaEmTodas(lado, nome.slice(1));
  return d ? Response.json(d) : new Response("Sem dados", { status: 404 });
}
