import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Portugal na Europa, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Europa", titulo: "Portugal na Europa", subtitulo: "A posição de Portugal entre os 27 países da União Europeia." });
}
