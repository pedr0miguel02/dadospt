import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Alertas alimentares, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Saúde", titulo: "Alertas alimentares", subtitulo: "Produtos com risco para a saúde comunicados na rede europeia de alerta, por motivo e país de origem." });
}
