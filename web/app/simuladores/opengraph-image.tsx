import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Simuladores, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Simuladores", titulo: "Simuladores", subtitulo: "Salário líquido, IRS, crédito à habitação, IMT, custo do carro e outros." });
}
