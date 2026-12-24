import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "A geologia de Portugal, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Ambiente", titulo: "A geologia de Portugal", subtitulo: "A idade do chão, as rochas de cada concelho, os vulcões e os geossítios." });
}
