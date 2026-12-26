import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Meteorologia, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Meteorologia", titulo: "Meteorologia", subtitulo: "Tempo medido em cada estação, previsão, avisos e precipitação de cada concelho." });
}
