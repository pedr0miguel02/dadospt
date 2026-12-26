import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Publicidade do Estado, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Comunicação social", titulo: "Publicidade do Estado", subtitulo: "Valor pago por cada entidade pública a jornais, rádios, televisões e meios digitais." });
}
