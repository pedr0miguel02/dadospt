/**
 * As séries de cada indicador para a página Comparar: a principal e as das outras maneiras de o
 * ver (ex.: o preço da gasolina com e sem impostos), pela ordem do "Ver como" da página. Gerada
 * na compilação para todos os indicadores (ficheiros estáticos, como as páginas).
 */
import { paginaPorSlug, paginas, paraCliente, vistasDe } from "@/lib/dados";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return paginas().map((p) => ({ slug: p.slug }));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = paginaPorSlug(slug);
  if (!p) return new Response("Indicador não encontrado", { status: 404 });
  const vistas = vistasDe(p.ficheiro).map(({ rotulo, ficheiro }) => {
    const s = paraCliente(ficheiro, undefined, false);
    return { rotulo, nome: ficheiro.nome, unidade: s.unidade, casas: s.casas, freq: s.freq, fonte: s.fonte.entidade, pontos: s.pontos, quebras: s.quebras };
  });
  return Response.json({ slug, nome: p.ficheiro.nome, tema: p.ficheiro.tema, vistas });
}
