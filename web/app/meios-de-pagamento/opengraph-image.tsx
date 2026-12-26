import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Meios de pagamento, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Banca e crédito", titulo: "Meios de pagamento", subtitulo: "Compras com cartão, levantamentos, transferências e débitos diretos, por mês." });
}
