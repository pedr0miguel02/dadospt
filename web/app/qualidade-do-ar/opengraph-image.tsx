import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Qualidade do ar, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Ambiente", titulo: "Qualidade do ar", subtitulo: "O ar de cada estação de medição, hora a hora, nas últimas 24 horas." });
}
