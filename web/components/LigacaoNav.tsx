"use client";

import Link from "@/components/Ligacao";
import { usePathname } from "next/navigation";

/**
 * Ligação do menu principal: fica marcada quando se está nessa secção. Com
 * `exato`, só na própria página (as páginas dos indicadores pertencem ao tema,
 * não à lista de todos).
 */
export function LigacaoNav({ href, exato = false, children }: { href: string; exato?: boolean; children: React.ReactNode }) {
  const caminho = usePathname() ?? "";
  const atual = caminho === href || (!exato && caminho.startsWith(`${href}/`));
  return (
    <Link href={href} aria-current={atual ? "page" : undefined}>
      {children}
    </Link>
  );
}
