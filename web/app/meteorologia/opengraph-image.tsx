import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Meteorologia, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Meteorologia", titulo: "O tempo em Portugal", subtitulo: "O tempo medido em cada estação, a previsão, os avisos e a chuva de cada concelho." });
}
