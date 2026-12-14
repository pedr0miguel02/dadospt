"use client";

import Link from "@/components/Ligacao";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { IconeTema } from "./IconeTema";

export interface ItemMenuTema {
  id: string;
  nome: string;
  resumo: string;
  total: number;
}

/** Uma entrada de um menu do cabeçalho: página, nome, o que tem e, quando faz sentido, quantos. */
export interface ItemMenu {
  href: string;
  nome: string;
  resumo: string;
  icone: string;
  total?: number;
}

/**
 * Menu do cabeçalho com um painel (Temas, Eleições, Simuladores): cada entrada com o pictograma,
 * o que cobre e, quando faz sentido, quantos tem. Fecha quando a página muda, quando se carrega
 * fora dele ou com Escape.
 */
export function MenuPainel({ rotulo, itens, prefixo, todas, destaque }: {
  rotulo: string;
  itens: ItemMenu[];
  /** O menu fica marcado como atual nas páginas com este começo de endereço (ou com um destes). */
  prefixo: string | string[];
  /** Ligação para a página que reúne tudo (ex.: "/eleicoes"), no fim do painel. */
  todas?: { href: string; rotulo: string };
  /** A página principal do menu, em cima, a toda a largura (ex.: "Hoje"). */
  destaque?: ItemMenu;
}) {
  const [aberto, setAberto] = useState(false);
  const caminho = usePathname() ?? "";
  const raiz = useRef<HTMLDivElement>(null);
  const id = useId();
  const dentro = (Array.isArray(prefixo) ? prefixo : [prefixo]).some((p) => caminho === p || caminho.startsWith(`${p}/`));

  useEffect(() => setAberto(false), [caminho]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberto(false);
        raiz.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  return (
    <div className="menu-temas" data-aberto={aberto || undefined} ref={raiz}>
      <button
        type="button"
        aria-expanded={aberto}
        aria-controls={id}
        aria-current={dentro ? "page" : undefined}
        onClick={() => setAberto((a) => !a)}
      >
        {rotulo}
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div className="menu-temas-painel" id={id} inert={!aberto}>
        {destaque && (
          <Link href={destaque.href} className="menu-destaque" aria-current={caminho === destaque.href ? "page" : undefined} onClick={() => setAberto(false)}>
            <IconeTema tema={destaque.icone} tamanho={30} />
            <span className="menu-destaque-nome">{destaque.nome}</span>
            <span className="menu-destaque-resumo">{destaque.resumo}</span>
          </Link>
        )}
        <ul>
          {itens.map((t, i) => {
            const atual = caminho === t.href;
            return (
              <li key={t.href} style={{ "--i": i + (destaque ? 1 : 0) } as React.CSSProperties}>
                <Link href={t.href} aria-current={atual ? "page" : undefined} onClick={() => setAberto(false)}>
                  <IconeTema tema={t.icone} tamanho={22} />
                  <span className="menu-temas-nome">{t.nome}</span>
                  {t.total !== undefined && <span className="menu-temas-total">{t.total}</span>}
                  <span className="menu-temas-resumo">{t.resumo}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        {todas && (
          <p className="menu-temas-todas">
            <Link href={todas.href} aria-current={caminho === todas.href ? "page" : undefined} onClick={() => setAberto(false)}>{todas.rotulo}</Link>
          </p>
        )}
      </div>
    </div>
  );
}

/** Menu "Temas" do cabeçalho: todos os temas, com quantos indicadores tem cada um. */
export function MenuTemas({ temas }: { temas: ItemMenuTema[] }) {
  return (
    <MenuPainel
      rotulo="Temas"
      prefixo="/temas"
      itens={temas.map((t) => ({ href: `/temas/${t.id}`, nome: t.nome, resumo: t.resumo, icone: t.id, total: t.total }))}
      todas={{ href: "/indicadores", rotulo: "Todos os indicadores, por tema e por fonte" }}
    />
  );
}
