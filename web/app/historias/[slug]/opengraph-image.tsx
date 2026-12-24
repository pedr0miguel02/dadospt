import { historia, historias } from "@/lib/historias";
import { cartao, TAMANHO } from "@/lib/og/cartao";

export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";
export const alt = "Uma história com dados, no Lusómetro";

export function generateStaticParams() {
  return historias().map((h) => ({ slug: h.slug }));
}

export default async function Imagem({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const h = historia(slug);
  return cartao({ rotulo: "História com dados", titulo: h?.titulo ?? "Histórias com dados", subtitulo: h?.subtitulo, pontos: h?.miniatura.map((p) => p.v) });
}
