import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Hospitais do SNS, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Saúde", titulo: "Hospitais do SNS", subtitulo: "Mapa dos hospitais, distância ao local onde está e indicadores de cada hospital." });
}
