import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "História de Portugal, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "História", titulo: "História de Portugal", subtitulo: "Nove séculos num fio: os reis, o território, o mundo, as constituições e os monumentos." });
}
