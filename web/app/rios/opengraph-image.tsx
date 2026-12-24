import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Os rios de Portugal, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Ambiente", titulo: "Os rios de Portugal", subtitulo: "O caminho da água até ao mar, as bacias, as lagoas e o estado de cada rio." });
}
