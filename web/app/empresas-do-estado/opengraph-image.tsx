import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Empresas do Estado, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Empresas do Estado", titulo: "Empresas do Estado", subtitulo: "Lucros, prejuízos, trabalhadores, dívidas e dinheiro recebido do Estado de cada empresa pública." });
}
