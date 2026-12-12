"use client";

/**
 * Ações na página de cada concelho: guardar nos favoritos ("Os meus concelhos", na página inicial e
 * na dos concelhos; a lista fica só no navegador) e comparar com outro concelho.
 */
import Link from "@/components/Ligacao";

import { alternarConcelho, useConcelhosFavoritos } from "@/lib/favoritos";

export function AcoesConcelho({ slug, nome }: { slug: string; nome: string }) {
  const guardado = useConcelhosFavoritos().includes(slug);
  return (
    <div className="acoes-indicador acoes-concelho" role="group" aria-label="Ações">
      <button
        type="button"
        className="acao"
        data-ativo={guardado || undefined}
        aria-pressed={guardado}
        title={guardado ? "Retirar dos meus concelhos" : "Guardar nos meus concelhos (aparecem na página inicial e na dos concelhos)"}
        onClick={() => alternarConcelho(slug)}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" fill={guardado ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
        {guardado ? "Nos favoritos" : "Favoritos"}
      </button>
      <Link href={`/concelhos/comparar?a=${slug}`} className="acao">
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 17l5-6 4 3 6-8" /><path d="M3 20h18" />
        </svg>
        Comparar {nome} com outro concelho
      </Link>
    </div>
  );
}
