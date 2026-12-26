import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Resíduos urbanos, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Ambiente", titulo: "Resíduos urbanos", subtitulo: "Resíduos recolhidos em cada concelho, composição e destino: reciclagem, incineração ou aterro." });
}
