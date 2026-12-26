import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Listas de espera do SNS, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Saúde", titulo: "Listas de espera do SNS", subtitulo: "Inscritos para cirurgia e consulta no SNS, tempo de espera e situação de cada hospital." });
}
