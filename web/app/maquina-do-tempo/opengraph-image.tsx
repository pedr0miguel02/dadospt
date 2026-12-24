import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Máquina do tempo, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Lusómetro", titulo: "Máquina do tempo", subtitulo: "Portugal num ano à escolha, desde 1960, ao lado dos valores de hoje." });
}
