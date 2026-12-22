/** Os cursos de cada escola com todos os valores (carregados só quando se escolhe um curso) e a lista da procura. Estáticos. */
import { cursosDaEscola, dadosCursos, linhasProcura } from "@/lib/cursos";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  const d = dadosCursos();
  return [{ escola: "procura.json" }, ...Object.keys(d?.escolas ?? {}).map((e) => ({ escola: `${e}.json` }))];
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ escola: string }> }) {
  const { escola } = await params, d = dadosCursos();
  if (!d) return new Response("Sem dados", { status: 404 });
  return Response.json(escola === "procura.json" ? linhasProcura(d) : cursosDaEscola(d, escola.replace(/\.json$/, "")));
}
