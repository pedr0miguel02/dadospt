import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Preços dos combustíveis, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Combustíveis", titulo: "Preços dos combustíveis", subtitulo: "Preço em cada posto de abastecimento, com os mais baratos em cada concelho." });
}
