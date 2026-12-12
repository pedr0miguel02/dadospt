/**
 * Ligação interna do site: a do Next.js, sem pré-carregamento. Com pré-carregamento, cada ligação
 * que aparece no ecrã pede os dados da página de destino (dezenas de pedidos por página, quase
 * todos inúteis); sem ele, os dados só se pedem quando se clica, num só pedido.
 */
import NextLink from "next/link";
import type { ComponentProps } from "react";

export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
