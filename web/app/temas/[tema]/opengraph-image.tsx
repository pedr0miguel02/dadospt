import { resumosPorTema } from "@/lib/dados";
import { cartao, TAMANHO } from "@/lib/og/cartao";
import { NOME_TEMA } from "@/lib/temas";

export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";
export const alt = "Os indicadores do tema, no Lusómetro";

export function generateStaticParams() {
  return resumosPorTema().map((g) => ({ tema: g.tema.id }));
}

export default async function Imagem({ params }: { params: Promise<{ tema: string }> }) {
  const { tema } = await params;
  return cartao({ rotulo: "Tema", titulo: NOME_TEMA[tema] ?? "Indicadores", subtitulo: "Os indicadores do tema em Portugal, com os dados oficiais mais recentes." });
}
