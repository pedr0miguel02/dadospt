import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "História de Portugal, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "História", titulo: "História de Portugal", subtitulo: "Reis, território, expansão marítima, constituições e monumentos, do século XII à atualidade." });
}
