import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Portugal desde 1960, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Lusómetro", titulo: "Portugal desde 1960", subtitulo: "Dados de um ano à escolha, desde 1960, comparados com os atuais." });
}
