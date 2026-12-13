import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Portugal no mundo, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Mundo", titulo: "Portugal no mundo", subtitulo: "Portugal entre os países do mundo, com os dados do Banco Mundial." });
}
