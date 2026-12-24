import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "O mar português, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Mar", titulo: "O mar português", subtitulo: "O fundo do mar, a zona económica exclusiva, as espécies que se pescam e as orcas." });
}
