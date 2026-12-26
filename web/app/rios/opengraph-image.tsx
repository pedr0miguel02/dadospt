import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Rios e bacias hidrográficas, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Ambiente", titulo: "Rios e bacias hidrográficas", subtitulo: "Percurso da água de qualquer ponto até ao mar, bacias, lagoas e estado das massas de água." });
}
