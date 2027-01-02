/** As médias de cada disciplina por concelho, as escolas de cada concelho com todos os anos e a lista das escolas para a procura. Estáticos. */
import { concelhosComEscolas, dadosExames, escolasExames, indiceEscolas, mapaExame } from "@/lib/exames";
import type { NivelExame } from "@/lib/examesTipos";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  const d = dadosExames();
  if (!d) return [];
  return [{ ficheiro: "escolas.json" }, ...(["s", "b"] as const).flatMap((n) => d[n].mapas.map((c) => ({ ficheiro: `${n}-${c}.json` }))), ...concelhosComEscolas().map((c) => ({ ficheiro: `${c}.json` }))];
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const f = (await params).ficheiro.replace(/\.json$/, "");
  if (f === "escolas") return Response.json(indiceEscolas());
  if (/^\d{4}$/.test(f)) return Response.json(escolasExames(f));
  const [n, prova] = f.split("-");
  return Response.json(mapaExame(n as NivelExame, prova));
}
