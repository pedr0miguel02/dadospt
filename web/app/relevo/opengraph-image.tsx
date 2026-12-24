import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "O relevo de Portugal, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Ambiente", titulo: "O relevo de Portugal", subtitulo: "As serras, as altitudes e o terreno de cada concelho em três dimensões." });
}
