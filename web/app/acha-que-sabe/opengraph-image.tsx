import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Acha que sabe?, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Jogo", titulo: "Acha que sabe?", subtitulo: "Adivinhe os números de Portugal antes de os ver." });
}
