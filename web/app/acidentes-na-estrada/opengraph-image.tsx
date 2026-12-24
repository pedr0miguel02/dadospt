import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Acidentes na estrada, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Transportes", titulo: "Acidentes na estrada", subtitulo: "Quem morre nas estradas portuguesas, a que horas, em que sítios e como estamos na Europa." });
}
