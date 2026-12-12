/**
 * Ligação interna do site: a do Next.js, sem pré-carregamento. Com pré-carregamento, cada ligação
 * que aparece no ecrã pede os dados da página de destino (dezenas de pedidos por página, quase
 * todos inúteis); sem ele, os dados só se pedem quando se clica, num só pedido.
 *
 * As páginas de cada concelho e de cada indicador abrem-se por inteiro, com uma ligação simples:
 * não têm o ficheiro de navegação do Next.js (<página>.txt), que scripts/depois-da-compilacao.mjs
 * apaga para cada publicação ocupar menos espaço na Vercel (ver lib/ligacoes.ts).
 */
import NextLink from "next/link";
import type { ComponentProps } from "react";

import { abreInteira } from "@/lib/ligacoes";

/** Propriedades que são só do Next.js e não vão para o <a> simples. */
const SO_NEXT = ["href", "prefetch", "replace", "scroll", "shallow", "passHref", "legacyBehavior", "onNavigate", "locale", "as"] as const;

function caminho(href: ComponentProps<typeof NextLink>["href"]): string | null {
  if (typeof href === "string") return href;
  if (!href.pathname) return null;
  const procura = href.search ?? (href.query ? `?${new URLSearchParams(href.query as Record<string, string>)}` : "");
  const ancora = href.hash ? `#${href.hash.replace(/^#/, "")}` : "";
  return `${href.pathname}${procura}${ancora}`;
}

export default function Link(props: ComponentProps<typeof NextLink>) {
  const destino = caminho(props.href);
  if (destino && abreInteira(destino)) {
    const resto: Record<string, unknown> = { ...props };
    for (const k of SO_NEXT) delete resto[k];
    return <a {...(resto as React.AnchorHTMLAttributes<HTMLAnchorElement>)} href={destino} />;
  }
  return <NextLink prefetch={false} {...props} />;
}
