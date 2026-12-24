import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Os nomes dos bebés, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "População", titulo: "Os nomes dos bebés", subtitulo: "Escreva um nome e veja quantos bebés o receberam, em que lugar ficou e o que mudou." });
}
