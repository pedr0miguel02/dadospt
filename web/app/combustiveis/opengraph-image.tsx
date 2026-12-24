import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Combustíveis posto a posto, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Combustíveis", titulo: "Combustíveis posto a posto", subtitulo: "O preço de cada combustível em cada posto do continente." });
}
