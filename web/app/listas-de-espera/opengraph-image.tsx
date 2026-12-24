import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "As listas de espera do SNS, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Saúde", titulo: "As listas de espera", subtitulo: "Quem espera por uma cirurgia ou uma consulta no SNS, há quanto tempo e em que hospital." });
}
