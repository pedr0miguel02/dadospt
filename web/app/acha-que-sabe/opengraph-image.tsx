import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Teste de conhecimentos, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Jogo", titulo: "Teste de conhecimentos", subtitulo: "Perguntas sobre os números de Portugal, com as respostas nos dados oficiais." });
}
