import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Sondagens, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Política", titulo: "Sondagens", subtitulo: "Resultados e ficha técnica das sondagens sobre o voto em legislativas depositadas na ERC." });
}
