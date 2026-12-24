"use client";

/** Botão "Guardar nos meus indicadores", na página de cada indicador (a lista fica no navegador). */
import { alternarFavorito, useFavoritos } from "@/lib/favoritos";

export function GuardarIndicador({ slug }: { slug: string }) {
  const guardado = useFavoritos().includes(slug);
  return (
    <button type="button" className="botao-guardar" data-guardado={guardado || undefined} onClick={() => alternarFavorito(slug)}>
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"
          fill={guardado ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
      {guardado ? "Retirar dos meus indicadores" : "Guardar nos meus indicadores"}
    </button>
  );
}
