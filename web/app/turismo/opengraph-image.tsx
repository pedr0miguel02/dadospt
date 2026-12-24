import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "O turismo em Portugal, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Turismo", titulo: "O turismo em Portugal", subtitulo: "De onde vem quem cá dorme, em que concelhos fica, em que meses, e para onde vão os portugueses." });
}
