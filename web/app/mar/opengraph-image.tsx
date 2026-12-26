import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Mar português, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Mar", titulo: "Mar português", subtitulo: "Profundidade do mar, zona económica exclusiva, pesca, portos e avistamentos de orcas." });
}
