import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Relevo de Portugal, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Ambiente", titulo: "Relevo de Portugal", subtitulo: "Serras, altitudes e terreno de cada concelho em três dimensões." });
}
