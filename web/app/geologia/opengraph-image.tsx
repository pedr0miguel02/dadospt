import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Geologia de Portugal, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Ambiente", titulo: "Geologia de Portugal", subtitulo: "Idade e tipo das rochas de cada concelho, vulcões dos Açores e geossítios." });
}
